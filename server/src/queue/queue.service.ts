import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue('orders') private ordersQueue: Queue,
    @InjectQueue('images') private imagesQueue: Queue,
    @InjectQueue('calendar') private calendarQueue: Queue,
  ) {}

  async addSubmitOrderJob(orderId: string) {
    return this.ordersQueue.add('submit-to-provider', { orderId });
  }

  async addSyncOrderStatusJob(orderId: string) {
    return this.ordersQueue.add('sync-status', { orderId });
  }

  async addRenderImageJob(designId: string) {
    return this.imagesQueue.add('render-design', { designId });
  }

  async addGenerateCalendarJob(orderId: string) {
    return this.calendarQueue.add('generate-calendar', { orderId });
  }
}
