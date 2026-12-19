import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LS_KEYS } from '../config/app';

interface ThemeContextValue {
  turbo: boolean;
  toggleTurbo: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [turbo, setTurbo] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_KEYS.turbo) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('turbo-active', turbo);
    try {
      localStorage.setItem(LS_KEYS.turbo, turbo ? '1' : '0');
    } catch {
      // ignora
    }
  }, [turbo]);

  const toggleTurbo = useCallback(() => setTurbo((v) => !v), []);

  const value = useMemo(() => ({ turbo, toggleTurbo }), [turbo, toggleTurbo]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme deve ser usado dentro de ThemeProvider');
  return ctx;
}
