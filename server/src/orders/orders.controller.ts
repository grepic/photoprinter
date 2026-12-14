import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { quoteSchema } from '@snapprint/shared';
import { z } from 'zod';
import { ZodPipe } from '../common/zod-validation.pipe';
import { AccountGuard } from '../auth/guards/account.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard, AccountGuard)
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('quote')
  quote(@CurrentUser() user: AuthUser, @Body(new ZodPipe(quoteSchema)) dto: z.infer<typeof quoteSchema>) {
    return this.ordersService.publicQuote(user.sub, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.ordersService.findAll(user.sub);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.findOne(id, user.sub);
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.cancelUnpaid(id, user.sub);
  }
}
