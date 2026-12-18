import type {
  BusinessPlan,
  BusinessProvenanceMap,
  CalculatedFinancials,
  CapitalAllocation,
  DataClassification,
  FinancialCompletenessReport,
  FinancialPeriod,
  FounderSettings,
  MarketConditions,
  MetricOriginCategory,
  MetricTraceRecord,
  MonteCarloConfig,
  MonteCarloResult,
  MonthlyProjectionPoint,
  OperatingVariables,
  RiskItem,
  ScenarioMode,
  SensitivityRow,
  TrackedFinancialFieldKey,
  TrackedMetricKey,
} from '../types/nexora';
import { formatCurrency, formatPercentValue } from '../i18n/format';
import {
  ALL_CORE_COMPLETENESS_KEYS,
  classifyMetricOriginFromInputs,
  getFieldValueFromPlan,
  REQUIRED_CAPITAL_KEYS,
  REQUIRED_PROFITABILITY_KEYS,
  REQUIRED_REVENUE_KEYS,
  REQUIRED_UNIT_ECON_KEYS,
  sanitizeBusinessProvenance,
  summarizeProvenance,
} from '../services/provenance';

export function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sumUpfrontOutlays(allocation: CapitalAllocation): number {
  return (
    clampNonNegative(allocation.equipment) +
    clampNonNegative(allocation.rawMaterials) +
    clampNonNegative(allocation.setupCosts) +
    clampNonNegative(allocation.marketing)
  );
}

export function sumRetainedCashReserves(allocation: CapitalAllocation): number {
  return (
    clampNonNegative(allocation.operations) +
    clampNonNegative(allocation.emergencyReserve)
  );
}

export function sumCapitalAllocation(allocation: CapitalAllocation): number {
  return sumUpfrontOutlays(allocation) + sumRetainedCashReserves(allocation);
}

interface UnifiedRiskDimensions {
  financial: { likelihood: number; impact: number };
  supply: { likelihood: number; impact: number };
  operational: { likelihood: number; impact: number };
  demand: { likelihood: number; impact: number };
  market: { likelihood: number; impact: number };
  liquidity: { likelihood: number; impact: number };
}

function computeUnifiedRiskDimensions(params: {
  availableCapital: number;
  emergencyReserve: number;
  isOverBudget: boolean;
  remainingCapital: number;
  openingCash: number;
  monthlyRevenue: number;
  monthlyVariableCost: number;
  netProfit: number;
  profitMarginPct: number;
  contributionMarginPerUnit: number;
  breakEvenUnits: number | null;
  effectiveSalesVolume: number;
  capacityUtilizationPct: number;
  isCapacityConstrained: boolean;
  supplierPriceChangePct: number;
  customerRetentionPct: number;
  discountPct: number;
}): UnifiedRiskDimensions {
  const safeCapital = clampNonNegative(params.availableCapital);
  const costShare =
    params.monthlyRevenue > 0 ? params.monthlyVariableCost / params.monthlyRevenue : 1;
  const reserveRatio =
    safeCapital > 0 ? clampNonNegative(params.emergencyReserve) / safeCapital : 0;

  const finL =
    params.contributionMarginPerUnit <= 0 || params.netProfit < 0
      ? 5
      : params.profitMarginPct < 5
        ? 4
        : params.profitMarginPct < 15
          ? 3
          : 2;
  const finI =
    params.contributionMarginPerUnit <= 0 || params.netProfit < 0
      ? 5
      : params.profitMarginPct < 12
        ? 4
        : 3;

  const supplyL =
    params.supplierPriceChangePct > 10 || costShare > 0.45
      ? 4
      : params.supplierPriceChangePct > 3
        ? 3
        : 2;
  const supplyI = costShare > 0.5 ? 5 : costShare > 0.36 ? 4 : 3;

  const opL =
    params.capacityUtilizationPct > 90
      ? 4
      : params.capacityUtilizationPct > 80
        ? 3
        : 2;
  const opI = params.isCapacityConstrained ? 4 : 3;

  const demandL =
    params.breakEvenUnits === null || params.effectiveSalesVolume < params.breakEvenUnits
      ? 5
      : params.customerRetentionPct < 55
        ? 4
        : params.effectiveSalesVolume < params.breakEvenUnits * 1.3
          ? 3
          : 2;
  const demandI =
    params.breakEvenUnits === null ||
    params.effectiveSalesVolume < params.breakEvenUnits * 1.25
      ? 4
      : 3;

  const marketL = params.discountPct > 8 ? 4 : params.discountPct > 4 ? 3 : 2;
  const marketI = params.netProfit < 0 ? 4 : 3;

  const liqL = params.isOverBudget
    ? 5
    : reserveRatio < 0.06 || params.netProfit < 0
      ? 3
      : 2;
  const liqI =
    params.openingCash < 3000
      ? 5
      : params.remainingCapital < 2000 || params.netProfit < 0
        ? 4
        : 3;

  return {
    financial: { likelihood: finL, impact: finI },
    supply: { likelihood: supplyL, impact: supplyI },
    operational: { likelihood: opL, impact: opI },
    demand: { likelihood: demandL, impact: demandI },
    market: { likelihood: marketL, impact: marketI },
    liquidity: { likelihood: liqL, impact: liqI },
  };
}

export function computeCompositeRiskScore(scores: ReadonlyArray<number>): number {
  if (scores.length === 0) return 0;
  const total = scores.reduce((sum, s) => sum + s, 0);
  return Math.min(
    100,
    Math.max(4, Math.round((total / (scores.length * 25)) * 100))
  );
}

export function getRiskLevelFromScore(
  score: number
): CalculatedFinancials['riskLevel'] {
  if (score >= 70) return 'High';
  if (score >= 48) return 'Elevated';
  if (score >= 28) return 'Moderate';
  return 'Low';
}

export function applyRiskMatrixToFinancials(
  financials: CalculatedFinancials,
  riskItems: ReadonlyArray<RiskItem>
): CalculatedFinancials {
  if (riskItems.length === 0) return financials;
  const overallRiskScore = computeCompositeRiskScore(
    riskItems.map((r) => r.score)
  );
  return {
    ...financials,
    overallRiskScore,
    riskLevel: getRiskLevelFromScore(overallRiskScore),
  };
}

/**
 * Pure deterministic financial & accounting engine.
 * Single source of truth used by Overview, Capital Planner, Digital Twin,
 * Financial Intelligence, Risk Analysis, Reports, and AI Advisor context.
 *
 * When `provenance` is provided:
 * - Missing inputs are NEVER treated as real zeros.
 * - Missing optional modifiers (discount, waste, supplier drift, efficiency) apply neutral multipliers.
 * - Missing required inputs cleanly gate incomplete domains instead of emitting misleading metrics.
 */
export function calculateFinancials(
  availableCapital: number,
  capitalAllocation: CapitalAllocation,
  variables: OperatingVariables,
  provenance?: BusinessProvenanceMap,
  meta?: { updatedAt?: string; isHypotheticalDemo?: boolean }
): CalculatedFinancials {
  const hasProvMap = Boolean(provenance);
  const isProvided = (key: TrackedFinancialFieldKey): boolean => {
    if (!provenance) return true;
    const cls = provenance[key]?.classification;
    return Boolean(cls && cls !== 'missing');
  };
  const getCls = (key: TrackedFinancialFieldKey): DataClassification => {
    if (!provenance) {
      return 'confirmed_assumption';
    }
    return provenance[key]?.classification ?? 'missing';
  };
  const getUpdated = (keys: ReadonlyArray<TrackedFinancialFieldKey>): string | undefined => {
    if (!provenance) return meta?.updatedAt;
    let latest: string | undefined = meta?.updatedAt;
    for (const k of keys) {
      const ts = provenance[k]?.updatedAt;
      if (ts && (!latest || ts > latest)) {
        latest = ts;
      }
    }
    return latest;
  };

  const canComputeRevenue = REQUIRED_REVENUE_KEYS.every(isProvided);
  const canComputeUnitEconomics = REQUIRED_UNIT_ECON_KEYS.every(isProvided);
  const canComputeCapital = REQUIRED_CAPITAL_KEYS.every(isProvided);
  const canComputeFullProfitability = REQUIRED_PROFITABILITY_KEYS.every(isProvided);
  const canComputeProjections =
    canComputeFullProfitability && canComputeCapital && isProvided('var.demandGrowthRatePct');

  const safeCapital = isProvided('availableCapital') ? clampNonNegative(availableCapital) : 0;
  const effectiveAlloc: CapitalAllocation = {
    equipment: isProvided('cap.equipment') ? clampNonNegative(capitalAllocation.equipment) : 0,
    rawMaterials: isProvided('cap.rawMaterials') ? clampNonNegative(capitalAllocation.rawMaterials) : 0,
    setupCosts: isProvided('cap.setupCosts') ? clampNonNegative(capitalAllocation.setupCosts) : 0,
    operations: isProvided('cap.operations') ? clampNonNegative(capitalAllocation.operations) : 0,
    marketing: isProvided('cap.marketing') ? clampNonNegative(capitalAllocation.marketing) : 0,
    emergencyReserve: isProvided('cap.emergencyReserve')
      ? clampNonNegative(capitalAllocation.emergencyReserve)
      : 0,
  };

  const upfrontOutlays = sumUpfrontOutlays(effectiveAlloc);
  const retainedCashReserves = sumRetainedCashReserves(effectiveAlloc);
  const totalStartupCost = upfrontOutlays + retainedCashReserves;
  const remainingCapital = canComputeCapital ? safeCapital - totalStartupCost : 0;
  const unallocatedCapital = remainingCapital;
  const isOverBudget = canComputeCapital && remainingCapital < 0;
  const capitalUtilizationPct =
    canComputeCapital && safeCapital > 0
      ? Math.min(150, (totalStartupCost / safeCapital) * 100)
      : 0;

  // Pricing
  const sellingPrice = isProvided('var.sellingPrice')
    ? clampNonNegative(variables.sellingPrice)
    : 0;
  const discountPct =
    hasProvMap && !isProvided('var.discountPct')
      ? 0
      : clampRange(variables.discountPct, 0, 90);
  const effectiveSellingPrice = sellingPrice * (1 - discountPct / 100);

  // Unit variable cost (with supplier inflation & production waste; neutral if modifier omitted)
  const rawMaterialCost = isProvided('var.unitRawMaterialCost')
    ? clampNonNegative(variables.unitRawMaterialCost)
    : 0;
  const supplierPriceChangePct =
    hasProvMap && !isProvided('var.supplierPriceChangePct')
      ? 0
      : clampRange(variables.supplierPriceChangePct, -80, 300);
  const productionWastePct =
    hasProvMap && !isProvided('var.productionWastePct')
      ? 0
      : clampRange(variables.productionWastePct, 0, 60);
  const effectiveUnitVariableCost =
    rawMaterialCost *
    (1 + supplierPriceChangePct / 100) *
    (1 + productionWastePct / 100);

  // Operations & Capacity (neutral 100% if efficiency modifier omitted on real models)
  const hasCapacity = isProvided('var.productionCapacity');
  const productionCapacity = hasCapacity
    ? Math.max(1, clampNonNegative(variables.productionCapacity))
    : 0;
  const operationalEfficiencyPct =
    hasProvMap && !isProvided('var.operationalEfficiencyPct')
      ? 100
      : clampRange(variables.operationalEfficiencyPct, 20, 130);
  const effectiveCapacity = hasCapacity
    ? Math.max(1, Math.round(productionCapacity * (operationalEfficiencyPct / 100)))
    : 0;

  // Demand & Volume (never artificially cap revenue by missing capacity)
  const requestedSalesVolume = isProvided('var.monthlySalesVolume')
    ? clampNonNegative(variables.monthlySalesVolume)
    : 0;
  const effectiveSalesVolume = hasCapacity
    ? Math.min(requestedSalesVolume, effectiveCapacity)
    : requestedSalesVolume;
  const isCapacityConstrained = hasCapacity && requestedSalesVolume > effectiveCapacity;
  const capacityUtilizationPct =
    effectiveCapacity > 0
      ? Math.min(100, (effectiveSalesVolume / effectiveCapacity) * 100)
      : 0;

  // Fixed operating costs
  const laborExpenses = isProvided('var.laborExpenses')
    ? clampNonNegative(variables.laborExpenses)
    : 0;
  const rentExpenses = isProvided('var.rentExpenses')
    ? clampNonNegative(variables.rentExpenses)
    : 0;
  const utilitiesExpenses = isProvided('var.utilitiesExpenses')
    ? clampNonNegative(variables.utilitiesExpenses)
    : 0;
  const transportationExpenses = isProvided('var.transportationExpenses')
    ? clampNonNegative(variables.transportationExpenses)
    : 0;
  const monthlyMarketingBudget = isProvided('var.monthlyMarketingBudget')
    ? clampNonNegative(variables.monthlyMarketingBudget)
    : 0;

  const monthlyVariableCost = canComputeUnitEconomics && canComputeRevenue
    ? effectiveSalesVolume * effectiveUnitVariableCost
    : 0;
  const monthlyFixedCost =
    laborExpenses +
    rentExpenses +
    utilitiesExpenses +
    transportationExpenses +
    monthlyMarketingBudget;
  const totalMonthlyExpenses = canComputeFullProfitability
    ? monthlyVariableCost + monthlyFixedCost
    : 0;

  // Revenue & Profit
  const monthlyRevenue = canComputeRevenue
    ? effectiveSellingPrice * effectiveSalesVolume
    : 0;
  const grossProfit = canComputeFullProfitability ? monthlyRevenue - monthlyVariableCost : 0;
  const operatingProfit = canComputeFullProfitability
    ? monthlyRevenue - totalMonthlyExpenses
    : 0;

  const taxRatePct = isProvided('var.taxRatePct')
    ? clampRange(variables.taxRatePct, 0, 60)
    : 0;
  const applicableTaxes =
    canComputeFullProfitability && operatingProfit > 0
      ? operatingProfit * (taxRatePct / 100)
      : 0;
  const totalMonthlyOutflows = canComputeFullProfitability
    ? totalMonthlyExpenses + applicableTaxes
    : 0;
  const netProfit = canComputeFullProfitability ? operatingProfit - applicableTaxes : 0;

  const grossMarginPct =
    canComputeFullProfitability && monthlyRevenue > 0
      ? (grossProfit / monthlyRevenue) * 100
      : 0;
  const operatingMarginPct =
    canComputeFullProfitability && monthlyRevenue > 0
      ? (operatingProfit / monthlyRevenue) * 100
      : 0;
  const profitMarginPct =
    canComputeFullProfitability && monthlyRevenue > 0
      ? (netProfit / monthlyRevenue) * 100
      : 0;

  const contributionMarginPerUnit = canComputeUnitEconomics
    ? effectiveSellingPrice - effectiveUnitVariableCost
    : 0;

  const breakEvenUnits =
    canComputeFullProfitability && contributionMarginPerUnit > 0
      ? Math.ceil(monthlyFixedCost / contributionMarginPerUnit)
      : null;

  const breakEvenRevenue =
    breakEvenUnits !== null ? breakEvenUnits * effectiveSellingPrice : null;

  const breakEvenProgressPct = canComputeFullProfitability
    ? breakEvenUnits !== null && breakEvenUnits > 0
      ? Math.min(100, (effectiveSalesVolume / breakEvenUnits) * 100)
      : contributionMarginPerUnit > 0
        ? 100
        : 0
    : 0;

  const paybackMonths =
    canComputeFullProfitability && canComputeCapital
      ? netProfit > 0 && totalStartupCost > 0
        ? totalStartupCost / netProfit
        : netProfit > 0 && totalStartupCost === 0
          ? 0
          : null
      : null;

  const roiAnnualPct =
    canComputeFullProfitability && canComputeCapital && totalStartupCost > 0
      ? ((netProfit * 12) / totalStartupCost) * 100
      : 0;

  // Cash flow opening = available capital - initial non-buffer capex/setup
  const openingCash = canComputeCapital
    ? Math.max(
        0,
        remainingCapital +
          effectiveAlloc.operations +
          effectiveAlloc.emergencyReserve
      )
    : 0;
  const monthlyCashFlow = netProfit;
  const endingMonth1Cash =
    canComputeCapital && canComputeFullProfitability ? openingCash + monthlyCashFlow : 0;

  let breakEvenStatus: CalculatedFinancials['breakEvenStatus'];
  if (!canComputeFullProfitability || contributionMarginPerUnit <= 0) {
    breakEvenStatus = 'Unviable Unit Margin';
  } else if (netProfit >= effectiveSellingPrice * 5 && profitMarginPct >= 5) {
    breakEvenStatus = 'Profitable';
  } else if (netProfit >= -monthlyFixedCost * 0.1) {
    breakEvenStatus = 'Near Break-Even';
  } else {
    breakEvenStatus = 'Operating Loss';
  }

  // 24-month time-based projection ONLY when profitability, capital & growth rate are all provided
  const twentyFourMonthProjection: MonthlyProjectionPoint[] = [];
  if (canComputeProjections) {
    const growthRate = clampRange(variables.demandGrowthRatePct, -15, 25) / 100;
    const retentionFactor =
      hasProvMap && !isProvided('var.customerRetentionPct')
        ? 1
        : clampRange(variables.customerRetentionPct, 20, 100) / 100;
    const effectiveMonthlyGrowth = growthRate * (0.65 + 0.35 * retentionFactor);
    const invDays =
      hasProvMap && !isProvided('var.inventoryBufferDays')
        ? 14
        : clampRange(variables.inventoryBufferDays, 1, 90);
    const baseEmployees =
      hasProvMap && !isProvided('var.employeeCount')
        ? 1
        : Math.max(1, Math.round(variables.employeeCount));

    let cumulativeCashflow = -totalStartupCost;
    let cashBalance = openingCash;

    for (let m = 1; m <= 24; m++) {
      const scaleFactor = Math.pow(1 + effectiveMonthlyGrowth, m - 1);
      const projectedDemand = Math.round(requestedSalesVolume * scaleFactor);
      const stepEmployees =
        projectedDemand > effectiveCapacity
          ? baseEmployees + Math.ceil((projectedDemand - effectiveCapacity) / 350)
          : baseEmployees;
      const stepCap =
        effectiveCapacity +
        (stepEmployees - baseEmployees) * Math.round(effectiveCapacity * 0.4);
      const unitsSold = Math.min(projectedDemand, stepCap);

      const rev = effectiveSellingPrice * unitsSold;
      const varCost = effectiveUnitVariableCost * unitsSold;
      const extraLabor =
        stepEmployees > baseEmployees
          ? (stepEmployees - baseEmployees) *
            (laborExpenses / Math.max(1, baseEmployees))
          : 0;
      const fixCost = monthlyFixedCost + extraLabor;
      const exp = varCost + fixCost;
      const opProf = rev - exp;
      const tax = opProf > 0 ? opProf * (taxRatePct / 100) : 0;
      const mNet = opProf - tax;

      cumulativeCashflow += mNet;
      cashBalance += mNet;
      const inventoryValue = Math.round((varCost / 30) * invDays);

      twentyFourMonthProjection.push({
        month: m,
        label: `M${m}`,
        unitsSold,
        revenue: Math.round(rev),
        variableCosts: Math.round(varCost),
        fixedCosts: Math.round(fixCost),
        expenses: Math.round(exp),
        operatingProfit: Math.round(opProf),
        taxes: Math.round(tax),
        monthlyNetProfit: Math.round(mNet),
        cumulativeCashflow: Math.round(cumulativeCashflow),
        cashBalance: Math.round(cashBalance),
        inventoryValue,
        recommendedEmployees: stepEmployees,
      });
    }
  }

  const twelveMonthProjection = twentyFourMonthProjection.slice(0, 12);

  // Unified deterministic risk posture (only when profitability baseline is complete)
  let overallRiskScore = 0;
  if (canComputeFullProfitability) {
    const riskDims = computeUnifiedRiskDimensions({
      availableCapital: safeCapital,
      emergencyReserve: effectiveAlloc.emergencyReserve,
      isOverBudget,
      remainingCapital,
      openingCash,
      monthlyRevenue,
      monthlyVariableCost,
      netProfit,
      profitMarginPct,
      contributionMarginPerUnit,
      breakEvenUnits,
      effectiveSalesVolume,
      capacityUtilizationPct,
      isCapacityConstrained,
      supplierPriceChangePct,
      customerRetentionPct:
        hasProvMap && !isProvided('var.customerRetentionPct')
          ? 65
          : clampRange(variables.customerRetentionPct, 0, 100),
      discountPct,
    });
    overallRiskScore = computeCompositeRiskScore(
      Object.values(riskDims).map((d) => d.likelihood * d.impact)
    );
  }
  const riskLevel = getRiskLevelFromScore(overallRiskScore);

  const originLabelFromCategory = (origin: MetricOriginCategory): string => {
    if (meta?.isHypotheticalDemo) return 'demo_sample';
    if (origin === 'actual') return 'user_actual';
    if (origin === 'assumed') return 'confirmed_assumption';
    if (origin === 'mixed') return 'mixed_actual_and_assumed';
    if (origin === 'unverified') return 'unverified_legacy_assumption';
    return 'incomplete_missing_inputs';
  };

  const buildTrace = (
    id: TrackedMetricKey,
    valueWhenReady: number | null,
    isReady: boolean,
    requiredKeys: ReadonlyArray<TrackedFinancialFieldKey>,
    optionalKeys: ReadonlyArray<TrackedFinancialFieldKey>,
    formula: string
  ): MetricTraceRecord => {
    const missingInputs = requiredKeys.filter((k) => !isProvided(k));
    const activeKeys = [
      ...requiredKeys,
      ...optionalKeys.filter((k) => isProvided(k)),
    ];
    const inputs = activeKeys.map((k) => ({
      key: k,
      value: isProvided(k)
        ? getFieldValueFromPlan(availableCapital, capitalAllocation, variables, k)
        : null,
      classification: getCls(k),
    }));
    const ready = isReady && missingInputs.length === 0;
    const origin = ready
      ? classifyMetricOriginFromInputs(inputs.map((i) => i.classification))
      : 'incomplete';
    return {
      id,
      value: ready ? valueWhenReady : null,
      status: ready ? 'ready' : 'incomplete',
      origin,
      formula,
      dataSource: originLabelFromCategory(origin),
      inputs,
      missingInputs,
      lastUpdatedAt: getUpdated(activeKeys),
    };
  };

  const fixedCostKeys: TrackedFinancialFieldKey[] = [
    'var.laborExpenses',
    'var.rentExpenses',
    'var.utilitiesExpenses',
    'var.transportationExpenses',
    'var.monthlyMarketingBudget',
  ];
  const revenueOptKeys: TrackedFinancialFieldKey[] = [
    'var.discountPct',
    'var.productionCapacity',
    'var.operationalEfficiencyPct',
  ];
  const varCostOptKeys: TrackedFinancialFieldKey[] = [
    'var.supplierPriceChangePct',
    'var.productionWastePct',
  ];

  const metricTraces: Record<TrackedMetricKey, MetricTraceRecord> = {
    monthlyRevenue: buildTrace(
      'monthlyRevenue',
      monthlyRevenue,
      canComputeRevenue,
      REQUIRED_REVENUE_KEYS,
      revenueOptKeys,
      'EffectiveSellingPrice × EffectiveSalesVolume'
    ),
    totalMonthlyExpenses: buildTrace(
      'totalMonthlyExpenses',
      totalMonthlyExpenses,
      canComputeFullProfitability,
      [...REQUIRED_REVENUE_KEYS, 'var.unitRawMaterialCost', 'var.productionCapacity', ...fixedCostKeys],
      [...revenueOptKeys, ...varCostOptKeys],
      '(EffectiveSalesVolume × EffectiveUnitVariableCost) + TotalMonthlyFixedCosts'
    ),
    grossProfit: buildTrace(
      'grossProfit',
      grossProfit,
      canComputeFullProfitability,
      [...REQUIRED_REVENUE_KEYS, 'var.unitRawMaterialCost', 'var.productionCapacity'],
      [...revenueOptKeys, ...varCostOptKeys],
      'MonthlyRevenue − MonthlyVariableCost'
    ),
    operatingProfit: buildTrace(
      'operatingProfit',
      operatingProfit,
      canComputeFullProfitability,
      [...REQUIRED_REVENUE_KEYS, 'var.unitRawMaterialCost', 'var.productionCapacity', ...fixedCostKeys],
      [...revenueOptKeys, ...varCostOptKeys],
      'MonthlyRevenue − TotalMonthlyExpenses'
    ),
    applicableTaxes: buildTrace(
      'applicableTaxes',
      applicableTaxes,
      canComputeFullProfitability,
      REQUIRED_PROFITABILITY_KEYS,
      [...revenueOptKeys, ...varCostOptKeys],
      'max(0, OperatingProfit) × (TaxRatePct / 100)'
    ),
    netProfit: buildTrace(
      'netProfit',
      netProfit,
      canComputeFullProfitability,
      REQUIRED_PROFITABILITY_KEYS,
      [...revenueOptKeys, ...varCostOptKeys],
      'OperatingProfit − ApplicableTaxes'
    ),
    breakEvenUnits: buildTrace(
      'breakEvenUnits',
      breakEvenUnits,
      canComputeFullProfitability && breakEvenUnits !== null,
      ['var.sellingPrice', 'var.unitRawMaterialCost', ...fixedCostKeys],
      ['var.discountPct', ...varCostOptKeys],
      'ceil(TotalMonthlyFixedCosts / (EffectiveSellingPrice − EffectiveUnitVariableCost))'
    ),
    totalStartupCost: buildTrace(
      'totalStartupCost',
      totalStartupCost,
      canComputeCapital,
      REQUIRED_CAPITAL_KEYS,
      [],
      'Equipment + RawMaterials + SetupCosts + Operations + Marketing + EmergencyReserve'
    ),
    openingCash: buildTrace(
      'openingCash',
      openingCash,
      canComputeCapital,
      REQUIRED_CAPITAL_KEYS,
      [],
      'max(0, AvailableCapital − UpfrontOutlays)'
    ),
    roiAnnualPct: buildTrace(
      'roiAnnualPct',
      roiAnnualPct,
      canComputeFullProfitability && canComputeCapital,
      [...REQUIRED_PROFITABILITY_KEYS, ...REQUIRED_CAPITAL_KEYS],
      [...revenueOptKeys, ...varCostOptKeys],
      '((NetProfit × 12) / TotalStartupCost) × 100'
    ),
    overallRiskScore: buildTrace(
      'overallRiskScore',
      overallRiskScore,
      canComputeFullProfitability,
      REQUIRED_PROFITABILITY_KEYS,
      ['availableCapital', 'cap.emergencyReserve', 'var.customerRetentionPct', ...revenueOptKeys],
      'CompositeRiskScore(Financial, Supply, Operational, Demand, Market, Liquidity)'
    ),
  };

  const missingFields = ALL_CORE_COMPLETENESS_KEYS.filter((k) => !isProvided(k));
  const totalRequiredCount = ALL_CORE_COMPLETENESS_KEYS.length;
  const providedRequiredCount = totalRequiredCount - missingFields.length;
  const completionPct = Math.round((providedRequiredCount / totalRequiredCount) * 100);
  const overallStatus: FinancialCompletenessReport['overallStatus'] =
    providedRequiredCount === 0
      ? 'empty'
      : missingFields.length > 0
        ? 'partial'
        : 'complete';

  const summary = provenance
    ? summarizeProvenance(provenance)
    : {
        actualCount: 0,
        confirmedAssumptionCount: totalRequiredCount,
        unverifiedCount: 0,
        missingCount: 0,
        overallOrigin: 'assumed' as MetricOriginCategory,
        coreProvidedCount: totalRequiredCount,
        coreTotalCount: totalRequiredCount,
        coreCompletionPct: 100,
      };

  const completeness: FinancialCompletenessReport = {
    overallStatus,
    dataOrigin:
      missingFields.length > 0
        ? 'incomplete'
        : summary.overallOrigin,
    providedRequiredCount,
    totalRequiredCount,
    completionPct,
    actualFieldCount: summary.actualCount,
    confirmedAssumptionCount: summary.confirmedAssumptionCount,
    unverifiedAssumptionCount: summary.unverifiedCount,
    missingFieldCount: missingFields.length,
    missingFields,
    canComputeRevenue,
    canComputeUnitEconomics,
    canComputeCapital,
    canComputeFullProfitability,
    canComputeProjections,
    hasUnverifiedAssumptions: summary.unverifiedCount > 0,
    metricTraces,
  };

  return {
    upfrontOutlays,
    retainedCashReserves,
    totalStartupCost,
    remainingCapital,
    unallocatedCapital,
    isOverBudget,
    capitalUtilizationPct,
    effectiveSellingPrice,
    effectiveUnitVariableCost,
    effectiveCapacity,
    effectiveSalesVolume,
    isCapacityConstrained,
    capacityUtilizationPct,
    monthlyVariableCost,
    monthlyFixedCost,
    totalMonthlyExpenses,
    totalMonthlyOutflows,
    monthlyRevenue,
    grossProfit,
    operatingProfit,
    applicableTaxes,
    netProfit,
    grossMarginPct,
    operatingMarginPct,
    profitMarginPct,
    contributionMarginPerUnit,
    breakEvenUnits,
    breakEvenRevenue,
    breakEvenProgressPct,
    paybackMonths,
    roiAnnualPct,
    openingCash,
    endingMonth1Cash,
    monthlyCashFlow,
    breakEvenStatus,
    twelveMonthProjection,
    twentyFourMonthProjection,
    overallRiskScore,
    riskLevel,
    completeness,
  };
}

export function applyScenarioPreset(
  baseline: OperatingVariables,
  mode: Exclude<ScenarioMode, 'custom'>,
  settings?: FounderSettings
): OperatingVariables {
  if (mode === 'baseline') {
    return { ...baseline };
  }

  if (mode === 'realistic') {
    return {
      ...baseline,
      monthlySalesVolume: Math.round(baseline.monthlySalesVolume * 0.96),
      supplierPriceChangePct: Math.max(baseline.supplierPriceChangePct, 3),
    };
  }

  const optVolBoost = (settings?.optimisticVolumeBoostPct ?? 22) / 100;
  const optCostRelief = (settings?.optimisticCostReliefPct ?? 8) / 100;
  const pessVolDrop = (settings?.pessimisticVolumeDropPct ?? 18) / 100;
  const pessCostSpike = (settings?.pessimisticCostSpikePct ?? 20) / 100;

  if (mode === 'optimistic') {
    return {
      ...baseline,
      sellingPrice: Math.round(baseline.sellingPrice * 1.05 * 100) / 100,
      discountPct: Math.max(0, baseline.discountPct - 1),
      unitRawMaterialCost:
        Math.round(baseline.unitRawMaterialCost * (1 - optCostRelief) * 100) / 100,
      supplierPriceChangePct: 0,
      monthlySalesVolume: Math.min(
        baseline.productionCapacity,
        Math.round(baseline.monthlySalesVolume * (1 + optVolBoost))
      ),
      demandGrowthRatePct: Math.min(15, baseline.demandGrowthRatePct + 2),
      operationalEfficiencyPct: Math.min(115, baseline.operationalEfficiencyPct + 5),
    };
  }

  // Pessimistic
  return {
    ...baseline,
    unitRawMaterialCost:
      Math.round(baseline.unitRawMaterialCost * (1 + pessCostSpike) * 100) / 100,
    monthlySalesVolume: Math.max(
      0,
      Math.round(baseline.monthlySalesVolume * (1 - pessVolDrop))
    ),
    rentExpenses: Math.round(baseline.rentExpenses * 1.08),
    utilitiesExpenses: Math.round(baseline.utilitiesExpenses * 1.12),
    demandGrowthRatePct: Math.max(-5, baseline.demandGrowthRatePct - 3),
  };
}

export function applyMarketConditionsToVariables(
  baseline: OperatingVariables,
  market: MarketConditions
): OperatingVariables {
  const seasonVolumeFactor =
    market.seasonality === 'Peak Season'
      ? 1.2
      : market.seasonality === 'Off-Peak'
        ? 0.82
        : 1.0;

  const econVolumeFactor =
    market.economicPressure === 'Severe'
      ? 0.84
      : market.economicPressure === 'Moderate'
        ? 0.93
        : 1.0;

  const competitorVolumeDrag =
    1 - (market.competitorIntensity / 100) * 0.18 - (market.newCompetitorEntry ? 0.08 : 0);

  const demandMultiplier =
    (1 + market.demandShiftPct / 100) *
    (1 + market.preferenceShiftPct / 100) *
    seasonVolumeFactor *
    econVolumeFactor *
    Math.max(0.5, competitorVolumeDrag);

  const pricePressureDiscount =
    market.competitorIntensity > 60 || market.newCompetitorEntry
      ? Math.min(18, Math.round((market.competitorIntensity - 40) / 8) + (market.newCompetitorEntry ? 3 : 0))
      : baseline.discountPct;

  return {
    ...baseline,
    monthlySalesVolume: Math.max(0, Math.round(baseline.monthlySalesVolume * demandMultiplier)),
    discountPct: Math.max(baseline.discountPct, pricePressureDiscount),
    supplierPriceChangePct: baseline.supplierPriceChangePct + market.supplierInflationPct,
    monthlyMarketingBudget:
      market.newCompetitorEntry || market.competitorIntensity > 65
        ? Math.round(baseline.monthlyMarketingBudget * 1.2)
        : baseline.monthlyMarketingBudget,
  };
}

export function computeSensitivityAnalysis(
  availableCapital: number,
  capitalAllocation: CapitalAllocation,
  variables: OperatingVariables,
  unitLabel: string,
  provenance?: BusinessProvenanceMap
): SensitivityRow[] {
  const drivers: Array<{
    key: keyof OperatingVariables;
    label: string;
    pctDelta: number;
  }> = [
    { key: 'sellingPrice', label: `Selling Price / ${unitLabel}`, pctDelta: 15 },
    { key: 'monthlySalesVolume', label: `Monthly Sales Volume`, pctDelta: 20 },
    { key: 'unitRawMaterialCost', label: `Raw Material Cost / ${unitLabel}`, pctDelta: 20 },
    { key: 'rentExpenses', label: 'Monthly Rent', pctDelta: 20 },
    { key: 'laborExpenses', label: 'Labor Expenses', pctDelta: 20 },
    { key: 'monthlyMarketingBudget', label: 'Marketing Budget', pctDelta: 50 },
  ];

  return drivers
    .map((d) => {
      const baseVal = variables[d.key];
      const lowVars = {
        ...variables,
        [d.key]: Math.max(0, baseVal * (1 - d.pctDelta / 100)),
      };
      const highVars = {
        ...variables,
        [d.key]: Math.max(0, baseVal * (1 + d.pctDelta / 100)),
      };

      const lowFin = calculateFinancials(
        availableCapital,
        capitalAllocation,
        lowVars,
        provenance
      );
      const highFin = calculateFinancials(
        availableCapital,
        capitalAllocation,
        highVars,
        provenance
      );

      return {
        variableKey: d.key,
        label: d.label,
        changeLabel: `±${d.pctDelta}%`,
        lowNetProfit: Math.round(lowFin.netProfit),
        highNetProfit: Math.round(highFin.netProfit),
        lowBreakEven: lowFin.breakEvenUnits,
        highBreakEven: highFin.breakEvenUnits,
        profitSwing: Math.round(Math.abs(highFin.netProfit - lowFin.netProfit)),
      };
    })
    .sort((a, b) => b.profitSwing - a.profitSwing);
}

/**
 * Reproducible seeded PRNG (Mulberry32) for deterministic Monte Carlo simulation trials
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleTriangular(rng: () => number, min: number, mode: number, max: number): number {
  if (max <= min) return mode;
  const u = rng();
  const c = (mode - min) / (max - min);
  if (u < c) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

export function runMonteCarloSimulation(
  availableCapital: number,
  capitalAllocation: CapitalAllocation,
  variables: OperatingVariables,
  config: MonteCarloConfig,
  provenance?: BusinessProvenanceMap
): MonteCarloResult {
  const trials = clampRange(Math.round(config.trials), 50, 2000);
  const rng = createSeededRng(config.seed || 42);

  const profits: number[] = [];
  const cash12Ms: number[] = [];

  const dVar = clampRange(config.demandVariancePct, 1, 70) / 100;
  const rVar = clampRange(config.rawMaterialVariancePct, 1, 70) / 100;
  const pVar = clampRange(config.priceVariancePct, 1, 50) / 100;
  const oVar = clampRange(config.operatingExpenseVariancePct, 1, 60) / 100;

  for (let i = 0; i < trials; i++) {
    const sampledVolume = Math.round(
      sampleTriangular(
        rng,
        variables.monthlySalesVolume * (1 - dVar),
        variables.monthlySalesVolume,
        variables.monthlySalesVolume * (1 + dVar)
      )
    );
    const sampledRawCost = sampleTriangular(
      rng,
      variables.unitRawMaterialCost * (1 - rVar * 0.6),
      variables.unitRawMaterialCost,
      variables.unitRawMaterialCost * (1 + rVar)
    );
    const sampledPrice = sampleTriangular(
      rng,
      variables.sellingPrice * (1 - pVar),
      variables.sellingPrice,
      variables.sellingPrice * (1 + pVar)
    );
    const opFactor = sampleTriangular(rng, 1 - oVar * 0.5, 1, 1 + oVar);

    const trialVars: OperatingVariables = {
      ...variables,
      monthlySalesVolume: Math.max(0, sampledVolume),
      unitRawMaterialCost: Math.max(0, sampledRawCost),
      sellingPrice: Math.max(1, sampledPrice),
      rentExpenses: variables.rentExpenses * opFactor,
      utilitiesExpenses: variables.utilitiesExpenses * opFactor,
      laborExpenses: variables.laborExpenses * opFactor,
    };

    const fin = calculateFinancials(
      availableCapital,
      capitalAllocation,
      trialVars,
      provenance
    );
    profits.push(fin.netProfit);
    const month12 = fin.twelveMonthProjection[11]?.cashBalance ?? fin.endingMonth1Cash;
    cash12Ms.push(month12);
  }

  profits.sort((a, b) => a - b);
  cash12Ms.sort((a, b) => a - b);

  const percentile = (arr: number[], p: number) =>
    arr[Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * p)))];

  const medianProfit = Math.round(percentile(profits, 0.5));
  const p10Profit = Math.round(percentile(profits, 0.1));
  const p90Profit = Math.round(percentile(profits, 0.9));
  const negativeCount = profits.filter((p) => p < 0).length;
  const negativeOutcomeProbabilityPct = Number(
    ((negativeCount / trials) * 100).toFixed(1)
  );

  // Build 10-bucket histogram
  const minP = profits[0] ?? 0;
  const maxP = profits[profits.length - 1] ?? 1000;
  const bucketCount = 10;
  const step = Math.max(100, (maxP - minP) / bucketCount);
  const histogram = Array.from({ length: bucketCount }, (_, idx) => {
    const bMin = minP + idx * step;
    const bMax = idx === bucketCount - 1 ? maxP + 1 : minP + (idx + 1) * step;
    const count = profits.filter((p) => p >= bMin && p < bMax).length;
    return {
      bucketLabel: `${Math.round(bMin / 1000)}k`,
      minVal: Math.round(bMin),
      maxVal: Math.round(bMax),
      count,
      isNegative: (bMin + bMax) / 2 < 0,
    };
  });

  return {
    trials,
    medianProfit,
    p10Profit,
    p90Profit,
    negativeOutcomeProbabilityPct,
    minCashBalance12M: Math.round(cash12Ms[0] ?? 0),
    maxCashBalance12M: Math.round(cash12Ms[cash12Ms.length - 1] ?? 0),
    histogram,
  };
}

export function deriveDynamicRiskMatrix(
  plan: BusinessPlan,
  variables: OperatingVariables,
  financials: CalculatedFinancials
): RiskItem[] {
  if (!financials.completeness.canComputeFullProfitability) {
    return [];
  }
  const prov = plan.dataProvenance;
  const hasProv = Boolean(prov);
  const custRetention =
    hasProv && prov?.['var.customerRetentionPct']?.classification === 'missing'
      ? 65
      : clampRange(variables.customerRetentionPct, 0, 100);
  const discPct =
    hasProv && prov?.['var.discountPct']?.classification === 'missing'
      ? 0
      : clampRange(variables.discountPct, 0, 90);
  const supChangePct =
    hasProv && prov?.['var.supplierPriceChangePct']?.classification === 'missing'
      ? 0
      : variables.supplierPriceChangePct;

  const dims = computeUnifiedRiskDimensions({
    availableCapital: plan.availableCapital,
    emergencyReserve: plan.capitalAllocation.emergencyReserve,
    isOverBudget: financials.isOverBudget,
    remainingCapital: financials.remainingCapital,
    openingCash: financials.openingCash,
    monthlyRevenue: financials.monthlyRevenue,
    monthlyVariableCost: financials.monthlyVariableCost,
    netProfit: financials.netProfit,
    profitMarginPct: financials.profitMarginPct,
    contributionMarginPerUnit: financials.contributionMarginPerUnit,
    breakEvenUnits: financials.breakEvenUnits,
    effectiveSalesVolume: financials.effectiveSalesVolume,
    capacityUtilizationPct: financials.capacityUtilizationPct,
    isCapacityConstrained: financials.isCapacityConstrained,
    supplierPriceChangePct: supChangePct,
    customerRetentionPct: custRetention,
    discountPct: discPct,
  });

  const marginRiskL = dims.financial.likelihood;
  const marginRiskI = dims.financial.impact;
  const supplyL = dims.supply.likelihood;
  const supplyI = dims.supply.impact;
  const capL = dims.operational.likelihood;
  const capI = dims.operational.impact;
  const demandL = dims.demand.likelihood;
  const demandI = dims.demand.impact;
  const marketL = dims.market.likelihood;
  const marketI = dims.market.impact;
  const liqL = dims.liquidity.likelihood;
  const liqI = dims.liquidity.impact;

  return [
    {
      id: 'risk-financial',
      category: 'Financial Risk',
      title: 'Net Margin Compression & Fixed Cost Burden',
      description: `Fixed monthly expenses (${formatEGP(
        financials.monthlyFixedCost
      )}) require at least ${
        financials.breakEvenUnits ?? 'N/A'
      } ${plan.unitLabel}s/mo to break even.`,
      likelihood: marginRiskL,
      impact: marginRiskI,
      score: marginRiskL * marginRiskI,
      affectedVariables: ['Selling Price', 'Rent', 'Labor Expenses'],
      mitigationOptions: [
        'Test a 5–8% price optimization or value bundle in Digital Twin',
        'Convert part of fixed staffing into peak-hour part-time shifts',
      ],
    },
    {
      id: 'risk-supply',
      category: 'Supply Chain Risk',
      title: 'Raw Material & Supplier Cost Volatility',
      description: `Unit variable cost is ${formatEGPDecimal(
        financials.effectiveUnitVariableCost
      )}/${plan.unitLabel}. A 20% supplier spike compresses contribution margin directly.`,
      likelihood: supplyL,
      impact: supplyI,
      score: supplyL * supplyI,
      affectedVariables: ['Unit Raw Material Cost', 'Supplier Price Change %'],
      mitigationOptions: [
        'Lock 60-day wholesale supply agreements for top 2 ingredients',
        'Qualify a secondary local supplier to reduce single-vendor exposure',
      ],
    },
    {
      id: 'risk-operational',
      category: 'Operational Risk',
      title: 'Throughput & Production Capacity Bottleneck',
      description: `Effective capacity is ${financials.effectiveCapacity} ${plan.unitLabel}s/mo (${financials.capacityUtilizationPct.toFixed(
        0
      )}% utilized).`,
      likelihood: capL,
      impact: capI,
      score: capL * capI,
      affectedVariables: ['Production Capacity', 'Operational Efficiency', 'Waste %'],
      mitigationOptions: [
        'Track peak-hour prep bottlenecks and cut waste below 3%',
        'Avoid raising ad spend once utilization exceeds 90%',
      ],
    },
    {
      id: 'risk-demand',
      category: 'Demand Risk',
      title: 'Customer Acquisition & Volume Shortfall',
      description: `Break-even progress is ${financials.breakEvenProgressPct.toFixed(
        0
      )}%. Sustained shortfall below ${
        financials.breakEvenUnits ?? 0
      } units triggers cash burn.`,
      likelihood: demandL,
      impact: demandI,
      score: demandL * demandI,
      affectedVariables: ['Monthly Sales Volume', 'Customer Retention', 'Marketing Budget'],
      mitigationOptions: [
        'Launch recurring weekly pre-order packs or loyalty punch cards',
        'Track CAC vs. 60-day repeat purchase value before scaling paid ads',
      ],
    },
    {
      id: 'risk-market',
      category: 'Market Risk',
      title: 'Local Competition & Discounting Pressure',
      description: `Heavy discounting (${variables.discountPct}%) erodes gross margin faster than volume gains compensate.`,
      likelihood: marketL,
      impact: marketI,
      score: marketL * marketI,
      affectedVariables: ['Selling Price', 'Discount %', 'Marketing Channel Share'],
      mitigationOptions: [
        'Differentiate on signature product quality rather than price cuts',
        'Replace flat discounts with minimum-spend combo offers',
      ],
    },
    {
      id: 'risk-liquidity',
      category: 'Liquidity Risk',
      title: 'Working Capital & Emergency Buffer Runway',
      description: `Opening cash runway is ${formatEGP(
        financials.openingCash
      )} with ${formatEGP(plan.capitalAllocation.emergencyReserve)} emergency reserve.`,
      likelihood: liqL,
      impact: liqI,
      score: liqL * liqI,
      affectedVariables: ['Emergency Reserve', 'Operations Buffer', 'Inventory Days'],
      mitigationOptions: [
        'Keep at least 10% of starting capital in an untouched reserve',
        'Reduce inventory buffer days to free trapped working capital',
      ],
    },
  ];
}

export function scaleFinancialsForPeriod(
  financials: CalculatedFinancials,
  period: FinancialPeriod
): {
  multiplier: number;
  label: string;
  revenue: number;
  variableCost: number;
  fixedCost: number;
  totalExpenses: number;
  totalOutflows: number;
  grossProfit: number;
  operatingProfit: number;
  taxes: number;
  netProfit: number;
} {
  const multiplier = period === 'annual' ? 12 : period === 'quarterly' ? 3 : 1;
  const label =
    period === 'annual' ? 'Annual (12 Months)' : period === 'quarterly' ? 'Quarterly (3 Months)' : 'Monthly';
  return {
    multiplier,
    label,
    revenue: financials.monthlyRevenue * multiplier,
    variableCost: financials.monthlyVariableCost * multiplier,
    fixedCost: financials.monthlyFixedCost * multiplier,
    totalExpenses: financials.totalMonthlyExpenses * multiplier,
    totalOutflows: financials.totalMonthlyOutflows * multiplier,
    grossProfit: financials.grossProfit * multiplier,
    operatingProfit: financials.operatingProfit * multiplier,
    taxes: financials.applicableTaxes * multiplier,
    netProfit: financials.netProfit * multiplier,
  };
}

export function isValidV2Plan(candidate: unknown): candidate is BusinessPlan {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false;
  }
  const p = candidate as Partial<BusinessPlan>;
  const vars = p.baselineVariables;
  const alloc = p.capitalAllocation;
  return (
    typeof p.id === 'string' &&
    p.id.trim().length > 0 &&
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    typeof p.availableCapital === 'number' &&
    Number.isFinite(p.availableCapital) &&
    p.operationsMeta != null &&
    typeof p.operationsMeta === 'object' &&
    alloc != null &&
    typeof alloc === 'object' &&
    typeof alloc.equipment === 'number' &&
    vars != null &&
    typeof vars === 'object' &&
    typeof vars.laborExpenses === 'number' &&
    typeof vars.sellingPrice === 'number' &&
    typeof vars.monthlySalesVolume === 'number' &&
    typeof vars.productionCapacity === 'number'
  );
}

export function sanitizeRestoredPlan(plan: BusinessPlan): BusinessPlan {
  const dataProvenance = sanitizeBusinessProvenance(plan.dataProvenance, plan);
  const hasField = (key: TrackedFinancialFieldKey): boolean =>
    (dataProvenance[key]?.classification ?? 'missing') !== 'missing';

  const availableCapital = hasField('availableCapital')
    ? clampNonNegative(plan.availableCapital)
    : 0;
  const capitalAllocation: CapitalAllocation = {
    equipment: hasField('cap.equipment') ? clampNonNegative(plan.capitalAllocation.equipment) : 0,
    rawMaterials: hasField('cap.rawMaterials') ? clampNonNegative(plan.capitalAllocation.rawMaterials) : 0,
    setupCosts: hasField('cap.setupCosts') ? clampNonNegative(plan.capitalAllocation.setupCosts) : 0,
    operations: hasField('cap.operations') ? clampNonNegative(plan.capitalAllocation.operations) : 0,
    marketing: hasField('cap.marketing') ? clampNonNegative(plan.capitalAllocation.marketing) : 0,
    emergencyReserve: hasField('cap.emergencyReserve')
      ? clampNonNegative(plan.capitalAllocation.emergencyReserve)
      : 0,
  };

  const baselineVariables: OperatingVariables = {
    ...plan.baselineVariables,
    sellingPrice: hasField('var.sellingPrice') ? clampNonNegative(plan.baselineVariables.sellingPrice) : 0,
    discountPct: hasField('var.discountPct') ? clampRange(plan.baselineVariables.discountPct, 0, 90) : 0,
    monthlySalesVolume: hasField('var.monthlySalesVolume')
      ? clampNonNegative(plan.baselineVariables.monthlySalesVolume)
      : 0,
    unitRawMaterialCost: hasField('var.unitRawMaterialCost')
      ? clampNonNegative(plan.baselineVariables.unitRawMaterialCost)
      : 0,
    supplierPriceChangePct: hasField('var.supplierPriceChangePct')
      ? clampRange(plan.baselineVariables.supplierPriceChangePct, -80, 300)
      : 0,
    laborExpenses: hasField('var.laborExpenses') ? clampNonNegative(plan.baselineVariables.laborExpenses) : 0,
    rentExpenses: hasField('var.rentExpenses') ? clampNonNegative(plan.baselineVariables.rentExpenses) : 0,
    utilitiesExpenses: hasField('var.utilitiesExpenses')
      ? clampNonNegative(plan.baselineVariables.utilitiesExpenses)
      : 0,
    transportationExpenses: hasField('var.transportationExpenses')
      ? clampNonNegative(plan.baselineVariables.transportationExpenses)
      : 0,
    monthlyMarketingBudget: hasField('var.monthlyMarketingBudget')
      ? clampNonNegative(plan.baselineVariables.monthlyMarketingBudget)
      : 0,
    taxRatePct: hasField('var.taxRatePct') ? clampRange(plan.baselineVariables.taxRatePct, 0, 60) : 0,
    productionCapacity: hasField('var.productionCapacity')
      ? Math.max(1, clampNonNegative(plan.baselineVariables.productionCapacity))
      : 0,
    operationalEfficiencyPct: hasField('var.operationalEfficiencyPct')
      ? clampRange(plan.baselineVariables.operationalEfficiencyPct, 20, 130)
      : 0,
    employeeCount: hasField('var.employeeCount')
      ? Math.max(1, Math.round(clampNonNegative(plan.baselineVariables.employeeCount)))
      : 0,
    productionWastePct: hasField('var.productionWastePct')
      ? clampRange(plan.baselineVariables.productionWastePct, 0, 60)
      : 0,
  };

  const rawScenarios = Array.isArray(plan.savedScenarios) ? plan.savedScenarios : [];
  const savedScenarios = rawScenarios
    .filter((s) => s && typeof s === 'object' && s.variables != null)
    .map((s) => ({
      ...s,
      financials: calculateFinancials(
        availableCapital,
        capitalAllocation,
        s.variables,
        dataProvenance,
        { updatedAt: s.createdAt || plan.updatedAt, isHypotheticalDemo: plan.isHypotheticalDemo }
      ),
    }));

  const provSummary = summarizeProvenance(dataProvenance);
  if (savedScenarios.length === 0 && provSummary.coreProvidedCount > 0) {
    savedScenarios.push({
      id: `scen-base-${plan.id}`,
      name: `Baseline — ${plan.name}`,
      mode: 'baseline',
      createdAt: plan.createdAt || new Date().toISOString(),
      notes: 'Normalized baseline snapshot.',
      variables: baselineVariables,
      financials: calculateFinancials(
        availableCapital,
        capitalAllocation,
        baselineVariables,
        dataProvenance,
        { updatedAt: plan.updatedAt, isHypotheticalDemo: plan.isHypotheticalDemo }
      ),
    });
  }

  return {
    ...plan,
    availableCapital,
    capitalAllocation,
    baselineVariables,
    savedScenarios,
    dataProvenance,
  };
}

export function formatEGP(value: number, showSign = false): string {
  return formatCurrency(value, { showSign, decimals: 0 });
}

export function formatEGPDecimal(value: number, showSign = false): string {
  return formatCurrency(value, { showSign, decimals: 2 });
}

export function formatPercent(value: number, showSign = false): string {
  return formatPercentValue(value, showSign, 1);
}

