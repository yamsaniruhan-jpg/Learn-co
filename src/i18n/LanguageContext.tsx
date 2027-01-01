import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../utils/csrf';
import { AutoPageTranslator } from './AutoPageTranslator';
import { resolveLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from './languages';
import { EN_STRINGS, PARTIAL_TRANSLATIONS, type TranslationDict } from './translations';

export const LANG_STORAGE_KEY = 'learnco_language';
const CUSTOM_DICT_KEY = 'learnco_custom_i18n_v1';
const TRANSLATE_BATCH_SIZE = 50;

export function getActiveLanguageHeader(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (!saved) return null;
    const lang = resolveLanguage(saved);
    if (!lang || lang.code.toLowerCase() === 'en' || lang.name.toLowerCase() === 'english') {
      return null;
    }
    return lang.name;
  } catch {
    return null;
  }
}

interface LanguageContextValue {
  language: AppLanguage;
  languageCode: string;
  languageName: string;
  dir: 'ltr' | 'rtl';
  isTranslating: boolean;
  setLanguageCode: (code: string) => void;
  setCustomLanguage: (customName: string) => Promise<void>;
  t: (key: string, fallback?: string) => string;
  aiTranslateUi: (targetLanguage?: string) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function loadCustomDicts(): Record<string, TranslationDict> {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_DICT_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

async function fetchDictTranslations(targetLanguage: string, source: TranslationDict): Promise<TranslationDict | null> {
  const entries = Object.entries(source);
  if (entries.length === 0) return {};
  const merged: TranslationDict = {};
  let anySucceeded = false;

  for (let i = 0; i < entries.length; i += TRANSLATE_BATCH_SIZE) {
    const slice = entries.slice(i, i + TRANSLATE_BATCH_SIZE);
    const batch: TranslationDict = {};
    for (const [k, v] of slice) batch[k] = v;

    const res = await apiFetch('/api/i18n/translate', {
      method: 'POST',
      body: JSON.stringify({
        targetLanguage,
        strings: batch,
      }),
    });

    if (res.status === 503 || res.status === 429) {
      break;
    }

    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.translations && typeof data.translations === 'object') {
      Object.assign(merged, data.translations);
      anySucceeded = true;
    }
  }

  return anySucceeded ? merged : null;
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [languageCode, setLanguageCodeState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const [customDicts, setCustomDicts] = useState<Record<string, TranslationDict>>(loadCustomDicts);
  const [manualTranslating, setManualTranslating] = useState(false);
  const [autoTranslating, setAutoTranslating] = useState(false);

  const isTranslating = manualTranslating || autoTranslating;

  const language: AppLanguage = useMemo(() => resolveLanguage(languageCode), [languageCode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language.code;
    document.documentElement.dir = language.dir;
  }, [language]);

  const setLanguageCode = useCallback((code: string) => {
    const clean = code.trim() || 'en';
    setLanguageCodeState(clean);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
  }, []);

  const persistDict = useCallback((key: string, translations: TranslationDict) => {
    setCustomDicts((prev) => {
      const next = { ...prev, [key]: { ...(prev[key] || {}), ...translations } };
      try {
        localStorage.setItem(CUSTOM_DICT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const aiTranslateUi = useCallback(
    async (targetLanguage?: string) => {
      const target = (targetLanguage || language.name).trim();
      if (!target || target.toLowerCase() === 'english' || target.toLowerCase() === 'en') return;
      setManualTranslating(true);
      try {
        const translations = await fetchDictTranslations(target, EN_STRINGS);
        if (translations) {
          persistDict(language.code, translations);
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('learnco:force-translate'));
        }
      } finally {
        setManualTranslating(false);
      }
    },
    [language, persistDict]
  );

  const setCustomLanguage = useCallback(
    async (customName: string) => {
      const clean = customName.trim();
      if (!clean) return;
      setLanguageCode(clean);
      setManualTranslating(true);
      try {
        const translations = await fetchDictTranslations(clean, EN_STRINGS);
        if (translations) {
          persistDict(clean, translations);
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('learnco:force-translate'));
        }
      } finally {
        setManualTranslating(false);
      }
    },
    [setLanguageCode, persistDict]
  );

  const t = useCallback(
    (key: string, fallback?: string): string => {
      const custom = customDicts[language.code]?.[key];
      if (custom) return custom;
      const preset = PARTIAL_TRANSLATIONS[language.code]?.[key];
      if (preset) return preset;
      return EN_STRINGS[key] || fallback || key;
    },
    [customDicts, language.code]
  );

  const value = useMemo(
    () => ({
      language,
      languageCode: language.code,
      languageName: language.name,
      dir: language.dir,
      isTranslating,
      setLanguageCode,
      setCustomLanguage,
      t,
      aiTranslateUi,
    }),
    [language, isTranslating, setLanguageCode, setCustomLanguage, t, aiTranslateUi]
  );

  return (
    <LanguageContext.Provider value={value}>
      <AutoPageTranslator
        languageCode={language.code}
        languageName={language.name}
        onBusyChange={setAutoTranslating}
      />
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: SUPPORTED_LANGUAGES[0],
      languageCode: 'en',
      languageName: 'English',
      dir: 'ltr',
      isTranslating: false,
      setLanguageCode: () => {},
      setCustomLanguage: async () => {},
      t: (key: string, fallback?: string) => EN_STRINGS[key] || fallback || key,
      aiTranslateUi: async () => {},
    };
  }
  return ctx;
}
