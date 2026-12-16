import { GoogleGenAI, Type } from '@google/genai';

// Injected at build time by vite.config.ts. Only the Android build embeds a value.
declare const __NEXORA_GEMINI_KEY__: string;

const MISSING_KEY_MESSAGE =
  'This build has no Gemini API key, so the AI features are switched off. Add the GEMINI_API_KEY secret to the repository and run the Android build again.';

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizePositiveNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function getClient(): GoogleGenAI | null {
  const apiKey = typeof __NEXORA_GEMINI_KEY__ === 'string' ? __NEXORA_GEMINI_KEY__ : '';
  if (!apiKey || apiKey.trim().length < 10) return null;
  return new GoogleGenAI({ apiKey });
}

/** Same request the Express server handles at POST /api/discover, run on the device. */
export async function requestDiscover(
  input: Record<string, unknown>
): Promise<{ methodologySummary: string; opportunities: Record<string, unknown>[] }> {
  const ai = getClient();
  if (!ai) throw new Error(MISSING_KEY_MESSAGE);

  const body = input ?? {};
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

  if (!skills || !interests) {
    throw new Error('Please provide your skills and business interests.');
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
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a grounded enterprise venture modeling assistant. Return valid JSON strictly matching the schema. All numbers are illustrative planning assumptions, never verified market research.',
      responseMimeType: 'application/json',
      responseSchema:  {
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
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) throw new Error('Empty response returned from Gemini API.');

  const parsed = JSON.parse(rawText);
  const opportunities: Record<string, unknown>[] = Array.isArray(parsed.opportunities)
    ? parsed.opportunities.slice(0, 6).map((opp: Record<string, unknown>, idx: number) => ({
        ...opp,
        id: sanitizeText(opp.id, 64) || `opp-${Date.now()}-${idx}`,
        businessType:
          opp.businessType === 'Online' || opp.businessType === 'Physical' || opp.businessType === 'Hybrid'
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

  return {
    methodologySummary:
      sanitizeText(parsed.methodologySummary, 1000) ||
      'These opportunities combine your entered constraints with illustrative planning assumptions, not verified market research.',
    opportunities,
  };
}

/** Same request the Express server handles at POST /api/advisor, run on the device. */
export async function requestAdvisor(
  input: Record<string, unknown>
): Promise<{ reply: string; timestamp: string }> {
  const ai = getClient();
  if (!ai) throw new Error(MISSING_KEY_MESSAGE);

  const body = input ?? {};
  const question = sanitizeText(body.question, 1500);
  if (!question) throw new Error('Please enter a question for the AI Advisor.');

  const activePlan = (body.activePlan ?? {}) as Record<string, any>;
  const activeVariables = (body.activeVariables ?? {}) as Record<string, any>;
  const calculated = (body.calculatedFinancials ?? {}) as Record<string, any>;
  const baseline = (body.baselineFinancials ?? {}) as Record<string, any>;
  const scenarioLabel = sanitizeText(body.scenarioLabel, 100) || 'Active Scenario';
  const risks = Array.isArray(body.riskItems) ? body.riskItems.slice(0, 6) : [];
  const savedScenarios = Array.isArray(activePlan.savedScenarios) ? activePlan.savedScenarios.slice(0, 5) : [];

  const history = Array.isArray(body.history)
    ? body.history.slice(-8).map((m: Record<string, unknown>) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: sanitizeText(m.content, 1200),
      }))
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
- Equipment: EGP ${Number(activePlan.capitalAllocation?.equipment || 0).toLocaleString('en-US')}
- Raw Materials: EGP ${Number(activePlan.capitalAllocation?.rawMaterials || 0).toLocaleString('en-US')}
- Setup Costs: EGP ${Number(activePlan.capitalAllocation?.setupCosts || 0).toLocaleString('en-US')}
- Operations Buffer: EGP ${Number(activePlan.capitalAllocation?.operations || 0).toLocaleString('en-US')}
- Launch Marketing: EGP ${Number(activePlan.capitalAllocation?.marketing || 0).toLocaleString('en-US')}
- Emergency Reserve: EGP ${Number(activePlan.capitalAllocation?.emergencyReserve || 0).toLocaleString('en-US')}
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
  .map(
    (s: Record<string, unknown>) =>
      `- ${sanitizeText(s.name, 80)} (${sanitizeText(s.mode, 20)}): Revenue EGP ${Math.round(Number((s.financials as Record<string, unknown>)?.monthlyRevenue || 0))}, Net Profit EGP ${Math.round(Number((s.financials as Record<string, unknown>)?.netProfit || 0))}, Break-Even ${(s.financials as Record<string, unknown>)?.breakEvenUnits ?? 'N/A'}`
  )
  .join('\n')}

TOP RISK CATEGORIES:
${risks
  .map(
    (r: Record<string, unknown>) =>
      `- ${sanitizeText(r.category, 40)} (${Number(r.score || 0)}/25): ${sanitizeText(r.title, 80)}`
  )
  .join('\n')}
`;

  const conversationContext = history
    .map((m: { role: string; content: string }) =>
      `${m.role === 'user' ? 'Entrepreneur' : 'NEXORA Advisor'}: ${m.content}`
    )
    .join('\n\n');

  const fullPrompt = conversationContext
    ? `Previous conversation:\n${conversationContext}\n\nLatest question:\n${question}`
    : question;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: fullPrompt,
    config: { systemInstruction },
  });

  const reply = (response.text ?? '').trim();
  if (!reply) throw new Error('Empty response returned from Gemini API.');

  return { reply, timestamp: new Date().toISOString() };
}
