import i18next from 'i18next';
import type { TFunction } from 'i18next';
import type {
  BusinessPlan,
  CalculatedFinancials,
  MetricOriginCategory,
  OperatingVariables,
  RiskItem,
  ScenarioMode,
} from '../types/nexora';
import { calculateFinancials, deriveDynamicRiskMatrix } from '../engine/financialEngine';
import { saveReportFile } from '../lib/native';
import {
  ensureLanguageBundle,
  formatCurrency,
  formatDateValue,
  formatInteger,
  formatPercentValue,
  getCurrencyCode,
  getCurrentLanguage,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
  initI18n,
  localizeRiskItem,
  translateBusinessType,
  translateRiskLevel,
  translateScenarioMode,
  translateUnitLabel,
  type AppLanguage,
} from '../i18n';

export interface ExportSummaryPayload {
  plan: BusinessPlan;
  baselineFinancials: CalculatedFinancials;
  simulatedVariables?: OperatingVariables;
  simulatedFinancials?: CalculatedFinancials;
  scenarioMode?: ScenarioMode;
  riskItems?: RiskItem[];
  recommendations?: string[];
  lang?: AppLanguage;
}

function makeFileSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'nister-business-plan';
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const safe =
    trimmed.length > 0 && /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvRow(cells: Array<string | number>): string {
  return cells.map(escapeCsvCell).join(',');
}

function triggerFileDownload(blob: Blob, filename: string): void {
  // Works in the browser and inside the Android shell (see src/lib/native.ts).
  void saveReportFile(blob, filename);
}

function makeLangTranslator(lang: AppLanguage): TFunction {
  return i18next.getFixedT(lang);
}

function getOriginLabel(origin: MetricOriginCategory, t: TFunction): string {
  switch (origin) {
    case 'actual':
      return t('common.provenance.originActual');
    case 'assumed':
      return t('common.provenance.originAssumed');
    case 'mixed':
      return t('common.provenance.originMixed');
    case 'unverified':
      return t('common.provenance.originUnverified');
    case 'incomplete':
    default:
      return t('common.provenance.originIncomplete');
  }
}

export function buildFinancialSummaryCSVContent(
  payload: ExportSummaryPayload
): string {
  const { plan, baselineFinancials } = payload;
  const lang = payload.lang ?? getCurrentLanguage();
  const t = makeLangTranslator(lang);
  const currencyCode = getCurrencyCode(plan.currency, lang);

  const simVars = payload.simulatedVariables ?? plan.baselineVariables;
  const simFin =
    payload.simulatedFinancials ??
    calculateFinancials(
      plan.availableCapital,
      plan.capitalAllocation,
      simVars,
      plan.dataProvenance,
      {
        updatedAt: plan.updatedAt,
        isHypotheticalDemo: plan.isHypotheticalDemo,
      }
    );
  const rawRisks =
    payload.riskItems ?? deriveDynamicRiskMatrix(plan, simVars, simFin);
  const risks = rawRisks.map((rk) =>
    localizeRiskItem(rk, plan, simVars, simFin, t)
  );
  const mode = payload.scenarioMode ?? 'baseline';
  const modeLabel = translateScenarioMode(mode, t);
  const meta = getLocalizedPlanMeta(plan, t);
  const unit = meta.unitLabel || translateUnitLabel(plan.unitLabel, t);
  const generatedAt = new Date().toISOString().slice(0, 10);

  const unviableText = t('common.units.unviable');
  const naText = t('common.units.na');
  const incompleteText = t('common.provenance.incompleteShort');
  const comp = simFin.completeness;
  const baseComp = baselineFinancials.completeness;

  const rows: string[] = [];

  rows.push(toCsvRow([t('common.exports.reportHeader')]));
  rows.push(toCsvRow([t('common.exports.generatedOn'), generatedAt]));
  rows.push(toCsvRow([t('common.exports.businessName'), meta.name]));
  rows.push(
    toCsvRow([
      t('common.exports.industryType'),
      `${meta.industry} (${translateBusinessType(plan.businessType, t)})`,
    ])
  );
  rows.push(toCsvRow([t('common.exports.location'), meta.location]));
  rows.push(
    toCsvRow([
      t('common.exports.modelClassification'),
      plan.isHypotheticalDemo
        ? t('common.exports.demoModelClass')
        : t('common.exports.userModelClass'),
    ])
  );
  rows.push(
    toCsvRow([
      t('common.exports.dataOriginLabel'),
      getOriginLabel(comp.dataOrigin, t),
    ])
  );
  if (!comp.canComputeFullProfitability) {
    rows.push(toCsvRow([t('common.exports.dataLimitations'), t('common.exports.incompleteBannerPdf')]));
  }
  rows.push(
    toCsvRow([
      t('common.exports.dataLimitations'),
      t('common.exports.dataLimitationsDetail'),
    ])
  );
  rows.push('');

  // 1. Capital Allocation
  rows.push(
    toCsvRow([
      t('common.exports.sec1CsvTitle'),
      t('common.exports.colAmountEgp', { currency: currencyCode }),
      t('common.exports.colSharePct'),
    ])
  );
  const capEntries: Array<[string, number]> = [
    [t('common.capitalLabels.equipment'), plan.capitalAllocation.equipment],
    [
      t('common.capitalLabels.rawMaterialsInitial'),
      plan.capitalAllocation.rawMaterials,
    ],
    [t('common.capitalLabels.setupCosts'), plan.capitalAllocation.setupCosts],
    [
      t('common.capitalLabels.operationsBuffer'),
      plan.capitalAllocation.operations,
    ],
    [
      t('common.capitalLabels.launchMarketing'),
      plan.capitalAllocation.marketing,
    ],
    [
      t('common.capitalLabels.emergencyReserve'),
      plan.capitalAllocation.emergencyReserve,
    ],
  ];
  for (const [label, amount] of capEntries) {
    const share =
      plan.availableCapital > 0
        ? Number(((amount / plan.availableCapital) * 100).toFixed(1))
        : 0;
    rows.push(toCsvRow([label, amount, share]));
  }
  rows.push(
    toCsvRow([
      t('common.exports.totalStartupCost'),
      baselineFinancials.totalStartupCost,
      '',
    ])
  );
  rows.push(
    toCsvRow([t('common.exports.availableCapital'), plan.availableCapital, ''])
  );
  rows.push(
    toCsvRow([
      t('common.exports.remainingBuffer'),
      baselineFinancials.remainingCapital,
      '',
    ])
  );
  rows.push('');

  // 2. Baseline vs Active Simulation Comparison
  rows.push(
    toCsvRow([
      t('common.exports.sec2CsvTitle'),
      t('common.exports.colBaselinePlan'),
      t('common.exports.colActiveSim', { mode: modeLabel }),
      t('common.exports.colDelta'),
    ])
  );

  const baseVars = plan.baselineVariables;
  const comparisonRows: Array<
    [string, number | string, number | string, number | string]
  > = [
    [
      t('common.exports.rowEffPrice', { unit, currency: currencyCode }),
      Number(baselineFinancials.effectiveSellingPrice.toFixed(2)),
      Number(simFin.effectiveSellingPrice.toFixed(2)),
      Number(
        (
          simFin.effectiveSellingPrice - baselineFinancials.effectiveSellingPrice
        ).toFixed(2)
      ),
    ],
    [
      t('common.exports.rowEffVarCost', { unit, currency: currencyCode }),
      Number(baselineFinancials.effectiveUnitVariableCost.toFixed(2)),
      Number(simFin.effectiveUnitVariableCost.toFixed(2)),
      Number(
        (
          simFin.effectiveUnitVariableCost -
          baselineFinancials.effectiveUnitVariableCost
        ).toFixed(2)
      ),
    ],
    [
      t('common.exports.rowEffVol', { unit }),
      baselineFinancials.effectiveSalesVolume,
      simFin.effectiveSalesVolume,
      simFin.effectiveSalesVolume - baselineFinancials.effectiveSalesVolume,
    ],
    [
      t('common.exports.rowLabor', { currency: currencyCode }),
      baseVars.laborExpenses,
      simVars.laborExpenses,
      simVars.laborExpenses - baseVars.laborExpenses,
    ],
    [
      t('common.exports.rowRent', { currency: currencyCode }),
      baseVars.rentExpenses,
      simVars.rentExpenses,
      simVars.rentExpenses - baseVars.rentExpenses,
    ],
    [
      t('common.exports.rowUtilTrans', { currency: currencyCode }),
      baseVars.utilitiesExpenses + baseVars.transportationExpenses,
      simVars.utilitiesExpenses + simVars.transportationExpenses,
      simVars.utilitiesExpenses +
        simVars.transportationExpenses -
        (baseVars.utilitiesExpenses + baseVars.transportationExpenses),
    ],
    [
      t('common.exports.rowMarketing', { currency: currencyCode }),
      baseVars.monthlyMarketingBudget,
      simVars.monthlyMarketingBudget,
      simVars.monthlyMarketingBudget - baseVars.monthlyMarketingBudget,
    ],
    [
      t('common.exports.rowRevenue', { currency: currencyCode }),
      baseComp.canComputeRevenue ? Math.round(baselineFinancials.monthlyRevenue) : incompleteText,
      comp.canComputeRevenue ? Math.round(simFin.monthlyRevenue) : incompleteText,
      baseComp.canComputeRevenue && comp.canComputeRevenue
        ? Math.round(simFin.monthlyRevenue - baselineFinancials.monthlyRevenue)
        : naText,
    ],
    [
      t('common.exports.rowTotalCosts', { currency: currencyCode }),
      baseComp.canComputeFullProfitability
        ? Math.round(baselineFinancials.totalMonthlyExpenses)
        : incompleteText,
      comp.canComputeFullProfitability
        ? Math.round(simFin.totalMonthlyExpenses)
        : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses)
        : naText,
    ],
    [
      t('common.exports.rowGrossProfit', { currency: currencyCode }),
      baseComp.canComputeFullProfitability ? Math.round(baselineFinancials.grossProfit) : incompleteText,
      comp.canComputeFullProfitability ? Math.round(simFin.grossProfit) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.grossProfit - baselineFinancials.grossProfit)
        : naText,
    ],
    [
      t('common.exports.rowOperatingProfit', { currency: currencyCode }),
      baseComp.canComputeFullProfitability
        ? Math.round(baselineFinancials.operatingProfit)
        : incompleteText,
      comp.canComputeFullProfitability ? Math.round(simFin.operatingProfit) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.operatingProfit - baselineFinancials.operatingProfit)
        : naText,
    ],
    [
      t('common.exports.rowTaxes', { currency: currencyCode }),
      baseComp.canComputeFullProfitability
        ? Math.round(baselineFinancials.applicableTaxes)
        : incompleteText,
      comp.canComputeFullProfitability ? Math.round(simFin.applicableTaxes) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.applicableTaxes - baselineFinancials.applicableTaxes)
        : naText,
    ],
    [
      t('common.exports.rowTotalOutflows', { currency: currencyCode }),
      baseComp.canComputeFullProfitability
        ? Math.round(baselineFinancials.totalMonthlyOutflows)
        : incompleteText,
      comp.canComputeFullProfitability ? Math.round(simFin.totalMonthlyOutflows) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.totalMonthlyOutflows - baselineFinancials.totalMonthlyOutflows)
        : naText,
    ],
    [
      t('common.exports.rowNetProfit', { currency: currencyCode }),
      baseComp.canComputeFullProfitability ? Math.round(baselineFinancials.netProfit) : incompleteText,
      comp.canComputeFullProfitability ? Math.round(simFin.netProfit) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Math.round(simFin.netProfit - baselineFinancials.netProfit)
        : naText,
    ],
    [
      t('common.exports.rowMarginPct'),
      baseComp.canComputeFullProfitability
        ? Number(baselineFinancials.profitMarginPct.toFixed(1))
        : incompleteText,
      comp.canComputeFullProfitability
        ? Number(simFin.profitMarginPct.toFixed(1))
        : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? Number((simFin.profitMarginPct - baselineFinancials.profitMarginPct).toFixed(1))
        : naText,
    ],
    [
      t('common.exports.rowBreakEvenUnits', { unit }),
      !baseComp.canComputeFullProfitability
        ? incompleteText
        : baselineFinancials.breakEvenUnits ?? unviableText,
      !comp.canComputeFullProfitability
        ? incompleteText
        : simFin.breakEvenUnits ?? unviableText,
      baseComp.canComputeFullProfitability &&
      comp.canComputeFullProfitability &&
      baselineFinancials.breakEvenUnits !== null &&
      simFin.breakEvenUnits !== null
        ? simFin.breakEvenUnits - baselineFinancials.breakEvenUnits
        : naText,
    ],
    [
      t('common.exports.rowRiskScore'),
      baseComp.canComputeFullProfitability ? baselineFinancials.overallRiskScore : incompleteText,
      comp.canComputeFullProfitability ? simFin.overallRiskScore : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? simFin.overallRiskScore - baselineFinancials.overallRiskScore
        : naText,
    ],
  ];

  for (const r of comparisonRows) {
    rows.push(toCsvRow(r));
  }
  rows.push('');

  // 3. 12-Month Projection (only when completeness permits projections)
  if (comp.canComputeProjections && simFin.twelveMonthProjection.length > 0) {
    rows.push(
      toCsvRow([
        t('common.exports.sec3CsvTitle'),
        t('common.exports.colUnitsSold'),
        t('common.exports.colRevenueEgp', { currency: currencyCode }),
        t('common.exports.colExpensesEgp', { currency: currencyCode }),
        t('common.exports.colNetProfitEgp', { currency: currencyCode }),
        t('common.exports.colCashBalanceEgp', { currency: currencyCode }),
      ])
    );
    for (const pt of simFin.twelveMonthProjection) {
      rows.push(
        toCsvRow([
          t('common.exports.monthRow', { month: pt.month }),
          pt.unitsSold,
          pt.revenue,
          pt.expenses,
          pt.monthlyNetProfit,
          pt.cashBalance,
        ])
      );
    }
    rows.push('');
  }

  // 4. Risk Matrix
  rows.push(
    toCsvRow([
      t('common.exports.sec4CsvTitle'),
      t('common.exports.colRiskTitle'),
      t('common.exports.colLikelihood'),
      t('common.exports.colImpact'),
      t('common.exports.colScore'),
    ])
  );
  for (const rk of risks) {
    rows.push(
      toCsvRow([rk.category, rk.title, rk.likelihood, rk.impact, rk.score])
    );
  }
  rows.push('');

  // 5. Saved Scenarios
  if (plan.savedScenarios.length > 0) {
    rows.push(
      toCsvRow([
        t('common.exports.sec5CsvTitle'),
        t('common.exports.colMode'),
        t('common.exports.rowRevenue', { currency: currencyCode }),
        t('common.exports.rowTotalCosts', { currency: currencyCode }),
        t('common.exports.rowNetProfit', { currency: currencyCode }),
        t('common.exports.colProfitMargin'),
        t('common.exports.colBreakEven'),
        t('common.exports.colRiskScoreShort'),
        t('common.exports.colNotes'),
      ])
    );
    for (const s of plan.savedScenarios) {
      const sText = getLocalizedScenarioText(s, t);
      rows.push(
        toCsvRow([
          sText.name,
          translateScenarioMode(s.mode, t),
          Math.round(s.financials.monthlyRevenue),
          Math.round(s.financials.totalMonthlyExpenses),
          Math.round(s.financials.netProfit),
          Number(s.financials.profitMarginPct.toFixed(1)),
          s.financials.breakEvenUnits ?? unviableText,
          s.financials.overallRiskScore,
          sText.notes,
        ])
      );
    }
  }

  return '\uFEFF' + rows.join('\r\n');
}

export function exportFinancialSummaryCSV(payload: ExportSummaryPayload): void {
  const csvContent = buildFinancialSummaryCSVContent(payload);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `${makeFileSlug(payload.plan.name)}-nister-report.csv`);
}

interface PdfPreparedData {
  lang: AppLanguage;
  t: TFunction;
  generatedAt: string;
  meta: ReturnType<typeof getLocalizedPlanMeta>;
  unit: string;
  modeLabel: string;
  unviableText: string;
  naText: string;
  kpis: Array<{ label: string; val: string }>;
  capList: Array<{ label: string; amount: string; share: string }>;
  compRows: Array<[string, string, string, string]>;
  risks: RiskItem[];
  savedScenarioRows: Array<[string, string, string, string]>;
  recommendations: string[];
}

function preparePdfData(payload: ExportSummaryPayload, lang: AppLanguage): PdfPreparedData {
  const { plan, baselineFinancials } = payload;
  const t = makeLangTranslator(lang);
  const currencyCode = getCurrencyCode(plan.currency, lang);

  const simVars = payload.simulatedVariables ?? plan.baselineVariables;
  const simFin =
    payload.simulatedFinancials ??
    calculateFinancials(
      plan.availableCapital,
      plan.capitalAllocation,
      simVars,
      plan.dataProvenance,
      {
        updatedAt: plan.updatedAt,
        isHypotheticalDemo: plan.isHypotheticalDemo,
      }
    );
  const rawRisks =
    payload.riskItems ?? deriveDynamicRiskMatrix(plan, simVars, simFin);
  const risks = rawRisks.map((rk) =>
    localizeRiskItem(rk, plan, simVars, simFin, t)
  );
  const mode = payload.scenarioMode ?? 'baseline';
  const modeLabel = translateScenarioMode(mode, t);
  const meta = getLocalizedPlanMeta(plan, t);
  const unit = meta.unitLabel || translateUnitLabel(plan.unitLabel, t);
  const generatedAt = formatDateValue(
    new Date(),
    { year: 'numeric', month: 'short', day: 'numeric' },
    lang
  );
  const unviableText = t('common.units.unviable');
  const naText = t('common.units.na');

  const fmtCurr = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currency: plan.currency, lang });
  const fmtDec = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, decimals: 2, currency: plan.currency, lang });
  const fmtPct = (v: number, showSign = false) =>
    formatPercentValue(v, showSign, 1, lang);

  const incompleteText = t('common.provenance.incompleteShort');
  const comp = simFin.completeness;
  const baseComp = baselineFinancials.completeness;

  const kpis = [
    {
      label: t('common.exports.pdfKpiCapital'),
      val: comp.canComputeCapital ? fmtCurr(plan.availableCapital) : incompleteText,
    },
    {
      label: t('common.exports.pdfKpiStartup'),
      val: comp.canComputeCapital ? fmtCurr(baselineFinancials.totalStartupCost) : incompleteText,
    },
    {
      label: t('common.exports.pdfKpiProfit'),
      val: comp.canComputeFullProfitability ? fmtCurr(simFin.netProfit, true) : incompleteText,
    },
    {
      label: t('common.exports.pdfKpiRisk'),
      val: comp.canComputeFullProfitability
        ? `${formatInteger(simFin.overallRiskScore, lang)}/100 (${translateRiskLevel(simFin.riskLevel, t)})`
        : incompleteText,
    },
  ];

  const capRaw: Array<[string, number]> = [
    [t('common.capitalLabels.equipment'), plan.capitalAllocation.equipment],
    [
      t('common.capitalLabels.rawMaterialsInitial'),
      plan.capitalAllocation.rawMaterials,
    ],
    [t('common.capitalLabels.setupCosts'), plan.capitalAllocation.setupCosts],
    [
      t('common.capitalLabels.operationsBuffer'),
      plan.capitalAllocation.operations,
    ],
    [
      t('common.capitalLabels.launchMarketing'),
      plan.capitalAllocation.marketing,
    ],
    [
      t('common.capitalLabels.emergencyReserve'),
      plan.capitalAllocation.emergencyReserve,
    ],
  ];

  const capList = capRaw.map(([label, val]) => ({
    label,
    amount: fmtCurr(val),
    share:
      plan.availableCapital > 0
        ? fmtPct((val / plan.availableCapital) * 100)
        : fmtPct(0),
  }));

  const compRows: Array<[string, string, string, string]> = [
    [
      t('common.exports.pdfEffPrice', { unit }),
      fmtDec(baselineFinancials.effectiveSellingPrice),
      fmtDec(simFin.effectiveSellingPrice),
      fmtDec(
        simFin.effectiveSellingPrice - baselineFinancials.effectiveSellingPrice,
        true
      ),
    ],
    [
      t('common.exports.pdfEffCost', { unit }),
      fmtDec(baselineFinancials.effectiveUnitVariableCost),
      fmtDec(simFin.effectiveUnitVariableCost),
      fmtDec(
        simFin.effectiveUnitVariableCost -
          baselineFinancials.effectiveUnitVariableCost,
        true
      ),
    ],
    [
      t('common.exports.pdfUnitsSold', { unit }),
      formatInteger(baselineFinancials.effectiveSalesVolume, lang),
      formatInteger(simFin.effectiveSalesVolume, lang),
      formatInteger(
        simFin.effectiveSalesVolume - baselineFinancials.effectiveSalesVolume,
        lang
      ),
    ],
    [
      t('common.exports.pdfMonthlyRev'),
      baseComp.canComputeRevenue ? fmtCurr(baselineFinancials.monthlyRevenue) : incompleteText,
      comp.canComputeRevenue ? fmtCurr(simFin.monthlyRevenue) : incompleteText,
      baseComp.canComputeRevenue && comp.canComputeRevenue
        ? fmtCurr(simFin.monthlyRevenue - baselineFinancials.monthlyRevenue, true)
        : naText,
    ],
    [
      t('common.exports.pdfTotalCosts'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.totalMonthlyExpenses)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.totalMonthlyExpenses) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses, true)
        : naText,
    ],
    [
      t('common.exports.pdfGrossProfit'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.grossProfit)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.grossProfit) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.grossProfit - baselineFinancials.grossProfit, true)
        : naText,
    ],
    [
      t('common.exports.pdfOperatingProfit'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.operatingProfit, true)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.operatingProfit, true) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.operatingProfit - baselineFinancials.operatingProfit, true)
        : naText,
    ],
    [
      t('common.exports.pdfApplicableTaxes'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.applicableTaxes)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.applicableTaxes) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.applicableTaxes - baselineFinancials.applicableTaxes, true)
        : naText,
    ],
    [
      t('common.exports.pdfTotalOutflows'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.totalMonthlyOutflows)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.totalMonthlyOutflows) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.totalMonthlyOutflows - baselineFinancials.totalMonthlyOutflows, true)
        : naText,
    ],
    [
      t('common.exports.pdfNetProfitAfterTax'),
      baseComp.canComputeFullProfitability
        ? fmtCurr(baselineFinancials.netProfit, true)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtCurr(simFin.netProfit, true) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtCurr(simFin.netProfit - baselineFinancials.netProfit, true)
        : naText,
    ],
    [
      t('common.exports.pdfMarginPct'),
      baseComp.canComputeFullProfitability
        ? fmtPct(baselineFinancials.profitMarginPct)
        : incompleteText,
      comp.canComputeFullProfitability ? fmtPct(simFin.profitMarginPct) : incompleteText,
      baseComp.canComputeFullProfitability && comp.canComputeFullProfitability
        ? fmtPct(simFin.profitMarginPct - baselineFinancials.profitMarginPct, true)
        : naText,
    ],
    [
      t('common.exports.pdfBreakEvenRow', { unit }),
      !baseComp.canComputeFullProfitability
        ? incompleteText
        : baselineFinancials.breakEvenUnits !== null
          ? formatInteger(baselineFinancials.breakEvenUnits, lang)
          : unviableText,
      !comp.canComputeFullProfitability
        ? incompleteText
        : simFin.breakEvenUnits !== null
          ? formatInteger(simFin.breakEvenUnits, lang)
          : unviableText,
      baseComp.canComputeFullProfitability &&
      comp.canComputeFullProfitability &&
      baselineFinancials.breakEvenUnits !== null &&
      simFin.breakEvenUnits !== null
        ? formatInteger(
            simFin.breakEvenUnits - baselineFinancials.breakEvenUnits,
            lang
          )
        : naText,
    ],
  ];

  const savedScenarioRows = plan.savedScenarios.slice(0, 8).map((s) => {
    const sText = getLocalizedScenarioText(s, t);
    return [
      sText.name,
      fmtCurr(s.financials.monthlyRevenue),
      fmtCurr(s.financials.netProfit, true),
      s.financials.breakEvenUnits !== null
        ? `${formatInteger(s.financials.breakEvenUnits, lang)} ${unit}`
        : unviableText,
    ] as [string, string, string, string];
  });

  return {
    lang,
    t,
    generatedAt,
    meta,
    unit,
    modeLabel,
    unviableText,
    naText,
    kpis,
    capList,
    compRows,
    risks,
    savedScenarioRows,
    recommendations: payload.recommendations ?? [],
  };
}

/**
 * Renders RTL Arabic A4 pages on HTML5 Canvas using native Chromium/WebView HarfBuzz
 * text shaping (so Arabic ligatures and mixed numbers render crisply with zero extra dependencies).
 */
async function exportArabicCanvasPDF(
  payload: ExportSummaryPayload,
  data: PdfPreparedData
): Promise<void> {
  if (typeof document === 'undefined') {
    throw new Error('Document is required for Arabic PDF export');
  }
  if (document.fonts) {
    await document.fonts.ready;
  }

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageWidthPx = 1240;
  const pageHeightPx = 1754;
  const marginPx = 76;
  const contentWidthPx = pageWidthPx - marginPx * 2;
  const rightX = pageWidthPx - marginPx;
  const leftX = marginPx;
  const footerLineY = pageHeightPx - 92;
  const maxBodyY = footerLineY - 26;

  const fontAr = (weight: 400 | 600 | 700, sizePx: number) =>
    `${weight} ${sizePx}px "IBM Plex Sans Arabic", "DM Sans", sans-serif`;

  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  const startNewPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidthPx;
    canvas.height = pageHeightPx;
    canvas.dir = 'rtl';
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    context.direction = 'rtl';
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, pageWidthPx, pageHeightPx);
    pages.push(canvas);
    ctx = context;
    y = 76;
  };

  const ensureSpace = (neededPx: number) => {
    if (y + neededPx > maxBodyY) {
      startNewPage();
    }
  };

  const wrapRtlText = (text: string, maxWidth: number, font: string): string[] => {
    ctx.font = font;
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
  };

  // Luxury Burgundy Header Banner
  startNewPage();
  ctx.fillStyle = '#1C060F';
  ctx.fillRect(0, 0, pageWidthPx, 206);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FAF6F7';
  ctx.font = fontAr(700, 38);
  ctx.fillText(data.t('common.exports.pdfTitle'), rightX, 74);

  ctx.fillStyle = '#FB719A';
  ctx.font = fontAr(400, 22);
  ctx.fillText(
    `${data.meta.name}  |  ${data.meta.industry} (${translateBusinessType(payload.plan.businessType, data.t)})  |  ${data.meta.location}  |  ${data.generatedAt}`,
    rightX,
    122
  );

  ctx.fillStyle = '#FDE68A';
  ctx.font = fontAr(600, 20);
  const arSimFin = payload.simulatedFinancials;
  ctx.fillText(
    arSimFin && !arSimFin.completeness.canComputeFullProfitability
      ? data.t('common.exports.incompleteBannerPdf')
      : payload.plan.isHypotheticalDemo
        ? data.t('common.exports.pdfDemoBanner')
        : data.t('common.exports.pdfUserBanner'),
    rightX,
    166
  );

  y = 256;

  // 1. Executive Summary
  ctx.textAlign = 'right';
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 28);
  ctx.fillText(data.t('common.exports.pdfSec1'), rightX, y);
  y += 38;

  const summaryFont = fontAr(400, 21);
  const conceptLines = wrapRtlText(data.meta.conceptSummary, contentWidthPx, summaryFont);
  ctx.font = summaryFont;
  ctx.fillStyle = '#334155';
  for (const line of conceptLines) {
    ensureSpace(34);
    ctx.fillText(line, rightX, y);
    y += 31;
  }
  y += 18;

  // KPI Boxes (Right to Left)
  ensureSpace(105);
  const boxGap = 18;
  const boxW = (contentWidthPx - boxGap * 3) / 4;
  data.kpis.forEach((box, idx) => {
    const bx = rightX - (idx + 1) * boxW - idx * boxGap;
    ctx.fillStyle = '#F7F8FC';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, y, boxW, 88, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = fontAr(400, 17);
    ctx.fillText(box.label, bx + boxW - 16, y + 32);

    ctx.fillStyle = '#10152B';
    ctx.font = fontAr(700, 21);
    ctx.fillText(box.val, bx + boxW - 16, y + 66);
  });
  y += 130;

  // 2. Capital Requirements Breakdown
  ensureSpace(260);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 26);
  ctx.fillText(data.t('common.exports.pdfSec2'), rightX, y);
  y += 22;

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(leftX, y, contentWidthPx, 40);
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 19);
  ctx.textAlign = 'right';
  ctx.fillText(data.t('common.exports.pdfColCategory'), rightX - 16, y + 27);
  ctx.textAlign = 'left';
  ctx.fillText(data.t('common.exports.pdfColAllocation'), leftX + 220, y + 27);
  ctx.fillText(data.t('common.exports.pdfColShare'), leftX + 16, y + 27);
  y += 40;

  data.capList.forEach((row, idx) => {
    ensureSpace(36);
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX, y, contentWidthPx, 36);
    }
    ctx.fillStyle = '#334155';
    ctx.font = fontAr(400, 19);
    ctx.textAlign = 'right';
    ctx.fillText(row.label, rightX - 16, y + 24);
    ctx.textAlign = 'left';
    ctx.fillText(row.amount, leftX + 220, y + 24);
    ctx.fillText(row.share, leftX + 16, y + 24);
    y += 36;
  });

  y += 46;
  ensureSpace(400);

  // 3. Scenario Comparison
  ctx.textAlign = 'right';
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 26);
  ctx.fillText(
    data.t('common.exports.pdfSec3', { mode: data.modeLabel }),
    rightX,
    y
  );
  y += 22;

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(leftX, y, contentWidthPx, 40);
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 19);
  ctx.textAlign = 'right';
  ctx.fillText(data.t('common.exports.pdfColMetric'), rightX - 16, y + 27);
  ctx.textAlign = 'left';
  ctx.fillText(data.t('common.exports.pdfColBaseline'), leftX + 430, y + 27);
  ctx.fillText(data.t('common.exports.pdfColSim'), leftX + 220, y + 27);
  ctx.fillText(data.t('common.exports.pdfColDelta'), leftX + 16, y + 27);
  y += 40;

  data.compRows.forEach(([m, b, s, d], idx) => {
    ensureSpace(36);
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX, y, contentWidthPx, 36);
    }
    ctx.fillStyle = '#1E293B';
    ctx.font = fontAr(400, 18);
    ctx.textAlign = 'right';
    ctx.fillText(m, rightX - 16, y + 24);
    ctx.textAlign = 'left';
    ctx.fillText(b, leftX + 430, y + 24);
    ctx.fillText(s, leftX + 220, y + 24);
    ctx.fillText(d, leftX + 16, y + 24);
    y += 36;
  });

  y += 46;
  ensureSpace(260);

  // 4. Risk Matrix Summary
  ctx.textAlign = 'right';
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 26);
  ctx.fillText(data.t('common.exports.pdfSec4'), rightX, y);
  y += 22;

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(leftX, y, contentWidthPx, 40);
  ctx.fillStyle = '#10152B';
  ctx.font = fontAr(700, 19);
  ctx.textAlign = 'right';
  ctx.fillText(data.t('common.exports.pdfColRiskCategory'), rightX - 16, y + 27);
  ctx.fillText(data.t('common.exports.pdfColKeyExposure'), rightX - 310, y + 27);
  ctx.textAlign = 'left';
  ctx.fillText(data.t('common.exports.pdfColRiskScore'), leftX + 16, y + 27);
  y += 40;

  data.risks.forEach((rk, idx) => {
    ensureSpace(36);
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX, y, contentWidthPx, 36);
    }
    ctx.fillStyle = '#1E293B';
    ctx.font = fontAr(400, 18);
    ctx.textAlign = 'right';
    ctx.fillText(rk.category, rightX - 16, y + 24);
    ctx.fillText(rk.title.slice(0, 48), rightX - 310, y + 24);
    ctx.textAlign = 'left';
    ctx.fillText(`${formatInteger(rk.score, 'ar')}/25`, leftX + 16, y + 24);
    y += 36;
  });

  // 5. Saved Scenarios
  if (data.savedScenarioRows.length > 0) {
    y += 46;
    ensureSpace(200);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#10152B';
    ctx.font = fontAr(700, 26);
    ctx.fillText(data.t('common.exports.pdfSec5'), rightX, y);
    y += 22;

    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(leftX, y, contentWidthPx, 40);
    ctx.fillStyle = '#10152B';
    ctx.font = fontAr(700, 19);
    ctx.textAlign = 'right';
    ctx.fillText(data.t('common.exports.pdfColScenario'), rightX - 16, y + 27);
    ctx.textAlign = 'left';
    ctx.fillText(data.t('common.exports.pdfColRevenue'), leftX + 430, y + 27);
    ctx.fillText(data.t('common.exports.pdfColNetProfit'), leftX + 220, y + 27);
    ctx.fillText(data.t('common.exports.pdfColBreakEven'), leftX + 16, y + 27);
    y += 40;

    data.savedScenarioRows.forEach(([name, rev, net, be], idx) => {
      ensureSpace(36);
      if (idx % 2 === 1) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(leftX, y, contentWidthPx, 36);
      }
      ctx.fillStyle = '#1E293B';
      ctx.font = fontAr(400, 18);
      ctx.textAlign = 'right';
      ctx.fillText(name.slice(0, 38), rightX - 16, y + 24);
      ctx.textAlign = 'left';
      ctx.fillText(rev, leftX + 430, y + 24);
      ctx.fillText(net, leftX + 220, y + 24);
      ctx.fillText(be, leftX + 16, y + 24);
      y += 36;
    });
  }

  // 6. Optional recommendations
  if (data.recommendations.length > 0) {
    y += 46;
    ensureSpace(120);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#10152B';
    ctx.font = fontAr(700, 26);
    ctx.fillText(data.t('common.exports.pdfSec6Recommendations'), rightX, y);
    y += 34;

    const recFont = fontAr(400, 19);
    for (const rec of data.recommendations) {
      const lines = wrapRtlText(`• ${rec}`, contentWidthPx - 16, recFont);
      ctx.font = recFont;
      ctx.fillStyle = '#334155';
      for (const line of lines) {
        ensureSpace(32);
        ctx.fillText(line, rightX - 8, y);
        y += 30;
      }
      y += 6;
    }
  }

  // Stamp page footers and add pages to jsPDF
  const totalPages = pages.length;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const footerText = data.t('common.exports.pdfFooterDisclaimer');

  pages.forEach((canvas, index) => {
    const context = canvas.getContext('2d');
    if (context) {
      context.strokeStyle = '#E2E8F0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(leftX, footerLineY);
      context.lineTo(rightX, footerLineY);
      context.stroke();

      context.fillStyle = '#64748B';
      context.font = fontAr(400, 16);
      context.textAlign = 'right';
      context.fillText(footerText, rightX, footerLineY + 32);

      context.textAlign = 'left';
      context.fillText(
        data.t('common.exports.pdfPageOf', {
          page: index + 1,
          total: totalPages,
        }),
        leftX,
        footerLineY + 32
      );
    }

    if (index > 0) {
      doc.addPage();
    }
    doc.addImage(
      canvas.toDataURL('image/jpeg', 0.88),
      'JPEG',
      0,
      0,
      pageW,
      pageH
    );
  });

  await saveReportFile(
    doc.output('blob'),
    `${makeFileSlug(payload.plan.name)}-nister-report.pdf`
  );
}

export async function exportFinancialSummaryPDF(
  payload: ExportSummaryPayload
): Promise<void> {
  const lang = payload.lang ?? getCurrentLanguage();
  await initI18n();
  await ensureLanguageBundle(lang);

  const data = preparePdfData(payload, lang);

  if (lang === 'ar') {
    await exportArabicCanvasPDF(payload, data);
    return;
  }

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 274) {
      doc.addPage();
      y = 18;
    }
  };

  // Luxury Burgundy Header
  doc.setFillColor(28, 6, 15);
  doc.rect(0, 0, pageW, 35, 'F');
  doc.setTextColor(250, 246, 247);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(data.t('common.exports.pdfTitle'), margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(251, 113, 154);
  doc.text(
    `${data.meta.name}  |  ${data.meta.industry} (${translateBusinessType(payload.plan.businessType, data.t)})  |  ${data.meta.location}  |  ${data.generatedAt}`,
    margin,
    22
  );
  doc.setTextColor(253, 230, 138);
  doc.setFontSize(8.5);
  const enSimFin = payload.simulatedFinancials;
  doc.text(
    enSimFin && !enSimFin.completeness.canComputeFullProfitability
      ? data.t('common.exports.incompleteBannerPdf')
      : payload.plan.isHypotheticalDemo
        ? data.t('common.exports.pdfDemoBanner')
        : data.t('common.exports.pdfUserBanner'),
    margin,
    29
  );

  y = 43;

  // 1. Executive Summary & Capital
  doc.setTextColor(16, 21, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(data.t('common.exports.pdfSec1'), margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const conceptLines = doc.splitTextToSize(data.meta.conceptSummary, contentW);
  doc.text(conceptLines, margin, y);
  y += conceptLines.length * 4.2 + 4;

  const boxW = (contentW - 9) / 4;
  data.kpis.forEach((box, i) => {
    const bx = margin + i * (boxW + 3);
    doc.setFillColor(247, 248, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, boxW, 15, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.label, bx + 3, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(16, 21, 43);
    doc.text(box.val, bx + 3, y + 11.5);
  });
  y += 21;

  // 2. Capital Requirements
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text(data.t('common.exports.pdfSec2'), margin, y);
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text(data.t('common.exports.pdfColCategory'), margin + 3, y + 4.5);
  doc.text(data.t('common.exports.pdfColAllocation'), margin + 120, y + 4.5, {
    align: 'right',
  });
  doc.text(data.t('common.exports.pdfColShare'), pageW - margin - 3, y + 4.5, {
    align: 'right',
  });
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  data.capList.forEach((row, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(51, 65, 85);
    doc.text(row.label, margin + 3, y + 4.2);
    doc.text(row.amount, margin + 120, y + 4.2, { align: 'right' });
    doc.text(row.share, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  y += 7;
  ensureSpace(80);

  // 3. Financial Comparison: Baseline vs Active Simulation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text(
    data.t('common.exports.pdfSec3', { mode: data.modeLabel.toUpperCase() }),
    margin,
    y
  );
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text(data.t('common.exports.pdfColMetric'), margin + 3, y + 4.5);
  doc.text(data.t('common.exports.pdfColBaseline'), margin + 106, y + 4.5, {
    align: 'right',
  });
  doc.text(data.t('common.exports.pdfColSim'), margin + 144, y + 4.5, {
    align: 'right',
  });
  doc.text(data.t('common.exports.pdfColDelta'), pageW - margin - 3, y + 4.5, {
    align: 'right',
  });
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  data.compRows.forEach(([m, b, s, d], idx) => {
    ensureSpace(6);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(m, margin + 3, y + 4.2);
    doc.text(b, margin + 106, y + 4.2, { align: 'right' });
    doc.text(s, margin + 144, y + 4.2, { align: 'right' });
    doc.text(d, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  y += 7;
  ensureSpace(46);

  // 4. Risk Matrix Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text(data.t('common.exports.pdfSec4'), margin, y);
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text(data.t('common.exports.pdfColRiskCategory'), margin + 3, y + 4.5);
  doc.text(data.t('common.exports.pdfColKeyExposure'), margin + 52, y + 4.5);
  doc.text(
    data.t('common.exports.pdfColRiskScore'),
    pageW - margin - 3,
    y + 4.5,
    { align: 'right' }
  );
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  data.risks.forEach((rk, idx) => {
    ensureSpace(6);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(rk.category, margin + 3, y + 4.2);
    doc.text(rk.title.slice(0, 52), margin + 52, y + 4.2);
    doc.text(`${rk.score}/25`, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  // 5. Saved Scenarios
  if (data.savedScenarioRows.length > 0) {
    y += 7;
    ensureSpace(35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 21, 43);
    doc.text(data.t('common.exports.pdfSec5'), margin, y);
    y += 4.5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 6.5, 'F');
    doc.setFontSize(8.5);
    doc.text(data.t('common.exports.pdfColScenario'), margin + 3, y + 4.5);
    doc.text(data.t('common.exports.pdfColRevenue'), margin + 106, y + 4.5, {
      align: 'right',
    });
    doc.text(data.t('common.exports.pdfColNetProfit'), margin + 144, y + 4.5, {
      align: 'right',
    });
    doc.text(
      data.t('common.exports.pdfColBreakEven'),
      pageW - margin - 3,
      y + 4.5,
      { align: 'right' }
    );
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    data.savedScenarioRows.forEach(([name, rev, net, be], idx) => {
      ensureSpace(6);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentW, 5.8, 'F');
      }
      doc.setTextColor(30, 41, 59);
      doc.text(name.slice(0, 42), margin + 3, y + 4.2);
      doc.text(rev, margin + 106, y + 4.2, { align: 'right' });
      doc.text(net, margin + 144, y + 4.2, { align: 'right' });
      doc.text(be, pageW - margin - 3, y + 4.2, { align: 'right' });
      y += 5.8;
    });
  }

  // 6. Optional recommendations
  if (data.recommendations.length > 0) {
    y += 7;
    ensureSpace(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 21, 43);
    doc.text(data.t('common.exports.pdfSec6Recommendations'), margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    for (const rec of data.recommendations) {
      const lines = doc.splitTextToSize(`• ${rec}`, contentW - 4);
      ensureSpace(lines.length * 4.2 + 2);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.2 + 1.5;
    }
  }

  // Page footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, 283, pageW - margin, 283);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(data.t('common.exports.pdfFooterDisclaimer'), margin, 288);
    doc.text(
      data.t('common.exports.pdfPageOf', { page: p, total: totalPages }),
      pageW - margin,
      288,
      { align: 'right' }
    );
  }

  await saveReportFile(
    doc.output('blob'),
    `${makeFileSlug(payload.plan.name)}-nister-report.pdf`
  );
}
