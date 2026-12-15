import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDictionary, resolveLanguageMeta } from '../data/translations.js';

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [language] = useState('English');

  const meta = useMemo(() => resolveLanguageMeta(language), [language]);
  const dict = useMemo(() => getDictionary(language), [language]);

  useEffect(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    try {
      window.localStorage.removeItem('ontrack-language');
    } catch {
      /* ignore */
    }
  }, []);

  const setLanguage = useCallback(async () => 'English', []);
  const t = useCallback((key, fallback) => dict[key] ?? fallback ?? key, [dict]);

  const value = useMemo(
    () => ({
      language: meta.name,
      meta,
      isRtl: false,
      setLanguage,
      t
    }),
    [meta, setLanguage, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
