import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LocaleCode } from '../types';
import { LINGUISTIC_UPDATED_AT, translateKey } from './index';
import { getAssistantToolState, safeRead, safeWrite, saveAssistantToolState } from '../utils/storage';

export type SpeechRateOption = 0.75 | 1 | 1.25;

interface LanguageContextValue {
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  speechRate: SpeechRateOption;
  setSpeechRate: (next: SpeechRateOption) => void;
  isLanguageModalOpen: boolean;
  setIsLanguageModalOpen: (open: boolean) => void;
  t: (keyPath: string, fallback?: string) => string;
  linguisticUpdatedAt: string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const LANG_STORAGE_KEY = 'hp_language';
const RATE_STORAGE_KEY = 'hp_speech_rate';

function normalizeLocale(raw: unknown): LocaleCode {
  return raw === 'qu-chanka' ? 'qu-chanka' : 'es';
}

function normalizeRate(raw: unknown): SpeechRateOption {
  if (raw === 0.75 || raw === 1 || raw === 1.25) return raw;
  return 1;
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<LocaleCode>(() =>
    normalizeLocale(safeRead<string>(LANG_STORAGE_KEY, 'es'))
  );
  const [speechRate, setSpeechRateState] = useState<SpeechRateOption>(() =>
    normalizeRate(safeRead<number>(RATE_STORAGE_KEY, 1))
  );
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);

  // Hydrate persisted language & speech speed from IndexedDB on startup (works offline)
  useEffect(() => {
    (async () => {
      const savedLang = await getAssistantToolState<string>('language', '');
      if (savedLang === 'es' || savedLang === 'qu-chanka') {
        setLocaleState(savedLang);
        safeWrite(LANG_STORAGE_KEY, savedLang);
      }
      const savedRate = await getAssistantToolState<number>('speech_rate', 1);
      if (savedRate === 0.75 || savedRate === 1 || savedRate === 1.25) {
        setSpeechRateState(savedRate);
        safeWrite(RATE_STORAGE_KEY, savedRate);
      }
    })();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === 'qu-chanka' ? 'qu-PE' : 'es-PE';
  }, [locale]);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
    safeWrite(LANG_STORAGE_KEY, next);
    void saveAssistantToolState('language', next);
  }, []);

  const setSpeechRate = useCallback((next: SpeechRateOption) => {
    setSpeechRateState(next);
    safeWrite(RATE_STORAGE_KEY, next);
    void saveAssistantToolState('speech_rate', next);
  }, []);

  const t = useCallback(
    (keyPath: string, fallback?: string) => translateKey(locale, keyPath, fallback),
    [locale]
  );

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale,
        speechRate,
        setSpeechRate,
        isLanguageModalOpen,
        setIsLanguageModalOpen,
        t,
        linguisticUpdatedAt: LINGUISTIC_UPDATED_AT,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage debe usarse dentro de LanguageProvider');
  }
  return ctx;
}
