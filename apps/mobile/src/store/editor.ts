import { create } from 'zustand';
import { EditorState, EditorFilter, EDITOR_PRESETS } from '@snapprint/shared';

interface EditorStore {
  editorState: EditorState | null;
  setEditorState: (state: EditorState) => void;
  updateFilters: (filters: Partial<EditorFilter>) => void;
  applyPreset: (preset: keyof typeof EDITOR_PRESETS) => void;
  reset: () => void;
}

export const useEditorStore = create<EditorStore>((set) => ({
  editorState: null,

  setEditorState: (state) => set({ editorState: state }),

  updateFilters: (filters) =>
    set((state) => ({
      editorState: state.editorState
        ? {
            ...state.editorState,
            filters: { ...state.editorState.filters, ...filters },
          }
        : null,
    })),

  applyPreset: (preset) =>
    set((state) => ({
      editorState: state.editorState
        ? {
            ...state.editorState,
            preset,
            filters: EDITOR_PRESETS[preset].filters,
          }
        : null,
    })),

  reset: () => set({ editorState: null }),
}));
