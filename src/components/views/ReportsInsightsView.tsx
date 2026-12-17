import React, { useEffect, useMemo, useState } from 'react';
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
import {
  Button,
  EmptyState,
  LedgerCard,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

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

  useEffect(() => {
    if (!shareOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shareOpen]);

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

  const riskBadgeTone = (score: number): StatusTone =>
    score >= 15 ? 'danger' : score >= 9 ? 'warning' : 'positive';

  return (
    <div className="space-y-6">
      {/* Editorial Briefing Header & Export Controls */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              Briefings &amp; Insights
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{plan.name}</span>
            <StatusBadge tone="accent">{scenarioMode.toUpperCase()} Scenario</StatusBadge>
            {plan.isHypotheticalDemo && (
              <StatusBadge tone="analytical">Hypothetical Demo</StatusBadge>
            )}
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Reports &amp; Strategic Insights
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Institutional 10-section executive briefing structured for export, stakeholder review,
            and snapshot archiving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onGenerateReport(strategicRecommendations)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate Report</span>
          </Button>
          <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportPDF(strategicRecommendations)}
            >
              <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
              <span>Download PDF</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportCSV(strategicRecommendations)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
              <span>Export CSV</span>
            </Button>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShareOpen(true)}>
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </Button>
        </div>
      </header>

      {/* Unified Executive Briefing Dossier Document */}
      <LedgerCard variant="elevated" className="overflow-hidden">
        {/* Dossier Masthead & Key Figures */}
        <div className="p-5 sm:p-6 bg-[var(--color-surface-secondary)]/55 border-b border-[var(--color-border)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono-num uppercase tracking-wider text-[var(--color-text-muted)]">
                Executive Venture Dossier · {plan.industry} · {plan.location}
              </p>
              <h2 className="text-lg font-bold font-display text-[var(--color-text-primary)] mt-0.5">
                {plan.name} — Financial &amp; Strategic Briefing
              </h2>
            </div>
            <span className="text-xs font-mono-num text-[var(--color-text-muted)]">
              Mode: {scenarioMode.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[var(--color-border)]">
            <div>
              <span className="nexora-label">Monthly Revenue</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap mt-0.5">
                {formatEGP(simulatedFinancials.monthlyRevenue)}
              </p>
            </div>
            <div>
              <span className="nexora-label">Net Profit ({formatPercent(simulatedFinancials.profitMarginPct)})</span>
              <p
                className={`text-lg font-bold nexora-metric whitespace-nowrap mt-0.5 ${
                  simulatedFinancials.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }`}
              >
                {formatEGP(simulatedFinancials.netProfit, true)}
              </p>
            </div>
            <div>
              <span className="nexora-label">Break-Even Volume</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap mt-0.5">
                {simulatedFinancials.breakEvenUnits !== null
                  ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
                  : 'Unviable'}
              </p>
            </div>
            <div>
              <span className="nexora-label">Composite Risk Score</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap mt-0.5">
                {simulatedFinancials.overallRiskScore}/100 ({simulatedFinancials.riskLevel})
              </p>
            </div>
          </div>
        </div>

        {/* Band A: 1. Executive Summary + 2. Business Model Overview */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-2.5">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              1. Executive Summary
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {plan.name} ({plan.businessType} · {plan.industry}) in {plan.location} models{' '}
              <strong className="font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(simulatedFinancials.monthlyRevenue)}
              </strong>{' '}
              in monthly revenue and{' '}
              <strong
                className={`font-mono-num ${
                  simulatedFinancials.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }`}
              >
                {formatEGP(simulatedFinancials.netProfit, true)}
              </strong>{' '}
              in net profit ({formatPercent(simulatedFinancials.profitMarginPct)} margin) under the{' '}
              <span className="uppercase font-semibold">{scenarioMode}</span> simulation. Compared
              to the baseline plan, net profit shifted by{' '}
              <span className="font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(profitDelta, true)}
              </span>
              .
            </p>
          </section>

          <section className="lg:col-span-6 lg:border-l lg:border-[var(--color-border)] lg:pl-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              2. Business Model Overview
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {plan.conceptSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[11px]">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5">
                <span className="text-[var(--color-text-muted)]">Target Customer</span>
                <p className="text-[var(--color-text-primary)] font-medium mt-0.5">
                  {plan.operationsMeta.targetCustomer}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5">
                <span className="text-[var(--color-text-muted)]">Distribution Model</span>
                <p className="text-[var(--color-text-primary)] font-medium mt-0.5">
                  {plan.operationsMeta.distributionModel}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Band B: 3. Capital Requirements + 4. Financial Assumptions */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              3. Capital Requirements
            </h2>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">Available</p>
                <p className="font-mono-num font-bold text-[var(--color-text-primary)] mt-0.5 whitespace-nowrap">
                  {formatEGP(plan.availableCapital)}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">Startup Cost</p>
                <p className="font-mono-num font-bold text-[var(--color-accent)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.totalStartupCost)}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">Unallocated</p>
                <p className="font-mono-num font-bold text-[var(--color-positive)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.remainingCapital, true)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              <span>Equipment: {formatEGP(plan.capitalAllocation.equipment)}</span>
              <span>Raw Materials: {formatEGP(plan.capitalAllocation.rawMaterials)}</span>
              <span>Setup: {formatEGP(plan.capitalAllocation.setupCosts)}</span>
              <span>Operations: {formatEGP(plan.capitalAllocation.operations)}</span>
              <span>Marketing: {formatEGP(plan.capitalAllocation.marketing)}</span>
              <span>Reserve: {formatEGP(plan.capitalAllocation.emergencyReserve)}</span>
            </div>
          </section>

          <section className="lg:col-span-6 lg:border-l lg:border-[var(--color-border)] lg:pl-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              4. Financial Assumptions ({scenarioMode.toUpperCase()})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                {
                  label: 'Effective Price',
                  value: `${formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)}/${plan.unitLabel}`,
                },
                {
                  label: 'Unit Cost (incl. waste)',
                  value: formatEGPDecimal(simulatedFinancials.effectiveUnitVariableCost),
                },
                {
                  label: 'Monthly Volume',
                  value: `${simulatedFinancials.effectiveSalesVolume} ${plan.unitLabel}s`,
                },
                {
                  label: 'Fixed Overhead',
                  value: `${formatEGP(simulatedFinancials.monthlyFixedCost)}/mo`,
                },
                { label: 'Tax Rate', value: `${variables.taxRatePct}%` },
                { label: 'Demand Growth', value: `${variables.demandGrowthRatePct}%/mo` },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5"
                >
                  <span className="text-[11px] text-[var(--color-text-muted)]">{cell.label}</span>
                  <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5 whitespace-nowrap">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Band C: 5. Revenue & Cost Projections + 6. Scenario Comparison */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-5 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              5. Revenue and Cost Projections
            </h2>
            <div className="divide-y divide-[var(--color-border)] text-xs">
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">Monthly Revenue</span>
                <span className="font-mono-num font-semibold text-[var(--color-analytical)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyRevenue)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">Variable Costs</span>
                <span className="font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyVariableCost)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  Fixed Operating &amp; Marketing Costs
                </span>
                <span className="font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyFixedCost)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">Applicable Taxes</span>
                <span className="font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.applicableTaxes)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 font-bold text-sm">
                <span className="text-[var(--color-text-primary)]">Net Profit (Month 1)</span>
                <span
                  className={`font-mono-num whitespace-nowrap ${
                    simulatedFinancials.netProfit >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                  }`}
                >
                  {formatEGP(simulatedFinancials.netProfit, true)}
                </span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 lg:border-l lg:border-[var(--color-border)] lg:pl-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              6. Scenario Comparison
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pr-3 font-medium">Scenario</th>
                    <th className="py-2 px-3 text-right font-medium">Revenue</th>
                    <th className="py-2 px-3 text-right font-medium">Net Profit</th>
                    <th className="py-2 pl-3 text-right font-medium">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {plan.savedScenarios.slice(0, 5).map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 font-medium text-[var(--color-text-primary)] max-w-[200px] truncate">
                        {s.name}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num whitespace-nowrap">
                        {formatEGP(s.financials.monthlyRevenue)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          s.financials.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(s.financials.netProfit, true)}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                        {s.financials.overallRiskScore}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Band D: 7. Risk Analysis + 8. Break-Even Analysis */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              7. Risk Analysis (Composite Score: {simulatedFinancials.overallRiskScore}/100)
            </h2>
            <div className="divide-y divide-[var(--color-border)]">
              {topRisks.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-text-primary)]">{r.title}</p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">{r.category}</p>
                  </div>
                  <StatusBadge tone={riskBadgeTone(r.score)}>{r.score}/25</StatusBadge>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 lg:border-l lg:border-[var(--color-border)] lg:pl-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              8. Break-Even Analysis
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">Break-Even Volume</p>
                <p className="mt-1 text-base font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
                  {simulatedFinancials.breakEvenUnits !== null
                    ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
                    : 'Unviable Margin'}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">Contribution Margin / Unit</p>
                <p className="mt-1 text-base font-bold nexora-metric text-[var(--color-positive)] whitespace-nowrap">
                  {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}
                </p>
              </div>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Current monthly volume ({simulatedFinancials.effectiveSalesVolume} {plan.unitLabel}s)
              achieves{' '}
              <strong className="font-mono-num text-[var(--color-text-primary)]">
                {simulatedFinancials.breakEvenProgressPct.toFixed(0)}%
              </strong>{' '}
              of break-even coverage, with estimated capital payback in{' '}
              <strong className="font-mono-num text-[var(--color-text-primary)]">
                {simulatedFinancials.paybackMonths !== null
                  ? `${simulatedFinancials.paybackMonths.toFixed(1)} months`
                  : 'N/A under current parameters'}
              </strong>
              .
            </p>
          </section>
        </div>

        {/* Band E: 9. Strategic Recommendations + 10. Data Limitations */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              9. Strategic Recommendations
            </h2>
            <ol className="space-y-2.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {strategicRecommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="h-5 w-5 rounded-[var(--radius-xs)] bg-[var(--color-accent-subtle)] text-[var(--color-accent)] font-mono-num font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="lg:col-span-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--color-warning)] shrink-0" />
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                10. Data Limitations &amp; Planning Boundaries
              </h2>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              All figures in this report are deterministic outputs calculated from user-configured
              assumptions (or clearly labeled hypothetical demo parameters for Nova Coffee Lab). They
              do not represent audited accounting data, live supplier quotes, or guaranteed demand.
              Verify local lease rates, tax obligations, and supplier contracts before investing real
              capital.
            </p>
          </section>
        </div>
      </LedgerCard>

      {/* Saved Reports Archive */}
      <LedgerCard className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileBarChart2 className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Saved Report Snapshots ({savedReports.length})
            </h2>
          </div>
          <span className="text-xs text-[var(--color-text-muted)]">Local archive</span>
        </div>

        {savedReports.length === 0 ? (
          <EmptyState
            title="No snapshot reports saved yet"
            description="Generate a report snapshot above to archive a timestamped executive brief for your active simulation."
            icon={<FileBarChart2 className="h-4 w-4" />}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onGenerateReport(strategicRecommendations)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate Snapshot</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedReports.map((rep) => (
              <LedgerCard key={rep.id} variant="inset" className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                      {rep.planName}
                    </p>
                    <StatusBadge tone="neutral">{rep.scenarioMode.toUpperCase()}</StatusBadge>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[var(--color-text-muted)] shrink-0">
                    <Clock className="h-3 w-3" />
                    {new Date(rep.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {rep.executiveSummary}
                </p>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono-num pt-1 border-t border-[var(--color-border)]">
                  <span>Rev {formatEGP(rep.revenue)}</span>
                  <span
                    className={
                      rep.netProfit >= 0
                        ? 'text-[var(--color-positive)] font-semibold'
                        : 'text-[var(--color-danger)] font-semibold'
                    }
                  >
                    Profit {formatEGP(rep.netProfit, true)}
                  </span>
                  <span className="text-[var(--color-text-muted)]">Risk {rep.riskScore}/100</span>
                </div>
              </LedgerCard>
            ))}
          </div>
        )}
      </LedgerCard>

      {/* Share Report Modal */}
      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-report-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/65"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] p-6 space-y-4 shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id="share-report-title"
                className="text-base font-bold font-display text-[var(--color-text-primary)]"
              >
                Share Executive Brief
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share dialog"
                className="p-1 -m-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Copy this structured summary for co-founders, mentors, or advisors, or download a
              full PDF/CSV file.
            </p>
            <textarea
              id="share-executive-brief"
              name="shareExecutiveBrief"
              aria-label="Executive brief text summary"
              readOnly
              rows={11}
              value={shareText}
              className="w-full rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] p-3 text-xs font-mono-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onExportPDF(strategicRecommendations)}
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </Button>
              <Button variant="primary" size="sm" onClick={handleCopyShare}>
                {copiedShare ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedShare ? 'Copied Summary' : 'Copy Executive Brief'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
