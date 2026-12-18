import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileBarChart2,
  FileDown,
  FileSpreadsheet,
  Share2,
  Sparkles,
  Copy,
  Check,
  CheckCircle2,
  X,
  Clock,
  Info,
} from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  OperatingVariables,
  RiskItem,
  SavedReport,
  ScenarioMode,
} from '../../types/nexora';
import {
  formatEGP,
  formatEGPDecimal,
  formatPercent,
} from '../../engine/financialEngine';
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
import { MiniRevenueSparkBars } from '../charts/EnterpriseCharts';
import {
  formatDateValue,
  formatInteger,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
  localizeSavedReportSummary,
  translateBusinessType,
  translateRiskLevel,
  translateScenarioMode,
} from '../../i18n';

interface ReportsInsightsViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  scenarioMode: ScenarioMode;
  baselineFinancials: CalculatedFinancials;
  simulatedFinancials: CalculatedFinancials;
  riskItems: RiskItem[];
  savedReports: SavedReport[];
  onGenerateReport: (recommendations: string[]) => void;
  onExportPDF: (recommendations: string[]) => void;
  onExportCSV: (recommendations: string[]) => void;
  onOpenBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

export const ReportsInsightsView: React.FC<ReportsInsightsViewProps> = ({
  plan,
  variables,
  scenarioMode,
  baselineFinancials,
  simulatedFinancials,
  riskItems,
  savedReports,
  onGenerateReport,
  onExportPDF,
  onExportCSV,
  onOpenBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t, i18n } = useTranslation();
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const planMeta = getLocalizedPlanMeta(plan, t);
  const modeLabel = translateScenarioMode(scenarioMode, t);
  const modeBadge = i18n.language === 'ar' ? modeLabel : modeLabel.toUpperCase();
  const completeness = simulatedFinancials.completeness;

  useEffect(() => {
    if (!shareOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shareOpen]);

  const strategicRecommendations = useMemo(() => {
    const recs: string[] = [];
    if (!simulatedFinancials.completeness.canComputeFullProfitability) {
      recs.push(t('common.provenance.incompleteBody'));
      return recs;
    }
    if (simulatedFinancials.breakEvenUnits === null) {
      recs.push(
        t('reports.recNoBreakEven', {
          cost: formatEGPDecimal(simulatedFinancials.effectiveUnitVariableCost),
          unit: planMeta.unitLabel,
          waste: variables.productionWastePct,
        })
      );
    } else {
      recs.push(
        t('reports.recBreakEven', {
          units: formatInteger(simulatedFinancials.breakEvenUnits),
          unit: planMeta.unitLabel,
        })
      );
    }

    if (simulatedFinancials.profitMarginPct < 12) {
      recs.push(
        t('reports.recTightMargin', {
          margin: formatPercent(simulatedFinancials.profitMarginPct),
          fixed: formatEGP(simulatedFinancials.monthlyFixedCost),
        })
      );
    } else {
      recs.push(
        t('reports.recHealthyMargin', {
          reserve: formatEGP(plan.capitalAllocation.emergencyReserve),
        })
      );
    }

    const topRisk = [...riskItems].sort((a, b) => b.score - a.score)[0];
    if (topRisk) {
      recs.push(
        t('reports.recTopRisk', {
          title: topRisk.title,
          score: topRisk.score,
          mitigation: topRisk.mitigationOptions[0],
        })
      );
    }
    return recs;
  }, [plan, planMeta.unitLabel, variables, simulatedFinancials, riskItems, t]);

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;
  const topRisks = [...riskItems].sort((a, b) => b.score - a.score);

  const shareText = useMemo(() => {
    if (!simulatedFinancials.completeness.canComputeFullProfitability) {
      return [
        t('reports.shareTextHeader', { name: planMeta.name, location: planMeta.location }),
        t('reports.shareTextScenario', { mode: modeBadge, industry: planMeta.industry }),
        t('common.exports.incompleteBannerPdf'),
        t('common.provenance.incompleteBody'),
      ].join('\n');
    }
    const beText =
      simulatedFinancials.breakEvenUnits !== null
        ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
        : t('common.units.unviableMargin');
    return [
      t('reports.shareTextHeader', { name: planMeta.name, location: planMeta.location }),
      t('reports.shareTextScenario', { mode: modeBadge, industry: planMeta.industry }),
      t('reports.shareTextCapital', {
        avail: formatEGP(plan.availableCapital),
        startup: formatEGP(baselineFinancials.totalStartupCost),
      }),
      t('reports.shareTextFin', {
        rev: formatEGP(simulatedFinancials.monthlyRevenue),
        profit: formatEGP(simulatedFinancials.netProfit, true),
        margin: formatPercent(simulatedFinancials.profitMarginPct),
      }),
      t('reports.shareTextRisk', {
        be: beText,
        score: simulatedFinancials.overallRiskScore,
        level: translateRiskLevel(simulatedFinancials.riskLevel, t),
      }),
      '',
      t('reports.shareTextRecs'),
      ...strategicRecommendations.map((r, i) => `${i + 1}. ${r}`),
      '',
      t('reports.shareTextNote'),
    ].join('\n');
  }, [
    plan.availableCapital,
    planMeta,
    modeBadge,
    baselineFinancials,
    simulatedFinancials,
    strategicRecommendations,
    t,
  ]);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(false);
    }
  };

  const riskBadgeTone = (score: number): StatusTone =>
    score >= 15 ? 'danger' : score >= 9 ? 'warning' : 'positive';

  return (
    <div className="space-y-6">
      {/* Editorial Briefing Header & Export Controls */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('reports.breadcrumb')}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{planMeta.name}</span>
            <StatusBadge tone="accent">
              {t('reports.scenarioBadge', { mode: modeBadge })}
            </StatusBadge>
            {plan.isHypotheticalDemo && (
              <StatusBadge tone="analytical">{t('reports.hypotheticalDemo')}</StatusBadge>
            )}
            <DataOriginBadge
              origin={completeness.dataOrigin}
              isDemo={plan.isHypotheticalDemo}
              isForecast={scenarioMode !== 'baseline'}
            />
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('reports.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('reports.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onGenerateReport(strategicRecommendations)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('reports.generateReport')}</span>
          </Button>
          <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportPDF(strategicRecommendations)}
            >
              <FileDown className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
              <span>{t('reports.downloadPdf')}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportCSV(strategicRecommendations)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--color-positive)]" />
              <span>{t('reports.exportCsv')}</span>
            </Button>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShareOpen(true)}>
            <Share2 className="h-3.5 w-3.5" />
            <span>{t('reports.share')}</span>
          </Button>
        </div>
      </header>

      <UnverifiedReviewBanner
        completeness={completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={onOpenBuilder}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {/* Unified Executive Briefing Dossier Document */}
      <LedgerCard variant="elevated" className="overflow-hidden">
        {/* Dossier Masthead & Key Figures */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#FAF0F4] via-[#F7E8EE] to-[#F3E1E8] dark:from-[#2B0C1A]/85 dark:via-[#17060D]/90 dark:to-[#110409] border-b border-[var(--color-border)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-mono-num uppercase tracking-wider text-[var(--color-accent-soft)]">
                {t('reports.dossierMasthead', {
                  industry: planMeta.industry,
                  location: planMeta.location,
                })}
              </p>
              <h2 className="text-lg sm:text-xl font-bold font-display text-[var(--color-text-primary)] mt-0.5">
                {t('reports.dossierTitle', { name: planMeta.name })}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xs font-mono-num text-[var(--color-text-muted)]">
                  {t('reports.modeLine', { mode: modeBadge })}
                </span>
                <DataOriginBadge origin={completeness.dataOrigin} isDemo={plan.isHypotheticalDemo} />
              </div>
            </div>
            {completeness.canComputeProjections && simulatedFinancials.twelveMonthProjection.length > 0 && (
              <MiniRevenueSparkBars
                values={simulatedFinancials.twelveMonthProjection.slice(0, 8).map((p) => p.revenue)}
                className="w-36 shrink-0"
              />
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[var(--color-border)]">
            <div>
              <span className="nexora-label">{t('reports.monthlyRevenue')}</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap mt-0.5">
                {completeness.canComputeRevenue
                  ? formatEGP(simulatedFinancials.monthlyRevenue)
                  : t('common.provenance.incompleteShort')}
              </p>
            </div>
            <div>
              <span className="nexora-label">
                {t('reports.netProfitMargin', {
                  margin: completeness.canComputeFullProfitability
                    ? formatPercent(simulatedFinancials.profitMarginPct)
                    : t('common.provenance.incompleteShort'),
                })}
              </span>
              <p
                className={`text-lg font-bold nexora-metric whitespace-nowrap mt-0.5 ${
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
            </div>
            <div>
              <span className="nexora-label">{t('reports.breakEvenVolume')}</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap mt-0.5">
                {!completeness.canComputeFullProfitability
                  ? t('common.provenance.incompleteShort')
                  : simulatedFinancials.breakEvenUnits !== null
                    ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
                    : t('common.units.unviable')}
              </p>
            </div>
            <div>
              <span className="nexora-label">{t('reports.compositeRisk')}</span>
              <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap mt-0.5">
                {completeness.canComputeFullProfitability
                  ? `${formatInteger(simulatedFinancials.overallRiskScore)}/100 (${translateRiskLevel(simulatedFinancials.riskLevel, t)})`
                  : t('common.provenance.incompleteShort')}
              </p>
            </div>
          </div>
        </div>

        {!completeness.canComputeFullProfitability ? (
          <div className="p-5 sm:p-6">
            <IncompleteFinancialsCard
              missingFields={completeness.missingFields}
              providedCount={completeness.providedRequiredCount}
              totalCount={completeness.totalRequiredCount}
              onOpenBuilder={onOpenBuilder}
            />
          </div>
        ) : (
          <>
        {/* Band A: 1. Executive Summary + 2. Business Model Overview */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-2.5">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec1Title')}
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {t('reports.sec1Body', {
                name: planMeta.name,
                type: translateBusinessType(plan.businessType, t),
                industry: planMeta.industry,
                location: planMeta.location,
                revenue: formatEGP(simulatedFinancials.monthlyRevenue),
                profit: formatEGP(simulatedFinancials.netProfit, true),
                margin: formatPercent(simulatedFinancials.profitMarginPct),
                mode: modeBadge,
                delta: formatEGP(profitDelta, true),
              })}
            </p>
          </section>

          <section className="lg:col-span-6 lg:border-s lg:border-[var(--color-border)] lg:ps-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec2Title')}
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {planMeta.conceptSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[11px]">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5">
                <span className="text-[var(--color-text-muted)]">
                  {t('reports.targetCustomer')}
                </span>
                <p className="text-[var(--color-text-primary)] font-medium mt-0.5">
                  {planMeta.targetCustomer}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5">
                <span className="text-[var(--color-text-muted)]">
                  {t('reports.distributionModel')}
                </span>
                <p className="text-[var(--color-text-primary)] font-medium mt-0.5">
                  {planMeta.distributionModel}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Band B: 3. Capital Requirements + 4. Financial Assumptions */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec3Title')}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.available')}</p>
                <p className="font-mono-num font-bold text-[var(--color-text-primary)] mt-0.5 whitespace-nowrap">
                  {formatEGP(plan.availableCapital)}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.upfrontOutlays')}</p>
                <p className="font-mono-num font-bold text-[var(--color-accent)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.upfrontOutlays)}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.openingCash')}</p>
                <p className="font-mono-num font-bold text-[var(--color-positive)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.openingCash)}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.startupCost')}</p>
                <p className="font-mono-num font-bold text-[var(--color-text-secondary)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.totalStartupCost)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.unallocated')}</p>
                <p className="font-mono-num font-bold text-[var(--color-positive)] mt-0.5 whitespace-nowrap">
                  {formatEGP(baselineFinancials.remainingCapital, true)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono-num text-[var(--color-text-secondary)]">
              <span>
                {t('common.capitalLabels.equipment')}: {formatEGP(plan.capitalAllocation.equipment)}
              </span>
              <span>
                {t('common.capitalLabels.rawMaterials')}:{' '}
                {formatEGP(plan.capitalAllocation.rawMaterials)}
              </span>
              <span>
                {t('common.capitalLabels.setupCosts')}: {formatEGP(plan.capitalAllocation.setupCosts)}
              </span>
              <span>
                {t('common.capitalLabels.operations')}: {formatEGP(plan.capitalAllocation.operations)}
              </span>
              <span>
                {t('common.capitalLabels.marketing')}: {formatEGP(plan.capitalAllocation.marketing)}
              </span>
              <span>
                {t('common.capitalLabels.emergencyReserve')}:{' '}
                {formatEGP(plan.capitalAllocation.emergencyReserve)}
              </span>
            </div>
          </section>

          <section className="lg:col-span-6 lg:border-s lg:border-[var(--color-border)] lg:ps-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec4Title', { mode: modeBadge })}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                {
                  label: t('reports.effPrice'),
                  value: `${formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)}/${planMeta.unitLabel}`,
                },
                {
                  label: t('reports.unitCostInclWaste'),
                  value: formatEGPDecimal(simulatedFinancials.effectiveUnitVariableCost),
                },
                {
                  label: t('reports.monthlyVolume'),
                  value: `${formatInteger(simulatedFinancials.effectiveSalesVolume)} ${planMeta.unitLabel}`,
                },
                {
                  label: t('reports.fixedOverhead'),
                  value: `${formatEGP(simulatedFinancials.monthlyFixedCost)}${t('common.units.perMonth')}`,
                },
                { label: t('reports.taxRate'), value: `${variables.taxRatePct}%` },
                {
                  label: t('reports.demandGrowth'),
                  value: `${variables.demandGrowthRatePct}%${t('common.units.perMonth')}`,
                },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-2.5"
                >
                  <span className="text-[11px] text-[var(--color-text-muted)]">{cell.label}</span>
                  <p className="font-mono-num font-semibold text-[var(--color-text-primary)] mt-0.5 whitespace-nowrap">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Band C: 5. Revenue & Cost Projections + 6. Scenario Comparison */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-5 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec5Title')}
            </h2>
            <div className="divide-y divide-[var(--color-border)] text-xs">
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.monthlyRevenue')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-analytical)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyRevenue)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.variableCosts')}
                </span>
                <span className="font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyVariableCost)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.fixedOpMarketing')}
                </span>
                <span className="font-mono-num text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.monthlyFixedCost)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.operatingProfitEbit')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.operatingProfit, true)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.applicableTaxes')}
                </span>
                <span className="font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.applicableTaxes)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--color-text-secondary)]">
                  {t('reports.totalOutflows')}
                </span>
                <span className="font-mono-num font-semibold text-[var(--color-warning)] whitespace-nowrap">
                  {formatEGP(simulatedFinancials.totalMonthlyOutflows)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 font-bold text-sm">
                <span className="text-[var(--color-text-primary)]">
                  {t('reports.netProfitM1')}
                </span>
                <span
                  className={`font-mono-num whitespace-nowrap ${
                    simulatedFinancials.netProfit >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                  }`}
                >
                  {formatEGP(simulatedFinancials.netProfit, true)}
                </span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 lg:border-s lg:border-[var(--color-border)] lg:ps-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec6Title')}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pe-3 font-medium">{t('reports.colScenario')}</th>
                    <th className="py-2 px-3 text-end font-medium">{t('reports.colRevenue')}</th>
                    <th className="py-2 px-3 text-end font-medium">{t('reports.colNetProfit')}</th>
                    <th className="py-2 ps-3 text-end font-medium">{t('reports.colRisk')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {plan.savedScenarios.slice(0, 5).map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pe-3 font-medium text-[var(--color-text-primary)] max-w-[200px] truncate">
                        {getLocalizedScenarioText(s, t).name}
                      </td>
                      <td className="py-2 px-3 text-end font-mono-num whitespace-nowrap">
                        {formatEGP(s.financials.monthlyRevenue)}
                      </td>
                      <td
                        className={`py-2 px-3 text-end font-mono-num font-semibold whitespace-nowrap ${
                          s.financials.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(s.financials.netProfit, true)}
                      </td>
                      <td className="py-2 ps-3 text-end font-mono-num text-[var(--color-text-muted)] whitespace-nowrap">
                        {formatInteger(s.financials.overallRiskScore)}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Band D: 7. Risk Analysis + 8. Break-Even Analysis */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[var(--color-border)]">
          <section className="lg:col-span-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec7Title', { score: simulatedFinancials.overallRiskScore })}
            </h2>
            <div className="divide-y divide-[var(--color-border)]">
              {topRisks.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-text-primary)]">{r.title}</p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">{r.category}</p>
                  </div>
                  <StatusBadge tone={riskBadgeTone(r.score)}>
                    {formatInteger(r.score)}/25
                  </StatusBadge>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 lg:border-s lg:border-[var(--color-border)] lg:ps-6 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec8Title')}
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.breakEvenVolume')}</p>
                <p className="mt-1 text-base font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
                  {simulatedFinancials.breakEvenUnits !== null
                    ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
                    : t('common.units.unviableMargin')}
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3">
                <p className="nexora-label">{t('reports.cmPerUnit')}</p>
                <p className="mt-1 text-base font-bold nexora-metric text-[var(--color-positive)] whitespace-nowrap">
                  {formatEGPDecimal(simulatedFinancials.contributionMarginPerUnit)}
                </p>
              </div>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {t('reports.sec8Body', {
                vol: formatInteger(simulatedFinancials.effectiveSalesVolume),
                unit: planMeta.unitLabel,
                pct: simulatedFinancials.breakEvenProgressPct.toFixed(0),
                payback:
                  simulatedFinancials.paybackMonths !== null
                    ? t('reports.paybackMonthsVal', {
                        months: simulatedFinancials.paybackMonths.toFixed(1),
                      })
                    : t('reports.paybackNa'),
              })}
            </p>
          </section>
        </div>

        {/* Band E: 9. Strategic Recommendations + 10. Data Limitations */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 space-y-3">
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.sec9Title')}
            </h2>
            <ol className="space-y-2.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {strategicRecommendations.map((rec, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)]/65 border border-[var(--color-border)] px-3 py-2"
                >
                  <CheckCircle2 className="h-4 w-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="lg:col-span-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--color-warning)] shrink-0" />
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                {t('reports.sec10Title')}
              </h2>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {t('reports.sec10Body')}
            </p>
          </section>
        </div>
          </>
        )}
      </LedgerCard>

      {/* Saved Reports Archive */}
      <LedgerCard className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileBarChart2 className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="nexora-section-title text-[var(--color-text-primary)]">
              {t('reports.savedSnapshotsTitle', { count: savedReports.length })}
            </h2>
          </div>
          <span className="text-xs text-[var(--color-text-muted)]">
            {t('reports.localArchive')}
          </span>
        </div>

        {savedReports.length === 0 ? (
          <EmptyState
            title={t('reports.emptySnapshotsTitle')}
            description={t('reports.emptySnapshotsDesc')}
            icon={<FileBarChart2 className="h-4 w-4" />}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onGenerateReport(strategicRecommendations)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t('reports.generateSnapshotBtn')}</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedReports.map((rep) => {
              const repMode = translateScenarioMode(rep.scenarioMode, t);
              return (
                <LedgerCard key={rep.id} variant="inset" className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                        {rep.planId === 'demo-nova-coffee-lab'
                          ? t('common.demo.novaCoffeeLab.name')
                          : rep.planName}
                      </p>
                      <StatusBadge tone="neutral">{repMode}</StatusBadge>
                      {rep.provenanceOrigin && <DataOriginBadge origin={rep.provenanceOrigin} />}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[var(--color-text-muted)] shrink-0">
                      <Clock className="h-3 w-3" />
                      {formatDateValue(rep.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {localizeSavedReportSummary(rep, t)}
                  </p>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono-num pt-1 border-t border-[var(--color-border)]">
                    {rep.incompleteMetrics ? (
                      <span className="text-[var(--color-text-muted)]">
                        {t('common.provenance.incompleteShort')}
                      </span>
                    ) : (
                      <>
                        <span>{t('reports.revShort', { amount: formatEGP(rep.revenue) })}</span>
                        <span
                          className={
                            rep.netProfit >= 0
                              ? 'text-[var(--color-positive)] font-semibold'
                              : 'text-[var(--color-danger)] font-semibold'
                          }
                        >
                          {t('reports.profitShort', { amount: formatEGP(rep.netProfit, true) })}
                        </span>
                        <span className="text-[var(--color-text-muted)]">
                          {t('reports.riskShort', { score: rep.riskScore })}
                        </span>
                      </>
                    )}
                  </div>
                </LedgerCard>
              );
            })}
          </div>
        )}
      </LedgerCard>

      {/* Share Report Modal */}
      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-report-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/65"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] p-6 space-y-4 shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id="share-report-title"
                className="text-base font-bold font-display text-[var(--color-text-primary)]"
              >
                {t('reports.shareModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label={t('reports.closeShareAria')}
                className="p-1 -m-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {t('reports.shareModalDesc')}
            </p>
            <textarea
              id="share-executive-brief"
              name="shareExecutiveBrief"
              aria-label={t('reports.shareTextareaAria')}
              readOnly
              rows={11}
              value={shareText}
              className="w-full rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] p-3 text-xs font-mono-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onExportPDF(strategicRecommendations)}
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>{t('reports.downloadPdf')}</span>
              </Button>
              <Button variant="primary" size="sm" onClick={handleCopyShare}>
                {copiedShare ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedShare ? t('reports.copiedBtn') : t('reports.copyBtn')}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
