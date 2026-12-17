import React from 'react';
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
} from '../../types/nexora';
import { formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  Button,
  EmptyState,
  LedgerCard,
  MetricTooltip,
  StatusBadge,
} from '../common/UiPrimitives';
import {
  BusinessRadarChart,
  CapitalDonutChart,
  MonthlyProfitTrendChart,
  RevenueVsExpensesChart,
  RiskDistributionChart,
  ScenarioComparisonChart,
} from '../charts/EnterpriseCharts';

interface DashboardViewProps {
  plans: BusinessPlan[];
  activePlan: BusinessPlan;
  baselineFinancials: CalculatedFinancials;
  simulatedFinancials: CalculatedFinancials;
  riskItems: RiskItem[];
  activityLog: ActivityLogItem[];
  onNavigate: (section: NavSection) => void;
  onJumpToSimulatorTab: (
    tab: 'controls' | 'scenarios' | 'sensitivity' | 'montecarlo' | 'timeline'
  ) => void;
  onRunNovaStressDemo: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  plans,
  activePlan,
  baselineFinancials,
  simulatedFinancials,
  riskItems,
  activityLog,
  onNavigate,
  onJumpToSimulatorTab,
  onRunNovaStressDemo,
}) => {
  const totalInvestableCapital = plans.reduce((s, p) => s + p.availableCapital, 0);
  const previousScenario =
    activePlan.savedScenarios[activePlan.savedScenarios.length - 1] ??
    activePlan.savedScenarios[0];
  const prevProfit = previousScenario?.financials.netProfit ?? baselineFinancials.netProfit;
  const profitDiff = simulatedFinancials.netProfit - prevProfit;
  const revDiff =
    simulatedFinancials.monthlyRevenue -
    (previousScenario?.financials.monthlyRevenue ?? baselineFinancials.monthlyRevenue);

  const scenarioBars = activePlan.savedScenarios.slice(0, 4).map((s) => ({
    name: s.name.split('—')[0].trim(),
    revenue: s.financials.monthlyRevenue,
    expenses: s.financials.totalMonthlyExpenses,
    netProfit: s.financials.netProfit,
  }));

  const riskTone =
    simulatedFinancials.overallRiskScore >= 70
      ? 'danger'
      : simulatedFinancials.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  return (
    <div className="space-y-6">
      {/* Executive Editorial Command Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col xl:flex-row xl:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-medium text-[var(--color-text-secondary)]">
              Executive Command Center
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {activePlan.name}
            </span>
            {activePlan.isHypotheticalDemo && (
              <StatusBadge tone="analytical">Hypothetical Demo · EGP 50,000</StatusBadge>
            )}
          </div>
          <h1 className="nexora-display text-[var(--color-text-primary)]">
            Good evening. Let&apos;s build something intelligent.
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Your business decisions, modeled before reality.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="md" onClick={() => onNavigate('builder')}>
            <Plus className="h-3.5 w-3.5" />
            <span>Create New Business</span>
          </Button>
          <Button variant="secondary" size="md" onClick={() => onNavigate('simulator')}>
            <Cpu className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
            <span>Launch Simulation</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('advisor')}>
            <Bot className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Analyze My Business</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('reports')}>
            <FileBarChart2 className="h-3.5 w-3.5 text-[var(--color-positive)]" />
            <span>Financial Report</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onJumpToSimulatorTab('scenarios')}
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span>Compare Scenarios</span>
          </Button>
        </div>
      </header>

      {/* Tier-1 Asymmetric Financial Ledger Summary */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Primary Operating Ledger */}
        <LedgerCard variant="elevated" className="xl:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Revenue */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="nexora-label">Projected Monthly Revenue</span>
                <MetricTooltip text="Effective Selling Price multiplied by effective monthly units sold (capped by production capacity)." />
              </div>
              <p className="text-2xl sm:text-[1.75rem] font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
                {formatEGP(simulatedFinancials.monthlyRevenue)}
              </p>
              <div className="flex items-center gap-1.5 text-xs font-mono-num text-[var(--color-text-secondary)]">
                {revDiff >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-positive)] shrink-0" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 text-[var(--color-danger)] shrink-0" />
                )}
                <span>
                  {revDiff === 0
                    ? 'Matches baseline'
                    : `${formatEGP(revDiff, true)} vs prior scenario`}
                </span>
              </div>
            </div>

            {/* Net Profit */}
            <div className="space-y-1.5 min-w-0 sm:border-l sm:border-[var(--color-border)] sm:pl-6">
              <div className="flex items-center justify-between gap-2">
                <span className="nexora-label">Projected Net Profit</span>
                <MetricTooltip text="Monthly revenue minus variable COGS, fixed operating costs, and applicable taxes under the active simulation." />
              </div>
              <p
                className={`text-2xl sm:text-[1.75rem] font-bold nexora-metric whitespace-nowrap ${
                  simulatedFinancials.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }`}
              >
                {formatEGP(simulatedFinancials.netProfit, true)}
              </p>
              <p className="text-xs font-mono-num text-[var(--color-text-secondary)]">
                Margin {formatPercent(simulatedFinancials.profitMarginPct)} ·{' '}
                {formatEGP(profitDiff, true)} vs saved
              </p>
            </div>
          </div>

          {/* Secondary Hairline Ledger Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[var(--color-border)]">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="nexora-label">Break-Even Progress</span>
                <MetricTooltip text="Percentage of monthly break-even sales threshold achieved by current modeled volume." />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-lg font-bold nexora-metric text-[var(--color-text-primary)]">
                  {simulatedFinancials.breakEvenProgressPct.toFixed(0)}%
                </span>
                <span className="text-xs font-mono-num text-[var(--color-text-secondary)] whitespace-nowrap">
                  {simulatedFinancials.breakEvenUnits !== null
                    ? `${simulatedFinancials.effectiveSalesVolume} / ${simulatedFinancials.breakEvenUnits} ${activePlan.unitLabel}s`
                    : 'Unviable margin'}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${simulatedFinancials.breakEvenProgressPct}%`,
                    backgroundColor:
                      simulatedFinancials.breakEvenProgressPct >= 100
                        ? 'var(--color-positive)'
                        : 'var(--color-accent)',
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:border-l sm:border-[var(--color-border)] sm:pl-6">
              <div className="flex items-center justify-between gap-2">
                <span className="nexora-label">Total Investable Capital</span>
                <MetricTooltip text="Combined starting capital committed across your active portfolio models. Active venture buffer reflects unallocated startup capital." />
              </div>
              <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
                {formatEGP(totalInvestableCapital)}
              </p>
              <p className="text-xs font-mono-num text-[var(--color-text-secondary)]">
                Active {formatEGP(activePlan.availableCapital)} · Buffer{' '}
                <span
                  className={
                    simulatedFinancials.isOverBudget
                      ? 'text-[var(--color-danger)] font-semibold'
                      : 'text-[var(--color-positive)] font-semibold'
                  }
                >
                  {formatEGP(simulatedFinancials.remainingCapital)}
                </span>
              </p>
            </div>
          </div>
        </LedgerCard>

        {/* Portfolio & Risk Posture Rail */}
        <LedgerCard className="xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="nexora-label">Active Models</span>
                <MetricTooltip text="Total saved venture blueprints in your NEXORA workspace, including saved comparison scenarios." />
              </div>
              <p className="text-xl font-bold nexora-metric text-[var(--color-text-primary)]">
                {plans.length}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                {activePlan.savedScenarios.length} scenarios saved
              </p>
            </div>

            <div className="space-y-1 border-l border-[var(--color-border)] pl-4">
              <div className="flex items-center justify-between gap-1">
                <span className="nexora-label">Risk Score</span>
                <MetricTooltip text="Composite deterministic score (0–100, lower is safer) combining margin depth, capital buffer, capacity stress, and supplier exposure." />
              </div>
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
                  {simulatedFinancials.overallRiskScore}
                  <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
                </span>
                <StatusBadge tone={riskTone}>{simulatedFinancials.riskLevel} Risk</StatusBadge>
              </div>
              <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                Cap. Util {simulatedFinancials.capacityUtilizationPct.toFixed(0)}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--color-border)] text-xs">
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">Monthly Cash</span>
              <p className="font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                {formatEGP(simulatedFinancials.monthlyCashFlow, true)}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">Gross Margin</span>
              <p className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {formatPercent(simulatedFinancials.grossMarginPct)}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">Annual ROI</span>
              <p className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {formatPercent(simulatedFinancials.roiAnnualPct)}
              </p>
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-4 w-4 text-[var(--color-warning)] shrink-0" />
              <span className="text-xs text-[var(--color-text-secondary)]">
                Supply-chain resilience check
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={onRunNovaStressDemo}>
              Test +20% raw shock →
            </Button>
          </div>
        </LedgerCard>
      </section>

      {/* Tier-2 Asymmetric Time-Series Charts (7 / 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                1. Revenue vs. Expenses (12-Month Model)
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Projected monthly cash inflows versus total operating outlays
              </p>
            </div>
            <StatusBadge tone="neutral">12M Horizon</StatusBadge>
          </div>
          <RevenueVsExpensesChart projection={simulatedFinancials.twelveMonthProjection} />
        </LedgerCard>

        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              2. Monthly Profit Trend
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Compounded net profit curve across active demand assumptions
            </p>
          </div>
          <MonthlyProfitTrendChart projection={simulatedFinancials.twelveMonthProjection} />
        </LedgerCard>
      </section>

      {/* Tier-3 Capital & Scenario Ledger (5 / 7) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              3. Capital Allocation Donut
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Deployment across assets, inventory, operations, and buffer
            </p>
          </div>
          <CapitalDonutChart
            allocation={activePlan.capitalAllocation}
            availableCapital={activePlan.availableCapital}
          />
        </LedgerCard>

        <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                6. Scenario Comparison Overview
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Side-by-side revenue, cost, and net profit across saved regimes
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onJumpToSimulatorTab('scenarios')}
            >
              Compare All Scenarios →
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
              4. Business Performance Radar
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Balanced efficiency scorecard out of 100
            </p>
          </div>
          <BusinessRadarChart
            financials={simulatedFinancials}
            planCapital={activePlan.availableCapital}
            reserve={activePlan.capitalAllocation.emergencyReserve}
          />
        </LedgerCard>

        <LedgerCard className="xl:col-span-4 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              5. Risk Distribution
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('risk')}>
              Open Risk Center →
            </Button>
          </div>
          <RiskDistributionChart risks={riskItems} />
        </LedgerCard>

        <LedgerCard className="md:col-span-2 xl:col-span-4 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="nexora-section-title text-[var(--color-text-primary)] inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--color-accent)]" />
              <span>Recent Activity</span>
            </h2>
            <span className="text-[11px] text-[var(--color-text-muted)]">Audit trail</span>
          </div>

          {activityLog.length === 0 ? (
            <EmptyState
              title="No activity logged"
              description="Simulation runs, stress tests, and saved scenarios appear here."
              icon={<Activity className="h-4 w-4" />}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {activityLog.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-[var(--color-text-primary)] truncate">
                      {item.title}
                    </p>
                    <p className="text-[var(--color-text-secondary)] leading-snug line-clamp-2">
                      {item.detail}
                    </p>
                  </div>
                  <span className="font-mono-num text-[11px] text-[var(--color-text-muted)] whitespace-nowrap shrink-0 pt-0.5">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </LedgerCard>
      </section>
    </div>
  );
};
