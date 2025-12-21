import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductType } from '@snapprint/shared';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async findAllCatalogItems(type?: ProductType) {
    return this.prisma.productCatalogItem.findMany({
      where: {
        isActive: true,
        ...(type && { type }),
      },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { priceCents: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findCatalogItem(id: string) {
    const item = await this.prisma.productCatalogItem.findUnique({
      where: { id },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { priceCents: 'asc' },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Product not found');
    }

    return item;
  }

  async findVariant(id: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id },
      include: {
        catalogItem: true,
      },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    return {
      ...variant,
      metadata: JSON.parse(variant.metadataJson),
    };
  }

  async createCatalogItem(data: {
    provider: string;
    providerProductId: string;
    title: string;
    description?: string;
    type: ProductType;
    thumbnailKey?: string;
  }) {
    return this.prisma.productCatalogItem.create({ data });
  }

  async createVariant(data: {
    catalogItemId: string;
    providerVariantId: string;
    title: string;
    size: string;
    priceCents: number;
    metadata: any;
  }) {
    return this.prisma.productVariant.create({
      data: {
        ...data,
        metadataJson: JSON.stringify(data.metadata),
      },
    });
  }
}
