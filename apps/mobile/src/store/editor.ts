import {
  EDITOR_PRESETS,
  LAYOUTS,
  type EditorLayout,
  type EditorLayoutId,
  type FrameStyleId,
  type EditorAspectRatio,
  type EditorFilter,
  type EditorOverlay,
  type EditorPreset,
  type EditorState,
  type EditorSticker,
  type EditorText,
} from '@snapprint/shared';
import { create } from 'zustand';
import type { DesignSummary } from '../types';
import { createId } from '../utils/format';

export const MAX_OVERLAYS = 3;
export const MAX_STICKERS = 30;
export const MAX_TEXTS = 10;

export function createInitialEditorState(sourceImageKey: string): EditorState {
  return {
    sourceImageKey,
    filters: { ...EDITOR_PRESETS.none.filters },
    preset: 'none',
    overlays: [],
    stickers: [],
    texts: [],
    aspectRatio: 'original',
    rotation: 0,
  };
}

/** Drops what the server would reject while the user is still typing (empty texts). */
export function sanitizeEditorState(state: EditorState): EditorState {
  return {
    ...state,
    texts: state.texts
      .map((text) => ({ ...text, text: text.text.trim() }))
      .filter((text) => text.text.length > 0),
  };
}

/** Stable key of what the server renders, used to skip duplicate previews and saves. */
export function editorStateKey(state: EditorState): string {
  return JSON.stringify(sanitizeEditorState(state));
}

/** Places of the collage that still need a photo (0 without a layout). */
export function missingLayoutPhotos(state: EditorState): number {
  return state.layout ? Math.max(0, LAYOUTS[state.layout.id].cells.length - state.layout.photos.length) : 0;
}

export interface EditorPreview {
  uri: string;
  key: string;
}

interface EditorStore {
  editorState: EditorState | null;
  /** Local photo (or stored preview) shown until the first server preview arrives. */
  placeholderUri: string | null;
  /** Local pictures of collage photos by image key, for the layout panel. */
  photoUris: Record<string, string>;
  preview: EditorPreview | null;
  designId: string | null;
  savedKey: string | null;

  startNew: (sourceImageKey: string, localUri: string) => void;
  openDesign: (design: DesignSummary) => void;
  setPreview: (preview: EditorPreview) => void;
  markSaved: (designId: string, key: string) => void;

  updateFilters: (filters: Partial<EditorFilter>) => void;
  applyPreset: (preset: EditorPreset['name']) => void;
  rotate: () => void;
  setAspectRatio: (aspectRatio: EditorAspectRatio) => void;

  setFrameStyle: (frameStyle: FrameStyleId | null) => void;
  setLayout: (id: EditorLayoutId | null) => void;
  setLayoutPhoto: (index: number, imageKey: string, localUri: string) => void;
  removeLayoutPhoto: (index: number) => void;
  updateLayout: (changes: Partial<Pick<EditorLayout, 'gap' | 'background' | 'rounded'>>) => void;

  toggleOverlay: (templateId: string) => 'added' | 'removed' | 'limit';
  updateOverlay: (templateId: string, changes: Partial<Omit<EditorOverlay, 'templateId'>>) => void;

  addSticker: (templateId: string) => string | null;
  updateSticker: (id: string, changes: Partial<Omit<EditorSticker, 'id' | 'templateId'>>) => void;
  removeSticker: (id: string) => void;

  addText: (text: string, color: string) => string | null;
  updateText: (id: string, changes: Partial<Omit<EditorText, 'id'>>) => void;
  removeText: (id: string) => void;

  resetEdits: () => void;
  clear: () => void;
}

const empty = {
  editorState: null,
  placeholderUri: null,
  photoUris: {} as Record<string, string>,
  preview: null,
  designId: null,
  savedKey: null,
};

export const useEditorStore = create<EditorStore>()((set, get) => {
  const updateState = (update: (state: EditorState) => EditorState) =>
    set((store) => (store.editorState ? { editorState: update(store.editorState) } : {}));

  return {
    ...empty,

    startNew: (sourceImageKey, localUri) =>
      set({
        ...empty,
        editorState: createInitialEditorState(sourceImageKey),
        placeholderUri: localUri,
        photoUris: { [sourceImageKey]: localUri },
      }),

    openDesign: (design) =>
      set({
        ...empty,
        editorState: design.editorState,
        placeholderUri: design.previewUrl,
        photoUris: {},
        designId: design.id,
        savedKey: editorStateKey(design.editorState),
      }),

    setPreview: (preview) => set({ preview }),

    markSaved: (designId, key) => set({ designId, savedKey: key }),

    updateFilters: (filters) =>
      updateState((state) => ({ ...state, filters: { ...state.filters, ...filters } })),

    applyPreset: (preset) =>
      updateState((state) => ({ ...state, preset, filters: { ...EDITOR_PRESETS[preset].filters } })),

    rotate: () =>
      updateState((state) => ({
        ...state,
        rotation: (state.rotation + 90) % 360,
        // A stored crop is relative to the previous orientation.
        crop: undefined,
      })),

    setAspectRatio: (aspectRatio) =>
      updateState((state) => ({ ...state, aspectRatio, crop: undefined })),

    setFrameStyle: (frameStyle) =>
      updateState((state) => ({ ...state, frameStyle: frameStyle ?? undefined })),

    setLayout: (id) =>
      updateState((state) => {
        if (!id) return { ...state, layout: undefined };
        const photos = (state.layout?.photos ?? [state.sourceImageKey]).slice(0, LAYOUTS[id].cells.length);
        return {
          ...state,
          crop: undefined,
          rotation: 0,
          layout: { gap: 0.02, background: '#ffffff', rounded: false, ...state.layout, id, photos },
        };
      }),

    setLayoutPhoto: (index, imageKey, localUri) => {
      set((store) => ({ photoUris: { ...store.photoUris, [imageKey]: localUri } }));
      updateState((state) => {
        if (!state.layout) return state;
        const photos = [...state.layout.photos];
        photos[Math.min(index, photos.length)] = imageKey;
        return {
          ...state,
          sourceImageKey: photos[0],
          layout: { ...state.layout, photos },
        };
      });
    },

    removeLayoutPhoto: (index) =>
      updateState((state) => {
        if (!state.layout || state.layout.photos.length <= 1) return state;
        const photos = state.layout.photos.filter((_, i) => i !== index);
        return { ...state, sourceImageKey: photos[0], layout: { ...state.layout, photos } };
      }),

    updateLayout: (changes) =>
      updateState((state) => (state.layout ? { ...state, layout: { ...state.layout, ...changes } } : state)),

    toggleOverlay: (templateId) => {
      const state = get().editorState;
      if (!state) return 'limit';
      if (state.overlays.some((overlay) => overlay.templateId === templateId)) {
        updateState((s) => ({
          ...s,
          overlays: s.overlays.filter((overlay) => overlay.templateId !== templateId),
        }));
        return 'removed';
      }
      if (state.overlays.length >= MAX_OVERLAYS) return 'limit';
      const overlay: EditorOverlay = { templateId, opacity: 1, x: 0.5, y: 0.5, scale: 1, rotation: 0 };
      updateState((s) => ({ ...s, overlays: [...s.overlays, overlay] }));
      return 'added';
    },

    updateOverlay: (templateId, changes) =>
      updateState((state) => ({
        ...state,
        overlays: state.overlays.map((overlay) =>
          overlay.templateId === templateId ? { ...overlay, ...changes } : overlay
        ),
      })),

    addSticker: (templateId) => {
      const state = get().editorState;
      if (!state || state.stickers.length >= MAX_STICKERS) return null;
      const sticker: EditorSticker = { id: createId(), templateId, x: 0.5, y: 0.5, scale: 0.25, rotation: 0 };
      updateState((s) => ({ ...s, stickers: [...s.stickers, sticker] }));
      return sticker.id;
    },

    updateSticker: (id, changes) =>
      updateState((state) => ({
        ...state,
        stickers: state.stickers.map((sticker) => (sticker.id === id ? { ...sticker, ...changes } : sticker)),
      })),

    removeSticker: (id) =>
      updateState((state) => ({ ...state, stickers: state.stickers.filter((sticker) => sticker.id !== id) })),

    addText: (text, color) => {
      const state = get().editorState;
      if (!state || state.texts.length >= MAX_TEXTS) return null;
      const item: EditorText = {
        id: createId(),
        text,
        x: 0.5,
        y: 0.85,
        fontSize: 8,
        fontFamily: 'sans',
        color,
        rotation: 0,
        shadow: true,
      };
      updateState((s) => ({ ...s, texts: [...s.texts, item] }));
      return item.id;
    },

    updateText: (id, changes) =>
      updateState((state) => ({
        ...state,
        texts: state.texts.map((text) => (text.id === id ? { ...text, ...changes } : text)),
      })),

    removeText: (id) =>
      updateState((state) => ({ ...state, texts: state.texts.filter((text) => text.id !== id) })),

    resetEdits: () => updateState((state) => createInitialEditorState(state.sourceImageKey)),


    clear: () => set(empty),
  };
});
