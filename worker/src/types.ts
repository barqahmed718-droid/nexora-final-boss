export type Env = Cloudflare.Env & {
  GEMINI_API_KEY?: string;
};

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
