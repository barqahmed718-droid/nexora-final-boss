import {
  ADVISOR_PRIMARY_TIMEOUT_MS,
  classifyErrorCategory,
  extractUpstreamStatus,
  getGeminiApiKey,
  getModelConfig,
  logAiTelemetry,
  runGeminiWithPolicy,
  sanitizeErrorMessage,
  sanitizeText,
} from './gemini';
import type { Env } from './types';

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

export async function handleAdvisor(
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
        endpoint: '/api/advisor',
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

    const question = sanitizeText(body.question, 1500);
    if (!question) {
      logAiTelemetry({
        requestId,
        endpoint: '/api/advisor',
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
      return jsonOut({ error: 'Please enter a question for the AI Advisor.' }, 400);
    }

    const activePlan = asRecord(body.activePlan);
    const capitalAllocation = asRecord(activePlan.capitalAllocation);
    const activeVariables = asRecord(body.activeVariables);
    const calculated = asRecord(body.calculatedFinancials);
    const baseline = asRecord(body.baselineFinancials);
    const scenarioLabel = sanitizeText(body.scenarioLabel, 100) || 'Active Scenario';
    const risks = Array.isArray(body.riskItems) ? body.riskItems.slice(0, 6) : [];
    const savedScenarios = Array.isArray(activePlan.savedScenarios)
      ? activePlan.savedScenarios.slice(0, 5)
      : [];

    const history = Array.isArray(body.history)
      ? body.history.slice(-8).map((rawMsg: unknown) => {
          const m = asRecord(rawMsg);
          return {
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: sanitizeText(m.content, 1200),
          };
        })
      : [];

    const systemInstruction = `
You are the NEXORA AI Business Advisor. You interpret the user's Digital Twin financial model, historical scenarios, and risk profile.

STRICT GROUNDING RULES:
1. NEVER invent financial numbers. Rely strictly on the exact calculated engine figures provided below.
2. NEVER claim certainty about future market performance or make decisions on behalf of the user.
3. EVERY response MUST follow this exact 5-part structure with clear headings:
   1. What happened
   2. The numerical evidence
   3. Possible explanations
   4. Potential alternatives
   5. Assumptions and limitations

ACTIVE BUSINESS CONTEXT:
- Business Name: ${sanitizeText(activePlan.name, 120)}
- Industry / Type: ${sanitizeText(activePlan.industry, 80)} (${sanitizeText(activePlan.businessType, 30)})
- Location: ${sanitizeText(activePlan.location, 120)}
- Unit Label: ${sanitizeText(activePlan.unitLabel, 40) || 'unit'}
- Hypothetical Demo Mode: ${activePlan.isHypotheticalDemo ? 'Yes (Nova Coffee Lab hypothetical figures)' : 'No (user model)'}
- Available Starting Capital: EGP ${Number(activePlan.availableCapital || 0).toLocaleString('en-US')}
- Active Scenario Mode: ${scenarioLabel}

STARTUP CAPITAL ALLOCATION:
- Equipment: EGP ${Number(capitalAllocation.equipment || 0).toLocaleString('en-US')}
- Raw Materials: EGP ${Number(capitalAllocation.rawMaterials || 0).toLocaleString('en-US')}
- Setup Costs: EGP ${Number(capitalAllocation.setupCosts || 0).toLocaleString('en-US')}
- Operations Buffer: EGP ${Number(capitalAllocation.operations || 0).toLocaleString('en-US')}
- Launch Marketing: EGP ${Number(capitalAllocation.marketing || 0).toLocaleString('en-US')}
- Emergency Reserve: EGP ${Number(capitalAllocation.emergencyReserve || 0).toLocaleString('en-US')}
- Total Startup Cost: EGP ${Number(calculated.totalStartupCost || 0).toLocaleString('en-US')}
- Remaining Capital: EGP ${Number(calculated.remainingCapital || 0).toLocaleString('en-US')}

ACTIVE SIMULATION INPUTS:
- Selling Price: EGP ${Number(activeVariables.sellingPrice || 0)} (Discount: ${Number(activeVariables.discountPct || 0)}%, Effective Price: EGP ${Number(calculated.effectiveSellingPrice || 0).toFixed(2)})
- Unit Raw Material Cost: EGP ${Number(activeVariables.unitRawMaterialCost || 0)} (Supplier Change: ${Number(activeVariables.supplierPriceChangePct || 0)}%, Waste: ${Number(activeVariables.productionWastePct || 0)}%, Effective Unit Variable Cost: EGP ${Number(calculated.effectiveUnitVariableCost || 0).toFixed(2)})
- Monthly Sales Volume: ${Number(activeVariables.monthlySalesVolume || 0)} units (Effective Volume: ${Number(calculated.effectiveSalesVolume || 0)}, Capacity: ${Number(calculated.effectiveCapacity || 0)})
- Fixed Cost Breakdown: Labor EGP ${Number(activeVariables.laborExpenses || 0)}, Rent EGP ${Number(activeVariables.rentExpenses || 0)}, Utilities EGP ${Number(activeVariables.utilitiesExpenses || 0)}, Transport EGP ${Number(activeVariables.transportationExpenses || 0)}, Marketing EGP ${Number(activeVariables.monthlyMarketingBudget || 0)}
- Tax Rate: ${Number(activeVariables.taxRatePct || 0)}%

CALCULATED ENGINE OUTPUTS (ACTIVE SIMULATION):
- Monthly Revenue: EGP ${Math.round(Number(calculated.monthlyRevenue || 0)).toLocaleString('en-US')}
- Monthly Variable Costs: EGP ${Math.round(Number(calculated.monthlyVariableCost || 0)).toLocaleString('en-US')}
- Monthly Fixed Costs: EGP ${Math.round(Number(calculated.monthlyFixedCost || 0)).toLocaleString('en-US')}
- Total Monthly Costs: EGP ${Math.round(Number(calculated.totalMonthlyExpenses || 0)).toLocaleString('en-US')}
- Gross Profit: EGP ${Math.round(Number(calculated.grossProfit || 0)).toLocaleString('en-US')} (${Number(calculated.grossMarginPct || 0).toFixed(1)}%)
- Operating Profit: EGP ${Math.round(Number(calculated.operatingProfit || 0)).toLocaleString('en-US')}
- Applicable Taxes: EGP ${Math.round(Number(calculated.applicableTaxes || 0)).toLocaleString('en-US')}
- Net Profit: EGP ${Math.round(Number(calculated.netProfit || 0)).toLocaleString('en-US')} (${Number(calculated.profitMarginPct || 0).toFixed(1)}%)
- Contribution Margin / Unit: EGP ${Number(calculated.contributionMarginPerUnit || 0).toFixed(2)}
- Break-Even Units: ${calculated.breakEvenUnits ?? 'Unviable'}
- Opening Cash Balance: EGP ${Math.round(Number(calculated.openingCash || 0)).toLocaleString('en-US')}
- Month-1 Ending Cash: EGP ${Math.round(Number(calculated.endingMonth1Cash || 0)).toLocaleString('en-US')}
- Overall Risk Score: ${Number(calculated.overallRiskScore || 0)}/100 (${sanitizeText(calculated.riskLevel, 20)})

BASELINE PLAN COMPARISON:
- Baseline Revenue: EGP ${Math.round(Number(baseline.monthlyRevenue || 0)).toLocaleString('en-US')}
- Baseline Total Costs: EGP ${Math.round(Number(baseline.totalMonthlyExpenses || 0)).toLocaleString('en-US')}
- Baseline Net Profit: EGP ${Math.round(Number(baseline.netProfit || 0)).toLocaleString('en-US')} (${Number(baseline.profitMarginPct || 0).toFixed(1)}%)
- Baseline Break-Even Units: ${baseline.breakEvenUnits ?? 'Unviable'}

SAVED SCENARIOS SNAPSHOTS:
${savedScenarios
  .map((rawS: unknown) => {
    const s = asRecord(rawS);
    const fin = asRecord(s.financials);
    return `- ${sanitizeText(s.name, 80)} (${sanitizeText(s.mode, 20)}): Revenue EGP ${Math.round(Number(fin.monthlyRevenue || 0))}, Net Profit EGP ${Math.round(Number(fin.netProfit || 0))}, Break-Even ${fin.breakEvenUnits ?? 'N/A'}`;
  })
  .join('\n')}

TOP RISK CATEGORIES:
${risks
  .map((rawR: unknown) => {
    const r = asRecord(rawR);
    return `- ${sanitizeText(r.category, 40)} (${Number(r.score || 0)}/25): ${sanitizeText(r.title, 80)}`;
  })
  .join('\n')}
`;

    const conversationContext = history
      .map((m) => `${m.role === 'user' ? 'Entrepreneur' : 'NEXORA Advisor'}: ${m.content}`)
      .join('\n\n');

    const fullPrompt = conversationContext
      ? `Previous conversation:\n${conversationContext}\n\nLatest question:\n${question}`
      : question;

    backendPrepMs = Number((performance.now() - tReqStart).toFixed(2));

    const exec = await runGeminiWithPolicy({
      env,
      apiKey,
      clientSignal: request.signal,
      primaryTimeoutMs: ADVISOR_PRIMARY_TIMEOUT_MS,
      payload: {
        systemInstruction,
        prompt: fullPrompt,
        maxOutputTokens: 4096,
      },
    });

    modelUsed = exec.modelUsed;
    fallbackUsed = exec.fallbackUsed;
    retryCount = exec.retryCount;
    geminiMs = exec.geminiMs;

    const tNormStart = performance.now();
    const reply = exec.text.trim();
    normalizationMs = Number((performance.now() - tNormStart).toFixed(2));
    const totalMs = Math.round(performance.now() - tReqStart);

    if (!reply) {
      logAiTelemetry({
        requestId,
        endpoint: '/api/advisor',
        modelRequested: primaryModel,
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
      return jsonOut({ error: 'Empty response returned from Gemini API.' }, 502);
    }

    logAiTelemetry({
      requestId,
      endpoint: '/api/advisor',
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
    if (request.signal.aborted) {
      logAiTelemetry({
        requestId,
        endpoint: '/api/advisor',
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
    const message = sanitizeErrorMessage(err, 'AI Advisor request failed.');
    logAiTelemetry({
      requestId,
      endpoint: '/api/advisor',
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
