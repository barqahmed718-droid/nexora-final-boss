# NEXORA — Cloudflare Workers & Independent Deployment Guide

## 1. Architecture Overview (Independent Frontend & Backend)

NEXORA separates the user interface from the AI backend so UI iterations never require cloud backend redeployment, and backend AI updates never require rebuilding the mobile app when API contracts remain compatible.

### Frontend Layer (`src/` + Capacitor Android)
- **Framework:** React 19, TypeScript, Vite 8, Tailwind CSS 4, wrapped for Android via Capacitor 6 (`capacitor.config.json`).
- **Centralized API Client:** `src/lib/aiApi.ts` resolves the target backend via `getConfiguredApiBaseUrl() || getBuiltInApiBaseUrl()`, using `VITE_API_BASE_URL` baked in at build time (`vite build --mode android`) or an optional manual override in `Settings -> Backend AI Server Connection`.
- **12 Views & Engine:** All UI views (`src/components/views/*`) and deterministic financial modeling (`src/engine/financialEngine.ts`) run locally on the client device with `localStorage` persistence (`nexora_v2_*`).

### Backend Layer (`worker/` — Cloudflare Workers)
- **Entry & Config:** `wrangler.jsonc` targets `worker/src/index.ts` (`compatibility_date: 2026-12-17`, Cloudflare Observability `logs` + `traces` enabled).
- **Live URL:** `https://nexora-ai-backend.barqahmed718.workers.dev`
- **Modules:**
  - `worker/src/index.ts` — Fetch router (`/api/health`, `/api/discover`, `/api/advisor`), 1.5 MiB body-size check, JSON validation, 404 handling.
  - `worker/src/cors.ts` — Origin allowlist for Capacitor (`https://localhost`, `http://localhost`, `capacitor://localhost`, `ionic://localhost`), local dev IPs, `APP_URL`, `CORS_ALLOWED_ORIGINS`, and the Worker's own origin.
  - `worker/src/gemini.ts` — Direct Gemini REST API (`https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`) via native `fetch`, preserving timeouts (`38s` Discover / `30s` Advisor / `20s` fallback), max 1 jittered transient retry (`<12s`), automatic fallback (`gemini-4-hydrogen` -> `gemini-3.1-flash-lite`), `AbortSignal` cancellation, secret redaction, and structured `nexora_ai_request` telemetry.
  - `worker/src/discover.ts` & `worker/src/advisor.ts` — Request sanitization, prompt construction, JSON response schema enforcement, and response normalization matching `src/lib/aiApi.ts` contracts.
- **Note on `server.ts` / `render.yaml`:** Retained untouched for local Express + Vite full-stack development (`npm.cmd run dev`) and Node deployment portability.

---

## 2. Cloudflare Worker Deployment & Secrets

### Authenticate (One-Time Setup)
```powershell
npx.cmd wrangler login
npx.cmd wrangler whoami
```

### Configure Required Secret
Never put `GEMINI_API_KEY` in `wrangler.jsonc`, `.env.example`, `.dev.vars.example`, GitHub, or `VITE_*` variables. Set it directly as a Worker secret:
```powershell
npx.cmd wrangler secret put GEMINI_API_KEY
```
For local `wrangler dev` testing only, copy `.dev.vars.example` to `.dev.vars` (gitignored) and enter `GEMINI_API_KEY`.

### Deploy Backend
```powershell
npm.cmd run worker:types
npm.cmd run worker:check
npm.cmd run worker:deploy
```
Wrangler deploys to the public HTTPS Worker URL (`https://nexora-ai-backend.barqahmed718.workers.dev`).

---

## 3. Frontend Environment Configuration

Set the deployed Worker URL in gitignored `.env.android` (or pass `$env:VITE_API_BASE_URL` in PowerShell before building Android):
```dotenv
VITE_API_BASE_URL="https://nexora-ai-backend.barqahmed718.workers.dev"
```
- Normal web dev (`npm.cmd run dev`) continues using same-origin `/api` cleanly.
- Production Android builds embed `VITE_API_BASE_URL` automatically so users do not need to enter a server URL in Settings.
- `Settings -> Backend AI Server Connection` retains an optional custom URL override plus a `Use Default` reset button.

---

## 4. Independent Day-to-Day Workflows

### Workflow A: UI / Frontend-Only Changes (No Worker Redeploy Needed)
Use this whenever modifying layouts, Tailwind styles, charts, typography, animations, or React screens (`src/`):
1. Edit files under `src/`.
2. Validate and build:
   ```powershell
   npm.cmd run lint
   npm.cmd run build
   ```
3. Rebuild & sync Android APK (using your `.env.android` Worker URL):
   ```powershell
   npm.cmd run build:android
   npx.cmd cap sync android
   Push-Location android; .\gradlew.bat assembleDebug --no-daemon; Pop-Location
   ```
4. Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
No Cloudflare deployment is required.

### Workflow B: AI / Backend-Only Changes (No APK Rebuild Needed if Contracts Unchanged)
Use this whenever adjusting Gemini prompts, model config, CORS origins, timeouts, validation, or error handling (`worker/`):
1. Edit files under `worker/src/` or `wrangler.jsonc`.
2. Validate and test locally:
   ```powershell
   npm.cmd run worker:check
   npm.cmd run worker:dev
   ```
3. Deploy live to Cloudflare:
   ```powershell
   npm.cmd run worker:deploy
   ```
Existing Android APKs keep calling the same stable `*.workers.dev` HTTPS URL and receive updates immediately without reinstalling the APK (unless request/response JSON schemas change).

---

## 5. Verifying Backend Availability

1. **Health check:** `GET https://<worker-url>/api/health` -> expects `200 OK` with `{"ok":true,"aiConfigured":true}` (never exposes keys or model names).
2. **CORS preflight:** `OPTIONS https://<worker-url>/api/advisor` with `Origin: https://localhost` -> expects `204` and `Access-Control-Allow-Origin: https://localhost`.
3. **AI endpoints:** Test `POST /api/advisor` (valid JSON payload) and `POST /api/discover` (skills + interests payload) and inspect `200 OK` JSON payloads and `meta.modelUsed`.
4. **In-app check:** Open `Settings -> AI Server` -> click `Test Connection` -> confirm `Gemini AI Ready`.

---

## 6. Cloudflare Workers Free Plan Limits & Quotas

- **CPU Time:** `10 ms` CPU execution time per HTTP request on the Workers Free plan (network `fetch()` wait time waiting on Gemini does **not** count toward CPU time). Using native `fetch()` instead of `@google/genai` (~1.27 MB) keeps the Worker bundle around ~`40 KiB` (`~9.35 KiB` gzipped) and well below `10 ms` CPU time.
- **Request Quota:** `100,000` requests/day included on the Workers Free tier (`1,000` requests/minute burst).
- **Script Size:** Compressed upload limit `3 MB` on the Free plan (`~9.35 KiB` used).
- **Gemini Upstream Quotas:** Subject to your Google AI Studio / Gemini API key quota (`429` / `PerDay` quota limits trigger automatic fallback to `GEMINI_FALLBACK_MODEL` when configured).
