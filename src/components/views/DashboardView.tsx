import React from 'react';
import {
  Plus,
  Cpu,
  Bot,
  FileBarChart2,
  GitCompare,
  Wallet,
  Briefcase,
  TrendingUp,
  Target,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
} from 'lucide-react';
import type {
  ActivityLogItem,
  BusinessPlan,
  CalculatedFinancials,
  NavSection,
  RiskItem,
} from '../../types/nexora';
import { formatEGP, formatPercent } from '../../engine/financialEngine';
import { MetricTooltip } from '../common/UiPrimitives';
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
  onJumpToSimulatorTab: (tab: 'controls' | 'scenarios' | 'sensitivity' | 'montecarlo' | 'timeline') => void;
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

  return (
    <div className="space-y-7">
      {/* Executive Welcome Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#242B4D] bg-gradient-to-br from-white via-slate-50 to-indigo-50/60 dark:from-[#10152B] dark:via-[#141A35] dark:to-[#1B1D45] p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#B6A6FF]">
              <span>Executive Command Center</span>
              <span aria-hidden="true">·</span>
              <span>{activePlan.name}</span>
              {activePlan.isHypotheticalDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#7957FF] dark:text-[#35D8F2] font-medium">
                    Hypothetical Demo Model (EGP 50,000)
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F7F8FC]">
              Good evening. Let&apos;s build something intelligent.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#8992AA]">
              Your business decisions, modeled before reality.
            </p>
          </div>

          {/* 5 Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create New Business</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-[#1B1D45] hover:bg-slate-800 dark:hover:bg-[#23265A] border border-slate-700/60 dark:border-[#2E356B] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Cpu className="h-3.5 w-3.5 text-[#35D8F2]" />
              <span>Launch Simulation</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('advisor')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141A35] hover:bg-slate-50 dark:hover:bg-[#1B2246] border border-slate-300 dark:border-[#242B4D] text-slate-800 dark:text-[#F7F8FC] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="h-3.5 w-3.5 text-[#7957FF]" />
              <span>Analyze My Business</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141A35] hover:bg-slate-50 dark:hover:bg-[#1B2246] border border-slate-300 dark:border-[#242B4D] text-slate-800 dark:text-[#F7F8FC] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <FileBarChart2 className="h-3.5 w-3.5 text-[#31C48D]" />
              <span>Generate Financial Report</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToSimulatorTab('scenarios')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141A35] hover:bg-slate-50 dark:hover:bg-[#1B2246] border border-slate-300 dark:border-[#242B4D] text-slate-800 dark:text-[#F7F8FC] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <GitCompare className="h-3.5 w-3.5 text-[#B6A6FF]" />
              <span>Compare Scenarios</span>
            </button>
          </div>
        </div>
      </section>

      {/* 6 Main KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* KPI 1 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <Wallet className="h-4 w-4 text-[#7957FF]" />
              <span>Total Investable Capital</span>
            </span>
            <MetricTooltip text="Combined starting capital committed across your active portfolio models. Active venture buffer reflects unallocated startup capital." />
          </div>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-[#F7F8FC]">
            {formatEGP(totalInvestableCapital)}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] font-mono-num">
            Active venture: {formatEGP(activePlan.availableCapital)} · Buffer:{' '}
            <span className={simulatedFinancials.isOverBudget ? 'text-[#FF657A]' : 'text-[#31C48D]'}>
              {formatEGP(simulatedFinancials.remainingCapital)}
            </span>
          </p>
        </div>

        {/* KPI 2 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <Briefcase className="h-4 w-4 text-[#35D8F2]" />
              <span>Active Business Models</span>
            </span>
            <MetricTooltip text="Total saved venture blueprints in your NEXORA workspace, including saved comparison scenarios." />
          </div>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-[#F7F8FC]">
            {plans.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#8992AA]">
            {activePlan.savedScenarios.length} scenarios in {activePlan.name}
          </p>
        </div>

        {/* KPI 3 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <TrendingUp className="h-4 w-4 text-[#35D8F2]" />
              <span>Projected Monthly Revenue</span>
            </span>
            <MetricTooltip text="Effective Selling Price multiplied by effective monthly units sold (capped by production capacity)." />
          </div>
          <p className="text-2xl font-bold font-mono-num text-[#0284C7] dark:text-[#35D8F2]">
            {formatEGP(simulatedFinancials.monthlyRevenue)}
          </p>
          <p className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-500 dark:text-[#8992AA]">
            {revDiff >= 0 ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-[#31C48D]" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 text-[#FF657A]" />
            )}
            <span>
              {revDiff === 0 ? 'Matches baseline' : `${formatEGP(revDiff, true)} vs prior scenario`}
            </span>
          </p>
        </div>

        {/* KPI 4 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <TrendingUp className="h-4 w-4 text-[#31C48D]" />
              <span>Projected Net Profit</span>
            </span>
            <MetricTooltip text="Monthly revenue minus variable COGS, fixed operating costs, and applicable taxes under the active simulation." />
          </div>
          <p
            className={`text-2xl font-bold font-mono-num ${
              simulatedFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
            }`}
          >
            {formatEGP(simulatedFinancials.netProfit, true)}
          </p>
          <p className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-500 dark:text-[#8992AA]">
            <span>Margin: {formatPercent(simulatedFinancials.profitMarginPct)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatEGP(profitDiff, true)} vs saved</span>
          </p>
        </div>

        {/* KPI 5 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <Target className="h-4 w-4 text-[#B6A6FF]" />
              <span>Break-Even Progress</span>
            </span>
            <MetricTooltip text="Percentage of monthly break-even sales threshold achieved by current modeled volume." />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-[#F7F8FC]">
              {simulatedFinancials.breakEvenProgressPct.toFixed(0)}%
            </p>
            <span className="text-xs font-mono-num text-slate-500 dark:text-[#8992AA]">
              {simulatedFinancials.breakEvenUnits !== null
                ? `${simulatedFinancials.effectiveSalesVolume} / ${simulatedFinancials.breakEvenUnits} ${activePlan.unitLabel}s`
                : 'Unviable margin'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#1B2246] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7957FF] to-[#31C48D] transition-all duration-300"
              style={{ width: `${simulatedFinancials.breakEvenProgressPct}%` }}
            />
          </div>
        </div>

        {/* KPI 6 */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#8992AA]">
              <ShieldAlert className="h-4 w-4 text-[#F6B94A]" />
              <span>Overall Risk Indicator</span>
            </span>
            <MetricTooltip text="Composite deterministic score (0–100, lower is safer) combining margin depth, capital buffer, capacity stress, and supplier exposure." />
          </div>
          <div className="flex items-baseline gap-2.5">
            <p
              className={`text-2xl font-bold font-mono-num ${
                simulatedFinancials.overallRiskScore >= 70
                  ? 'text-[#FF657A]'
                  : simulatedFinancials.overallRiskScore >= 48
                    ? 'text-[#F6B94A]'
                    : 'text-[#31C48D]'
              }`}
            >
              {simulatedFinancials.overallRiskScore}/100
            </p>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {simulatedFinancials.riskLevel} Risk
            </span>
          </div>
          <button
            type="button"
            onClick={onRunNovaStressDemo}
            className="text-xs font-medium text-[#7957FF] dark:text-[#35D8F2] hover:underline"
          >
            Test +20% raw material shock →
          </button>
        </div>
      </section>

      {/* 6 Live Dashboard Visualizations */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
            1. Revenue vs. Expenses (12-Month Model)
          </h2>
          <RevenueVsExpensesChart projection={simulatedFinancials.twelveMonthProjection} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
            2. Monthly Profit Trend
          </h2>
          <MonthlyProfitTrendChart projection={simulatedFinancials.twelveMonthProjection} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
            3. Capital Allocation Donut
          </h2>
          <CapitalDonutChart
            allocation={activePlan.capitalAllocation}
            availableCapital={activePlan.availableCapital}
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
            4. Business Performance Radar
          </h2>
          <BusinessRadarChart
            financials={simulatedFinancials}
            planCapital={activePlan.availableCapital}
            reserve={activePlan.capitalAllocation.emergencyReserve}
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
              5. Risk Distribution Across Categories
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('risk')}
              className="text-xs font-medium text-[#7957FF] dark:text-[#35D8F2] hover:underline"
            >
              Open Risk Center →
            </button>
          </div>
          <RiskDistributionChart risks={riskItems} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC]">
              6. Scenario Comparison Overview
            </h2>
            <button
              type="button"
              onClick={() => onJumpToSimulatorTab('scenarios')}
              className="text-xs font-medium text-[#7957FF] dark:text-[#35D8F2] hover:underline"
            >
              Compare All Scenarios →
            </button>
          </div>
          <ScenarioComparisonChart scenarios={scenarioBars} />
        </div>
      </section>

      {/* Recent Activity */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F7F8FC] inline-flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#B6A6FF]" />
            <span>Recent Activity</span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-[#8992AA]">
            Simulations, plans & risk reviews
          </span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-[#242B4D]">
          {activityLog.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                <p className="text-slate-500 dark:text-[#8992AA]">{item.detail}</p>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                {new Date(item.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

