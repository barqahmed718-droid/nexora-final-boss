import React, { useState } from 'react';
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
  Button,
  LedgerCard,
  SegmentedControl,
  StatusBadge,
} from '../common/UiPrimitives';
import { CapitalDonutChart } from '../charts/EnterpriseCharts';

interface FinancialIntelligenceViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  financials: CalculatedFinancials;
  onExportPDF: () => void;
  onExportCSV: () => void;
}

const PERIOD_OPTIONS: ReadonlyArray<{ id: FinancialPeriod; label: string }> = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'annual', label: 'Annual' },
];

export const FinancialIntelligenceView: React.FC<FinancialIntelligenceViewProps> = ({
  plan,
  variables,
  financials,
  onExportPDF,
  onExportCSV,
}) => {
  const [period, setPeriod] = useState<FinancialPeriod>('monthly');
  const scaled = scaleFinancialsForPeriod(financials, period);
  const m = scaled.multiplier;

  const pctOfRev = (amount: number) =>
    scaled.revenue > 0 ? `${((amount / scaled.revenue) * 100).toFixed(1)}%` : '0.0%';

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
              Financial Intelligence
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{plan.name}</span>
            <StatusBadge tone={financials.netProfit >= 0 ? 'positive' : 'danger'}>
              {financials.breakEvenStatus}
            </StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Financial Intelligence Center
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Structured accounting statements and liquidity ratios synchronized identically with
            your active Digital Twin model.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SegmentedControl
            ariaLabel="Financial statement period"
            options={PERIOD_OPTIONS}
            value={period}
            onChange={setPeriod}
            variant="accent"
            size="sm"
          />
          <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
            <Button variant="ghost" size="sm" onClick={onExportPDF}>
              <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
              <span>Download PDF</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={onExportCSV}>
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Tier-1 Primary Financial & Ratio Strip */}
      <LedgerCard variant="elevated" className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="space-y-1 min-w-0">
            <span className="nexora-label">Revenue ({scaled.label})</span>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {formatEGP(scaled.revenue)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {(financials.effectiveSalesVolume * m).toLocaleString('en-US')} {plan.unitLabel}s
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-l lg:border-[var(--color-border)] lg:pl-5">
            <span className="nexora-label">Gross Profit</span>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatEGP(scaled.grossProfit)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              Margin {formatPercent(financials.grossMarginPct)}
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-l lg:border-[var(--color-border)] lg:pl-5">
            <span className="nexora-label">Operating Profit (EBIT)</span>
            <p className="text-xl sm:text-2xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatEGP(scaled.operatingProfit, true)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              OpEx {pctOfRev(totalOpEx)} of rev
            </p>
          </div>

          <div className="space-y-1 min-w-0 lg:border-l lg:border-[var(--color-border)] lg:pl-5">
            <span className="nexora-label">Net Profit</span>
            <p
              className={`text-xl sm:text-2xl font-bold nexora-metric whitespace-nowrap ${
                scaled.netProfit >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-danger)]'
              }`}
            >
              {formatEGP(scaled.netProfit, true)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              Net margin {formatPercent(financials.profitMarginPct)}
            </p>
          </div>
        </div>

        {/* Supporting Ratios & Efficiency Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-[var(--color-border)] text-xs">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Payback Period</span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {financials.paybackMonths !== null
                ? `${financials.paybackMonths.toFixed(1)} months`
                : 'N/A'}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Annualized ROI</span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {formatPercent(financials.roiAnnualPct)}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              Contribution Margin / {plan.unitLabel}
            </span>
            <p className="font-mono-num font-semibold text-[var(--color-positive)] mt-0.5">
              {formatEGPDecimal(financials.contributionMarginPerUnit)}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Break-Even Volume</span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {financials.breakEvenUnits !== null
                ? `${financials.breakEvenUnits} ${plan.unitLabel}s/mo`
                : 'Unviable'}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[11px] text-[var(--color-text-muted)]">Capital Utilization</span>
            <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5">
              {financials.capitalUtilizationPct.toFixed(0)}% ({formatEGP(financials.totalStartupCost)})
            </p>
          </div>
        </div>
      </LedgerCard>

      {/* Tier-2 Core Accounting Statements (7 / 5 Asymmetric Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Income Statement Schedule */}
        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Income Statement ({scaled.label})
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Vertical P&amp;L structure and revenue share breakdown
              </p>
            </div>
            <StatusBadge tone="analytical">Net Margin: {formatPercent(financials.profitMarginPct)}</StatusBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2 pr-3 font-medium">Line Item</th>
                  <th className="py-2 px-3 text-right font-medium">% Rev</th>
                  <th className="py-2 pl-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-[var(--color-text-primary)]">
                    Gross Sales Revenue ({financials.effectiveSalesVolume * m} {plan.unitLabel}s)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[var(--color-text-muted)]">
                    100.0%
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                    {formatEGP(scaled.revenue)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-[var(--color-text-secondary)]">
                    Less: Cost of Goods Sold (Variable Materials &amp; Waste)
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.variableCost)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                    ({formatEGP(scaled.variableCost)})
                  </td>
                </tr>
                <tr className="bg-[var(--color-surface-secondary)]/65">
                  <td className="py-2.5 pr-3 font-semibold text-[var(--color-text-primary)]">
                    Gross Profit ({formatPercent(financials.grossMarginPct)})
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[var(--color-analytical)]">
                    {pctOfRev(scaled.grossProfit)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-num font-bold text-[var(--color-analytical)] whitespace-nowrap">
                    {formatEGP(scaled.grossProfit)}
                  </td>
                </tr>

                <tr>
                  <td
                    colSpan={3}
                    className="pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]"
                  >
                    Operating Expenses
                  </td>
                </tr>
                {[
                  { label: 'Labor & Staffing', amount: variables.laborExpenses * m },
                  { label: 'Rent & Lease', amount: variables.rentExpenses * m },
                  { label: 'Utilities & Power', amount: variables.utilitiesExpenses * m },
                  { label: 'Transportation & Logistics', amount: variables.transportationExpenses * m },
                  { label: 'Marketing & Customer Acquisition', amount: variables.monthlyMarketingBudget * m },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-1.5 pr-3 pl-2 text-[var(--color-text-secondary)]">
                      {row.label}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono-num text-[var(--color-text-muted)]">
                      {pctOfRev(row.amount)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.amount)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-[var(--color-surface-secondary)]/45">
                  <td className="py-2.5 pr-3 font-semibold text-[var(--color-text-primary)]">
                    Operating Profit (EBIT)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.operatingProfit)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                    {formatEGP(scaled.operatingProfit, true)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-[var(--color-text-secondary)]">
                    Applicable Taxes ({variables.taxRatePct}%)
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-[var(--color-text-muted)]">
                    {pctOfRev(scaled.taxes)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                    ({formatEGP(scaled.taxes)})
                  </td>
                </tr>
                <tr className="border-t-2 border-[var(--color-border-interactive)]">
                  <td className="py-3 pr-3 text-sm font-bold text-[var(--color-text-primary)]">
                    Net Profit
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num font-semibold text-[var(--color-text-secondary)]">
                    {pctOfRev(scaled.netProfit)}
                  </td>
                  <td
                    className={`py-3 pl-3 text-right text-sm font-bold font-mono-num whitespace-nowrap ${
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
                  Cash Flow Statement ({scaled.label})
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Working liquidity inflows and runway position
                </p>
              </div>
              <StatusBadge tone="accent">
                Payback:{' '}
                {financials.paybackMonths !== null
                  ? `${financials.paybackMonths.toFixed(1)} mos`
                  : 'N/A'}
              </StatusBadge>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  Opening Working Cash (Operations + Reserve + Unallocated)
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap shrink-0">
                  {formatEGP(financials.openingCash)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  Cash Inflows from Operations
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-positive)] whitespace-nowrap shrink-0">
                  +{formatEGP(scaled.revenue)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-[var(--color-text-secondary)]">
                  Cash Outflows (COGS + Fixed OpEx + Tax)
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-danger)] whitespace-nowrap shrink-0">
                  -{formatEGP(cashOutflows)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2 border-y border-[var(--color-border)] font-semibold">
                <span className="text-[var(--color-text-primary)]">Net Operating Cash Flow</span>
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
                <span className="text-[var(--color-text-primary)]">Projected Ending Cash</span>
                <span className="font-mono-num text-[var(--color-analytical)] whitespace-nowrap shrink-0">
                  {formatEGP(endingCash)}
                </span>
              </div>
            </div>
          </div>

          <LedgerCard variant="inset" className="p-4 space-y-3">
            <h3 className="nexora-card-title text-[var(--color-text-primary)]">
              Capital Allocation &amp; Break-Even Benchmarks
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="nexora-label">Break-Even Volume</p>
                <p className="font-mono-num font-bold text-[var(--color-text-primary)] mt-1 whitespace-nowrap">
                  {financials.breakEvenUnits !== null
                    ? `${financials.breakEvenUnits} ${plan.unitLabel}s/mo`
                    : 'Unviable'}
                </p>
              </div>
              <div>
                <p className="nexora-label">Contribution Margin / Unit</p>
                <p className="font-mono-num font-bold text-[var(--color-positive)] mt-1 whitespace-nowrap">
                  {formatEGPDecimal(financials.contributionMarginPerUnit)}
                </p>
              </div>
            </div>
          </LedgerCard>
        </LedgerCard>
      </section>

      {/* Tier-3 Capital Allocation & 12M Cash Ledger (5 / 7 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Startup Capital Structure
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Tap or hover segments to inspect initial capital shares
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
                12-Month Financial Forecast
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Monthly compounding projection across revenue, costs, tax, and cash runway
              </p>
            </div>
            <StatusBadge tone="neutral">M1 – M12</StatusBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2 pr-2 font-medium">Month</th>
                  <th className="py-2 px-2 text-right font-medium">Revenue</th>
                  <th className="py-2 px-2 text-right font-medium">Expenses</th>
                  <th className="py-2 px-2 text-right font-medium">Taxes</th>
                  <th className="py-2 px-2 text-right font-medium">Net Profit</th>
                  <th className="py-2 pl-2 text-right font-medium whitespace-nowrap">Cash Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {financials.twelveMonthProjection.map((row) => (
                  <tr
                    key={row.month}
                    className="hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                  >
                    <td className="py-2 pr-2 font-mono-num font-semibold text-[var(--color-text-primary)]">
                      {row.label}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-[var(--color-analytical)] whitespace-nowrap">
                      {formatEGP(row.revenue)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.expenses)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGP(row.taxes)}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono-num font-semibold whitespace-nowrap ${
                        row.monthlyNetProfit >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {formatEGP(row.monthlyNetProfit, true)}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGP(row.cashBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LedgerCard>
      </section>
    </div>
  );
};
