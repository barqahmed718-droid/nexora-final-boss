import React from 'react';
import { Globe2, Info, ArrowRight, RotateCcw } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  MarketConditions,
  OperatingVariables,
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
  LedgerCard,
  SelectField,
  StatusBadge,
} from '../common/UiPrimitives';
import { TimeHorizonChart } from '../charts/EnterpriseCharts';

interface MarketSimulatorViewProps {
  plan: BusinessPlan;
  market: MarketConditions;
  baselineFinancials: CalculatedFinancials;
  onUpdateMarket: (next: MarketConditions) => void;
  onApplyToDigitalTwin: (shockedVars: OperatingVariables) => void;
}

export const MarketSimulatorView: React.FC<MarketSimulatorViewProps> = ({
  plan,
  market,
  baselineFinancials,
  onUpdateMarket,
  onApplyToDigitalTwin,
}) => {
  const shockedVars = applyMarketConditionsToVariables(
    plan.baselineVariables,
    market
  );
  const marketFinancials = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    shockedVars
  );

  const volumeDelta =
    marketFinancials.effectiveSalesVolume - baselineFinancials.effectiveSalesVolume;
  const profitDelta = marketFinancials.netProfit - baselineFinancials.netProfit;
  const revDelta = marketFinancials.monthlyRevenue - baselineFinancials.monthlyRevenue;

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
              External Pressure Studio
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--color-text-primary)]">{plan.name}</span>
            <StatusBadge tone="neutral">Hypothetical Sensitivity</StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Market Simulator
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Test external macro and competitive shifts—competitors, seasonality, inflation, and
            demand swings—against baseline assumptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onUpdateMarket(DEFAULT_MARKET_CONDITIONS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Market Conditions</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onApplyToDigitalTwin(shockedVars)}
          >
            <span>Apply Shock to Digital Twin</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      {/* Primary Market Impact Summary Strip */}
      <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">Modeled Sales Volume</span>
            <p className="text-lg font-bold nexora-metric text-[var(--color-text-primary)] whitespace-nowrap">
              {marketFinancials.effectiveSalesVolume} {plan.unitLabel}s
            </p>
            <p
              className={`text-[11px] font-mono-num ${
                volumeDelta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-danger)]'
              }`}
            >
              {volumeDelta >= 0 ? `+${volumeDelta}` : volumeDelta} vs baseline
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">Effective Price (Post-Pressure)</span>
            <p className="text-lg font-bold nexora-metric text-[var(--color-analytical)] whitespace-nowrap">
              {formatEGP(marketFinancials.effectiveSellingPrice)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
              Discount pressure: {shockedVars.discountPct}%
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">Modeled Net Profit</span>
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
              {formatEGP(profitDelta, true)} impact
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">Market Position Index</span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-bold nexora-metric text-[var(--color-accent)]">
                {marketPositionScore}
                <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
              </span>
              <StatusBadge tone={positionTone}>
                Margin {formatPercent(marketFinancials.profitMarginPct)}
              </StatusBadge>
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] p-3.5 space-y-1">
            <span className="nexora-label">Business Risk Score</span>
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
                {marketFinancials.overallRiskScore}
                <span className="text-xs font-normal text-[var(--color-text-muted)]">/100</span>
              </span>
              <StatusBadge tone={riskTone}>{marketFinancials.riskLevel}</StatusBadge>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
          <Info className="h-3.5 w-3.5 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          <span>
            External scenario models are hypothetical sensitivity stress tests built for planning—not
            verified predictions of market demand.
          </span>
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
                Hypothetical Market Forces
              </h2>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Live shock model</span>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="mkt-competitor"
                className="flex justify-between text-xs font-medium text-[var(--color-text-primary)]"
              >
                <span>Competitor Activity Intensity</span>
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
                <span>Customer Demand Shift</span>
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
                <span>Supplier Price Inflation</span>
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
                <span>Customer Preference Shift</span>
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
                  Seasonal Demand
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
                  <option value="Off-Peak">Off-Peak (-18%)</option>
                  <option value="Normal">Normal Baseline</option>
                  <option value="Peak Season">Peak Season (+20%)</option>
                </SelectField>
              </div>

              <div className="space-y-1">
                <label htmlFor="mkt-economic" className="nexora-label block">
                  Economic Pressure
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
                  <option value="Mild">Mild</option>
                  <option value="Moderate">Moderate (-7%)</option>
                  <option value="Severe">Severe (-16%)</option>
                </SelectField>
              </div>
            </div>

            <label
              htmlFor="mkt-new-competitor"
              className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)] text-xs cursor-pointer min-h-[40px]"
            >
              <span className="font-medium text-[var(--color-text-primary)]">
                New Competitor Enters Neighborhood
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
                  12-Month Market Scenario Timeline
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Projects monthly revenue, operating expenses, and cash trajectory under selected
                  market pressures.
                </p>
              </div>
              <StatusBadge tone="neutral">12M Outlook</StatusBadge>
            </div>
            <TimeHorizonChart
              projection={marketFinancials.twelveMonthProjection}
              horizon={12}
            />
          </LedgerCard>

          <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="nexora-card-title text-[var(--color-text-primary)]">
                Baseline vs. Market-Adjusted Assumptions
              </h2>
              <span className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                Rev delta {formatEGP(revDelta, true)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pr-3 font-medium">Dimension</th>
                    <th className="py-2 px-3 text-right font-medium">Baseline</th>
                    <th className="py-2 px-3 text-right font-medium">Market Adjusted</th>
                    <th className="py-2 pl-3 text-right font-medium">Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] font-mono-num">
                  <tr>
                    <td className="py-2 pr-3 font-sans text-[var(--color-text-secondary)]">
                      Monthly Volume
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {baselineFinancials.effectiveSalesVolume} {plan.unitLabel}s
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {marketFinancials.effectiveSalesVolume} {plan.unitLabel}s
                    </td>
                    <td
                      className={`py-2 pl-3 text-right font-semibold whitespace-nowrap ${
                        volumeDelta >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {volumeDelta >= 0 ? `+${volumeDelta}` : volumeDelta}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans text-[var(--color-text-secondary)]">
                      Effective Unit Price
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(baselineFinancials.effectiveSellingPrice)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGPDecimal(marketFinancials.effectiveSellingPrice)}
                    </td>
                    <td className="py-2 pl-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(
                        marketFinancials.effectiveSellingPrice -
                          baselineFinancials.effectiveSellingPrice
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans text-[var(--color-text-secondary)]">
                      Unit Raw Material Cost
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGPDecimal(plan.baselineVariables.unitRawMaterialCost)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {formatEGPDecimal(shockedVars.unitRawMaterialCost)}
                    </td>
                    <td className="py-2 pl-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {shockedVars.supplierPriceChangePct >= 0
                        ? `+${shockedVars.supplierPriceChangePct}%`
                        : `${shockedVars.supplierPriceChangePct}%`}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans text-[var(--color-text-secondary)]">
                      Net Monthly Profit
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {formatEGP(baselineFinancials.netProfit, true)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-semibold whitespace-nowrap ${
                        marketFinancials.netProfit >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {formatEGP(marketFinancials.netProfit, true)}
                    </td>
                    <td
                      className={`py-2 pl-3 text-right font-semibold whitespace-nowrap ${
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
    </div>
  );
};
