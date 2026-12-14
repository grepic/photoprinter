import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Stripe from 'stripe';
import { verifyPrintifySignature, type AnyPrintProvider } from '@snapprint/core';
import type { Env } from '../config/env.validation';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { PRINT_PROVIDER } from '../core/tokens';
import { OrdersService } from '../orders/orders.service';
import { PaymentsService } from '../payments/payments.service';
import { QueueService } from '../queue/queue.service';
import { STRIPE } from '../payments/stripe.provider';

const UNPAID = ['pending_payment', 'payment_processing', 'payment_failed'];

@Injectable()
export class WebhooksService {
  private readonly log = new Logger(WebhooksService.name);

  constructor(
    private config: ConfigService<Env, true>,
    private prisma: PrismaService,
    private payments: PaymentsService,
    private orders: OrdersService,
    private queue: QueueService,
    @Inject(STRIPE) private stripe: Stripe | null,
    @Inject(PRINT_PROVIDER) private provider: AnyPrintProvider,
  ) {}

  async handleStripe(rawBody: Buffer | undefined, signature: string | undefined) {
    const secret = this.config.get('STRIPE_WEBHOOK_SECRET', { infer: true });
    if (!this.stripe || !secret) throw new NotFoundException('Stripe webhooks are not configured');
    if (!rawBody || !signature) throw new BadRequestException('Missing body or stripe-signature header');

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch (e) {
      throw new BadRequestException(`Webhook signature verification failed: ${(e as Error).message}`);
    }

    if (await this.prisma.processedWebhookEvent.findUnique({ where: { id: event.id } })) {
      return { received: true, duplicate: true };
    }
    // Handlers are idempotent; the event is recorded only after it was handled,
    // so an error makes Stripe retry it.
    await this.dispatchStripe(event);
    try {
      await this.prisma.processedWebhookEvent.create({ data: { id: event.id, provider: 'stripe', type: event.type } });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
    return { received: true };
  }

  private async dispatchStripe(event: Stripe.Event) {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object;
        const orderId = await this.orderIdFor(pi);
        if (orderId) {
          await this.payments.markPaid(orderId, {
            source: 'stripe',
            paymentIntentId: pi.id,
            amountReceived: pi.amount_received,
            currency: pi.currency,
          });
        }
        return;
      }
      case 'payment_intent.processing': {
        const orderId = await this.orderIdFor(event.data.object);
        if (orderId) {
          await this.prisma.order.updateMany({
            where: { id: orderId, status: 'pending_payment' },
            data: { status: 'payment_processing' },
          });
        }
        return;
      }
      case 'payment_intent.payment_failed': {
        const pi = event.data.object;
        const orderId = await this.orderIdFor(pi);
        if (!orderId) return;
        // The customer can try another card on the same order, so it stays payable.
        await this.prisma.order.updateMany({
          where: { id: orderId, status: 'payment_processing' },
          data: { status: 'pending_payment' },
        });
        await this.prisma.payment.updateMany({ where: { orderId }, data: { status: 'failed' } });
        await this.orders.addEvent(orderId, 'payment_failed', {
          reason: pi.last_payment_error?.message ?? 'The payment was declined',
        });
        return;
      }
      case 'payment_intent.canceled': {
        const orderId = await this.orderIdFor(event.data.object);
        if (!orderId) return;
        const res = await this.prisma.order.updateMany({
          where: { id: orderId, status: { in: UNPAID } },
          data: { status: 'cancelled' },
        });
        await this.prisma.payment.updateMany({ where: { orderId }, data: { status: 'cancelled' } });
        if (res.count) await this.orders.addEvent(orderId, 'cancelled', { reason: 'Payment cancelled' });
        return;
      }
      case 'charge.refunded': {
        const charge = event.data.object;
        const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
        if (!piId || charge.amount_refunded < charge.amount) return; // partial refunds don't change the order
        const payment = await this.prisma.payment.findUnique({ where: { stripePaymentIntentId: piId } });
        if (!payment) return;
        await this.refundOrder(payment.orderId);
        return;
      }
      default:
        this.log.debug(`Ignored Stripe event ${event.type}`);
    }
  }

  private async refundOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status === 'refunded') return;
    await this.prisma.$transaction([
      this.prisma.order.update({ where: { id: orderId }, data: { status: 'refunded' } }),
      this.prisma.payment.updateMany({ where: { orderId }, data: { status: 'refunded' } }),
    ]);
    let providerCancelled: boolean | undefined;
    if (order.providerOrderId && !['shipped', 'delivered'].includes(order.status)) {
      // Printify only cancels orders that are not in production yet.
      providerCancelled = await this.provider.cancelOrder(order.providerOrderId);
    }
    await this.orders.addEvent(orderId, 'refunded', { providerCancelled });
  }

  private async orderIdFor(pi: Stripe.PaymentIntent): Promise<string | null> {
    if (pi.metadata?.orderId) return pi.metadata.orderId;
    const payment = await this.prisma.payment.findUnique({ where: { stripePaymentIntentId: pi.id } });
    return payment?.orderId ?? null;
  }

  /** Printify tells us an order changed; the worker then reads the order from Printify itself. */
  async handlePrintify(rawBody: Buffer | undefined, signature: string | undefined) {
    const secret = this.config.get('PRINTIFY_WEBHOOK_SECRET', { infer: true });
    if (!secret) throw new NotFoundException('Printify webhooks are not configured');
    if (!rawBody || !verifyPrintifySignature(secret, rawBody, signature)) {
      throw new BadRequestException('Invalid signature');
    }
    let body: { type?: string; resource?: { id?: string | number; type?: string } };
    try {
      body = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid JSON');
    }
    const providerOrderId = body.resource?.type === 'order' && body.resource.id != null ? String(body.resource.id) : null;
    if (!providerOrderId) return { received: true };
    const order = await this.prisma.order.findUnique({ where: { providerOrderId } });
    if (order) await this.queue.enqueueSync(order.id);
    return { received: true };
  }
}
