import { Controller, ForbiddenException, Get, Header, Inject, NotFoundException, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { fileUrlSecret, verifyFileUrl, type Storage } from '@snapprint/core';
import type { PublicConfig } from '@snapprint/shared';
import { STORAGE } from '../core/tokens';
import { Env, paymentModeOf } from '../config/env.validation';

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  pdf: 'application/pdf',
};

@Controller()
export class PublicController {
  constructor(
    private config: ConfigService<Env, true>,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  /** What the app needs to know before sign-in: how to pay. */
  @Get('config')
  getConfig(): PublicConfig {
    const mode = paymentModeOf({ STRIPE_SECRET_KEY: this.config.get('STRIPE_SECRET_KEY', { infer: true }) });
    return {
      paymentMode: mode,
      stripePublishableKey: mode === 'stripe' ? this.config.get('STRIPE_PUBLISHABLE_KEY', { infer: true }) ?? null : null,
      currency: this.config.get('CURRENCY', { infer: true }),
      printProvider: this.config.get('PRINT_PROVIDER', { infer: true }),
    };
  }

  /** Serves files of the local storage through signed, expiring links (development storage only). */
  @Get('files')
  @Header('Cache-Control', 'private, max-age=3600')
  async getFile(
    @Query('key') key: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    if (this.storage.kind !== 'local') throw new NotFoundException();
    const secret = fileUrlSecret({
      FILE_URL_SECRET: this.config.get('FILE_URL_SECRET', { infer: true }),
      JWT_ACCESS_SECRET: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
    });
    if (!key || !sig || !verifyFileUrl(secret, key, Number(exp), sig)) {
      throw new ForbiddenException('Link expired or invalid');
    }
    let body: Buffer;
    try {
      body = await this.storage.get(key);
    } catch {
      throw new NotFoundException();
    }
    const ext = key.split('.').pop()?.toLowerCase() ?? '';
    res.type(CONTENT_TYPES[ext] ?? 'application/octet-stream').send(body);
  }
}
