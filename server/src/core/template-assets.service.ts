import { Inject, Injectable } from '@nestjs/common';
import type { Storage } from '@snapprint/core';
import type { EditorState } from '@snapprint/shared';
import { PrismaService } from '../prisma/prisma.service';
import { STORAGE } from './tokens';

/** Loads the PNGs of the frames and stickers an editor state uses (small in-memory cache). */
@Injectable()
export class TemplateAssetsService {
  private cache = new Map<string, Buffer>();
  private static readonly MAX = 64;

  constructor(
    private prisma: PrismaService,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  static templateIds(state: Pick<EditorState, 'overlays' | 'stickers'>): string[] {
    return [...new Set([...state.overlays.map((o) => o.templateId), ...state.stickers.map((s) => s.templateId)])];
  }

  /** Returns the assets by template id; throws listing unknown ids. */
  async load(ids: string[]): Promise<Map<string, Buffer>> {
    const result = new Map<string, Buffer>();
    const missing = ids.filter((id) => !this.cache.has(id));
    if (missing.length) {
      const templates = await this.prisma.template.findMany({ where: { id: { in: missing }, isActive: true } });
      const unknown = missing.filter((id) => !templates.some((t) => t.id === id));
      if (unknown.length) throw new UnknownTemplateError(unknown);
      for (const t of templates) {
        if (this.cache.size >= TemplateAssetsService.MAX) {
          this.cache.delete(this.cache.keys().next().value as string);
        }
        this.cache.set(t.id, await this.storage.get(t.overlayAssetKey));
      }
    }
    for (const id of ids) result.set(id, this.cache.get(id) as Buffer);
    return result;
  }
}

export class UnknownTemplateError extends Error {
  constructor(public ids: string[]) {
    super(`Unknown or inactive template: ${ids.join(', ')}`);
  }
}
