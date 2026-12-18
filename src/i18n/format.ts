import type { DateFormatMode, NumberFormatMode, SupportedCurrency } from '../types/nexora';
import type { AppLanguage } from './types';

const LRI = '\u2066';
const PDI = '\u2069';

export interface CurrencyMeta {
  code: SupportedCurrency;
  enCode: string;
  arSuffix: string;
  nameEn: string;
  nameAr: string;
}

export const SUPPORTED_CURRENCIES: Record<SupportedCurrency, CurrencyMeta> = {
  EGP: { code: 'EGP', enCode: 'EGP', arSuffix: 'ج.م.', nameEn: 'Egyptian Pound (EGP)', nameAr: 'الجنيه المصري (ج.م.)' },
  USD: { code: 'USD', enCode: '$', arSuffix: 'دولار', nameEn: 'US Dollar (USD)', nameAr: 'الدولار الأمريكي (USD)' },
  EUR: { code: 'EUR', enCode: '€', arSuffix: 'يورو', nameEn: 'Euro (EUR)', nameAr: 'اليورو (EUR)' },
  GBP: { code: 'GBP', enCode: '£', arSuffix: 'ج.إ.', nameEn: 'British Pound (GBP)', nameAr: 'الجنيه الإسترليني (GBP)' },
  SAR: { code: 'SAR', enCode: 'SAR', arSuffix: 'ر.س.', nameEn: 'Saudi Riyal (SAR)', nameAr: 'الريال السعودي (ر.س.)' },
  AED: { code: 'AED', enCode: 'AED', arSuffix: 'د.إ.', nameEn: 'UAE Dirham (AED)', nameAr: 'الدرهم الإماراتي (د.إ.)' },
  KWD: { code: 'KWD', enCode: 'KWD', arSuffix: 'د.ك.', nameEn: 'Kuwaiti Dinar (KWD)', nameAr: 'الدينار الكويتي (د.ك.)' },
  QAR: { code: 'QAR', enCode: 'QAR', arSuffix: 'ر.ق.', nameEn: 'Qatari Riyal (QAR)', nameAr: 'الريال القطري (ر.ق.)' },
};

let activeFormatLanguage: AppLanguage = 'en';
let activeCurrency: SupportedCurrency = 'EGP';
let activeNumberFormat: NumberFormatMode = 'standard';
let activeDateFormat: DateFormatMode = 'medium';

export function normalizeCurrency(raw: unknown): SupportedCurrency {
  if (typeof raw === 'string' && raw in SUPPORTED_CURRENCIES) {
    return raw as SupportedCurrency;
  }
  return 'EGP';
}

export function setFormatLanguage(lang: AppLanguage): void {
  activeFormatLanguage = lang;
}

export function setFormatPreferences(prefs: {
  language?: AppLanguage;
  currency?: SupportedCurrency;
  numberFormat?: NumberFormatMode;
  dateFormat?: DateFormatMode;
}): void {
  if (prefs.language) activeFormatLanguage = prefs.language;
  if (prefs.currency) activeCurrency = normalizeCurrency(prefs.currency);
  if (prefs.numberFormat) activeNumberFormat = prefs.numberFormat;
  if (prefs.dateFormat) activeDateFormat = prefs.dateFormat;
}

export function getFormatLanguage(): AppLanguage {
  return activeFormatLanguage;
}

export function getActiveCurrency(): SupportedCurrency {
  return activeCurrency;
}

export function getCurrencyCode(
  currency: SupportedCurrency = activeCurrency,
  lang: AppLanguage = activeFormatLanguage
): string {
  const meta = SUPPORTED_CURRENCIES[normalizeCurrency(currency)];
  return lang === 'ar' ? meta.arSuffix : meta.code;
}

export function getIntlLocale(lang: AppLanguage = activeFormatLanguage): string {
  return lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
}

function isolateLtr(value: string): string {
  return `${LRI}${value}${PDI}`;
}

export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  lang: AppLanguage = activeFormatLanguage
): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(getIntlLocale(lang), options).format(safe);
}

export function formatInteger(
  value: number,
  lang: AppLanguage = activeFormatLanguage
): string {
  return formatNumber(Math.round(value), { maximumFractionDigits: 0 }, lang);
}

export function formatCurrency(
  value: number,
  options?: {
    showSign?: boolean;
    decimals?: number;
    lang?: AppLanguage;
    currency?: SupportedCurrency;
    compact?: boolean;
  }
): string {
  const lang = options?.lang ?? activeFormatLanguage;
  const currency = normalizeCurrency(options?.currency ?? activeCurrency);
  const meta = SUPPORTED_CURRENCIES[currency];
  const showSign = options?.showSign ?? false;
  const decimals = options?.decimals ?? 0;

  if (options?.compact ?? (activeNumberFormat === 'compact' && decimals === 0)) {
    const safe = Number.isFinite(value) ? value : 0;
    const abs = Math.abs(safe);
    if (abs >= 10_000) {
      return formatCompactCurrency(safe, { showSign, lang, currency });
    }
  }

  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(safe * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;

  const absFormatted = new Intl.NumberFormat(getIntlLocale(lang), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(normalized));

  const sign =
    normalized < 0 ? '-' : showSign && normalized > 0 ? '+' : '';

  if (lang === 'ar') {
    return `${isolateLtr(`${sign}${absFormatted}`)} ${meta.arSuffix}`;
  }

  const prefix = meta.enCode.length === 1 ? meta.enCode : `${meta.enCode} `;
  return `${sign}${prefix}${absFormatted}`;
}

export function formatCompactCurrencyAxis(
  value: number,
  lang: AppLanguage = activeFormatLanguage
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';

  if (abs === 0) return '0';
  if (abs >= 1_000_000) {
    const m = (abs / 1_000_000).toFixed(1);
    return lang === 'ar'
      ? `${isolateLtr(`${sign}${m}`)} م`
      : `${sign}${m}M`;
  }
  if (abs >= 1000) {
    const kVal = abs / 1000;
    const kStr = Number.isInteger(kVal) ? String(kVal) : kVal.toFixed(0);
    return lang === 'ar'
      ? `${isolateLtr(`${sign}${kStr}`)} ألف`
      : `${sign}${kStr}k`;
  }
  return isolateLtr(`${sign}${Math.round(abs)}`);
}

export function formatCompactCurrency(
  value: number,
  options?: { showSign?: boolean; lang?: AppLanguage; currency?: SupportedCurrency }
): string {
  const lang = options?.lang ?? activeFormatLanguage;
  const currency = normalizeCurrency(options?.currency ?? activeCurrency);
  const meta = SUPPORTED_CURRENCIES[currency];
  const showSign = options?.showSign ?? false;
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : showSign && safe > 0 ? '+' : '';
  const prefix = meta.enCode.length === 1 ? meta.enCode : `${meta.enCode} `;

  if (abs >= 1_000_000) {
    const formatted = `${(abs / 1_000_000).toFixed(1)}`;
    return lang === 'ar'
      ? `${isolateLtr(`${sign}${formatted}`)} مليون ${meta.arSuffix}`
      : `${sign}${prefix}${formatted}M`;
  }
  if (abs >= 10_000) {
    const formatted = `${(abs / 1000).toFixed(1)}`;
    return lang === 'ar'
      ? `${isolateLtr(`${sign}${formatted}`)} ألف ${meta.arSuffix}`
      : `${sign}${prefix}${formatted}k`;
  }
  return formatCurrency(safe, { showSign, lang, currency, compact: false });
}

export function formatPercentValue(
  value: number,
  showSign = false,
  decimals = 1,
  lang: AppLanguage = activeFormatLanguage
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(safe * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign =
    normalized < 0 ? '-' : showSign && normalized > 0 ? '+' : '';
  const fixed = Math.abs(normalized).toFixed(decimals);
  const result = `${sign}${fixed}%`;
  return lang === 'ar' ? isolateLtr(result) : result;
}

export function formatDateValue(
  input: string | number | Date,
  options?: Intl.DateTimeFormatOptions,
  lang: AppLanguage = activeFormatLanguage
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  if (!options) {
    if (activeDateFormat === 'iso') {
      return isolateLtr(date.toISOString().slice(0, 10));
    }
    if (activeDateFormat === 'short') {
      return new Intl.DateTimeFormat(getIntlLocale(lang), {
        year: '2-digit',
        month: 'numeric',
        day: 'numeric',
      }).format(date);
    }
  }
  return new Intl.DateTimeFormat(
    getIntlLocale(lang),
    options ?? { year: 'numeric', month: 'short', day: 'numeric' }
  ).format(date);
}

export function formatTimeValue(
  input: string | number | Date,
  lang: AppLanguage = activeFormatLanguage
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTimeValue(
  input: string | number | Date,
  lang: AppLanguage = activeFormatLanguage
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatMonthShort(
  monthNumber: number,
  lang: AppLanguage = activeFormatLanguage
): string {
  const n = Math.max(1, Math.round(monthNumber));
  return lang === 'ar' ? `ش${n}` : `M${n}`;
}
