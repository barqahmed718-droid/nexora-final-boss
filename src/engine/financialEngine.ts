import type {
  BusinessPlan,
  CalculatedFinancials,
  CapitalAllocation,
  FinancialPeriod,
  FounderSettings,
  MarketConditions,
  MonteCarloConfig,
  MonteCarloResult,
  MonthlyProjectionPoint,
  OperatingVariables,
  RiskItem,
  ScenarioMode,
  SensitivityRow,
} from '../types/nexora';

export function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sumCapitalAllocation(allocation: CapitalAllocation): number {
  return (
    clampNonNegative(allocation.equipment) +
    clampNonNegative(allocation.rawMaterials) +
    clampNonNegative(allocation.setupCosts) +
    clampNonNegative(allocation.operations) +
    clampNonNegative(allocation.marketing) +
    clampNonNegative(allocation.emergencyReserve)
  );
}

/**
 * Pure deterministic financial & accounting engine.
 * Single source of truth used by Overview, Capital Planner, Digital Twin,
 * Financial Intelligence, Risk Analysis, Reports, and AI Advisor context.
 */
export function calculateFinancials(
  availableCapital: number,
  capitalAllocation: CapitalAllocation,
  variables: OperatingVariables
): CalculatedFinancials {
  const safeCapital = clampNonNegative(availableCapital);
  const totalStartupCost = sumCapitalAllocation(capitalAllocation);
  const remainingCapital = safeCapital - totalStartupCost;
  const isOverBudget = remainingCapital < 0;
  const capitalUtilizationPct =
    safeCapital > 0 ? Math.min(150, (totalStartupCost / safeCapital) * 100) : 0;

  // Pricing
  const sellingPrice = clampNonNegative(variables.sellingPrice);
  const discountPct = clampRange(variables.discountPct, 0, 90);
  const effectiveSellingPrice = sellingPrice * (1 - discountPct / 100);

  // Unit variable cost (with supplier inflation & production waste)
  const rawMaterialCost = clampNonNegative(variables.unitRawMaterialCost);
  const supplierPriceChangePct = clampRange(variables.supplierPriceChangePct, -80, 300);
  const productionWastePct = clampRange(variables.productionWastePct, 0, 60);
  const effectiveUnitVariableCost =
    rawMaterialCost *
    (1 + supplierPriceChangePct / 100) *
    (1 + productionWastePct / 100);

  // Operations & Capacity
  const productionCapacity = Math.max(1, clampNonNegative(variables.productionCapacity));
  const operationalEfficiencyPct = clampRange(
    variables.operationalEfficiencyPct,
    20,
    130
  );
  const effectiveCapacity = Math.max(
    1,
    Math.round(productionCapacity * (operationalEfficiencyPct / 100))
  );

  // Demand & Volume
  const requestedSalesVolume = clampNonNegative(variables.monthlySalesVolume);
  const effectiveSalesVolume = Math.min(requestedSalesVolume, effectiveCapacity);
  const isCapacityConstrained = requestedSalesVolume > effectiveCapacity;
  const capacityUtilizationPct = Math.min(
    100,
    (effectiveSalesVolume / effectiveCapacity) * 100
  );

  // Costs (avoid double counting: fixed operating costs = labor + rent + utilities + transport + marketing)
  const laborExpenses = clampNonNegative(variables.laborExpenses);
  const rentExpenses = clampNonNegative(variables.rentExpenses);
  const utilitiesExpenses = clampNonNegative(variables.utilitiesExpenses);
  const transportationExpenses = clampNonNegative(variables.transportationExpenses);
  const monthlyMarketingBudget = clampNonNegative(variables.monthlyMarketingBudget);

  const monthlyVariableCost = effectiveSalesVolume * effectiveUnitVariableCost;
  const monthlyFixedCost =
    laborExpenses +
    rentExpenses +
    utilitiesExpenses +
    transportationExpenses +
    monthlyMarketingBudget;
  const totalMonthlyExpenses = monthlyVariableCost + monthlyFixedCost;

  // Revenue & Profit
  const monthlyRevenue = effectiveSellingPrice * effectiveSalesVolume;
  const grossProfit = monthlyRevenue - monthlyVariableCost;
  const operatingProfit = monthlyRevenue - totalMonthlyExpenses;

  const taxRatePct = clampRange(variables.taxRatePct, 0, 60);
  const applicableTaxes =
    operatingProfit > 0 ? operatingProfit * (taxRatePct / 100) : 0;
  const netProfit = operatingProfit - applicableTaxes;

  const grossMarginPct =
    monthlyRevenue > 0 ? (grossProfit / monthlyRevenue) * 100 : 0;
  const operatingMarginPct =
    monthlyRevenue > 0 ? (operatingProfit / monthlyRevenue) * 100 : 0;
  const profitMarginPct =
    monthlyRevenue > 0 ? (netProfit / monthlyRevenue) * 100 : 0;

  const contributionMarginPerUnit =
    effectiveSellingPrice - effectiveUnitVariableCost;

  const breakEvenUnits =
    contributionMarginPerUnit > 0
      ? Math.ceil(monthlyFixedCost / contributionMarginPerUnit)
      : null;

  const breakEvenRevenue =
    breakEvenUnits !== null ? breakEvenUnits * effectiveSellingPrice : null;

  const breakEvenProgressPct =
    breakEvenUnits !== null && breakEvenUnits > 0
      ? Math.min(100, (effectiveSalesVolume / breakEvenUnits) * 100)
      : contributionMarginPerUnit > 0
        ? 100
        : 0;

  const paybackMonths =
    netProfit > 0 && totalStartupCost > 0
      ? totalStartupCost / netProfit
      : netProfit > 0 && totalStartupCost === 0
        ? 0
        : null;

  const roiAnnualPct =
    totalStartupCost > 0 ? ((netProfit * 12) / totalStartupCost) * 100 : 0;

  // Cash flow opening = available capital - initial non-buffer capex/setup, or remaining capital + emergency/ops
  const openingCash = Math.max(
    0,
    remainingCapital +
      clampNonNegative(capitalAllocation.operations) +
      clampNonNegative(capitalAllocation.emergencyReserve)
  );
  const monthlyCashFlow = netProfit;
  const endingMonth1Cash = openingCash + monthlyCashFlow;

  let breakEvenStatus: CalculatedFinancials['breakEvenStatus'];
  if (contributionMarginPerUnit <= 0) {
    breakEvenStatus = 'Unviable Unit Margin';
  } else if (netProfit >= effectiveSellingPrice * 5 && profitMarginPct >= 5) {
    breakEvenStatus = 'Profitable';
  } else if (netProfit >= -monthlyFixedCost * 0.1) {
    breakEvenStatus = 'Near Break-Even';
  } else {
    breakEvenStatus = 'Operating Loss';
  }

  // 24-month time-based projection with compounding demand growth & retention
  const growthRate = clampRange(variables.demandGrowthRatePct, -15, 25) / 100;
  const retentionFactor = clampRange(variables.customerRetentionPct, 20, 100) / 100;
  const effectiveMonthlyGrowth = growthRate * (0.65 + 0.35 * retentionFactor);
  const invDays = clampRange(variables.inventoryBufferDays, 1, 90);
  const baseEmployees = Math.max(1, Math.round(variables.employeeCount));

  const twentyFourMonthProjection: MonthlyProjectionPoint[] = [];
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

  const twelveMonthProjection = twentyFourMonthProjection.slice(0, 12);

  // Overall deterministic risk score (0-100, lower is safer)
  let riskScore = 24;
  if (isOverBudget) riskScore += 22;
  if (contributionMarginPerUnit <= 0) riskScore += 35;
  else if (profitMarginPct < 5) riskScore += 22;
  else if (profitMarginPct < 15) riskScore += 10;

  if (netProfit < 0) riskScore += 18;
  if (isCapacityConstrained) riskScore += 8;
  const reserveRatio =
    safeCapital > 0
      ? clampNonNegative(capitalAllocation.emergencyReserve) / safeCapital
      : 0;
  if (reserveRatio < 0.06) riskScore += 10;
  if (supplierPriceChangePct > 10) riskScore += 8;

  const overallRiskScore = Math.min(98, Math.max(8, Math.round(riskScore)));
  const riskLevel: CalculatedFinancials['riskLevel'] =
    overallRiskScore >= 70
      ? 'High'
      : overallRiskScore >= 48
        ? 'Elevated'
        : overallRiskScore >= 28
          ? 'Moderate'
          : 'Low';

  return {
    totalStartupCost,
    remainingCapital,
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
  unitLabel: string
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

      const lowFin = calculateFinancials(availableCapital, capitalAllocation, lowVars);
      const highFin = calculateFinancials(availableCapital, capitalAllocation, highVars);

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
  config: MonteCarloConfig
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
      unitRawMaterialCost: Math.max(0.5, sampledRawCost),
      sellingPrice: Math.max(1, sampledPrice),
      rentExpenses: variables.rentExpenses * opFactor,
      utilitiesExpenses: variables.utilitiesExpenses * opFactor,
      laborExpenses: variables.laborExpenses * opFactor,
    };

    const fin = calculateFinancials(availableCapital, capitalAllocation, trialVars);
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
  const marginRiskL = financials.profitMarginPct < 5 ? 4 : financials.profitMarginPct < 15 ? 3 : 2;
  const marginRiskI = financials.netProfit < 0 ? 5 : 4;

  const supplyL = variables.supplierPriceChangePct > 10 ? 4 : 3;
  const supplyI =
    financials.monthlyVariableCost > financials.monthlyRevenue * 0.4 ? 4 : 3;

  const capL = financials.capacityUtilizationPct > 90 ? 4 : 2;
  const capI = financials.isCapacityConstrained ? 4 : 3;

  const reserveRatio =
    plan.availableCapital > 0
      ? plan.capitalAllocation.emergencyReserve / plan.availableCapital
      : 0;
  const liqL = financials.isOverBudget || reserveRatio < 0.08 ? 4 : 2;
  const liqI = financials.remainingCapital < 2500 ? 5 : 3;

  const demandL = variables.customerRetentionPct < 55 ? 4 : 3;
  const demandI =
    financials.breakEvenUnits !== null &&
    financials.effectiveSalesVolume < financials.breakEvenUnits * 1.25
      ? 4
      : 3;

  const marketL = variables.discountPct > 5 ? 4 : 3;
  const marketI = 3;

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
    grossProfit: financials.grossProfit * multiplier,
    operatingProfit: financials.operatingProfit * multiplier,
    taxes: financials.applicableTaxes * multiplier,
    netProfit: financials.netProfit * multiplier,
  };
}

export function formatEGP(value: number, showSign = false): string {
  const absFormatted = Math.round(Math.abs(value)).toLocaleString('en-US');
  if (value < 0) return `-EGP ${absFormatted}`;
  if (showSign && value > 0) return `+EGP ${absFormatted}`;
  return `EGP ${absFormatted}`;
}

export function formatEGPDecimal(value: number): string {
  return `EGP ${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(value: number, showSign = false): string {
  const fixed = value.toFixed(1);
  if (showSign && value > 0) return `+${fixed}%`;
  return `${fixed}%`;
}

