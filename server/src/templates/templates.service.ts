import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Template } from '@prisma/client';
import type { Storage } from '@snapprint/core';
import { STICKER_CATEGORY, type TemplateWithUrls } from '@snapprint/shared';
import { PrismaService } from '../prisma/prisma.service';
import { STORAGE } from '../core/tokens';

const URL_TTL = 24 * 3600;

@Injectable()
export class TemplatesService {
  constructor(
    private prisma: PrismaService,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  /** Frames of a category, stickers (category "sticker"), or all frames when no category is given. */
  async findAll(category?: string): Promise<TemplateWithUrls[]> {
    const templates = await this.prisma.template.findMany({
      where: { isActive: true, category: category ? category : { not: STICKER_CATEGORY } },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    return Promise.all(templates.map((t) => this.withUrls(t)));
  }

  async findOne(id: string): Promise<TemplateWithUrls> {
    const t = await this.prisma.template.findFirst({ where: { id, isActive: true } });
    if (!t) throw new NotFoundException('Template not found');
    return this.withUrls(t);
  }

  private async withUrls(t: Template): Promise<TemplateWithUrls> {
    const [overlayUrl, thumbnailUrl] = await Promise.all([
      this.storage.signedGetUrl(t.overlayAssetKey, URL_TTL),
      this.storage.signedGetUrl(t.thumbnailKey, URL_TTL),
    ]);
    return {
      id: t.id,
      name: t.name,
      category: t.category as TemplateWithUrls['category'],
      overlayAssetKey: t.overlayAssetKey,
      thumbnailKey: t.thumbnailKey,
      isActive: t.isActive,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      overlayUrl,
      thumbnailUrl,
    };
  }
}
