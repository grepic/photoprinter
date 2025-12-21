import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class HealthService {
  private redis: Redis;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const redisUrl = this.configService.get('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
  }

  async check() {
    const [database, redis] = await Promise.allSettled([
      this.checkDatabase(),
      this.checkRedis(),
    ]);

    const isHealthy = database.status === 'fulfilled' && redis.status === 'fulfilled';

    return {
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: database.status === 'fulfilled' ? database.value : { status: 'down', error: (database as any).reason?.message },
        redis: redis.status === 'fulfilled' ? redis.value : { status: 'down', error: (redis as any).reason?.message },
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    };
  }

  async checkReadiness() {
    try {
      await this.checkDatabase();
      await this.checkRedis();
      return { status: 'ready', timestamp: new Date().toISOString() };
    } catch (error) {
      return { status: 'not_ready', error: error.message, timestamp: new Date().toISOString() };
    }
  }

  private async checkDatabase() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'up', responseTime: 'fast' };
    } catch (error) {
      throw new Error(`Database check failed: ${error.message}`);
    }
  }

  private async checkRedis() {
    try {
      const start = Date.now();
      await this.redis.ping();
      const responseTime = Date.now() - start;
      return { status: 'up', responseTime: `${responseTime}ms` };
    } catch (error) {
      throw new Error(`Redis check failed: ${error.message}`);
    }
  }
}
