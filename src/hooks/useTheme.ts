import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';

/**
 * Syncs the `dark` class and `color-scheme` on <html> with the user's theme preference.
 * Call once near the app root (e.g., inside App.tsx).
 */
export function useTheme() {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    const applyDark = (dark: boolean) => {
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
    };

    if (theme === 'dark') {
      applyDark(true);
      return;
    }
    if (theme === 'light') {
      applyDark(false);
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    applyDark(mq.matches);

    const handler = (e: MediaQueryListEvent) => applyDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);
}
