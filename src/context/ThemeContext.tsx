import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { DarkPalette, LightPalette, type ThemePalette } from '@/src/theme/tokens';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = '@allotpulse/theme_mode_v1';

interface ThemeContextValue {
  colors: ThemePalette;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const DEFAULT_THEME_CONTEXT: ThemeContextValue = {
  colors: DarkPalette,
  isDark: true,
  themeMode: 'dark',
  setThemeMode: () => {},
  toggleTheme: () => {},
};

const globalScope = globalThis as typeof globalThis & {
  __ipoBarThemeContext?: React.Context<ThemeContextValue>;
};

const ThemeContext =
  globalScope.__ipoBarThemeContext ??
  (globalScope.__ipoBarThemeContext = createContext<ThemeContextValue>(DEFAULT_THEME_CONTEXT));

function readInitialThemeMode(): ThemeMode {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Ignore storage access errors and fall back to AsyncStorage/default
    }
  }
  return 'dark';
}

function persistThemeMode(mode: ThemeMode) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  }
  AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readInitialThemeMode);
  const userSelectedRef = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active || userSelectedRef.current) return;
        if (saved === 'light' || saved === 'dark') {
          setThemeModeState(saved);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const isDark = themeMode === 'dark';
    const bg = isDark ? '#171B20' : '#DFE4EA';
    const fg = isDark ? DarkPalette.text : LightPalette.text;
    document.documentElement.style.colorScheme = themeMode;
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    document.body.style.color = fg;
  }, [themeMode]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    userSelectedRef.current = true;
    setThemeModeState(mode);
    persistThemeMode(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    userSelectedRef.current = true;
    setThemeModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      persistThemeMode(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = themeMode === 'dark';
    return {
      colors: isDark ? DarkPalette : LightPalette,
      isDark,
      themeMode,
      setThemeMode,
      toggleTheme,
    };
  }, [setThemeMode, themeMode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
