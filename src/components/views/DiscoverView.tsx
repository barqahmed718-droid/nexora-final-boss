import React, { useMemo, useState } from 'react';
import {
  Compass,
  Loader2,
  AlertCircle,
  Info,
  X,
  PlusCircle,
  Wand2,
  GitCompare,
  Eye,
} from 'lucide-react';
import type {
  BusinessType,
  OpportunityDiscoveryInput,
  OpportunitySuggestion,
} from '../../types/nexora';
import { FALLBACK_DEMO_OPPORTUNITIES } from '../../data/demoData';
import { formatEGP } from '../../engine/financialEngine';
import { postDiscover } from '../../lib/aiApi';

interface DiscoverViewProps {
  defaultCountry: string;
  defaultCity: string;
  onAddToProjects: (opp: OpportunitySuggestion, capitalEGP: number) => void;
  onBuildBusiness: (opp: OpportunitySuggestion, capitalEGP: number) => void;
}

type FilterMode =
  | 'all'
  | 'lowest-capital'
  | 'lowest-complexity'
  | 'highest-profit'
  | 'lowest-risk'
  | 'online'
  | 'physical';

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  defaultCountry,
  defaultCity,
  onAddToProjects,
  onBuildBusiness,
}) => {
  const [form, setForm] = useState<OpportunityDiscoveryInput>({
    capitalEGP: 50000,
    country: defaultCountry || 'Egypt',
    city: defaultCity || 'Cairo',
    interests: 'Specialty coffee, healthy quick food, digital creative services',
    skills: 'Customer experience, social media marketing, basic budgeting',
    weeklyHours: 40,
    industry: 'Open to Best Fit',
    riskTolerance: 'Moderate',
    businessType: 'Hybrid',
    goalHorizon: 'Long-term',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methodologySummary, setMethodologySummary] = useState<string>(
    'Showing illustrative baseline opportunities until you run a personalized AI Discovery query.'
  );
  const [opportunities, setOpportunities] = useState<OpportunitySuggestion[]>(
    FALLBACK_DEMO_OPPORTUNITIES
  );
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [detailModalOpp, setDetailModalOpp] = useState<OpportunitySuggestion | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.capitalEGP < 5000) {
      setError('Starting capital must be at least EGP 5,000.');
      return;
    }
    if (!form.skills.trim() || !form.interests.trim()) {
      setError('Please enter your skills and business interests.');
      return;
    }

    setLoading(true);
    try {
      const data = await postDiscover(form);
      setMethodologySummary(
        data.methodologySummary ||
          'Combined your entered constraints with illustrative unit-economics assumptions.'
      );
      setOpportunities(Array.isArray(data.opportunities) ? data.opportunities : []);
      setCompareIds([]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Discovery API. Sample benchmark opportunities remain available below.'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredOpportunities = useMemo(() => {
    const copy = [...opportunities];
    const rankMap = { Low: 1, Moderate: 2, High: 3 };
    if (filterMode === 'online') {
      return copy.filter((o) => o.businessType === 'Online');
    }
    if (filterMode === 'physical') {
      return copy.filter((o) => o.businessType === 'Physical');
    }
    if (filterMode === 'lowest-capital') {
      return copy.sort((a, b) => a.estimatedStartupCapital - b.estimatedStartupCapital);
    }
    if (filterMode === 'lowest-complexity') {
      return copy.sort(
        (a, b) => rankMap[a.operationalComplexity] - rankMap[b.operationalComplexity]
      );
    }
    if (filterMode === 'highest-profit') {
      return copy.sort((a, b) => b.modeledMonthlyProfit - a.modeledMonthlyProfit);
    }
    if (filterMode === 'lowest-risk') {
      return copy.sort(
        (a, b) => rankMap[a.modeledRiskLevel] - rankMap[b.modeledRiskLevel]
      );
    }
    return copy;
  }, [opportunities, filterMode]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3)
    );
  };

  const comparedList = opportunities.filter((o) => compareIds.includes(o.id));

  return (
    <div className="space-y-7">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
          AI Opportunity Discovery Engine
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#8992AA] max-w-3xl">
          Match your capital, location, skills, and risk tolerance against realistic business
          concepts, then send any candidate directly to the Business Builder or Digital Twin.
        </p>
      </header>

      {/* Discovery Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Available Capital (EGP)
            </span>
            <input
              type="number"
              min={5000}
              step={1000}
              value={form.capitalEGP}
              onChange={(e) =>
                setForm((p) => ({ ...p, capitalEGP: Number(e.target.value) || 0 }))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Country
            </span>
            <input
              type="text"
              value={form.country}
              onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              City
            </span>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Available Hours / Week
            </span>
            <input
              type="number"
              min={5}
              max={90}
              value={form.weeklyHours}
              onChange={(e) =>
                setForm((p) => ({ ...p, weeklyHours: Number(e.target.value) || 20 }))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Preferred Industry
            </span>
            <input
              type="text"
              value={form.industry}
              onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
              placeholder="e.g. Specialty Coffee, E-Commerce"
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Risk Tolerance
            </span>
            <select
              value={form.riskTolerance}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  riskTolerance: e.target.value as OpportunityDiscoveryInput['riskTolerance'],
                }))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            >
              <option value="Low">Low Risk</option>
              <option value="Moderate">Moderate Risk</option>
              <option value="High">High Growth / Higher Risk</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Business Type
            </span>
            <select
              value={form.businessType}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  businessType: e.target.value as BusinessType,
                }))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            >
              <option value="Online">Online</option>
              <option value="Physical">Physical</option>
              <option value="Hybrid">Hybrid</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Business Goal Horizon
            </span>
            <select
              value={form.goalHorizon}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  goalHorizon: e.target.value as OpportunityDiscoveryInput['goalHorizon'],
                }))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            >
              <option value="Short-term">Short-term Cashflow</option>
              <option value="Long-term">Long-term Scalable Brand</option>
            </select>
          </label>

          <label className="space-y-1 block sm:col-span-2">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Skills & Experience
            </span>
            <input
              type="text"
              value={form.skills}
              onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>

          <label className="space-y-1 block sm:col-span-2">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
              Business Interests
            </span>
            <input
              type="text"
              value={form.interests}
              onChange={(e) => setForm((p) => ({ ...p, interests: e.target.value }))}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              required
            />
          </label>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-500 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-[#242B4D]">
          <p className="text-xs text-slate-500 dark:text-[#8992AA]">
            Distinguishes user-entered inputs from illustrative assumptions—never fabricated market data.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] hover:opacity-95 disabled:opacity-60 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating Opportunities...</span>
              </>
            ) : (
              <>
                <Compass className="h-4 w-4" />
                <span>DISCOVER OPPORTUNITIES</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Filter Toolbar & Compare Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D]">
          {(
            [
              { id: 'all', label: 'All Results' },
              { id: 'lowest-capital', label: 'Lowest Initial Capital' },
              { id: 'lowest-complexity', label: 'Lowest Complexity' },
              { id: 'highest-profit', label: 'Highest Modeled Profit' },
              { id: 'lowest-risk', label: 'Lowest Modeled Risk' },
              { id: 'online', label: 'Online' },
              { id: 'physical', label: 'Physical' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                filterMode === f.id
                  ? 'bg-[#7957FF] text-white'
                  : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {compareIds.length >= 2 && (
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#35D8F2]/15 border border-[#35D8F2]/40 text-sky-700 dark:text-[#35D8F2] text-xs font-semibold whitespace-nowrap"
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span>Compare Selected ({compareIds.length})</span>
          </button>
        )}
      </div>

      {/* Methodology Note */}
      <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="h-4 w-4 text-[#35D8F2] shrink-0 mt-0.5" />
        <span>{methodologySummary}</span>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4 animate-pulse"
            >
              <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-[#1B2246]" />
              <div className="h-4 w-full rounded bg-slate-200 dark:bg-[#1B2246]" />
              <div className="h-24 w-full rounded bg-slate-100 dark:bg-[#141A35]" />
            </div>
          ))}
        </div>
      )}

      {/* Results Grid */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredOpportunities.length === 0 ? (
            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No opportunities match this filter
              </p>
              <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                Switch back to &quot;All Results&quot; or run a new AI Discovery search.
              </p>
            </div>
          ) : (
            filteredOpportunities.map((opp) => {
              const isSelectedForCompare = compareIds.includes(opp.id);
              return (
                <article
                  key={opp.id}
                  className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#8992AA]">
                        <span>
                          {opp.sector} · {opp.businessType}
                        </span>
                        <span className="font-medium text-slate-700 dark:text-[#B6A6FF]">
                          Risk: {opp.modeledRiskLevel} · Complexity: {opp.operationalComplexity}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        {opp.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {opp.concept}
                      </p>
                    </div>

                    <div className="text-xs space-y-1 pt-3 border-t border-slate-100 dark:border-[#242B4D]">
                      <p className="font-semibold text-[#7957FF] dark:text-[#35D8F2]">
                        Why it matches your profile
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {opp.whyItMatches}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-[#242B4D] text-xs">
                      <div>
                        <p className="text-slate-400">Initial Investment</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatEGP(opp.estimatedStartupCapital)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Monthly Op. Cost</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatEGP(opp.estimatedMonthlyOperatingCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Modeled Profit</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-[#31C48D]">
                          {formatEGP(opp.modeledMonthlyProfit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Competition</p>
                        <p className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">
                          {opp.competitionLevel}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-[#242B4D] text-xs">
                      <div>
                        <p className="font-semibold text-amber-600 dark:text-[#F6B94A] mb-1">
                          Main Risks
                        </p>
                        <ul className="list-disc list-inside space-y-0.5 text-slate-600 dark:text-slate-300">
                          {opp.mainRisks.slice(0, 2).map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Required Resources
                        </p>
                        <p className="text-slate-600 dark:text-[#8992AA] leading-relaxed">
                          {opp.requiredResources.join(' · ')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 4 Action Buttons */}
                  <div className="pt-4 border-t border-slate-100 dark:border-[#242B4D] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailModalOpp(opp)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Full Analysis</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToProjects(opp, form.capitalEGP)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35]"
                    >
                      <PlusCircle className="h-3.5 w-3.5 text-[#31C48D]" />
                      <span>Add to My Projects</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(opp.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        isSelectedForCompare
                          ? 'bg-[#35D8F2]/15 border-[#35D8F2]/50 text-sky-700 dark:text-[#35D8F2]'
                          : 'border-slate-300 dark:border-[#242B4D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35]'
                      }`}
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      <span>{isSelectedForCompare ? 'Selected' : 'Compare Opportunity'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onBuildBusiness(opp, form.capitalEGP)}
                      className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold transition-colors"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Build This Business</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Full Analysis Modal */}
      {detailModalOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-[#242B4D]">
              <div>
                <p className="text-xs text-[#7957FF] dark:text-[#35D8F2] font-medium">
                  {detailModalOpp.sector} · {detailModalOpp.businessType}
                </p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {detailModalOpp.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOpp(null)}
                className="text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">{detailModalOpp.concept}</p>
              <p>
                <strong className="text-slate-900 dark:text-white">Match Reason:</strong>{' '}
                {detailModalOpp.whyItMatches}
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Potential Profit Range:</strong>{' '}
                {detailModalOpp.potentialProfitRange}
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Revenue Rationale:</strong>{' '}
                {detailModalOpp.revenueAssumptions.rationale}
              </p>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Data Limitations & Source Note
                </p>
                <p>{detailModalOpp.assumptionsDisclaimer}</p>
                <p className="text-slate-500 dark:text-[#8992AA]">{detailModalOpp.dataSourcesNote}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  onBuildBusiness(detailModalOpp, form.capitalEGP);
                  setDetailModalOpp(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
              >
                Build This Business
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Opportunity Comparison Modal */}
      {compareModalOpen && comparedList.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#242B4D]">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Side-by-Side Opportunity Comparison
              </h2>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#242B4D] text-slate-500 dark:text-[#8992AA]">
                    <th className="py-2 pr-4">Dimension</th>
                    {comparedList.map((o) => (
                      <th key={o.id} className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                        {o.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Type</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3">{o.businessType}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Initial Investment</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3 font-mono-num">
                        {formatEGP(o.estimatedStartupCapital)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Monthly Operating Cost</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3 font-mono-num">
                        {formatEGP(o.estimatedMonthlyOperatingCost)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Modeled Monthly Profit</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3 font-mono-num text-[#31C48D] font-semibold">
                        {formatEGP(o.modeledMonthlyProfit)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Complexity / Risk</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3">
                        {o.operationalComplexity} / {o.modeledRiskLevel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">Action</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            onBuildBusiness(o, form.capitalEGP);
                            setCompareModalOpen(false);
                          }}
                          className="text-[#7957FF] dark:text-[#35D8F2] font-semibold hover:underline"
                        >
                          Build This Business →
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

