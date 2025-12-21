import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { shippingEstimateSchema } from '@snapprint/shared';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Post('shipping-estimate')
  async estimateShipping(@CurrentUser() user: any, @Body() dto: any) {
    const validated = shippingEstimateSchema.parse(dto);
    return this.ordersService.estimateShipping(user.sub, validated);
  }

  @Get()
  async findAll(@CurrentUser() user: any) {
    return this.ordersService.findAll(user.sub);
  }

  @Get(':id')
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.ordersService.findOne(id, user.sub);
  }
}
