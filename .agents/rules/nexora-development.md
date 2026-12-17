---
trigger: always_on
---

# NEXORA Development Rules

## 1. Project Identity
- **App:** NEXORA (`com.nexora.app`) — financial planning, capital allocation, and digital-twin venture simulator.
- **Stack:** React 19, TypeScript, Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), Motion, Lucide React, jsPDF.
- **Backend & Native:** Express (`server.ts`) + `@google/genai` (server-side only), wrapped for Android via Capacitor 6 (`capacitor.config.json`).

## 2. Architecture
- **Frontend SPA:** `src/main.tsx` boots the native shell (`initNativeShell`) and mounts `App` in `src/App.tsx`, which manages state across 12 views under `src/components/views/` and persists workspace data in `localStorage` (`nexora_v2_*`).
- **Core Calculation Engine:** `src/engine/financialEngine.ts` is the single source of truth for unit economics, break-even, projections, Monte Carlo, sensitivity, and dynamic risk scoring.
- **Shared Modules:** Types in `src/types/nexora.ts`, demo defaults in `src/data/demoData.ts`, SVG charts in `src/components/charts/EnterpriseCharts.tsx`, primitives in `src/components/common/UiPrimitives.tsx`, CSV/PDF export in `src/utils/exportSummary.ts`, native bridge in `src/lib/native.ts`.
- **Navigation:** Desktop `Sidebar` + `TopBar` (`src/components/layout/`) plus Android hardware back-button handling via `setAndroidBackHandler`.
- **AI Lifecycle:** User action → `DiscoverView` / `App.sendAdvisorQuestion` (`AbortController` + sequence guard) → `src/lib/aiApi.ts` → Express `server.ts` → Gemini API → `src/lib/discoverNormalizer.ts` / reply → React state.

## 3. AI Infrastructure
- **Backend Endpoints (`server.ts`):** `GET /api/health`, `POST /api/discover`, `POST /api/advisor`. Both Web and Capacitor Android call these endpoints via `src/lib/aiApi.ts`.
- **Models:** Primary `gemini-4-hydrogen` (`GEMINI_PRIMARY_MODEL`); verified fast fallback `gemini-3.1-flash-lite` (`GEMINI_FALLBACK_MODEL`, set to `none` to disable). Never change models without empirical verification.
- **API Key Security:** `GEMINI_API_KEY` lives strictly in local `.env` / server runtime env. Never print, commit, hardcode, expose via `VITE_*`, or embed keys in APKs (`src/lib/geminiClient.ts` is kept only as an unbundled legacy reference).
- **Timeouts & Cancellation:** Backend primary `38s` (Discover) / `30s` (Advisor) / `20s` (fallback); frontend `68s` (Discover) / `60s` (Advisor) / `6s` (health). Client disconnects abort upstream requests (`res.on('close')` → `AbortController`).
- **Retry Policy:** Max 1 fast jittered retry on transient upstream failures (`< 12s` elapsed). Never retry `400`, `401`/`403`, timeouts, client aborts, or `PerDay` quota exhaustion (fall back immediately).
- **Normalization & Telemetry:** `src/lib/discoverNormalizer.ts` validates Discover payloads on the client. `server.ts` logs structured `performance.now()` metrics (`nexora_ai_request` with `requestId`, stage timings, `modelUsed`, `fallbackUsed`, `status`, `errorCategory`, `retryCount`)—never log prompts or secrets.

## 4. Serena-First Code Navigation
- Activate the `nexora` project via Serena MCP (`initial_instructions` → `activate_project` → `serena_repl`) when navigating TypeScript/React symbols.
- Prefer `lsp.get_symbols_overview`, `lsp.find_symbol`, and `lsp.find_referencing_symbols` before reading full files.
- Read only needed symbol bodies or targeted line ranges; expand to broader context whenever architectural correctness requires it.
- Never sacrifice reasoning quality or architectural accuracy to save tokens, never re-read unchanged files, and never assume a symbol's behavior without inspecting it.

## 5. Development Principles
- Preserve existing financial calculations, business logic, and user-facing features; avoid rebuilding from scratch or adding unnecessary dependencies.
- Make minimal, targeted changes; keep TypeScript strict (no `any`, no `@ts-ignore` / suppression shortcuts).
- Maintain Web and Android compatibility across all changes.
- Verify edits with checks/tests before reporting success, and clearly separate verified facts from assumptions or untested limitations.

## 6. Performance Principles
- Prevent duplicate concurrent AI submissions and stale async state overwrites (`inFlightRef`, `AbortController`, request sequence counters).
- Send compact AI payloads (`buildCompactAdvisorPayload` omits unused 12/24-month projection arrays) while preserving all financial grounding and 5-part Advisor / JSON schema quality.
- Keep loading, cancel, and error states responsive; optimize main bundle size via lazy loading and dynamic `jspdf` import during planned UI/performance work.

## 7. Security
- Keep Gemini credentials exclusively server-side; `.env*` stays excluded in `.gitignore`.
- Preserve `server.ts` CORS allowlist (Capacitor origins, local network dev IPs, `APP_URL`/`CORS_ALLOWED_ORIGINS`) and `sanitizeErrorMessage`.
- Keep Android HTTP cleartext restricted to debug builds (`android/app/src/debug/AndroidManifest.xml`); keep `allowMixedContent` disabled in `capacitor.config.json` for HTTPS production builds.

## 8. Validation Commands (Windows PowerShell)
Use `npm.cmd` and `npx.cmd` in PowerShell (execution policy blocks `npm.ps1`):
- **TypeScript / Lint:** `npm.cmd run lint` (`tsc --noEmit`)
- **Web Production Build:** `npm.cmd run build`
- **Android Web Build & Sync:** `npm.cmd run build:android` then `npx.cmd cap sync android`
- **Android Debug APK:** `Push-Location android; .\gradlew.bat assembleDebug --no-daemon; Pop-Location`
- **Full Dev Server (Express + Vite):** `npm.cmd run dev`
- **Prod Server Check:** `$env:NODE_ENV="production"; node node_modules/tsx/dist/cli.mjs server.ts` → verify `http://127.0.0.1:3000/api/health` (note: use `127.0.0.1` instead of `localhost` in PowerShell when testing IPv4 `0.0.0.0`).
