import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queue/queue.service';

async function timed(fn: () => Promise<unknown>) {
  const start = Date.now();
  try {
    await fn();
    return { status: 'up' as const, ms: Date.now() - start };
  } catch (e) {
    return { status: 'down' as const, error: (e as Error).message };
  }
}

@Injectable()
export class HealthService {
  constructor(
    private prisma: PrismaService,
    private queue: QueueService,
  ) {}

  async check() {
    const [database, redis] = await Promise.all([
      timed(() => this.prisma.$queryRaw`SELECT 1`),
      timed(() => this.queue.ping()),
    ]);
    return {
      status: database.status === 'up' && redis.status === 'up' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks: { database, redis },
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
