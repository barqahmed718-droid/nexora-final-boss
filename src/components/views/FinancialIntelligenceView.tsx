import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  FinancialPeriod,
  OperatingVariables,
} from '../../types/nexora';
import {
  formatEGP,
  formatEGPDecimal,
  formatPercent,
  scaleFinancialsForPeriod,
} from '../../engine/financialEngine';
import {
  formatInteger,
  formatMonthShort,
  formatNumber,
  formatPercentValue,
  getLocalizedPlanMeta,
  translateBreakEvenStatus,
} from '../../i18n';
import {
  Button,
  DataOriginBadge,
  IncompleteFinancialsCard,
  LedgerCard,
  MetricTracePopover,
  SegmentedControl,
  StatusBadge,
  UnverifiedReviewBanner,
} from '../common/UiPrimitives';
import { CapitalDonutChart, MonthlyProfitTrendChart } from '../charts/EnterpriseCharts';

interface FinancialIntelligenceViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  financials: CalculatedFinancials;
  defaultPeriod?: FinancialPeriod;
  onExportPDF: () => void;
  onExportCSV: () => void;
  onOpenBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

export const FinancialIntelligenceView: React.FC<FinancialIntelligenceViewProps> = ({
  plan,
  variables,
  financials,
  defaultPeriod = 'monthly',
  onExportPDF,
  onExportCSV,
  onOpenBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<FinancialPeriod>(defaultPeriod);
  const scaled = scaleFinancialsForPeriod(financials, period);
  const m = scaled.multiplier;
  const planMeta = getLocalizedPlanMeta(plan, t);
  const periodLabel = t(`common.enums.period.${period}`);
  const completeness = financials.completeness;
  const traces = completeness.metricTraces;
  const capitalMissing = completeness.missingFields.filter(
    (f) => f === 'availableCapital' || f.startsWith('cap.')
  );
  const operatingMissing = completeness.missingFields.filter((f) => f.startsWith('var.'));

  const periodOptions: ReadonlyArray<{ id: FinancialPeriod; label: string }> = [
    { id: 'monthly', label: t('common.enums.period.monthly') },
    { id: 'quarterly', label: t('common.enums.period.quarterly') },
    { id: 'annual', label: t('common.enums.period.annual') },
  ];

  const pctOfRev = (amount: number) =>
    scaled.revenue > 0
      ? formatPercentValue((amount / scaled.revenue) * 100)
      : formatPercentValue(0);

  const totalOpEx =
    (variables.laborExpenses +
      variables.rentExpenses +
      variables.utilitiesExpenses +
      variables.transportationExpenses +
      variables.monthlyMarketingBudget) *
    m;

  const cashOutflows = scaled.totalExpenses + scaled.taxes;
  const endingCash = financials.openingCash + scaled.netProfit;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('financials.breadcrumb')}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{planMeta.name}</span>
            <DataOriginBadge
              origin={completeness.dataOrigin}
              isDemo={plan.isHypotheticalDemo}
            />
            {completeness.canComputeFullProfitability && (
              <StatusBadge tone={financials.netProfit >= 0 ? 'positive' : 'danger'}>
                {translateBreakEvenStatus(financials.breakEvenStatus, t)}
              </StatusBadge>
            )}
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('financials.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('financials.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SegmentedControl
            ariaLabel={t('financials.periodAria')}
            options={periodOptions}
            value={period}
            onChange={setPeriod}
            variant="accent"
            size="sm"
          />
          <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
            <Button variant="ghost" size="sm" onClick={onExportPDF}>
              <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
              <span>{t('financials.downloadPdf')}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={onExportCSV}>
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
              <span>{t('financials.exportCsv')}</span>
            </Button>
          </div>
        </div>
      </header>

      <UnverifiedReviewBanner
        completeness={completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={onOpenBuilder}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {/* Tier-1 Primary Financial & Ratio Strip */}
      <LedgerCard variant="elevated" className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="nexora-label">
                {t('financials.revenueLabel', { period: periodLabel })}
              </span>
              <MetricTracePopover trace={traces.monthlyRevenue} fallbackText={t('financials.title')} />
            </div>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {completeness.canComputeRevenue
                ? formatEGP(scaled.revenue)
                : t('common.provenance.incompleteShort')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <DataOriginBadge origin={traces.monthlyRevenue.origin} isDemo={plan.isHypotheticalDemo} />
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {completeness.canComputeRevenue
                ? t('financials.unitsCount', {
                    count: Math.round(financials.effectiveSalesVolume * m),
                    unit: planMeta.unitLabel,
                  })
                : t('common.provenance.incompleteShort')}
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-s lg:border-[var(--color-border)] lg:ps-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="nexora-label">{t('financials.grossProfit')}</span>
              <MetricTracePopover trace={traces.grossProfit} fallbackText={t('financials.grossProfit')} />
            </div>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {completeness.canComputeFullProfitability
                ? formatEGP(scaled.grossProfit)
                : t('common.provenance.incompleteShort')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <DataOriginBadge origin={traces.grossProfit.origin} isDemo={plan.isHypotheticalDemo} />
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              {completeness.canComputeFullProfitability
                ? t('financials.marginLine', { pct: formatPercent(financials.grossMarginPct) })
                : t('common.provenance.incompleteShort')}
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-s lg:border-[var(--color-border)] lg:ps-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="nexora-label">{t('financials.operatingProfit')}</span>
              <MetricTracePopover trace={traces.operatingProfit} fallbackText={t('financials.operatingProfit')} />
            </div>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {completeness.canComputeFullProfitability
                ? formatEGP(scaled.operatingProfit, true)
                : t('common.provenance.incompleteShort')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <DataOriginBadge origin={traces.operatingProfit.origin} isDemo={plan.isHypotheticalDemo} />
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {completeness.canComputeFullProfitability
                ? t('financials.opExShare', { pct: pctOfRev(totalOpEx) })
                : t('common.provenance.incompleteShort')}
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-s lg:border-[var(--color-border)] lg:ps-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="nexora-label">{t('financials.netProfit')}</span>
              <MetricTracePopover trace={traces.netProfit} fallbackText={t('financials.netProfit')} />
            </div>
            <p
              className={`text-xl sm:text-2xl font-bold nexora-metric whitespace-nowrap ${
                !completeness.canComputeFullProfitability
                  ? 'text-[var(--color-text-muted)]'
                  : scaled.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
              }`}
            >
              {completeness.canComputeFullProfitability
                ? formatEGP(scaled.netProfit, true)
                : t('common.provenance.incompleteShort')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <DataOriginBadge origin={traces.netProfit.origin} isDemo={plan.isHypotheticalDemo} />
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              {completeness.canComputeFullProfitability
                ? t('financials.netMarginLine', { pct: formatPercent(financials.profitMarginPct) })
                : t('common.provenance.incompleteShort')}
            </p>
          </div>
        </div>

        {/* Supporting Ratios & Efficiency Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-[var(--color-border)] text-xs">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('financials.paybackPeriod')}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {!completeness.canComputeFullProfitability || !completeness.canComputeCapital
                ? t('common.provenance.incompleteShort')
                : financials.paybackMonths !== null
                  ? t('common.units.monthsValue', {
                      value: formatNumber(financials.paybackMonths, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      }),
                    })
                  : t('common.units.na')}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('financials.annualizedRoi')}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-positive)] mt-0.5">
              {completeness.canComputeFullProfitability && completeness.canComputeCapital
                ? formatPercent(financials.roiAnnualPct)
                : t('common.provenance.incompleteShort')}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('financials.contributionPerUnit', { unit: planMeta.unitLabel })}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-positive)] mt-0.5">
              {completeness.canComputeUnitEconomics
                ? formatEGPDecimal(financials.contributionMarginPerUnit)
                : t('common.provenance.incompleteShort')}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('financials.breakEvenVolume')}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {!completeness.canComputeFullProfitability
                ? t('common.provenance.incompleteShort')
                : financials.breakEvenUnits !== null
                  ? `${formatInteger(financials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
                  : t('common.units.unviable')}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('financials.capitalUtilization')}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {completeness.canComputeCapital
                ? `${formatPercentValue(financials.capitalUtilizationPct, false, 0)} (${formatEGP(financials.totalStartupCost)})`
                : t('common.provenance.incompleteShort')}
            </p>
          </div>
        </div>
      </LedgerCard>

      {!completeness.canComputeFullProfitability ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <IncompleteFinancialsCard
              missingFields={operatingMissing.length > 0 ? operatingMissing : completeness.missingFields}
              providedCount={completeness.providedRequiredCount}
              totalCount={completeness.totalRequiredCount}
              onOpenBuilder={onOpenBuilder}
            />
          </div>
          <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('financials.capStructureTitle')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('financials.capStructureSub')}
                </p>
              </div>
              <DataOriginBadge origin={traces.totalStartupCost.origin} isDemo={plan.isHypotheticalDemo} />
            </div>
            {completeness.canComputeCapital ? (
              <CapitalDonutChart
                allocation={plan.capitalAllocation}
                availableCapital={plan.availableCapital}
              />
            ) : (
              <IncompleteFinancialsCard
                missingFields={capitalMissing}
                onOpenBuilder={onOpenBuilder}
              />
            )}
          </LedgerCard>
        </div>
      ) : (
        <>

      {/* Tier-1B Projected Net Profit Trajectory Spotlight */}
      <LedgerCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('dashboard.chart2Title')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('dashboard.chart2Sub')}
            </p>
          </div>
          <StatusBadge tone={scaled.netProfit >= 0 ? 'positive' : 'danger'}>
            {formatEGP(scaled.netProfit, true)} · {formatPercent(financials.profitMarginPct)}
          </StatusBadge>
        </div>
        <MonthlyProfitTrendChart projection={financials.twelveMonthProjection} />
      </LedgerCard>

      {/* Tier-2 Core Accounting Statements (7 / 5 Asymmetric Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Income Statement Schedule */}
        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('financials.incomeStatement', { period: periodLabel })}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('financials.incomeSub')}
              </p>
            </div>
            <StatusBadge tone="analytical">
              {t('financials.netMarginBadge', { pct: formatPercent(financials.profitMarginPct) })}
            </StatusBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2 pe-3 font-medium">{t('financials.colLineItem')}</th>
                  <th className="py-2 px-3 text-end font-medium">{t('financials.colPctRev')}</th>
                  <th className="py-2 ps-3 text-end font-medium">{t('financials.colAmount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                <tr>
                  <td className="py-2.5 pe-3 font-semibold text-[var(--color-text-primary)]">
                    {t('financials.grossSalesRev', {
                      count: Math.round(financials.effectiveSalesVolume * m),
                      unit: planMeta.unitLabel,
                    })}
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono-num text-[var(--color-text-muted)]">
                    {formatPercentValue(100)}
                  </td>
                  <td className="py-2.5 ps-3 text-end font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                    {formatEGP(scaled.revenue)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pe-3 text-[var(--color-text-secondary)]">
                    {t('financials.lessCogs')}
                  </td>
                  <td className="py-2 px-3 text-end font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.variableCost)}
                  </td>
                  <td className="py-2 ps-3 text-end font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                    ({formatEGP(scaled.variableCost)})
                  </td>
                </tr>
                <tr className="bg-[var(--color-surface-secondary)]/65">
                  <td className="py-2.5 pe-3 font-semibold text-[var(--color-text-primary)]">
                    {t('financials.grossProfit')} ({formatPercent(financials.grossMarginPct)})
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono-num text-[var(--color-analytical)]">
                    {pctOfRev(scaled.grossProfit)}
                  </td>
                  <td className="py-2.5 ps-3 text-end font-mono-num font-bold text-[var(--color-analytical)] whitespace-nowrap">
                    {formatEGP(scaled.grossProfit)}
                  </td>
                </tr>

                <tr>
                  <td
                    colSpan={3}
                    className="pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]"
                  >
                    {t('financials.operatingExpensesHead')}
                  </td>
                </tr>
                {[
                  { label: t('financials.opLabor'), amount: variables.laborExpenses * m },
                  { label: t('financials.opRent'), amount: variables.rentExpenses * m },
                  { label: t('financials.opUtilities'), amount: variables.utilitiesExpenses * m },
                  { label: t('financials.opTransport'), amount: variables.transportationExpenses * m },
                  { label: t('financials.opMarketing'), amount: variables.monthlyMarketingBudget * m },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-1.5 pe-3 ps-2 text-[var(--color-text-secondary)]">
                      {row.label}
                    </td>
                    <td className="py-1.5 px-3 text-end font-mono-num text-[var(--color-text-muted)]">
                      {pctOfRev(row.amount)}
                    </td>
                    <td className="py-1.5 ps-3 text-end font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.amount)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-[var(--color-surface-secondary)]/45">
                  <td className="py-2.5 pe-3 font-semibold text-[var(--color-text-primary)]">
                    {t('financials.operatingProfit')}
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.operatingProfit)}
                  </td>
                  <td className="py-2.5 ps-3 text-end font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                    {formatEGP(scaled.operatingProfit, true)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pe-3 text-[var(--color-text-secondary)]">
                    {t('financials.taxesRow', { pct: variables.taxRatePct })}
                  </td>
                  <td className="py-2 px-3 text-end font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.taxes)}
                  </td>
                  <td className="py-2 ps-3 text-end font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                    ({formatEGP(scaled.taxes)})
                  </td>
                </tr>
                <tr className="border-t-2 border-[var(--color-border-interactive)]">
                  <td className="py-3 pe-3 text-sm font-bold text-[var(--color-text-primary)]">
                    {t('financials.netProfit')}
                  </td>
                  <td className="py-3 px-3 text-end font-mono-num font-semibold text-[var(--color-text-secondary)]">
                    {pctOfRev(scaled.netProfit)}
                  </td>
                  <td
                    className={`py-3 ps-3 text-end text-sm font-bold font-mono-num whitespace-nowrap ${
                      scaled.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {formatEGP(scaled.netProfit, true)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </LedgerCard>

        {/* Cash Flow & Liquidity Benchmarks */}
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
              <div>
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('financials.cashFlowStatement', { period: periodLabel })}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t('financials.cashFlowSub')}
                </p>
              </div>
              <StatusBadge tone="accent">
                {t('financials.paybackBadge', {
                  val:
                    financials.paybackMonths !== null
                      ? t('common.units.monthsShortValue', {
                          value: financials.paybackMonths.toFixed(1),
                        })
                      : t('common.units.na'),
                })}
              </StatusBadge>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  {t('financials.openingCash')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap shrink-0">
                  {formatEGP(financials.openingCash)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  {t('financials.cashInflows')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-positive)] whitespace-nowrap shrink-0">
                  +{formatEGP(scaled.revenue)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  {t('financials.cashOutflows')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-danger)] whitespace-nowrap shrink-0">
                  -{formatEGP(cashOutflows)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2 border-y border-[var(--color-border)] font-semibold">
                <span className="text-[var(--color-text-primary)]">
                  {t('financials.netOperatingCash')}
                </span>
                <span
                  className={`font-mono-num whitespace-nowrap shrink-0 ${
                    scaled.netProfit >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                  }`}
                >
                  {formatEGP(scaled.netProfit, true)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 text-sm font-bold">
                <span className="text-[var(--color-text-primary)]">
                  {t('financials.endingCash')}
                </span>
                <span className="font-mono-num text-[var(--color-analytical)] whitespace-nowrap shrink-0">
                  {formatEGP(endingCash)}
                </span>
              </div>
            </div>
          </div>

          <LedgerCard variant="inset" className="p-4 space-y-3">
            <h3 className="nexora-card-title text-[var(--color-text-primary)]">
              {t('financials.capBeBenchmarks')}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="nexora-label">{t('financials.breakEvenVolume')}</p>
                <p className="font-mono-num font-bold text-[var(--color-text-primary)] mt-1 whitespace-nowrap">
                  {financials.breakEvenUnits !== null
                    ? `${formatInteger(financials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
                    : t('common.units.unviable')}
                </p>
              </div>
              <div>
                <p className="nexora-label">
                  {t('financials.contributionPerUnit', { unit: planMeta.unitLabel })}
                </p>
                <p className="font-mono-num font-bold text-[var(--color-positive)] mt-1 whitespace-nowrap">
                  {formatEGPDecimal(financials.contributionMarginPerUnit)}
                </p>
              </div>
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)] pt-2 border-t border-[var(--color-border)] leading-relaxed">
              {t('financials.capitalReconcileNote', {
                outlays: formatEGP(financials.upfrontOutlays),
                reserves: formatEGP(financials.retainedCashReserves),
                unallocated: formatEGP(financials.unallocatedCapital),
                cash: formatEGP(financials.openingCash),
                available: formatEGP(plan.availableCapital),
              })}
            </p>
          </LedgerCard>
        </LedgerCard>
      </section>

      {/* Tier-3 Capital Allocation & 12M Cash Ledger (5 / 7 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('financials.capStructureTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('financials.capStructureSub')}
            </p>
          </div>
          <CapitalDonutChart
            allocation={plan.capitalAllocation}
            availableCapital={plan.availableCapital}
          />
        </LedgerCard>

        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('financials.forecastTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('financials.forecastSub')}
              </p>
            </div>
            <StatusBadge tone="neutral">
              {t('financials.m1ToM12', {
                start: formatMonthShort(1),
                end: formatMonthShort(12),
              })}
            </StatusBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2 pe-2 font-medium">{t('financials.colMonth')}</th>
                  <th className="py-2 px-2 text-end font-medium">{t('financials.colRevenue')}</th>
                  <th className="py-2 px-2 text-end font-medium">{t('financials.colExpenses')}</th>
                  <th className="py-2 px-2 text-end font-medium">{t('financials.colTaxes')}</th>
                  <th className="py-2 px-2 text-end font-medium">{t('financials.colNetProfit')}</th>
                  <th className="py-2 ps-2 text-end font-medium whitespace-nowrap">
                    {t('financials.colCashBalance')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {financials.twelveMonthProjection.map((row) => (
                  <tr
                    key={row.month}
                    className="hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                  >
                    <td className="py-2 pe-2 font-mono-num font-semibold text-[var(--color-text-primary)]">
                      {formatMonthShort(row.month)}
                    </td>
                    <td className="py-2 px-2 text-end font-mono-num text-[var(--color-analytical)] whitespace-nowrap">
                      {formatEGP(row.revenue)}
                    </td>
                    <td className="py-2 px-2 text-end font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.expenses)}
                    </td>
                    <td className="py-2 px-2 text-end font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGP(row.taxes)}
                    </td>
                    <td
                      className={`py-2 px-2 text-end font-mono-num font-semibold whitespace-nowrap ${
                        row.monthlyNetProfit >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {formatEGP(row.monthlyNetProfit, true)}
                    </td>
                    <td className="py-2 ps-2 text-end font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.cashBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LedgerCard>
      </section>
        </>
      )}
    </div>
  );
};
