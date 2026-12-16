import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  CheckCircle2,
  RotateCcw,
  FileDown,
  FileSpreadsheet,
  Search,
  Cpu,
} from 'lucide-react';
import type { BusinessPlan } from '../../types/nexora';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';
import { ConfirmDialog } from '../common/UiPrimitives';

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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = plans.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.industry.toLowerCase().includes(query.toLowerCase()) ||
      p.location.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            My Businesses
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Manage all active venture blueprints, duplicate models to test strategic pivots, or
            launch any project in the Digital Twin Simulator.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRestoreDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#141A35] hover:bg-slate-50 dark:hover:bg-[#1B2246] border border-slate-300 dark:border-[#242B4D] text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore Nova Coffee Lab</span>
          </button>
          <button
            type="button"
            onClick={onOpenBuilder}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] hover:opacity-95 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>CREATE BUSINESS</span>
          </button>
        </div>
      </header>

      {/* Search Filter */}
      <div className="relative max-w-sm">
        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter businesses by name, industry, or city..."
          className="w-full rounded-lg bg-white dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((p) => {
          const isActive = p.id === activePlanId;
          const fin = calculateFinancials(
            p.availableCapital,
            p.capitalAllocation,
            p.baselineVariables
          );
          return (
            <article
              key={p.id}
              className={`rounded-xl border p-6 space-y-4 transition-colors ${
                isActive
                  ? 'border-[#7957FF] bg-white dark:bg-[#141A35]'
                  : 'border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B]'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                    {p.industry} · {p.businessType} · {p.location}
                    {p.isHypotheticalDemo && ' · Hypothetical Demo'}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {p.name}
                  </h2>
                </div>
                {isActive && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#31C48D] shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Active Model</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {p.conceptSummary}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-[#242B4D] text-xs">
                <div>
                  <p className="text-slate-400">Capital</p>
                  <p className="mt-0.5 font-mono-num font-semibold text-slate-900 dark:text-white">
                    {formatEGP(p.availableCapital)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Monthly Rev</p>
                  <p className="mt-0.5 font-mono-num font-semibold text-[#0284C7] dark:text-[#35D8F2]">
                    {formatEGP(fin.monthlyRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Net Profit</p>
                  <p
                    className={`mt-0.5 font-mono-num font-semibold ${
                      fin.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                    }`}
                  >
                    {formatEGP(fin.netProfit, true)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Margin / Risk</p>
                  <p className="mt-0.5 font-mono-num text-slate-600 dark:text-slate-300">
                    {formatPercent(fin.profitMarginPct)} · {fin.overallRiskScore}/100
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#242B4D]">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onExportPlanPDF(p)}
                    className="inline-flex items-center gap-1 text-xs text-[#7957FF] dark:text-[#35D8F2] hover:underline"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportPlanCSV(p)}
                    className="inline-flex items-center gap-1 text-xs text-[#31C48D] hover:underline"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePlan(p.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Duplicate</span>
                  </button>
                  {plans.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#FF657A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectPlan(p.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2246]"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLaunchSimulatorForPlan(p.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    <span>Simulate</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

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

