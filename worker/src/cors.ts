export interface CorsEnv {
  APP_URL?: string;
  CORS_ALLOWED_ORIGINS?: string;
}

const CAPACITOR_ORIGINS = new Set([
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);

const LOCAL_NETWORK_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

function getConfiguredOrigins(env: CorsEnv, requestOrigin: string): Set<string> {
  const allowed = new Set<string>([requestOrigin]);
  const appUrl = env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid URL
    }
  }
  const extra = env.CORS_ALLOWED_ORIGINS ?? '';
  for (const part of extra.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // ignore invalid origin entry
    }
  }
  return allowed;
}

export function isAllowedOrigin(origin: string, env: CorsEnv, requestOrigin: string): boolean {
  if (CAPACITOR_ORIGINS.has(origin)) return true;
  if (LOCAL_NETWORK_ORIGIN_RE.test(origin)) return true;
  return getConfiguredOrigins(env, requestOrigin).has(origin);
}

/** Build CORS headers when Origin is present and allowlisted; returns null headers object if omitted. */
export function buildCorsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
