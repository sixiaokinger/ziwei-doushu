'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useSettings } from '@/lib/settings/useSettings';
import { loadSettings, saveSettings, type AppSettings } from '@/lib/settings/store';
export type Theme = 'dark' | 'light';
type Preference = AppSettings['appearance']['theme'];
const ThemeContext = createContext<{
  theme: Theme;
  toggle: () => void;
  preview: (value: Preference | null) => void;
}>({ theme: 'light', toggle: () => {}, preview: () => {} });
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, ready } = useSettings();
  const [override, setOverride] = useState<Preference | null>(null);
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const preference = override ?? settings.appearance.theme;
  const theme: Theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
  useEffect(() => {
    if (!ready) return;
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme, ready]);
  const preview = useCallback((value: Preference | null) => setOverride(value), []);
  const toggle = () => {
    const current = loadSettings();
    saveSettings({ ...current, appearance: { theme: theme === 'dark' ? 'light' : 'dark' } });
  };
  return (
    <ThemeContext.Provider value={{ theme, toggle, preview }}>{children}</ThemeContext.Provider>
  );
}
export const useTheme = () => useContext(ThemeContext);
