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
  Button,
  EmptyState,
  InputField,
  LedgerCard,
  SegmentedControl,
  SelectField,
  StatusBadge,
} from '../common/UiPrimitives';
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

const PRESET_OPTIONS = [
  { id: 'baseline', label: 'Baseline' },
  { id: 'optimistic', label: 'Optimistic' },
  { id: 'realistic', label: 'Realistic' },
  { id: 'pessimistic', label: 'Pessimistic' },
] as const;

const WORKBENCH_TABS: ReadonlyArray<{ id: SimulatorTab; label: string }> = [
  { id: 'controls', label: 'Control Lab & Break-Even' },
  { id: 'scenarios', label: 'Scenario Laboratory' },
  { id: 'sensitivity', label: 'Sensitivity Analysis' },
  { id: 'montecarlo', label: 'Monte Carlo Simulation' },
  { id: 'timeline', label: 'Time-Based (1M–24M)' },
];

const CONTROL_GROUPS = [
  { id: 'pricing', label: 'Pricing' },
  { id: 'demand', label: 'Demand' },
  { id: 'costs', label: 'Costs' },
  { id: 'operations', label: 'Operations' },
  { id: 'marketing', label: 'Marketing' },
] as const;

const HORIZON_OPTIONS = [
  { id: '1', label: '1M' },
  { id: '3', label: '3M' },
  { id: '6', label: '6M' },
  { id: '12', label: '12M' },
  { id: '24', label: '24M' },
] as const;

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

  const isDeviated =
    scenarioMode !== 'baseline' ||
    revDelta !== 0 ||
    profitDelta !== 0 ||
    costDelta !== 0 ||
    beDelta !== 0;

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

  const riskTone =
    simulatedFinancials.overallRiskScore >= 70
      ? 'danger'
      : simulatedFinancials.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  const statusTone =
    simulatedFinancials.breakEvenStatus === 'Profitable'
      ? 'positive'
      : simulatedFinancials.breakEvenStatus === 'Near Break-Even'
        ? 'warning'
        : 'danger';

  const renderDeltaLabel = (delta: number, isCost = false) => {
    if (delta === 0) {
      return <span className="text-[var(--color-text-muted)]">Matches baseline</span>;
    }
    const favorable = isCost ? delta < 0 : delta > 0;
    return (
      <span
        className={
          favorable
            ? 'text-[var(--color-positive)] font-semibold'
            : 'text-[var(--color-danger)] font-semibold'
        }
      >
        {formatEGP(delta, true)} vs base
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* A. Simulation Workbench Header & Toolbar */}
      <LedgerCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <span className="font-semibold text-[var(--color-analytical)]">
                Digital Twin Laboratory
              </span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[var(--color-text-primary)]">{plan.name}</span>
              <StatusBadge tone={scenarioMode === 'custom' ? 'accent' : 'neutral'}>
                Mode: {scenarioMode.toUpperCase()}
              </StatusBadge>
              <StatusBadge tone={statusTone}>{simulatedFinancials.breakEvenStatus}</StatusBadge>
            </div>
            <h1 className="nexora-page-title text-[var(--color-text-primary)]">
              Business Digital Twin Simulator
            </h1>
          </div>

          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
            <Button variant="primary" size="sm" onClick={onRunSimulation}>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Run Simulation</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onUndo} disabled={!canUndo}>
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onResetBaseline}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onDuplicateActiveScenario}>
              <Copy className="h-3.5 w-3.5" />
              <span>Duplicate</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onChangeTab('scenarios')}
            >
              <GitCompare className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Compare</span>
            </Button>
            <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
              <Button variant="ghost" size="sm" onClick={onExportPDF}>
                <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                <span>PDF</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onExportCSV}>
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                <span>CSV</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Scenario Mode Selector + Stress Triggers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel="Scenario preset mode"
              options={PRESET_OPTIONS}
              value={scenarioMode === 'custom' ? 'baseline' : scenarioMode}
              onChange={(mode) => onApplyPreset(mode)}
              variant={scenarioMode === 'custom' ? 'surface' : 'accent'}
              size="xs"
            />
            {scenarioMode === 'custom' && (
              <StatusBadge tone="analytical">Custom Variables Active</StatusBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApplyRawMaterialSpike20}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-warning-subtle)] border border-[var(--color-warning-border)] text-[var(--color-warning)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>+20% Raw Material Cost</span>
            </button>
            <button
              type="button"
              onClick={onApplyDemandDrop15}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] border border-[var(--color-danger-border)] text-[var(--color-danger)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>-15% Monthly Demand</span>
            </button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onAskAdvisor(
                  `Analyze my active ${scenarioMode.toUpperCase()} simulation for ${plan.name}. Explain what happened to revenue, net profit, cash flow, and break-even compared to the baseline, and suggest practical alternatives.`
                )
              }
            >
              <Bot className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Ask AI Advisor</span>
            </Button>
          </div>
        </div>
      </LedgerCard>

      {/* B. Structured Outcomes Ledger (Non-wrapping 2x4 Responsive Readouts) */}
      <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--color-text-primary)]">
            Live Financial Impact vs. Baseline
          </span>
          {isDeviated ? (
            <span className="font-mono-num text-[var(--color-text-secondary)]">
              Baseline Net {formatEGP(baselineFinancials.netProfit, true)} → Simulated{' '}
              <strong
                className={
                  simulatedFinancials.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }
              >
                {formatEGP(simulatedFinancials.netProfit, true)}
              </strong>{' '}
              ({formatEGP(profitDelta, true)})
            </span>
          ) : (
            <span className="text-[var(--color-text-muted)]">
              Operating parameters match baseline
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Revenue Forecast</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.monthlyRevenue)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(revDelta)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Net Profit</p>
            <p
              className={`text-base sm:text-lg font-bold nexora-metric whitespace-nowrap ${
                simulatedFinancials.netProfit >= 0
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-danger)]'
              }`}
            >
              {formatEGP(simulatedFinancials.netProfit, true)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(profitDelta)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Total Costs</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-warning)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.totalMonthlyExpenses)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(costDelta, true)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Monthly Cash Flow</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.monthlyCashFlow, true)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(cashDelta)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Break-Even</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {simulatedFinancials.breakEvenUnits !== null
                ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s`
                : 'Unviable'}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {beDelta === null
                ? '—'
                : beDelta === 0
                  ? 'Matches baseline'
                  : `${beDelta > 0 ? `+${beDelta}` : beDelta} units`}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Profit Margin</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatPercent(simulatedFinancials.profitMarginPct)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              ROI {formatPercent(simulatedFinancials.roiAnnualPct)}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Capacity Util.</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {simulatedFinancials.capacityUtilizationPct.toFixed(0)}%
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              Cap. Util {simulatedFinancials.capitalUtilizationPct.toFixed(0)}%
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">Risk Score</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`text-base sm:text-lg font-bold nexora-metric whitespace-nowrap ${
                  riskTone === 'danger'
                    ? 'text-[var(--color-danger)]'
                    : riskTone === 'warning'
                      ? 'text-[var(--color-warning)]'
                      : 'text-[var(--color-positive)]'
                }`}
              >
                {simulatedFinancials.overallRiskScore}/100
              </span>
              <StatusBadge tone={riskTone}>{simulatedFinancials.riskLevel}</StatusBadge>
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              CM {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}/{plan.unitLabel}
            </p>
          </div>
        </div>
      </LedgerCard>

      {/* C. Architectural Underline Workbench Navigation */}
      <nav
        aria-label="Simulator modules"
        className="flex items-center gap-1 overflow-x-auto border-b border-[var(--color-border)]"
      >
        {WORKBENCH_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--color-accent)] text-[var(--color-text-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: Control Lab & Break-Even */}
      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <LedgerCard className="xl:col-span-5 p-4 sm:p-5 space-y-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  Operating Variable Controls
                </h2>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  Real-time ledger updates
                </span>
              </div>
              <SegmentedControl
                ariaLabel="Operating variable categories"
                options={CONTROL_GROUPS}
                value={controlGroup}
                onChange={setControlGroup}
                size="xs"
                variant="accent"
              />
            </div>

            <div className="space-y-4">
              {controlSpecs[controlGroup].map((spec) => {
                const val = variables[spec.key];
                const base = plan.baselineVariables[spec.key];
                const changed = Math.abs(val - base) > 0.001;
                return (
                  <div
                    key={spec.key}
                    className="space-y-2 pb-3.5 border-b border-[var(--color-border)] last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`ctrl-${spec.key}`}
                        className="text-xs font-medium text-[var(--color-text-primary)]"
                      >
                        {spec.label}
                      </label>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          id={`ctrl-${spec.key}`}
                          name={`ctrl-${spec.key}`}
                          type="number"
                          min={spec.min}
                          step={spec.step}
                          value={val}
                          onChange={(e) =>
                            onChangeVariable(spec.key, Number(e.target.value) || 0)
                          }
                          className="w-22 min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] px-2 py-1 text-right text-xs font-mono-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                        <span className="text-[11px] text-[var(--color-text-muted)] w-9">
                          {spec.suffix}
                        </span>
                      </div>
                    </div>
                    <input
                      id={`range-${spec.key}`}
                      aria-label={spec.label}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={Math.min(spec.max, Math.max(spec.min, val))}
                      onChange={(e) => onChangeVariable(spec.key, Number(e.target.value))}
                      className="nexora-slider"
                    />
                    <div className="flex justify-between text-[11px] font-mono-num">
                      <span className="text-[var(--color-text-muted)]">Baseline: {base}</span>
                      <span
                        className={
                          changed
                            ? 'text-[var(--color-accent)] font-semibold'
                            : 'text-[var(--color-text-muted)]'
                        }
                      >
                        {changed
                          ? `${val > base ? '+' : ''}${(val - base).toFixed(1)}`
                          : 'Unchanged'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </LedgerCard>

          <div className="xl:col-span-7 space-y-5">
            <LedgerCard className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Cost-Volume-Profit &amp; Break-Even Curve
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Unit economics sensitivity across monthly sales volume
                  </p>
                </div>
                <StatusBadge tone="positive">
                  CM: {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}/{plan.unitLabel}
                </StatusBadge>
              </div>
              <BreakEvenCurveChart
                variables={variables}
                financials={simulatedFinancials}
                unitLabel={plan.unitLabel}
              />
            </LedgerCard>

            {/* Compact Before / After Comparison Table */}
            <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                  Baseline vs. Simulated Ledger Check
                </h2>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  Instant variance summary
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                      <th className="py-2 pr-3 font-medium">Financial Metric</th>
                      <th className="py-2 px-3 text-right font-medium">Baseline</th>
                      <th className="py-2 px-3 text-right font-medium">Simulated</th>
                      <th className="py-2 pl-3 text-right font-medium">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] font-mono-num">
                    <tr>
                      <td className="py-2 pr-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        Monthly Revenue
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.monthlyRevenue)}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.monthlyRevenue)}
                      </td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        {renderDeltaLabel(revDelta)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        Total Monthly Expenses
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.totalMonthlyExpenses)}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.totalMonthlyExpenses)}
                      </td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        {renderDeltaLabel(costDelta, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        Net Profit
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.netProfit, true)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-semibold whitespace-nowrap ${
                          simulatedFinancials.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(simulatedFinancials.netProfit, true)}
                      </td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        {renderDeltaLabel(profitDelta)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        Break-Even Threshold
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {baselineFinancials.breakEvenUnits !== null
                          ? `${baselineFinancials.breakEvenUnits} ${plan.unitLabel}s`
                          : 'Unviable'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {simulatedFinancials.breakEvenUnits !== null
                          ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s`
                          : 'Unviable'}
                      </td>
                      <td className="py-2 pl-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {beDelta === null
                          ? '—'
                          : beDelta === 0
                            ? '0'
                            : `${beDelta > 0 ? `+${beDelta}` : beDelta} units`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </LedgerCard>

            {/* Save Scenario Snapshot Box */}
            <LedgerCard className="p-5 space-y-3">
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                Save Current Simulation to Scenario Laboratory
              </h2>
              <form onSubmit={handleSaveSnapshot} className="flex flex-wrap items-center gap-2.5">
                <InputField
                  id="save-scenario-name"
                  name="scenarioName"
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Scenario name (e.g., +20% Beans & -15% Demand)"
                  className="flex-1 min-w-[200px]"
                  required
                />
                <InputField
                  id="save-scenario-notes"
                  name="scenarioNotes"
                  type="text"
                  value={scenarioNotes}
                  onChange={(e) => setScenarioNotes(e.target.value)}
                  placeholder="Assumption notes"
                  className="flex-1 min-w-[160px]"
                />
                <Button type="submit" variant="primary" size="md">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>Save Scenario</span>
                </Button>
              </form>
            </LedgerCard>
          </div>
        </div>
      )}

      {/* TAB 2: Scenario Laboratory */}
      {activeTab === 'scenarios' && (
        <LedgerCard className="p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Scenario Laboratory &amp; Multi-Scenario Comparison
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Compare BASELINE, OPTIMISTIC, REALISTIC, PESSIMISTIC, and CUSTOM saved models.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAllComparison((prev) => !prev)}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>{showAllComparison ? 'Comparing All Scenarios' : 'Compare All Scenarios'}</span>
            </Button>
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

          {plan.savedScenarios.length === 0 ? (
            <EmptyState
              title="No saved scenarios yet"
              description="Save snapshots from Control Lab to track alternative operating conditions side by side."
            />
          ) : (
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2.5 pr-3 font-medium">Scenario</th>
                    <th className="py-2.5 px-3 text-right font-medium">Revenue</th>
                    <th className="py-2.5 px-3 text-right font-medium">Total Cost</th>
                    <th className="py-2.5 px-3 text-right font-medium">Net Profit</th>
                    <th className="py-2.5 px-3 text-right font-medium">vs Baseline</th>
                    <th className="py-2.5 px-3 text-right font-medium">Break-Even</th>
                    <th className="py-2.5 px-3 text-right font-medium">Risk</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {plan.savedScenarios.map((s) => {
                    const diff = s.financials.netProfit - baselineFinancials.netProfit;
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                      >
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[var(--color-text-primary)]">
                            {s.name}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">{s.notes}</p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                          {formatEGP(s.financials.monthlyRevenue)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                          {formatEGP(s.financials.totalMonthlyExpenses)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                            s.financials.netProfit >= 0
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-danger)]'
                          }`}
                        >
                          {formatEGP(s.financials.netProfit, true)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                          {diff === 0 ? '—' : formatEGP(diff, true)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                          {s.financials.breakEvenUnits ?? 'Unviable'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                          {s.financials.overallRiskScore}/100
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onLoadScenario(s)}
                              className="text-[var(--color-accent)] font-semibold hover:underline cursor-pointer"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteScenario(s.id)}
                              aria-label={`Delete ${s.name}`}
                              className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors cursor-pointer"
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
          )}
        </LedgerCard>
      )}

      {/* TAB 3: Sensitivity Analysis */}
      {activeTab === 'sensitivity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Single-Variable Shock Explorer
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Test how one cost, price, or demand assumption shifts outcomes independently.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="sens-variable"
                  className="nexora-label block"
                >
                  Select Variable
                </label>
                <SelectField
                  id="sens-variable"
                  name="sensitivityVariable"
                  value={selectedSensVar}
                  onChange={(e) =>
                    setSelectedSensVar(e.target.value as keyof OperatingVariables)
                  }
                >
                  <option value="unitRawMaterialCost">
                    Raw Material Cost / {plan.unitLabel}
                  </option>
                  <option value="monthlySalesVolume">Monthly Sales Volume</option>
                  <option value="sellingPrice">Product Selling Price</option>
                  <option value="rentExpenses">Monthly Rent</option>
                  <option value="monthlyMarketingBudget">Marketing Spend</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sens-shock-range"
                  className="nexora-label font-mono-num block"
                >
                  Shock Magnitude:{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {sensShockPct > 0 ? `+${sensShockPct}%` : `${sensShockPct}%`}
                  </strong>
                </label>
                <input
                  id="sens-shock-range"
                  type="range"
                  min={-40}
                  max={100}
                  step={5}
                  value={sensShockPct}
                  onChange={(e) => setSensShockPct(Number(e.target.value))}
                  className="nexora-slider"
                />
              </div>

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
                    className="min-h-[30px] px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] hover:border-[var(--color-border-interactive)] text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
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
                <LedgerCard variant="inset" className="p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      Direct Shock Preview (
                      {sensShockPct > 0 ? `+${sensShockPct}%` : `${sensShockPct}%`})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 font-mono-num">
                    <div>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-sans">
                        New Input Value
                      </span>
                      <p className="font-semibold text-[var(--color-text-primary)] mt-0.5">
                        {customSensitivityPreview[selectedSensVar].toFixed(1)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-sans">
                        Shocked Net Profit
                      </span>
                      <p
                        className={`font-semibold mt-0.5 ${
                          shockedFin.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(shockedFin.netProfit, true)} (
                        {formatEGP(shockedProfitDiff, true)})
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    Shocked Break-Even:{' '}
                    {shockedFin.breakEvenUnits !== null
                      ? `${shockedFin.breakEvenUnits} ${plan.unitLabel}s/mo`
                      : 'Unviable Margin'}
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      onChangeVariable(
                        selectedSensVar,
                        Math.round(customSensitivityPreview[selectedSensVar] * 100) / 100
                      )
                    }
                  >
                    Apply Shock to Active Simulation
                  </Button>
                </LedgerCard>
              );
            })()}
          </LedgerCard>

          <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Ranked Influence &amp; Tornado Sensitivity Chart
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Variables ordered from highest to lowest monthly net profit swing around baseline.
              </p>
            </div>
            <SensitivityTornadoChart
              rows={sensitivityRows}
              baseProfit={simulatedFinancials.netProfit}
            />
          </LedgerCard>
        </div>
      )}

      {/* TAB 4: Monte Carlo Risk Simulation */}
      {activeTab === 'montecarlo' && (
        <LedgerCard className="p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Monte Carlo Uncertainty Simulation
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Runs {monteCarloResult.trials} randomized triangular-distribution trials using
                reproducible seed #{monteCarloConfig.seed + mcSeedBump}.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setMcSeedBump((b) => b + 1)}
            >
              <Dices className="h-3.5 w-3.5" />
              <span>Re-run {monteCarloConfig.trials} Trials</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="mc-demand-var" className="nexora-label font-mono-num block">
                Demand Uncertainty (±{monteCarloConfig.demandVariancePct}%)
              </label>
              <input
                id="mc-demand-var"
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
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mc-raw-var" className="nexora-label font-mono-num block">
                Raw Material Variance (±{monteCarloConfig.rawMaterialVariancePct}%)
              </label>
              <input
                id="mc-raw-var"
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
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mc-price-var" className="nexora-label font-mono-num block">
                Selling Price Variance (±{monteCarloConfig.priceVariancePct}%)
              </label>
              <input
                id="mc-price-var"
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
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mc-opex-var" className="nexora-label font-mono-num block">
                Operating Expense Variance (±{monteCarloConfig.operatingExpenseVariancePct}%)
              </label>
              <input
                id="mc-opex-var"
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
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">Median Monthly Profit</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
                {formatEGP(monteCarloResult.medianProfit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">10th Pct (Downside)</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-warning)] whitespace-nowrap">
                {formatEGP(monteCarloResult.p10Profit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">90th Pct (Upside)</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-positive)] whitespace-nowrap">
                {formatEGP(monteCarloResult.p90Profit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">Negative Result Prob.</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-danger)] whitespace-nowrap">
                {monteCarloResult.negativeOutcomeProbabilityPct}%
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1 col-span-2 sm:col-span-2 lg:col-span-1">
              <p className="nexora-label">12M Cash Balance Range</p>
              <p className="text-xs font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(monteCarloResult.minCashBalance12M)} –{' '}
                {formatEGP(monteCarloResult.maxCashBalance12M)}
              </p>
            </LedgerCard>
          </div>

          <MonteCarloHistogramChart result={monteCarloResult} />

          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-3 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
            <Info className="h-4 w-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
            <span>
              Monte Carlo distributions illustrate statistical sensitivity across your chosen
              probability ranges—they are model-based stress outcomes, not guarantees of real-world
              results.
            </span>
          </div>
        </LedgerCard>
      )}

      {/* TAB 5: Time-Based Business Simulation (1M - 24M) */}
      {activeTab === 'timeline' && (
        <LedgerCard className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Time-Based Business Trajectory
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Models compounded demand growth ({variables.demandGrowthRatePct}%/mo), inventory
                capital needs, and step-hiring capacity thresholds.
              </p>
            </div>
            <SegmentedControl
              ariaLabel="Time horizon months"
              options={HORIZON_OPTIONS}
              value={String(horizon) as '1' | '3' | '6' | '12' | '24'}
              onChange={(val) => setHorizon(Number(val) as TimeHorizonMonths)}
              variant="accent"
              size="xs"
            />
          </div>

          <TimeHorizonChart
            projection={simulatedFinancials.twentyFourMonthProjection}
            horizon={horizon}
          />

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2.5 pr-3 font-medium">Month</th>
                  <th className="py-2.5 px-3 text-right font-medium">Units Sold</th>
                  <th className="py-2.5 px-3 text-right font-medium">Revenue</th>
                  <th className="py-2.5 px-3 text-right font-medium">Expenses</th>
                  <th className="py-2.5 px-3 text-right font-medium">Net Profit</th>
                  <th className="py-2.5 px-3 text-right font-medium">Cash Balance</th>
                  <th className="py-2.5 px-3 text-right font-medium">Inventory Val.</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Staffing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {simulatedFinancials.twentyFourMonthProjection
                  .slice(0, horizon)
                  .map((pt) => (
                    <tr
                      key={pt.month}
                      className="hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                    >
                      <td className="py-2 pr-3 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {pt.label}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">{pt.unitsSold}</td>
                      <td className="py-2 px-3 text-right font-mono-num text-[var(--color-analytical)] whitespace-nowrap">
                        {formatEGP(pt.revenue)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num whitespace-nowrap">
                        {formatEGP(pt.expenses)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          pt.monthlyNetProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(pt.monthlyNetProfit, true)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(pt.cashBalance)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(pt.inventoryValue)}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono-num whitespace-nowrap">
                        {pt.recommendedEmployees} staff
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </LedgerCard>
      )}
    </div>
  );
};
