import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  formatInteger,
  formatMonthShort,
  formatNumber,
  formatPercentValue,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
  localizeSensitivityRow,
  translateBreakEvenStatus,
  translateRiskLevel,
  translateScenarioMode,
} from '../../i18n';
import {
  Button,
  DataOriginBadge,
  EmptyState,
  IncompleteFinancialsCard,
  InputField,
  LedgerCard,
  SegmentedControl,
  SelectField,
  StatusBadge,
  UnverifiedReviewBanner,
  VentureImage,
} from '../common/UiPrimitives';
import { VENTURE_IMAGES, resolveVentureImage } from '../../lib/ventureAssets';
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
  onOpenBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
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
  onOpenBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t, i18n } = useTranslation();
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

  const planMeta = getLocalizedPlanMeta(plan, t);
  const unit = planMeta.unitLabel;
  const currencyCode = t('common.units.currencyCode');
  const activeModeLabel = translateScenarioMode(scenarioMode, t);
  const displayModeBadge =
    i18n.language === 'ar' ? activeModeLabel : activeModeLabel.toUpperCase();

  const presetOptions = useMemo(
    () =>
      [
        { id: 'baseline', label: translateScenarioMode('baseline', t) },
        { id: 'optimistic', label: translateScenarioMode('optimistic', t) },
        { id: 'realistic', label: translateScenarioMode('realistic', t) },
        { id: 'pessimistic', label: translateScenarioMode('pessimistic', t) },
      ] as const,
    [t]
  );

  const workbenchTabs = useMemo<ReadonlyArray<{ id: SimulatorTab; label: string }>>(
    () => [
      { id: 'controls', label: t('simulator.tabs.controls') },
      { id: 'scenarios', label: t('simulator.tabs.scenarios') },
      { id: 'sensitivity', label: t('simulator.tabs.sensitivity') },
      { id: 'montecarlo', label: t('simulator.tabs.montecarlo') },
      { id: 'timeline', label: t('simulator.tabs.timeline') },
    ],
    [t]
  );

  const controlGroups = useMemo(
    () =>
      [
        { id: 'pricing', label: t('simulator.controlGroups.pricing') },
        { id: 'demand', label: t('simulator.controlGroups.demand') },
        { id: 'costs', label: t('simulator.controlGroups.costs') },
        { id: 'operations', label: t('simulator.controlGroups.operations') },
        { id: 'marketing', label: t('simulator.controlGroups.marketing') },
      ] as const,
    [t]
  );

  const horizonOptions = useMemo(
    () =>
      [
        { id: '1', label: t('simulator.horizons.h1') },
        { id: '3', label: t('simulator.horizons.h3') },
        { id: '6', label: t('simulator.horizons.h6') },
        { id: '12', label: t('simulator.horizons.h12') },
        { id: '24', label: t('simulator.horizons.h24') },
      ] as const,
    [t]
  );

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;
  const revDelta = simulatedFinancials.monthlyRevenue - baselineFinancials.monthlyRevenue;
  const costDelta =
    simulatedFinancials.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses;
  const outflowDelta =
    simulatedFinancials.totalMonthlyOutflows - baselineFinancials.totalMonthlyOutflows;
  const opProfitDelta =
    simulatedFinancials.operatingProfit - baselineFinancials.operatingProfit;
  const taxDelta =
    simulatedFinancials.applicableTaxes - baselineFinancials.applicableTaxes;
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
        plan.unitLabel,
        plan.dataProvenance
      ).map((row) => localizeSensitivityRow(row, plan.unitLabel, t)),
    [plan.availableCapital, plan.capitalAllocation, variables, plan.unitLabel, plan.dataProvenance, t]
  );

  const monteCarloResult = useMemo(
    () =>
      runMonteCarloSimulation(
        plan.availableCapital,
        plan.capitalAllocation,
        variables,
        { ...monteCarloConfig, seed: monteCarloConfig.seed + mcSeedBump },
        plan.dataProvenance
      ),
    [plan.availableCapital, plan.capitalAllocation, variables, monteCarloConfig, mcSeedBump, plan.dataProvenance]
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
        t('simulator.defaultNoteTemplate', {
          mode: displayModeBadge,
          price: formatEGP(variables.sellingPrice),
          cost: formatEGPDecimal(variables.unitRawMaterialCost),
          vol: formatInteger(variables.monthlySalesVolume),
        })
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
        label: t('simulator.vars.sellingPrice', { unit }),
        min: 1,
        max: Math.max(200, Math.round(plan.baselineVariables.sellingPrice * 2.5)),
        step: 1,
        suffix: currencyCode,
      },
      {
        key: 'discountPct',
        label: t('simulator.vars.discountPct'),
        min: 0,
        max: 50,
        step: 0.5,
        suffix: '%',
      },
      {
        key: 'avgTransactionValue',
        label: t('simulator.vars.avgTransactionValue'),
        min: 10,
        max: Math.max(300, Math.round(plan.baselineVariables.avgTransactionValue * 2.5)),
        step: 2,
        suffix: currencyCode,
      },
    ],
    demand: [
      {
        key: 'expectedCustomers',
        label: t('simulator.vars.expectedCustomers'),
        min: 0,
        max: Math.max(1000, Math.round(plan.baselineVariables.expectedCustomers * 2.5)),
        step: 10,
        suffix: t('common.units.custShort'),
      },
      {
        key: 'monthlySalesVolume',
        label: t('simulator.vars.monthlySalesVolume', { unit }),
        min: 0,
        max: Math.max(1500, Math.round(plan.baselineVariables.productionCapacity * 1.5)),
        step: 10,
        suffix: unit,
      },
      {
        key: 'customerRetentionPct',
        label: t('simulator.vars.customerRetentionPct'),
        min: 20,
        max: 100,
        step: 1,
        suffix: '%',
      },
      {
        key: 'demandGrowthRatePct',
        label: t('simulator.vars.demandGrowthRatePct'),
        min: -10,
        max: 20,
        step: 0.5,
        suffix: '%',
      },
    ],
    costs: [
      {
        key: 'unitRawMaterialCost',
        label: t('simulator.vars.unitRawMaterialCost', { unit }),
        min: 0.5,
        max: Math.max(80, Math.round(plan.baselineVariables.unitRawMaterialCost * 2.5)),
        step: 0.2,
        suffix: currencyCode,
      },
      {
        key: 'supplierPriceChangePct',
        label: t('simulator.vars.supplierPriceChangePct'),
        min: -30,
        max: 100,
        step: 1,
        suffix: '%',
      },
      {
        key: 'laborExpenses',
        label: t('simulator.vars.laborExpenses'),
        min: 0,
        max: Math.max(25000, Math.round(plan.baselineVariables.laborExpenses * 2.5)),
        step: 250,
        suffix: currencyCode,
      },
      {
        key: 'rentExpenses',
        label: t('simulator.vars.rentExpenses'),
        min: 0,
        max: Math.max(25000, Math.round(plan.baselineVariables.rentExpenses * 2.5)),
        step: 250,
        suffix: currencyCode,
      },
      {
        key: 'utilitiesExpenses',
        label: t('simulator.vars.utilitiesExpenses'),
        min: 0,
        max: 10000,
        step: 100,
        suffix: currencyCode,
      },
      {
        key: 'transportationExpenses',
        label: t('simulator.vars.transportationExpenses'),
        min: 0,
        max: 10000,
        step: 100,
        suffix: currencyCode,
      },
      {
        key: 'taxRatePct',
        label: t('simulator.vars.taxRatePct'),
        min: 0,
        max: 35,
        step: 0.5,
        suffix: '%',
      },
    ],
    operations: [
      {
        key: 'productionCapacity',
        label: t('simulator.vars.productionCapacity', { unit }),
        min: 50,
        max: Math.max(2000, Math.round(plan.baselineVariables.productionCapacity * 2)),
        step: 25,
        suffix: unit,
      },
      {
        key: 'operationalEfficiencyPct',
        label: t('simulator.vars.operationalEfficiencyPct'),
        min: 40,
        max: 120,
        step: 1,
        suffix: '%',
      },
      {
        key: 'employeeCount',
        label: t('simulator.vars.employeeCount'),
        min: 1,
        max: 25,
        step: 1,
        suffix: t('common.units.staffUnit'),
      },
      {
        key: 'productionWastePct',
        label: t('simulator.vars.productionWastePct'),
        min: 0,
        max: 25,
        step: 0.5,
        suffix: '%',
      },
      {
        key: 'inventoryBufferDays',
        label: t('simulator.vars.inventoryBufferDays'),
        min: 1,
        max: 60,
        step: 1,
        suffix: t('common.units.daysUnit'),
      },
    ],
    marketing: [
      {
        key: 'monthlyMarketingBudget',
        label: t('simulator.vars.monthlyMarketingBudget'),
        min: 0,
        max: Math.max(15000, Math.round(plan.baselineVariables.monthlyMarketingBudget * 4)),
        step: 250,
        suffix: currencyCode,
      },
      {
        key: 'adConversionRatePct',
        label: t('simulator.vars.adConversionRatePct'),
        min: 0.5,
        max: 15,
        step: 0.2,
        suffix: '%',
      },
      {
        key: 'customerAcquisitionCost',
        label: t('simulator.vars.customerAcquisitionCost'),
        min: 5,
        max: 500,
        step: 5,
        suffix: currencyCode,
      },
      {
        key: 'digitalChannelSharePct',
        label: t('simulator.vars.digitalChannelSharePct'),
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
      return (
        <span className="text-[var(--color-text-muted)]">
          {t('simulator.matchesBaseline')}
        </span>
      );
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
        {t('simulator.vsBase', { delta: formatEGP(delta, true) })}
      </span>
    );
  };

  const twinHeroImage =
    plan.id === 'demo-nova-coffee-lab' || /coffee|cafe|café|قهوة|كافيه/i.test(plan.industry)
      ? VENTURE_IMAGES.digitalTwinCafe
      : resolveVentureImage({
          industry: plan.industry,
          sector: plan.sector,
          title: plan.name,
          businessType: plan.businessType,
        });

  return (
    <div className="space-y-5">
      {/* A. Digital Twin Virtual Model Hero Banner & Workbench Toolbar */}
      <LedgerCard variant="elevated" className="overflow-hidden group">
        <div className="relative h-32 sm:h-40 w-full overflow-hidden border-b border-[var(--color-border)]">
          <VentureImage
            src={twinHeroImage}
            alt={planMeta.name}
            className="h-full w-full"
            overlayClassName="bg-gradient-to-t from-[#14070D] via-[#14070D]/55 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <StatusBadge tone="accent">{t('simulator.virtualModelBadge')}</StatusBadge>
                <DataOriginBadge
                  origin={simulatedFinancials.completeness.dataOrigin}
                  isDemo={plan.isHypotheticalDemo}
                  isForecast
                />
                <StatusBadge tone={scenarioMode === 'custom' ? 'accent' : 'neutral'}>
                  {t('simulator.modeBadge', { mode: displayModeBadge })}
                </StatusBadge>
                <StatusBadge tone={statusTone}>
                  {translateBreakEvenStatus(simulatedFinancials.breakEvenStatus, t)}
                </StatusBadge>
              </div>
              <h1 className="nexora-page-title text-white drop-shadow-sm">
                {t('simulator.title')} — {planMeta.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <span className="font-semibold text-[var(--color-accent-soft)]">
                {t('simulator.breadcrumb')}
              </span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[var(--color-text-primary)]">{planMeta.name}</span>
            </div>

          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
            <Button variant="primary" size="sm" onClick={onRunSimulation}>
              <Play className="h-3.5 w-3.5 fill-current rtl-flip" />
              <span>{t('simulator.runSimulation')}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onUndo} disabled={!canUndo}>
              <Undo2 className="h-3.5 w-3.5 rtl-flip" />
              <span>{t('simulator.undo')}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onResetBaseline}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('simulator.reset')}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={onDuplicateActiveScenario}>
              <Copy className="h-3.5 w-3.5" />
              <span>{t('simulator.duplicate')}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onChangeTab('scenarios')}
            >
              <GitCompare className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>{t('simulator.compare')}</span>
            </Button>
            <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
              <Button variant="ghost" size="sm" onClick={onExportPDF}>
                <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                <span>{t('simulator.pdf')}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onExportCSV}>
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                <span>{t('simulator.csv')}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Scenario Mode Selector + Stress Triggers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel={t('simulator.presetAria')}
              options={presetOptions}
              value={scenarioMode === 'custom' ? 'baseline' : scenarioMode}
              onChange={(mode) => onApplyPreset(mode)}
              variant={scenarioMode === 'custom' ? 'surface' : 'accent'}
              size="xs"
            />
            {scenarioMode === 'custom' && (
              <StatusBadge tone="analytical">{t('simulator.customActive')}</StatusBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApplyRawMaterialSpike20}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-warning-subtle)] border border-[var(--color-warning-border)] text-[var(--color-warning)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>{t('simulator.stressRaw20')}</span>
            </button>
            <button
              type="button"
              onClick={onApplyDemandDrop15}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] border border-[var(--color-danger-border)] text-[var(--color-danger)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              <span>{t('simulator.stressDemand15')}</span>
            </button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onAskAdvisor(
                  t('simulator.advisorPromptTemplate', {
                    mode: displayModeBadge,
                    name: planMeta.name,
                  })
                )
              }
            >
              <Bot className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>{t('simulator.askAiAdvisor')}</span>
            </Button>
          </div>
        </div>
        </div>
      </LedgerCard>

      <UnverifiedReviewBanner
        completeness={simulatedFinancials.completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={onOpenBuilder}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-s-2 border-s-[var(--color-analytical)] bg-[var(--color-surface-secondary)] px-4 py-2.5 flex items-start gap-2 text-xs text-[var(--color-text-secondary)]">
        <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
        <span>{t('common.provenance.simulatorNotice')}</span>
      </div>

      {!simulatedFinancials.completeness.canComputeFullProfitability ? (
        <IncompleteFinancialsCard
          missingFields={simulatedFinancials.completeness.missingFields}
          providedCount={simulatedFinancials.completeness.providedRequiredCount}
          totalCount={simulatedFinancials.completeness.totalRequiredCount}
          onOpenBuilder={onOpenBuilder}
        />
      ) : (
        <>
      {/* B. Structured Outcomes Ledger (Non-wrapping 2x4 Responsive Readouts) */}
      <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--color-text-primary)]">
            {t('simulator.liveImpactTitle')}
          </span>
          {isDeviated ? (
            <span className="font-mono-num text-[var(--color-text-secondary)]">
              {t('simulator.baselineNetPrefix', {
                base: formatEGP(baselineFinancials.netProfit, true),
              })}{' '}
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
              {t('simulator.paramsMatchBaseline')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.revenueForecast')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.monthlyRevenue)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(revDelta)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.netProfit')}</p>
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
            <p className="nexora-label">{t('simulator.totalCosts')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-warning)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.totalMonthlyOutflows)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(outflowDelta, true)}</p>
            <p className="text-[10px] font-mono-num text-[var(--color-text-muted)] truncate">
              {t('simulator.operatingPlusTaxSub', {
                opCost: formatEGP(simulatedFinancials.totalMonthlyExpenses),
                tax: formatEGP(simulatedFinancials.applicableTaxes),
              })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.monthlyCashFlow')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatEGP(simulatedFinancials.monthlyCashFlow, true)}
            </p>
            <p className="text-[11px] font-mono-num">{renderDeltaLabel(cashDelta)}</p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.breakEven')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {simulatedFinancials.breakEvenUnits !== null
                ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${unit}`
                : t('common.units.unviable')}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {beDelta === null
                ? '—'
                : beDelta === 0
                  ? t('simulator.matchesBaseline')
                  : t('simulator.deltaUnits', {
                      val: beDelta > 0 ? `+${beDelta}` : `${beDelta}`,
                    })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.profitMargin')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatPercent(simulatedFinancials.profitMarginPct)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {t('simulator.roiLine', { pct: formatPercent(simulatedFinancials.roiAnnualPct) })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.capacityUtil')}</p>
            <p className="text-base sm:text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatPercentValue(simulatedFinancials.capacityUtilizationPct, false, 0)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {t('simulator.capUtilLine', {
                pct: simulatedFinancials.capitalUtilizationPct.toFixed(0),
              })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1 min-w-0">
            <p className="nexora-label">{t('simulator.riskScore')}</p>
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
                {formatInteger(simulatedFinancials.overallRiskScore)}/100
              </span>
              <StatusBadge tone={riskTone}>
                {translateRiskLevel(simulatedFinancials.riskLevel, t)}
              </StatusBadge>
            </div>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {t('simulator.cmLine', {
                val: formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit),
                unit,
              })}
            </p>
          </div>
        </div>
      </LedgerCard>

      {/* C. Architectural Underline Workbench Navigation */}
      <nav
        aria-label={t('simulator.modulesAria')}
        className="flex items-center gap-1 overflow-x-auto border-b border-[var(--color-border)]"
      >
        {workbenchTabs.map((tab) => {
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
                  {t('simulator.varControlsTitle')}
                </h2>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  {t('simulator.varControlsSub')}
                </span>
              </div>
              <SegmentedControl
                ariaLabel={t('simulator.varCategoriesAria')}
                options={controlGroups}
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
                          dir="ltr"
                          type="number"
                          min={spec.min}
                          step={spec.step}
                          value={val}
                          onChange={(e) =>
                            onChangeVariable(spec.key, Number(e.target.value) || 0)
                          }
                          className="w-22 min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] px-2 py-1 text-end text-xs font-mono-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                        <span className="text-[11px] text-[var(--color-text-muted)] w-10">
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
                      <span className="text-[var(--color-text-muted)]">
                        {t('simulator.baselineValue', { val: base })}
                      </span>
                      <span
                        className={
                          changed
                            ? 'text-[var(--color-accent)] font-semibold'
                            : 'text-[var(--color-text-muted)]'
                        }
                      >
                        {changed
                          ? `${val > base ? '+' : ''}${(val - base).toFixed(1)}`
                          : t('simulator.unchanged')}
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
                    {t('simulator.cvpTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {t('simulator.cvpSub')}
                  </p>
                </div>
                <StatusBadge tone="positive">
                  {t('simulator.cmLine', {
                    val: formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit),
                    unit,
                  })}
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
                  {t('simulator.beforeAfterTitle')}
                </h2>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  {t('simulator.beforeAfterSub')}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                      <th className="py-2 pe-3 font-medium">{t('simulator.colFinancialMetric')}</th>
                      <th className="py-2 px-3 text-end font-medium">{t('simulator.colBaseline')}</th>
                      <th className="py-2 px-3 text-end font-medium">{t('simulator.colSimulated')}</th>
                      <th className="py-2 ps-3 text-end font-medium">{t('simulator.colDelta')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] font-mono-num">
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowMonthlyRevenue')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.monthlyRevenue)}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.monthlyRevenue)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(revDelta)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowTotalExpenses')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.totalMonthlyExpenses)}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.totalMonthlyExpenses)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(costDelta, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowOperatingProfit')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.operatingProfit, true)}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.operatingProfit, true)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(opProfitDelta)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowTaxes')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.applicableTaxes)}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.applicableTaxes)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(taxDelta, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowTotalOutflows')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.totalMonthlyOutflows)}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(simulatedFinancials.totalMonthlyOutflows)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(outflowDelta, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowNetProfit')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(baselineFinancials.netProfit, true)}
                      </td>
                      <td
                        className={`py-2 px-3 text-end font-semibold whitespace-nowrap ${
                          simulatedFinancials.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(simulatedFinancials.netProfit, true)}
                      </td>
                      <td className="py-2 ps-3 text-end whitespace-nowrap">
                        {renderDeltaLabel(profitDelta)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pe-3 font-sans font-medium text-[var(--color-text-secondary)]">
                        {t('simulator.rowBreakEvenThreshold')}
                      </td>
                      <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {baselineFinancials.breakEvenUnits !== null
                          ? `${formatInteger(baselineFinancials.breakEvenUnits)} ${unit}`
                          : t('common.units.unviable')}
                      </td>
                      <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {simulatedFinancials.breakEvenUnits !== null
                          ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${unit}`
                          : t('common.units.unviable')}
                      </td>
                      <td className="py-2 ps-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                        {beDelta === null
                          ? '—'
                          : beDelta === 0
                            ? '0'
                            : t('simulator.deltaUnits', {
                                val: beDelta > 0 ? `+${beDelta}` : `${beDelta}`,
                              })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </LedgerCard>

            {/* Save Scenario Snapshot Box */}
            <LedgerCard className="p-5 space-y-3">
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                {t('simulator.saveBoxTitle')}
              </h2>
              <form onSubmit={handleSaveSnapshot} className="flex flex-wrap items-center gap-2.5">
                <InputField
                  id="save-scenario-name"
                  name="scenarioName"
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder={t('simulator.saveNamePlaceholder')}
                  className="flex-1 min-w-[200px]"
                  required
                />
                <InputField
                  id="save-scenario-notes"
                  name="scenarioNotes"
                  type="text"
                  value={scenarioNotes}
                  onChange={(e) => setScenarioNotes(e.target.value)}
                  placeholder={t('simulator.saveNotesPlaceholder')}
                  className="flex-1 min-w-[160px]"
                />
                <Button type="submit" variant="primary" size="md">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>{t('simulator.saveScenarioBtn')}</span>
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
                {t('simulator.labTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('simulator.labSub')}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAllComparison((prev) => !prev)}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>
                {showAllComparison ? t('simulator.comparingAll') : t('simulator.compareAll')}
              </span>
            </Button>
          </div>

          {showAllComparison && (
            <ScenarioComparisonChart
              scenarios={[
                {
                  name: t('simulator.activeScenarioChart', { mode: displayModeBadge }),
                  revenue: simulatedFinancials.monthlyRevenue,
                  expenses: simulatedFinancials.totalMonthlyOutflows,
                  netProfit: simulatedFinancials.netProfit,
                },
                ...plan.savedScenarios.map((s) => ({
                  name: getLocalizedScenarioText(s, t).name,
                  revenue: s.financials.monthlyRevenue,
                  expenses: s.financials.totalMonthlyOutflows,
                  netProfit: s.financials.netProfit,
                })),
              ]}
            />
          )}

          {plan.savedScenarios.length === 0 ? (
            <EmptyState
              title={t('simulator.noScenariosTitle')}
              description={t('simulator.noScenariosDesc')}
            />
          ) : (
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2.5 pe-3 font-medium">{t('simulator.colScenario')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colRevenue')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colTotalCost')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.netProfit')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colVsBaseline')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.breakEven')}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colRisk')}</th>
                    <th className="py-2.5 ps-3 text-end font-medium">{t('simulator.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {plan.savedScenarios.map((s) => {
                    const diff = s.financials.netProfit - baselineFinancials.netProfit;
                    const sText = getLocalizedScenarioText(s, t);
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                      >
                        <td className="py-3 pe-3">
                          <p className="font-semibold text-[var(--color-text-primary)]">
                            {sText.name}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            {sText.notes}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-end font-mono-num whitespace-nowrap">
                          {formatEGP(s.financials.monthlyRevenue)}
                        </td>
                        <td className="py-3 px-3 text-end font-mono-num whitespace-nowrap">
                          {formatEGP(s.financials.totalMonthlyOutflows)}
                        </td>
                        <td
                          className={`py-3 px-3 text-end font-mono-num font-semibold whitespace-nowrap ${
                            s.financials.netProfit >= 0
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-danger)]'
                          }`}
                        >
                          {formatEGP(s.financials.netProfit, true)}
                        </td>
                        <td className="py-3 px-3 text-end font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                          {diff === 0 ? '—' : formatEGP(diff, true)}
                        </td>
                        <td className="py-3 px-3 text-end font-mono-num whitespace-nowrap">
                          {s.financials.breakEvenUnits !== null
                            ? formatInteger(s.financials.breakEvenUnits)
                            : t('common.units.unviable')}
                        </td>
                        <td className="py-3 px-3 text-end font-mono-num whitespace-nowrap">
                          {formatInteger(s.financials.overallRiskScore)}/100
                        </td>
                        <td className="py-3 ps-3 text-end">
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onLoadScenario(s)}
                              className="text-[var(--color-accent)] font-semibold hover:underline cursor-pointer"
                            >
                              {t('simulator.loadScenario')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteScenario(s.id)}
                              aria-label={t('simulator.deleteScenarioAria', { name: sText.name })}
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
                {t('simulator.sensTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('simulator.sensSub')}
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="sens-variable"
                  className="nexora-label block"
                >
                  {t('simulator.selectVariable')}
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
                    {t('simulator.sensOptRaw', { unit })}
                  </option>
                  <option value="monthlySalesVolume">{t('simulator.sensOptVol')}</option>
                  <option value="sellingPrice">{t('simulator.sensOptPrice')}</option>
                  <option value="rentExpenses">{t('simulator.sensOptRent')}</option>
                  <option value="monthlyMarketingBudget">{t('simulator.sensOptMkt')}</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sens-shock-range"
                  className="nexora-label font-mono-num block"
                >
                  {t('simulator.shockMagnitude')}{' '}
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
                  { label: t('simulator.sensPresetRaw20'), v: 'unitRawMaterialCost' as const, pct: 20 },
                  { label: t('simulator.sensPresetSales15'), v: 'monthlySalesVolume' as const, pct: -15 },
                  { label: t('simulator.sensPresetPrice10'), v: 'sellingPrice' as const, pct: 10 },
                  { label: t('simulator.sensPresetRent25'), v: 'rentExpenses' as const, pct: 25 },
                  { label: t('simulator.sensPresetMkt2x'), v: 'monthlyMarketingBudget' as const, pct: 100 },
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
              const pctLabel = sensShockPct > 0 ? `+${sensShockPct}%` : `${sensShockPct}%`;
              return (
                <LedgerCard variant="inset" className="p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {t('simulator.directShockPreview', { pct: pctLabel })}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 font-mono-num">
                    <div>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-sans">
                        {t('simulator.newInputValue')}
                      </span>
                      <p className="font-semibold text-[var(--color-text-primary)] mt-0.5">
                        {formatNumber(customSensitivityPreview[selectedSensVar], {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-sans">
                        {t('simulator.shockedNetProfit')}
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
                    {t('simulator.shockedBreakEven')}{' '}
                    {shockedFin.breakEvenUnits !== null
                      ? `${formatInteger(shockedFin.breakEvenUnits)} ${unit}${t('common.units.perMonth')}`
                      : t('common.units.unviableMargin')}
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
                    {t('simulator.applyShockBtn')}
                  </Button>
                </LedgerCard>
              );
            })()}
          </LedgerCard>

          <LedgerCard className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('simulator.tornadoTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('simulator.tornadoSub')}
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
                {t('simulator.mcTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('simulator.mcSub', {
                  trials: formatInteger(monteCarloResult.trials),
                  seed: monteCarloConfig.seed + mcSeedBump,
                })}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setMcSeedBump((b) => b + 1)}
            >
              <Dices className="h-3.5 w-3.5" />
              <span>{t('simulator.mcRerun', { trials: formatInteger(monteCarloConfig.trials) })}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="mc-demand-var" className="nexora-label font-mono-num block">
                {t('simulator.mcDemandVar', { pct: monteCarloConfig.demandVariancePct })}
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
                {t('simulator.mcRawVar', { pct: monteCarloConfig.rawMaterialVariancePct })}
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
                {t('simulator.mcPriceVar', { pct: monteCarloConfig.priceVariancePct })}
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
                {t('simulator.mcOpexVar', { pct: monteCarloConfig.operatingExpenseVariancePct })}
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
              <p className="nexora-label">{t('simulator.mcMedian')}</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
                {formatEGP(monteCarloResult.medianProfit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">{t('simulator.mcP10')}</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-warning)] whitespace-nowrap">
                {formatEGP(monteCarloResult.p10Profit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">{t('simulator.mcP90')}</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-positive)] whitespace-nowrap">
                {formatEGP(monteCarloResult.p90Profit, true)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1">
              <p className="nexora-label">{t('simulator.mcNegProb')}</p>
              <p className="text-base font-bold nexora-metric text-[var(--color-danger)] whitespace-nowrap">
                {formatPercentValue(monteCarloResult.negativeOutcomeProbabilityPct, false, 0)}
              </p>
            </LedgerCard>
            <LedgerCard variant="inset" className="p-3.5 space-y-1 col-span-2 sm:col-span-2 lg:col-span-1">
              <p className="nexora-label">{t('simulator.mcCashRange')}</p>
              <p className="text-xs font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(monteCarloResult.minCashBalance12M)} –{' '}
                {formatEGP(monteCarloResult.maxCashBalance12M)}
              </p>
            </LedgerCard>
          </div>

          <MonteCarloHistogramChart result={monteCarloResult} />

          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-3 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
            <Info className="h-4 w-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
            <span>{t('simulator.mcDisclaimer')}</span>
          </div>
        </LedgerCard>
      )}

      {/* TAB 5: Time-Based Business Simulation (1M - 24M) */}
      {activeTab === 'timeline' && (
        <LedgerCard className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('simulator.timelineTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t('simulator.timelineSub', { growth: variables.demandGrowthRatePct })}
              </p>
            </div>
            <SegmentedControl
              ariaLabel={t('simulator.horizonAria')}
              options={horizonOptions}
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
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2.5 pe-3 font-medium">{t('simulator.colMonth')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colUnitsSold')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colRevenue')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colExpenses')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.netProfit')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colCashBalance')}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t('simulator.colInventoryVal')}</th>
                  <th className="py-2.5 ps-3 text-end font-medium">{t('simulator.colStaffing')}</th>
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
                      <td className="py-2 pe-3 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {formatMonthShort(pt.month)}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num">
                        {formatInteger(pt.unitsSold)}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num text-[var(--color-analytical)] whitespace-nowrap">
                        {formatEGP(pt.revenue)}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num whitespace-nowrap">
                        {formatEGP(pt.expenses)}
                      </td>
                      <td
                        className={`py-2 px-3 text-end font-mono-num font-semibold whitespace-nowrap ${
                          pt.monthlyNetProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(pt.monthlyNetProfit, true)}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatEGP(pt.cashBalance)}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatEGP(pt.inventoryValue)}
                      </td>
                      <td className="py-2 ps-3 text-end font-mono-num whitespace-nowrap">
                        {t('common.units.staffCount', { count: pt.recommendedEmployees })}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </LedgerCard>
      )}
        </>
      )}
    </div>
  );
};
