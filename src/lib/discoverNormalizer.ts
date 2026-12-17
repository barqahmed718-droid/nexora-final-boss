import type {
  BusinessType,
  CapitalAllocation,
  OpportunityDiscoveryResponse,
  OpportunitySuggestion,
} from '../types/nexora';

const DEFAULT_METHODOLOGY_SUMMARY =
  'These opportunities combine your entered constraints with illustrative planning assumptions, not verified market research.';

export function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeId(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, 64);
}

function sanitizeSummary(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, 1000);
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function toText(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((item): item is string => typeof item === 'string');
}

function toBusinessType(val: unknown): BusinessType {
  return val === 'Online' || val === 'Physical' || val === 'Hybrid' ? val : 'Hybrid';
}

function toLevel(val: unknown): 'Low' | 'Moderate' | 'High' {
  return val === 'Low' || val === 'Moderate' || val === 'High' ? val : 'Moderate';
}

function normalizeCostCategories(raw: unknown): CapitalAllocation {
  const src = isRecord(raw) ? raw : {};
  return {
    equipment: toFiniteNumber(src.equipment),
    rawMaterials: toFiniteNumber(src.rawMaterials),
    setupCosts: toFiniteNumber(src.setupCosts),
    operations: toFiniteNumber(src.operations),
    marketing: toFiniteNumber(src.marketing),
    emergencyReserve: toFiniteNumber(src.emergencyReserve),
  };
}

function normalizeRevenueAssumptions(
  raw: unknown
): OpportunitySuggestion['revenueAssumptions'] {
  const src = isRecord(raw) ? raw : {};
  return {
    sellingPrice: toFiniteNumber(src.sellingPrice),
    unitRawMaterialCost: toFiniteNumber(src.unitRawMaterialCost),
    monthlySalesVolume: toFiniteNumber(src.monthlySalesVolume),
    monthlyMarketingBudget: toFiniteNumber(src.monthlyMarketingBudget),
    laborExpenses: toFiniteNumber(src.laborExpenses),
    rentExpenses: toFiniteNumber(src.rentExpenses),
    utilitiesExpenses: toFiniteNumber(src.utilitiesExpenses),
    transportationExpenses: toFiniteNumber(src.transportationExpenses),
    productionCapacity: toFiniteNumber(src.productionCapacity),
    rationale: toText(src.rationale),
  };
}

function normalizeOpportunity(raw: unknown, idx: number): OpportunitySuggestion {
  const opp = isRecord(raw) ? raw : {};
  return {
    id: sanitizeId(opp.id) || `opp-${Date.now()}-${idx}`,
    title: toText(opp.title, 'Business Opportunity'),
    sector: toText(opp.sector, 'General'),
    businessType: toBusinessType(opp.businessType),
    unitLabel: toText(opp.unitLabel, 'unit'),
    concept: toText(opp.concept),
    whyItMatches: toText(opp.whyItMatches),
    estimatedStartupCapital: toFiniteNumber(opp.estimatedStartupCapital),
    estimatedMonthlyOperatingCost: toFiniteNumber(opp.estimatedMonthlyOperatingCost),
    potentialProfitRange: toText(opp.potentialProfitRange),
    modeledMonthlyProfit: toFiniteNumber(opp.modeledMonthlyProfit),
    operationalComplexity: toLevel(opp.operationalComplexity),
    modeledRiskLevel: toLevel(opp.modeledRiskLevel),
    competitionLevel: toLevel(opp.competitionLevel),
    costCategories: normalizeCostCategories(opp.costCategories),
    revenueAssumptions: normalizeRevenueAssumptions(opp.revenueAssumptions),
    mainRisks: toStringArray(opp.mainRisks),
    requiredResources: toStringArray(opp.requiredResources),
    assumptionsDisclaimer: toText(opp.assumptionsDisclaimer),
    dataSourcesNote: toText(opp.dataSourcesNote),
  };
}

/** Validate and normalize a raw Opportunity Discovery response payload into typed suggestions. */
export function normalizeDiscoverResponse(raw: unknown): OpportunityDiscoveryResponse {
  const parsed = isRecord(raw) ? raw : {};
  const rawOpportunities = Array.isArray(parsed.opportunities) ? parsed.opportunities : [];
  return {
    methodologySummary:
      sanitizeSummary(parsed.methodologySummary) || DEFAULT_METHODOLOGY_SUMMARY,
    opportunities: rawOpportunities
      .slice(0, 6)
      .map((opp, idx) => normalizeOpportunity(opp, idx)),
  };
}
