import express from 'express';
import fs from 'node:fs';
import path from 'path';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const PRIMARY_GEMINI_MODEL = process.env.GEMINI_PRIMARY_MODEL?.trim() || 'gemini-4-hydrogen';
const RAW_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL;
const FALLBACK_GEMINI_MODEL =
  RAW_FALLBACK_MODEL === undefined
    ? 'gemini-3.1-flash-lite'
    : RAW_FALLBACK_MODEL.trim().toLowerCase() === 'none'
      ? ''
      : RAW_FALLBACK_MODEL.trim();

const DISCOVER_PRIMARY_TIMEOUT_MS = 38_000;
const ADVISOR_PRIMARY_TIMEOUT_MS = 30_000;
const FALLBACK_TIMEOUT_MS = 20_000;
const FAST_RETRY_ELAPSED_LIMIT_MS = 12_000;
const MAX_RETRY_DELAY_MS = 3_000;

let cachedApiKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.length < 10) {
    cachedApiKey = '';
    cachedClient = null;
    return null;
  }
  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }
  cachedApiKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedClient;
}

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizePositiveNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function extractUpstreamStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = Number((err as { status?: unknown }).status);
    if (status >= 400 && status < 600) return status;
  }
  const raw = err instanceof Error ? err.message : '';
  const match = raw.match(/"code"\s*:\s*(\d{3})/);
  if (match) {
    const code = Number(match[1]);
    if (code >= 400 && code < 600) return code;
  }
  if (isTimeoutOrAbortError(err)) return 504;
  return 500;
}

function isTimeoutOrAbortError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'AbortError' ||
    err.name === 'TimeoutError' ||
    msg.includes('aborted') ||
    msg.includes('timeout') ||
    msg.includes('deadline_exceeded')
  );
}

function isTransientUpstreamError(err: unknown, status: number): boolean {
  if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504 || status === 529) {
    return true;
  }
  if (isTimeoutOrAbortError(err)) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return msg.includes('econnreset') || msg.includes('etimedout') || msg.includes('fetch failed');
  }
  return false;
}

function isNonRetryableQuotaExhausted(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : '';
  return (
    raw.includes('PerDay') ||
    raw.includes('exceeded your current quota') ||
    raw.includes('QuotaFailure')
  );
}

function classifyErrorCategory(err: unknown, status: number): string {
  if (status === 400) return 'validation_error';
  if (status === 401 || status === 403) return 'auth_error';
  if (status === 429) return 'rate_limited';
  if (status === 503) return 'upstream_unavailable';
  if (status === 504 || isTimeoutOrAbortError(err)) return 'timeout';
  if (status === 502) return 'invalid_upstream_payload';
  return 'internal_error';
}

function parseRetryAfterMs(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const headers = (err as { headers?: { get?: (name: string) => string | null } }).headers;
  const val = typeof headers?.get === 'function' ? headers.get('retry-after') : null;
  if (!val) return null;
  const seconds = Number(val);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(MAX_RETRY_DELAY_MS, Math.round(seconds * 1000));
  }
  return null;
}

async function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0 || signal.aborted) return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Request aborted by client.'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function logAiTelemetry(entry: {
  requestId: string;
  endpoint: string;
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
}): void {
  console.info(JSON.stringify({ event: 'nexora_ai_request', ...entry }));
}

async function runGeminiWithPolicy<T>(opts: {
  clientSignal: AbortSignal;
  primaryTimeoutMs: number;
  invokeModel: (model: string, timeoutMs: number, abortSignal: AbortSignal) => Promise<T>;
}): Promise<{
  result: T;
  modelUsed: string;
  fallbackUsed: boolean;
  retryCount: number;
  geminiMs: number;
}> {
  const { clientSignal, primaryTimeoutMs, invokeModel } = opts;
  const geminiStart = performance.now();
  let retryCount = 0;

  const callAttempt = async (model: string, timeoutMs: number): Promise<T> => {
    const controller = new AbortController();
    const onClientAbort = () => controller.abort();
    if (clientSignal.aborted) {
      controller.abort();
    } else {
      clientSignal.addEventListener('abort', onClientAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await invokeModel(model, timeoutMs, controller.signal);
    } finally {
      clearTimeout(timer);
      clientSignal.removeEventListener('abort', onClientAbort);
    }
  };

  let lastErr: unknown;
  const attemptStart = performance.now();
  try {
    const result = await callAttempt(PRIMARY_GEMINI_MODEL, primaryTimeoutMs);
    return {
      result,
      modelUsed: PRIMARY_GEMINI_MODEL,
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

    // Retry the primary model at most once ONLY for brief transient spikes (not timeouts or daily quota limits).
    if (
      attemptElapsed < FAST_RETRY_ELAPSED_LIMIT_MS &&
      !isTimeoutOrAbortError(err) &&
      !isNonRetryableQuotaExhausted(err)
    ) {
      retryCount += 1;
      const retryAfterMs = parseRetryAfterMs(err);
      const jitter = Math.round(Math.random() * 450);
      const backoffMs = retryAfterMs ?? Math.min(MAX_RETRY_DELAY_MS, 700 + jitter);
      await sleepWithAbort(backoffMs, clientSignal);
      try {
        const result = await callAttempt(PRIMARY_GEMINI_MODEL, primaryTimeoutMs);
        return {
          result,
          modelUsed: PRIMARY_GEMINI_MODEL,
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

  if (FALLBACK_GEMINI_MODEL && FALLBACK_GEMINI_MODEL !== PRIMARY_GEMINI_MODEL) {
    const result = await callAttempt(FALLBACK_GEMINI_MODEL, FALLBACK_TIMEOUT_MS);
    return {
      result,
      modelUsed: FALLBACK_GEMINI_MODEL,
      fallbackUsed: true,
      retryCount,
      geminiMs: Math.round(performance.now() - geminiStart),
    };
  }

  throw lastErr;
}

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  let raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      parsed.error &&
      typeof parsed.error === 'object' &&
      'message' in parsed.error &&
      typeof parsed.error.message === 'string'
    ) {
      raw = parsed.error.message;
    }
  } catch {
    // not JSON-wrapped
  }
  return raw
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\b(AQ\.[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]+)\b/g, '[REDACTED]')
    .slice(0, 300);
}

const CAPACITOR_ORIGINS = new Set([
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);

const LOCAL_NETWORK_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

function getConfiguredOrigins(): Set<string> {
  const allowed = new Set<string>();
  const urlCandidates = [process.env.RENDER_EXTERNAL_URL, process.env.APP_URL];
  for (const candidate of urlCandidates) {
    if (!candidate || candidate === 'MY_APP_URL') continue;
    try {
      allowed.add(new URL(candidate).origin);
    } catch {
      // ignore invalid URL
    }
  }
  const extra = process.env.CORS_ALLOWED_ORIGINS ?? '';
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

function isAllowedOrigin(origin: string, configuredOrigins: Set<string>): boolean {
  if (CAPACITOR_ORIGINS.has(origin)) return true;
  if (LOCAL_NETWORK_ORIGIN_RE.test(origin)) return true;
  return configuredOrigins.has(origin);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1.5mb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: unknown }).type === 'entity.too.large'
    ) {
      return res.status(413).json({ error: 'Request payload exceeds maximum allowed size.' });
    }
    return next(err);
  });

  const configuredOrigins = getConfiguredOrigins();
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!isAllowedOrigin(origin, configuredOrigins)) {
        return res.status(403).json({ error: 'Origin not allowed by NEXORA API CORS policy.' });
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: getGeminiClient() !== null,
    });
  });

  // Opportunity Discovery Engine endpoint
  app.post('/api/discover', async (req, res) => {
    const requestId = crypto.randomUUID();
    const startedAt = new Date().toISOString();
    const tReqStart = performance.now();
    let backendPrepMs = 0;
    let geminiMs = 0;
    let normalizationMs = 0;
    let retryCount = 0;
    let modelUsed: string | null = null;
    let fallbackUsed = false;

    const clientAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        clientAbort.abort();
      }
    });

    try {
      const ai = getGeminiClient();
      if (!ai) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed: null,
          fallbackUsed: false,
          startedAt,
          backendPrepMs: Math.round(performance.now() - tReqStart),
          geminiMs: 0,
          normalizationMs: 0,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 503,
          errorCategory: 'missing_api_key',
          retryCount: 0,
        });
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the backend server. Set GEMINI_API_KEY in the backend server environment variables.',
        });
      }

      const body = req.body ?? {};
      const capitalEGP = sanitizePositiveNumber(body.capitalEGP, 5000, 100_000_000, 50000);
      const weeklyHours = sanitizePositiveNumber(body.weeklyHours, 5, 100, 40);
      const country = sanitizeText(body.country, 100) || 'Egypt';
      const city = sanitizeText(body.city, 100) || 'Cairo';
      const skills = sanitizeText(body.skills, 400);
      const interests = sanitizeText(body.interests, 400);
      const industry = sanitizeText(body.industry, 160) || 'Open to best fit';
      const riskTolerance = sanitizeText(body.riskTolerance, 40) || 'Moderate';
      const businessType = sanitizeText(body.businessType, 40) || 'Hybrid';
      const goalHorizon = sanitizeText(body.goalHorizon, 40) || 'Long-term';
      const responseLanguage = body.language === 'ar' ? 'ar' : 'en';

      if (!skills || !interests) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed: null,
          fallbackUsed: false,
          startedAt,
          backendPrepMs: Math.round(performance.now() - tReqStart),
          geminiMs: 0,
          normalizationMs: 0,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 400,
          errorCategory: 'validation_error',
          retryCount: 0,
        });
        return res.status(400).json({
          error: 'Please provide your skills and business interests.',
        });
      }

      const prompt = `
You are an analytical venture planning assistant for NEXORA.
Generate 4 realistic, distinct business opportunities tailored to an entrepreneur with these user-provided inputs:
- Available starting capital: EGP ${capitalEGP.toLocaleString('en-US')}
- Location: ${city}, ${country}
- Skills & experience: ${skills}
- Business interests: ${interests}
- Available time: ${weeklyHours} hours/week
- Preferred industry: ${industry}
- Risk tolerance: ${riskTolerance}
- Preferred business type: ${businessType} (include diverse Online, Physical, and Hybrid variations where helpful)
- Goal horizon: ${goalHorizon}

Requirements:
1. Keep estimatedStartupCapital realistic and anchored near or within EGP ${capitalEGP.toLocaleString('en-US')}.
2. Ensure costCategories (equipment, rawMaterials, setupCosts, operations, marketing, emergencyReserve) sum closely to estimatedStartupCapital.
3. Provide complete monthly operating expense assumptions (laborExpenses, rentExpenses, utilitiesExpenses, transportationExpenses, monthlyMarketingBudget) and unit economics (sellingPrice, unitRawMaterialCost, monthlySalesVolume, productionCapacity).
4. NEVER fabricate real-time market research or claim estimates are verified market facts. Explicitly distinguish between user-provided inputs and illustrative planning assumptions.
${
  responseLanguage === 'ar'
    ? `5. LANGUAGE REQUIREMENT: Write methodologySummary, title, sector, unitLabel, concept, whyItMatches, potentialProfitRange, revenueAssumptions.rationale, mainRisks, requiredResources, assumptionsDisclaimer, and dataSourcesNote in clear, professional Modern Standard Arabic. CRITICAL: Keep enum fields businessType ("Online", "Physical", or "Hybrid") and operationalComplexity, modeledRiskLevel, competitionLevel ("Low", "Moderate", or "High") in exact English enum strings.\n`
    : ''
}
`;

      backendPrepMs = Number((performance.now() - tReqStart).toFixed(2));

      const exec = await runGeminiWithPolicy({
        clientSignal: clientAbort.signal,
        primaryTimeoutMs: DISCOVER_PRIMARY_TIMEOUT_MS,
        invokeModel: (model, timeoutMs, abortSignal) =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction:
                responseLanguage === 'ar'
                  ? 'You are a grounded enterprise venture modeling assistant. Return valid JSON strictly matching the schema. Write all descriptive narrative text in clear Modern Standard Arabic while preserving exact English enum literals ("Online"/"Physical"/"Hybrid" and "Low"/"Moderate"/"High"). All numbers are illustrative planning assumptions, never verified market research.'
                  : 'You are a grounded enterprise venture modeling assistant. Return valid JSON strictly matching the schema. All numbers are illustrative planning assumptions, never verified market research.',
              responseMimeType: 'application/json',
              maxOutputTokens: 12288,
              abortSignal,
              httpOptions: { timeout: timeoutMs },
              responseSchema: {
            type: Type.OBJECT,
            properties: {
              methodologySummary: {
                type: Type.STRING,
                description:
                  'Explains the separation between user-provided constraints and illustrative heuristic assumptions.',
              },
              opportunities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    sector: { type: Type.STRING },
                    businessType: {
                      type: Type.STRING,
                      description: 'Must be Online, Physical, or Hybrid',
                    },
                    unitLabel: { type: Type.STRING },
                    concept: { type: Type.STRING },
                    whyItMatches: { type: Type.STRING },
                    estimatedStartupCapital: { type: Type.NUMBER },
                    estimatedMonthlyOperatingCost: { type: Type.NUMBER },
                    potentialProfitRange: { type: Type.STRING },
                    modeledMonthlyProfit: { type: Type.NUMBER },
                    operationalComplexity: {
                      type: Type.STRING,
                      description: 'Must be Low, Moderate, or High',
                    },
                    modeledRiskLevel: {
                      type: Type.STRING,
                      description: 'Must be Low, Moderate, or High',
                    },
                    competitionLevel: {
                      type: Type.STRING,
                      description: 'Must be Low, Moderate, or High',
                    },
                    costCategories: {
                      type: Type.OBJECT,
                      properties: {
                        equipment: { type: Type.NUMBER },
                        rawMaterials: { type: Type.NUMBER },
                        setupCosts: { type: Type.NUMBER },
                        operations: { type: Type.NUMBER },
                        marketing: { type: Type.NUMBER },
                        emergencyReserve: { type: Type.NUMBER },
                      },
                      required: [
                        'equipment',
                        'rawMaterials',
                        'setupCosts',
                        'operations',
                        'marketing',
                        'emergencyReserve',
                      ],
                    },
                    revenueAssumptions: {
                      type: Type.OBJECT,
                      properties: {
                        sellingPrice: { type: Type.NUMBER },
                        unitRawMaterialCost: { type: Type.NUMBER },
                        monthlySalesVolume: { type: Type.NUMBER },
                        monthlyMarketingBudget: { type: Type.NUMBER },
                        laborExpenses: { type: Type.NUMBER },
                        rentExpenses: { type: Type.NUMBER },
                        utilitiesExpenses: { type: Type.NUMBER },
                        transportationExpenses: { type: Type.NUMBER },
                        productionCapacity: { type: Type.NUMBER },
                        rationale: { type: Type.STRING },
                      },
                      required: [
                        'sellingPrice',
                        'unitRawMaterialCost',
                        'monthlySalesVolume',
                        'monthlyMarketingBudget',
                        'laborExpenses',
                        'rentExpenses',
                        'utilitiesExpenses',
                        'transportationExpenses',
                        'productionCapacity',
                        'rationale',
                      ],
                    },
                    mainRisks: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    requiredResources: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    assumptionsDisclaimer: { type: Type.STRING },
                    dataSourcesNote: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'title',
                    'sector',
                    'businessType',
                    'unitLabel',
                    'concept',
                    'whyItMatches',
                    'estimatedStartupCapital',
                    'estimatedMonthlyOperatingCost',
                    'potentialProfitRange',
                    'modeledMonthlyProfit',
                    'operationalComplexity',
                    'modeledRiskLevel',
                    'competitionLevel',
                    'costCategories',
                    'revenueAssumptions',
                    'mainRisks',
                    'requiredResources',
                    'assumptionsDisclaimer',
                    'dataSourcesNote',
                  ],
                },
              },
            },
            required: ['methodologySummary', 'opportunities'],
          },
        },
      }),
      });

      const response = exec.result;
      modelUsed = exec.modelUsed;
      fallbackUsed = exec.fallbackUsed;
      retryCount = exec.retryCount;
      geminiMs = exec.geminiMs;

      const tNormStart = performance.now();
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed,
          fallbackUsed,
          startedAt,
          backendPrepMs,
          geminiMs,
          normalizationMs,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 502,
          errorCategory: 'empty_upstream_payload',
          retryCount,
        });
        return res.status(502).json({ error: 'Empty response returned from Gemini API.' });
      }

      let parsed: Record<string, unknown>;
      try {
        const candidate: unknown = JSON.parse(rawText);
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
          normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
          logAiTelemetry({
            requestId,
            endpoint: '/api/discover',
            modelRequested: PRIMARY_GEMINI_MODEL,
            modelUsed,
            fallbackUsed,
            startedAt,
            backendPrepMs,
            geminiMs,
            normalizationMs,
            totalMs: Math.round(performance.now() - tReqStart),
            status: 502,
            errorCategory: 'invalid_upstream_payload',
            retryCount,
          });
          return res.status(502).json({ error: 'Invalid structured payload returned from Gemini API.' });
        }
        parsed = candidate as Record<string, unknown>;
      } catch {
        normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed,
          fallbackUsed,
          startedAt,
          backendPrepMs,
          geminiMs,
          normalizationMs,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 502,
          errorCategory: 'invalid_upstream_json',
          retryCount,
        });
        return res.status(502).json({ error: 'Invalid JSON returned from Gemini API.' });
      }

      const opportunities = Array.isArray(parsed.opportunities)
        ? parsed.opportunities.slice(0, 6).map((opp: Record<string, unknown>, idx: number) => ({
            ...opp,
            id: sanitizeText(opp.id, 64) || `opp-${Date.now()}-${idx}`,
            businessType:
              opp.businessType === 'Online' ||
              opp.businessType === 'Physical' ||
              opp.businessType === 'Hybrid'
                ? opp.businessType
                : 'Hybrid',
            operationalComplexity:
              opp.operationalComplexity === 'Low' ||
              opp.operationalComplexity === 'Moderate' ||
              opp.operationalComplexity === 'High'
                ? opp.operationalComplexity
                : 'Moderate',
            modeledRiskLevel:
              opp.modeledRiskLevel === 'Low' ||
              opp.modeledRiskLevel === 'Moderate' ||
              opp.modeledRiskLevel === 'High'
                ? opp.modeledRiskLevel
                : 'Moderate',
            competitionLevel:
              opp.competitionLevel === 'Low' ||
              opp.competitionLevel === 'Moderate' ||
              opp.competitionLevel === 'High'
                ? opp.competitionLevel
                : 'Moderate',
          }))
        : [];

      normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
      const totalMs = Math.round(performance.now() - tReqStart);

      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: PRIMARY_GEMINI_MODEL,
        modelUsed,
        fallbackUsed,
        startedAt,
        backendPrepMs,
        geminiMs,
        normalizationMs,
        totalMs,
        status: 200,
        errorCategory: null,
        retryCount,
      });

      return res.json({
        methodologySummary:
          sanitizeText(parsed.methodologySummary, 1000) ||
          'These opportunities combine your entered constraints with illustrative planning assumptions—not verified market research.',
        opportunities,
        meta: {
          requestId,
          modelUsed,
          fallbackUsed,
          geminiMs,
          totalMs,
        },
      });
    } catch (err: unknown) {
      if (clientAbort.signal.aborted && res.writableEnded === false) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed,
          fallbackUsed,
          startedAt,
          backendPrepMs,
          geminiMs,
          normalizationMs,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 499,
          errorCategory: 'client_aborted',
          retryCount,
        });
        return;
      }
      const status = extractUpstreamStatus(err);
      const errorCategory = classifyErrorCategory(err, status);
      const message = sanitizeErrorMessage(err, 'Failed to generate opportunities.');
      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: PRIMARY_GEMINI_MODEL,
        modelUsed,
        fallbackUsed,
        startedAt,
        backendPrepMs,
        geminiMs,
        normalizationMs,
        totalMs: Math.round(performance.now() - tReqStart),
        status,
        errorCategory,
        retryCount,
      });
      return res.status(status).json({ error: message });
    }
  });

  // AI Business Advisor endpoint (grounded in live calculations, scenarios, and risk analysis)
  app.post('/api/advisor', async (req, res) => {
    const requestId = crypto.randomUUID();
    const startedAt = new Date().toISOString();
    const tReqStart = performance.now();
    let backendPrepMs = 0;
    let geminiMs = 0;
    let normalizationMs = 0;
    let retryCount = 0;
    let modelUsed: string | null = null;
    let fallbackUsed = false;

    const clientAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        clientAbort.abort();
      }
    });

    try {
      const ai = getGeminiClient();
      if (!ai) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/advisor',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed: null,
          fallbackUsed: false,
          startedAt,
          backendPrepMs: Math.round(performance.now() - tReqStart),
          geminiMs: 0,
          normalizationMs: 0,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 503,
          errorCategory: 'missing_api_key',
          retryCount: 0,
        });
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the backend server. Set GEMINI_API_KEY in the backend server environment variables.',
        });
      }

      const body = req.body ?? {};
      const question = sanitizeText(body.question, 1500);
      if (!question) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/advisor',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed: null,
          fallbackUsed: false,
          startedAt,
          backendPrepMs: Math.round(performance.now() - tReqStart),
          geminiMs: 0,
          normalizationMs: 0,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 400,
          errorCategory: 'validation_error',
          retryCount: 0,
        });
        return res.status(400).json({ error: 'Please enter a question for the AI Advisor.' });
      }

      const activePlan = body.activePlan ?? {};
      const activeVariables = body.activeVariables ?? {};
      const calculated = body.calculatedFinancials ?? {};
      const baseline = body.baselineFinancials ?? {};
      const scenarioLabel = sanitizeText(body.scenarioLabel, 100) || 'Active Scenario';
      const isRiskOverridden = Boolean(body.isRiskOverridden);
      const responseLanguage = body.language === 'ar' ? 'ar' : 'en';
      const risks = Array.isArray(body.riskItems) ? body.riskItems.slice(0, 6) : [];
      const savedScenarios = Array.isArray(activePlan.savedScenarios)
        ? activePlan.savedScenarios.slice(0, 5)
        : [];

      const history = Array.isArray(body.history)
        ? body.history.slice(-8).map((m: Record<string, unknown>) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: sanitizeText(m.content, 1200),
          }))
        : [];

      const currency = sanitizeText(activePlan.currency, 8) || 'EGP';
      const provSummary =
        req.body?.dataProvenanceSummary && typeof req.body.dataProvenanceSummary === 'object'
          ? (req.body.dataProvenanceSummary as Record<string, unknown>)
          : {};
      const completenessObj =
        calculated.completeness && typeof calculated.completeness === 'object'
          ? (calculated.completeness as Record<string, unknown>)
          : {};
      const overallOrigin =
        sanitizeText(provSummary.overallOrigin ?? completenessObj.dataOrigin, 32) || 'assumed';
      const overallStatus =
        sanitizeText(provSummary.overallStatus ?? completenessObj.overallStatus, 24) || 'complete';
      const canComputeRev =
        (provSummary.canComputeRevenue ?? completenessObj.canComputeRevenue) !== false;
      const canComputeProfit =
        (provSummary.canComputeFullProfitability ?? completenessObj.canComputeFullProfitability) !==
        false;
      const formatFieldList = (val: unknown) =>
        Array.isArray(val) && val.length > 0
          ? val.map((item) => sanitizeText(item, 40)).join(', ')
          : 'None';

      const systemInstruction = `
You are the NISTER AI Business Advisor. You interpret the user's Digital Twin financial model, historical scenarios, and risk profile.

STRICT GROUNDING & DATA PROVENANCE RULES:
1. NEVER invent financial numbers or fill in missing inputs. Rely strictly on the exact calculated engine figures provided below.
2. RESPECT DATA PROVENANCE:
   - Never describe Confirmed Assumptions, Unverified Assumptions, or Forecasts/Simulations as verified Actual business results.
   - Explicitly warn the user whenever analysis depends on unverified assumptions or incomplete/missing inputs.
   - If profitability or revenue metrics are marked Incomplete / Missing, do NOT issue confident profit, margin, or ROI recommendations—identify the missing inputs that materially block analysis instead.
3. NEVER claim certainty about future market performance or make decisions on behalf of the user.
4. EVERY response MUST follow this exact 5-part structure with clear headings:
   1. What happened
   2. The numerical evidence
   3. Possible explanations
   4. Potential alternatives
   5. Assumptions and limitations
${
  responseLanguage === 'ar'
    ? `5. LANGUAGE REQUIREMENT: Write the ENTIRE advisory response in clear, professional Modern Standard Arabic suitable for executive financial planning, translating all 5 headings to Arabic (1. ماذا حدث، 2. الأدلة الرقمية، 3. التفسيرات المحتملة، 4. البدائل الممكنة، 5. الافتراضات والقيود) while keeping exact numeric figures accurate.\n`
    : ''
}

DATA PROVENANCE & COMPLETENESS:
- Overall Data Origin: ${overallOrigin}
- Completeness Status: ${overallStatus} (Revenue Ready: ${canComputeRev ? 'Yes' : 'No'}, Full Profitability Ready: ${canComputeProfit ? 'Yes' : 'No'})
- Actual Verified Inputs: ${formatFieldList(provSummary.actualFields)}
- Confirmed Assumption Inputs: ${formatFieldList(provSummary.assumedFields)}
- Unverified Migrated Inputs (Pending User Review): ${formatFieldList(provSummary.unverifiedFields)}
- Missing / Not Provided Inputs: ${formatFieldList(provSummary.missingFields)}

ACTIVE BUSINESS CONTEXT:
- Business Name: ${sanitizeText(activePlan.name, 120)}
- Industry / Type: ${sanitizeText(activePlan.industry, 80)} (${sanitizeText(activePlan.businessType, 30)})
- Location: ${sanitizeText(activePlan.location, 120)}
- Currency: ${currency}
- Unit Label: ${sanitizeText(activePlan.unitLabel, 40) || 'unit'}
- Hypothetical Demo Mode: ${activePlan.isHypotheticalDemo ? 'Yes (Nova Coffee Lab hypothetical figures — illustrative only)' : 'No (personal business workspace)'}
- Available Starting Capital: ${currency} ${Number(activePlan.availableCapital || 0).toLocaleString('en-US')}
- Active Scenario Mode: ${scenarioLabel}

STARTUP CAPITAL ALLOCATION:
- Equipment: ${currency} ${Number(activePlan.capitalAllocation?.equipment || 0).toLocaleString('en-US')}
- Raw Materials: ${currency} ${Number(activePlan.capitalAllocation?.rawMaterials || 0).toLocaleString('en-US')}
- Setup Costs: ${currency} ${Number(activePlan.capitalAllocation?.setupCosts || 0).toLocaleString('en-US')}
- Operations Buffer: ${currency} ${Number(activePlan.capitalAllocation?.operations || 0).toLocaleString('en-US')}
- Launch Marketing: ${currency} ${Number(activePlan.capitalAllocation?.marketing || 0).toLocaleString('en-US')}
- Emergency Reserve (Retained Cash): ${currency} ${Number(activePlan.capitalAllocation?.emergencyReserve || 0).toLocaleString('en-US')}
- Upfront Capex & Launch Outlays: ${currency} ${Number(calculated.upfrontOutlays || 0).toLocaleString('en-US')}
- Retained Liquid Reserves: ${currency} ${Number(calculated.retainedCashReserves || 0).toLocaleString('en-US')}
- Total Allocated Startup Budget: ${currency} ${Number(calculated.totalStartupCost || 0).toLocaleString('en-US')}
- Remaining Unallocated Capital: ${currency} ${Number(calculated.remainingCapital || 0).toLocaleString('en-US')}

ACTIVE SIMULATION INPUTS:
- Selling Price: ${currency} ${Number(activeVariables.sellingPrice || 0)} (Discount: ${Number(activeVariables.discountPct || 0)}%, Effective Price: ${currency} ${Number(calculated.effectiveSellingPrice || 0).toFixed(2)})
- Unit Raw Material Cost: ${currency} ${Number(activeVariables.unitRawMaterialCost || 0)} (Supplier Change: ${Number(activeVariables.supplierPriceChangePct || 0)}%, Waste: ${Number(activeVariables.productionWastePct || 0)}%, Effective Unit Variable Cost: ${currency} ${Number(calculated.effectiveUnitVariableCost || 0).toFixed(2)})
- Monthly Sales Volume: ${Number(activeVariables.monthlySalesVolume || 0)} units (Effective Volume: ${Number(calculated.effectiveSalesVolume || 0)}, Capacity: ${Number(calculated.effectiveCapacity || 0)})
- Fixed Cost Breakdown: Labor ${currency} ${Number(activeVariables.laborExpenses || 0)}, Rent ${currency} ${Number(activeVariables.rentExpenses || 0)}, Utilities ${currency} ${Number(activeVariables.utilitiesExpenses || 0)}, Transport ${currency} ${Number(activeVariables.transportationExpenses || 0)}, Marketing ${currency} ${Number(activeVariables.monthlyMarketingBudget || 0)}
- Tax Rate: ${Number(activeVariables.taxRatePct || 0)}%

CALCULATED ENGINE OUTPUTS (ACTIVE SIMULATION):
- Monthly Revenue: ${canComputeRev ? `${currency} ${Math.round(Number(calculated.monthlyRevenue || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Monthly Variable Costs (COGS): ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.monthlyVariableCost || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Monthly Fixed Costs (OpEx): ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.monthlyFixedCost || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Operating Costs Excl. Tax: ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.totalMonthlyExpenses || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Gross Profit: ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.grossProfit || 0)).toLocaleString('en-US')} (${Number(calculated.grossMarginPct || 0).toFixed(1)}%)` : 'Incomplete / Not Provided'}
- Operating Profit (EBIT): ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.operatingProfit || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Applicable Taxes: ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.applicableTaxes || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Total Monthly Outflows (Costs + Tax): ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.totalMonthlyOutflows || (Number(calculated.totalMonthlyExpenses || 0) + Number(calculated.applicableTaxes || 0)))).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Net Profit (After Tax): ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.netProfit || 0)).toLocaleString('en-US')} (${Number(calculated.profitMarginPct || 0).toFixed(1)}%)` : 'Incomplete / Not Provided'}
- Contribution Margin / Unit: ${canComputeProfit ? `${currency} ${Number(calculated.contributionMarginPerUnit || 0).toFixed(2)}` : 'Incomplete / Not Provided'}
- Break-Even Units: ${canComputeProfit ? (calculated.breakEvenUnits ?? 'Unviable') : 'Incomplete / Not Provided'}
- Opening Cash Balance: ${currency} ${Math.round(Number(calculated.openingCash || 0)).toLocaleString('en-US')}
- Month-1 Ending Cash: ${canComputeProfit ? `${currency} ${Math.round(Number(calculated.endingMonth1Cash || 0)).toLocaleString('en-US')}` : 'Incomplete / Not Provided'}
- Unified Composite Risk Score: ${canComputeProfit ? `${Number(calculated.overallRiskScore || 0)}/100 (${sanitizeText(calculated.riskLevel, 20)})${isRiskOverridden ? ' [Includes Manual LxI Override]' : ' [Engine-Derived]'}` : 'Incomplete / Paused'}

BASELINE PLAN COMPARISON:
- Baseline Revenue: ${canComputeRev ? `${currency} ${Math.round(Number(baseline.monthlyRevenue || 0)).toLocaleString('en-US')}` : 'Incomplete'}
- Baseline Operating Costs (Excl. Tax): ${canComputeProfit ? `${currency} ${Math.round(Number(baseline.totalMonthlyExpenses || 0)).toLocaleString('en-US')}` : 'Incomplete'}
- Baseline Applicable Taxes: ${canComputeProfit ? `${currency} ${Math.round(Number(baseline.applicableTaxes || 0)).toLocaleString('en-US')}` : 'Incomplete'}
- Baseline Total Outflows (Incl. Tax): ${canComputeProfit ? `${currency} ${Math.round(Number(baseline.totalMonthlyOutflows || (Number(baseline.totalMonthlyExpenses || 0) + Number(baseline.applicableTaxes || 0)))).toLocaleString('en-US')}` : 'Incomplete'}
- Baseline Net Profit: ${canComputeProfit ? `${currency} ${Math.round(Number(baseline.netProfit || 0)).toLocaleString('en-US')} (${Number(baseline.profitMarginPct || 0).toFixed(1)}%)` : 'Incomplete'}
- Baseline Break-Even Units: ${canComputeProfit ? (baseline.breakEvenUnits ?? 'Unviable') : 'Incomplete'}
- Baseline Risk Score: ${canComputeProfit ? `${Number(baseline.overallRiskScore || 0)}/100` : 'Incomplete'}

SAVED SCENARIOS SNAPSHOTS:
${savedScenarios
  .map(
    (s: Record<string, unknown>) =>
      `- ${sanitizeText(s.name, 80)} (${sanitizeText(s.mode, 20)}): Revenue ${currency} ${Math.round(Number((s.financials as Record<string, unknown>)?.monthlyRevenue || 0))}, Outflows ${currency} ${Math.round(Number((s.financials as Record<string, unknown>)?.totalMonthlyOutflows || 0))}, Net Profit ${currency} ${Math.round(Number((s.financials as Record<string, unknown>)?.netProfit || 0))}, Break-Even ${(s.financials as Record<string, unknown>)?.breakEvenUnits ?? 'N/A'}`
  )
  .join('\n')}

TOP RISK CATEGORIES (unified matrix sum/150 = overall score):
${risks
  .map(
    (r: Record<string, unknown>) =>
      `- ${sanitizeText(r.category, 40)} (L${Number(r.likelihood || 0)}xI${Number(r.impact || 0)} = ${Number(r.score || 0)}/25): ${sanitizeText(r.title, 80)}`
  )
  .join('\n')}
`;

      const conversationContext = history
        .map((m: { role: string; content: string }) =>
          `${m.role === 'user' ? 'Entrepreneur' : 'NISTER Advisor'}: ${m.content}`
        )
        .join('\n\n');

      const fullPrompt = conversationContext
        ? `Previous conversation:\n${conversationContext}\n\nLatest question:\n${question}`
        : question;

      backendPrepMs = Number((performance.now() - tReqStart).toFixed(2));

      const exec = await runGeminiWithPolicy({
        clientSignal: clientAbort.signal,
        primaryTimeoutMs: ADVISOR_PRIMARY_TIMEOUT_MS,
        invokeModel: (model, timeoutMs, abortSignal) =>
          ai.models.generateContent({
            model,
            contents: fullPrompt,
            config: {
              systemInstruction,
              maxOutputTokens: 4096,
              abortSignal,
              httpOptions: { timeout: timeoutMs },
            },
          }),
      });

      const response = exec.result;
      modelUsed = exec.modelUsed;
      fallbackUsed = exec.fallbackUsed;
      retryCount = exec.retryCount;
      geminiMs = exec.geminiMs;

      const tNormStart = performance.now();
      const reply = (response.text ?? '').trim();
      normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
      const totalMs = Math.round(performance.now() - tReqStart);

      if (!reply) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/advisor',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed,
          fallbackUsed,
          startedAt,
          backendPrepMs,
          geminiMs,
          normalizationMs,
          totalMs,
          status: 502,
          errorCategory: 'empty_upstream_payload',
          retryCount,
        });
        return res.status(502).json({ error: 'Empty response returned from Gemini API.' });
      }

      logAiTelemetry({
        requestId,
        endpoint: '/api/advisor',
        modelRequested: PRIMARY_GEMINI_MODEL,
        modelUsed,
        fallbackUsed,
        startedAt,
        backendPrepMs,
        geminiMs,
        normalizationMs,
        totalMs,
        status: 200,
        errorCategory: null,
        retryCount,
      });

      return res.json({
        reply,
        timestamp: new Date().toISOString(),
        meta: {
          requestId,
          modelUsed,
          fallbackUsed,
          geminiMs,
          totalMs,
        },
      });
    } catch (err: unknown) {
      if (clientAbort.signal.aborted && res.writableEnded === false) {
        logAiTelemetry({
          requestId,
          endpoint: '/api/advisor',
          modelRequested: PRIMARY_GEMINI_MODEL,
          modelUsed,
          fallbackUsed,
          startedAt,
          backendPrepMs,
          geminiMs,
          normalizationMs,
          totalMs: Math.round(performance.now() - tReqStart),
          status: 499,
          errorCategory: 'client_aborted',
          retryCount,
        });
        return;
      }
      const status = extractUpstreamStatus(err);
      const errorCategory = classifyErrorCategory(err, status);
      const message = sanitizeErrorMessage(err, 'AI Advisor request failed.');
      logAiTelemetry({
        requestId,
        endpoint: '/api/advisor',
        modelRequested: PRIMARY_GEMINI_MODEL,
        modelUsed,
        fallbackUsed,
        startedAt,
        backendPrepMs,
        geminiMs,
        normalizationMs,
        totalMs: Math.round(performance.now() - tReqStart),
        status,
        errorCategory,
        retryCount,
      });
      return res.status(status).json({ error: message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = [
      path.resolve(__dirname, 'dist'),
      path.resolve(__dirname, '..', 'dist'),
    ].find((candidate) => fs.existsSync(path.join(candidate, 'index.html')));

    if (distPath) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      app.get('/', (_req, res) => {
        res.json({ ok: true, service: 'nexora-backend' });
      });
      app.use((_req, res) => {
        res.status(404).json({ error: 'Resource not found.' });
      });
    }
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXORA server running at http://0.0.0.0:${PORT}`);
  });
  // Exceed common load-balancer idle timeouts (Render ~60s) to prevent upstream 502 resets.
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  httpServer.requestTimeout = 90_000;

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; closing NEXORA server...`);
    const forceTimer = setTimeout(() => {
      process.exit(1);
    }, 10_000);
    forceTimer.unref();
    httpServer.close((err) => {
      clearTimeout(forceTimer);
      process.exit(err ? 1 : 0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

