import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { ProductsModule } from '../products/products.module';
import { AddressesModule } from '../addresses/addresses.module';
import { DesignsModule } from '../designs/designs.module';
import { ProvidersModule } from '../providers/providers.module';

@Module({
  imports: [ProductsModule, AddressesModule, DesignsModule, ProvidersModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
