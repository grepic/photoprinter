import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_KEY = 'theme_preference';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

interface SettingsState {
  themePreference: ThemePreference;
  loaded: boolean;
  load: () => Promise<void>;
  setThemePreference: (preference: ThemePreference) => void;
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  themePreference: 'system',
  loaded: false,

  load: async () => {
    try {
      const stored = await SecureStore.getItemAsync(THEME_KEY);
      set({ themePreference: isThemePreference(stored) ? stored : 'system', loaded: true });
    } catch {
      set({ loaded: true });
    }
  },

  setThemePreference: (preference) => {
    set({ themePreference: preference });
    SecureStore.setItemAsync(THEME_KEY, preference).catch(() => undefined);
  },
}));
