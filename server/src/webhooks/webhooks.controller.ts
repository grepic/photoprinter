import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { WebhooksService } from './webhooks.service';

@SkipThrottle()
@Controller('webhooks')
export class WebhooksController {
  constructor(private webhooksService: WebhooksService) {}

  @HttpCode(200)
  @Post('stripe')
  stripe(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) {
    return this.webhooksService.handleStripe(req.rawBody, signature);
  }

  @HttpCode(200)
  @Post('printify')
  printify(@Req() req: RawBodyRequest<Request>, @Headers('x-pfy-signature') signature?: string) {
    return this.webhooksService.handlePrintify(req.rawBody, signature);
  }
}
