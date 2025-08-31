import { useState, useEffect, useCallback } from 'react';
import { Theme } from '../types';
import { themes } from '../theme';

export const useTheme = () => {
  const [currentTheme, setCurrentTheme] = useState<Theme['name']>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    // Default to system preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const theme = themes[currentTheme];

  const toggleTheme = useCallback(() => {
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    setCurrentTheme(newTheme);
    localStorage.setItem('theme', newTheme);
  }, [currentTheme]);

  const setTheme = useCallback((themeName: Theme['name']) => {
    setCurrentTheme(themeName);
    localStorage.setItem('theme', themeName);
  }, []);

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(theme.colors).forEach(([key, value]) => {
      root.style.setProperty(`--color-${key}`, value);
    });
    Object.entries(theme.spacing).forEach(([key, value]) => {
      root.style.setProperty(`--spacing-${key}`, value);
    });
    Object.entries(theme.typography.fontSize).forEach(([key, value]) => {
      root.style.setProperty(`--font-size-${key}`, value);
    });
    root.style.setProperty('--font-family', theme.typography.fontFamily);
  }, [theme]);

  return {
    theme,
    currentTheme,
    toggleTheme,
    setTheme,
  };
};