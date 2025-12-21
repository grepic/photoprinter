import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TemplateCategory } from '@snapprint/shared';

@Injectable()
export class TemplatesService {
  constructor(private prisma: PrismaService) {}

  async findAll(category?: TemplateCategory) {
    return this.prisma.template.findMany({
      where: {
        isActive: true,
        ...(category && { category }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByCategory(category: TemplateCategory) {
    return this.prisma.template.findMany({
      where: { category, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(data: {
    name: string;
    category: string;
    overlayAssetKey: string;
    thumbnailKey: string;
  }) {
    return this.prisma.template.create({ data });
  }
}
