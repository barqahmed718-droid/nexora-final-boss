import { isNative } from './native';
import { isRecord, normalizeDiscoverResponse } from './discoverNormalizer';
import type {
  BusinessPlan,
  CalculatedFinancials,
  OperatingVariables,
  OpportunityDiscoveryInput,
  OpportunityDiscoveryResponse,
  RiskItem,
  ScenarioMode,
} from '../types/nexora';

export const API_BASE_URL_STORAGE_KEY = 'nexora_api_base_url';

const DISCOVER_TIMEOUT_MS = 68_000;
const ADVISOR_TIMEOUT_MS = 60_000;
const HEALTH_REQUEST_TIMEOUT_MS = 6_000;

export interface AiResponseMeta {
  requestId?: string;
  modelUsed?: string;
  fallbackUsed?: boolean;
  geminiMs?: number;
  totalMs?: number;
}

/** Error thrown when an in-flight AI request is explicitly cancelled by the user or view switch. */
export class AiRequestCancelledError extends Error {
  constructor() {
    super('AI request was cancelled.');
    this.name = 'AiRequestCancelledError';
  }
}

export function isRequestCancelledError(err: unknown): boolean {
  return err instanceof AiRequestCancelledError;
}

/** Normalize a user-provided or env-configured backend URL (no trailing slash). */
export function normalizeApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid server URL. Use a full URL such as http://192.168.1.10:3000 or https://api.example.com.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Server URL must start with http:// or https://.');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

/** Read the runtime backend URL override saved in localStorage, if valid. */
export function getConfiguredApiBaseUrl(): string {
  try {
    const raw = localStorage.getItem(API_BASE_URL_STORAGE_KEY);
    if (!raw) return '';
    return normalizeApiBaseUrl(raw);
  } catch {
    return '';
  }
}

/** Save or clear the runtime backend URL override in localStorage. */
export function setConfiguredApiBaseUrl(rawUrl: string): string {
  const normalized = normalizeApiBaseUrl(rawUrl);
  try {
    if (!normalized) {
      localStorage.removeItem(API_BASE_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(API_BASE_URL_STORAGE_KEY, normalized);
    }
  } catch {
    throw new Error('Could not save server URL to local storage.');
  }
  return normalized;
}

/** Read the built-in backend HTTPS URL embedded at build time via VITE_API_BASE_URL. */
export function getBuiltInApiBaseUrl(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_BASE_URL
      : '';
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    return normalizeApiBaseUrl(raw);
  } catch {
    return '';
  }
}

/** Whether a manual localStorage backend URL override is currently stored. */
export function hasCustomApiBaseUrlOverride(): boolean {
  return Boolean(getConfiguredApiBaseUrl());
}

/** Remove any stored custom backend URL override and fall back to built-in/same-origin. */
export function clearConfiguredApiBaseUrl(): void {
  try {
    localStorage.removeItem(API_BASE_URL_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

/** Resolve the effective backend base URL. Empty string means same-origin on Web. */
export function resolveApiBaseUrl(): string {
  return getConfiguredApiBaseUrl() || getBuiltInApiBaseUrl();
}

function buildApiUrl(path: string): string {
  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl && isNative()) {
    throw new Error(
      'Backend server URL is not configured for Android. Open Settings -> Backend AI Server Connection and set your hosted HTTPS backend URL (or build with VITE_API_BASE_URL).'
    );
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

async function fetchBackendJson(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<unknown> {
  if (externalSignal?.aborted) {
    throw new AiRequestCancelledError();
  }

  const url = buildApiUrl(path);
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: controller.signal });
  } catch (err: unknown) {
    if (externalSignal?.aborted && !timedOut) {
      throw new AiRequestCancelledError();
    }
    if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
      throw new Error('Request timed out while waiting for the NEXORA backend server.');
    }
    const targetLabel = resolveApiBaseUrl() || 'this web origin';
    throw new Error(
      `Could not reach the NEXORA backend server (${targetLabel}). Check your internet connection or try again shortly if the cloud server is waking up.`
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }

  const rawText = await response.text();
  let data: unknown = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText);
    } catch {
      if (response.status >= 502 && response.status <= 504) {
        throw new Error(
          `The NEXORA cloud server is temporarily unavailable or starting up (HTTP ${response.status}). Wait a few seconds and try again.`
        );
      }
      throw new Error(
        `Received an unexpected non-JSON response from the server (HTTP ${response.status}). Check that the backend URL points to the NEXORA Express server.`
      );
    }
  }

  if (!response.ok) {
    const serverError =
      isRecord(data) && typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Backend request failed (HTTP ${response.status}).`;
    throw new Error(serverError);
  }

  return data;
}

function summarizeFinancialsForAdvisor(f: CalculatedFinancials) {
  return {
    totalStartupCost: f.totalStartupCost,
    remainingCapital: f.remainingCapital,
    effectiveSellingPrice: f.effectiveSellingPrice,
    effectiveUnitVariableCost: f.effectiveUnitVariableCost,
    effectiveSalesVolume: f.effectiveSalesVolume,
    effectiveCapacity: f.effectiveCapacity,
    monthlyRevenue: f.monthlyRevenue,
    monthlyVariableCost: f.monthlyVariableCost,
    monthlyFixedCost: f.monthlyFixedCost,
    totalMonthlyExpenses: f.totalMonthlyExpenses,
    grossProfit: f.grossProfit,
    grossMarginPct: f.grossMarginPct,
    operatingProfit: f.operatingProfit,
    applicableTaxes: f.applicableTaxes,
    netProfit: f.netProfit,
    profitMarginPct: f.profitMarginPct,
    contributionMarginPerUnit: f.contributionMarginPerUnit,
    breakEvenUnits: f.breakEvenUnits,
    openingCash: f.openingCash,
    endingMonth1Cash: f.endingMonth1Cash,
    overallRiskScore: f.overallRiskScore,
    riskLevel: f.riskLevel,
  };
}

/** Build a compact Advisor payload that omits unused 12/24-month projection arrays. */
export function buildCompactAdvisorPayload(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  activePlan: BusinessPlan;
  activeVariables: OperatingVariables;
  calculatedFinancials: CalculatedFinancials;
  baselineFinancials: CalculatedFinancials;
  scenarioLabel: ScenarioMode;
  riskItems: RiskItem[];
}) {
  const { activePlan, calculatedFinancials, baselineFinancials, riskItems } = params;
  return {
    question: params.question,
    history: params.history.slice(-8),
    scenarioLabel: params.scenarioLabel,
    activePlan: {
      name: activePlan.name,
      industry: activePlan.industry,
      businessType: activePlan.businessType,
      location: activePlan.location,
      unitLabel: activePlan.unitLabel,
      isHypotheticalDemo: activePlan.isHypotheticalDemo,
      availableCapital: activePlan.availableCapital,
      capitalAllocation: activePlan.capitalAllocation,
      savedScenarios: activePlan.savedScenarios.slice(0, 5).map((s) => ({
        name: s.name,
        mode: s.mode,
        financials: {
          monthlyRevenue: s.financials.monthlyRevenue,
          netProfit: s.financials.netProfit,
          breakEvenUnits: s.financials.breakEvenUnits,
        },
      })),
    },
    activeVariables: params.activeVariables,
    calculatedFinancials: summarizeFinancialsForAdvisor(calculatedFinancials),
    baselineFinancials: {
      monthlyRevenue: baselineFinancials.monthlyRevenue,
      totalMonthlyExpenses: baselineFinancials.totalMonthlyExpenses,
      netProfit: baselineFinancials.netProfit,
      profitMarginPct: baselineFinancials.profitMarginPct,
      breakEvenUnits: baselineFinancials.breakEvenUnits,
    },
    riskItems: riskItems.slice(0, 6).map((r) => ({
      category: r.category,
      score: r.score,
      title: r.title,
    })),
  };
}

/** Verify reachability and whether GEMINI_API_KEY is configured on the backend server. */
export async function checkBackendHealth(): Promise<{
  ok: boolean;
  aiConfigured: boolean;
  target: string;
}> {
  const target = resolveApiBaseUrl() || 'Same-origin (/api)';
  const data = await fetchBackendJson('/api/health', { method: 'GET' }, HEALTH_REQUEST_TIMEOUT_MS);
  if (!isRecord(data) || data.ok !== true) {
    throw new Error('Invalid health check response from NEXORA backend.');
  }
  return {
    ok: true,
    aiConfigured: data.aiConfigured === true,
    target,
  };
}

function extractMeta(data: Record<string, unknown>): AiResponseMeta | undefined {
  if (!isRecord(data.meta)) return undefined;
  return {
    requestId: typeof data.meta.requestId === 'string' ? data.meta.requestId : undefined,
    modelUsed: typeof data.meta.modelUsed === 'string' ? data.meta.modelUsed : undefined,
    fallbackUsed: typeof data.meta.fallbackUsed === 'boolean' ? data.meta.fallbackUsed : undefined,
    geminiMs: typeof data.meta.geminiMs === 'number' ? data.meta.geminiMs : undefined,
    totalMs: typeof data.meta.totalMs === 'number' ? data.meta.totalMs : undefined,
  };
}

/** AI Business Advisor routed through the Express backend on both Web and Android. */
export async function postAdvisor(
  body: unknown,
  options?: { signal?: AbortSignal }
): Promise<{ reply: string; timestamp?: string; meta?: AiResponseMeta }> {
  const data = await fetchBackendJson(
    '/api/advisor',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    ADVISOR_TIMEOUT_MS,
    options?.signal
  );
  if (!isRecord(data) || typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Received an invalid response payload from AI Business Advisor.');
  }
  return {
    reply: data.reply,
    timestamp: typeof data.timestamp === 'string' ? data.timestamp : undefined,
    meta: extractMeta(data),
  };
}

/** Opportunity discovery routed through the Express backend on both Web and Android. */
export async function postDiscover(
  body: OpportunityDiscoveryInput,
  options?: { signal?: AbortSignal }
): Promise<OpportunityDiscoveryResponse & { meta?: AiResponseMeta }> {
  const data = await fetchBackendJson(
    '/api/discover',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    DISCOVER_TIMEOUT_MS,
    options?.signal
  );
  if (!isRecord(data) || !Array.isArray(data.opportunities)) {
    throw new Error('Received an invalid response payload from Opportunity Discovery.');
  }
  return {
    ...normalizeDiscoverResponse(data),
    meta: extractMeta(data),
  };
}
