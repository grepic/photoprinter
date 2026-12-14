import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import type { Env } from './config/env.validation';
import { paymentModeOf } from './config/env.validation';

async function bootstrap() {
  // rawBody keeps the exact bytes for Stripe and Printify webhook signatures.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  const config = app.get(ConfigService<Env, true>);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: '1mb' });

  const origins = config
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  // The mobile app is not a browser and needs no CORS; only listed web origins (admin) get it.
  app.enableCors({ origin: origins.length ? origins : false });

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const port = config.get('API_PORT', { infer: true });
  await app.listen(port, '0.0.0.0');

  const log = new Logger('Bootstrap');
  log.log(`API listening on port ${port} (${config.get('NODE_ENV', { infer: true })})`);
  log.log(
    `Payments: ${paymentModeOf({ STRIPE_SECRET_KEY: config.get('STRIPE_SECRET_KEY', { infer: true }) })}, ` +
      `print provider: ${config.get('PRINT_PROVIDER', { infer: true })}, ` +
      `storage: ${config.get('STORAGE_PROVIDER', { infer: true })}`,
  );
}

bootstrap();
