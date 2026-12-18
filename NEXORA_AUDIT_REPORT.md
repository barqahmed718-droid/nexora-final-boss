# NEXORA — Comprehensive Product, Financial & Technical Audit Report

**Audit Date:** 2026-12-18  
**Scope:** Full source-code, calculation engine, state synchronization, data provenance, backend Worker/Express infrastructure, localization (`en` LTR / `ar` RTL), persistence, and Capacitor Android audit.

---

## Executive Summary

A source-level technical and financial audit of the NEXORA codebase identified **9 verified defects and architectural inconsistencies** that explain every user-reported discrepancy (including the `EGP 45,315` / `EGP 32,609` / `EGP 10,928` reconciliation gap, the `392` vs `930` cup break-even conflict, the `24/100` vs `43/100` vs `64/100` risk score divergence, cross-screen state drift, allocated vs cash buffer ambiguity, and the wrong built-in Cloud AI endpoint URL in Android builds).

Issues below strictly separate **Confirmed Source Bugs** (verified directly in code and executed against the TypeScript calculation engine) from **Pending Runtime / Production Validations** (to be executed and appended in Phases 2–6).

---

## 1. Investigation of the Five Core Financial Discrepancies

### Discrepancy 1: Overview Revenue (`EGP 45,315`), Costs (`EGP 32,609`), Net Profit (`EGP 10,928`)
- **Finding:** **Confirmed Presentation & Accounting-Breakdown Gap (Not a core arithmetic bug).**
- **Exact Math Observed in Engine (`financialEngine.ts:98-115` for Nova Coffee Lab Baseline):**
  - `monthlyRevenue` = `66.64 × 680` = `45,315.20` → displays **`EGP 45,315`**
  - `monthlyVariableCost` (COGS) = `22.66 × 680` = `15,408.80`
  - `monthlyFixedCost` (OpEx) = `6,500 + 6,000 + 1,400 + 800 + 2,500` = `17,200.00`
  - `totalMonthlyExpenses` (**pre-tax** operating costs only) = `15,408.80 + 17,200.00` = `32,608.80` → displays **`EGP 32,609`**
  - `operatingProfit` (EBIT) = `45,315.20 - 32,608.80` = `12,706.40`
  - `applicableTaxes` (14% on positive EBIT) = `1,778.896` → displays **`EGP 1,779`**
  - `netProfit` (after tax) = `12,706.40 - 1,778.896` = `10,927.504` → displays **`EGP 10,928`**
- **Root Cause:** Overview, Digital Twin KPI cards (`Total Costs`), `ScenarioComparisonChart`, `ReportsInsightsView` Scenario Comparison table, and PDF Section 3 display **Pre-Tax Operating Costs (`32,609`)** directly beside **After-Tax Net Profit (`10,928`)** while hiding **Applicable Taxes (`1,779`)**, **Operating Profit / EBIT (`12,706`)**, and **Total Outflows incl. Tax (`34,388`)**. Additionally, rounded integer display totals create a 1 EGP visual rounding delta (`45,315 - 32,609 - 1,779 = 10,927` vs `10,928`).

### Discrepancy 2: Break-Even Appears as Both `392 cups` and `930 cups`
- **Finding:** **Confirmed Cross-Screen Scenario Desynchronization + Unclarified State Proof.**
- **Exact Math Validated:**
  - **Nova Baseline (`sellingPrice = 68`, `discount = 2%`, `effectivePrice = 66.64`, `effectiveUnitVarCost = 22.66`, `fixedCost = 17,200`):**  
    `contributionMarginPerUnit = 66.64 - 22.66 = 43.98`  
    `breakEvenUnits = Math.ceil(17,200 / 43.98) = Math.ceil(391.0869) =` **`392 cups`**. (Exact & mathematically verified.)
  - **Stressed / Low-Price Active Simulation (`sellingPrice = 42` in Digital Twin, all else equal):**  
    `effectivePrice = 41.16`, `contributionMarginPerUnit = 41.16 - 22.66 = 18.50`  
    `breakEvenUnits = Math.ceil(17,200 / 18.50) = Math.ceil(929.7297) =` **`930 cups`**!
- **Root Cause:** `BusinessPlansView.tsx:84-90` computes `activeFinancials` strictly from `activePlan.baselineVariables` (`392 cups`), completely ignoring the user's active simulation state (`simVariables` / `simulatedFinancials`, e.g., `930 cups`), while `DashboardView`, `FinancialIntelligenceView`, `SimulatorView`, `ReportsInsightsView`, and `AdvisorView` read `simulatedFinancials`. Viewing both screens during a modified simulation simultaneously displays **`930 cups`** and **`392 cups`** without indicating whether the screen reflects Baseline or Simulated state.

### Discrepancy 3: Risk Scores Appear as `24/100`, `43/100`, and `64/100`
- **Finding:** **Confirmed High-Severity Dual-Formula & State Desynchronization Bug.**
- **Exact Proof Observed:**
  - In **Baseline (`sellingPrice = 68`)**: `financialEngine.overallRiskScore` = **`24/100`** (`Low`); `RiskAnalysisView` `avgCompositeScore` = **`31/100`**.
  - In **Loss / Low-Price Active Simulation (`sellingPrice = 42`, `breakEven = 930`)**:
    - `financialEngine.overallRiskScore` = `24 + 22 (margin < 5%) + 18 (netProfit < 0)` = **`64/100`** (`Elevated`).
    - `RiskAnalysisView.avgCompositeScore` (`sum(L×I) / (6 × 25) × 100`) on the **exact same state** = `Math.round((20 + 12 + 6 + 12 + 9 + 6) / 150 × 100)` = `Math.round(65 / 150 × 100)` = **`43/100`**!
    - Simultaneously, `BusinessPlansView` & `MarketSimulatorView` (reading `baselineVariables`) still display **`24/100`**.
- **Root Cause:**
  1. `financialEngine.ts:234-257` calculates `overallRiskScore` using standalone step thresholds, completely disconnected from `deriveDynamicRiskMatrix()` (`financialEngine.ts:568-700`).
  2. `RiskAnalysisView.tsx:66-69, 152` invents an incompatible second score (`avgCompositeScore`) and renders it as `"Overall Model Risk Score"` directly above `"Engine status: Elevated (64/100)"` — self-contradicting on the very same card!
  3. Manual `riskOverrides` in `App.tsx:428, 774` alter `RiskAnalysisView`'s `avgCompositeScore` and matrix, **but never update** `overallRiskScore` used on `DashboardView`, `ReportsInsightsView`, `AdvisorView`, or PDF/CSV exports.

### Discrepancy 4: Cross-Screen Revenue, Profit, and Benchmark Comparison Drift
- **Finding:** **Confirmed State & Comparison Bugs Across 3 Views.**
- **Root Causes:**
  1. **`DashboardView.tsx:81-88` (`previousScenario` bug):** Compares Active `netProfit` and `monthlyRevenue` against `activePlan.savedScenarios[activePlan.savedScenarios.length - 1]` — which in Nova Coffee Lab is **`scen-spike20-nova` (`+20% Raw Material Cost Stress Test`)**! Meanwhile `revDiff === 0` renders `"Matches baseline"` even when comparing against a stress test, and saving a new scenario prepends at index `0`, leaving `[length - 1]` permanently stuck on the oldest entry.
  2. **`BusinessPlansView.tsx:84-90, 331-335`:** Ignores active `simulatedFinancials` and `scenarioMode` for the active venture card, reading `activePlan.baselineVariables`.
  3. **`MarketSimulatorView.tsx:49-58`:** Always shocks `plan.baselineVariables` rather than indicating or optionally shocking the active simulation state, and shows `Baseline` figures alongside Market-shocked figures even if Digital Twin is in `Pessimistic` or `Custom` mode.

### Discrepancy 5: Allocated Capital vs. Spent Capital vs. Remaining Buffer vs. Opening Cash
- **Finding:** **Confirmed Accounting Presentation Ambiguity.**
- **Exact Math (`financialEngine.ts:50-54, 152-160` for Nova Baseline):**
  - `availableCapital` = `50,000`
  - `totalStartupCost` = `sumCapitalAllocation(...)` = `46,500` (`93%` utilization), mixing:
    - **Upfront Capex & Launch Outlays:** `equipment (18,000) + rawMaterials (6,000) + setupCosts (10,500) + marketing (2,500)` = **`37,000`**
    - **Retained Liquid Reserves inside Allocation:** `operations (5,000) + emergencyReserve (4,500)` = **`9,500`**
  - `remainingCapital` (Unallocated Surplus) = `50,000 - 46,500` = **`3,500`**
  - `openingCash` = `remainingCapital + operations + emergencyReserve` = `3,500 + 5,000 + 4,500` = **`13,000`**
- **Root Cause:** `DashboardView.tsx:185-200` displays `Total Investable Capital` (`50,000` portfolio sum) with `"Active EGP 50,000 · Buffer EGP 3,500"`, mislabeling unallocated capital (`3,500`) as `"Buffer"` while omitting `Upfront Outlays (37,000)`, `Retained Liquid Reserves (9,500)`, and `Opening Cash (13,000)`. Users reasonably ask how `46,500` spent leaves `13,000` opening cash when remaining capital is `3,500`.

---

## 2. Detailed Issue Registry

### AUDIT-01 — Backend Server URL Investigation & Production Worker Verification
- **Severity:** **Info / Verified Empirical Clarification**
- **Affected Screen(s):** Settings (`AI Server`), Discover, AI Business Advisor (Android APK)
- **Relevant Source Files:** [`.env.android`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/.env.android#L1-L2), [`src/lib/aiApi.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/lib/aiApi.ts#L84-L123), [`src/components/views/SettingsView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/SettingsView.tsx#L649-L689), [`wrangler.jsonc`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/wrangler.jsonc)
- **Empirical Investigation Result:**
  - Direct Cloudflare API inspection (`GET /accounts/7be14c00fabf95f99ec6537ecc4c7efe/workers/subdomain` for account `barqahmed718@gmail.com`) confirmed the account's active `workers.dev` subdomain is **`barqahmed718`**, with script `nexora-ai-backend` deployed (`modified_on: 2026-12-17T19:44:49Z`).
  - Public DNS resolution via `1.1.1.1` confirmed **`nexora-ai-backend.barq718.workers.dev` does NOT exist (`NXDOMAIN` / `DNS name does not exist`)**, whereas **`nexora-ai-backend.barqahmed718.workers.dev` resolves** and serves live HTTP responses (`GET /api/health` → `200 {"ok":true,"aiConfigured":true}`).
  - Therefore, `.env.android` (`https://nexora-ai-backend.barqahmed718.workers.dev`) already points to the verified live production Worker and was preserved. Any stale custom override saved in `localStorage['nexora_api_base_url']` can be cleared via **Use Default** in Settings.
- **Verification Method:** Live HTTP tests verified `GET /api/health` (`200`), `POST /api/advisor` (`200` + `400` validation), `POST /api/discover` (`200` + `400` validation), and `OPTIONS` CORS preflight (`capacitor://localhost` `204`, `evil.example.com` `403`) against `https://nexora-ai-backend.barqahmed718.workers.dev`.

---

### AUDIT-02 — Hidden Taxes & EBIT Cause Revenue/Cost/Net Profit Confusion
- **Severity:** **High**
- **Affected Screen(s):** Overview, Digital Twin Simulator, Reports & Insights, Charts (`ScenarioComparisonChart`), PDF Summary
- **Relevant Source Files:** [`src/engine/financialEngine.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/engine/financialEngine.ts#L98-L115), [`src/components/views/SimulatorView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/SimulatorView.tsx#L673-L702), [`src/components/charts/EnterpriseCharts.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/charts/EnterpriseCharts.tsx#L855-L937), [`src/components/views/ReportsInsightsView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/ReportsInsightsView.tsx#L465-L550), [`src/utils/exportSummary.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/utils/exportSummary.ts#L537-L564)
- **Root Cause:** `totalMonthlyExpenses` excludes `applicableTaxes`, yet summary cards and comparison tables present Revenue (`45,315`), Total Costs (`32,609`), and Net Profit (`10,928`) side-by-side without displaying Taxes (`1,779`) or `Total Outflows (incl. Tax)` (`34,388`), nor Operating Profit (`12,706`).
- **Recommended Correction:** Add `totalMonthlyOutflows = totalMonthlyExpenses + applicableTaxes` to `CalculatedFinancials`, clarify pre-tax Operating Costs vs Total Outflows (incl. Tax) across KPI cards/charts/tables, display Operating Profit (EBIT) & Applicable Taxes explicitly in P&L/comparison cards & exports, and ensure line-by-line accounting reconciliation clarity.
- **Verification Method:** Automated accounting identity unit tests (`monthlyRevenue - totalMonthlyExpenses === operatingProfit`; `operatingProfit - applicableTaxes === netProfit`; `monthlyRevenue - totalMonthlyOutflows === netProfit`) + UI label inspection.

---

### AUDIT-03 — Dual Risk Engines & Unpropagated Risk Overrides
- **Severity:** **High**
- **Affected Screen(s):** Risk Analysis, Overview, Simulator, Market Simulator, My Businesses, Reports & Insights, AI Advisor, Exports
- **Relevant Source Files:** [`src/engine/financialEngine.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/engine/financialEngine.ts#L233-L257), [`src/components/views/RiskAnalysisView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/RiskAnalysisView.tsx#L66-L76), [`src/App.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/App.tsx#L421-L445)
- **Root Cause:** `overallRiskScore` (`24` or `64`) and `RiskAnalysisView`'s `avgCompositeScore` (`31` or `43`) use different mathematical formulas, contradict each other visually on the same Risk card, and L×I slider overrides in `RiskAnalysisView` never propagate to Dashboard, Reports, Advisor, or Exports.
- **Recommended Correction:** Establish a single unified risk scoring model (`calculateRiskSummary` / unified score derived deterministically from the 6 risk dimensions & engine thresholds) shared everywhere. When users adjust L×I sliders in `RiskAnalysisView`, apply `applyRiskOverridesToFinancials()` in `App.tsx` (or expose unified `effectiveFinancials`) so Dashboard, Risk Analysis, Reports, Advisor, and Exports agree 100%, with an explicit override badge when manual L×I adjustments are active.
- **Verification Method:** Unit tests confirming identical risk score & risk level across Baseline, Loss (`sellingPrice = 42`), Pessimistic, and overridden L×I states across all views and Advisor payloads.

---

### AUDIT-04 — Cross-Screen Scenario Desynchronization & `DashboardView` Benchmark Bug
- **Severity:** **High**
- **Affected Screen(s):** Overview, My Businesses, Market Simulator, Reports & Insights
- **Relevant Source Files:** [`src/components/views/DashboardView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/DashboardView.tsx#L81-L95), [`src/components/views/BusinessPlansView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/BusinessPlansView.tsx#L84-L90), [`src/components/views/MarketSimulatorView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/MarketSimulatorView.tsx#L49-L58), [`src/App.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/App.tsx#L1106-L1276)
- **Root Cause:**
  1. `DashboardView` compares simulated numbers to `savedScenarios[length - 1]` (pinned to demo `+20% Raw Material Stress Test`) instead of `baselineFinancials`, while labeling `revDiff === 0` as `"Matches baseline"`.
  2. `BusinessPlansView` ignores `simulatedFinancials` and `scenarioMode` on the Active Venture showcase card (causing the `392` vs `930` cup and `24/100` vs `64/100` mismatch).
  3. `MarketSimulatorView` shocks `baselineVariables` without visibility into active Digital Twin adjustments.
- **Recommended Correction:** Synchronize `simulatedFinancials` and `scenarioMode` into `DashboardView` (compare directly against `baselineFinancials` + show active mode badge) and `BusinessPlansView` (show active simulation values with mode badge + optional Baseline comparison line on the active showcase), and let `MarketSimulatorView` accept active variables/financials clearly with a toggle (`Shock Baseline` vs `Shock Active Simulation`). Also recompute `SavedScenario.financials` deterministically when normalizing/loading plans so saved scenarios always match current unified formulas.
- **Verification Method:** Automated cross-screen consistency tests across Baseline, `sellingPrice = 42`, and `Pessimistic` mode.

---

### AUDIT-05 — Ambiguous Capital / Spent / Buffer / Opening Cash Definitions
- **Severity:** **Medium-High**
- **Affected Screen(s):** Overview, Financial Intelligence, Business Builder, AI Advisor, Exports
- **Relevant Source Files:** [`src/engine/financialEngine.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/engine/financialEngine.ts#L50-L54), [`src/components/views/DashboardView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/DashboardView.tsx#L180-L202), [`src/components/views/FinancialIntelligenceView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/FinancialIntelligenceView.tsx#L73-L75)
- **Root Cause:** `totalStartupCost` (`46,500`) combines **Upfront Capex/Outlays** (`37,000`) and **Retained Liquid Reserves** (`operations 5,000 + emergencyReserve 4,500 = 9,500`), while `DashboardView` calls unallocated capital (`3,500`) `"Buffer"` and hides `openingCash` (`13,000`).
- **Recommended Correction:** Compute explicit `upfrontOutlays` (`37,000`), `retainedCashReserves` (`9,500`), and `unallocatedCapital` (`3,500`, preserving `remainingCapital` property compatibility) in `CalculatedFinancials`, and present the exact reconciliation (`Available 50,000 - Upfront Outlays 37,000 = Opening Cash 13,000` [`9,500 Allocated Reserves + 3,500 Unallocated`]) in Overview, Financial Statements, and AI Advisor context.
- **Verification Method:** Unit tests asserting exact capital-to-opening-cash identity across positive buffer and over-budget scenarios.

---

### AUDIT-06 — Sample Opportunities Math Drift, Hardcoded English Draft Strings & Data Provenance Gaps
- **Severity:** **Medium-High**
- **Affected Screen(s):** Discover Opportunities, Growth Hub, Business Builder, AI Business Advisor
- **Relevant Source Files:** [`src/data/demoData.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/data/demoData.ts#L185-L330), [`src/components/views/DiscoverView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/DiscoverView.tsx#L110-L123), [`src/App.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/App.tsx#L192-L246), [`src/components/views/GrowthHubView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/GrowthHubView.tsx#L408-L530), [`src/lib/aiApi.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/lib/aiApi.ts#L220-L270), [`worker/src/advisor.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/worker/src/advisor.ts#L116-L197)
- **Root Cause:**
  1. Static `modeledMonthlyProfit` in `FALLBACK_DEMO_OPPORTUNITIES` disagrees with `calculateFinancials()` on those exact assumptions (e.g., `10,200` displayed vs `12,109` / `10,928` engine output), and `opportunityToDraft()` injects hardcoded English strings even in Arabic mode.
  2. `DiscoverView` does not record/display retrieval/generation timestamps or pass generated assumptions through the client engine for consistent break-even / profit verification.
  3. `GrowthHubView` mentorship request state (`1 Requested`) can still imply real consultation dispatch unless explicitly framed as local demo bookmarking/simulation, and sample badges should be unmistakable.
  4. `buildCompactAdvisorPayload()` (`src/lib/aiApi.ts`) omits upfront-vs-reserve capital decomposition, baseline EBIT/tax/risk context, and whether Risk items were manually overridden vs engine-derived.
- **Recommended Correction:** Align sample opportunity preview metrics with `calculateFinancials()`, add engine-verified metric preview & generation timestamp in `DiscoverView`, localize `opportunityToDraft()`, reinforce non-bookable sample labeling in `GrowthHubView`, and enrich `buildCompactAdvisorPayload()` + backend system prompts cleanly without bloating payload size.
- **Verification Method:** Unit tests on `opportunityToDraft()` (`en`/`ar`), Discover normalizer / calculation parity, and Advisor payload structure.

---

### AUDIT-07 — Business Builder Quick Templates Leave Unscaled OpEx & CapEx Behind
- **Severity:** **Medium**
- **Affected Screen(s):** Business Builder
- **Relevant Source Files:** [`src/components/views/BusinessBuilderView.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/components/views/BusinessBuilderView.tsx#L372-L467)
- **Root Cause:** Clicking Quick Templates (`Cafe`, `Restaurant`, `Retail`, `Fitness`, `E-Commerce`, `Workspace`) updates unit pricing, unit cost, volume, and capacity, but leaves `availableCapital`, allocation categories, `rentExpenses` (`EGP 6,000`), and `laborExpenses` (`EGP 7,000`) static across incompatible models (e.g., Online E-Commerce keeping physical shop rent/equipment).
- **Recommended Correction:** Extend each quick template with realistic illustrative Capital Allocation & monthly fixed OpEx baselines matching that business model.
- **Verification Method:** Switch through all 6 templates and verify realistic coherent startup & P&L figures in Builder preview.

---

### AUDIT-08 — Visual / Chrome Metadata & PDF Branding Consistency
- **Severity:** **Low-Medium**
- **Affected Screen(s):** App Shell Chrome, Export PDF, Web Console
- **Relevant Source Files:** [`src/App.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/App.tsx#L358-L361), [`index.html`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/index.html), [`src/utils/exportSummary.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/utils/exportSummary.ts#L537-L565)
- **Root Cause:** `App.tsx:360` still sets `<meta name="theme-color">` to legacy slate hexes `#090B10` / `#F6F7F9` instead of Luxury Burgundy `#090306` / `#FAF6F7`; missing favicon triggers `/favicon.ico` 404 in browser devtools; PDF exports omit Taxes & EBIT / Outflows rows in Section 3 Comparison.
- **Recommended Correction:** Update `theme-color` meta to `#090306` / `#FAF6F7`, add inline/local SVG favicon, and update PDF Section 3 / Saved Scenarios to match full accounting reconciliation.
- **Verification Method:** Chrome DevTools `list_console_messages` check (zero console/network errors) + generated PDF/CSV field audit.

---

### AUDIT-09 — Absence of Automated Test Suite & Shallow Persistence Plan Validation
- **Severity:** **Low-Medium**
- **Affected Screen(s):** Entire application workspace recovery & QA pipeline
- **Relevant Source Files:** [`package.json`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/package.json), [`src/App.tsx`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/src/App.tsx#L112-L139)
- **Root Cause:** Zero automated test scripts in `package.json`. `isValidV2Plan()` only checks 3 top-level keys (`operationsMeta`, `capitalAllocation`, `baselineVariables.laborExpenses`), leaving partial/corrupted stored `localStorage` plans vulnerable to NaN calculations or missing fields.
- **Recommended Correction:** Extract pure plan-validation/sanitization helpers and build an automated TypeScript test suite (`npm test` using `tsx --test`) covering financial formulas, break-even, capital decomposition, risk unification, scenario switching, cross-screen consistency, persistence recovery, bilingual locale parity, and AI backend/normalizer contracts.
- **Verification Method:** Run `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run build:android`, `cap sync android`, and Gradle `assembleDebug`.

---

## 3. Executed & Pending Validations

### Executed Backend Validations (2026-12-18)
1. **Production Cloudflare Worker (`https://nexora-ai-backend.barqahmed718.workers.dev`):**
   - Cloudflare account `barqahmed718@gmail.com` (`7be14c00fabf95f99ec6537ecc4c7efe`) subdomain verified as `barqahmed718` with `nexora-ai-backend` deployed (`GEMINI_PRIMARY_MODEL=gemini-4-hydrogen`, `GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite`, `GEMINI_API_KEY` set as secret).
   - `GET /api/health` (`Origin: capacitor://localhost`) → `200 {"ok":true,"aiConfigured":true}`, `Access-Control-Allow-Origin: capacitor://localhost` (295ms).
   - `OPTIONS /api/advisor` (`Origin: capacitor://localhost`) → `204` (`GET, POST, OPTIONS`); `Origin: https://evil.example.com` → `403` (`Origin not allowed by NEXORA API CORS policy.`).
   - `POST /api/advisor` empty body → `400`; valid baseline payload → `200` (`fallbackUsed: true`, `modelUsed: "gemini-3.1-flash-lite"`, 3,037ms, 3,040-char structured 5-part reply).
   - `POST /api/discover` missing fields → `400`; valid Egypt query → `200` (`fallbackUsed: true`, `modelUsed: "gemini-3.1-flash-lite"`, 5,245ms, 4 structured opportunities).
   - Tested `https://nexora-ai-backend.barq718.workers.dev` against `1.1.1.1` DNS → confirmed `NXDOMAIN` (`DNS name does not exist`).
2. **Local Express Production Server (`server.ts`, `NODE_ENV=production`):**
   - `GET http://127.0.0.1:3000/api/health` → `200 {"ok":true,"aiConfigured":true}`.
   - `POST /api/advisor` (`{}`) → `400` with structured telemetry log; `POST /api/discover` (`{}`) → `400` with structured telemetry log.

### Executed Post-Fix QA Validations (2026-12-18)
1. **Automated Test Suite (`npm.cmd test` — [`tests/nexora.test.ts`](file:///c:/Users/Hady1/OneDrive/Desktop/nexora/tests/nexora.test.ts)):**
   - **8 / 8 tests passed (`pass 8, fail 0`, 525ms):** revenue/cost/tax/outflow/net-profit reconciliation, break-even edge cases (`392` baseline vs `930` stressed vs unviable margin), capital decomposition (`37,000` outlays + `9,500` reserves + `3,500` unallocated = `13,000` opening cash), scenario presets/sensitivity/Monte Carlo determinism, unified risk engine + override propagation (`24` baseline / `33` pessimistic / `61` stressed / `62` overridden), persistence validation & stale scenario recovery (`isValidV2Plan`, `sanitizeRestoredPlan`), bilingual `en`/`ar` plural-aware keyset parity + localized Discover drafts, and sample opportunity profit alignment + `normalizeDiscoverResponse` + compact Advisor payload + Worker CORS checks.
2. **TypeScript & Builds:**
   - `npm.cmd run lint` (`tsc --noEmit && tsc -p worker/tsconfig.json --noEmit`): **0 errors**.
   - `npm.cmd run build` (Web production Vite bundle + optimized images): **Built in 1.55s**.
   - `npm.cmd run build:android` + `npx.cmd cap sync android`: **Built in 1.49s, synced cleanly in 0.524s**.
   - Android Gradle Debug APK (`.\gradlew.bat assembleDebug --no-daemon`): **BUILD SUCCESSFUL in 44s** → `android\app\build\outputs\apk\debug\app-debug.apk` (5,948,939 bytes).
3. **Chrome DevTools Runtime, Cross-Screen & Responsive Verification (`http://127.0.0.1:4173`):**
   - Verified **zero console/network errors** across all 12 views in both **English LTR** (`dir="ltr"`, `lang="en"`) and **Arabic RTL** (`dir="rtl"`, `lang="ar"`).
   - Verified **zero horizontal overflow (`scrollWidth <= innerWidth`)** on Desktop (`1536px`) and Mobile (`390×844` LTR & RTL).
   - Verified **Dark Burgundy (`#090306`)** and **Light Rosé (`#FAF6F7`)** switching directly on `html` & `body` (`rgb(9, 3, 6)` ↔ `rgb(250, 246, 247)`, `meta[name="theme-color"]` synced).
   - Verified live stressed scenario (`sellingPrice = 42` in Digital Twin Simulator): **Overview, Digital Twin Simulator, My Businesses, Risk Analysis, Reports & Insights, and AI Business Advisor** all synchronized on Break-Even `930` and Risk Score `61/100` (eliminating `392` vs `930` and `24/43/64` contradictions).

### Remaining Deployment / Hardware Notes
- Local `worker/src/advisor.ts` & `worker/src/cors.ts` edits passed `tsc -p worker/tsconfig.json --noEmit`; publishing updated Worker prompts to Cloudflare (`npm run worker:deploy`) remains optional when deploying the next backend release (live `https://nexora-ai-backend.barqahmed718.workers.dev` already passes all endpoints as of 2026-12-18).
- Physical Android emulator/device hardware execution was not run in this environment; web-view responsiveness (`390×844` touch emulation) and debug APK packaging succeeded cleanly.
