import { createContext, useContext, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../utils/constants';

const ThemeContext = createContext(null);

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function ThemeProvider({ children }) {
  const [storedOverride, setStoredOverride] = useState(() => {
    try {
      const val = localStorage.getItem(STORAGE_KEYS.COLOR_SCHEME);
      return val === 'light' || val === 'dark' ? val : null;
    } catch {
      return null;
    }
  });

  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemDark(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEYS.COLOR_SCHEME) {
        const val = event.newValue;
        setStoredOverride(val === 'light' || val === 'dark' ? val : null);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const resolvedTheme = storedOverride || (systemDark ? 'dark' : 'light');

  useEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (meta) {
      meta.setAttribute('content', storedOverride || 'light dark');
    }
  }, [resolvedTheme, storedOverride]);

  const toggleTheme = () => {
    const target = resolvedTheme === 'dark' ? 'light' : 'dark';
    const currentSystem = getSystemPrefersDark() ? 'dark' : 'light';
    if (target === currentSystem) {
      setStoredOverride(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.COLOR_SCHEME);
      } catch {
        // Ignore storage errors in restricted environments
      }
    } else {
      setStoredOverride(target);
      try {
        localStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, target);
      } catch {
        // Ignore storage errors
      }
    }
  };

  return (
    <ThemeContext.Provider value={{ resolvedTheme, storedOverride, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
