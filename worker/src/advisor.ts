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
    const isRiskOverridden = Boolean(body.isRiskOverridden);
    const responseLanguage = body.language === 'ar' ? 'ar' : 'en';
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

    const currency = sanitizeText(activePlan.currency, 8) || 'EGP';
    const provSummary = asRecord(body.dataProvenanceSummary);
    const completenessObj = asRecord(calculated.completeness);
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
- Equipment: ${currency} ${Number(capitalAllocation.equipment || 0).toLocaleString('en-US')}
- Raw Materials: ${currency} ${Number(capitalAllocation.rawMaterials || 0).toLocaleString('en-US')}
- Setup Costs: ${currency} ${Number(capitalAllocation.setupCosts || 0).toLocaleString('en-US')}
- Operations Buffer (Retained Cash): ${currency} ${Number(capitalAllocation.operations || 0).toLocaleString('en-US')}
- Launch Marketing: ${currency} ${Number(capitalAllocation.marketing || 0).toLocaleString('en-US')}
- Emergency Reserve (Retained Cash): ${currency} ${Number(capitalAllocation.emergencyReserve || 0).toLocaleString('en-US')}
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
  .map((rawS: unknown) => {
    const s = asRecord(rawS);
    const fin = asRecord(s.financials);
    return `- ${sanitizeText(s.name, 80)} (${sanitizeText(s.mode, 20)}): Revenue ${currency} ${Math.round(Number(fin.monthlyRevenue || 0))}, Outflows ${currency} ${Math.round(Number(fin.totalMonthlyOutflows || 0))}, Net Profit ${currency} ${Math.round(Number(fin.netProfit || 0))}, Break-Even ${fin.breakEvenUnits ?? 'N/A'}`;
  })
  .join('\n')}

TOP RISK CATEGORIES (unified matrix sum/150 = overall score):
${risks
  .map((rawR: unknown) => {
    const r = asRecord(rawR);
    return `- ${sanitizeText(r.category, 40)} (L${Number(r.likelihood || 0)}xI${Number(r.impact || 0)} = ${Number(r.score || 0)}/25): ${sanitizeText(r.title, 80)}`;
  })
  .join('\n')}
`;

    const conversationContext = history
      .map((m) => `${m.role === 'user' ? 'Entrepreneur' : 'NISTER Advisor'}: ${m.content}`)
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
