import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { AddressesService } from '../addresses/addresses.service';
import { DesignsService } from '../designs/designs.service';
import { PrintifyProvider } from '../providers/printify.provider';
import {
  ShippingEstimateRequest,
  ShippingEstimateResponse,
  OrderStatus,
  CalendarData,
} from '@snapprint/shared';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private productsService: ProductsService,
    private addressesService: AddressesService,
    private designsService: DesignsService,
    private printifyProvider: PrintifyProvider,
  ) {}

  async estimateShipping(
    userId: string,
    dto: ShippingEstimateRequest
  ): Promise<ShippingEstimateResponse> {
    // Get address
    const address = await this.addressesService.findOne(dto.addressId, userId);

    // Get variants and validate
    const variants = await Promise.all(
      dto.items.map(item => this.productsService.findVariant(item.productVariantId))
    );

    // Get shipping from provider
    const shippingRate = await this.printifyProvider.getShippingRates(
      {
        recipientName: address.recipientName,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        zip: address.zip,
        country: address.country,
        phone: address.phone,
      },
      dto.items.map(item => ({
        variantId: variants.find(v => v.id === item.productVariantId)?.providerVariantId,
        quantity: item.quantity,
      }))
    );

    // Calculate tax (simple 8% for now - you'd use a real tax service)
    const subtotal = dto.items.reduce((sum, item) => {
      const variant = variants.find(v => v.id === item.productVariantId);
      return sum + (variant.priceCents * item.quantity);
    }, 0);

    const taxCents = Math.round(subtotal * 0.08);

    return {
      shippingCents: shippingRate.standard,
      taxCents,
      estimatedDays: shippingRate.estimatedDays,
    };
  }

  async createOrder(
    userId: string,
    data: {
      designId: string;
      productVariantId: string;
      quantity: number;
      addressId: string;
      calendarData?: CalendarData;
    }
  ) {
    // Validate design ownership
    const design = await this.designsService.findOne(data.designId, userId);

    // Get variant
    const variant = await this.productsService.findVariant(data.productVariantId);

    // Get address
    const address = await this.addressesService.findOne(data.addressId, userId);

    // Calculate costs
    const subtotalCents = variant.priceCents * data.quantity;

    const shippingEstimate = await this.estimateShipping(userId, {
      addressId: data.addressId,
      items: [{ productVariantId: data.productVariantId, quantity: data.quantity }],
    });

    const totalCents = subtotalCents + shippingEstimate.shippingCents + shippingEstimate.taxCents;

    // Create order
    const order = await this.prisma.order.create({
      data: {
        userId,
        designId: data.designId,
        productVariantId: data.productVariantId,
        quantity: data.quantity,
        status: 'pending_payment',
        provider: 'printify',
        shippingSnapshotJson: JSON.stringify({
          recipientName: address.recipientName,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          zip: address.zip,
          country: address.country,
          phone: address.phone,
        }),
        subtotalCents,
        shippingCents: shippingEstimate.shippingCents,
        taxCents: shippingEstimate.taxCents,
        totalCents,
        currency: 'usd',
        calendarDataJson: data.calendarData ? JSON.stringify(data.calendarData) : null,
      },
    });

    // Create initial event
    await this.createEvent(order.id, 'created', {});

    return order;
  }

  async findAll(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: {
        design: true,
        productVariant: {
          include: {
            catalogItem: true,
          },
        },
        events: {
          orderBy: { createdAt: 'desc' },
        },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(order => ({
      ...order,
      shippingSnapshot: JSON.parse(order.shippingSnapshotJson),
      calendarData: order.calendarDataJson ? JSON.parse(order.calendarDataJson) : null,
      design: {
        ...order.design,
        editorState: JSON.parse(order.design.editorStateJson),
      },
      productVariant: {
        ...order.productVariant,
        metadata: JSON.parse(order.productVariant.metadataJson),
      },
      events: order.events.map(e => ({
        ...e,
        payload: JSON.parse(e.payloadJson),
      })),
    }));
  }

  async findOne(id: string, userId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      include: {
        design: true,
        productVariant: {
          include: {
            catalogItem: true,
          },
        },
        events: {
          orderBy: { createdAt: 'desc' },
        },
        payment: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      ...order,
      shippingSnapshot: JSON.parse(order.shippingSnapshotJson),
      calendarData: order.calendarDataJson ? JSON.parse(order.calendarDataJson) : null,
      design: {
        ...order.design,
        editorState: JSON.parse(order.design.editorStateJson),
      },
      productVariant: {
        ...order.productVariant,
        metadata: JSON.parse(order.productVariant.metadataJson),
      },
      events: order.events.map(e => ({
        ...e,
        payload: JSON.parse(e.payloadJson),
      })),
    };
  }

  async updateStatus(orderId: string, status: OrderStatus, metadata?: any) {
    const order = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        ...(metadata?.trackingNumber && { trackingNumber: metadata.trackingNumber }),
        ...(metadata?.trackingUrl && { trackingUrl: metadata.trackingUrl }),
      },
    });

    await this.createEvent(orderId, status as any, metadata || {});

    return order;
  }

  async setProviderOrderId(orderId: string, providerOrderId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { providerOrderId },
    });
  }

  async createEvent(orderId: string, type: string, payload: any) {
    return this.prisma.orderEvent.create({
      data: {
        orderId,
        type,
        payloadJson: JSON.stringify(payload),
      },
    });
  }
}
