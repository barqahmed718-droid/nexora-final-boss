import type { Env, TelemetryEntry } from './types';

export const DISCOVER_PRIMARY_TIMEOUT_MS = 38_000;
export const ADVISOR_PRIMARY_TIMEOUT_MS = 30_000;
export const FALLBACK_TIMEOUT_MS = 20_000;
const FAST_RETRY_ELAPSED_LIMIT_MS = 12_000;
const MAX_RETRY_DELAY_MS = 3_000;

export class UpstreamGeminiError extends Error {
  status: number;
  retryAfterMs: number | null;
  isTimeout: boolean;

  constructor(message: string, status: number, opts?: { retryAfterMs?: number | null; isTimeout?: boolean }) {
    super(message);
    this.name = 'UpstreamGeminiError';
    this.status = status;
    this.retryAfterMs = opts?.retryAfterMs ?? null;
    this.isTimeout = opts?.isTimeout ?? false;
  }
}

export function getGeminiApiKey(env: Env): string | null {
  const apiKey = env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.length < 10) {
    return null;
  }
  return apiKey;
}

export function getModelConfig(env: Env): { primaryModel: string; fallbackModel: string } {
  const primaryModel = env.GEMINI_PRIMARY_MODEL?.trim() || 'gemini-4-hydrogen';
  const rawFallback = env.GEMINI_FALLBACK_MODEL;
  const fallbackModel =
    rawFallback === undefined
      ? 'gemini-3.1-flash-lite'
      : rawFallback.trim().toLowerCase() === 'none'
        ? ''
        : rawFallback.trim();
  return { primaryModel, fallbackModel };
}

export function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function sanitizePositiveNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error && err.message ? err.message : fallback;
  return raw
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\b(AQ\.[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]+)\b/g, '[REDACTED]')
    .slice(0, 300);
}

export function extractUpstreamStatus(err: unknown): number {
  if (err instanceof UpstreamGeminiError) {
    return err.status;
  }
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    for (const key of ['status', 'statusCode', 'code']) {
      const val = Number(rec[key]);
      if (Number.isInteger(val) && val >= 400 && val <= 599) {
        return val;
      }
    }
    const name = typeof rec.name === 'string' ? rec.name : '';
    const msg = typeof rec.message === 'string' ? rec.message : '';
    if (name === 'AbortError' || /timeout|aborted|timed out/i.test(msg)) {
      return 504;
    }
  }
  return 500;
}

function isTimeoutOrAbortError(err: unknown): boolean {
  if (err instanceof UpstreamGeminiError && err.isTimeout) return true;
  if (!err || typeof err !== 'object') return false;
  const rec = err as Record<string, unknown>;
  const name = typeof rec.name === 'string' ? rec.name : '';
  const msg = typeof rec.message === 'string' ? rec.message : '';
  return name === 'AbortError' || /timeout|timed out|aborted/i.test(msg);
}

function isNonRetryableQuotaExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /PerDay|Quota exceeded for metric/i.test(msg);
}

function isTransientUpstreamError(err: unknown, status: number): boolean {
  if (status === 429 || status === 408 || (status >= 500 && status <= 599)) {
    return true;
  }
  if (isTimeoutOrAbortError(err)) return true;
  const msg = err instanceof Error ? err.message : '';
  return /fetch failed|ECONNRESET|ETIMEDOUT|UNAVAILABLE|overloaded|high demand/i.test(msg);
}

export function classifyErrorCategory(err: unknown, status: number): string {
  if (isTimeoutOrAbortError(err) || status === 504) return 'timeout';
  if (status === 429) return 'rate_limit';
  if (status === 503) return 'upstream_unavailable';
  if (status >= 500) return 'upstream_error';
  if (status === 401 || status === 403) return 'auth_error';
  if (status >= 400) return 'bad_request';
  return 'unknown_error';
}

function parseRetryAfterHeader(raw: string | null): number | null {
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(MAX_RETRY_DELAY_MS, Math.round(seconds * 1000));
  }
  return null;
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function logAiTelemetry(entry: TelemetryEntry): void {
  console.info(JSON.stringify({ event: 'nexora_ai_request', ...entry }));
}

export interface GeminiCallPayload {
  systemInstruction: string;
  prompt: string;
  maxOutputTokens: number;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
}

/**
 * Call the official Gemini REST generateContent endpoint directly using native fetch
 * so the Worker stays free of heavy Node/protobuf SDK overhead within Free-plan CPU limits.
 */
async function callGeminiRest(opts: {
  apiKey: string;
  model: string;
  payload: GeminiCallPayload;
  timeoutMs: number;
  clientSignal: AbortSignal;
}): Promise<string> {
  const { apiKey, model, payload, timeoutMs, clientSignal } = opts;
  const controller = new AbortController();
  let timedOut = false;

  const onClientAbort = () => controller.abort();
  if (clientSignal.aborted) {
    controller.abort();
  } else {
    clientSignal.addEventListener('abort', onClientAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: payload.maxOutputTokens,
  };
  if (payload.responseMimeType) {
    generationConfig.responseMimeType = payload.responseMimeType;
  }
  if (payload.responseSchema) {
    generationConfig.responseSchema = payload.responseSchema;
  }

  let response: Response;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: payload.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: payload.prompt }],
          },
        ],
        generationConfig,
      }),
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (clientSignal.aborted && !timedOut) {
      throw err;
    }
    if (timedOut || isTimeoutOrAbortError(err)) {
      throw new UpstreamGeminiError('Gemini upstream request timed out.', 504, { isTimeout: true });
    }
    throw new UpstreamGeminiError(
      err instanceof Error ? err.message : 'Failed to connect to Gemini upstream.',
      502
    );
  } finally {
    clearTimeout(timer);
    clientSignal.removeEventListener('abort', onClientAbort);
  }

  const retryAfterMs = parseRetryAfterHeader(response.headers.get('Retry-After'));
  const rawBody = await response.text();
  let parsedBody: Record<string, unknown> | null = null;
  if (rawBody.trim()) {
    try {
      const candidate: unknown = JSON.parse(rawBody);
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsedBody = candidate as Record<string, unknown>;
      }
    } catch {
      // keep null if non-JSON
    }
  }

  if (!response.ok) {
    const errorObj =
      parsedBody?.error && typeof parsedBody.error === 'object'
        ? (parsedBody.error as Record<string, unknown>)
        : null;
    const msg =
      typeof errorObj?.message === 'string' && errorObj.message.trim()
        ? errorObj.message
        : `Gemini upstream error (HTTP ${response.status}).`;
    throw new UpstreamGeminiError(msg, response.status, { retryAfterMs });
  }

  const candidates = Array.isArray(parsedBody?.candidates) ? parsedBody.candidates : [];
  const firstCandidate =
    candidates[0] && typeof candidates[0] === 'object'
      ? (candidates[0] as Record<string, unknown>)
      : null;
  const content =
    firstCandidate?.content && typeof firstCandidate.content === 'object'
      ? (firstCandidate.content as Record<string, unknown>)
      : null;
  const parts = Array.isArray(content?.parts) ? content.parts : [];
  const text = parts
    .map((part) =>
      part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string'
        ? ((part as Record<string, unknown>).text as string)
        : ''
    )
    .join('');

  return text;
}

export async function runGeminiWithPolicy(opts: {
  env: Env;
  apiKey: string;
  clientSignal: AbortSignal;
  primaryTimeoutMs: number;
  payload: GeminiCallPayload;
}): Promise<{
  text: string;
  modelRequested: string;
  modelUsed: string;
  fallbackUsed: boolean;
  retryCount: number;
  geminiMs: number;
}> {
  const { env, apiKey, clientSignal, primaryTimeoutMs, payload } = opts;
  const { primaryModel, fallbackModel } = getModelConfig(env);
  const geminiStart = performance.now();
  let retryCount = 0;

  let lastErr: unknown;
  const attemptStart = performance.now();
  try {
    const text = await callGeminiRest({
      apiKey,
      model: primaryModel,
      payload,
      timeoutMs: primaryTimeoutMs,
      clientSignal,
    });
    return {
      text,
      modelRequested: primaryModel,
      modelUsed: primaryModel,
      fallbackUsed: false,
      retryCount,
      geminiMs: Math.round(performance.now() - geminiStart),
    };
  } catch (err: unknown) {
    lastErr = err;
    if (clientSignal.aborted) throw err;
    const status = extractUpstreamStatus(err);
    const attemptElapsed = performance.now() - attemptStart;
    if (!isTransientUpstreamError(err, status)) {
      throw err;
    }

    if (
      attemptElapsed < FAST_RETRY_ELAPSED_LIMIT_MS &&
      !isTimeoutOrAbortError(err) &&
      !isNonRetryableQuotaExhausted(err)
    ) {
      retryCount += 1;
      const retryAfterMs = err instanceof UpstreamGeminiError ? err.retryAfterMs : null;
      const jitter = Math.round(Math.random() * 450);
      const backoffMs = retryAfterMs ?? Math.min(MAX_RETRY_DELAY_MS, 700 + jitter);
      await sleepWithAbort(backoffMs, clientSignal);
      try {
        const text = await callGeminiRest({
          apiKey,
          model: primaryModel,
          payload,
          timeoutMs: primaryTimeoutMs,
          clientSignal,
        });
        return {
          text,
          modelRequested: primaryModel,
          modelUsed: primaryModel,
          fallbackUsed: false,
          retryCount,
          geminiMs: Math.round(performance.now() - geminiStart),
        };
      } catch (retryErr: unknown) {
        lastErr = retryErr;
        if (clientSignal.aborted) throw retryErr;
        const retryStatus = extractUpstreamStatus(retryErr);
        if (!isTransientUpstreamError(retryErr, retryStatus)) {
          throw retryErr;
        }
      }
    }
  }

  if (fallbackModel && fallbackModel !== primaryModel) {
    const text = await callGeminiRest({
      apiKey,
      model: fallbackModel,
      payload,
      timeoutMs: FALLBACK_TIMEOUT_MS,
      clientSignal,
    });
    return {
      text,
      modelRequested: primaryModel,
      modelUsed: fallbackModel,
      fallbackUsed: true,
      retryCount,
      geminiMs: Math.round(performance.now() - geminiStart),
    };
  }

  throw lastErr;
}
