import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthService } from './health.service';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private healthService: HealthService) {}

  /** 200 when the database and Redis answer, 503 otherwise (for load balancers and Docker). */
  @Get()
  async check() {
    const result = await this.healthService.check();
    if (result.status !== 'ok') throw new ServiceUnavailableException(result);
    return result;
  }

  @Get('live')
  live() {
    return { status: 'ok' };
  }
}
