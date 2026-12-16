# NEXORA on Android

NEXORA is a React + Vite web app. The Android build wraps the same web bundle in
a native shell with Capacitor, so there is one codebase and no rewrite.

## What was added

| File | Why |
| --- | --- |
| `capacitor.config.ts` | App id `com.nexora.app`, name `NEXORA`, web root `dist`, splash and status bar colors. |
| `src/lib/native.ts` | Detects the Android shell, saves CSV/PDF through the Android share sheet, wires the hardware back button. |
| `src/lib/geminiClient.ts` | Device-side copies of the two AI requests, so the APK can call Gemini without a server. Same prompts and schemas as `server.ts`. |
| `src/lib/aiApi.ts` | Picks the path: Express endpoints on the web, device-side Gemini inside the Android shell. |
| `src/utils/exportSummary.ts` | CSV and PDF export now go through `saveReportFile` instead of a browser blob download (Android WebView cannot download blobs). |
| `src/App.tsx`, `src/components/views/DiscoverView.tsx`, `src/main.tsx` | Boot the native shell, map the hardware back button (close drawer → back to overview → leave app), and send the two AI calls through `aiApi`. |
| `vite.config.ts` | Reads `GEMINI_API_KEY` at build time and embeds it only for the `android` build mode. |
| `assets/icon.png`, `assets/splash.png`, `assets/icon-foreground.png`, `assets/icon-background.png` | Source art for the launcher icon and splash screen. |
| `.github/workflows/android.yml` | Builds the debug APK on GitHub's runners and uploads it as an artifact. |
| `package.json` | Adds Capacitor 6 and its plugins, and bumps `esbuild` to `^0.28.0` because the old range conflicted with Vite 8 and `npm install` failed. |

## Get an APK on your phone

1. Push these files to the repo (any branch that is `main`, or run the workflow by hand).
2. Open the repo on GitHub → **Actions** → **Build Android APK** → **Run workflow**.
3. Wait ~5 minutes for the green check.
4. Open the finished run and download the artifact **nexora-debug-apk** (a zip).
5. Unzip on the phone, tap `app-debug.apk`, allow "install unknown apps" for the browser or Files app, install.

The debug APK is signed with a debug key, which is fine for personal use. A Play
Store release needs a real keystore and a signed release build.

## The Gemini key in the Android build

The web build still calls the Express endpoints (`/api/discover`, `/api/advisor`),
where the key stays on the server. The Android build has no server, so it calls
Gemini directly from the app, using a key compiled in at build time.

The key comes from the `GEMINI_API_KEY` GitHub Actions secret:

1. Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Name it exactly `GEMINI_API_KEY` and paste the key from Google AI Studio
   (`aistudio.google.com/apikey`) as the value.
3. Re-run the workflow. `vite build --mode android` reads the secret and embeds it.

`vite.config.ts` only embeds the key when the build mode is `android`, so a
normal `npm run build` for the web never contains it.

**Anyone who gets the APK can extract that key and use your quota.** Treat the
APK as a private file: do not post it, do not put it in a public repo, and rotate
the key in AI Studio if it leaks. The clean fix later is to host `server.ts`
(it already serves both `dist` and the API) and point the app at that URL.

## Known limits of this first Android build

- If the secret is missing, the APK still builds and the two AI screens show a
  message saying the key is missing. Everything else runs on the device.
- **`targetSdk` is 34** with Capacitor 6. Google Play requires 35 or newer for new
  uploads, so a Play release needs Capacitor 7 and JDK 21.
- The UI is English-only and has no Arabic RTL layout.
- Reports are saved through the Android share sheet rather than a fixed folder.

## Building locally instead of CI

Requires Node 20+, JDK 17, Android SDK (platform 34, build-tools 34.0.0).

```bash
npm install
npm run build
npx cap add android
npx --yes @capacitor/assets@3 generate --android
npx cap sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```
