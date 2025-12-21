import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EditorState, Design } from '@snapprint/shared';

interface OfflineStore {
  // Drafts saved locally
  drafts: Array<{
    id: string;
    editorState: EditorState;
    createdAt: Date;
    updatedAt: Date;
  }>;

  // Cached designs from server
  cachedDesigns: Design[];

  // Queue of actions to sync when online
  syncQueue: Array<{
    id: string;
    type: 'create_design' | 'update_design' | 'delete_design';
    data: any;
    timestamp: Date;
  }>;

  // Actions
  saveDraft: (editorState: EditorState) => string;
  updateDraft: (id: string, editorState: EditorState) => void;
  deleteDraft: (id: string) => void;
  getDrafts: () => void;

  cacheDesigns: (designs: Design[]) => void;
  queueSync: (type: string, data: any) => void;
  clearSyncQueue: () => void;
}

export const useOfflineStore = create<OfflineStore>()(
  persist(
    (set, get) => ({
      drafts: [],
      cachedDesigns: [],
      syncQueue: [],

      saveDraft: (editorState) => {
        const id = `draft_${Date.now()}`;
        const draft = {
          id,
          editorState,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set((state) => ({
          drafts: [...state.drafts, draft],
        }));

        return id;
      },

      updateDraft: (id, editorState) => {
        set((state) => ({
          drafts: state.drafts.map((draft) =>
            draft.id === id
              ? { ...draft, editorState, updatedAt: new Date() }
              : draft
          ),
        }));
      },

      deleteDraft: (id) => {
        set((state) => ({
          drafts: state.drafts.filter((draft) => draft.id !== id),
        }));
      },

      getDrafts: () => {
        return get().drafts;
      },

      cacheDesigns: (designs) => {
        set({ cachedDesigns: designs });
      },

      queueSync: (type, data) => {
        const syncItem = {
          id: `sync_${Date.now()}`,
          type,
          data,
          timestamp: new Date(),
        };

        set((state) => ({
          syncQueue: [...state.syncQueue, syncItem],
        }));
      },

      clearSyncQueue: () => {
        set({ syncQueue: [] });
      },
    }),
    {
      name: 'snapprint-offline',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
