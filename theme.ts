import { useEffect } from 'react';

type Theme = 'light' | 'dark' | 'system';
const STORAGE_KEY = 'diary-theme';

export function getStoredTheme(): Theme {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

export function applyTheme(theme: Theme) {
  const isDark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#1f1f1f' : '#E8EEF4');
}

export function useThemeSync() {
  useEffect(() => {
    applyTheme(getStoredTheme());
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (getStoredTheme() === 'system') applyTheme('system');
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);
}
