// src/hooks/useTheme.tsx
// Theme system: dark (default) · light · system-auto.
// Persists to AsyncStorage. Provides themed color palette to all components.

import React, {
  createContext, useContext, useState, useEffect,
  useCallback, ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = 'humanity_theme_mode';

export type ThemeMode = 'dark' | 'light' | 'system';

// ── Full color palettes ────────────────────────────────────────────────────────
const DARK_PALETTE = {
  bg0:    '#0A0A0F',
  bg1:    '#111118',
  bg2:    '#1A1A26',
  bg3:    '#22223A',
  text1:  '#F0EFF8',
  text2:  '#9896B0',
  text3:  '#55546A',
  border: '#2A2A40',
  borderLight: '#3A3A55',
  // Module accents stay the same in both themes
  sentience: '#E05C8A',
  sentienceDim: '#E05C8A22',
  veritas:  '#F5A623',
  veritasDim: '#F5A62322',
  setu:     '#3DC9A0',
  setuDim:  '#3DC9A022',
  anant:    '#7C6FF7',
  anantDim: '#7C6FF722',
  success:  '#3DC9A0',
  warning:  '#F5A623',
  danger:   '#E05C8A',
  info:     '#7C6FF7',
  cardShadow: 'rgba(0,0,0,0.4)',
};

const LIGHT_PALETTE: typeof DARK_PALETTE = {
  bg0:    '#F4F3F8',
  bg1:    '#FFFFFF',
  bg2:    '#EEEDF5',
  bg3:    '#E4E3EF',
  text1:  '#111118',
  text2:  '#4A4860',
  text3:  '#9896B0',
  border: '#E0DFF0',
  borderLight: '#D0CFDF',
  sentience: '#D0446E',
  sentienceDim: '#D0446E18',
  veritas:  '#C47A00',
  veritasDim: '#C47A0018',
  setu:     '#1B9E78',
  setuDim:  '#1B9E7818',
  anant:    '#5547D4',
  anantDim: '#5547D418',
  success:  '#1B9E78',
  warning:  '#C47A00',
  danger:   '#D0446E',
  info:     '#5547D4',
  cardShadow: 'rgba(0,0,0,0.08)',
};

export type ThemePalette = typeof DARK_PALETTE;

// ── Context ───────────────────────────────────────────────────────────────────
interface ThemeContextValue {
  mode:      ThemeMode;
  isDark:    boolean;
  colors:    ThemePalette;
  setMode:   (m: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then(stored => {
      if (stored === 'dark' || stored === 'light' || stored === 'system') {
        setModeState(stored);
      }
    });
  }, []);

  const setMode = useCallback(async (m: ThemeMode) => {
    setModeState(m);
    await AsyncStorage.setItem(THEME_KEY, m);
  }, []);

  const isDark =
    mode === 'dark'   ? true
    : mode === 'light' ? false
    : systemScheme === 'dark';

  const colors = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <ThemeContext.Provider value={{ mode, isDark, colors, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

// ── Gradient helpers (same hue, different lightness per theme) ────────────────
export function themedGradient(
  baseColor: string,
  isDark: boolean,
): [string, string] {
  return isDark
    ? [baseColor, baseColor + 'CC']
    : [baseColor + 'EE', baseColor + '99'];
}
