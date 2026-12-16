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
import { CapitalDonutChart } from '../charts/EnterpriseCharts';

interface FinancialIntelligenceViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  financials: CalculatedFinancials;
  onExportPDF: () => void;
  onExportCSV: () => void;
}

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

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Financial Intelligence Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Structured accounting statements synchronized identically with your active Digital Twin
            calculations for <span className="font-semibold text-slate-900 dark:text-white">{plan.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D]">
            {(['monthly', 'quarterly', 'annual'] as FinancialPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                  period === p
                    ? 'bg-[#7957FF] text-white'
                    : 'text-slate-600 dark:text-[#8992AA]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <FileDown className="h-3.5 w-3.5 text-[#35D8F2]" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={onExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#31C48D]" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* Income Statement & Cash Flow Statement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#242B4D] pb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Income Statement ({scaled.label})
            </h2>
            <span className="text-xs font-mono-num text-[#35D8F2]">
              Net Margin: {formatPercent(financials.profitMarginPct)}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Gross Sales Revenue ({financials.effectiveSalesVolume * m} {plan.unitLabel}s)
              </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatEGP(scaled.revenue)}
              </span>
            </div>
            <div className="flex justify-between py-1 text-slate-500 dark:text-[#8992AA]">
              <span>Less: Cost of Goods Sold (Variable Materials & Waste)</span>
              <span className="font-mono-num">({formatEGP(scaled.variableCost)})</span>
            </div>
            <div className="flex justify-between py-1.5 border-y border-slate-100 dark:border-[#242B4D] font-semibold">
              <span className="text-slate-900 dark:text-white">
                Gross Profit ({formatPercent(financials.grossMarginPct)})
              </span>
              <span className="font-mono-num text-[#35D8F2]">
                {formatEGP(scaled.grossProfit)}
              </span>
            </div>

            <p className="pt-2 text-[11px] font-semibold text-slate-400">
              Operating Expenses
            </p>
            <div className="flex justify-between py-0.5 text-slate-600 dark:text-slate-300">
              <span>Labor & Staffing</span>
              <span className="font-mono-num">{formatEGP(variables.laborExpenses * m)}</span>
            </div>
            <div className="flex justify-between py-0.5 text-slate-600 dark:text-slate-300">
              <span>Rent & Lease</span>
              <span className="font-mono-num">{formatEGP(variables.rentExpenses * m)}</span>
            </div>
            <div className="flex justify-between py-0.5 text-slate-600 dark:text-slate-300">
              <span>Utilities & Power</span>
              <span className="font-mono-num">{formatEGP(variables.utilitiesExpenses * m)}</span>
            </div>
            <div className="flex justify-between py-0.5 text-slate-600 dark:text-slate-300">
              <span>Transportation & Logistics</span>
              <span className="font-mono-num">
                {formatEGP(variables.transportationExpenses * m)}
              </span>
            </div>
            <div className="flex justify-between py-0.5 text-slate-600 dark:text-slate-300">
              <span>Marketing & Customer Acquisition</span>
              <span className="font-mono-num">
                {formatEGP(variables.monthlyMarketingBudget * m)}
              </span>
            </div>

            <div className="flex justify-between py-1.5 border-t border-slate-100 dark:border-[#242B4D] font-semibold">
              <span>Operating Profit (EBIT)</span>
              <span className="font-mono-num">{formatEGP(scaled.operatingProfit, true)}</span>
            </div>
            <div className="flex justify-between py-0.5 text-slate-500">
              <span>Applicable Taxes ({variables.taxRatePct}%)</span>
              <span className="font-mono-num">({formatEGP(scaled.taxes)})</span>
            </div>
            <div className="flex justify-between py-2 border-t border-slate-200 dark:border-[#242B4D] text-sm font-bold">
              <span className="text-slate-900 dark:text-white">Net Profit</span>
              <span
                className={`font-mono-num ${
                  scaled.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                }`}
              >
                {formatEGP(scaled.netProfit, true)}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#242B4D] pb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cash Flow Statement ({scaled.label})
            </h2>
            <span className="text-xs font-mono-num text-[#B6A6FF]">
              Payback:{' '}
              {financials.paybackMonths !== null
                ? `${financials.paybackMonths.toFixed(1)} mos`
                : 'N/A'}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1">
              <span className="text-slate-600 dark:text-slate-300">
                Opening Working Cash (Operations + Reserve + Unallocated)
              </span>
              <span className="font-mono-num font-semibold">
                {formatEGP(financials.openingCash)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600 dark:text-slate-300">
                Cash Inflows from Operations
              </span>
              <span className="font-mono-num text-[#31C48D]">
                +{formatEGP(scaled.revenue)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600 dark:text-slate-300">
                Cash Outflows (COGS + Fixed OpEx + Tax)
              </span>
              <span className="font-mono-num text-[#FF657A]">
                -{formatEGP(scaled.totalExpenses + scaled.taxes)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-y border-slate-100 dark:border-[#242B4D] font-semibold">
              <span>Net Operating Cash Flow</span>
              <span
                className={`font-mono-num ${
                  scaled.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                }`}
              >
                {formatEGP(scaled.netProfit, true)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 font-bold text-sm">
              <span className="text-slate-900 dark:text-white">Projected Ending Cash</span>
              <span className="font-mono-num text-[#35D8F2]">
                {formatEGP(financials.openingCash + scaled.netProfit)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-[#242B4D] space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Capital Allocation & Break-Even Benchmarks
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141A35]">
                <p className="text-slate-400">Break-Even Volume</p>
                <p className="font-mono-num font-bold text-slate-900 dark:text-white mt-0.5">
                  {financials.breakEvenUnits !== null
                    ? `${financials.breakEvenUnits} ${plan.unitLabel}s/mo`
                    : 'Unviable'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141A35]">
                <p className="text-slate-400">Contribution Margin / Unit</p>
                <p className="font-mono-num font-bold text-[#31C48D] mt-0.5">
                  {formatEGPDecimal(financials.contributionMarginPerUnit)}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Capital Allocation Donut + 12-Month Forecast Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Startup Capital Structure
          </h2>
          <CapitalDonutChart
            allocation={plan.capitalAllocation}
            availableCapital={plan.availableCapital}
          />
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            12-Month Financial Forecast
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#242B4D] text-slate-500">
                  <th className="py-2 pr-3">Month</th>
                  <th className="py-2 px-3 text-right">Revenue</th>
                  <th className="py-2 px-3 text-right">Expenses</th>
                  <th className="py-2 px-3 text-right">Taxes</th>
                  <th className="py-2 px-3 text-right">Net Profit</th>
                  <th className="py-2 pl-3 text-right">Cash Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                {financials.twelveMonthProjection.map((row) => (
                  <tr key={row.month}>
                    <td className="py-2 pr-3 font-mono-num font-semibold">{row.label}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#35D8F2]">
                      {formatEGP(row.revenue)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num">
                      {formatEGP(row.expenses)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-slate-400">
                      {formatEGP(row.taxes)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono-num font-semibold ${
                        row.monthlyNetProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                      }`}
                    >
                      {formatEGP(row.monthlyNetProfit, true)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono-num">
                      {formatEGP(row.cashBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

