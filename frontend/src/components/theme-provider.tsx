"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  runInkThemeTransition,
  type InkOrigin,
  type ThemeMode,
} from "@/lib/ink-theme-transition";

export type { InkOrigin, ThemeMode } from "@/lib/ink-theme-transition";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode, origin?: InkOrigin) => void;
  toggleTheme: (origin?: InkOrigin) => void;
}

const STORAGE_KEY = "nexora-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

const listeners = new Set<() => void>();

function subscribeTheme(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "dark" || stored === "light") {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getServerSnapshot(): ThemeMode {
  return "light";
}

/**
 * Hydration-safe Light/Dark theme provider using useSyncExternalStore.
 * Persists user theme preference in localStorage.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme]);

  const applyThemeDom = useCallback((next: ThemeMode) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    const root = document.documentElement;
    root.classList.toggle("dark", next === "dark");
    root.style.colorScheme = next;
    listeners.forEach((listener) => listener());
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, origin?: InkOrigin) => {
      const current = getThemeSnapshot();
      if (current === next) {
        applyThemeDom(next);
        return;
      }
      runInkThemeTransition(next, origin, () => applyThemeDom(next));
    },
    [applyThemeDom]
  );

  const toggleTheme = useCallback(
    (origin?: InkOrigin) => {
      const current = getThemeSnapshot();
      setTheme(current === "dark" ? "light" : "dark", origin);
    },
    [setTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
