export type AppLanguage = 'en' | 'ar';

export type AppDirection = 'ltr' | 'rtl';

export const LANGUAGE_STORAGE_KEY = 'nister_v3_language';
export const LEGACY_LANGUAGE_STORAGE_KEY = 'nexora_v2_language';

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

export type WidenLocale<T> = {
  readonly [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends readonly string[]
      ? readonly string[]
      : WidenLocale<T[K]>;
};
