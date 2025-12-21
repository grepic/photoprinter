import { Module } from '@nestjs/common';
import { PrintifyProvider } from './printify.provider';

@Module({
  providers: [PrintifyProvider],
  exports: [PrintifyProvider],
})
export class ProvidersModule {}
