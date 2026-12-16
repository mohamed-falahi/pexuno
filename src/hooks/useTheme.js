import { useCallback, useEffect, useState } from 'react';
import { THEME_STORAGE_KEY } from '../constants/config';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function readStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null; // Storage can be blocked (private mode, strict settings).
  }
}

const readSystemTheme = () => (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light');

/**
 * Theme resolution: an explicit choice (saved in localStorage) wins; otherwise
 * follow the operating system, including live changes.
 */
export function useTheme() {
  const [stored, setStored] = useState(readStoredTheme);
  const [system, setSystem] = useState(readSystemTheme);
  const theme = stored ?? system;

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (event) => setSystem(event.matches ? 'dark' : 'light');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Keep other open tabs in step.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) setStored(readStoredTheme());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setStored(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* The choice still applies for this session. */
    }
  }, [theme]);

  return { theme, toggleTheme };
}
