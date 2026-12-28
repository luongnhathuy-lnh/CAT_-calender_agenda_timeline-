import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Language } from '@/types';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'error';
}

export type Theme = 'light' | 'dark' | 'system';

interface UiState {
  language: Language;
  theme: Theme;
  mobileMenuOpen: boolean;
  toasts: ToastItem[];
  setLanguage: (lang: Language) => void;
  setTheme: (theme: Theme) => void;
  setMobileMenuOpen: (open: boolean) => void;
  addToast: (message: string, variant?: ToastItem['variant']) => void;
  removeToast: (id: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      language: 'vi',
      theme: 'system' as Theme,
      mobileMenuOpen: false,
      toasts: [],
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
      addToast: (message, variant = 'success') => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          toasts: [...state.toasts, { id, message, variant }],
        }));
        setTimeout(() => {
          set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id),
          }));
        }, 3600);
      },
      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        })),
    }),
    {
      name: 'cat-ui',
      partialize: (state) => ({ language: state.language, theme: state.theme }),
    }
  )
);
