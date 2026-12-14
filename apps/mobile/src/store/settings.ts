import * as SecureStore from '../services/secureStorage';
import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_KEY = 'theme_preference';
const ONBOARDING_KEY = 'onboarding_seen';
const CAMERA_START_KEY = 'open_camera_on_start';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

interface SettingsState {
  themePreference: ThemePreference;
  /** The short "how it works" tour has been shown once. */
  onboardingSeen: boolean;
  /** Start straight in the camera (on by default). */
  openCameraOnStart: boolean;
  loaded: boolean;
  load: () => Promise<void>;
  setThemePreference: (preference: ThemePreference) => void;
  setOnboardingSeen: () => void;
  setOpenCameraOnStart: (value: boolean) => void;
}

function save(key: string, value: string): void {
  SecureStore.setItem(key, value).catch(() => undefined);
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  themePreference: 'system',
  onboardingSeen: false,
  openCameraOnStart: true,
  loaded: false,

  load: async () => {
    try {
      const [theme, onboarding, camera] = await Promise.all([
        SecureStore.getItem(THEME_KEY),
        SecureStore.getItem(ONBOARDING_KEY),
        SecureStore.getItem(CAMERA_START_KEY),
      ]);
      set({
        themePreference: isThemePreference(theme) ? theme : 'system',
        onboardingSeen: onboarding === '1',
        openCameraOnStart: camera !== '0',
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },

  setThemePreference: (preference) => {
    set({ themePreference: preference });
    save(THEME_KEY, preference);
  },

  setOnboardingSeen: () => {
    set({ onboardingSeen: true });
    save(ONBOARDING_KEY, '1');
  },

  setOpenCameraOnStart: (value) => {
    set({ openCameraOnStart: value });
    save(CAMERA_START_KEY, value ? '1' : '0');
  },
}));
