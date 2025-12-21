import 'dotenv/config';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { OrdersProcessor } from './processors/orders.processor';
import { ImagesProcessor } from './processors/images.processor';
import { CalendarProcessor } from './processors/calendar.processor';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});

console.log('🔄 Starting SnapPrint Pro Worker...');

// Orders worker
const ordersWorker = new Worker(
  'orders',
  async (job) => {
    const processor = new OrdersProcessor();

    switch (job.name) {
      case 'submit-to-provider':
        return processor.submitToProvider(job.data.orderId);
      case 'sync-status':
        return processor.syncStatus(job.data.orderId);
      default:
        console.warn(`Unknown job type: ${job.name}`);
    }
  },
  { connection }
);

// Images worker
const imagesWorker = new Worker(
  'images',
  async (job) => {
    const processor = new ImagesProcessor();

    switch (job.name) {
      case 'render-design':
        return processor.renderDesign(job.data.designId);
      default:
        console.warn(`Unknown job type: ${job.name}`);
    }
  },
  { connection }
);

// Calendar worker
const calendarWorker = new Worker(
  'calendar',
  async (job) => {
    const processor = new CalendarProcessor();

    switch (job.name) {
      case 'generate-calendar':
        return processor.generateCalendar(job.data.orderId);
      default:
        console.warn(`Unknown job type: ${job.name}`);
    }
  },
  { connection }
);

// Event handlers
[ordersWorker, imagesWorker, calendarWorker].forEach((worker) => {
  worker.on('completed', (job) => {
    console.log(`✅ Job ${job.id} in queue ${worker.name} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Job ${job?.id} in queue ${worker.name} failed:`, err.message);
  });
});

console.log('✅ Worker started successfully');
console.log('📋 Listening to queues: orders, images, calendar');

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 Shutting down worker...');
  await Promise.all([
    ordersWorker.close(),
    imagesWorker.close(),
    calendarWorker.close(),
  ]);
  await connection.quit();
  process.exit(0);
});
