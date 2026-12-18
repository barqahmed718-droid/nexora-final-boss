import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Copy,
  Trash2,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  Cpu,
  Briefcase,
  Archive,
  ArchiveRestore,
  Pencil,
  Compass,
  PlayCircle,
} from 'lucide-react';
import type {
  BusinessPlan,
  BusinessType,
  CalculatedFinancials,
  ScenarioMode,
} from '../../types/nexora';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  formatInteger,
  getLocalizedPlanMeta,
  translateBusinessStage,
  translateBusinessType,
  translateScenarioMode,
} from '../../i18n';
import { resolveVentureImage } from '../../lib/ventureAssets';
import {
  Button,
  ConfirmDialog,
  DataOriginBadge,
  EmptyState,
  LedgerCard,
  SearchInput,
  SegmentedControl,
  StatusBadge,
  UnverifiedReviewBanner,
  VentureImage,
  type StatusTone,
} from '../common/UiPrimitives';

interface BusinessPlansViewProps {
  plans: BusinessPlan[];
  activePlanId: string | null;
  scenarioMode: ScenarioMode;
  simulatedFinancials: CalculatedFinancials | null;
  isDemoWorkspace: boolean;
  onSelectPlan: (planId: string) => void;
  onOpenBuilder: () => void;
  onEditPlan: (plan: BusinessPlan) => void;
  onDuplicatePlan: (planId: string) => void;
  onToggleArchivePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onEnterDemoWorkspace: () => void;
  onOpenDiscover: () => void;
  onExportPlanPDF: (plan: BusinessPlan) => void;
  onExportPlanCSV: (plan: BusinessPlan) => void;
  onLaunchSimulatorForPlan: (planId: string) => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

type TypeFilter = 'All' | BusinessType;
type ArchiveFilter = 'active' | 'archived' | 'all';

export const BusinessPlansView: React.FC<BusinessPlansViewProps> = ({
  plans,
  activePlanId,
  scenarioMode,
  simulatedFinancials,
  isDemoWorkspace,
  onSelectPlan,
  onOpenBuilder,
  onEditPlan,
  onDuplicatePlan,
  onToggleArchivePlan,
  onDeletePlan,
  onEnterDemoWorkspace,
  onOpenDiscover,
  onExportPlanPDF,
  onExportPlanCSV,
  onLaunchSimulatorForPlan,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All');
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>('active');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const typeOptions = useMemo<ReadonlyArray<{ id: TypeFilter; label: string }>>(
    () => [
      { id: 'All', label: t('businesses.allTypes') },
      { id: 'Hybrid', label: translateBusinessType('Hybrid', t) },
      { id: 'Physical', label: translateBusinessType('Physical', t) },
      { id: 'Online', label: translateBusinessType('Online', t) },
    ],
    [t]
  );

  const activeCount = useMemo(() => plans.filter((p) => !p.archived).length, [plans]);
  const archivedCount = useMemo(() => plans.filter((p) => Boolean(p.archived)).length, [plans]);

  const archiveOptions = useMemo<ReadonlyArray<{ id: ArchiveFilter; label: string }>>(
    () => [
      { id: 'active', label: t('businesses.statusFilterActive', { count: activeCount }) },
      { id: 'archived', label: t('businesses.statusFilterArchived', { count: archivedCount }) },
      { id: 'all', label: t('businesses.statusFilterAll', { count: plans.length }) },
    ],
    [t, activeCount, archivedCount, plans.length]
  );

  const activePlan = useMemo(
    () =>
      (activePlanId ? plans.find((p) => p.id === activePlanId) : null) ??
      plans.find((p) => !p.archived) ??
      null,
    [plans, activePlanId]
  );

  const activeMeta = useMemo(
    () => (activePlan ? getLocalizedPlanMeta(activePlan, t) : null),
    [activePlan, t]
  );

  const activeBaselineFinancials = useMemo(
    () =>
      activePlan
        ? calculateFinancials(
            activePlan.availableCapital,
            activePlan.capitalAllocation,
            activePlan.baselineVariables,
            activePlan.dataProvenance,
            {
              updatedAt: activePlan.updatedAt,
              isHypotheticalDemo: activePlan.isHypotheticalDemo,
            }
          )
        : null,
    [activePlan]
  );

  const activeFinancials = activePlan && simulatedFinancials ? simulatedFinancials : activeBaselineFinancials;
  const activeSimDeviates =
    Boolean(activeBaselineFinancials) &&
    Boolean(activeFinancials) &&
    (scenarioMode !== 'baseline' ||
      activeFinancials!.netProfit !== activeBaselineFinancials!.netProfit ||
      activeFinancials!.breakEvenUnits !== activeBaselineFinancials!.breakEvenUnits ||
      activeFinancials!.overallRiskScore !== activeBaselineFinancials!.overallRiskScore);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      const meta = getLocalizedPlanMeta(p, t);
      const matchesStatus =
        archiveFilter === 'all'
          ? true
          : archiveFilter === 'archived'
            ? Boolean(p.archived)
            : !p.archived;
      const matchesType = typeFilter === 'All' || p.businessType === typeFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.industry.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        meta.name.toLowerCase().includes(q) ||
        meta.industry.toLowerCase().includes(q) ||
        meta.location.toLowerCase().includes(q);
      return matchesStatus && matchesType && matchesQuery;
    });
  }, [plans, query, typeFilter, archiveFilter, t]);

  const riskTone = (score: number): StatusTone =>
    score >= 70 ? 'danger' : score >= 48 ? 'warning' : 'positive';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('businesses.breadcrumb')}
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {t('common.units.blueprints', { count: plans.length })}
            </span>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('businesses.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {t('businesses.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isDemoWorkspace && (
            <Button variant="secondary" size="sm" onClick={onEnterDemoWorkspace}>
              <PlayCircle className="h-3.5 w-3.5 text-[var(--color-accent-soft)]" />
              <span>{t('businesses.restoreDemo')}</span>
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={onOpenBuilder}>
            <Plus className="h-3.5 w-3.5" />
            <span>{t('businesses.createBusiness')}</span>
          </Button>
        </div>
      </header>

      {/* Portfolio has ZERO real businesses yet */}
      {plans.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title={t('businesses.zeroBusinessesTitle')}
          description={t('businesses.zeroBusinessesDesc')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button variant="primary" size="md" onClick={onOpenBuilder}>
                <Plus className="h-4 w-4" />
                <span>{t('businesses.createBusiness')}</span>
              </Button>
              <Button variant="secondary" size="md" onClick={onOpenDiscover}>
                <Compass className="h-4 w-4 text-[var(--color-analytical)]" />
                <span>{t('common.workspace.emptyDiscoverBtn')}</span>
              </Button>
              {!isDemoWorkspace && (
                <Button variant="ghost" size="md" onClick={onEnterDemoWorkspace}>
                  <PlayCircle className="h-4 w-4 text-[var(--color-accent-soft)]" />
                  <span>{t('businesses.zeroDemoCta')}</span>
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <>

      {/* Active Model Executive Spotlight */}
      {activePlan && activeMeta && activeFinancials && (
        <LedgerCard variant="elevated" className="group p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
            <div className="flex items-start gap-4 min-w-0 max-w-2xl">
              <VentureImage
                src={resolveVentureImage({
                  industry: activePlan.industry,
                  sector: activePlan.sector,
                  title: activePlan.name,
                  businessType: activePlan.businessType,
                })}
                alt={activeMeta.name}
                className="hidden sm:block w-24 h-20 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] shrink-0"
              />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="positive">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>{t('businesses.activeModel')}</span>
                  </StatusBadge>
                  {activePlan.stage && (
                    <StatusBadge tone="neutral">
                      {translateBusinessStage(activePlan.stage, t)}
                    </StatusBadge>
                  )}
                  <StatusBadge tone={activeSimDeviates ? 'accent' : 'neutral'}>
                    {activeSimDeviates
                      ? t('businesses.activeSimTag', {
                          mode: translateScenarioMode(scenarioMode, t),
                        })
                      : t('businesses.baselineRefTag')}
                  </StatusBadge>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {activeMeta.industry} · {translateBusinessType(activePlan.businessType, t)} ·{' '}
                    {activeMeta.location}
                  </span>
                  {activePlan.isHypotheticalDemo && (
                    <StatusBadge tone="analytical">{t('businesses.hypotheticalDemo')}</StatusBadge>
                  )}
                  <DataOriginBadge
                    origin={activeFinancials.completeness.dataOrigin}
                    isDemo={activePlan.isHypotheticalDemo}
                    isForecast={activeSimDeviates}
                  />
                </div>
                <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
                  {activeMeta.name}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {activeMeta.conceptSummary}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] p-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onExportPlanPDF(activePlan)}
                  className="min-h-[34px] px-2.5"
                >
                  <FileDown className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  <span>{t('businesses.pdf')}</span>
                </Button>
                <span className="h-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onExportPlanCSV(activePlan)}
                  className="min-h-[34px] px-2.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                  <span>{t('businesses.csv')}</span>
                </Button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onDuplicatePlan(activePlan.id)}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t('businesses.duplicate')}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onLaunchSimulatorForPlan(activePlan.id)}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>{t('businesses.simulate')}</span>
              </Button>
            </div>
          </div>

          {/* Primary Metrics & Operating Assumptions */}
          <UnverifiedReviewBanner
            completeness={activeFinancials.completeness}
            isDemo={activePlan.isHypotheticalDemo}
            onEditInBuilder={() => onEditPlan(activePlan)}
            onConfirmAllAssumptions={onConfirmAllAssumptions}
            onVerifyAllActual={onVerifyAllActual}
          />
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-4 text-xs">
              <div>
                <p className="nexora-label">{t('businesses.availableCapital')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {activeFinancials.completeness.canComputeCapital
                    ? formatEGP(activePlan.availableCapital)
                    : t('common.provenance.incompleteShort')}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('businesses.monthlyRevenue')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-analytical)]">
                  {activeFinancials.completeness.canComputeRevenue
                    ? formatEGP(activeFinancials.monthlyRevenue)
                    : t('common.provenance.incompleteShort')}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('businesses.netProfit')}</p>
                <p
                  className={`mt-0.5 font-mono-num font-semibold ${
                    !activeFinancials.completeness.canComputeFullProfitability
                      ? 'text-[var(--color-text-muted)]'
                      : activeFinancials.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                  }`}
                >
                  {activeFinancials.completeness.canComputeFullProfitability
                    ? formatEGP(activeFinancials.netProfit, true)
                    : t('common.provenance.incompleteShort')}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('businesses.breakEven')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {!activeFinancials.completeness.canComputeFullProfitability
                    ? t('common.provenance.incompleteShort')
                    : activeFinancials.breakEvenUnits !== null
                      ? `${formatInteger(activeFinancials.breakEvenUnits)} ${activeMeta.unitLabel}`
                      : t('common.units.unviable')}
                </p>
              </div>
              {activeSimDeviates &&
                activeBaselineFinancials &&
                activeFinancials.completeness.canComputeFullProfitability &&
                activeBaselineFinancials.completeness.canComputeFullProfitability && (
                  <div className="col-span-2 sm:col-span-4 pt-2 border-t border-[var(--color-border)] text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {t('businesses.baselineSummaryLine', {
                      profit: formatEGP(activeBaselineFinancials.netProfit, true),
                      be:
                        activeBaselineFinancials.breakEvenUnits !== null
                          ? `${formatInteger(activeBaselineFinancials.breakEvenUnits)} ${activeMeta.unitLabel}`
                          : t('common.units.unviable'),
                      score: formatInteger(activeBaselineFinancials.overallRiskScore),
                    })}
                  </div>
                )}
            </div>

            <div className="xl:col-span-5 grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="nexora-label">{t('businesses.targetCustomer')}</p>
                <p className="text-[var(--color-text-primary)] leading-snug">
                  {activeMeta.targetCustomer}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="nexora-label">{t('businesses.distribution')}</p>
                <p className="text-[var(--color-text-primary)] leading-snug">
                  {activeMeta.distributionModel}
                </p>
              </div>
            </div>
          </div>
        </LedgerCard>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs">
          <SearchInput
            id="plans-search"
            name="plansSearch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('businesses.searchPlaceholder')}
            aria-label={t('businesses.searchAria')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            options={archiveOptions}
            value={archiveFilter}
            onChange={setArchiveFilter}
            ariaLabel={t('businesses.filterAria')}
            size="xs"
          />
          <SegmentedControl
            options={typeOptions}
            value={typeFilter}
            onChange={setTypeFilter}
            ariaLabel={t('businesses.filterAria')}
            size="xs"
          />
        </div>
      </div>

      {/* Portfolio Blueprint Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title={t('businesses.emptyTitle')}
          description={t('businesses.emptyDesc')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setTypeFilter('All');
                setArchiveFilter('all');
              }}
            >
              {t('businesses.resetFilter')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((p) => {
            const isActive = p.id === activePlanId;
            const meta = getLocalizedPlanMeta(p, t);
            const baselineFin = calculateFinancials(
              p.availableCapital,
              p.capitalAllocation,
              p.baselineVariables,
              p.dataProvenance,
              {
                updatedAt: p.updatedAt,
                isHypotheticalDemo: p.isHypotheticalDemo,
              }
            );
            const fin = isActive && simulatedFinancials ? simulatedFinancials : baselineFin;
            return (
              <LedgerCard
                key={p.id}
                variant={isActive ? 'elevated' : 'default'}
                className={`group p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-[var(--color-accent-soft)]' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <VentureImage
                        src={resolveVentureImage({
                          industry: p.industry,
                          sector: p.sector,
                          title: p.name,
                          businessType: p.businessType,
                        })}
                        alt={meta.name}
                        className="w-14 h-14 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs text-[var(--color-text-muted)] truncate">
                          {meta.industry} · {translateBusinessType(p.businessType, t)} ·{' '}
                          {meta.location}
                          {p.isHypotheticalDemo && ` · ${t('businesses.hypotheticalDemo')}`}
                        </p>
                        <h3 className="text-lg font-bold text-[var(--color-text-primary)] mt-0.5 truncate">
                          {meta.name}
                        </h3>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      {p.archived && (
                        <StatusBadge tone="neutral">{t('businesses.archivedBadge')}</StatusBadge>
                      )}
                      {isActive && !p.archived && (
                        <StatusBadge tone="positive">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t('businesses.active')}</span>
                        </StatusBadge>
                      )}
                      <DataOriginBadge
                        origin={fin.completeness.dataOrigin}
                        isDemo={p.isHypotheticalDemo}
                      />
                      {fin.completeness.canComputeFullProfitability && (
                        <StatusBadge tone={riskTone(fin.overallRiskScore)} className="font-mono-num">
                          {t('businesses.riskBadge', { score: fin.overallRiskScore })}
                        </StatusBadge>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {meta.conceptSummary}
                  </p>

                  {/* Baseline Financial Summary */}
                  <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="nexora-label">{t('businesses.capital')}</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {fin.completeness.canComputeCapital
                          ? formatEGP(p.availableCapital)
                          : t('common.provenance.incompleteShort')}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">{t('businesses.monthlyRev')}</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-analytical)]">
                        {fin.completeness.canComputeRevenue
                          ? formatEGP(fin.monthlyRevenue)
                          : t('common.provenance.incompleteShort')}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">{t('businesses.netProfit')}</p>
                      <p
                        className={`mt-0.5 font-mono-num font-semibold ${
                          !fin.completeness.canComputeFullProfitability
                            ? 'text-[var(--color-text-muted)]'
                            : fin.netProfit >= 0
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {fin.completeness.canComputeFullProfitability
                          ? formatEGP(fin.netProfit, true)
                          : t('common.provenance.incompleteShort')}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">{t('businesses.netMargin')}</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {fin.completeness.canComputeFullProfitability
                          ? formatPercent(fin.profitMarginPct)
                          : t('common.provenance.incompleteShort')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
                    <span>
                      {t('businesses.capacityLine')}{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {p.baselineVariables.productionCapacity > 0
                          ? t('businesses.capacityVal', {
                              count: p.baselineVariables.productionCapacity,
                              unit: meta.unitLabel,
                            })
                          : t('common.provenance.missing')}
                      </strong>
                    </span>
                    <span>
                      {t('businesses.teamLine')}{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {p.baselineVariables.employeeCount > 0 ||
                        p.dataProvenance?.['var.employeeCount']?.classification !== 'missing'
                          ? t('common.units.staffCount', {
                              count: p.baselineVariables.employeeCount,
                            })
                          : t('common.provenance.missing')}
                      </strong>
                    </span>
                    <span>
                      {t('businesses.scenariosLine')}{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {formatInteger(p.savedScenarios.length)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 border-t border-[var(--color-border)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onExportPlanPDF(p)}
                        className="min-h-[32px] px-2"
                      >
                        <FileDown className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                        <span>{t('businesses.pdf')}</span>
                      </Button>
                      <span className="h-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onExportPlanCSV(p)}
                        className="min-h-[32px] px-2"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                        <span>{t('businesses.csv')}</span>
                      </Button>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditPlan(p)}
                      className="min-h-[34px] px-2.5"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t('businesses.editBtn')}</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDuplicatePlan(p.id)}
                      className="min-h-[34px] px-2.5"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{t('businesses.duplicate')}</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onToggleArchivePlan(p.id)}
                      className="min-h-[34px] px-2.5"
                    >
                      {p.archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                      <span>{p.archived ? t('businesses.unarchiveBtn') : t('businesses.archiveBtn')}</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="min-h-[34px] px-2.5 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t('businesses.deleteBtn')}</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive && !p.archived && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onSelectPlan(p.id)}
                      >
                        {t('businesses.setActive')}
                      </Button>
                    )}
                    {!p.archived && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onLaunchSimulatorForPlan(p.id)}
                      >
                        <Cpu className="h-3.5 w-3.5" />
                        <span>{t('businesses.simulate')}</span>
                      </Button>
                    )}
                  </div>
                </div>
              </LedgerCard>
            );
          })}
        </div>
      )}
        </>
      )}

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title={t('businesses.deleteDialogTitle')}
        message={t('businesses.deleteDialogMsg')}
        confirmLabel={t('businesses.deleteDialogConfirm')}
        danger
        onConfirm={() => {
          if (confirmDeleteId) onDeletePlan(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};
