import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createPaymentIntentSchema, mockConfirmSchema } from '@snapprint/shared';
import { z } from 'zod';
import { ZodPipe } from '../common/zod-validation.pipe';
import { AccountGuard } from '../auth/guards/account.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user';
import { PaymentsService } from './payments.service';

@Controller('payments')
@UseGuards(JwtAuthGuard, AccountGuard)
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @HttpCode(200)
  @Post('create-intent')
  createIntent(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createPaymentIntentSchema)) dto: z.infer<typeof createPaymentIntentSchema>,
  ) {
    return this.paymentsService.createIntent(user.sub, dto);
  }

  @HttpCode(200)
  @Post('mock-confirm')
  mockConfirm(@CurrentUser() user: AuthUser, @Body(new ZodPipe(mockConfirmSchema)) dto: z.infer<typeof mockConfirmSchema>) {
    return this.paymentsService.mockConfirm(user.sub, dto.orderId);
  }
}
