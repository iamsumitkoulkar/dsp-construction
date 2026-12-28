import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AppSettings, Language } from '../types';
import { APP_DEFAULT_NAME } from '../lib/supabase';
import { TRANSLATIONS, type TranslationDict } from '../lib/i18n';

const STORAGE_KEY = 'dsp_construction_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  businessName: APP_DEFAULT_NAME,
  currency: '₹',
  language: 'en',
};

interface SettingsContextValue {
  settings: AppSettings;
  t: TranslationDict;
  updateSettings: (partial: Partial<AppSettings>) => void;
  toggleLanguage: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppSettings>;
        return {
          businessName: parsed.businessName?.trim() || DEFAULT_SETTINGS.businessName,
          currency: parsed.currency || DEFAULT_SETTINGS.currency,
          language: parsed.language === 'mr' ? 'mr' : 'en',
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
    document.title = settings.businessName || APP_DEFAULT_NAME;
    document.documentElement.lang = settings.language;
  }, [settings]);

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...partial,
    }));
  };

  const toggleLanguage = () => {
    setSettings((prev) => ({
      ...prev,
      language: (prev.language === 'en' ? 'mr' : 'en') as Language,
    }));
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        t: TRANSLATIONS[settings.language] as TranslationDict,
        updateSettings,
        toggleLanguage,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}
