import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Cpu,
  Bot,
  FileBarChart2,
  GitCompare,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
  Clock,
  Activity,
} from 'lucide-react';
import type {
  ActivityLogItem,
  BusinessPlan,
  CalculatedFinancials,
  NavSection,
  RiskItem,
  ScenarioMode,
} from '../../types/nexora';
import { formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  formatInteger,
  formatPercentValue,
  formatTimeValue,
  getLocalizedActivity,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
  translateBusinessType,
  translateRiskLevel,
  translateScenarioMode,
} from '../../i18n';
import { resolveVentureImage } from '../../lib/ventureAssets';
import {
  Button,
  DataOriginBadge,
  DirectionalArrow,
  EmptyState,
  IncompleteFinancialsCard,
  LedgerCard,
  MetricTooltip,
  MetricTracePopover,
  StatusBadge,
  UnverifiedReviewBanner,
  VentureImage,
} from '../common/UiPrimitives';
import {
  BusinessRadarChart,
  CapitalDonutChart,
  MiniRevenueSparkBars,
  MonthlyProfitTrendChart,
  RevenueVsExpensesChart,
  RiskDistributionChart,
  ScenarioComparisonChart,
} from '../charts/EnterpriseCharts';

interface DashboardViewProps {
  plans: BusinessPlan[];
  activePlan: BusinessPlan;
  scenarioMode: ScenarioMode;
  baselineFinancials: CalculatedFinancials;
  simulatedFinancials: CalculatedFinancials;
  riskItems: RiskItem[];
  activityLog: ActivityLogItem[];
  onNavigate: (section: NavSection) => void;
  onJumpToSimulatorTab: (
    tab: 'controls' | 'scenarios' | 'sensitivity' | 'montecarlo' | 'timeline'
  ) => void;
  onRunNovaStressDemo: () => void;
  onEditBusiness?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  plans,
  activePlan,
  scenarioMode,
  baselineFinancials,
  simulatedFinancials,
  riskItems,
  activityLog,
  onNavigate,
  onJumpToSimulatorTab,
  onRunNovaStressDemo,
  onEditBusiness,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  const planMeta = getLocalizedPlanMeta(activePlan, t);
  const completeness = simulatedFinancials.completeness;
  const traces = completeness.metricTraces;
  const capitalMissingFields = completeness.missingFields.filter(
    (f) => f === 'availableCapital' || f.startsWith('cap.')
  );
  const operatingMissingFields = completeness.missingFields.filter((f) => f.startsWith('var.'));
  const totalInvestableCapital = activePlan.availableCapital;
  const profitDiff = simulatedFinancials.netProfit - baselineFinancials.netProfit;
  const revDiff = simulatedFinancials.monthlyRevenue - baselineFinancials.monthlyRevenue;

  const scenarioBars = activePlan.savedScenarios.slice(0, 4).map((s) => ({
    name: getLocalizedScenarioText(s, t).name.split('—')[0].trim(),
    revenue: s.financials.monthlyRevenue,
    expenses: s.financials.totalMonthlyOutflows,
    netProfit: s.financials.netProfit,
  }));

  const riskTone =
    simulatedFinancials.overallRiskScore >= 70
      ? 'danger'
      : simulatedFinancials.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  const heroImage = resolveVentureImage({
    industry: activePlan.industry,
    sector: activePlan.sector,
    title: activePlan.name,
    businessType: activePlan.businessType,
  });

  const sparkValues = simulatedFinancials.twelveMonthProjection
    .slice(0, 8)
    .map((pt) => pt.revenue);

  return (
    <div className="space-y-6">
      {/* Executive Command Header */}
      <header className="pb-4 border-b border-[var(--color-border)] flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-accent-soft)]">
              {t('dashboard.breadcrumb')}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {planMeta.name}
            </span>
            {activePlan.isHypotheticalDemo && (
              <StatusBadge tone="accent">
                {t('dashboard.demoBadge', {
                  amount: formatEGP(activePlan.availableCapital),
                })}
              </StatusBadge>
            )}
          </div>
          <h1 className="nexora-display text-[var(--color-text-primary)]">
            {t('dashboard.heroTitle')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('dashboard.heroSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="primary" size="md" onClick={() => onNavigate('builder')}>
            <Plus className="h-3.5 w-3.5" />
            <span>{t('dashboard.ctaCreate')}</span>
          </Button>
          <Button variant="secondary" size="md" onClick={() => onNavigate('simulator')}>
            <Cpu className="h-3.5 w-3.5 text-[var(--color-accent-soft)]" />
            <span>{t('dashboard.ctaSimulate')}</span>
          </Button>
        </div>
      </header>

      <UnverifiedReviewBanner
        completeness={completeness}
        isDemo={activePlan.isHypotheticalDemo}
        onEditInBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {/* Luxury Active Venture Showcase + Quick Actions */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <LedgerCard
          variant="elevated"
          className="xl:col-span-7 overflow-hidden group relative flex flex-col sm:flex-row items-stretch justify-between"
        >
          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4 relative z-10 min-w-0">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="accent">{t('businesses.activeModel')}</StatusBadge>
                <DataOriginBadge
                  origin={completeness.dataOrigin}
                  isDemo={activePlan.isHypotheticalDemo}
                  isForecast={scenarioMode !== 'baseline'}
                />
                {scenarioMode !== 'baseline' && (
                  <StatusBadge tone="analytical">
                    {t('dashboard.scenarioActiveBadge', {
                      mode: translateScenarioMode(scenarioMode, t),
                    })}
                  </StatusBadge>
                )}
                <span className="text-xs text-[var(--color-text-muted)]">
                  {planMeta.industry} · {translateBusinessType(activePlan.businessType, t)} ·{' '}
                  {planMeta.location}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[var(--color-text-primary)] truncate">
                {planMeta.name}
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 leading-relaxed">
                {planMeta.conceptSummary}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--color-border)]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="nexora-label">{t('dashboard.capitalTitle')}</span>
                  <MetricTracePopover trace={traces.totalStartupCost} fallbackText={t('dashboard.capitalTooltip')} />
                </div>
                <p className="text-lg sm:text-xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
                  {completeness.canComputeCapital
                    ? formatEGP(totalInvestableCapital)
                    : t('common.provenance.incompleteShort')}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <DataOriginBadge
                    origin={traces.totalStartupCost.origin}
                    isDemo={activePlan.isHypotheticalDemo}
                  />
                </div>
                {completeness.canComputeCapital && (
                  <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)]">
                    {t('dashboard.activeAndBuffer', {
                      active: formatEGP(activePlan.availableCapital),
                      outlays: formatEGP(simulatedFinancials.upfrontOutlays),
                    })}{' '}
                    <span
                      className={
                        simulatedFinancials.isOverBudget
                          ? 'text-[var(--color-danger)] font-semibold'
                          : 'text-[var(--color-positive)] font-semibold'
                      }
                    >
                      {formatEGP(simulatedFinancials.openingCash)}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1 border-s border-[var(--color-border)] ps-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="nexora-label">{t('dashboard.netProfitTitle')}</span>
                  <MetricTracePopover
                    trace={traces.netProfit}
                    fallbackText={t('dashboard.netProfitTooltip')}
                  />
                </div>
                <p
                  className={`text-lg sm:text-xl font-bold nexora-metric whitespace-nowrap ${
                    !completeness.canComputeFullProfitability
                      ? 'text-[var(--color-text-muted)]'
                      : simulatedFinancials.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                  }`}
                >
                  {completeness.canComputeFullProfitability
                    ? formatEGP(simulatedFinancials.netProfit, true)
                    : t('common.provenance.incompleteShort')}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <DataOriginBadge
                    origin={traces.netProfit.origin}
                    isDemo={activePlan.isHypotheticalDemo}
                    isForecast={scenarioMode !== 'baseline'}
                  />
                </div>
                {completeness.canComputeFullProfitability ? (
                  <>
                    <p className="text-[11px] font-mono-num text-[var(--color-text-secondary)] truncate">
                      {t('dashboard.marginLine', {
                        margin: formatPercent(simulatedFinancials.profitMarginPct),
                        delta: profitDiff === 0 ? '±0' : formatEGP(profitDiff, true),
                      })}
                    </p>
                    <p className="text-[10px] font-mono-num text-[var(--color-text-muted)] truncate">
                      {t('dashboard.outflowsLine', {
                        costs: formatEGP(simulatedFinancials.totalMonthlyOutflows),
                        opCost: formatEGP(simulatedFinancials.totalMonthlyExpenses),
                      })}
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {t('common.provenance.incompleteShort')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="sm:w-52 md:w-60 h-44 sm:h-auto relative shrink-0">
            <VentureImage
              src={heroImage}
              alt={planMeta.name}
              className="h-full w-full"
              overlayClassName="bg-gradient-to-t sm:ltr:bg-gradient-to-r sm:rtl:bg-gradient-to-l from-[#FFFFFF] dark:from-[#1A0810] via-[#FFFFFF]/30 dark:via-[#1A0810]/35 to-transparent"
            />
          </div>
        </LedgerCard>

        {/* Quick Actions Stack + Projected Revenue Spark Card */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <LedgerCard className="p-4 sm:p-5 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              {t('dashboard.quickActionsLabel')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                {
                  label: t('dashboard.ctaSimulate'),
                  icon: Cpu,
                  tone: 'text-[var(--color-accent-soft)]',
                  onClick: () => onNavigate('simulator'),
                },
                {
                  label: t('dashboard.ctaAdvisor'),
                  icon: Bot,
                  tone: 'text-[var(--chart-series-2)]',
                  onClick: () => onNavigate('advisor'),
                },
                {
                  label: t('dashboard.ctaReport'),
                  icon: FileBarChart2,
                  tone: 'text-[var(--color-positive)]',
                  onClick: () => onNavigate('reports'),
                },
                {
                  label: t('dashboard.ctaCompare'),
                  icon: GitCompare,
                  tone: 'text-[var(--color-gold)]',
                  onClick: () => onJumpToSimulatorTab('scenarios'),
                },
              ].map((qa) => {
                const Icon = qa.icon;
                return (
                  <button
                    key={qa.label}
                    type="button"
                    onClick={qa.onClick}
                    className="flex items-center justify-between gap-2.5 min-h-[42px] px-3 py-2 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)] hover:border-[var(--color-accent-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text-primary)] transition-all cursor-pointer group"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span className="h-7 w-7 rounded-[var(--radius-sm)] bg-[var(--color-accent-subtle)] border border-[var(--color-border-interactive)] flex items-center justify-center shrink-0">
                        <Icon className={`h-3.5 w-3.5 ${qa.tone}`} />
                      </span>
                      <span className="truncate">{qa.label}</span>
                    </span>
                    <DirectionalArrow className="h-3.5 w-3.5 text-[var(--color-text-muted)] group-hover:text-[var(--color-accent-soft)] shrink-0" />
                  </button>
                );
              })}
            </div>
          </LedgerCard>

          {/* Projected Revenue + Sparkline Bars */}
          <LedgerCard variant="elevated" className="p-4 sm:p-5 flex items-center justify-between gap-4 flex-1">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="nexora-label">{t('dashboard.revTitle')}</span>
                <MetricTracePopover
                  trace={traces.monthlyRevenue}
                  fallbackText={t('dashboard.revTooltip')}
                />
                <DataOriginBadge
                  origin={traces.monthlyRevenue.origin}
                  isDemo={activePlan.isHypotheticalDemo}
                  isForecast={scenarioMode !== 'baseline'}
                />
              </div>
              <p className="text-2xl font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
                {completeness.canComputeRevenue
                  ? formatEGP(simulatedFinancials.monthlyRevenue)
                  : t('common.provenance.incompleteShort')}
              </p>
              {completeness.canComputeRevenue ? (
                <div className="flex items-center gap-1.5 text-xs font-mono-num text-[var(--color-text-secondary)]">
                  {revDiff >= 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-positive)] shrink-0" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5 text-[var(--color-danger)] shrink-0" />
                  )}
                  <span className="truncate">
                    {revDiff === 0
                      ? t('dashboard.matchesBaseline')
                      : t('dashboard.vsPriorScenario', {
                          delta: formatEGP(revDiff, true),
                        })}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t('common.provenance.completenessBadge', {
                    provided: completeness.providedRequiredCount,
                    total: completeness.totalRequiredCount,
                  })}
                </p>
              )}
            </div>

            {completeness.canComputeProjections && sparkValues.length > 0 && (
              <MiniRevenueSparkBars values={sparkValues} className="w-28 shrink-0" />
            )}
          </LedgerCard>
        </div>
      </section>

      {/* Tier-1 Operational Metrics & Risk Posture Strip */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <LedgerCard className="xl:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="nexora-label">{t('dashboard.breakEvenTitle')}</span>
              <div className="flex items-center gap-1.5">
                <DataOriginBadge
                  origin={traces.breakEvenUnits.origin}
                  isDemo={activePlan.isHypotheticalDemo}
                  isForecast={scenarioMode !== 'baseline'}
                />
                <MetricTracePopover
                  trace={traces.breakEvenUnits}
                  fallbackText={t('dashboard.breakEvenTooltip')}
                />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xl font-bold nexora-metric text-[var(--color-text-primary)]">
                {completeness.canComputeFullProfitability
                  ? formatPercentValue(simulatedFinancials.breakEvenProgressPct, false, 0)
                  : t('common.provenance.incompleteShort')}
              </span>
              <span className="text-xs font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                {!completeness.canComputeFullProfitability
                  ? t('common.provenance.incompleteShort')
                  : simulatedFinancials.breakEvenUnits !== null
                    ? t('dashboard.breakEvenRatio', {
                        vol: formatInteger(simulatedFinancials.effectiveSalesVolume),
                        target: formatInteger(simulatedFinancials.breakEvenUnits),
                        unit: planMeta.unitLabel,
                      })
                    : t('dashboard.unviableMargin')}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${
                    completeness.canComputeFullProfitability
                      ? simulatedFinancials.breakEvenProgressPct
                      : 0
                  }%`,
                  background:
                    simulatedFinancials.breakEvenProgressPct >= 100
                      ? 'linear-gradient(90deg, #16A34A, #34D399)'
                      : 'linear-gradient(90deg, #E11D5B, #FB719A)',
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[var(--color-border)] text-xs">
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {t('dashboard.monthlyCash')}
              </span>
              <p className="font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap mt-0.5">
                {completeness.canComputeFullProfitability
                  ? formatEGP(simulatedFinancials.monthlyCashFlow, true)
                  : t('common.provenance.incompleteShort')}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {t('dashboard.grossMargin')}
              </span>
              <p className="font-mono-num font-semibold text-[var(--chart-series-2)] mt-0.5">
                {completeness.canComputeUnitEconomics && completeness.canComputeRevenue
                  ? formatPercent(simulatedFinancials.grossMarginPct)
                  : t('common.provenance.incompleteShort')}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {t('dashboard.annualRoi')}
              </span>
              <p className="font-mono-num font-semibold text-[var(--color-positive)] mt-0.5">
                {completeness.canComputeFullProfitability && completeness.canComputeCapital
                  ? formatPercent(simulatedFinancials.roiAnnualPct)
                  : t('common.provenance.incompleteShort')}
              </p>
            </div>
          </div>
        </LedgerCard>

        <LedgerCard className="xl:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="nexora-label">{t('dashboard.activeModels')}</span>
                <MetricTooltip text={t('dashboard.activeModelsTooltip')} />
              </div>
              <p className="text-xl font-bold nexora-metric text-[var(--color-text-primary)]">
                {formatInteger(plans.length)}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                {t('common.units.scenariosSaved', {
                  count: activePlan.savedScenarios.length,
                })}
              </p>
            </div>

            <div className="space-y-1 border-s border-[var(--color-border)] ps-4">
              <div className="flex items-center justify-between gap-1">
                <span className="nexora-label">{t('dashboard.riskScore')}</span>
                <MetricTracePopover
                  trace={traces.overallRiskScore}
                  fallbackText={t('dashboard.riskScoreTooltip')}
                />
              </div>
              {completeness.canComputeFullProfitability ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xl font-bold nexora-metric ${
                        riskTone === 'danger'
                          ? 'text-[var(--color-danger)]'
                          : riskTone === 'warning'
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-positive)]'
                      }`}
                    >
                      {formatInteger(simulatedFinancials.overallRiskScore)}
                      <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
                    </span>
                    <StatusBadge tone={riskTone}>
                      {t('dashboard.riskBadge', {
                        level: translateRiskLevel(simulatedFinancials.riskLevel, t),
                      })}
                    </StatusBadge>
                  </div>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {activePlan.baselineVariables.productionCapacity > 0
                      ? t('dashboard.capUtilLine', {
                          pct: simulatedFinancials.capacityUtilizationPct.toFixed(0),
                        })
                      : t('common.provenance.missing')}
                  </p>
                </>
              ) : (
                <div className="space-y-1 pt-0.5">
                  <p className="text-base font-bold nexora-metric text-[var(--color-text-muted)]">
                    {t('common.provenance.incompleteShort')}
                  </p>
                  <DataOriginBadge origin="incomplete" />
                </div>
              )}
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/90 border border-[var(--color-border)] p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-4 w-4 text-[var(--color-warning)] shrink-0" />
              <span className="text-xs text-[var(--color-text-secondary)]">
                {completeness.canComputeFullProfitability
                  ? t('dashboard.supplyCheck')
                  : t('common.provenance.incompleteBody')}
              </span>
            </div>
            {completeness.canComputeFullProfitability ? (
              <Button variant="secondary" size="sm" onClick={onRunNovaStressDemo}>
                <span>{t('dashboard.testRawShock')}</span>
                <DirectionalArrow className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={onEditBusiness ?? (() => onNavigate('builder'))}
              >
                <span>{t('common.provenance.completeInBuilder')}</span>
                <DirectionalArrow className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </LedgerCard>
      </section>

      {/* Tier-2 Asymmetric Time-Series Charts (7 / 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('dashboard.chart1Title')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('dashboard.chart1Sub')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <DataOriginBadge
                origin={completeness.dataOrigin}
                isDemo={activePlan.isHypotheticalDemo}
                isForecast={completeness.canComputeProjections}
              />
              <StatusBadge tone="neutral">{t('dashboard.horizon12m')}</StatusBadge>
            </div>
          </div>
          {completeness.canComputeProjections && simulatedFinancials.twelveMonthProjection.length > 0 ? (
            <RevenueVsExpensesChart projection={simulatedFinancials.twelveMonthProjection} />
          ) : (
            <IncompleteFinancialsCard
              missingFields={completeness.missingFields}
              providedCount={completeness.providedRequiredCount}
              totalCount={completeness.totalRequiredCount}
              onOpenBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
            />
          )}
        </LedgerCard>

        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('dashboard.chart2Title')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('dashboard.chart2Sub')}
              </p>
            </div>
            <DataOriginBadge
              origin={completeness.dataOrigin}
              isDemo={activePlan.isHypotheticalDemo}
              isForecast={completeness.canComputeProjections}
            />
          </div>
          {completeness.canComputeProjections && simulatedFinancials.twelveMonthProjection.length > 0 ? (
            <MonthlyProfitTrendChart projection={simulatedFinancials.twelveMonthProjection} />
          ) : (
            <IncompleteFinancialsCard
              missingFields={completeness.missingFields}
              onOpenBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
            />
          )}
        </LedgerCard>
      </section>

      {/* Tier-3 Capital & Scenario Ledger (5 / 7) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('dashboard.chart3Title')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('dashboard.chart3Sub')}
              </p>
            </div>
            <DataOriginBadge
              origin={traces.totalStartupCost.origin}
              isDemo={activePlan.isHypotheticalDemo}
            />
          </div>
          {completeness.canComputeCapital ? (
            <CapitalDonutChart
              allocation={activePlan.capitalAllocation}
              availableCapital={activePlan.availableCapital}
            />
          ) : (
            <IncompleteFinancialsCard
              missingFields={capitalMissingFields}
              onOpenBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
            />
          )}
        </LedgerCard>

        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('dashboard.chart6Title')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('dashboard.chart6Sub')}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onJumpToSimulatorTab('scenarios')}
            >
              <span>{t('dashboard.compareAllScenarios')}</span>
              <DirectionalArrow className="h-3.5 w-3.5" />
            </Button>
          </div>
          <ScenarioComparisonChart scenarios={scenarioBars} />
        </LedgerCard>
      </section>

      {/* Tier-4 Diagnostics, Risk Profile & Activity Audit (4 / 4 / 4) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5">
        <LedgerCard className="xl:col-span-4 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('dashboard.chart4Title')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('dashboard.chart4Sub')}
            </p>
          </div>
          {completeness.canComputeFullProfitability ? (
            <BusinessRadarChart
              financials={simulatedFinancials}
              planCapital={activePlan.availableCapital}
              reserve={activePlan.capitalAllocation.emergencyReserve}
            />
          ) : (
            <IncompleteFinancialsCard
              missingFields={completeness.missingFields}
              onOpenBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
            />
          )}
        </LedgerCard>

        <LedgerCard className="xl:col-span-4 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('dashboard.chart5Title')}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('risk')}>
              <span>{t('dashboard.openRiskCenter')}</span>
              <DirectionalArrow className="h-3.5 w-3.5" />
            </Button>
          </div>
          {completeness.canComputeFullProfitability ? (
            <RiskDistributionChart risks={riskItems} />
          ) : (
            <IncompleteFinancialsCard
              missingFields={operatingMissingFields}
              onOpenBuilder={onEditBusiness ?? (() => onNavigate('builder'))}
            />
          )}
        </LedgerCard>

        <LedgerCard className="md:col-span-2 xl:col-span-4 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)] inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--color-accent-soft)]" />
              <span>{t('dashboard.recentActivity')}</span>
            </h2>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('dashboard.auditTrail')}
            </span>
          </div>

          {activityLog.length === 0 ? (
            <EmptyState
              title={t('dashboard.noActivityTitle')}
              description={t('dashboard.noActivityDesc')}
              icon={<Activity className="h-4 w-4" />}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {activityLog.slice(0, 6).map((item) => {
                const localized = getLocalizedActivity(item, t);
                return (
                  <div
                    key={item.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-[var(--color-text-primary)] truncate">
                        {localized.title}
                      </p>
                      <p className="text-[var(--color-text-secondary)] leading-snug line-clamp-2">
                        {localized.detail}
                      </p>
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--color-text-muted)] whitespace-nowrap shrink-0 pt-0.5">
                      {formatTimeValue(item.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </LedgerCard>
      </section>
    </div>
  );
};
