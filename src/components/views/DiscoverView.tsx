import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Loader2,
  Info,
  X,
  PlusCircle,
  Wand2,
  GitCompare,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  BusinessType,
  OpportunityDiscoveryInput,
  OpportunitySuggestion,
} from '../../types/nexora';
import { FALLBACK_DEMO_OPPORTUNITIES } from '../../data/demoData';
import { formatEGP } from '../../engine/financialEngine';
import { isRequestCancelledError, postDiscover } from '../../lib/aiApi';
import {
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  InputField,
  LedgerCard,
  SearchInput,
  SegmentedControl,
  SelectField,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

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

const FILTER_OPTIONS: ReadonlyArray<{ id: FilterMode; label: string }> = [
  { id: 'all', label: 'All Results' },
  { id: 'lowest-capital', label: 'Lowest Capital' },
  { id: 'lowest-complexity', label: 'Lowest Complexity' },
  { id: 'highest-profit', label: 'Highest Profit' },
  { id: 'lowest-risk', label: 'Lowest Risk' },
  { id: 'online', label: 'Online' },
  { id: 'physical', label: 'Physical' },
];

const RISK_TONE: Record<OpportunitySuggestion['modeledRiskLevel'], StatusTone> = {
  Low: 'positive',
  Moderate: 'warning',
  High: 'danger',
};

const COMPLEXITY_TONE: Record<OpportunitySuggestion['operationalComplexity'], StatusTone> = {
  Low: 'analytical',
  Moderate: 'neutral',
  High: 'warning',
};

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
  const [searchQuery, setSearchQuery] = useState('');
  const [briefExpanded, setBriefExpanded] = useState(true);
  const [detailModalOpp, setDetailModalOpp] = useState<OpportunitySuggestion | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!detailModalOpp && !compareModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compareModalOpen) setCompareModalOpen(false);
        else setDetailModalOpp(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailModalOpp, compareModalOpen]);

  const handleCancelDiscovery = () => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;
    setError(null);
    if (form.capitalEGP < 5000) {
      setError('Starting capital must be at least EGP 5,000.');
      return;
    }
    if (!form.skills.trim() || !form.interests.trim()) {
      setError('Please enter your skills and business interests.');
      return;
    }

    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    abortControllerRef.current?.abort();
    abortControllerRef.current = controller;
    inFlightRef.current = true;
    setLoading(true);
    try {
      const data = await postDiscover(form, { signal: controller.signal });
      if (seq !== requestSeqRef.current) return;
      setMethodologySummary(
        data.methodologySummary ||
          'Combined your entered constraints with illustrative unit-economics assumptions.'
      );
      setOpportunities(Array.isArray(data.opportunities) ? data.opportunities : []);
      setCompareIds([]);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current || isRequestCancelledError(err)) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Discovery API. Sample benchmark opportunities remain available below.'
      );
    } finally {
      if (seq === requestSeqRef.current) {
        abortControllerRef.current = null;
        inFlightRef.current = false;
        setLoading(false);
      }
    }
  };

  const filteredOpportunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const copy = q
      ? opportunities.filter(
          (o) =>
            o.title.toLowerCase().includes(q) ||
            o.sector.toLowerCase().includes(q) ||
            o.concept.toLowerCase().includes(q) ||
            o.whyItMatches.toLowerCase().includes(q)
        )
      : [...opportunities];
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
  }, [opportunities, filterMode, searchQuery]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3)
    );
  };

  const comparedList = opportunities.filter((o) => compareIds.includes(o.id));

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              AI Sourcing Engine
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {opportunities.length} {opportunities.length === 1 ? 'Candidate' : 'Candidates'}
            </span>
            <StatusBadge tone="accent">{form.city}, {form.country}</StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            AI Opportunity Discovery Engine
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Match your capital ceiling, location, skills, and risk posture against grounded
            venture candidates, then send any candidate directly to the Builder or Digital Twin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setBriefExpanded((v) => !v)}
            aria-expanded={briefExpanded}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{briefExpanded ? 'Hide Criteria' : 'Edit Criteria'}</span>
          </Button>
          {compareIds.length >= 2 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCompareModalOpen(true)}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>Compare Selected ({compareIds.length})</span>
            </Button>
          )}
        </div>
      </header>

      {/* Discovery Criteria Form */}
      {briefExpanded && (
        <LedgerCard className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
              <div className="space-y-0.5">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  Sourcing Parameters & Founder Profile
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Define financial ceilings, operational appetite, and personal skill alignment.
                </p>
              </div>
              <StatusBadge tone="neutral" className="font-mono-num">
                Ceiling: {formatEGP(form.capitalEGP)}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="disc-capital"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Available Capital (EGP)
                </label>
                <InputField
                  id="disc-capital"
                  type="number"
                  min={5000}
                  step={1000}
                  value={form.capitalEGP}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, capitalEGP: Number(e.target.value) || 0 }))
                  }
                  className="font-mono-num"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-country"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Country
                </label>
                <InputField
                  id="disc-country"
                  type="text"
                  value={form.country}
                  onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-city"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  City
                </label>
                <InputField
                  id="disc-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-hours"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Available Hours / Week
                </label>
                <InputField
                  id="disc-hours"
                  type="number"
                  min={5}
                  max={90}
                  value={form.weeklyHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, weeklyHours: Number(e.target.value) || 20 }))
                  }
                  className="font-mono-num"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-industry"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Preferred Industry
                </label>
                <InputField
                  id="disc-industry"
                  type="text"
                  value={form.industry}
                  onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                  placeholder="e.g. Specialty Coffee, E-Commerce"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-risk"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Risk Tolerance
                </label>
                <SelectField
                  id="disc-risk"
                  value={form.riskTolerance}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      riskTolerance: e.target.value as OpportunityDiscoveryInput['riskTolerance'],
                    }))
                  }
                >
                  <option value="Low">Low Risk</option>
                  <option value="Moderate">Moderate Risk</option>
                  <option value="High">High Growth / Higher Risk</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-type"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Business Type
                </label>
                <SelectField
                  id="disc-type"
                  value={form.businessType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      businessType: e.target.value as BusinessType,
                    }))
                  }
                >
                  <option value="Online">Online</option>
                  <option value="Physical">Physical</option>
                  <option value="Hybrid">Hybrid</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-horizon"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Business Goal Horizon
                </label>
                <SelectField
                  id="disc-horizon"
                  value={form.goalHorizon}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      goalHorizon: e.target.value as OpportunityDiscoveryInput['goalHorizon'],
                    }))
                  }
                >
                  <option value="Short-term">Short-term Cashflow</option>
                  <option value="Long-term">Long-term Scalable Brand</option>
                </SelectField>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[var(--color-border)]">
              <div className="space-y-1.5">
                <label
                  htmlFor="disc-skills"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Skills & Experience
                </label>
                <InputField
                  id="disc-skills"
                  type="text"
                  value={form.skills}
                  onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-interests"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Business Interests
                </label>
                <InputField
                  id="disc-interests"
                  type="text"
                  value={form.interests}
                  onChange={(e) => setForm((p) => ({ ...p, interests: e.target.value }))}
                  required
                />
              </div>
            </div>

            {error && <ErrorBanner title="Discovery Request Error" message={error} />}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--color-border)]">
              <p className="text-xs text-[var(--color-text-muted)]">
                Distinguishes user-entered inputs from illustrative assumptions—never fabricated market data.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {loading && (
                  <Button variant="danger" onClick={handleCancelDiscovery}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" variant="primary" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Opportunities...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="h-4 w-4" />
                      <span>Discover Opportunities</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </LedgerCard>
      )}

      {/* Search & Filter Hierarchy */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="w-full xl:w-72 shrink-0">
          <SearchInput
            id="discover-search"
            name="discoverSearch"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter opportunities by title or sector..."
            aria-label="Filter discovered opportunities"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            options={FILTER_OPTIONS}
            value={filterMode}
            onChange={setFilterMode}
            ariaLabel="Sort and filter opportunities"
            size="xs"
            variant="accent"
          />
          {compareIds.length >= 2 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCompareModalOpen(true)}
            >
              <GitCompare className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
              <span>Compare ({compareIds.length})</span>
            </Button>
          )}
        </div>
      </div>

      {/* Methodology & Grounding Notice */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-l-2 border-l-[var(--color-analytical)] bg-[var(--color-surface-secondary)] px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
        <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
        <span>{methodologySummary}</span>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div
          aria-busy="true"
          aria-label="Generating discovery candidates"
          className="grid grid-cols-1 lg:grid-cols-2 gap-5"
        >
          {[1, 2, 3, 4].map((n) => (
            <LedgerCard key={n} className="p-6 space-y-4 animate-pulse">
              <div className="flex justify-between gap-4">
                <div className="h-4 w-32 rounded bg-[var(--color-surface-secondary)]" />
                <div className="h-4 w-24 rounded bg-[var(--color-surface-secondary)]" />
              </div>
              <div className="h-5 w-3/4 rounded bg-[var(--color-surface-secondary)]" />
              <div className="h-12 w-full rounded bg-[var(--color-surface-secondary)]" />
              <div className="h-20 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]" />
            </LedgerCard>
          ))}
        </div>
      )}

      {/* Results Grid */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredOpportunities.length === 0 ? (
            <div className="lg:col-span-2">
              <EmptyState
                icon={<Compass className="h-5 w-5" />}
                title="No opportunities match this filter"
                description="Reset the filter criteria or run a fresh AI Discovery query with broader constraints."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setFilterMode('all');
                      setSearchQuery('');
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            </div>
          ) : (
            filteredOpportunities.map((opp) => {
              const isSelectedForCompare = compareIds.includes(opp.id);
              return (
                <LedgerCard
                  key={opp.id}
                  variant={isSelectedForCompare ? 'elevated' : 'default'}
                  className={`p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                    isSelectedForCompare ? 'border-[var(--color-accent)]' : ''
                  }`}
                >
                  <div className="space-y-4">
                    {/* Metadata & Semantic Badges */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--color-text-muted)]">
                          {opp.sector} · {opp.businessType}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge tone={RISK_TONE[opp.modeledRiskLevel]}>
                            {opp.modeledRiskLevel} Risk
                          </StatusBadge>
                          <StatusBadge tone={COMPLEXITY_TONE[opp.operationalComplexity]}>
                            {opp.operationalComplexity} Complexity
                          </StatusBadge>
                        </div>
                      </div>
                      <h2 className="text-lg font-bold text-[var(--color-text-primary)] leading-snug">
                        {opp.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                        {opp.concept}
                      </p>
                    </div>

                    {/* Key Metrics Ledger Band (Distinct from Narrative) */}
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <p className="nexora-label">Initial Outlay</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                          {formatEGP(opp.estimatedStartupCapital)}
                        </p>
                      </div>
                      <div>
                        <p className="nexora-label">Op. Cost / mo</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                          {formatEGP(opp.estimatedMonthlyOperatingCost)}
                        </p>
                      </div>
                      <div>
                        <p className="nexora-label">Modeled Profit</p>
                        <p
                          className={`mt-0.5 font-mono-num font-semibold ${
                            opp.modeledMonthlyProfit >= 0
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-danger)]'
                          }`}
                        >
                          {formatEGP(opp.modeledMonthlyProfit)}
                        </p>
                      </div>
                      <div>
                        <p className="nexora-label">Competition</p>
                        <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                          {opp.competitionLevel}
                        </p>
                      </div>
                    </div>

                    {/* Narrative Match Rationale */}
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-[var(--color-accent)]">
                        Why it matches your profile
                      </p>
                      <p className="text-[var(--color-text-secondary)] leading-relaxed">
                        {opp.whyItMatches}
                      </p>
                    </div>

                    {/* Risks & Resources */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--color-border)] text-xs">
                      <div>
                        <p className="font-semibold text-[var(--color-warning)] mb-1">
                          Main Risks
                        </p>
                        <ul className="list-disc list-inside space-y-0.5 text-[var(--color-text-secondary)] leading-relaxed">
                          {opp.mainRisks.slice(0, 2).map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--color-text-primary)] mb-1">
                          Required Resources
                        </p>
                        <p className="text-[var(--color-text-muted)] leading-relaxed">
                          {opp.requiredResources.join(' · ')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="pt-3.5 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDetailModalOpp(opp)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Full Analysis</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onAddToProjects(opp, form.capitalEGP)}
                      >
                        <PlusCircle className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                        <span>Add to My Projects</span>
                      </Button>
                      <Button
                        variant={isSelectedForCompare ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => toggleCompare(opp.id)}
                        className={
                          isSelectedForCompare
                            ? 'border-[var(--color-analytical)] text-[var(--color-analytical)] bg-[var(--color-analytical-subtle)]'
                            : ''
                        }
                      >
                        <GitCompare className="h-3.5 w-3.5" />
                        <span>{isSelectedForCompare ? 'Selected' : 'Compare'}</span>
                      </Button>
                    </div>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onBuildBusiness(opp, form.capitalEGP)}
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Build This Business</span>
                    </Button>
                  </div>
                </LedgerCard>
              );
            })
          )}
        </div>
      )}

      {/* Full Analysis Modal */}
      {detailModalOpp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discover-detail-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setDetailModalOpp(null)}
        >
          <LedgerCard
            variant="elevated"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl p-6 space-y-5 max-h-[88vh] overflow-y-auto shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--color-border)]">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[var(--color-analytical)]">
                  {detailModalOpp.sector} · {detailModalOpp.businessType}
                </p>
                <h2
                  id="discover-detail-title"
                  className="text-lg font-bold text-[var(--color-text-primary)]"
                >
                  {detailModalOpp.title}
                </h2>
              </div>
              <IconButton
                onClick={() => setDetailModalOpp(null)}
                aria-label="Close full analysis modal"
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>

            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="nexora-label">Initial Outlay</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGP(detailModalOpp.estimatedStartupCapital)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Op. Cost / mo</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGP(detailModalOpp.estimatedMonthlyOperatingCost)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Modeled Profit</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-positive)]">
                  {formatEGP(detailModalOpp.modeledMonthlyProfit)}
                </p>
              </div>
              <div>
                <p className="nexora-label">Risk / Complexity</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {detailModalOpp.modeledRiskLevel} / {detailModalOpp.operationalComplexity}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              <p>{detailModalOpp.concept}</p>
              <p>
                <strong className="text-[var(--color-text-primary)]">Match Reason:</strong>{' '}
                {detailModalOpp.whyItMatches}
              </p>
              <p>
                <strong className="text-[var(--color-text-primary)]">Potential Profit Range:</strong>{' '}
                {detailModalOpp.potentialProfitRange}
              </p>
              <p>
                <strong className="text-[var(--color-text-primary)]">Revenue Rationale:</strong>{' '}
                {detailModalOpp.revenueAssumptions.rationale}
              </p>
              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="font-semibold text-[var(--color-text-primary)]">
                  Data Limitations & Source Note
                </p>
                <p>{detailModalOpp.assumptionsDisclaimer}</p>
                <p className="text-[var(--color-text-muted)]">{detailModalOpp.dataSourcesNote}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-border)]">
              <Button variant="secondary" size="sm" onClick={() => setDetailModalOpp(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onBuildBusiness(detailModalOpp, form.capitalEGP);
                  setDetailModalOpp(null);
                }}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Build This Business</span>
              </Button>
            </div>
          </LedgerCard>
        </div>
      )}

      {/* Side-by-Side Opportunity Comparison Modal */}
      {compareModalOpen && comparedList.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discover-compare-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setCompareModalOpen(false)}
        >
          <LedgerCard
            variant="elevated"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl p-6 space-y-4 max-h-[88vh] overflow-y-auto shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
              <h2
                id="discover-compare-title"
                className="text-base font-bold text-[var(--color-text-primary)]"
              >
                Side-by-Side Opportunity Comparison
              </h2>
              <IconButton
                onClick={() => setCompareModalOpen(false)}
                aria-label="Close comparison dialog"
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pr-4 font-semibold">Dimension</th>
                    {comparedList.map((o) => (
                      <th
                        key={o.id}
                        className="py-2 px-3 font-semibold text-[var(--color-text-primary)]"
                      >
                        {o.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">Type</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3 text-[var(--color-text-primary)]">
                        {o.businessType}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">
                      Initial Investment
                    </td>
                    {comparedList.map((o) => (
                      <td
                        key={o.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-text-primary)]"
                      >
                        {formatEGP(o.estimatedStartupCapital)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">
                      Monthly Operating Cost
                    </td>
                    {comparedList.map((o) => (
                      <td
                        key={o.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-text-primary)]"
                      >
                        {formatEGP(o.estimatedMonthlyOperatingCost)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">
                      Modeled Monthly Profit
                    </td>
                    {comparedList.map((o) => (
                      <td
                        key={o.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-positive)] font-semibold"
                      >
                        {formatEGP(o.modeledMonthlyProfit)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">
                      Complexity / Risk
                    </td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3 text-[var(--color-text-secondary)]">
                        {o.operationalComplexity} / {o.modeledRiskLevel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[var(--color-text-muted)]">Action</td>
                    {comparedList.map((o) => (
                      <td key={o.id} className="py-2.5 px-3">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            onBuildBusiness(o, form.capitalEGP);
                            setCompareModalOpen(false);
                          }}
                        >
                          Build This Business →
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </LedgerCard>
        </div>
      )}
    </div>
  );
};
