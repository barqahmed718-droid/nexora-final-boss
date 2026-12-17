import React, { useMemo, useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  CheckCircle2,
  RotateCcw,
  FileDown,
  FileSpreadsheet,
  Cpu,
  Briefcase,
} from 'lucide-react';
import type { BusinessPlan, BusinessType } from '../../types/nexora';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  LedgerCard,
  SearchInput,
  SegmentedControl,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

interface BusinessPlansViewProps {
  plans: BusinessPlan[];
  activePlanId: string;
  onSelectPlan: (planId: string) => void;
  onOpenBuilder: () => void;
  onDuplicatePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onRestoreDemo: () => void;
  onExportPlanPDF: (plan: BusinessPlan) => void;
  onExportPlanCSV: (plan: BusinessPlan) => void;
  onLaunchSimulatorForPlan: (planId: string) => void;
}

type TypeFilter = 'All' | BusinessType;

const TYPE_OPTIONS: ReadonlyArray<{ id: TypeFilter; label: string }> = [
  { id: 'All', label: 'All Types' },
  { id: 'Hybrid', label: 'Hybrid' },
  { id: 'Physical', label: 'Physical' },
  { id: 'Online', label: 'Online' },
];

export const BusinessPlansView: React.FC<BusinessPlansViewProps> = ({
  plans,
  activePlanId,
  onSelectPlan,
  onOpenBuilder,
  onDuplicatePlan,
  onDeletePlan,
  onRestoreDemo,
  onExportPlanPDF,
  onExportPlanCSV,
  onLaunchSimulatorForPlan,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null,
    [plans, activePlanId]
  );

  const activeFinancials = useMemo(
    () =>
      activePlan
        ? calculateFinancials(
            activePlan.availableCapital,
            activePlan.capitalAllocation,
            activePlan.baselineVariables
          )
        : null,
    [activePlan]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      const matchesType = typeFilter === 'All' || p.businessType === typeFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.industry.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [plans, query, typeFilter]);

  const riskTone = (score: number): StatusTone =>
    score >= 70 ? 'danger' : score >= 48 ? 'warning' : 'positive';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              Venture Portfolio
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {plans.length} {plans.length === 1 ? 'Blueprint' : 'Blueprints'}
            </span>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">My Businesses</h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Manage all active venture blueprints, review baseline assumptions, duplicate models for
            strategic pivots, or launch any plan directly in the Digital Twin Simulator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={onRestoreDemo}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore Nova Coffee Lab</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onOpenBuilder}>
            <Plus className="h-3.5 w-3.5" />
            <span>Create Business</span>
          </Button>
        </div>
      </header>

      {/* Active Model Executive Spotlight */}
      {activePlan && activeFinancials && (
        <LedgerCard variant="elevated" className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
            <div className="space-y-1.5 min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="positive">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Active Model</span>
                </StatusBadge>
                <span className="text-xs text-[var(--color-text-muted)]">
                  {activePlan.industry} · {activePlan.businessType} · {activePlan.location}
                </span>
                {activePlan.isHypotheticalDemo && (
                  <StatusBadge tone="analytical">Hypothetical Demo</StatusBadge>
                )}
              </div>
              <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
                {activePlan.name}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                {activePlan.conceptSummary}
              </p>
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
                  <span>PDF</span>
                </Button>
                <span className="h-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onExportPlanCSV(activePlan)}
                  className="min-h-[34px] px-2.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                  <span>CSV</span>
                </Button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onDuplicatePlan(activePlan.id)}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Duplicate</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onLaunchSimulatorForPlan(activePlan.id)}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Simulate</span>
              </Button>
            </div>
          </div>

          {/* Primary Metrics & Operating Assumptions */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-4 text-xs">
              <div>
                <p className="nexora-label">Available Capital</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGP(activePlan.availableCapital)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Monthly Revenue</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-analytical)]">
                  {formatEGP(activeFinancials.monthlyRevenue)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Net Profit</p>
                <p
                  className={`mt-0.5 font-mono-num font-semibold ${
                    activeFinancials.netProfit >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                  }`}
                >
                  {formatEGP(activeFinancials.netProfit, true)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Break-Even</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {activeFinancials.breakEvenUnits !== null
                    ? `${activeFinancials.breakEvenUnits} ${activePlan.unitLabel}s`
                    : 'Unviable'}
                </p>
              </div>
            </div>

            <div className="xl:col-span-5 grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="nexora-label">Target Customer</p>
                <p className="text-[var(--color-text-primary)] leading-snug">
                  {activePlan.operationsMeta.targetCustomer}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="nexora-label">Distribution</p>
                <p className="text-[var(--color-text-primary)] leading-snug">
                  {activePlan.operationsMeta.distributionModel}
                </p>
              </div>
            </div>
          </div>
        </LedgerCard>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs">
          <SearchInput
            id="plans-search"
            name="plansSearch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter businesses by name, industry, or city..."
            aria-label="Filter businesses"
          />
        </div>
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={typeFilter}
          onChange={setTypeFilter}
          ariaLabel="Filter businesses by model type"
          size="xs"
        />
      </div>

      {/* Portfolio Blueprint Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No business blueprints match your filter"
          description="Clear the search filter or create a new venture model with the Business Builder."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setTypeFilter('All');
              }}
            >
              Reset Filter
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((p) => {
            const isActive = p.id === activePlanId;
            const fin = calculateFinancials(
              p.availableCapital,
              p.capitalAllocation,
              p.baselineVariables
            );
            return (
              <LedgerCard
                key={p.id}
                variant={isActive ? 'elevated' : 'default'}
                className={`p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-[var(--color-accent)]' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {p.industry} · {p.businessType} · {p.location}
                        {p.isHypotheticalDemo && ' · Hypothetical Demo'}
                      </p>
                      <h3 className="text-lg font-bold text-[var(--color-text-primary)] mt-0.5 truncate">
                        {p.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isActive && (
                        <StatusBadge tone="positive">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Active</span>
                        </StatusBadge>
                      )}
                      <StatusBadge tone={riskTone(fin.overallRiskScore)} className="font-mono-num">
                        Risk {fin.overallRiskScore}/100
                      </StatusBadge>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {p.conceptSummary}
                  </p>

                  {/* Baseline Financial Summary */}
                  <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="nexora-label">Capital</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {formatEGP(p.availableCapital)}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">Monthly Rev</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-analytical)]">
                        {formatEGP(fin.monthlyRevenue)}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">Net Profit</p>
                      <p
                        className={`mt-0.5 font-mono-num font-semibold ${
                          fin.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(fin.netProfit, true)}
                      </p>
                    </div>
                    <div>
                      <p className="nexora-label">Net Margin</p>
                      <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                        {formatPercent(fin.profitMarginPct)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
                    <span>
                      Capacity:{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {p.baselineVariables.productionCapacity} {p.unitLabel}s/mo
                      </strong>
                    </span>
                    <span>
                      Team:{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {p.baselineVariables.employeeCount} staff
                      </strong>
                    </span>
                    <span>
                      Scenarios:{' '}
                      <strong className="font-mono-num text-[var(--color-text-secondary)]">
                        {p.savedScenarios.length}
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
                        <span>PDF</span>
                      </Button>
                      <span className="h-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onExportPlanCSV(p)}
                        className="min-h-[32px] px-2"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                        <span>CSV</span>
                      </Button>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDuplicatePlan(p.id)}
                      className="min-h-[34px] px-2.5"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </Button>

                    {plans.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="min-h-[34px] px-2.5 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onSelectPlan(p.id)}
                      >
                        Set Active
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onLaunchSimulatorForPlan(p.id)}
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>Simulate</span>
                    </Button>
                  </div>
                </div>
              </LedgerCard>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete Business Model?"
        message="This will permanently remove the selected business model and its saved scenarios from your local workspace."
        confirmLabel="Delete Model"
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
