import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { JOBS, ORDERS_QUEUE, fulfilJobId, type OrderJobData } from '@snapprint/core';
import type { Env } from '../config/env.validation';

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly log = new Logger(QueueService.name);
  readonly connection: IORedis;
  private readonly orders: Queue<OrderJobData>;

  constructor(config: ConfigService<Env, true>) {
    this.connection = new IORedis(config.get('REDIS_URL', { infer: true }), { maxRetriesPerRequest: null });
    this.orders = new Queue<OrderJobData>(ORDERS_QUEUE, { connection: this.connection });
  }

  /** Idempotent: the job id is the order id, so a second call for the same order is ignored. */
  async enqueueFulfilment(orderId: string) {
    await this.orders.add(
      JOBS.fulfil,
      { orderId },
      {
        jobId: fulfilJobId(orderId),
        attempts: 6,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
    this.log.log(`Fulfilment queued for order ${orderId}`);
  }

  /** Re-runs fulfilment of an order that failed (admin action). */
  async retryFulfilment(orderId: string) {
    const existing = await this.orders.getJob(fulfilJobId(orderId));
    if (existing) await existing.remove().catch(() => undefined);
    await this.enqueueFulfilment(orderId);
  }

  async enqueueSync(orderId: string) {
    await this.orders.add(JOBS.sync, { orderId }, { attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 1000 });
  }

  async ping(): Promise<boolean> {
    return (await this.connection.ping()) === 'PONG';
  }

  async onModuleDestroy() {
    await this.orders.close();
    await this.connection.quit().catch(() => undefined);
  }
}
