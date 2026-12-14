import { STICKER_CATEGORY } from '@snapprint/shared';
import { create } from 'zustand';
import api, { errorMessage } from '../services/api';
import type { TemplateItem } from '../types';

export type TemplateKind = 'frames' | 'stickers';

interface TemplateList {
  items: TemplateItem[] | null;
  loading: boolean;
  error: string | null;
}

interface TemplatesStore {
  frames: TemplateList;
  stickers: TemplateList;
  /** Loads the list once; pass force to reload. */
  load: (kind: TemplateKind, force?: boolean) => Promise<void>;
}

const emptyList: TemplateList = { items: null, loading: false, error: null };

function patch(kind: TemplateKind, list: TemplateList): Partial<TemplatesStore> {
  return kind === 'frames' ? { frames: list } : { stickers: list };
}

export const useTemplatesStore = create<TemplatesStore>()((set, get) => ({
  frames: emptyList,
  stickers: emptyList,

  load: async (kind, force = false) => {
    const current = get()[kind];
    if (current.loading || (current.items && !force)) return;
    set(patch(kind, { ...current, loading: true, error: null }));
    try {
      const response = await api.get<TemplateItem[]>('/templates', {
        params: kind === 'stickers' ? { category: STICKER_CATEGORY } : undefined,
      });
      const items =
        kind === 'frames'
          ? response.data.filter((template) => template.category !== STICKER_CATEGORY)
          : response.data;
      set(patch(kind, { items, loading: false, error: null }));
    } catch (error) {
      set(patch(kind, { ...get()[kind], loading: false, error: errorMessage(error) }));
    }
  },
}));
