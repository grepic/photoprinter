import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { QueueService } from '../queue/queue.service';

const PAID_STATUSES = [
  'paid',
  'rendering',
  'fulfillment_failed',
  'submitted_to_provider',
  'provider_processing',
  'in_production',
  'shipped',
  'delivered',
];

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private orders: OrdersService,
    private queue: QueueService,
  ) {}

  async stats() {
    const [byStatus, revenue, customers] = await Promise.all([
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.order.aggregate({ where: { status: { in: PAID_STATUSES } }, _sum: { totalCents: true } }),
      this.prisma.user.count({ where: { role: { not: 'guest' } } }),
    ]);
    return {
      ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
      revenueCents: revenue._sum.totalCents ?? 0,
      customers,
    };
  }

  async listOrders(status?: string, take = 50, skip = 0) {
    const where = status ? { status } : {};
    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: Math.min(Math.max(take, 1), 200),
        skip: Math.max(skip, 0),
        include: {
          user: { select: { email: true, name: true } },
          productVariant: { include: { catalogItem: true } },
          design: true,
          events: { orderBy: { createdAt: 'desc' } },
          payment: true,
        },
      }),
    ]);
    return {
      total,
      orders: await Promise.all(
        orders.map(async ({ user, ...o }) => ({
          ...(await this.orders.serialize(o)),
          customer: user,
          failureReason: o.failureReason,
        })),
      ),
    };
  }

  /** Sends a failed order through rendering and submission again. */
  async retryFulfilment(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'fulfillment_failed' || order.providerOrderId) {
      throw new BadRequestException('Only orders that failed before reaching the print provider can be retried');
    }
    await this.prisma.order.update({ where: { id: orderId }, data: { status: 'paid', failureReason: null } });
    await this.orders.addEvent(orderId, 'note_added', { message: 'Fulfilment retried by an admin' });
    await this.queue.retryFulfilment(orderId);
    return { ok: true };
  }
}
