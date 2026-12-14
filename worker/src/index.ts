import { PrismaClient } from '@prisma/client';
import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import { JOBS, ORDERS_QUEUE, createPrintProvider, createStorage, type OrderJobData } from '@snapprint/core';
import { loadEnv } from './env';
import { Deps, PermanentError } from './deps';
import { fulfilOrder, markFulfilmentFailed } from './fulfil';
import { syncAll, syncOrder } from './sync';

const log = (message: string) => console.log(`${new Date().toISOString()} [worker] ${message}`);

async function main() {
  const env = loadEnv();
  if (env.NODE_ENV === 'production' && env.PRINT_PROVIDER === 'mock') {
    throw new Error('The mock print provider is not allowed in production');
  }
  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const queue = new Queue<OrderJobData>(ORDERS_QUEUE, { connection });
  const deps: Deps = {
    prisma: new PrismaClient(),
    storage: createStorage({ ...env, STORAGE_PROVIDER: env.STORAGE_PROVIDER === 'local' ? 'local' : 's3' }),
    provider: createPrintProvider(env),
    queue,
    log,
  };

  const worker = new Worker<OrderJobData>(
    ORDERS_QUEUE,
    async (job: Job<OrderJobData>) => {
      switch (job.name) {
        case JOBS.fulfil:
          try {
            return await fulfilOrder(deps, job.data.orderId);
          } catch (e) {
            if (e instanceof PermanentError) {
              await markFulfilmentFailed(deps, job.data.orderId, e.message);
              return `failed: ${e.message}`;
            }
            throw e; // retried by BullMQ with backoff
          }
        case JOBS.sync:
          return syncOrder(deps, job.data.orderId);
        case JOBS.syncAll:
          return syncAll(deps);
        default:
          log(`Unknown job ${job.name}`);
          return 'unknown job';
      }
    },
    { connection, concurrency: env.WORKER_CONCURRENCY },
  );

  worker.on('completed', (job, result) => log(`${job.name} ${job.data?.orderId ?? ''}: ${result}`));
  worker.on('failed', async (job, err) => {
    if (!job) return;
    log(`${job.name} ${job.data?.orderId ?? ''} failed (attempt ${job.attemptsMade}): ${err.message}`);
    const outOfAttempts = job.attemptsMade >= (job.opts.attempts ?? 1);
    if (job.name === JOBS.fulfil && outOfAttempts) {
      await markFulfilmentFailed(deps, job.data.orderId, `Gave up after ${job.attemptsMade} attempts: ${err.message}`);
    }
  });

  const minutes = env.SYNC_INTERVAL_MINUTES ?? (env.PRINT_PROVIDER === 'mock' ? 1 : 30);
  await queue.upsertJobScheduler('sync-all', { every: minutes * 60_000 }, { name: JOBS.syncAll, data: { orderId: '' } });
  log(`Started: provider ${env.PRINT_PROVIDER}, storage ${env.STORAGE_PROVIDER}, sync every ${minutes} min`);

  const shutdown = async () => {
    log('Shutting down');
    await worker.close();
    await queue.close();
    await deps.prisma.$disconnect();
    await connection.quit();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
