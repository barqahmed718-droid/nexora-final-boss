import {
  DISCOVER_PRIMARY_TIMEOUT_MS,
  classifyErrorCategory,
  extractUpstreamStatus,
  getGeminiApiKey,
  getModelConfig,
  logAiTelemetry,
  runGeminiWithPolicy,
  sanitizeErrorMessage,
  sanitizePositiveNumber,
  sanitizeText,
} from './gemini';
import type { Env } from './types';

const DISCOVER_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    methodologySummary: {
      type: 'STRING',
      description:
        'Explains the separation between user-provided constraints and illustrative heuristic assumptions.',
    },
    opportunities: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          sector: { type: 'STRING' },
          businessType: {
            type: 'STRING',
            description: 'Must be Online, Physical, or Hybrid',
          },
          unitLabel: { type: 'STRING' },
          concept: { type: 'STRING' },
          whyItMatches: { type: 'STRING' },
          estimatedStartupCapital: { type: 'NUMBER' },
          estimatedMonthlyOperatingCost: { type: 'NUMBER' },
          potentialProfitRange: { type: 'STRING' },
          modeledMonthlyProfit: { type: 'NUMBER' },
          operationalComplexity: {
            type: 'STRING',
            description: 'Must be Low, Moderate, or High',
          },
          modeledRiskLevel: {
            type: 'STRING',
            description: 'Must be Low, Moderate, or High',
          },
          competitionLevel: {
            type: 'STRING',
            description: 'Must be Low, Moderate, or High',
          },
          costCategories: {
            type: 'OBJECT',
            properties: {
              equipment: { type: 'NUMBER' },
              rawMaterials: { type: 'NUMBER' },
              setupCosts: { type: 'NUMBER' },
              operations: { type: 'NUMBER' },
              marketing: { type: 'NUMBER' },
              emergencyReserve: { type: 'NUMBER' },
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
            type: 'OBJECT',
            properties: {
              sellingPrice: { type: 'NUMBER' },
              unitRawMaterialCost: { type: 'NUMBER' },
              monthlySalesVolume: { type: 'NUMBER' },
              monthlyMarketingBudget: { type: 'NUMBER' },
              laborExpenses: { type: 'NUMBER' },
              rentExpenses: { type: 'NUMBER' },
              utilitiesExpenses: { type: 'NUMBER' },
              transportationExpenses: { type: 'NUMBER' },
              productionCapacity: { type: 'NUMBER' },
              rationale: { type: 'STRING' },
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
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          requiredResources: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          assumptionsDisclaimer: { type: 'STRING' },
          dataSourcesNote: { type: 'STRING' },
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
};

export async function handleDiscover(
  body: Record<string, unknown>,
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  const requestId = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  const tReqStart = performance.now();
  const { primaryModel } = getModelConfig(env);

  let backendPrepMs = 0;
  let geminiMs = 0;
  let normalizationMs = 0;
  let retryCount = 0;
  let modelUsed: string | null = null;
  let fallbackUsed = false;

  const jsonOut = (payload: unknown, status = 200) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });

  try {
    const apiKey = getGeminiApiKey(env);
    if (!apiKey) {
      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: primaryModel,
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
      return jsonOut(
        {
          error:
            'Gemini API key is not configured on the backend server. Set GEMINI_API_KEY in Cloudflare Worker secrets.',
        },
        503
      );
    }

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
        modelRequested: primaryModel,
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
      return jsonOut({ error: 'Please provide your skills and business interests.' }, 400);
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
      env,
      apiKey,
      clientSignal: request.signal,
      primaryTimeoutMs: DISCOVER_PRIMARY_TIMEOUT_MS,
      payload: {
        systemInstruction:
          responseLanguage === 'ar'
            ? 'You are a grounded enterprise venture modeling assistant. Return valid JSON strictly matching the schema. Write all descriptive narrative text in clear Modern Standard Arabic while preserving exact English enum literals ("Online"/"Physical"/"Hybrid" and "Low"/"Moderate"/"High"). All numbers are illustrative planning assumptions, never verified market research.'
            : 'You are a grounded enterprise venture modeling assistant. Return valid JSON strictly matching the schema. All numbers are illustrative planning assumptions, never verified market research.',
        prompt,
        maxOutputTokens: 12288,
        responseMimeType: 'application/json',
        responseSchema: DISCOVER_RESPONSE_SCHEMA,
      },
    });

    modelUsed = exec.modelUsed;
    fallbackUsed = exec.fallbackUsed;
    retryCount = exec.retryCount;
    geminiMs = exec.geminiMs;

    const tNormStart = performance.now();
    const rawText = exec.text.trim();
    if (!rawText) {
      normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: primaryModel,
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
      return jsonOut({ error: 'Empty response returned from Gemini API.' }, 502);
    }

    let parsed: Record<string, unknown>;
    try {
      const candidate: unknown = JSON.parse(rawText);
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
        logAiTelemetry({
          requestId,
          endpoint: '/api/discover',
          modelRequested: primaryModel,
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
        return jsonOut({ error: 'Invalid structured payload returned from Gemini API.' }, 502);
      }
      parsed = candidate as Record<string, unknown>;
    } catch {
      normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: primaryModel,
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
      return jsonOut({ error: 'Invalid JSON returned from Gemini API.' }, 502);
    }

    const opportunities = Array.isArray(parsed.opportunities)
      ? parsed.opportunities.slice(0, 6).map((rawOpp: unknown, idx: number) => {
          const opp =
            rawOpp && typeof rawOpp === 'object' && !Array.isArray(rawOpp)
              ? (rawOpp as Record<string, unknown>)
              : {};
          return {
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
          };
        })
      : [];

    normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
    const totalMs = Math.round(performance.now() - tReqStart);

    logAiTelemetry({
      requestId,
      endpoint: '/api/discover',
      modelRequested: primaryModel,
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

    return jsonOut({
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
    if (request.signal.aborted) {
      logAiTelemetry({
        requestId,
        endpoint: '/api/discover',
        modelRequested: primaryModel,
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
      return new Response(null, { status: 499 });
    }
    const status = extractUpstreamStatus(err);
    const errorCategory = classifyErrorCategory(err, status);
    const message = sanitizeErrorMessage(err, 'Failed to generate opportunities.');
    logAiTelemetry({
      requestId,
      endpoint: '/api/discover',
      modelRequested: primaryModel,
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
    return jsonOut({ error: message }, status);
  }
}
