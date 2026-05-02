// src/i18n/useTranslation.tsx
// Provides t() function and locale switching across the entire app.
// Persists selected locale to AsyncStorage.

import React, {
  createContext, useContext, useState, useEffect,
  useCallback, ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STRINGS, type Locale, type StringKey } from './strings';

const LOCALE_KEY = 'humanity_locale';

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => Promise<void>;
  t: (key: StringKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const LOCALE_OPTIONS: { code: Locale; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English',  nativeLabel: 'English'   },
  { code: 'te', label: 'Telugu',   nativeLabel: 'తెలుగు'    },
  { code: 'hi', label: 'Hindi',    nativeLabel: 'हिन्दी'     },
];

// ── Provider ──────────────────────────────────────────────────────────────────
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_KEY).then(stored => {
      if (stored === 'en' || stored === 'te' || stored === 'hi') {
        setLocaleState(stored);
      }
    });
  }, []);

  const setLocale = useCallback(async (l: Locale) => {
    setLocaleState(l);
    await AsyncStorage.setItem(LOCALE_KEY, l);
  }, []);

  const t = useCallback((key: StringKey): string => {
    const entry = STRINGS[key];
    if (!entry) return key;
    return (entry as Record<Locale, string>)[locale] ?? (entry as Record<Locale, string>)['en'] ?? key;
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useTranslation must be used inside I18nProvider');
  return ctx;
}

// ── Standalone helper (outside React tree, e.g. in services) ─────────────────
// For non-component code that needs a string, use this.
let _currentLocale: Locale = 'en';

export function setGlobalLocale(l: Locale) { _currentLocale = l; }

export function tGlobal(key: StringKey): string {
  const entry = STRINGS[key];
  if (!entry) return key;
  return (entry as Record<Locale, string>)[_currentLocale]
    ?? (entry as Record<Locale, string>)['en']
    ?? key;
}
