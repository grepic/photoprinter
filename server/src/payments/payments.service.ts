import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type Stripe from 'stripe';
import type { Storage } from '@snapprint/core';
import type { CalendarData, CreatePaymentIntentRequest, CreatePaymentIntentResponse } from '@snapprint/shared';
import { PrismaService } from '../prisma/prisma.service';
import { STORAGE } from '../core/tokens';
import { isOwnImageKey } from '../images/image-keys';
import { OrdersService } from '../orders/orders.service';
import { QueueService } from '../queue/queue.service';
import { STRIPE } from './stripe.provider';

const REUSABLE_PI_STATUSES: Stripe.PaymentIntent.Status[] = [
  'requires_payment_method',
  'requires_confirmation',
  'requires_action',
];
const PAYABLE_ORDER_STATUSES = ['pending_payment', 'payment_processing', 'payment_failed'];

@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private orders: OrdersService,
    private queue: QueueService,
    @Inject(STRIPE) private stripe: Stripe | null,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  get mode(): 'stripe' | 'mock' {
    return this.stripe ? 'stripe' : 'mock';
  }

  /**
   * Creates (or reuses) the unpaid order for this checkout and the payment for it.
   * Calling it again with the same choices reuses the order, so a retry never
   * creates a second order or charge.
   */
  async createIntent(userId: string, dto: CreatePaymentIntentRequest): Promise<CreatePaymentIntentResponse> {
    const design = await this.prisma.design.findFirst({ where: { id: dto.designId, userId } });
    if (!design) throw new NotFoundException('Design not found');

    const quote = await this.orders.quote(userId, dto);
    const isCalendar = quote.variant.catalogItem.type === 'calendar';
    if (isCalendar && !dto.calendarData) throw new BadRequestException('Calendar photos are missing');
    if (!isCalendar && dto.calendarData) throw new BadRequestException('Calendar data only applies to calendars');
    if (dto.calendarData) await this.checkCalendarPhotos(userId, dto.calendarData);

    const shippingSnapshotJson = JSON.stringify(quote.shipping);
    const calendarDataJson = dto.calendarData ? JSON.stringify(dto.calendarData) : null;
    const totals = {
      subtotalCents: quote.subtotalCents,
      shippingCents: quote.shippingCents,
      taxCents: quote.taxCents,
      totalCents: quote.totalCents,
      currency: quote.currency,
    };

    let order = await this.prisma.order.findFirst({
      where: {
        userId,
        designId: design.id,
        productVariantId: quote.variant.id,
        quantity: dto.quantity,
        status: 'pending_payment',
        shippingSnapshotJson,
        calendarDataJson,
        createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) },
      },
      include: { payment: true },
      orderBy: { createdAt: 'desc' },
    });
    if (order) {
      if (order.totalCents !== totals.totalCents || order.currency !== totals.currency) {
        order = await this.prisma.order.update({ where: { id: order.id }, data: totals, include: { payment: true } });
      }
    } else {
      order = await this.prisma.order.create({
        data: {
          userId,
          designId: design.id,
          productVariantId: quote.variant.id,
          quantity: dto.quantity,
          status: 'pending_payment',
          provider: quote.variant.catalogItem.provider,
          shippingSnapshotJson,
          calendarDataJson,
          ...totals,
        },
        include: { payment: true },
      });
      await this.orders.addEvent(order.id, 'created', { totalCents: order.totalCents, currency: order.currency });
    }

    const base = { orderId: order.id, amountCents: order.totalCents, currency: order.currency };

    if (!this.stripe) {
      await this.prisma.payment.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          provider: 'mock',
          stripePaymentIntentId: `mock_${order.id}`,
          status: 'pending',
          amountCents: order.totalCents,
          currency: order.currency,
        },
        update: { amountCents: order.totalCents, currency: order.currency },
      });
      return { ...base, clientSecret: null, paymentMode: 'mock' };
    }

    const intent = await this.stripeIntentFor(order.id, userId, order.totalCents, order.currency, order.payment?.stripePaymentIntentId);
    await this.prisma.payment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        provider: 'stripe',
        stripePaymentIntentId: intent.id,
        status: 'pending',
        amountCents: order.totalCents,
        currency: order.currency,
      },
      update: { stripePaymentIntentId: intent.id, amountCents: order.totalCents, currency: order.currency },
    });
    if (!order.payment || order.payment.stripePaymentIntentId !== intent.id) {
      await this.orders.addEvent(order.id, 'payment_initiated', { paymentIntentId: intent.id });
    }
    return { ...base, clientSecret: intent.client_secret, paymentMode: 'stripe' };
  }

  private async stripeIntentFor(
    orderId: string,
    userId: string,
    amount: number,
    currency: string,
    existingId?: string,
  ): Promise<Stripe.PaymentIntent> {
    const stripe = this.stripe as Stripe;
    if (existingId && !existingId.startsWith('mock_')) {
      const existing = await stripe.paymentIntents.retrieve(existingId);
      if (existing.status === 'succeeded' || existing.status === 'processing') {
        throw new ConflictException('This order is already paid or the payment is being processed');
      }
      if (REUSABLE_PI_STATUSES.includes(existing.status)) {
        if (existing.amount === amount && existing.currency === currency) return existing;
        return stripe.paymentIntents.update(existing.id, { amount, currency });
      }
    }
    return stripe.paymentIntents.create(
      {
        amount,
        currency,
        automatic_payment_methods: { enabled: true },
        metadata: { orderId, userId },
        description: `SnapPrint Pro order ${orderId}`,
      },
      { idempotencyKey: `order-${orderId}-${amount}-${currency}` },
    );
  }

  private async checkCalendarPhotos(userId: string, data: CalendarData) {
    const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { formerGuestIds: true } });
    const ownerIds = [userId, ...(owner?.formerGuestIds ?? [])];
    for (const key of data.photos) {
      if (!isOwnImageKey(ownerIds, key) || !(await this.storage.exists(key))) {
        throw new BadRequestException('A calendar photo was not found: upload it again');
      }
    }
  }

  /** Development without Stripe: confirms the test payment. Never available with real payments. */
  async mockConfirm(userId: string, orderId: string) {
    if (this.stripe) throw new ForbiddenException('Test payments are disabled');
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new NotFoundException('Order not found');
    await this.markPaid(orderId, { source: 'mock' });
    return this.orders.findOne(orderId, userId);
  }

  /**
   * Marks an order paid exactly once and queues its fulfilment. Safe to call
   * again (webhook retries): later calls change nothing.
   */
  async markPaid(orderId: string, details: { source: 'stripe' | 'mock'; paymentIntentId?: string; amountReceived?: number; currency?: string }) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      this.log.warn(`Payment for unknown order ${orderId}`);
      return false;
    }
    if (details.amountReceived !== undefined && (details.amountReceived !== order.totalCents || details.currency !== order.currency)) {
      this.log.error(`Order ${orderId}: paid ${details.amountReceived} ${details.currency}, expected ${order.totalCents} ${order.currency}`);
      await this.prisma.order.updateMany({
        where: { id: orderId, status: { in: PAYABLE_ORDER_STATUSES } },
        data: { status: 'fulfillment_failed', failureReason: 'The paid amount differs from the order total' },
      });
      await this.orders.addEvent(orderId, 'fulfillment_failed', { reason: 'Paid amount differs from the order total' });
      return false;
    }
    const changed = await this.prisma.$transaction(async (tx) => {
      const res = await tx.order.updateMany({
        where: { id: orderId, status: { in: PAYABLE_ORDER_STATUSES } },
        data: { status: 'paid', paidAt: new Date() },
      });
      if (!res.count) return false;
      await tx.payment.updateMany({ where: { orderId }, data: { status: 'succeeded' } });
      await tx.orderEvent.create({
        data: {
          orderId,
          type: 'payment_succeeded',
          payloadJson: JSON.stringify({ source: details.source, paymentIntentId: details.paymentIntentId }),
        },
      });
      return true;
    });
    if (changed) {
      // If Redis is down the worker's sweep picks up paid orders later.
      await this.queue.enqueueFulfilment(orderId).catch((e) => this.log.error(`Queueing order ${orderId} failed: ${e.message}`));
    }
    return changed;
  }
}
