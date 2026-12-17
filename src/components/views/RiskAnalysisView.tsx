import React, { useMemo, useState } from 'react';
import { ShieldAlert, RotateCcw, Bot } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  RiskItem,
} from '../../types/nexora';
import { formatEGP } from '../../engine/financialEngine';
import {
  Button,
  EmptyState,
  LedgerCard,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';
import {
  RiskDistributionChart,
  RiskMatrixHeatmap,
  ScenarioComparisonChart,
} from '../charts/EnterpriseCharts';

interface RiskAnalysisViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  riskItems: RiskItem[];
  onOverrideRiskScore: (riskId: string, likelihood: number, impact: number) => void;
  onResetRiskOverrides: () => void;
  onAskAdvisorAboutRisks: () => void;
}

function getRiskSeverityMeta(score: number): { label: string; tone: StatusTone } {
  if (score >= 16) return { label: 'Critical', tone: 'danger' };
  if (score >= 10) return { label: 'Elevated', tone: 'warning' };
  return { label: 'Managed', tone: 'positive' };
}

export const RiskAnalysisView: React.FC<RiskAnalysisViewProps> = ({
  plan,
  financials,
  riskItems,
  onOverrideRiskScore,
  onResetRiskOverrides,
  onAskAdvisorAboutRisks,
}) => {
  const [selectedRiskId, setSelectedRiskId] = useState<string>(
    riskItems[0]?.id ?? 'risk-financial'
  );

  const selectedRisk =
    riskItems.find((r) => r.id === selectedRiskId) ?? riskItems[0];

  const sortedRisks = useMemo(
    () => [...riskItems].sort((a, b) => b.score - a.score),
    [riskItems]
  );

  const topRisk = sortedRisks[0];

  const avgCompositeScore = Math.round(
    (riskItems.reduce((s, r) => s + r.score, 0) / Math.max(1, riskItems.length * 25)) *
      100
  );

  const compositeTone: StatusTone =
    avgCompositeScore >= 65
      ? 'danger'
      : avgCompositeScore >= 42
        ? 'warning'
        : 'positive';

  const bufferSharePct =
    plan.availableCapital > 0
      ? ((plan.capitalAllocation.emergencyReserve / plan.availableCapital) * 100).toFixed(1)
      : '0.0';

  const scenarioRiskBars = plan.savedScenarios.slice(0, 4).map((s) => ({
    name: `${s.name} (Risk ${s.financials.overallRiskScore}/100)`,
    revenue: s.financials.monthlyRevenue,
    expenses: s.financials.totalMonthlyExpenses,
    netProfit: s.financials.netProfit,
  }));

  const elevatedCount = riskItems.filter((r) => r.score >= 10).length;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              Risk Intelligence Center
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{plan.name}</span>
            <StatusBadge tone={compositeTone}>
              Engine: {financials.riskLevel} ({financials.overallRiskScore}/100)
            </StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Risk Intelligence Center
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Evaluates Financial, Operational, Market, Supply Chain, Demand, and Liquidity exposures
            directly from active venture assumptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={onResetRiskOverrides}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Sync to Engine</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onAskAdvisorAboutRisks}>
            <Bot className="h-3.5 w-3.5" />
            <span>Analyze Risks with AI</span>
          </Button>
        </div>
      </header>

      {/* Tier-1 Asymmetric Risk Posture & Severity Priority Split (7 / 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <LedgerCard variant="elevated" className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-1">
              <span className="nexora-label">Overall Model Risk Score</span>
              <p
                className={`text-2xl font-bold nexora-metric ${
                  compositeTone === 'danger'
                    ? 'text-[var(--color-danger)]'
                    : compositeTone === 'warning'
                      ? 'text-[var(--color-warning)]'
                      : 'text-[var(--color-positive)]'
                }`}
              >
                {avgCompositeScore}
                <span className="text-sm font-normal text-[var(--color-text-muted)]">/100</span>
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">
                Engine status: {financials.riskLevel} ({financials.overallRiskScore}/100)
              </p>
            </div>

            <div className="space-y-1 sm:border-l sm:border-[var(--color-border)] sm:pl-5">
              <span className="nexora-label">Highest Exposure Category</span>
              <p className="text-base font-bold text-[var(--color-text-primary)] leading-snug">
                {topRisk?.category ?? '—'}
              </p>
              {topRisk && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-mono-num font-semibold text-[var(--color-warning)]">
                    Score: {topRisk.score}/25
                  </span>
                  <StatusBadge tone={getRiskSeverityMeta(topRisk.score).tone}>
                    {getRiskSeverityMeta(topRisk.score).label}
                  </StatusBadge>
                </div>
              )}
            </div>

            <div className="space-y-1 sm:border-l sm:border-[var(--color-border)] sm:pl-5">
              <span className="nexora-label">Protected Cash Buffer</span>
              <p className="text-2xl font-bold nexora-metric text-[var(--color-analytical)]">
                {bufferSharePct}%
              </p>
              <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
                Reserve {formatEGP(plan.capitalAllocation.emergencyReserve)}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--color-border)] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--color-text-secondary)]">
                Matrix Coverage Across {riskItems.length} Categories
              </span>
              <span className="font-mono-num text-[var(--color-text-muted)]">
                {elevatedCount} elevated · {riskItems.length - elevatedCount} managed
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(4, avgCompositeScore))}%`,
                  backgroundColor:
                    compositeTone === 'danger'
                      ? 'var(--color-danger)'
                      : compositeTone === 'warning'
                        ? 'var(--color-warning)'
                        : 'var(--color-positive)',
                }}
              />
            </div>
          </div>
        </LedgerCard>

        {/* Ranked Priority Drivers Watchlist */}
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Priority Risk Drivers
            </h2>
            <span className="text-[11px] text-[var(--color-text-muted)]">Ranked by L×I</span>
          </div>

          {sortedRisks.length === 0 ? (
            <EmptyState
              title="No risk items available"
              description="Risk scores are derived automatically when a venture model is active."
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {sortedRisks.slice(0, 4).map((r) => {
                const sev = getRiskSeverityMeta(r.score);
                const active = selectedRisk?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRiskId(r.id)}
                    className={`w-full py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-left text-xs transition-colors cursor-pointer ${
                      active ? 'text-[var(--color-accent)]' : 'hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--color-text-primary)] truncate">
                        {r.category}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                        {r.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num font-bold text-[var(--color-text-primary)]">
                        {r.score}/25
                      </span>
                      <StatusBadge tone={sev.tone}>{sev.label}</StatusBadge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </LedgerCard>
      </section>

      {/* Tier-2 5x5 Matrix Heatmap & Category Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Interactive Risk Heatmap Matrix (5×5)
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Plot of Likelihood against Severity Impact; select a category node to inspect.
            </p>
          </div>
          <RiskMatrixHeatmap
            risks={riskItems}
            selectedRiskId={selectedRisk?.id ?? null}
            onSelectRisk={setSelectedRiskId}
          />
        </LedgerCard>

        <LedgerCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Risk Distribution Across 6 Categories
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Score threshold out of 25 maximum per operational dimension
            </p>
          </div>
          <RiskDistributionChart risks={riskItems} />
        </LedgerCard>
      </section>

      {/* Tier-3 Driver Calibration & Registry (5 / 7 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {selectedRisk && (
          <LedgerCard
            variant="elevated"
            className="lg:col-span-5 p-5 sm:p-6 space-y-4 border-[var(--color-accent-border)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="text-xs font-semibold text-[var(--color-analytical)]">
                  {selectedRisk.category}
                </span>
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {selectedRisk.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-sm font-bold text-[var(--color-text-primary)]">
                  {selectedRisk.score}/25
                </span>
                <StatusBadge tone={getRiskSeverityMeta(selectedRisk.score).tone}>
                  {getRiskSeverityMeta(selectedRisk.score).label}
                </StatusBadge>
              </div>
            </div>

            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {selectedRisk.description}
            </p>

            {/* Likelihood & Impact Sliders */}
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[var(--color-border)]">
              <div className="space-y-1.5">
                <label
                  htmlFor={`risk-likelihood-${selectedRisk.id}`}
                  className="nexora-label font-mono-num block"
                >
                  Likelihood: <strong className="text-[var(--color-text-primary)]">{selectedRisk.likelihood}/5</strong>
                </label>
                <input
                  id={`risk-likelihood-${selectedRisk.id}`}
                  type="range"
                  min={1}
                  max={5}
                  value={selectedRisk.likelihood}
                  onChange={(e) =>
                    onOverrideRiskScore(
                      selectedRisk.id,
                      Number(e.target.value),
                      selectedRisk.impact
                    )
                  }
                  className="nexora-slider"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor={`risk-impact-${selectedRisk.id}`}
                  className="nexora-label font-mono-num block"
                >
                  Impact: <strong className="text-[var(--color-text-primary)]">{selectedRisk.impact}/5</strong>
                </label>
                <input
                  id={`risk-impact-${selectedRisk.id}`}
                  type="range"
                  min={1}
                  max={5}
                  value={selectedRisk.impact}
                  onChange={(e) =>
                    onOverrideRiskScore(
                      selectedRisk.id,
                      selectedRisk.likelihood,
                      Number(e.target.value)
                    )
                  }
                  className="nexora-slider"
                />
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-[var(--color-border)] text-xs">
              <div className="space-y-1.5">
                <p className="font-semibold text-[var(--color-text-primary)]">
                  Affected Business Variables
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRisk.affectedVariables.map((v) => (
                    <StatusBadge key={v} tone="neutral">
                      {v}
                    </StatusBadge>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="font-semibold text-[var(--color-positive)]">
                  Mitigation Options
                </p>
                <ul className="list-disc list-inside space-y-1.5 text-[var(--color-text-secondary)] leading-relaxed">
                  {selectedRisk.mitigationOptions.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </LedgerCard>
        )}

        {/* Sorted Risk Category Register */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {sortedRisks.map((item) => {
            const active = item.id === selectedRisk?.id;
            const sev = getRiskSeverityMeta(item.score);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedRiskId(item.id)}
                className={`text-left rounded-[var(--radius-lg)] border p-4 space-y-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-subtle)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-primary)] hover:border-[var(--color-border-interactive)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-analytical)] truncate">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.category}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-mono-num font-bold ${
                        sev.tone === 'danger'
                          ? 'text-[var(--color-danger)]'
                          : sev.tone === 'warning'
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-positive)]'
                      }`}
                    >
                      {item.score}/25
                    </span>
                    <StatusBadge tone={sev.tone}>{sev.label}</StatusBadge>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  {item.title}
                </p>
                <p className="text-[11px] text-[var(--color-text-muted)] line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
                <p className="text-[10px] font-mono-num text-[var(--color-text-muted)] pt-0.5">
                  Likelihood {item.likelihood}/5 · Impact {item.impact}/5
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Scenario Stress Comparison */}
      {scenarioRiskBars.length > 0 && (
        <LedgerCard className="p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              Scenario Profitability vs. Stress Exposure
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Compares revenue capacity, expense baseline, and net outcome alongside model risk
              scores across saved scenarios.
            </p>
          </div>
          <ScenarioComparisonChart scenarios={scenarioRiskBars} />
        </LedgerCard>
      )}
    </div>
  );
};
