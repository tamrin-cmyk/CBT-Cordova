import React, { createContext, useContext, useState, useEffect } from 'react';
import { AppSettings, ThemeColor } from '../types';
import { getSettings, saveSettings as saveToStorage } from '../utils/storage';

interface ThemeContextType {
  settings: AppSettings;
  updateSettings: (newSettings: AppSettings) => void;
  themeClasses: {
    primary: string;
    hover: string;
    text: string;
    bgLight: string;
    gradient: string;
    border: string;
    focus: string;
    ring: string;
    badge: string;
  };
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(getSettings());

  const updateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveToStorage(newSettings);
  };

  const themeClassesMap: Record<ThemeColor, ThemeContextType['themeClasses']> = {
    emerald: {
      primary: 'bg-emerald-600',
      hover: 'hover:bg-emerald-700',
      text: 'text-emerald-600',
      bgLight: 'bg-emerald-50',
      gradient: 'from-emerald-600 to-emerald-800',
      border: 'border-emerald-200',
      focus: 'focus:border-emerald-500 focus:ring-emerald-200',
      ring: 'ring-emerald-500',
      badge: 'bg-emerald-100 text-emerald-800',
    },
    blue: {
      primary: 'bg-blue-600',
      hover: 'hover:bg-blue-700',
      text: 'text-blue-600',
      bgLight: 'bg-blue-50',
      gradient: 'from-blue-600 to-blue-800',
      border: 'border-blue-200',
      focus: 'focus:border-blue-500 focus:ring-blue-200',
      ring: 'ring-blue-500',
      badge: 'bg-blue-100 text-blue-800',
    },
    purple: {
      primary: 'bg-purple-600',
      hover: 'hover:bg-purple-700',
      text: 'text-purple-600',
      bgLight: 'bg-purple-50',
      gradient: 'from-purple-600 to-purple-800',
      border: 'border-purple-200',
      focus: 'focus:border-purple-500 focus:ring-purple-200',
      ring: 'ring-purple-500',
      badge: 'bg-purple-100 text-purple-800',
    },
    orange: {
      primary: 'bg-orange-500',
      hover: 'hover:bg-orange-600',
      text: 'text-orange-600',
      bgLight: 'bg-orange-50',
      gradient: 'from-orange-500 to-orange-700',
      border: 'border-orange-200',
      focus: 'focus:border-orange-500 focus:ring-orange-200',
      ring: 'ring-orange-500',
      badge: 'bg-orange-100 text-orange-800',
    },
    rose: {
      primary: 'bg-rose-500',
      hover: 'hover:bg-rose-600',
      text: 'text-rose-600',
      bgLight: 'bg-rose-50',
      gradient: 'from-rose-500 to-rose-700',
      border: 'border-rose-200',
      focus: 'focus:border-rose-500 focus:ring-rose-200',
      ring: 'ring-rose-500',
      badge: 'bg-rose-100 text-rose-800',
    },
    teal: {
      primary: 'bg-teal-500',
      hover: 'hover:bg-teal-600',
      text: 'text-teal-600',
      bgLight: 'bg-teal-50',
      gradient: 'from-teal-500 to-teal-700',
      border: 'border-teal-200',
      focus: 'focus:border-teal-500 focus:ring-teal-200',
      ring: 'ring-teal-500',
      badge: 'bg-teal-100 text-teal-800',
    },
  };

  const themeClasses = themeClassesMap[settings.themeColor] || themeClassesMap.emerald;

  return (
    <ThemeContext.Provider value={{ settings, updateSettings, themeClasses }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useAppTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used within a ThemeProvider');
  }
  return context;
};
