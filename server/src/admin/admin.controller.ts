import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('orders')
  orders(@Query('status') status?: string, @Query('take') take?: string, @Query('skip') skip?: string) {
    return this.admin.listOrders(status || undefined, Number(take) || 50, Number(skip) || 0);
  }

  @HttpCode(200)
  @Post('orders/:id/retry')
  retry(@Param('id') id: string) {
    return this.admin.retryFulfilment(id);
  }
}
