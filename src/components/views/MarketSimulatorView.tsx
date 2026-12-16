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
  formatPercent,
} from '../../engine/financialEngine';
import { DEFAULT_MARKET_CONDITIONS } from '../../data/demoData';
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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Market Simulator
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Model hypothetical external market pressures—competitors, seasonality, inflation, and
            customer shifts—against <span className="font-semibold text-slate-900 dark:text-white">{plan.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onUpdateMarket(DEFAULT_MARKET_CONDITIONS)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Market Conditions</span>
          </button>
          <button
            type="button"
            onClick={() => onApplyToDigitalTwin(shockedVars)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] text-white text-xs font-semibold"
          >
            <span>Apply Shock to Digital Twin</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-3.5 flex items-center gap-2.5 text-xs text-slate-600 dark:text-[#8992AA]">
        <Info className="h-4 w-4 text-[#35D8F2] shrink-0" />
        <span>
          These external scenarios are hypothetical sensitivity tests built for strategic planning—not
          verified predictions of actual market behavior.
        </span>
      </div>

      {/* Market Impact Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4">
          <p className="text-[11px] text-slate-400">Modeled Sales Volume</p>
          <p className="mt-1 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
            {marketFinancials.effectiveSalesVolume} {plan.unitLabel}s
          </p>
          <p className="text-[11px] font-mono-num text-slate-500">
            {volumeDelta >= 0 ? `+${volumeDelta}` : volumeDelta} vs baseline
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4">
          <p className="text-[11px] text-slate-400">Effective Price (Post-Pressure)</p>
          <p className="mt-1 text-lg font-bold font-mono-num text-[#35D8F2]">
            {formatEGP(marketFinancials.effectiveSellingPrice)}
          </p>
          <p className="text-[11px] font-mono-num text-slate-500">
            Discount pressure: {shockedVars.discountPct}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4">
          <p className="text-[11px] text-slate-400">Modeled Net Profit</p>
          <p
            className={`mt-1 text-lg font-bold font-mono-num ${
              marketFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
            }`}
          >
            {formatEGP(marketFinancials.netProfit, true)}
          </p>
          <p className="text-[11px] font-mono-num text-slate-500">
            {formatEGP(profitDelta, true)} impact
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4">
          <p className="text-[11px] text-slate-400">Market Position Index</p>
          <p className="mt-1 text-lg font-bold font-mono-num text-[#B6A6FF]">
            {marketPositionScore}/100
          </p>
          <p className="text-[11px] text-slate-500">
            Margin: {formatPercent(marketFinancials.profitMarginPct)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4">
          <p className="text-[11px] text-slate-400">Business Risk Score</p>
          <p
            className={`mt-1 text-lg font-bold font-mono-num ${
              marketFinancials.overallRiskScore >= 70
                ? 'text-[#FF657A]'
                : marketFinancials.overallRiskScore >= 48
                  ? 'text-[#F6B94A]'
                  : 'text-[#31C48D]'
            }`}
          >
            {marketFinancials.overallRiskScore}/100 ({marketFinancials.riskLevel})
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Market Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[#7957FF]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Hypothetical Market Forces
            </h2>
          </div>

          <label className="block space-y-1">
            <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Competitor Activity Intensity</span>
              <span className="font-mono-num">{market.competitorIntensity}/100</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={market.competitorIntensity}
              onChange={(e) =>
                onUpdateMarket({ ...market, competitorIntensity: Number(e.target.value) })
              }
              className="nexora-slider"
            />
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Customer Demand Shift</span>
              <span className="font-mono-num">
                {market.demandShiftPct > 0 ? `+${market.demandShiftPct}%` : `${market.demandShiftPct}%`}
              </span>
            </span>
            <input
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
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Supplier Price Inflation</span>
              <span className="font-mono-num">+{market.supplierInflationPct}%</span>
            </span>
            <input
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
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Customer Preference Shift</span>
              <span className="font-mono-num">{market.preferenceShiftPct}%</span>
            </span>
            <input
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
          </label>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">Seasonal Demand</span>
              <select
                value={market.seasonality}
                onChange={(e) =>
                  onUpdateMarket({
                    ...market,
                    seasonality: e.target.value as MarketConditions['seasonality'],
                  })
                }
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="Off-Peak">Off-Peak (-18%)</option>
                <option value="Normal">Normal Baseline</option>
                <option value="Peak Season">Peak Season (+20%)</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="text-xs text-slate-500">Economic Pressure</span>
              <select
                value={market.economicPressure}
                onChange={(e) =>
                  onUpdateMarket({
                    ...market,
                    economicPressure: e.target.value as MarketConditions['economicPressure'],
                  })
                }
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate (-7%)</option>
                <option value="Severe">Severe (-16%)</option>
              </select>
            </label>
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#242B4D] text-xs cursor-pointer">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              New Competitor Enters Neighborhood
            </span>
            <input
              type="checkbox"
              checked={market.newCompetitorEntry}
              onChange={(e) =>
                onUpdateMarket({ ...market, newCompetitorEntry: e.target.checked })
              }
              className="h-4 w-4 accent-[#7957FF]"
            />
          </label>
        </section>

        {/* Market Scenario Timeline */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            12-Month Market Scenario Timeline
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#8992AA]">
            Projects monthly revenue, operating expenses, and cash trajectory under the selected
            external market forces.
          </p>
          <TimeHorizonChart
            projection={marketFinancials.twelveMonthProjection}
            horizon={12}
          />
        </section>
      </div>
    </div>
  );
};

