import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import Stripe from 'stripe';
import { CreatePaymentIntentRequest } from '@snapprint/shared';

@Injectable()
export class PaymentsService {
  private stripe: Stripe;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private ordersService: OrdersService,
  ) {
    this.stripe = new Stripe(this.configService.get('STRIPE_SECRET_KEY'), {
      apiVersion: '2024-12-18.acacia',
    });
  }

  async createPaymentIntent(userId: string, dto: CreatePaymentIntentRequest) {
    // Create order first
    const order = await this.ordersService.createOrder(userId, {
      designId: dto.designId,
      productVariantId: dto.productVariantId,
      quantity: dto.quantity,
      addressId: dto.addressId,
      calendarData: dto.calendarData,
    });

    // Create payment intent
    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: order.totalCents,
      currency: order.currency,
      metadata: {
        orderId: order.id,
        userId: userId,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Create payment record
    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        stripePaymentIntentId: paymentIntent.id,
        status: 'pending',
        amountCents: order.totalCents,
        currency: order.currency,
      },
    });

    await this.ordersService.createEvent(order.id, 'payment_initiated', {
      paymentIntentId: paymentIntent.id,
    });

    return {
      clientSecret: paymentIntent.client_secret,
      orderId: order.id,
      amountCents: order.totalCents,
    };
  }

  async handlePaymentSuccess(paymentIntentId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
      include: { order: true },
    });

    if (!payment) {
      console.error(`Payment not found for intent: ${paymentIntentId}`);
      return;
    }

    // Update payment status
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'succeeded' },
    });

    // Update order status
    await this.ordersService.updateStatus(payment.orderId, 'paid', {
      paymentIntentId,
    });

    console.log(`✅ Payment succeeded for order ${payment.orderId}`);

    return payment.order;
  }

  async handlePaymentFailed(paymentIntentId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
    });

    if (!payment) {
      return;
    }

    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'failed' },
    });

    await this.ordersService.updateStatus(payment.orderId, 'payment_failed', {
      paymentIntentId,
    });

    console.log(`❌ Payment failed for order ${payment.orderId}`);
  }
}
