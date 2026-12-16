import React, { useMemo, useState } from 'react';
import {
  Play,
  RotateCcw,
  BookmarkPlus,
  Copy,
  GitCompare,
  FileDown,
  FileSpreadsheet,
  Undo2,
  Bot,
  TrendingDown,
  Info,
  Trash2,
  Dices,
} from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  MonteCarloConfig,
  OperatingVariables,
  SavedScenario,
  ScenarioMode,
  TimeHorizonMonths,
} from '../../types/nexora';
import {
  calculateFinancials,
  computeSensitivityAnalysis,
  formatEGP,
  formatEGPDecimal,
  formatPercent,
  runMonteCarloSimulation,
} from '../../engine/financialEngine';
import {
  BreakEvenCurveChart,
  MonteCarloHistogramChart,
  ScenarioComparisonChart,
  SensitivityTornadoChart,
  TimeHorizonChart,
} from '../charts/EnterpriseCharts';

export type SimulatorTab =
  | 'controls'
  | 'scenarios'
  | 'sensitivity'
  | 'montecarlo'
  | 'timeline';

interface SimulatorViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  scenarioMode: ScenarioMode;
  simulatedFinancials: CalculatedFinancials;
  baselineFinancials: CalculatedFinancials;
  activeTab: SimulatorTab;
  onChangeTab: (tab: SimulatorTab) => void;
  canUndo: boolean;
  onUndo: () => void;
  onRunSimulation: () => void;
  onChangeVariable: (key: keyof OperatingVariables, value: number) => void;
  onApplyPreset: (mode: Exclude<ScenarioMode, 'custom'>) => void;
  onApplyRawMaterialSpike20: () => void;
  onApplyDemandDrop15: () => void;
  onResetBaseline: () => void;
  onSaveScenario: (name: string, notes: string) => void;
  onDuplicateActiveScenario: () => void;
  onLoadScenario: (scenario: SavedScenario) => void;
  onDeleteScenario: (scenarioId: string) => void;
  onAskAdvisor: (presetQuestion?: string) => void;
  onExportPDF: () => void;
  onExportCSV: () => void;
  monteCarloConfig: MonteCarloConfig;
  onUpdateMonteCarloConfig: (cfg: MonteCarloConfig) => void;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  plan,
  variables,
  scenarioMode,
  simulatedFinancials,
  baselineFinancials,
  activeTab,
  onChangeTab,
  canUndo,
  onUndo,
  onRunSimulation,
  onChangeVariable,
  onApplyPreset,
  onApplyRawMaterialSpike20,
  onApplyDemandDrop15,
  onResetBaseline,
  onSaveScenario,
  onDuplicateActiveScenario,
  onLoadScenario,
  onDeleteScenario,
  onAskAdvisor,
  onExportPDF,
  onExportCSV,
  monteCarloConfig,
  onUpdateMonteCarloConfig,
}) => {
  const [controlGroup, setControlGroup] = useState<
    'pricing' | 'demand' | 'costs' | 'operations' | 'marketing'
  >('pricing');
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioNotes, setScenarioNotes] = useState('');
  const [showAllComparison, setShowAllComparison] = useState(true);
  const [selectedSensVar, setSelectedSensVar] =
    useState<keyof OperatingVariables>('unitRawMaterialCost');
  const [sensShockPct, setSensShockPct] = useState<number>(20);
  const [mcSeedBump, setMcSeedBump] = useState(0);
  const [horizon, setHorizon] = useState<TimeHorizonMonths>(12);

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;
  const revDelta = simulatedFinancials.monthlyRevenue - baselineFinancials.monthlyRevenue;
  const costDelta =
    simulatedFinancials.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses;
  const cashDelta = simulatedFinancials.monthlyCashFlow - baselineFinancials.monthlyCashFlow;
  const beDelta =
    simulatedFinancials.breakEvenUnits !== null &&
    baselineFinancials.breakEvenUnits !== null
      ? simulatedFinancials.breakEvenUnits - baselineFinancials.breakEvenUnits
      : null;

  const sensitivityRows = useMemo(
    () =>
      computeSensitivityAnalysis(
        plan.availableCapital,
        plan.capitalAllocation,
        variables,
        plan.unitLabel
      ),
    [plan.availableCapital, plan.capitalAllocation, variables, plan.unitLabel]
  );

  const monteCarloResult = useMemo(
    () =>
      runMonteCarloSimulation(
        plan.availableCapital,
        plan.capitalAllocation,
        variables,
        { ...monteCarloConfig, seed: monteCarloConfig.seed + mcSeedBump }
      ),
    [plan.availableCapital, plan.capitalAllocation, variables, monteCarloConfig, mcSeedBump]
  );

  const customSensitivityPreview = useMemo(() => {
    const shockedVars: OperatingVariables = {
      ...variables,
      [selectedSensVar]: Math.max(
        0,
        variables[selectedSensVar] * (1 + sensShockPct / 100)
      ),
    };
    return shockedVars;
  }, [variables, selectedSensVar, sensShockPct]);

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = scenarioName.trim();
    if (!trimmed) return;
    onSaveScenario(
      trimmed,
      scenarioNotes.trim() ||
        `Mode: ${scenarioMode.toUpperCase()} · Price ${formatEGP(variables.sellingPrice)} · Raw Cost ${formatEGPDecimal(variables.unitRawMaterialCost)} · Vol ${variables.monthlySalesVolume}`
    );
    setScenarioName('');
    setScenarioNotes('');
  };

  const controlSpecs: Record<
    typeof controlGroup,
    Array<{
      key: keyof OperatingVariables;
      label: string;
      min: number;
      max: number;
      step: number;
      suffix: string;
    }>
  > = {
    pricing: [
      {
        key: 'sellingPrice',
        label: `Product Selling Price (per ${plan.unitLabel})`,
        min: 1,
        max: Math.max(200, Math.round(plan.baselineVariables.sellingPrice * 2.5)),
        step: 1,
        suffix: 'EGP',
      },
      {
        key: 'discountPct',
        label: 'Promotional Discount (%)',
        min: 0,
        max: 50,
        step: 0.5,
        suffix: '%',
      },
      {
        key: 'avgTransactionValue',
        label: 'Average Transaction Value',
        min: 10,
        max: Math.max(300, Math.round(plan.baselineVariables.avgTransactionValue * 2.5)),
        step: 2,
        suffix: 'EGP',
      },
    ],
    demand: [
      {
        key: 'expectedCustomers',
        label: 'Expected Monthly Customers',
        min: 0,
        max: Math.max(1000, Math.round(plan.baselineVariables.expectedCustomers * 2.5)),
        step: 10,
        suffix: 'cust',
      },
      {
        key: 'monthlySalesVolume',
        label: `Monthly Sales Volume (${plan.unitLabel}s)`,
        min: 0,
        max: Math.max(1500, Math.round(plan.baselineVariables.productionCapacity * 1.5)),
        step: 10,
        suffix: plan.unitLabel + 's',
      },
      {
        key: 'customerRetentionPct',
        label: 'Customer Retention Rate',
        min: 20,
        max: 100,
        step: 1,
        suffix: '%',
      },
      {
        key: 'demandGrowthRatePct',
        label: 'Monthly Demand Growth Rate',
        min: -10,
        max: 20,
        step: 0.5,
        suffix: '%',
      },
    ],
    costs: [
      {
        key: 'unitRawMaterialCost',
        label: `Raw Material Cost / ${plan.unitLabel}`,
        min: 0.5,
        max: Math.max(80, Math.round(plan.baselineVariables.unitRawMaterialCost * 2.5)),
        step: 0.2,
        suffix: 'EGP',
      },
      {
        key: 'supplierPriceChangePct',
        label: 'Supplier Price Change (%)',
        min: -30,
        max: 100,
        step: 1,
        suffix: '%',
      },
      {
        key: 'laborExpenses',
        label: 'Labor Expenses (Monthly)',
        min: 0,
        max: Math.max(25000, Math.round(plan.baselineVariables.laborExpenses * 2.5)),
        step: 250,
        suffix: 'EGP',
      },
      {
        key: 'rentExpenses',
        label: 'Rent Expenses (Monthly)',
        min: 0,
        max: Math.max(25000, Math.round(plan.baselineVariables.rentExpenses * 2.5)),
        step: 250,
        suffix: 'EGP',
      },
      {
        key: 'utilitiesExpenses',
        label: 'Utilities (Monthly)',
        min: 0,
        max: 10000,
        step: 100,
        suffix: 'EGP',
      },
      {
        key: 'transportationExpenses',
        label: 'Transportation & Logistics',
        min: 0,
        max: 10000,
        step: 100,
        suffix: 'EGP',
      },
      {
        key: 'taxRatePct',
        label: 'Applicable Tax Rate (%)',
        min: 0,
        max: 35,
        step: 0.5,
        suffix: '%',
      },
    ],
    operations: [
      {
        key: 'productionCapacity',
        label: `Production Capacity (${plan.unitLabel}s/mo)`,
        min: 50,
        max: Math.max(2000, Math.round(plan.baselineVariables.productionCapacity * 2)),
        step: 25,
        suffix: plan.unitLabel + 's',
      },
      {
        key: 'operationalEfficiencyPct',
        label: 'Operational Efficiency (%)',
        min: 40,
        max: 120,
        step: 1,
        suffix: '%',
      },
      {
        key: 'employeeCount',
        label: 'Employee Count',
        min: 1,
        max: 25,
        step: 1,
        suffix: 'staff',
      },
      {
        key: 'productionWastePct',
        label: 'Production Waste (%)',
        min: 0,
        max: 25,
        step: 0.5,
        suffix: '%',
      },
      {
        key: 'inventoryBufferDays',
        label: 'Inventory Buffer (Days)',
        min: 1,
        max: 60,
        step: 1,
        suffix: 'days',
      },
    ],
    marketing: [
      {
        key: 'monthlyMarketingBudget',
        label: 'Marketing Budget (Monthly)',
        min: 0,
        max: Math.max(15000, Math.round(plan.baselineVariables.monthlyMarketingBudget * 4)),
        step: 250,
        suffix: 'EGP',
      },
      {
        key: 'adConversionRatePct',
        label: 'Ad Conversion Assumption (%)',
        min: 0.5,
        max: 15,
        step: 0.2,
        suffix: '%',
      },
      {
        key: 'customerAcquisitionCost',
        label: 'Customer Acquisition Cost (CAC)',
        min: 5,
        max: 500,
        step: 5,
        suffix: 'EGP',
      },
      {
        key: 'digitalChannelSharePct',
        label: 'Digital Channel Allocation (%)',
        min: 0,
        max: 100,
        step: 5,
        suffix: '%',
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* A. Simulation Workspace Header & Primary Laboratory Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#8992AA]">
              <span className="font-semibold text-[#7957FF] dark:text-[#35D8F2]">
                Digital Twin Laboratory
              </span>
              <span aria-hidden="true">·</span>
              <span>{plan.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                Active Mode: <strong className="uppercase text-slate-900 dark:text-white">{scenarioMode}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Status: {simulatedFinancials.breakEvenStatus}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
              Business Digital Twin Simulator
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunSimulation}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] hover:opacity-95 text-white text-xs font-bold shadow-sm whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>RUN SIMULATION</span>
            </button>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo Changes</span>
            </button>
            <button
              type="button"
              onClick={onResetBaseline}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Baseline</span>
            </button>
            <button
              type="button"
              onClick={onDuplicateActiveScenario}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Duplicate Scenario</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('scenarios')}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <GitCompare className="h-3.5 w-3.5 text-[#B6A6FF]" />
              <span>Compare Results</span>
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-[#35D8F2]" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35] whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#31C48D]" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Scenario Mode Selector + Stress Test Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#242B4D]">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
            {(
              [
                { id: 'baseline', label: 'BASELINE' },
                { id: 'optimistic', label: 'OPTIMISTIC' },
                { id: 'realistic', label: 'REALISTIC' },
                { id: 'pessimistic', label: 'PESSIMISTIC' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onApplyPreset(m.id)}
                className={`px-3 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  scenarioMode === m.id
                    ? 'bg-[#7957FF] text-white'
                    : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
            {scenarioMode === 'custom' && (
              <span className="px-2.5 py-1 text-[11px] font-semibold text-[#35D8F2]">
                CUSTOM
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApplyRawMaterialSpike20}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6B94A]/15 border border-[#F6B94A]/40 text-amber-700 dark:text-[#F6B94A] text-xs font-semibold hover:bg-[#F6B94A]/25"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>+20% Raw Material Cost</span>
            </button>
            <button
              type="button"
              onClick={onApplyDemandDrop15}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF657A]/15 border border-[#FF657A]/40 text-rose-700 dark:text-[#FF657A] text-xs font-semibold hover:bg-[#FF657A]/25"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>-15% Monthly Demand</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onAskAdvisor(
                  `Analyze my active ${scenarioMode.toUpperCase()} simulation for ${plan.name}. Explain what happened to revenue, net profit, cash flow, and break-even compared to the baseline, and suggest practical alternatives.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7957FF]/15 border border-[#7957FF]/40 text-[#7957FF] dark:text-[#B6A6FF] text-xs font-semibold hover:bg-[#7957FF]/25"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>ASK AI ADVISOR</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Advanced Outputs Strip (Absolute + % Change vs Baseline) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Revenue Forecast</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[#0284C7] dark:text-[#35D8F2]">
            {formatEGP(simulatedFinancials.monthlyRevenue)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            {formatEGP(revDelta, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Net Profit</p>
          <p
            className={`mt-1 text-base font-bold font-mono-num ${
              simulatedFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
            }`}
          >
            {formatEGP(simulatedFinancials.netProfit, true)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            {formatEGP(profitDelta, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Total Costs</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[#F6B94A]">
            {formatEGP(simulatedFinancials.totalMonthlyExpenses)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            {formatEGP(costDelta, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Monthly Cash Flow</p>
          <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
            {formatEGP(simulatedFinancials.monthlyCashFlow, true)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            {formatEGP(cashDelta, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Break-Even</p>
          <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
            {simulatedFinancials.breakEvenUnits !== null
              ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s`
              : 'Unviable'}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            {beDelta === null ? '—' : `${beDelta > 0 ? `+${beDelta}` : beDelta} units`}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Profit Margin</p>
          <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
            {formatPercent(simulatedFinancials.profitMarginPct)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            ROI: {formatPercent(simulatedFinancials.roiAnnualPct)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Capacity Util.</p>
          <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
            {simulatedFinancials.capacityUtilizationPct.toFixed(0)}%
          </p>
          <p className="text-[10px] font-mono-num text-slate-500">
            Cap. Util: {simulatedFinancials.capitalUtilizationPct.toFixed(0)}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-3.5">
          <p className="text-[11px] text-slate-400">Risk Score</p>
          <p
            className={`mt-1 text-base font-bold font-mono-num ${
              simulatedFinancials.overallRiskScore >= 70
                ? 'text-[#FF657A]'
                : simulatedFinancials.overallRiskScore >= 48
                  ? 'text-[#F6B94A]'
                  : 'text-[#31C48D]'
            }`}
          >
            {simulatedFinancials.overallRiskScore}/100
          </p>
          <p className="text-[10px] text-slate-500">{simulatedFinancials.riskLevel}</p>
        </div>
      </section>

      {/* Laboratory Module Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D]">
        {(
          [
            { id: 'controls', label: 'Control Lab & Break-Even' },
            { id: 'scenarios', label: 'Scenario Laboratory' },
            { id: 'sensitivity', label: 'Sensitivity Analysis' },
            { id: 'montecarlo', label: 'Monte Carlo Simulation' },
            { id: 'timeline', label: 'Time-Based Simulation (1M–24M)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#7957FF] text-white'
                : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Control Lab & Break-Even */}
      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-5">
            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141A35]">
              {(['pricing', 'demand', 'costs', 'operations', 'marketing'] as const).map(
                (grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setControlGroup(grp)}
                    className={`flex-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold capitalize transition-colors ${
                      controlGroup === grp
                        ? 'bg-[#7957FF] text-white'
                        : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {grp}
                  </button>
                )
              )}
            </div>

            <div className="space-y-4">
              {controlSpecs[controlGroup].map((spec) => {
                const val = variables[spec.key];
                const base = plan.baselineVariables[spec.key];
                return (
                  <div
                    key={spec.key}
                    className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-[#242B4D] last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`ctrl-${spec.key}`}
                        className="text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        {spec.label}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`ctrl-${spec.key}`}
                          type="number"
                          min={spec.min}
                          step={spec.step}
                          value={val}
                          onChange={(e) =>
                            onChangeVariable(spec.key, Number(e.target.value) || 0)
                          }
                          className="w-24 rounded-md bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-2 py-1 text-right text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
                        />
                        <span className="text-[11px] text-slate-400 w-9">
                          {spec.suffix}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={Math.min(spec.max, Math.max(spec.min, val))}
                      onChange={(e) => onChangeVariable(spec.key, Number(e.target.value))}
                      className="nexora-slider"
                    />
                    <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
                      <span>Baseline: {base}</span>
                      <span>
                        {val === base
                          ? 'Unchanged'
                          : `${val > base ? '+' : ''}${(val - base).toFixed(1)}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="xl:col-span-7 space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Cost-Volume-Profit & Break-Even Curve
                </h2>
                <span className="text-xs font-mono-num text-[#31C48D]">
                  Contribution Margin: {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}/{plan.unitLabel}
                </span>
              </div>
              <BreakEvenCurveChart
                variables={variables}
                financials={simulatedFinancials}
                unitLabel={plan.unitLabel}
              />
            </section>

            {/* Save Scenario Snapshot Box */}
            <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Save Current Simulation to Scenario Laboratory
              </h2>
              <form onSubmit={handleSaveSnapshot} className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Scenario name (e.g., +20% Beans & -15% Demand)"
                  className="flex-1 min-w-[200px] rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  required
                />
                <input
                  type="text"
                  value={scenarioNotes}
                  onChange={(e) => setScenarioNotes(e.target.value)}
                  placeholder="Assumption notes"
                  className="flex-1 min-w-[180px] rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>Save Scenario</span>
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Scenario Laboratory */}
      {activeTab === 'scenarios' && (
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Scenario Laboratory & Multi-Scenario Comparison
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                Compare BASELINE, OPTIMISTIC, REALISTIC, PESSIMISTIC, and CUSTOM saved scenarios.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllComparison(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] text-white text-xs font-bold"
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>COMPARE ALL SCENARIOS</span>
            </button>
          </div>

          {showAllComparison && (
            <ScenarioComparisonChart
              scenarios={[
                {
                  name: `Active (${scenarioMode.toUpperCase()})`,
                  revenue: simulatedFinancials.monthlyRevenue,
                  expenses: simulatedFinancials.totalMonthlyExpenses,
                  netProfit: simulatedFinancials.netProfit,
                },
                ...plan.savedScenarios.map((s) => ({
                  name: s.name,
                  revenue: s.financials.monthlyRevenue,
                  expenses: s.financials.totalMonthlyExpenses,
                  netProfit: s.financials.netProfit,
                })),
              ]}
            />
          )}

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#242B4D] text-slate-500 dark:text-[#8992AA]">
                  <th className="py-2.5 pr-3">Scenario</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Total Cost</th>
                  <th className="py-2.5 px-3 text-right">Net Profit</th>
                  <th className="py-2.5 px-3 text-right">vs Baseline</th>
                  <th className="py-2.5 px-3 text-right">Break-Even</th>
                  <th className="py-2.5 px-3 text-right">Risk</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                {plan.savedScenarios.map((s) => {
                  const diff = s.financials.netProfit - baselineFinancials.netProfit;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-[#141A35]">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8992AA]">
                          {s.notes}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        {formatEGP(s.financials.monthlyRevenue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        {formatEGP(s.financials.totalMonthlyExpenses)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num font-semibold ${
                          s.financials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                        }`}
                      >
                        {formatEGP(s.financials.netProfit, true)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-500">
                        {diff === 0 ? '—' : formatEGP(diff, true)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        {s.financials.breakEvenUnits ?? 'Unviable'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        {s.financials.overallRiskScore}/100
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onLoadScenario(s)}
                            className="text-[#7957FF] dark:text-[#35D8F2] font-semibold hover:underline"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScenario(s.id)}
                            aria-label={`Delete ${s.name}`}
                            className="text-slate-400 hover:text-[#FF657A]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Sensitivity Analysis */}
      {activeTab === 'sensitivity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Single-Variable Shock Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8992AA]">
              Test what happens if one cost, price, or demand assumption shifts independently.
            </p>
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">Select Variable</span>
                <select
                  value={selectedSensVar}
                  onChange={(e) =>
                    setSelectedSensVar(e.target.value as keyof OperatingVariables)
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="unitRawMaterialCost">Raw Material Cost / {plan.unitLabel}</option>
                  <option value="monthlySalesVolume">Monthly Sales Volume</option>
                  <option value="sellingPrice">Product Selling Price</option>
                  <option value="rentExpenses">Monthly Rent</option>
                  <option value="monthlyMarketingBudget">Marketing Spend</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-500 font-mono-num">
                  Shock Magnitude: {sensShockPct > 0 ? `+${sensShockPct}%` : `${sensShockPct}%`}
                </span>
                <input
                  type="range"
                  min={-40}
                  max={100}
                  step={5}
                  value={sensShockPct}
                  onChange={(e) => setSensShockPct(Number(e.target.value))}
                  className="nexora-slider"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '+20% Raw Materials', v: 'unitRawMaterialCost' as const, pct: 20 },
                  { label: '-15% Sales', v: 'monthlySalesVolume' as const, pct: -15 },
                  { label: '+10% Price', v: 'sellingPrice' as const, pct: 10 },
                  { label: '+25% Rent', v: 'rentExpenses' as const, pct: 25 },
                  { label: '2x Marketing', v: 'monthlyMarketingBudget' as const, pct: 100 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSelectedSensVar(preset.v);
                      setSensShockPct(preset.pct);
                    }}
                    className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#141A35] hover:bg-[#7957FF]/15 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const shockedFin = calculateFinancials(
                plan.availableCapital,
                plan.capitalAllocation,
                customSensitivityPreview
              );
              const shockedProfitDiff = shockedFin.netProfit - simulatedFinancials.netProfit;
              return (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] space-y-2 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Direct Shock Preview ({sensShockPct > 0 ? `+${sensShockPct}%` : `${sensShockPct}%`})
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-0.5 font-mono-num">
                    <div>
                      <span className="text-[11px] text-slate-500">New Input Value</span>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {customSensitivityPreview[selectedSensVar].toFixed(1)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500">Shocked Net Profit</span>
                      <p
                        className={`font-semibold ${
                          shockedFin.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                        }`}
                      >
                        {formatEGP(shockedFin.netProfit, true)} ({formatEGP(shockedProfitDiff, true)})
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-[#8992AA]">
                    Shocked Break-Even:{' '}
                    {shockedFin.breakEvenUnits !== null
                      ? `${shockedFin.breakEvenUnits} ${plan.unitLabel}s/mo`
                      : 'Unviable Margin'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeVariable(
                        selectedSensVar,
                        Math.round(customSensitivityPreview[selectedSensVar] * 100) / 100
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold transition-colors"
                  >
                    Apply Shock to Active Simulation
                  </button>
                </div>
              );
            })()}
          </section>

          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Ranked Influence & Tornado Sensitivity Chart
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8992AA]">
              Variables ordered from highest to lowest monthly net profit swing.
            </p>
            <SensitivityTornadoChart
              rows={sensitivityRows}
              baseProfit={simulatedFinancials.netProfit}
            />
          </section>
        </div>
      )}

      {/* TAB 4: Monte Carlo Risk Simulation */}
      {activeTab === 'montecarlo' && (
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monte Carlo Uncertainty Simulation
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                Runs {monteCarloResult.trials} randomized triangular-distribution trials using
                reproducible seed #{monteCarloConfig.seed + mcSeedBump}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMcSeedBump((b) => b + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
            >
              <Dices className="h-3.5 w-3.5" />
              <span>Re-run {monteCarloConfig.trials} Trials</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">
                Demand Uncertainty (±{monteCarloConfig.demandVariancePct}%)
              </span>
              <input
                type="range"
                min={5}
                max={50}
                value={monteCarloConfig.demandVariancePct}
                onChange={(e) =>
                  onUpdateMonteCarloConfig({
                    ...monteCarloConfig,
                    demandVariancePct: Number(e.target.value),
                  })
                }
                className="nexora-slider"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">
                Raw Material Variance (±{monteCarloConfig.rawMaterialVariancePct}%)
              </span>
              <input
                type="range"
                min={5}
                max={50}
                value={monteCarloConfig.rawMaterialVariancePct}
                onChange={(e) =>
                  onUpdateMonteCarloConfig({
                    ...monteCarloConfig,
                    rawMaterialVariancePct: Number(e.target.value),
                  })
                }
                className="nexora-slider"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">
                Selling Price Variance (±{monteCarloConfig.priceVariancePct}%)
              </span>
              <input
                type="range"
                min={2}
                max={30}
                value={monteCarloConfig.priceVariancePct}
                onChange={(e) =>
                  onUpdateMonteCarloConfig({
                    ...monteCarloConfig,
                    priceVariancePct: Number(e.target.value),
                  })
                }
                className="nexora-slider"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">
                Operating Expense Variance (±{monteCarloConfig.operatingExpenseVariancePct}%)
              </span>
              <input
                type="range"
                min={2}
                max={35}
                value={monteCarloConfig.operatingExpenseVariancePct}
                onChange={(e) =>
                  onUpdateMonteCarloConfig({
                    ...monteCarloConfig,
                    operatingExpenseVariancePct: Number(e.target.value),
                  })
                }
                className="nexora-slider"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <p className="text-[11px] text-slate-400">Median Monthly Profit</p>
              <p className="mt-1 text-base font-bold font-mono-num text-[#35D8F2]">
                {formatEGP(monteCarloResult.medianProfit, true)}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <p className="text-[11px] text-slate-400">10th Percentile (Downside)</p>
              <p className="mt-1 text-base font-bold font-mono-num text-[#F6B94A]">
                {formatEGP(monteCarloResult.p10Profit, true)}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <p className="text-[11px] text-slate-400">90th Percentile (Upside)</p>
              <p className="mt-1 text-base font-bold font-mono-num text-[#31C48D]">
                {formatEGP(monteCarloResult.p90Profit, true)}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <p className="text-[11px] text-slate-400">Prob. of Negative Result</p>
              <p className="mt-1 text-base font-bold font-mono-num text-[#FF657A]">
                {monteCarloResult.negativeOutcomeProbabilityPct}%
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <p className="text-[11px] text-slate-400">12M Cash Balance Range</p>
              <p className="mt-1 text-xs font-bold font-mono-num text-slate-900 dark:text-white">
                {formatEGP(monteCarloResult.minCashBalance12M)} –{' '}
                {formatEGP(monteCarloResult.maxCashBalance12M)}
              </p>
            </div>
          </div>

          <MonteCarloHistogramChart result={monteCarloResult} />

          <div className="rounded-lg border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-3 flex items-start gap-2 text-xs text-slate-500 dark:text-[#8992AA]">
            <Info className="h-4 w-4 text-[#7957FF] shrink-0 mt-0.5" />
            <span>
              Monte Carlo distributions illustrate statistical sensitivity across your chosen
              probability ranges—they are model-based stress outcomes, not guarantees of real-world
              results.
            </span>
          </div>
        </section>
      )}

      {/* TAB 5: Time-Based Business Simulation (1M - 24M) */}
      {activeTab === 'timeline' && (
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Time-Based Business Trajectory
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                Models compounded demand growth ({variables.demandGrowthRatePct}%/mo), inventory
                capital needs, and step-hiring capacity thresholds.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              {([1, 3, 6, 12, 24] as TimeHorizonMonths[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold font-mono-num ${
                    horizon === h
                      ? 'bg-[#7957FF] text-white'
                      : 'text-slate-600 dark:text-[#8992AA]'
                  }`}
                >
                  {h}M
                </button>
              ))}
            </div>
          </div>

          <TimeHorizonChart
            projection={simulatedFinancials.twentyFourMonthProjection}
            horizon={horizon}
          />

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#242B4D] text-slate-500 dark:text-[#8992AA]">
                  <th className="py-2 pr-3">Month</th>
                  <th className="py-2 px-3 text-right">Units Sold</th>
                  <th className="py-2 px-3 text-right">Revenue</th>
                  <th className="py-2 px-3 text-right">Expenses</th>
                  <th className="py-2 px-3 text-right">Net Profit</th>
                  <th className="py-2 px-3 text-right">Cash Balance</th>
                  <th className="py-2 px-3 text-right">Inventory Val.</th>
                  <th className="py-2 pl-3 text-right">Staffing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                {simulatedFinancials.twentyFourMonthProjection
                  .slice(0, horizon)
                  .map((pt) => (
                    <tr key={pt.month}>
                      <td className="py-2 pr-3 font-mono-num font-semibold">{pt.label}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{pt.unitsSold}</td>
                      <td className="py-2 px-3 text-right font-mono-num text-[#35D8F2]">
                        {formatEGP(pt.revenue)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">
                        {formatEGP(pt.expenses)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono-num font-semibold ${
                          pt.monthlyNetProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                        }`}
                      >
                        {formatEGP(pt.monthlyNetProfit, true)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num font-semibold">
                        {formatEGP(pt.cashBalance)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-slate-500">
                        {formatEGP(pt.inventoryValue)}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono-num">
                        {pt.recommendedEmployees} staff
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

