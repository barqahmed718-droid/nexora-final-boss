import { isNative } from './native';
import { requestAdvisor, requestDiscover } from './geminiClient';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || 'Request failed.');
  }
  return data as T;
}

/**
 * AI Advisor. On the web this hits the Express endpoint; inside the Android
 * shell there is no server, so it calls Gemini from the device with the key
 * baked in at build time.
 */
export function postAdvisor(body: unknown): Promise<{ reply: string; timestamp?: string }> {
  if (isNative()) {
    return requestAdvisor(body as Record<string, unknown>);
  }
  return postJson<{ reply: string; timestamp?: string }>('/api/advisor', body);
}

/** Opportunity discovery. Same split as postAdvisor. */
export function postDiscover(
  body: unknown
): Promise<{ methodologySummary?: string; opportunities?: unknown[] }> {
  if (isNative()) {
    return requestDiscover(body as Record<string, unknown>);
  }
  return postJson<{ methodologySummary?: string; opportunities?: unknown[] }>('/api/discover', body);
}
