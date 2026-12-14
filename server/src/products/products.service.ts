import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ProductCatalogItem, ProductVariant } from '@prisma/client';
import type { ProductType, ProductVariantMetadata } from '@snapprint/shared';
import type { Env } from '../config/env.validation';
import { parseJson } from '../common/json';
import { PrismaService } from '../prisma/prisma.service';

export type VariantWithItem = ProductVariant & { catalogItem: ProductCatalogItem };

export const variantMetadata = (v: Pick<ProductVariant, 'metadataJson'>) =>
  parseJson<ProductVariantMetadata>(v.metadataJson, {});

function serializeVariant(v: ProductVariant) {
  const { metadataJson, ...rest } = v;
  return { ...rest, metadata: parseJson<ProductVariantMetadata>(metadataJson, {}) };
}

const PRODUCT_TYPES: ProductType[] = ['print', 'poster', 'canvas', 'calendar'];

@Injectable()
export class ProductsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService<Env, true>,
  ) {}

  /** Products sold through the configured print provider only. */
  private get provider() {
    return this.config.get('PRINT_PROVIDER', { infer: true });
  }

  async findAll(type?: string) {
    const items = await this.prisma.productCatalogItem.findMany({
      where: {
        isActive: true,
        provider: this.provider,
        ...(type && PRODUCT_TYPES.includes(type as ProductType) ? { type } : {}),
      },
      include: { variants: { where: { isActive: true }, orderBy: { priceCents: 'asc' } } },
      orderBy: [{ type: 'asc' }, { title: 'asc' }],
    });
    return items
      .filter((i) => i.variants.length > 0)
      .map((i) => ({ ...i, variants: i.variants.map(serializeVariant) }));
  }

  async findOne(id: string) {
    const item = await this.prisma.productCatalogItem.findFirst({
      where: { id, isActive: true, provider: this.provider },
      include: { variants: { where: { isActive: true }, orderBy: { priceCents: 'asc' } } },
    });
    if (!item) throw new NotFoundException('Product not found');
    return { ...item, variants: item.variants.map(serializeVariant) };
  }

  /** An orderable variant of the configured provider, or 404. */
  async getOrderableVariant(id: string): Promise<VariantWithItem> {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id, isActive: true, catalogItem: { isActive: true, provider: this.provider } },
      include: { catalogItem: true },
    });
    if (!variant) throw new NotFoundException('This product is not available');
    return variant;
  }
}
