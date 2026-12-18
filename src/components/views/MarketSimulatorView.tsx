import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe2, Info, RotateCcw } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  MarketConditions,
  OperatingVariables,
  ScenarioMode,
} from '../../types/nexora';
import {
  applyMarketConditionsToVariables,
  calculateFinancials,
  formatEGP,
  formatEGPDecimal,
  formatPercent,
} from '../../engine/financialEngine';
import { DEFAULT_MARKET_CONDITIONS } from '../../data/demoData';
import {
  Button,
  DataOriginBadge,
  DirectionalArrow,
  IncompleteFinancialsCard,
  LedgerCard,
  SegmentedControl,
  SelectField,
  StatusBadge,
} from '../common/UiPrimitives';
import { MarketPulseMap, TimeHorizonChart } from '../charts/EnterpriseCharts';
import {
  formatInteger,
  getLocalizedPlanMeta,
  translateRiskLevel,
  translateScenarioMode,
} from '../../i18n';

interface MarketSimulatorViewProps {
  plan: BusinessPlan;
  market: MarketConditions;
  scenarioMode: ScenarioMode;
  activeVariables: OperatingVariables;
  activeFinancials: CalculatedFinancials;
  baselineFinancials: CalculatedFinancials;
  onUpdateMarket: (next: MarketConditions) => void;
  onApplyToDigitalTwin: (shockedVars: OperatingVariables) => void;
  onOpenBuilder?: () => void;
}

export const MarketSimulatorView: React.FC<MarketSimulatorViewProps> = ({
  plan,
  market,
  scenarioMode,
  activeVariables,
  activeFinancials,
  baselineFinancials,
  onUpdateMarket,
  onApplyToDigitalTwin,
  onOpenBuilder,
}) => {
  const { t } = useTranslation();
  const planMeta = getLocalizedPlanMeta(plan, t);
  const [shockBasis, setShockBasis] = useState<'baseline' | 'active'>(() =>
    scenarioMode !== 'baseline' ? 'active' : 'baseline'
  );
  const refVariables =
    shockBasis === 'active' ? activeVariables : plan.baselineVariables;
  const refFinancials =
    shockBasis === 'active' ? activeFinancials : baselineFinancials;
  const basisLabel =
    shockBasis === 'active'
      ? t('market.shockSourceActive', {
          mode: translateScenarioMode(scenarioMode, t),
        })
      : t('market.shockSourceBaseline');

  const shockedVars = applyMarketConditionsToVariables(refVariables, market);
  const marketFinancials = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    shockedVars,
    plan.dataProvenance,
    {
      updatedAt: plan.updatedAt,
      isHypotheticalDemo: plan.isHypotheticalDemo,
    }
  );

  const volumeDelta =
    marketFinancials.effectiveSalesVolume - refFinancials.effectiveSalesVolume;
  const profitDelta = marketFinancials.netProfit - refFinancials.netProfit;
  const revDelta = marketFinancials.monthlyRevenue - refFinancials.monthlyRevenue;

  const marketPositionScore = Math.max(
    15,
    Math.min(
      95,
      Math.round(
        75 -
          market.competitorIntensity * 0.35 +
          market.preferenceShiftPct * 0.6 -
          (market.newCompetitorEntry ? 12 : 0)
      )
    )
  );

  const riskTone =
    marketFinancials.overallRiskScore >= 70
      ? 'danger'
      : marketFinancials.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  const positionTone =
    marketPositionScore >= 70
      ? 'positive'
      : marketPositionScore >= 45
        ? 'warning'
        : 'danger';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('market.breadcrumb')}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{planMeta.name}</span>
            <StatusBadge tone="neutral">{t('market.badge')}</StatusBadge>
            <DataOriginBadge
              origin={marketFinancials.completeness.dataOrigin}
              isDemo={plan.isHypotheticalDemo}
              isForecast
            />
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('market.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('market.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
              {t('market.shockSourceLabel')}
            </span>
            <SegmentedControl
              ariaLabel={t('market.shockSourceLabel')}
              size="xs"
              value={shockBasis}
              onChange={(val) => setShockBasis(val as 'baseline' | 'active')}
              options={[
                { id: 'baseline', label: t('market.shockSourceBaseline') },
                {
                  id: 'active',
                  label: t('market.shockSourceActive', {
                    mode: translateScenarioMode(scenarioMode, t),
                  }),
                },
              ]}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onUpdateMarket(DEFAULT_MARKET_CONDITIONS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('market.resetBtn')}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onApplyToDigitalTwin(shockedVars)}
          >
            <span>{t('market.applyBtn')}</span>
            <DirectionalArrow className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      {!refFinancials.completeness.canComputeFullProfitability ? (
        <IncompleteFinancialsCard
          missingFields={refFinancials.completeness.missingFields}
          providedCount={refFinancials.completeness.providedRequiredCount}
          totalCount={refFinancials.completeness.totalRequiredCount}
          onOpenBuilder={onOpenBuilder}
        />
      ) : (
        <>
      {/* Regional Market Pulse Map + Location Snapshot */}
      <LedgerCard variant="elevated" className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[var(--color-accent-soft)]" />
            <span className="text-xs font-semibold text-[var(--color-text-primary)]">
              {t('market.regionalPulseLabel')} · {planMeta.location}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={positionTone}>
              {t('market.marketPosition')}: {formatInteger(marketPositionScore)}/100
            </StatusBadge>
            <StatusBadge tone="neutral">
              {t('market.competitivePressure')}: {market.competitorIntensity}/100
            </StatusBadge>
          </div>
        </div>
        <MarketPulseMap
          competitorIntensity={market.competitorIntensity}
          demandShiftPct={market.demandShiftPct}
          newCompetitorEntry={market.newCompetitorEntry}
        />
      </LedgerCard>

      {/* Primary Market Impact Summary Strip */}
      <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">{t('market.modeledVol')}</span>
            <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {formatInteger(marketFinancials.effectiveSalesVolume)} {planMeta.unitLabel}
            </p>
            <p
              className={`text-[11px] font-mono-num ${
                volumeDelta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-danger)]'
              }`}
            >
              {t('market.vsBaselineDelta', {
                delta: volumeDelta >= 0 ? `+${volumeDelta}` : `${volumeDelta}`,
              })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">{t('market.effectivePrice')}</span>
            <p className="text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {formatEGP(marketFinancials.effectiveSellingPrice)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              {t('market.discountPressure', { pct: shockedVars.discountPct })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">{t('market.modeledProfit')}</span>
            <p
              className={`text-lg font-bold nexora-metric whitespace-nowrap ${
                marketFinancials.netProfit >= 0
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-danger)]'
              }`}
            >
              {formatEGP(marketFinancials.netProfit, true)}
            </p>
            <p
              className={`text-[11px] font-mono-num ${
                profitDelta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-danger)]'
              }`}
            >
              {t('market.impactDelta', { delta: formatEGP(profitDelta, true) })}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">{t('market.marketPosition')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-bold nexora-metric text-[var(--color-accent)]">
                {formatInteger(marketPositionScore)}
                <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
              </span>
              <StatusBadge tone={positionTone}>
                {t('market.marginBadge', { pct: formatPercent(marketFinancials.profitMarginPct) })}
              </StatusBadge>
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">{t('market.riskScore')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-lg font-bold nexora-metric ${
                  riskTone === 'danger'
                    ? 'text-[var(--color-danger)]'
                    : riskTone === 'warning'
                      ? 'text-[var(--color-warning)]'
                      : 'text-[var(--color-positive)]'
                }`}
              >
                {formatInteger(marketFinancials.overallRiskScore)}
                <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
              </span>
              <StatusBadge tone={riskTone}>
                {translateRiskLevel(marketFinancials.riskLevel, t)}
              </StatusBadge>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
          <Info className="h-3.5 w-3.5 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          <span>{t('market.disclaimer')}</span>
        </div>
      </LedgerCard>

      {/* Main Modeling Workspace (5 / 7 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Market Controls Panel */}
        <LedgerCard className="lg:col-span-5 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-[var(--color-accent)]" />
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('market.forcesTitle')}
              </h2>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {t('market.forcesSub')}
            </span>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="mkt-competitor"
                className="flex justify-between text-xs font-medium text-[var(--color-text-primary)]"
              >
                <span>{t('market.competitorIntensity')}</span>
                <span className="font-mono-num text-[var(--color-text-secondary)]">
                  {market.competitorIntensity}/100
                </span>
              </label>
              <input
                id="mkt-competitor"
                name="competitorIntensity"
                type="range"
                min={0}
                max={100}
                value={market.competitorIntensity}
                onChange={(e) =>
                  onUpdateMarket({ ...market, competitorIntensity: Number(e.target.value) })
                }
                className="nexora-slider"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mkt-demand"
                className="flex justify-between text-xs font-medium text-[var(--color-text-primary)]"
              >
                <span>{t('market.demandShift')}</span>
                <span className="font-mono-num text-[var(--color-text-secondary)]">
                  {market.demandShiftPct > 0
                    ? `+${market.demandShiftPct}%`
                    : `${market.demandShiftPct}%`}
                </span>
              </label>
              <input
                id="mkt-demand"
                name="demandShiftPct"
                type="range"
                min={-40}
                max={40}
                step={2}
                value={market.demandShiftPct}
                onChange={(e) =>
                  onUpdateMarket({ ...market, demandShiftPct: Number(e.target.value) })
                }
                className="nexora-slider"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mkt-inflation"
                className="flex justify-between text-xs font-medium text-[var(--color-text-primary)]"
              >
                <span>{t('market.supplierInflation')}</span>
                <span className="font-mono-num text-[var(--color-text-secondary)]">
                  {market.supplierInflationPct >= 0
                    ? `+${market.supplierInflationPct}%`
                    : `${market.supplierInflationPct}%`}
                </span>
              </label>
              <input
                id="mkt-inflation"
                name="supplierInflationPct"
                type="range"
                min={-15}
                max={50}
                step={1}
                value={market.supplierInflationPct}
                onChange={(e) =>
                  onUpdateMarket({ ...market, supplierInflationPct: Number(e.target.value) })
                }
                className="nexora-slider"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mkt-preference"
                className="flex justify-between text-xs font-medium text-[var(--color-text-primary)]"
              >
                <span>{t('market.preferenceShift')}</span>
                <span className="font-mono-num text-[var(--color-text-secondary)]">
                  {market.preferenceShiftPct > 0
                    ? `+${market.preferenceShiftPct}%`
                    : `${market.preferenceShiftPct}%`}
                </span>
              </label>
              <input
                id="mkt-preference"
                name="preferenceShiftPct"
                type="range"
                min={-25}
                max={25}
                step={1}
                value={market.preferenceShiftPct}
                onChange={(e) =>
                  onUpdateMarket({ ...market, preferenceShiftPct: Number(e.target.value) })
                }
                className="nexora-slider"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label htmlFor="mkt-seasonality" className="nexora-label block">
                  {t('market.seasonalDemand')}
                </label>
                <SelectField
                  id="mkt-seasonality"
                  name="seasonality"
                  value={market.seasonality}
                  onChange={(e) =>
                    onUpdateMarket({
                      ...market,
                      seasonality: e.target.value as MarketConditions['seasonality'],
                    })
                  }
                >
                  <option value="Off-Peak">{t('common.enums.seasonality.Off-Peak')}</option>
                  <option value="Normal">{t('common.enums.seasonality.Normal')}</option>
                  <option value="Peak Season">{t('common.enums.seasonality.Peak Season')}</option>
                </SelectField>
              </div>

              <div className="space-y-1">
                <label htmlFor="mkt-economic" className="nexora-label block">
                  {t('market.economicPressure')}
                </label>
                <SelectField
                  id="mkt-economic"
                  name="economicPressure"
                  value={market.economicPressure}
                  onChange={(e) =>
                    onUpdateMarket({
                      ...market,
                      economicPressure: e.target.value as MarketConditions['economicPressure'],
                    })
                  }
                >
                  <option value="Mild">{t('common.enums.economicPressure.Mild')}</option>
                  <option value="Moderate">{t('common.enums.economicPressure.Moderate')}</option>
                  <option value="Severe">{t('common.enums.economicPressure.Severe')}</option>
                </SelectField>
              </div>
            </div>

            <label
              htmlFor="mkt-new-competitor"
              className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)] text-xs cursor-pointer min-h-[40px]"
            >
              <span className="font-medium text-[var(--color-text-primary)]">
                {t('market.newCompetitor')}
              </span>
              <input
                id="mkt-new-competitor"
                name="newCompetitorEntry"
                type="checkbox"
                checked={market.newCompetitorEntry}
                onChange={(e) =>
                  onUpdateMarket({ ...market, newCompetitorEntry: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--color-accent)] cursor-pointer shrink-0"
              />
            </label>
          </div>
        </LedgerCard>

        {/* Right Visualization + Baseline Comparison Ledger */}
        <div className="lg:col-span-7 space-y-5">
          <LedgerCard className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('market.timelineTitle')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('market.timelineSub')}
                </p>
              </div>
              <StatusBadge tone="neutral">{t('market.outlook12m')}</StatusBadge>
            </div>
            <TimeHorizonChart
              projection={marketFinancials.twelveMonthProjection}
              horizon={12}
            />
          </LedgerCard>

          <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                {t('market.comparisonTitle')}
              </h2>
              <span className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                {t('market.revDelta', { delta: formatEGP(revDelta, true) })}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pe-3 font-medium">{t('market.colDimension')}</th>
                    <th className="py-2 px-3 text-end font-medium">{t('market.colBaseline')}</th>
                    <th className="py-2 px-3 text-end font-medium">{t('market.colAdjusted')}</th>
                    <th className="py-2 ps-3 text-end font-medium">{t('market.colShift')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] font-mono-num">
                  <tr>
                    <td className="py-2 pe-3 font-sans text-[var(--color-text-secondary)]">
                      {t('market.dimVolume')}
                    </td>
                    <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatInteger(refFinancials.effectiveSalesVolume)} {planMeta.unitLabel}
                    </td>
                    <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatInteger(marketFinancials.effectiveSalesVolume)} {planMeta.unitLabel}
                    </td>
                    <td
                      className={`py-2 ps-3 text-end font-semibold whitespace-nowrap ${
                        volumeDelta >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {volumeDelta >= 0 ? `+${volumeDelta}` : volumeDelta}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pe-3 font-sans text-[var(--color-text-secondary)]">
                      {t('market.dimPrice')}
                    </td>
                    <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(refFinancials.effectiveSellingPrice)}
                    </td>
                    <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGPDecimal(marketFinancials.effectiveSellingPrice)}
                    </td>
                    <td className="py-2 ps-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(
                        marketFinancials.effectiveSellingPrice -
                          refFinancials.effectiveSellingPrice
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pe-3 font-sans text-[var(--color-text-secondary)]">
                      {t('market.dimRawCost')}
                    </td>
                    <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(refVariables.unitRawMaterialCost)}
                    </td>
                    <td className="py-2 px-3 text-end font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGPDecimal(shockedVars.unitRawMaterialCost)}
                    </td>
                    <td className="py-2 ps-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {shockedVars.supplierPriceChangePct >= 0
                        ? `+${shockedVars.supplierPriceChangePct}%`
                        : `${shockedVars.supplierPriceChangePct}%`}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pe-3 font-sans text-[var(--color-text-secondary)]">
                      {t('market.dimProfit')}
                    </td>
                    <td className="py-2 px-3 text-end text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGP(refFinancials.netProfit, true)}
                    </td>
                    <td
                      className={`py-2 px-3 text-end font-semibold whitespace-nowrap ${
                        marketFinancials.netProfit >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {formatEGP(marketFinancials.netProfit, true)}
                    </td>
                    <td
                      className={`py-2 ps-3 text-end font-semibold whitespace-nowrap ${
                        profitDelta >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {formatEGP(profitDelta, true)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </LedgerCard>
        </div>
      </section>
        </>
      )}
    </div>
  );
};
