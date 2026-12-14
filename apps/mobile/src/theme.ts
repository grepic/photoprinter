import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSettingsStore } from './store/settings';

export interface ThemeColors {
  background: string;
  card: string;
  text: string;
  mutedText: string;
  border: string;
  primary: string;
  /** Text and icons drawn on top of `primary`. */
  onPrimary: string;
  /** Tinted background for selected items. */
  primarySoft: string;
  danger: string;
  success: string;
  warning: string;
  input: string;
}

const PRIMARY = '#6366f1';

const light: ThemeColors = {
  background: '#f9fafb',
  card: '#ffffff',
  text: '#111827',
  mutedText: '#6b7280',
  border: '#e5e7eb',
  primary: PRIMARY,
  onPrimary: '#ffffff',
  primarySoft: '#eef2ff',
  danger: '#dc2626',
  success: '#16a34a',
  warning: '#d97706',
  input: '#ffffff',
};

const dark: ThemeColors = {
  background: '#0b0f19',
  card: '#151b2b',
  text: '#f3f4f6',
  mutedText: '#9ca3af',
  border: '#273049',
  primary: '#818cf8',
  onPrimary: '#ffffff',
  primarySoft: '#252a52',
  danger: '#f87171',
  success: '#4ade80',
  warning: '#fbbf24',
  input: '#1b2234',
};

export interface Theme {
  dark: boolean;
  colors: ThemeColors;
}

export function useTheme(): Theme {
  const preference = useSettingsStore((state) => state.themePreference);
  const system = useColorScheme();
  const isDark = preference === 'dark' || (preference === 'system' && system === 'dark');
  return useMemo(() => ({ dark: isDark, colors: isDark ? dark : light }), [isDark]);
}
