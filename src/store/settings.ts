import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'system' | 'light' | 'dark';

interface SettingsState {
  lang: 'en' | 'hi';
  theme: Theme;
  setLang: (lang: 'en' | 'hi') => void;
  setTheme: (theme: Theme) => void;
}

// UI settings live in localStorage (tiny, needed before IndexedDB has loaded,
// so the first paint is already in the right language and theme).
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      lang: typeof navigator !== 'undefined' && navigator.language?.startsWith('hi') ? 'hi' : 'en',
      theme: 'system',
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'closet-zero-settings' },
  ),
);
