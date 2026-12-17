export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_PRIMARY_MODEL?: string;
  GEMINI_FALLBACK_MODEL?: string;
  APP_URL?: string;
  CORS_ALLOWED_ORIGINS?: string;
}

export interface TelemetryEntry {
  requestId: string;
  endpoint: '/api/discover' | '/api/advisor';
  modelRequested: string;
  modelUsed: string | null;
  fallbackUsed: boolean;
  startedAt: string;
  backendPrepMs: number;
  geminiMs: number;
  normalizationMs: number;
  totalMs: number;
  status: number;
  errorCategory: string | null;
  retryCount: number;
}
