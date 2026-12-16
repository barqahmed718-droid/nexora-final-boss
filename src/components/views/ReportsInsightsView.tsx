import React, { useMemo, useState } from 'react';
import {
  FileBarChart2,
  FileDown,
  FileSpreadsheet,
  Share2,
  Sparkles,
  Copy,
  Check,
  X,
  Clock,
  Info,
} from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  OperatingVariables,
  RiskItem,
  SavedReport,
  ScenarioMode,
} from '../../types/nexora';
import {
  formatEGP,
  formatEGPDecimal,
  formatPercent,
} from '../../engine/financialEngine';

interface ReportsInsightsViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  scenarioMode: ScenarioMode;
  baselineFinancials: CalculatedFinancials;
  simulatedFinancials: CalculatedFinancials;
  riskItems: RiskItem[];
  savedReports: SavedReport[];
  onGenerateReport: (recommendations: string[]) => void;
  onExportPDF: (recommendations: string[]) => void;
  onExportCSV: (recommendations: string[]) => void;
}

export const ReportsInsightsView: React.FC<ReportsInsightsViewProps> = ({
  plan,
  variables,
  scenarioMode,
  baselineFinancials,
  simulatedFinancials,
  riskItems,
  savedReports,
  onGenerateReport,
  onExportPDF,
  onExportCSV,
}) => {
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const strategicRecommendations = useMemo(() => {
    const recs: string[] = [];
    if (simulatedFinancials.breakEvenUnits === null) {
      recs.push(
        `Raise effective price above unit variable cost (${formatEGPDecimal(
          simulatedFinancials.effectiveUnitVariableCost
        )}/${plan.unitLabel}) or trim supplier waste (${variables.productionWastePct}%) before scaling.`
      );
    } else {
      recs.push(
        `Prioritize locking in ${simulatedFinancials.breakEvenUnits.toLocaleString(
          'en-US'
        )} ${plan.unitLabel}s/month early via recurring neighborhood bundles or pre-orders.`
      );
    }

    if (simulatedFinancials.profitMarginPct < 12) {
      recs.push(
        `Simulated net margin is ${formatPercent(
          simulatedFinancials.profitMarginPct
        )}; negotiate bulk supplier rates or review fixed rent/labor (${formatEGP(
          simulatedFinancials.monthlyFixedCost
        )}/mo) before committing capital.`
      );
    } else {
      recs.push(
        `Preserve emergency liquidity (${formatEGP(
          plan.capitalAllocation.emergencyReserve
        )}) through month 3 before reinvesting net cash flow into capacity expansion.`
      );
    }

    const topRisk = [...riskItems].sort((a, b) => b.score - a.score)[0];
    if (topRisk) {
      recs.push(
        `Address highest modeled risk (${topRisk.title}, score ${topRisk.score}/25): ${topRisk.mitigationOptions[0]}`
      );
    }
    return recs;
  }, [plan, variables, simulatedFinancials, riskItems]);

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;
  const topRisks = [...riskItems].sort((a, b) => b.score - a.score);

  const shareText = useMemo(() => {
    return [
      `NEXORA Executive Report — ${plan.name} (${plan.location})`,
      `Scenario: ${scenarioMode.toUpperCase()} | Industry: ${plan.industry}`,
      `Available Capital: ${formatEGP(plan.availableCapital)} | Startup Cost: ${formatEGP(
        baselineFinancials.totalStartupCost
      )}`,
      `Monthly Revenue: ${formatEGP(simulatedFinancials.monthlyRevenue)} | Net Profit: ${formatEGP(
        simulatedFinancials.netProfit,
        true
      )} (${formatPercent(simulatedFinancials.profitMarginPct)})`,
      `Break-Even: ${
        simulatedFinancials.breakEvenUnits !== null
          ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
          : 'Unviable Margin'
      } | Risk Score: ${simulatedFinancials.overallRiskScore}/100 (${simulatedFinancials.riskLevel})`,
      '',
      'Key Strategic Recommendations:',
      ...strategicRecommendations.map((r, i) => `${i + 1}. ${r}`),
      '',
      'Note: Projections are deterministic simulations based on user-entered assumptions, not verified market guarantees.',
    ].join('\n');
  }, [plan, scenarioMode, baselineFinancials, simulatedFinancials, strategicRecommendations]);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Reports & Strategic Insights
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Full 10-section executive business briefing for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">{plan.name}</span> (
            {scenarioMode.toUpperCase()} scenario).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onGenerateReport(strategicRecommendations)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] text-white text-xs font-bold shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>GENERATE REPORT</span>
          </button>
          <button
            type="button"
            onClick={() => onExportPDF(strategicRecommendations)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D] hover:border-[#7957FF] text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 text-[#35D8F2]" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onExportCSV(strategicRecommendations)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D] hover:border-[#31C48D] text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#31C48D]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D] hover:border-[#7957FF] text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5 text-[#7957FF]" />
            <span>Share Report</span>
          </button>
        </div>
      </header>

      {/* 10-Section Structured Executive Report */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Executive Summary */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Executive Summary
            </h2>
            {plan.isHypotheticalDemo && (
              <span className="text-[11px] font-medium text-[#7957FF] dark:text-[#35D8F2]">
                Hypothetical Demo
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {plan.name} ({plan.businessType} · {plan.industry}) in {plan.location} models{' '}
            <strong className="font-mono-num text-slate-900 dark:text-white">
              {formatEGP(simulatedFinancials.monthlyRevenue)}
            </strong>{' '}
            in monthly revenue and{' '}
            <strong
              className={`font-mono-num ${
                simulatedFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
              }`}
            >
              {formatEGP(simulatedFinancials.netProfit, true)}
            </strong>{' '}
            in net profit ({formatPercent(simulatedFinancials.profitMarginPct)} margin) under the{' '}
            <span className="uppercase font-semibold">{scenarioMode}</span> simulation. Compared to
            the baseline plan, net profit shifted by{' '}
            <span className="font-mono-num">{formatEGP(profitDelta, true)}</span>.
          </p>
        </section>

        {/* 2. Business Model Overview */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            2. Business Model Overview
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {plan.conceptSummary}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-slate-500 dark:text-[#8992AA]">Target Customer:</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium mt-0.5">
                {plan.operationsMeta.targetCustomer}
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-slate-500 dark:text-[#8992AA]">Distribution:</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium mt-0.5">
                {plan.operationsMeta.distributionModel}
              </p>
            </div>
          </div>
        </section>

        {/* 3. Capital Requirements */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            3. Capital Requirements
          </h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <p className="text-[11px] text-slate-500">Available</p>
              <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                {formatEGP(plan.availableCapital)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <p className="text-[11px] text-slate-500">Startup Cost</p>
              <p className="font-mono-num font-bold text-[#7957FF] dark:text-[#B6A6FF]">
                {formatEGP(baselineFinancials.totalStartupCost)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <p className="text-[11px] text-slate-500">Unallocated</p>
              <p className="font-mono-num font-bold text-[#31C48D]">
                {formatEGP(baselineFinancials.remainingCapital, true)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
            <span>Equipment: {formatEGP(plan.capitalAllocation.equipment)}</span>
            <span>Raw Materials: {formatEGP(plan.capitalAllocation.rawMaterials)}</span>
            <span>Setup: {formatEGP(plan.capitalAllocation.setupCosts)}</span>
            <span>Operations: {formatEGP(plan.capitalAllocation.operations)}</span>
            <span>Marketing: {formatEGP(plan.capitalAllocation.marketing)}</span>
            <span>Reserve: {formatEGP(plan.capitalAllocation.emergencyReserve)}</span>
          </div>
        </section>

        {/* 4. Financial Assumptions */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            4. Financial Assumptions ({scenarioMode.toUpperCase()})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Effective Price</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)}/{plan.unitLabel}
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Unit Cost (incl. waste)</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatEGPDecimal(simulatedFinancials.effectiveUnitVariableCost)}
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Monthly Volume</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {simulatedFinancials.effectiveSalesVolume} {plan.unitLabel}s
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Fixed Overhead</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatEGP(simulatedFinancials.monthlyFixedCost)}/mo
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Tax Rate</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {variables.taxRatePct}%
              </p>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <span className="text-[11px] text-slate-500">Demand Growth</span>
              <p className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {variables.demandGrowthRatePct}%/mo
              </p>
            </div>
          </div>
        </section>

        {/* 5. Revenue and Cost Projections */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            5. Revenue and Cost Projections
          </h2>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#242B4D]">
              <span className="text-slate-600 dark:text-slate-300">Monthly Revenue</span>
              <span className="font-mono-num font-semibold text-[#0284C7] dark:text-[#35D8F2]">
                {formatEGP(simulatedFinancials.monthlyRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#242B4D]">
              <span className="text-slate-600 dark:text-slate-300">Variable Costs</span>
              <span className="font-mono-num text-slate-800 dark:text-slate-200">
                {formatEGP(simulatedFinancials.monthlyVariableCost)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#242B4D]">
              <span className="text-slate-600 dark:text-slate-300">Fixed Operating & Marketing Costs</span>
              <span className="font-mono-num text-slate-800 dark:text-slate-200">
                {formatEGP(simulatedFinancials.monthlyFixedCost)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#242B4D]">
              <span className="text-slate-600 dark:text-slate-300">Applicable Taxes</span>
              <span className="font-mono-num text-slate-800 dark:text-slate-200">
                {formatEGP(simulatedFinancials.applicableTaxes)}
              </span>
            </div>
            <div className="flex justify-between py-1 font-bold">
              <span className="text-slate-900 dark:text-white">Net Profit (Month 1)</span>
              <span
                className={`font-mono-num ${
                  simulatedFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                }`}
              >
                {formatEGP(simulatedFinancials.netProfit, true)}
              </span>
            </div>
          </div>
        </section>

        {/* 6. Scenario Comparison */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            6. Scenario Comparison
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#242B4D] text-slate-500">
                  <th className="py-1.5 pr-2">Scenario</th>
                  <th className="py-1.5 px-2 text-right">Revenue</th>
                  <th className="py-1.5 px-2 text-right">Net Profit</th>
                  <th className="py-1.5 pl-2 text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                {plan.savedScenarios.slice(0, 5).map((s) => (
                  <tr key={s.id}>
                    <td className="py-1.5 pr-2 font-medium text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                      {s.name}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono-num">
                      {formatEGP(s.financials.monthlyRevenue)}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono-num font-semibold ${
                        s.financials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                      }`}
                    >
                      {formatEGP(s.financials.netProfit, true)}
                    </td>
                    <td className="py-1.5 pl-2 text-right font-mono-num">
                      {s.financials.overallRiskScore}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 7. Risk Analysis */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            7. Risk Analysis (Composite Score: {simulatedFinancials.overallRiskScore}/100)
          </h2>
          <div className="space-y-2">
            {topRisks.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{r.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8992AA]">{r.category}</p>
                </div>
                <span
                  className={`font-mono-num font-bold shrink-0 ${
                    r.score >= 15
                      ? 'text-[#FF657A]'
                      : r.score >= 9
                        ? 'text-[#F6B94A]'
                        : 'text-[#31C48D]'
                  }`}
                >
                  {r.score}/25
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 8. Break-even Analysis */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            8. Break-Even Analysis
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <p className="text-[11px] text-slate-500">Break-Even Volume</p>
              <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
                {simulatedFinancials.breakEvenUnits !== null
                  ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
                  : 'Unviable Margin'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141A35]">
              <p className="text-[11px] text-slate-500">Contribution Margin / Unit</p>
              <p className="mt-1 text-base font-bold font-mono-num text-[#31C48D]">
                {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Current monthly volume ({simulatedFinancials.effectiveSalesVolume} {plan.unitLabel}s)
            achieves{' '}
            <strong className="font-mono-num">
              {simulatedFinancials.breakEvenProgressPct.toFixed(0)}%
            </strong>{' '}
            of break-even coverage, with estimated capital payback in{' '}
            <strong className="font-mono-num">
              {simulatedFinancials.paybackMonths !== null
                ? `${simulatedFinancials.paybackMonths.toFixed(1)} months`
                : 'N/A under current parameters'}
            </strong>
            .
          </p>
        </section>

        {/* 9. Strategic Recommendations */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            9. Strategic Recommendations
          </h2>
          <ol className="list-decimal list-inside space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {strategicRecommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ol>
        </section>

        {/* 10. Data Limitations */}
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[#F6B94A]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              10. Data Limitations & Planning Boundaries
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            All figures in this report are deterministic outputs calculated from user-configured
            assumptions (or clearly labeled hypothetical demo parameters for Nova Coffee Lab). They
            do not represent audited accounting data, live supplier quotes, or guaranteed demand.
            Verify local lease rates, tax obligations, and supplier contracts before investing real
            capital.
          </p>
        </section>
      </div>

      {/* Saved Reports Archive */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FileBarChart2 className="h-4 w-4 text-[#7957FF]" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Saved Report Snapshots ({savedReports.length})
          </h2>
        </div>

        {savedReports.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#8992AA]">
            No snapshot reports saved yet. Click <strong>GENERATE REPORT</strong> above to archive a
            timestamped executive brief for your current simulation.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {rep.planName} · <span className="uppercase text-xs">{rep.scenarioMode}</span>
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-[#8992AA]">
                    <Clock className="h-3 w-3" />
                    {new Date(rep.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rep.executiveSummary}
                </p>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono-num pt-1">
                  <span>Rev: {formatEGP(rep.revenue)}</span>
                  <span className={rep.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'}>
                    Profit: {formatEGP(rep.netProfit, true)}
                  </span>
                  <span>Risk: {rep.riskScore}/100</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Share Report Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Share Executive Brief
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8992AA]">
              Copy this formatted summary to share with co-founders, mentors, or advisors, or
              export a full PDF/CSV file.
            </p>
            <textarea
              readOnly
              rows={11}
              value={shareText}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] p-3 text-xs font-mono-num text-slate-800 dark:text-slate-200"
            />
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => onExportPDF(strategicRecommendations)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#242B4D] text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Download PDF
              </button>
              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
              >
                {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedShare ? 'Copied Summary' : 'Copy Executive Brief'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

