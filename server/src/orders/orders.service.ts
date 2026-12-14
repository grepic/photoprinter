import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import type { AnyPrintProvider, Storage } from '@snapprint/core';
import type { CalendarData, QuoteRequest, QuoteResponse, ShippingSnapshot } from '@snapprint/shared';
import type { Env } from '../config/env.validation';
import { parseJson } from '../common/json';
import { PRINT_PROVIDER, STORAGE } from '../core/tokens';
import { PrismaService } from '../prisma/prisma.service';
import { AddressesService, shippingSnapshotOf } from '../addresses/addresses.service';
import { ProductsService, variantMetadata, type VariantWithItem } from '../products/products.service';
import { computeTotals } from './pricing';

const URL_TTL = 24 * 3600;

const orderInclude = {
  productVariant: { include: { catalogItem: true } },
  design: true,
  events: { orderBy: { createdAt: 'desc' } },
  payment: true,
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface PricedQuote extends QuoteResponse {
  variant: VariantWithItem;
  shipping: ShippingSnapshot;
}

@Injectable()
export class OrdersService {
  private readonly log = new Logger(OrdersService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService<Env, true>,
    private products: ProductsService,
    private addresses: AddressesService,
    @Inject(PRINT_PROVIDER) private provider: AnyPrintProvider,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  /** Price of an order: item price × quantity, the provider's shipping price and tax. */
  async quote(userId: string, dto: QuoteRequest): Promise<PricedQuote> {
    const [variant, address] = await Promise.all([
      this.products.getOrderableVariant(dto.productVariantId),
      this.addresses.findOne(dto.addressId, userId),
    ]);
    const shipping = shippingSnapshotOf(address);
    const meta = variantMetadata(variant);
    let rate;
    try {
      rate = await this.provider.getShippingRates(shipping, [
        {
          variantId: variant.providerVariantId,
          blueprintId: meta.blueprintId,
          printProviderId: meta.printProviderId,
          quantity: dto.quantity,
        },
      ]);
    } catch (e) {
      this.log.warn(`Shipping quote failed for variant ${variant.id}: ${(e as Error).message}`);
      throw new BadGatewayException(
        'The shipping price is not available for this address right now. Check the address or try again later.',
      );
    }
    const totals = computeTotals({
      unitPriceCents: variant.priceCents,
      quantity: dto.quantity,
      shippingCents: rate.standard,
      taxRatePercent: this.config.get('TAX_RATE_PERCENT', { infer: true }),
    });
    return {
      ...totals,
      currency: this.config.get('CURRENCY', { infer: true }),
      estimatedDays: rate.estimatedDays,
      variant,
      shipping,
    };
  }

  async publicQuote(userId: string, dto: QuoteRequest): Promise<QuoteResponse> {
    const { variant: _v, shipping: _s, ...quote } = await this.quote(userId, dto);
    return quote;
  }

  async findAll(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return Promise.all(orders.map((o) => this.serialize(o)));
  }

  async findOne(id: string, userId: string) {
    const order = await this.prisma.order.findFirst({ where: { id, userId }, include: orderInclude });
    if (!order) throw new NotFoundException('Order not found');
    return this.serialize(order);
  }

  /** The customer may drop an order they have not paid for. */
  async cancelUnpaid(id: string, userId: string) {
    const changed = await this.prisma.order.updateMany({
      where: { id, userId, status: { in: ['pending_payment', 'payment_failed'] } },
      data: { status: 'cancelled' },
    });
    if (!changed.count) throw new BadRequestException('Only unpaid orders can be cancelled here');
    await this.addEvent(id, 'cancelled', { reason: 'Cancelled before payment' });
    return this.findOne(id, userId);
  }

  addEvent(orderId: string, type: string, payload: Record<string, unknown> = {}) {
    return this.prisma.orderEvent.create({ data: { orderId, type, payloadJson: JSON.stringify(payload) } });
  }

  async serialize(o: OrderWithRelations) {
    const { shippingSnapshotJson, calendarDataJson, printFilesJson: _files, productVariant, design, events, payment, ...rest } = o;
    const { metadataJson: _meta, ...variant } = productVariant;
    return {
      ...rest,
      shippingSnapshot: parseJson<ShippingSnapshot | null>(shippingSnapshotJson, null),
      calendarData: parseJson<CalendarData | null>(calendarDataJson, null),
      productVariant: { ...variant, metadata: variantMetadata(productVariant) },
      design: {
        id: design.id,
        previewUrl: design.previewKey ? await this.storage.signedGetUrl(design.previewKey, URL_TTL) : null,
      },
      events: events.map((e) => ({
        id: e.id,
        type: e.type,
        payload: parseJson<Record<string, unknown>>(e.payloadJson, {}),
        createdAt: e.createdAt,
      })),
      payment: payment
        ? { status: payment.status, provider: payment.provider, amountCents: payment.amountCents, currency: payment.currency }
        : null,
    };
  }
}
