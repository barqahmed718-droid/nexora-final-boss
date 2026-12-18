import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  formatTimeValue,
  getCurrencyCode,
  localizeOpportunity,
  translateBusinessType,
  translateCompetitionLevel,
  translateComplexityLevel,
  translateRiskLevel,
} from '../../i18n';
import { resolveVentureImage } from '../../lib/ventureAssets';
import {
  Button,
  DirectionalArrow,
  EmptyState,
  ErrorBanner,
  IconButton,
  InputField,
  LedgerCard,
  SearchInput,
  SegmentedControl,
  SelectField,
  StatusBadge,
  VentureImage,
  type StatusTone,
} from '../common/UiPrimitives';

interface DiscoverViewProps {
  defaultCountry: string;
  defaultCity: string;
  defaultCapital?: number;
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
  defaultCapital = 50000,
  onAddToProjects,
  onBuildBusiness,
}) => {
  const { t, i18n } = useTranslation();

  const filterOptions = useMemo<ReadonlyArray<{ id: FilterMode; label: string }>>(
    () => [
      { id: 'all', label: t('discover.filters.all') },
      { id: 'lowest-capital', label: t('discover.filters.lowestCapital') },
      { id: 'lowest-complexity', label: t('discover.filters.lowestComplexity') },
      { id: 'highest-profit', label: t('discover.filters.highestProfit') },
      { id: 'lowest-risk', label: t('discover.filters.lowestRisk') },
      { id: 'online', label: t('discover.filters.online') },
      { id: 'physical', label: t('discover.filters.physical') },
    ],
    [t]
  );

  const [form, setForm] = useState<OpportunityDiscoveryInput>(() => ({
    capitalEGP: Math.max(5000, defaultCapital),
    country: defaultCountry,
    city: defaultCity,
    interests: t('discover.defaultInterests'),
    skills: t('discover.defaultSkills'),
    weeklyHours: 40,
    industry: t('discover.defaultIndustry'),
    riskTolerance: 'Moderate',
    businessType: 'Hybrid',
    goalHorizon: 'Long-term',
  }));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methodologySummary, setMethodologySummary] = useState<string | null>(null);
  const [lastGeneratedAt, setLastGeneratedAt] = useState<Date | null>(null);
  const [opportunities, setOpportunities] = useState<OpportunitySuggestion[]>(
    FALLBACK_DEMO_OPPORTUNITIES
  );
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [briefExpanded, setBriefExpanded] = useState(true);
  const [detailModalOppId, setDetailModalOppId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);

  // Sync unmodified default inputs if user toggles language before typing custom text.
  useEffect(() => {
    const enIndustry = i18n.t('discover.defaultIndustry', { lng: 'en' });
    const arIndustry = i18n.t('discover.defaultIndustry', { lng: 'ar' });
    const enInterests = i18n.t('discover.defaultInterests', { lng: 'en' });
    const arInterests = i18n.t('discover.defaultInterests', { lng: 'ar' });
    const enSkills = i18n.t('discover.defaultSkills', { lng: 'en' });
    const arSkills = i18n.t('discover.defaultSkills', { lng: 'ar' });
    const enCountry = i18n.t('common.demo.founder.country', { lng: 'en' });
    const arCountry = i18n.t('common.demo.founder.country', { lng: 'ar' });
    const enCity = i18n.t('common.demo.founder.city', { lng: 'en' });
    const arCity = i18n.t('common.demo.founder.city', { lng: 'ar' });

    setForm((prev) => ({
      ...prev,
      country:
        prev.country === enCountry || prev.country === arCountry
          ? defaultCountry
          : prev.country,
      city:
        prev.city === enCity || prev.city === arCity
          ? defaultCity
          : prev.city,
      industry:
        prev.industry === enIndustry || prev.industry === arIndustry
          ? t('discover.defaultIndustry')
          : prev.industry,
      interests:
        prev.interests === enInterests || prev.interests === arInterests
          ? t('discover.defaultInterests')
          : prev.interests,
      skills:
        prev.skills === enSkills || prev.skills === arSkills
          ? t('discover.defaultSkills')
          : prev.skills,
    }));
  }, [i18n, t, defaultCountry, defaultCity]);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!detailModalOppId && !compareModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compareModalOpen) setCompareModalOpen(false);
        else setDetailModalOppId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailModalOppId, compareModalOpen]);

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
      setError(t('discover.errMinCapital', { amount: formatEGP(5000) }));
      return;
    }
    if (!form.skills.trim() || !form.interests.trim()) {
      setError(t('discover.errMissingInputs'));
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
        data.methodologySummary || t('discover.methodologyGenerated')
      );
      setLastGeneratedAt(new Date());
      setOpportunities(Array.isArray(data.opportunities) ? data.opportunities : []);
      setCompareIds([]);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current || isRequestCancelledError(err)) {
        return;
      }
      setError(err instanceof Error ? err.message : t('discover.errFallback'));
    } finally {
      if (seq === requestSeqRef.current) {
        abortControllerRef.current = null;
        inFlightRef.current = false;
        setLoading(false);
      }
    }
  };

  const localizedOpportunities = useMemo(
    () =>
      opportunities.map((o) => ({
        raw: o,
        display: localizeOpportunity(o, t),
      })),
    [opportunities, t]
  );

  const filteredOpportunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const copy = q
      ? localizedOpportunities.filter(
          ({ display }) =>
            display.title.toLowerCase().includes(q) ||
            display.sector.toLowerCase().includes(q) ||
            display.concept.toLowerCase().includes(q) ||
            display.whyItMatches.toLowerCase().includes(q)
        )
      : [...localizedOpportunities];
    const rankMap = { Low: 1, Moderate: 2, High: 3 };
    if (filterMode === 'online') {
      return copy.filter(({ raw }) => raw.businessType === 'Online');
    }
    if (filterMode === 'physical') {
      return copy.filter(({ raw }) => raw.businessType === 'Physical');
    }
    if (filterMode === 'lowest-capital') {
      return copy.sort(
        (a, b) => a.raw.estimatedStartupCapital - b.raw.estimatedStartupCapital
      );
    }
    if (filterMode === 'lowest-complexity') {
      return copy.sort(
        (a, b) =>
          rankMap[a.raw.operationalComplexity] - rankMap[b.raw.operationalComplexity]
      );
    }
    if (filterMode === 'highest-profit') {
      return copy.sort(
        (a, b) => b.raw.modeledMonthlyProfit - a.raw.modeledMonthlyProfit
      );
    }
    if (filterMode === 'lowest-risk') {
      return copy.sort(
        (a, b) => rankMap[a.raw.modeledRiskLevel] - rankMap[b.raw.modeledRiskLevel]
      );
    }
    return copy;
  }, [localizedOpportunities, filterMode, searchQuery]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3)
    );
  };

  const detailModalPair = useMemo(
    () =>
      detailModalOppId
        ? localizedOpportunities.find((o) => o.raw.id === detailModalOppId) ?? null
        : null,
    [localizedOpportunities, detailModalOppId]
  );

  const comparedList = localizedOpportunities.filter((o) =>
    compareIds.includes(o.raw.id)
  );

  const buildActionOpp = (pair: {
    raw: OpportunitySuggestion;
    display: OpportunitySuggestion;
  }): OpportunitySuggestion => ({
    ...pair.display,
    unitLabel: pair.raw.unitLabel,
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('discover.breadcrumb')}
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {t('common.units.candidates', { count: opportunities.length })}
            </span>
            <StatusBadge tone="accent">
              {[form.city, form.country]
                .map((s) => s.trim())
                .filter(Boolean)
                .join(', ') || t('common.workspace.globalMarket')}
            </StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('discover.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {t('discover.subtitle')}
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
            <span>
              {briefExpanded ? t('discover.hideCriteria') : t('discover.editCriteria')}
            </span>
          </Button>
          {compareIds.length >= 2 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCompareModalOpen(true)}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>
                {t('discover.compareSelected', { count: compareIds.length })}
              </span>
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
                  {t('discover.formTitle')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t('discover.formSubtitle')}
                </p>
              </div>
              <StatusBadge tone="neutral" className="font-mono-num">
                {t('discover.ceilingBadge', { amount: formatEGP(form.capitalEGP) })}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="disc-capital"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  {t('discover.capitalLabel', { currency: getCurrencyCode() })}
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
                  {t('discover.countryLabel')}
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
                  {t('discover.cityLabel')}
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
                  {t('discover.hoursLabel')}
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
                  {t('discover.industryLabel')}
                </label>
                <InputField
                  id="disc-industry"
                  type="text"
                  value={form.industry}
                  onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                  placeholder={t('discover.industryPlaceholder')}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-risk"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  {t('discover.riskLabel')}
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
                  <option value="Low">{t('discover.riskLow')}</option>
                  <option value="Moderate">{t('discover.riskModerate')}</option>
                  <option value="High">{t('discover.riskHigh')}</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-type"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  {t('discover.typeLabel')}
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
                  <option value="Online">{translateBusinessType('Online', t)}</option>
                  <option value="Physical">{translateBusinessType('Physical', t)}</option>
                  <option value="Hybrid">{translateBusinessType('Hybrid', t)}</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="disc-horizon"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  {t('discover.horizonLabel')}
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
                  <option value="Short-term">{t('discover.horizonShort')}</option>
                  <option value="Long-term">{t('discover.horizonLong')}</option>
                </SelectField>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[var(--color-border)]">
              <div className="space-y-1.5">
                <label
                  htmlFor="disc-skills"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  {t('discover.skillsLabel')}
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
                  {t('discover.interestsLabel')}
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

            {error && <ErrorBanner title={t('discover.errorBannerTitle')} message={error} />}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--color-border)]">
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('discover.disclaimerLine')}
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {loading && (
                  <Button variant="danger" onClick={handleCancelDiscovery}>
                    {t('discover.cancel')}
                  </Button>
                )}
                <Button type="submit" variant="primary" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t('discover.generating')}</span>
                    </>
                  ) : (
                    <>
                      <Compass className="h-4 w-4" />
                      <span>{t('discover.submit')}</span>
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
            placeholder={t('discover.searchPlaceholder')}
            aria-label={t('discover.searchAria')}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            options={filterOptions}
            value={filterMode}
            onChange={setFilterMode}
            ariaLabel={t('discover.filterAria')}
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
              <span>{t('discover.compareBtn', { count: compareIds.length })}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Methodology & Grounding Notice */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-s-2 border-s-[var(--color-analytical)] bg-[var(--color-surface-secondary)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)] leading-relaxed">
        <div className="flex items-start gap-2.5">
          <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          <span>{methodologySummary ?? t('discover.methodologyInitial')}</span>
        </div>
        <StatusBadge tone={lastGeneratedAt ? 'accent' : 'neutral'} className="shrink-0 self-start sm:self-auto font-mono-num">
          {lastGeneratedAt
            ? t('discover.sourceAiTimestamp', { time: formatTimeValue(lastGeneratedAt) })
            : t('discover.sourceTemplateLabel')}
        </StatusBadge>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div
          aria-busy="true"
          aria-label={t('discover.loadingAria')}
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
                title={t('discover.emptyTitle')}
                description={t('discover.emptyDesc')}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setFilterMode('all');
                      setSearchQuery('');
                    }}
                  >
                    {t('discover.resetFilters')}
                  </Button>
                }
              />
            </div>
          ) : (
            filteredOpportunities.map((pair) => {
              const opp = pair.display;
              const isSelectedForCompare = compareIds.includes(pair.raw.id);
              const oppImg = resolveVentureImage({
                industry: pair.raw.sector,
                sector: opp.sector,
                title: opp.title,
                businessType: pair.raw.businessType,
              });
              return (
                <LedgerCard
                  key={pair.raw.id}
                  variant={isSelectedForCompare ? 'elevated' : 'default'}
                  className={`group p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                    isSelectedForCompare ? 'border-[var(--color-accent-soft)]' : ''
                  }`}
                >
                  <div className="space-y-4">
                    {/* Visual Thumbnail + Metadata Header */}
                    <div className="flex flex-col sm:flex-row gap-4 items-start">
                      <VentureImage
                        src={oppImg}
                        alt={opp.title}
                        className="w-full sm:w-32 h-36 sm:h-24 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] shrink-0"
                        overlayClassName="bg-gradient-to-t from-[#14070D]/60 via-transparent to-transparent"
                      />
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--color-text-muted)]">
                            {opp.sector} · {translateBusinessType(opp.businessType, t)}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge tone={RISK_TONE[opp.modeledRiskLevel]}>
                              {t('discover.riskBadge', {
                                level: translateRiskLevel(opp.modeledRiskLevel, t),
                              })}
                            </StatusBadge>
                            <StatusBadge tone={COMPLEXITY_TONE[opp.operationalComplexity]}>
                              {t('discover.complexityBadge', {
                                level: translateComplexityLevel(opp.operationalComplexity, t),
                              })}
                            </StatusBadge>
                          </div>
                        </div>
                        <h2 className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] leading-snug">
                          {opp.title}
                        </h2>
                        <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed line-clamp-2">
                          {opp.concept}
                        </p>
                      </div>
                    </div>

                    {/* Key Metrics Ledger Band (Distinct from Narrative) */}
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <p className="nexora-label">{t('discover.initialOutlay')}</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                          {formatEGP(opp.estimatedStartupCapital)}
                        </p>
                      </div>
                      <div>
                        <p className="nexora-label">{t('discover.opCostMo')}</p>
                        <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                          {formatEGP(opp.estimatedMonthlyOperatingCost)}
                        </p>
                      </div>
                      <div>
                        <p className="nexora-label">{t('discover.modeledProfit')}</p>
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
                        <p className="nexora-label">{t('discover.competition')}</p>
                        <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                          {translateCompetitionLevel(opp.competitionLevel, t)}
                        </p>
                      </div>
                    </div>

                    {/* Narrative Match Rationale */}
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-[var(--color-accent)]">
                        {t('discover.whyMatches')}
                      </p>
                      <p className="text-[var(--color-text-secondary)] leading-relaxed">
                        {opp.whyItMatches}
                      </p>
                    </div>

                    {/* Risks & Resources */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--color-border)] text-xs">
                      <div>
                        <p className="font-semibold text-[var(--color-warning)] mb-1">
                          {t('discover.mainRisks')}
                        </p>
                        <ul className="list-disc list-inside space-y-0.5 text-[var(--color-text-secondary)] leading-relaxed">
                          {opp.mainRisks.slice(0, 2).map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--color-text-primary)] mb-1">
                          {t('discover.requiredResources')}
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
                        onClick={() => setDetailModalOppId(pair.raw.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t('discover.viewFullAnalysis')}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onAddToProjects(buildActionOpp(pair), form.capitalEGP)}
                      >
                        <PlusCircle className="h-3.5 w-3.5 text-[var(--color-positive)]" />
                        <span>{t('discover.addToProjects')}</span>
                      </Button>
                      <Button
                        variant={isSelectedForCompare ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => toggleCompare(pair.raw.id)}
                        className={
                          isSelectedForCompare
                            ? 'border-[var(--color-analytical)] text-[var(--color-analytical)] bg-[var(--color-analytical-subtle)]'
                            : ''
                        }
                      >
                        <GitCompare className="h-3.5 w-3.5" />
                        <span>
                          {isSelectedForCompare ? t('discover.selected') : t('discover.compare')}
                        </span>
                      </Button>
                    </div>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onBuildBusiness(buildActionOpp(pair), form.capitalEGP)}
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>{t('discover.buildThisBusiness')}</span>
                    </Button>
                  </div>
                </LedgerCard>
              );
            })
          )}
        </div>
      )}

      {/* Full Analysis Modal */}
      {detailModalPair && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discover-detail-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setDetailModalOppId(null)}
        >
          <LedgerCard
            variant="elevated"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl p-6 space-y-5 max-h-[88vh] overflow-y-auto shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-start gap-3.5 min-w-0">
                <VentureImage
                  src={resolveVentureImage({
                    industry: detailModalPair.raw.sector,
                    sector: detailModalPair.display.sector,
                    title: detailModalPair.display.title,
                    businessType: detailModalPair.raw.businessType,
                  })}
                  alt={detailModalPair.display.title}
                  className="hidden sm:block w-20 h-16 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] shrink-0"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-analytical)]">
                    {detailModalPair.display.sector} ·{' '}
                    {translateBusinessType(detailModalPair.display.businessType, t)}
                  </p>
                  <h2
                    id="discover-detail-title"
                    className="text-lg font-bold text-[var(--color-text-primary)]"
                  >
                    {detailModalPair.display.title}
                  </h2>
                </div>
              </div>
              <IconButton
                onClick={() => setDetailModalOppId(null)}
                aria-label={t('discover.detailModal.closeAria')}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>

            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="nexora-label">{t('discover.initialOutlay')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGP(detailModalPair.display.estimatedStartupCapital)}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('discover.opCostMo')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGP(detailModalPair.display.estimatedMonthlyOperatingCost)}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('discover.modeledProfit')}</p>
                <p className="mt-0.5 font-mono-num font-semibold text-[var(--color-positive)]">
                  {formatEGP(detailModalPair.display.modeledMonthlyProfit)}
                </p>
              </div>
              <div>
                <p className="nexora-label">{t('discover.detailModal.riskComplexity')}</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {translateRiskLevel(detailModalPair.display.modeledRiskLevel, t)} /{' '}
                  {translateComplexityLevel(detailModalPair.display.operationalComplexity, t)}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              <p>{detailModalPair.display.concept}</p>
              <p>
                <strong className="text-[var(--color-text-primary)]">
                  {t('discover.detailModal.matchReason')}
                </strong>{' '}
                {detailModalPair.display.whyItMatches}
              </p>
              <p>
                <strong className="text-[var(--color-text-primary)]">
                  {t('discover.detailModal.profitRange')}
                </strong>{' '}
                {detailModalPair.display.potentialProfitRange}
              </p>
              <p>
                <strong className="text-[var(--color-text-primary)]">
                  {t('discover.detailModal.revRationale')}
                </strong>{' '}
                {detailModalPair.display.revenueAssumptions.rationale}
              </p>
              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="font-semibold text-[var(--color-text-primary)]">
                  {t('discover.detailModal.limitationsTitle')}
                </p>
                <p>{detailModalPair.display.assumptionsDisclaimer}</p>
                <p className="text-[var(--color-text-muted)]">
                  {detailModalPair.display.dataSourcesNote}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-border)]">
              <Button variant="secondary" size="sm" onClick={() => setDetailModalOppId(null)}>
                {t('discover.detailModal.close')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onBuildBusiness(buildActionOpp(detailModalPair), form.capitalEGP);
                  setDetailModalOppId(null);
                }}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{t('discover.buildThisBusiness')}</span>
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
                {t('discover.compareModal.title')}
              </h2>
              <IconButton
                onClick={() => setCompareModalOpen(false)}
                aria-label={t('discover.compareModal.closeAria')}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    <th className="py-2 pe-4 font-semibold">
                      {t('discover.compareModal.dimension')}
                    </th>
                    {comparedList.map((pair) => (
                      <th
                        key={pair.raw.id}
                        className="py-2 px-3 font-semibold text-[var(--color-text-primary)]"
                      >
                        {pair.display.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.type')}
                    </td>
                    {comparedList.map((pair) => (
                      <td key={pair.raw.id} className="py-2.5 px-3 text-[var(--color-text-primary)]">
                        {translateBusinessType(pair.display.businessType, t)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.initialInvestment')}
                    </td>
                    {comparedList.map((pair) => (
                      <td
                        key={pair.raw.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-text-primary)]"
                      >
                        {formatEGP(pair.display.estimatedStartupCapital)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.monthlyOpCost')}
                    </td>
                    {comparedList.map((pair) => (
                      <td
                        key={pair.raw.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-text-primary)]"
                      >
                        {formatEGP(pair.display.estimatedMonthlyOperatingCost)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.modeledMonthlyProfit')}
                    </td>
                    {comparedList.map((pair) => (
                      <td
                        key={pair.raw.id}
                        className="py-2.5 px-3 font-mono-num text-[var(--color-positive)] font-semibold"
                      >
                        {formatEGP(pair.display.modeledMonthlyProfit)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.complexityRisk')}
                    </td>
                    {comparedList.map((pair) => (
                      <td key={pair.raw.id} className="py-2.5 px-3 text-[var(--color-text-secondary)]">
                        {translateComplexityLevel(pair.display.operationalComplexity, t)} /{' '}
                        {translateRiskLevel(pair.display.modeledRiskLevel, t)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pe-4 text-[var(--color-text-muted)]">
                      {t('discover.compareModal.action')}
                    </td>
                    {comparedList.map((pair) => (
                      <td key={pair.raw.id} className="py-2.5 px-3">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            onBuildBusiness(buildActionOpp(pair), form.capitalEGP);
                            setCompareModalOpen(false);
                          }}
                        >
                          <span>{t('discover.buildThisBusiness')}</span>
                          <DirectionalArrow className="h-3.5 w-3.5" />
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
