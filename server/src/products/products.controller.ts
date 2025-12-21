import { Controller, Get, Param, Query } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductType } from '@snapprint/shared';

@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Get()
  async findAllCatalogItems(@Query('type') type?: ProductType) {
    const items = await this.productsService.findAllCatalogItems(type);

    return items.map(item => ({
      ...item,
      variants: item.variants.map(v => ({
        ...v,
        metadata: JSON.parse(v.metadataJson),
      })),
    }));
  }

  @Get(':id')
  async findCatalogItem(@Param('id') id: string) {
    const item = await this.productsService.findCatalogItem(id);

    return {
      ...item,
      variants: item.variants.map(v => ({
        ...v,
        metadata: JSON.parse(v.metadataJson),
      })),
    };
  }

  @Get('variants/:id')
  async findVariant(@Param('id') id: string) {
    return this.productsService.findVariant(id);
  }
}
