import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from '../locales/en';
import { setFormatLanguage } from './format';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  LEGACY_LANGUAGE_STORAGE_KEY,
  type AppDirection,
  type AppLanguage,
} from './types';

let initPromise: Promise<AppLanguage> | null = null;
let arLoadPromise: Promise<void> | null = null;

export function normalizeLanguage(raw: unknown): AppLanguage {
  return raw === 'ar' ? 'ar' : 'en';
}

export function getSavedLanguage(): AppLanguage {
  try {
    const current = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (current) return normalizeLanguage(current);
    return normalizeLanguage(localStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function getLanguageDirection(lang: AppLanguage): AppDirection {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function getCurrentLanguage(): AppLanguage {
  return normalizeLanguage(i18next.language);
}

export function applyDocumentLanguage(lang: AppLanguage): void {
  setFormatLanguage(lang);
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.lang = lang;
  root.dir = getLanguageDirection(lang);

  if (i18next.isInitialized) {
    document.title = i18next.t('common.brand.documentTitle', { lng: lang });
  }
}

export async function ensureLanguageBundle(lang: AppLanguage): Promise<void> {
  if (lang === 'en') return;
  if (i18next.hasResourceBundle('ar', 'translation')) return;

  if (!arLoadPromise) {
    arLoadPromise = import('../locales/ar')
      .then(({ ar }) => {
        i18next.addResourceBundle('ar', 'translation', ar, true, true);
      })
      .finally(() => {
        arLoadPromise = null;
      });
  }

  await arLoadPromise;
}

export async function initI18n(): Promise<AppLanguage> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const initialLang = getSavedLanguage();
    setFormatLanguage(initialLang);

    if (typeof document !== 'undefined') {
      document.documentElement.lang = initialLang;
      document.documentElement.dir = getLanguageDirection(initialLang);
    }

    await i18next.use(initReactI18next).init({
      resources: {
        en: { translation: en },
      },
      lng: 'en',
      fallbackLng: 'en',
      supportedLngs: ['en', 'ar'],
      returnNull: false,
      returnEmptyString: true,
      interpolation: {
        escapeValue: false,
      },
      react: {
        useSuspense: false,
      },
    });

    if (initialLang === 'ar') {
      await ensureLanguageBundle('ar');
      await i18next.changeLanguage('ar');
    }

    applyDocumentLanguage(initialLang);
    return initialLang;
  })();

  return initPromise;
}

export async function changeAppLanguage(lang: AppLanguage): Promise<void> {
  const next = normalizeLanguage(lang);
  await initI18n();
  await ensureLanguageBundle(next);

  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  } catch {
    // ignore storage errors
  }

  applyDocumentLanguage(next);
  await i18next.changeLanguage(next);
  applyDocumentLanguage(next);
}
