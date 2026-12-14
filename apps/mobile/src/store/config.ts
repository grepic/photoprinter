import type { PublicConfig } from '@snapprint/shared';
import { create } from 'zustand';
import api, { errorMessage } from '../services/api';

interface ConfigState {
  config: PublicConfig | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  load: () => Promise<void>;
}

/** Public server configuration (payment mode, Stripe key, currency), fetched once at start-up. */
export const useConfigStore = create<ConfigState>()((set, get) => ({
  config: null,
  status: 'idle',
  error: null,

  load: async () => {
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });
    try {
      const response = await api.get<PublicConfig>('/config');
      set({ config: response.data, status: 'ready' });
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
    }
  },
}));

/** Currency used for prices before a quote exists. */
export function useCurrency(): string {
  return useConfigStore((state) => state.config?.currency ?? 'usd');
}
