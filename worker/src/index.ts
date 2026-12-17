import { handleAdvisor } from './advisor';
import { buildCorsHeaders, isAllowedOrigin } from './cors';
import { handleDiscover } from './discover';
import { getGeminiApiKey } from './gemini';
import type { Env } from './types';

const MAX_REQUEST_BYTES = 1_572_864; // 1.5 MiB

function jsonResponse(payload: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

async function readJsonBody(
  request: Request,
  corsHeaders: Record<string, string>
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_REQUEST_BYTES) {
      return {
        ok: false,
        response: jsonResponse(
          { error: 'Request payload exceeds maximum allowed size.' },
          413,
          corsHeaders
        ),
      };
    }
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders),
    };
  }

  const byteSize = new TextEncoder().encode(rawText).byteLength;
  if (byteSize > MAX_REQUEST_BYTES) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Request payload exceeds maximum allowed size.' },
        413,
        corsHeaders
      ),
    };
  }

  if (!rawText.trim()) {
    return { ok: true, data: {} };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonResponse({ error: 'Request body must be a JSON object.' }, 400, corsHeaders),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders),
    };
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api')) {
      if (pathname === '/' && request.method === 'GET') {
        return jsonResponse({ ok: true, service: 'nexora-ai-worker' });
      }
      return jsonResponse({ error: 'Resource not found.' }, 404);
    }

    const origin = request.headers.get('Origin');
    if (origin && !isAllowedOrigin(origin, env, url.origin)) {
      return jsonResponse({ error: 'Origin not allowed by NEXORA API CORS policy.' }, 403);
    }

    const corsHeaders = buildCorsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          aiConfigured: getGeminiApiKey(env) !== null,
        },
        200,
        corsHeaders
      );
    }

    if (pathname === '/api/discover' && request.method === 'POST') {
      const bodyResult = await readJsonBody(request, corsHeaders);
      if (!bodyResult.ok) return bodyResult.response;
      return handleDiscover(bodyResult.data, request, env, corsHeaders);
    }

    if (pathname === '/api/advisor' && request.method === 'POST') {
      const bodyResult = await readJsonBody(request, corsHeaders);
      if (!bodyResult.ok) return bodyResult.response;
      return handleAdvisor(bodyResult.data, request, env, corsHeaders);
    }

    return jsonResponse({ error: 'API endpoint not found.' }, 404, corsHeaders);
  },
} satisfies ExportedHandler<Env>;
