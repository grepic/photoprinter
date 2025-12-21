import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { createPaymentIntentSchema } from '@snapprint/shared';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('create-intent')
  async createPaymentIntent(@CurrentUser() user: any, @Body() dto: any) {
    const validated = createPaymentIntentSchema.parse(dto);
    return this.paymentsService.createPaymentIntent(user.sub, validated);
  }
}
