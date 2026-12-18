# NEXORA Architecture Map

Compact navigation guide for targeted symbol retrieval (use Serena MCP to inspect exact implementations).

## Entry Points
- `index.html` — Root document (`lang="en"`, `dir="ltr"`), Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`, `IBM Plex Sans Arabic`), `viewport-fit=cover`, initial dark class.
- `src/main.tsx` — Calls `initNativeShell()`, awaits `initI18n()`, and mounts `App`.
- `src/App.tsx` — Root component (`App`), active plan/scenario state, `localStorage` persistence (`nexora_v2_*`), `sendAdvisorQuestion` / `cancelAdvisorRequest`, `opportunityToDraft`, view routing across 12 sections.
- `server.ts` — Express server (`startServer`), CORS allowlist (`isAllowedOrigin`), cached Gemini client (`getGeminiClient`), retry/timeout/fallback policy (`runGeminiWithPolicy`), `/api/health`, `/api/discover`, `/api/advisor` (with backward-compatible optional `language` support), static `dist/` serving in production.

## Localization (`src/i18n/` & `src/locales/`)
See `.agents/NEXORA_LOCALIZATION.md` for full details:
- `src/i18n/{types,config,format,helpers,index}.ts` — `i18next` + `react-i18next` config, `nexora_v2_language` persistence, lazy `ar` bundle loader, `ar-EG-u-nu-latn` LTR-isolated formatters, and shared domain/demo translators.
- `src/locales/{en,ar}/{common,charts,viewsA,viewsB,index}.ts` — Type-checked bilingual EN/AR resources.

## Layout & Shared UI
- `src/components/layout/Sidebar.tsx` — `Sidebar`, `SIDEBAR_NAV_ITEMS` (12 nav items, desktop collapse, mobile drawer).
- `src/components/layout/TopBar.tsx` — `TopBar` (global search, notifications popover, Help Center modal, theme toggle, profile menu).
- `src/components/common/UiPrimitives.tsx` — `MetricTooltip`, `ConfirmDialog`, `ToastContainer`.
- `src/components/charts/EnterpriseCharts.tsx` — 11 custom SVG data visualizations (`RevenueVsExpensesChart`, `MonthlyProfitTrendChart`, `CapitalDonutChart`, `BusinessRadarChart`, `RiskDistributionChart`, `ScenarioComparisonChart`, `BreakEvenCurveChart`, `SensitivityTornadoChart`, `MonteCarloHistogramChart`, `TimeHorizonChart`, `RiskMatrixHeatmap`).

## Feature Views (`src/components/views/`)
- `DashboardView.tsx` — Executive KPIs, quick actions, 6 overview charts, recent activity.
- `DiscoverView.tsx` — AI opportunity form, comparison modal, `handleSubmit`, `handleCancelDiscovery`.
- `BusinessPlansView.tsx` — Portfolio list, plan selection, duplicate/delete, PDF/CSV export triggers.
- `BusinessBuilderView.tsx` — 5-step guided venture wizard (`STEPS`), `buildPlanObject`.
- `FinancialIntelligenceView.tsx` — Income statement, cash flow statement, capital donut, 12-month forecast table.
- `SimulatorView.tsx` — Digital Twin sliders, scenario presets, sensitivity tornado, Monte Carlo, timeline (`SimulatorTab`).
- `MarketSimulatorView.tsx` — External market shock controls (`applyMarketConditionsToVariables`) pushed to Digital Twin.
- `RiskAnalysisView.tsx` — 6-category risk matrix, `RiskMatrixHeatmap`, likelihood/impact overrides.
- `AdvisorView.tsx` — Grounded 5-part AI chat, quick prompts, loading/cancel state.
- `ReportsInsightsView.tsx` — 10-section executive briefing, share modal, report history, PDF/CSV export.
- `GrowthHubView.tsx` — Dynamic growth moves, sample curriculum/mentors/incubators *(contains broken `/src/assets/images/...` path on mentor 0)*.
- `SettingsView.tsx` — Theme switch, founder defaults, scenario multipliers, **Backend AI Server Connection** (`checkBackendHealth`, `setConfiguredApiBaseUrl`), JSON backup/reset.

## Core Engine, Data & Types
- `src/engine/financialEngine.ts` — `calculateFinancials`, `applyScenarioPreset`, `applyMarketConditionsToVariables`, `computeSensitivityAnalysis`, `runMonteCarloSimulation`, `deriveDynamicRiskMatrix`, `scaleFinancialsForPeriod`, `formatEGP`, `formatEGPDecimal`, `formatPercent`.
- `src/data/demoData.ts` — `createDemoCoffeeShopPlan` (Nova Coffee Lab), `DEFAULT_SETTINGS`, `DEFAULT_MARKET_CONDITIONS`, `DEFAULT_MONTE_CARLO_CONFIG`, `FALLBACK_DEMO_OPPORTUNITIES`, `SAMPLE_*` datasets.
- `src/types/nexora.ts` — `NavSection`, `BusinessPlan`, `OperatingVariables`, `CalculatedFinancials`, `OpportunityDiscoveryInput`, `OpportunitySuggestion`, `OpportunityDiscoveryResponse`, `RiskItem`, `MarketConditions`, `MonteCarloConfig`, `MonteCarloResult`, `FounderSettings`.
- `src/utils/exportSummary.ts` — `exportFinancialSummaryCSV`, `exportFinancialSummaryPDF` (uses `jspdf` via `saveReportFile`).

## AI & Native Layer (`src/lib/`)
- `src/lib/aiApi.ts` — `postDiscover`, `postAdvisor`, `checkBackendHealth`, `buildCompactAdvisorPayload`, `resolveApiBaseUrl`, `setConfiguredApiBaseUrl`, `AiRequestCancelledError`.
- `src/lib/discoverNormalizer.ts` — `normalizeDiscoverResponse`, `isRecord`.
- `src/lib/native.ts` — `isNative`, `initNativeShell`, `setAndroidBackHandler`, `saveReportFile` (Capacitor `Filesystem` + `Share`).
- `src/lib/geminiClient.ts` — Unbundled legacy on-device Gemini helper (not imported by `aiApi.ts`).

## Styling & Design System
- `src/index.css` — Tailwind v4 `@import "tailwindcss"`, `@custom-variant dark`, `--font-display`/`--font-body`/`--font-mono`, `.font-mono-num`, `.nexora-slider`, scrollbar styles.
- `index.html` — Google Fonts links (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`) and initial `html`/`body` surface classes.
- Component-level styling — Currently inline Tailwind hex colors (`#0B1024`, `#10152B`, `#141A35`, `#7957FF`, `#35D8F2`, `#31C48D`, `#FF657A`, `#F6B94A`) spread across `Sidebar`, `TopBar`, `UiPrimitives`, `EnterpriseCharts`, and all 12 views.

## Android / Capacitor Configuration
- `capacitor.config.json` — `appId: "com.nexora.app"`, `appName: "NEXORA"`, `webDir: "dist"`, `android.allowMixedContent: true` (for local HTTP dev), SplashScreen & StatusBar settings.
- `android/app/build.gradle` & `android/variables.gradle` — `compileSdkVersion = 34`, `targetSdkVersion = 34`, `minSdkVersion = 22`.
- `android/app/src/main/AndroidManifest.xml` — `INTERNET` permission, `MainActivity`, `FileProvider`.
- `android/app/src/debug/AndroidManifest.xml` — `android:usesCleartextTraffic="true"` (debug APK builds only).
- `assets/` — Launcher icon & splash PNG sources.
