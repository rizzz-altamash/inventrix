'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { applyTheme, darkQuery, preference, readPreference, themeKey } from './theme';

const Appearance = createContext(null);

export function useTheme() {
  return useContext(Appearance);
}

export default function ThemeProvider({ children }) {
  const [value, setValue] = useState('system');

  useEffect(() => {
    function sync() {
      const next = readPreference();
      setValue(next);
      applyTheme(next);
    }
    function storage(event) {
      if (event.key === themeKey || event.key === null) sync();
    }
    sync();
    window.addEventListener('storage', storage);
    return () => window.removeEventListener('storage', storage);
  }, []);

  useEffect(() => {
    if (value !== 'system') return;
    const media = window.matchMedia(darkQuery);
    const change = () => applyTheme('system');
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, [value]);

  function choose(input) {
    const next = preference(input);
    applyTheme(next);
    setValue(next);
    try {
      if (next === 'system') localStorage.removeItem(themeKey);
      else localStorage.setItem(themeKey, next);
    } catch {
      // Keep the selection in memory when persistence is unavailable.
    }
  }

  return <Appearance.Provider value={{ value, choose }}>{children}</Appearance.Provider>;
}
