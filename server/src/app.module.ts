import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AddressesModule } from './addresses/addresses.module';
import { ImagesModule } from './images/images.module';
import { DesignsModule } from './designs/designs.module';
import { TemplatesModule } from './templates/templates.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { StorageModule } from './storage/storage.module';
import { ProvidersModule } from './providers/providers.module';
import { QueueModule } from './queue/queue.module';
import { HealthModule } from './health/health.module';
import { LoggerModule } from './common/logger/logger.module';
import { CacheModule } from './common/cache/cache.module';
import { EmailModule } from './email/email.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => {
        const { validateEnv } = require('./config/env.validation');
        return validateEnv(config);
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    PrismaModule,
    LoggerModule,
    CacheModule,
    EmailModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AddressesModule,
    ImagesModule,
    DesignsModule,
    TemplatesModule,
    ProductsModule,
    OrdersModule,
    PaymentsModule,
    WebhooksModule,
    StorageModule,
    ProvidersModule,
    QueueModule,
  ],
})
export class AppModule {}
