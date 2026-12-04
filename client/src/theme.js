import { useEffect, useState } from 'react';

const KEY = 'rm-theme';
const COLORS = { light: '#eceef2', dark: '#151a21' }; // browser UI colour on phones
const media = window.matchMedia('(prefers-color-scheme: dark)');

const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
}

/** Follows the system setting until the person picks a theme; then remembers their choice. */
export function useTheme() {
  const [theme, setTheme] = useState(() => stored() || (media.matches ? 'dark' : 'light'));

  useEffect(() => apply(theme), [theme]);

  useEffect(() => {
    const onSystemChange = (e) => {
      if (!stored()) setTheme(e.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: the choice just won't persist */
    }
    setTheme(next);
  };

  return { theme, toggle };
}

