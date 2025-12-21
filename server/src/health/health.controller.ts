import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private healthService: HealthService) {}

  @Get()
  async checkHealth() {
    return this.healthService.check();
  }

  @Get('ready')
  async checkReadiness() {
    return this.healthService.checkReadiness();
  }

  @Get('live')
  async checkLiveness() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
