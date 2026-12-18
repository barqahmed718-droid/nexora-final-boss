import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, RotateCcw, Bot } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  RiskItem,
} from '../../types/nexora';
import { formatEGP } from '../../engine/financialEngine';
import {
  Button,
  DataOriginBadge,
  EmptyState,
  IncompleteFinancialsCard,
  LedgerCard,
  StatusBadge,
  UnverifiedReviewBanner,
  type StatusTone,
} from '../common/UiPrimitives';
import {
  RiskCategoryRadarChart,
  RiskDistributionChart,
  RiskMatrixHeatmap,
  RiskScoreArcGauge,
  ScenarioComparisonChart,
} from '../charts/EnterpriseCharts';
import {
  formatInteger,
  formatPercentValue,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
  getRiskSeverityMeta,
  translateRiskLevel,
} from '../../i18n';

interface RiskAnalysisViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  riskItems: RiskItem[];
  hasManualOverrides?: boolean;
  onOverrideRiskScore: (riskId: string, likelihood: number, impact: number) => void;
  onResetRiskOverrides: () => void;
  onAskAdvisorAboutRisks: () => void;
  onOpenBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

export const RiskAnalysisView: React.FC<RiskAnalysisViewProps> = ({
  plan,
  financials,
  riskItems,
  hasManualOverrides = false,
  onOverrideRiskScore,
  onResetRiskOverrides,
  onAskAdvisorAboutRisks,
  onOpenBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  const planMeta = getLocalizedPlanMeta(plan, t);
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

  const unifiedRiskScore = financials.overallRiskScore;

  const riskTone: StatusTone =
    unifiedRiskScore >= 70
      ? 'danger'
      : unifiedRiskScore >= 48
        ? 'warning'
        : 'positive';

  const bufferSharePct =
    plan.availableCapital > 0
      ? formatPercentValue(
          (plan.capitalAllocation.emergencyReserve / plan.availableCapital) * 100
        )
      : formatPercentValue(0);

  const scenarioRiskBars = plan.savedScenarios.slice(0, 4).map((s) => ({
    name: t('risk.scenarioRiskLabel', {
      name: getLocalizedScenarioText(s, t).name,
      score: s.financials.overallRiskScore,
    }),
    revenue: s.financials.monthlyRevenue,
    expenses: s.financials.totalMonthlyOutflows,
    netProfit: s.financials.netProfit,
  }));

  const elevatedCount = riskItems.filter((r) => r.score >= 10).length;
  const riskLevelText = translateRiskLevel(financials.riskLevel, t);

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('risk.breadcrumb')}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{planMeta.name}</span>
            <DataOriginBadge
              origin={financials.completeness.dataOrigin}
              isDemo={plan.isHypotheticalDemo}
            />
            {financials.completeness.canComputeFullProfitability && (
              <StatusBadge tone={riskTone}>
                {t('risk.engineBadge', {
                  level: riskLevelText,
                  score: unifiedRiskScore,
                })}
              </StatusBadge>
            )}
            {hasManualOverrides && (
              <StatusBadge tone="accent">{t('risk.manualOverrideBadge')}</StatusBadge>
            )}
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('risk.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('risk.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={onResetRiskOverrides}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('risk.syncEngine')}</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onAskAdvisorAboutRisks}>
            <Bot className="h-3.5 w-3.5" />
            <span>{t('risk.analyzeAi')}</span>
          </Button>
        </div>
      </header>

      <UnverifiedReviewBanner
        completeness={financials.completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={onOpenBuilder}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {!financials.completeness.canComputeFullProfitability ? (
        <IncompleteFinancialsCard
          missingFields={financials.completeness.missingFields}
          providedCount={financials.completeness.providedRequiredCount}
          totalCount={financials.completeness.totalRequiredCount}
          onOpenBuilder={onOpenBuilder}
        />
      ) : (
        <>
      {/* Tier-1 Asymmetric Risk Posture & Severity Priority Split (7 / 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <LedgerCard variant="elevated" className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
            <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2">
              <div className="space-y-1">
                <span className="nexora-label">{t('risk.overallScore')}</span>
                <p
                  className={`text-2xl font-bold nexora-metric ${
                    riskTone === 'danger'
                      ? 'text-[var(--color-danger)]'
                      : riskTone === 'warning'
                        ? 'text-[var(--color-warning)]'
                        : 'text-[var(--color-positive)]'
                  }`}
                >
                  {formatInteger(unifiedRiskScore)}
                  <span className="text-sm font-normal text-[var(--color-text-muted)]">/100</span>
                </p>
                <p className="text-[11px] text-[var(--color-text-secondary)]">
                  {t('risk.engineStatus', {
                    level: riskLevelText,
                    score: unifiedRiskScore,
                  })}
                </p>
              </div>
              <RiskScoreArcGauge score={unifiedRiskScore} label={riskLevelText} />
            </div>

            <div className="space-y-1 sm:border-s sm:border-[var(--color-border)] sm:ps-5">
              <span className="nexora-label">{t('risk.highestExposure')}</span>
              <p className="text-base font-bold text-[var(--color-text-primary)] leading-snug">
                {topRisk?.category ?? '—'}
              </p>
              {topRisk && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-mono-num font-semibold text-[var(--color-warning)]">
                    {t('risk.scoreLabel', { score: topRisk.score })}
                  </span>
                  <StatusBadge tone={getRiskSeverityMeta(topRisk.score, t).tone}>
                    {getRiskSeverityMeta(topRisk.score, t).label}
                  </StatusBadge>
                </div>
              )}
            </div>

            <div className="space-y-1 sm:border-s sm:border-[var(--color-border)] sm:ps-5">
              <span className="nexora-label">{t('risk.protectedBuffer')}</span>
              <p className="text-2xl font-bold nexora-metric text-[var(--color-analytical)]">
                {bufferSharePct}
              </p>
              <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
                {t('risk.reserveLine', {
                  amount: formatEGP(plan.capitalAllocation.emergencyReserve),
                })}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--color-border)] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--color-text-secondary)]">
                {t('risk.matrixCoverage', { count: riskItems.length })}
              </span>
              <span className="font-mono-num text-[var(--color-text-muted)]">
                {t('risk.coverageRatio', {
                  elevated: elevatedCount,
                  managed: riskItems.length - elevatedCount,
                })}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(4, unifiedRiskScore))}%`,
                  backgroundColor:
                    riskTone === 'danger'
                      ? 'var(--color-danger)'
                      : riskTone === 'warning'
                        ? 'var(--color-warning)'
                        : 'var(--color-positive)',
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {t('risk.computedUnifiedNote')}
            </p>
          </div>
        </LedgerCard>

        {/* Ranked Priority Drivers Watchlist */}
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('risk.priorityDrivers')}
            </h2>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('risk.rankedByLi')}
            </span>
          </div>

          {sortedRisks.length === 0 ? (
            <EmptyState
              title={t('risk.emptyTitle')}
              description={t('risk.emptyDesc')}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {sortedRisks.slice(0, 4).map((r) => {
                const sev = getRiskSeverityMeta(r.score, t);
                const active = selectedRisk?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRiskId(r.id)}
                    className={`w-full py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-start text-xs transition-colors cursor-pointer ${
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
                        {formatInteger(r.score)}/25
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

      {/* Tier-2 5x5 Matrix Heatmap, 6-Axis Exposure Radar & Category Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-4 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('risk.radarTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('risk.radarSub')}
            </p>
          </div>
          <RiskCategoryRadarChart
            risks={riskItems}
            selectedRiskId={selectedRisk?.id ?? null}
            onSelectRisk={setSelectedRiskId}
          />
        </LedgerCard>

        <LedgerCard className="lg:col-span-4 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('risk.heatmapTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('risk.heatmapSub')}
            </p>
          </div>
          <RiskMatrixHeatmap
            risks={riskItems}
            selectedRiskId={selectedRisk?.id ?? null}
            onSelectRisk={setSelectedRiskId}
          />
        </LedgerCard>

        <LedgerCard className="lg:col-span-4 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('risk.distTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('risk.distSub')}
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
                  {formatInteger(selectedRisk.score)}/25
                </span>
                <StatusBadge tone={getRiskSeverityMeta(selectedRisk.score, t).tone}>
                  {getRiskSeverityMeta(selectedRisk.score, t).label}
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
                  {t('risk.likelihoodLabel')}{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {selectedRisk.likelihood}/5
                  </strong>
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
                  {t('risk.impactLabel')}{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {selectedRisk.impact}/5
                  </strong>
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
                  {t('risk.affectedVars')}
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
                  {t('risk.mitigationOptions')}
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
            const sev = getRiskSeverityMeta(item.score, t);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedRiskId(item.id)}
                className={`text-start rounded-[var(--radius-lg)] border p-4 space-y-2 transition-colors cursor-pointer ${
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
                      {formatInteger(item.score)}/25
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
                  {t('risk.cardLikelihoodImpact', {
                    lik: item.likelihood,
                    imp: item.impact,
                  })}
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
              {t('risk.stressChartTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {t('risk.stressChartSub')}
            </p>
          </div>
          <ScenarioComparisonChart scenarios={scenarioRiskBars} />
        </LedgerCard>
      )}
        </>
      )}
    </div>
  );
};
