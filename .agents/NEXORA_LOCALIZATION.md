# NEXORA Localization & RTL Guide

Reference guide for bilingual (`en` LTR / `ar` RTL) localization, typography, formatting, exports, and AI prompt language handling in NEXORA.

## 1. Architecture & Dependencies
- **Libraries:** `i18next` (`^27.2.13`) and `react-i18next` (`^18.0.3`).
- **Default & Fallback Language:** `DEFAULT_LANGUAGE = 'en'` (`src/i18n/types.ts`).
- **Persistence Key:** `localStorage['nexora_v2_language']` (`LANGUAGE_STORAGE_KEY`), falling back cleanly to `'en'` when missing or invalid.
- **Lazy Arabic Bundle:** English resources are statically registered in `src/i18n/config.ts`; Arabic (`src/locales/ar/index.ts`) loads on demand via dynamic `import('../locales/ar')` inside `ensureLanguageBundle()` when `'ar'` is saved at boot or selected in Settings.
- **Type Safety:** `src/locales/en/index.ts` exports `AppLocaleSchema`; `src/locales/ar/index.ts` enforces `satisfies WidenLocale<AppLocaleSchema>`; `src/i18n/i18next.d.ts` augments `i18next` `CustomTypeOptions` with `AppLocaleSchema`.

## 2. File Layout (`src/i18n/` & `src/locales/`)
- `src/i18n/types.ts` — `AppLanguage`, `AppDirection`, `LANGUAGE_STORAGE_KEY`, `DEFAULT_LANGUAGE`, `WidenLocale`.
- `src/i18n/config.ts` — `normalizeLanguage`, `getSavedLanguage`, `getLanguageDirection`, `getCurrentLanguage`, `applyDocumentLanguage`, `ensureLanguageBundle`, `initI18n`, `changeAppLanguage`.
- `src/i18n/format.ts` — `setFormatLanguage`, `getFormatLanguage`, `getIntlLocale`, `formatNumber`, `formatInteger`, `formatCurrency`, `formatCompactCurrencyAxis`, `formatCompactCurrency`, `formatPercentValue`, `formatDateValue`, `formatTimeValue`, `formatDateTimeValue`, `formatMonthShort`.
- `src/i18n/helpers.ts` — Shared domain & demo-data translators (`translateBusinessType`, `translateRiskLevel`, `translateBreakEvenStatus`, `translateScenarioMode`, `translateComplexityLevel`, `translateCompetitionLevel`, `getRiskSeverityMeta`, `translateUnitLabel`, `getLocalizedPlanMeta`, `getLocalizedScenarioText`, `getLocalizedActivity`, `getLocalizedRiskShortCode`, `localizeRiskItem`, `localizeSensitivityRow`, `localizeOpportunity`, `formatRatioPct`).
- `src/i18n/index.ts` — Barrel re-exports for `types`, `config`, `format`, `helpers`.
- `src/locales/en/{common.ts,charts.ts,viewsA.ts,viewsB.ts,index.ts}` — Authoritative English dictionaries (`translation` namespace).
- `src/locales/ar/{common.ts,charts.ts,viewsA.ts,viewsB.ts,index.ts}` — Matching Arabic dictionaries including 6-form CLDR plurals (`_zero`, `_one`, `_two`, `_few`, `_many`, `_other`).

## 3. Boot & Live Switching Lifecycle
1. `src/main.tsx` calls `initI18n()` before mounting React so saved `'ar'` bundles and `document.documentElement.lang`/`dir` are ready on first paint.
2. `applyDocumentLanguage(lang)` sets `document.documentElement.lang`, `document.documentElement.dir` (`'ltr'` or `'rtl'`), and synchronizes `setFormatLanguage(lang)`.
3. `SettingsView` calls `changeAppLanguage(lang)` via `[data-lang-option="en" | "ar"]`, updating `i18n`, DOM attributes, `localStorage`, and UI immediately without page reload.

## 4. RTL Layout & Typography Rules
- **Font Stack (`index.html` + `src/index.css`):** Loads `IBM Plex Sans Arabic` alongside `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono`. When `html[lang='ar']` is active, `--font-display` and `--font-body` prepend `'IBM Plex Sans Arabic'`, body line-height increases (`1.65`), and heading/label `letter-spacing` is reset (`0 !important`) to preserve Arabic cursive ligatures.
- **Logical Tailwind Utilities:** Always use directional logical classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s-*`, `border-e-*`) instead of `ml-*`/`mr-*`/`pl-*`/`pr-*`/`left-*`/`right-*`/`text-left`/`text-right`.
- **Directional Icons:** Add `.rtl-flip` (`[dir='rtl'] .rtl-flip { transform: scaleX(-1); }`) on directional back/forward arrows (`ArrowRight`, `ArrowLeft`, `ChevronRight`) where navigation flow mirrors in RTL.
- **Charts (`src/components/charts/EnterpriseCharts.tsx`):** SVG coordinate spaces remain LTR by wrapping `<svg>` in `<div dir="ltr">`, keeping axes, timelines, and numeric series readable while legend/tooltip text stays localized.

## 5. Numbers, Currency, Plurals & Exports
- **Arabic Numeric Formatting (`src/i18n/format.ts`):** Uses `ar-EG-u-nu-latn` (Western Arabic digits `0-9` for institutional financial precision) and wraps negative/formatted currency values in Unicode LTR isolates (`\u2066...\u2069`) so minus signs never flip visually in RTL paragraphs.
- **Financial Engine Parity:** `src/engine/financialEngine.ts` delegates `formatEGP`, `formatEGPDecimal`, and `formatPercent` to `src/i18n/format.ts` while leaving underlying financial calculation formulas untouched.
- **CSV & PDF Exports (`src/utils/exportSummary.ts`):**
  - `buildFinancialSummaryCSVContent` / `exportFinancialSummaryCSV` localize headers, sections, plan metadata, risks, and 12-month table columns with UTF-8 BOM support.
  - `exportFinancialSummaryPDF` generates standard vector PDFs in `'en'` and renders crisp offscreen `<canvas dir="rtl">` HarfBuzz text-shaped pages embedded into `jsPDF` in `'ar'`.

## 6. AI Request Language Support
- `src/lib/aiApi.ts` optionally includes `language` (`'en' | 'ar'`) on `/api/discover` and `/api/advisor` payloads and returns localized error/timeout messages.
- `server.ts` and `worker/src/{advisor,discover}.ts` accept optional `language` in a backward-compatible way (existing callers omitting `language` default cleanly to English) and instruct Gemini to answer in Modern Standard Business Arabic while preserving JSON schema keys and financial precision.

## 7. Adding New Strings Safely
1. Add keys to the matching module in `src/locales/en/` (`common.ts`, `charts.ts`, `viewsA.ts`, or `viewsB.ts`).
2. Add the matching Arabic key in `src/locales/ar/` with identical interpolation `{{placeholders}}` and all 6 plural forms (`_zero`, `_one`, `_two`, `_few`, `_many`, `_other`) for count-based keys.
3. Pass numeric values directly into `t(..., { count: numericValue })` (never pre-formatted strings).
4. Run `npm.cmd run lint` and `npm.cmd run build` to verify TypeScript locale schema parity (`satisfies WidenLocale<AppLocaleSchema>`).
