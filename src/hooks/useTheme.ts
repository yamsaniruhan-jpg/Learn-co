import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { notify } from '../components/ui/Toast';
import type { ThemePreference } from '../types/auth';

export function useTheme() {
  const { settings, updateSettings, isAuthenticated } = useAuth();
  const [preference, setPreference] = useState<ThemePreference>(() => {
    try {
      const pref = localStorage.getItem('learnco_theme');
      if (pref === 'dark' || pref === 'system') return pref;
    } catch { /* storage can be blocked in embedded views */ }
    return 'light';
  });
  const [systemDark, setSystemDark] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const isDarkMode = preference === 'dark' || (preference === 'system' && systemDark);
  const initial = useRef(true);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const sync = () => setSystemDark(!!media?.matches);
    media?.addEventListener('change', sync);
    return () => media?.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (settings?.theme) setPreference(settings.theme);
  }, [settings?.theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (!initial.current) root.classList.add('theme-changing');
    initial.current = false;
    root.classList.toggle('dark', isDarkMode);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', isDarkMode ? '#101119' : '#6C5CE7');
    try { localStorage.setItem('learnco_theme', preference); } catch { /* session only */ }
    const timer = window.setTimeout(() => root.classList.remove('theme-changing'), 220);
    return () => window.clearTimeout(timer);
  }, [isDarkMode, preference]);

  function changeTheme(theme: ThemePreference) {
    setPreference(theme);
    if (isAuthenticated) {
      updateSettings({ theme }).catch(() => notify('Theme changed locally. Could not sync your preference.', 'info'));
    }
  }
  return { isDarkMode, preference, changeTheme, toggleTheme: () => changeTheme(isDarkMode ? 'light' : 'dark') };
}
