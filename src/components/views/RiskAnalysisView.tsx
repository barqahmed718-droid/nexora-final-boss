import React, { useState } from 'react';
import { ShieldAlert, RotateCcw, Bot } from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  RiskItem,
} from '../../types/nexora';
import {
  RiskDistributionChart,
  RiskMatrixHeatmap,
  ScenarioComparisonChart,
} from '../charts/EnterpriseCharts';

interface RiskAnalysisViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  riskItems: RiskItem[];
  onOverrideRiskScore: (riskId: string, likelihood: number, impact: number) => void;
  onResetRiskOverrides: () => void;
  onAskAdvisorAboutRisks: () => void;
}

export const RiskAnalysisView: React.FC<RiskAnalysisViewProps> = ({
  plan,
  financials,
  riskItems,
  onOverrideRiskScore,
  onResetRiskOverrides,
  onAskAdvisorAboutRisks,
}) => {
  const [selectedRiskId, setSelectedRiskId] = useState<string>(
    riskItems[0]?.id ?? 'risk-financial'
  );

  const selectedRisk =
    riskItems.find((r) => r.id === selectedRiskId) ?? riskItems[0];

  const avgCompositeScore = Math.round(
    (riskItems.reduce((s, r) => s + r.score, 0) / Math.max(1, riskItems.length * 25)) *
      100
  );

  const scenarioRiskBars = plan.savedScenarios.slice(0, 4).map((s) => ({
    name: s.name.split('—')[0].trim(),
    revenue: s.financials.overallRiskScore * 500,
    expenses: (100 - s.financials.overallRiskScore) * 500,
    netProfit: s.financials.netProfit,
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Risk Intelligence Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Evaluates Financial, Operational, Market, Supply Chain, Demand, and Liquidity risks
            directly from your live model assumptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResetRiskOverrides}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Sync to Engine</span>
          </button>
          <button
            type="button"
            onClick={onAskAdvisorAboutRisks}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] text-white text-xs font-semibold"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>ANALYZE RISKS WITH AI</span>
          </button>
        </div>
      </header>

      {/* Overall Risk Score Banner */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5">
          <p className="text-xs text-slate-400">Overall Model Risk Score</p>
          <p
            className={`mt-1 text-2xl font-bold font-mono-num ${
              avgCompositeScore >= 65
                ? 'text-[#FF657A]'
                : avgCompositeScore >= 42
                  ? 'text-[#F6B94A]'
                  : 'text-[#31C48D]'
            }`}
          >
            {avgCompositeScore}/100
          </p>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] mt-1">
            Engine status: {financials.riskLevel} ({financials.overallRiskScore}/100)
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5">
          <p className="text-xs text-slate-400">Highest Exposure Category</p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
            {[...riskItems].sort((a, b) => b.score - a.score)[0]?.category}
          </p>
          <p className="text-xs font-mono-num text-[#F6B94A] mt-1">
            Score: {[...riskItems].sort((a, b) => b.score - a.score)[0]?.score}/25
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5">
          <p className="text-xs text-slate-400">Protected Cash Buffer</p>
          <p className="mt-1 text-lg font-bold font-mono-num text-[#35D8F2]">
            {plan.availableCapital > 0
              ? `${((plan.capitalAllocation.emergencyReserve / plan.availableCapital) * 100).toFixed(1)}%`
              : '0.0%'}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] mt-1">
            Emergency reserve allocation
          </p>
        </div>
      </section>

      {/* Matrix Heatmap + Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Interactive Risk Heatmap Matrix (5×5)
          </h2>
          <RiskMatrixHeatmap
            risks={riskItems}
            selectedRiskId={selectedRisk?.id ?? null}
            onSelectRisk={setSelectedRiskId}
          />
        </section>

        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Risk Distribution Across 6 Categories
          </h2>
          <RiskDistributionChart risks={riskItems} />
        </section>
      </div>

      {/* Selected Risk Inspector + All 6 Risk Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {selectedRisk && (
          <section className="lg:col-span-5 rounded-xl border border-[#7957FF]/40 bg-white dark:bg-[#141A35] p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#7957FF] dark:text-[#35D8F2]">
                  {selectedRisk.category}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedRisk.title}
                </h2>
              </div>
              <span className="font-mono-num text-sm font-bold text-[#F6B94A]">
                {selectedRisk.score}/25
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedRisk.description}
            </p>

            {/* Interactive Likelihood & Impact Assumption Sliders */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-[#242B4D]">
              <label className="space-y-1 block">
                <span className="text-xs text-slate-500 font-mono-num">
                  Likelihood: {selectedRisk.likelihood}/5
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={selectedRisk.likelihood}
                  onChange={(e) =>
                    onOverrideRiskScore(
                      selectedRisk.id,
                      Number(e.target.value),
                      selectedRisk.impact
                    )
                  }
                  className="nexora-slider"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-slate-500 font-mono-num">
                  Impact: {selectedRisk.impact}/5
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={selectedRisk.impact}
                  onChange={(e) =>
                    onOverrideRiskScore(
                      selectedRisk.id,
                      selectedRisk.likelihood,
                      Number(e.target.value)
                    )
                  }
                  className="nexora-slider"
                />
              </label>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#242B4D] text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                Affected Business Variables
              </p>
              <p className="text-slate-500 dark:text-[#8992AA]">
                {selectedRisk.affectedVariables.join(' · ')}
              </p>
              <p className="font-semibold text-[#31C48D] pt-1">Mitigation Options</p>
              <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                {selectedRisk.mitigationOptions.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {riskItems.map((item) => {
            const active = item.id === selectedRisk?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedRiskId(item.id)}
                className={`text-left rounded-xl border p-4 space-y-2 transition-colors ${
                  active
                    ? 'border-[#7957FF] bg-[#7957FF]/8 dark:bg-[#141A35]'
                    : 'border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] hover:border-slate-300 dark:hover:border-[#364072]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#7957FF] dark:text-[#35D8F2]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>{item.category}</span>
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      item.score >= 16
                        ? 'text-[#FF657A]'
                        : item.score >= 10
                          ? 'text-[#F6B94A]'
                          : 'text-[#31C48D]'
                    }`}
                  >
                    {item.score}/25
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#8992AA] line-clamp-2">
                  {item.description}
                </p>
              </button>
            );
          })}
        </section>
      </div>

      {/* Risk Trend across Scenarios */}
      {scenarioRiskBars.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Scenario Profitability vs. Stress Exposure
          </h2>
          <ScenarioComparisonChart
            scenarios={plan.savedScenarios.slice(0, 4).map((s) => ({
              name: `${s.name} (Risk ${s.financials.overallRiskScore}/100)`,
              revenue: s.financials.monthlyRevenue,
              expenses: s.financials.totalMonthlyExpenses,
              netProfit: s.financials.netProfit,
            }))}
          />
        </section>
      )}
    </div>
  );
};

