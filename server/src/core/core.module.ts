import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPrintProvider, createStorage } from '@snapprint/core';
import type { Env } from '../config/env.validation';
import { PRINT_PROVIDER, STORAGE } from './tokens';
import { TemplateAssetsService } from './template-assets.service';

/** Storage and print provider from @snapprint/core, shared by every module. */
@Global()
@Module({
  providers: [
    {
      provide: STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createStorage({
          STORAGE_PROVIDER: config.get('STORAGE_PROVIDER') === 'local' ? 'local' : 's3',
          AWS_ACCESS_KEY_ID: config.get('AWS_ACCESS_KEY_ID'),
          AWS_SECRET_ACCESS_KEY: config.get('AWS_SECRET_ACCESS_KEY'),
          AWS_REGION: config.get('AWS_REGION'),
          AWS_S3_BUCKET: config.get('AWS_S3_BUCKET'),
          S3_ENDPOINT: config.get('S3_ENDPOINT'),
          S3_PUBLIC_ENDPOINT: config.get('S3_PUBLIC_ENDPOINT'),
          LOCAL_STORAGE_DIR: config.get('LOCAL_STORAGE_DIR'),
          PUBLIC_API_URL: config.get('PUBLIC_API_URL'),
          FILE_URL_SECRET: config.get('FILE_URL_SECRET'),
          JWT_ACCESS_SECRET: config.get('JWT_ACCESS_SECRET'),
        }),
    },
    {
      provide: PRINT_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createPrintProvider({
          PRINT_PROVIDER: config.get('PRINT_PROVIDER'),
          PRINTIFY_API_TOKEN: config.get('PRINTIFY_API_TOKEN'),
          PRINTIFY_SHOP_ID: config.get('PRINTIFY_SHOP_ID'),
          PRINTIFY_SEND_TO_PRODUCTION: String(config.get('PRINTIFY_SEND_TO_PRODUCTION')),
          MOCK_PROVIDER_STEP_SECONDS: String(config.get('MOCK_PROVIDER_STEP_SECONDS')),
        }),
    },
    TemplateAssetsService,
  ],
  exports: [STORAGE, PRINT_PROVIDER, TemplateAssetsService],
})
export class CoreModule {}
