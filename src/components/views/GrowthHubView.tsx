import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Calendar,
  Building2,
  Briefcase,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  BusinessPlan,
  CalculatedFinancials,
  NavSection,
} from '../../types/nexora';
import {
  SAMPLE_EDUCATIONAL_RESOURCES,
  SAMPLE_INCUBATORS,
  SAMPLE_MENTORS,
  type SampleEducationalResource,
} from '../../data/demoData';
import { formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  Button,
  DataOriginBadge,
  DirectionalArrow,
  IncompleteFinancialsCard,
  LedgerCard,
  SegmentedControl,
  StatusBadge,
  UnverifiedReviewBanner,
  VentureImage,
  type StatusTone,
} from '../common/UiPrimitives';
import { VENTURE_IMAGES } from '../../lib/ventureAssets';
import {
  formatInteger,
  formatPercentValue,
  getLocalizedPlanMeta,
} from '../../i18n';

interface GrowthHubViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  onNavigate: (section: NavSection) => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

type EduCategory = 'All' | SampleEducationalResource['category'];
type EduId = 'edu-1' | 'edu-2' | 'edu-3' | 'edu-4';
type MentorId = 'mentor-1' | 'mentor-2';
type IncubatorId = 'inc-1' | 'inc-2' | 'inc-3';

function getInitials(name: string): string {
  const cleanName = name.replace(/\([^)]*\)/g, '').trim();
  const words = cleanName
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(dr|mr|ms|mrs)\.?$/i.test(w));
  if (words.length === 0) return 'NX';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export const GrowthHubView: React.FC<GrowthHubViewProps> = ({
  plan,
  financials,
  onNavigate,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  const [eduCategory, setEduCategory] = useState<EduCategory>('All');
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    SAMPLE_EDUCATIONAL_RESOURCES[0].id
  );
  const [requestedMentorId, setRequestedMentorId] = useState<string | null>(null);
  const [joinedPrograms, setJoinedPrograms] = useState<string[]>([]);

  const planMeta = getLocalizedPlanMeta(plan, t);

  const eduCategoryOptions = useMemo<ReadonlyArray<{ id: EduCategory; label: string }>>(
    () => [
      { id: 'All', label: t('growth.eduAll') },
      { id: 'Unit Economics', label: t('growth.eduCatUnitEcon') },
      { id: 'Pricing', label: t('growth.eduCatPricing') },
      { id: 'Operations', label: t('growth.eduCatOps') },
      { id: 'Risk Control', label: t('growth.eduCatRisk') },
    ],
    [t]
  );

  const filteredResources =
    eduCategory === 'All'
      ? SAMPLE_EDUCATIONAL_RESOURCES
      : SAMPLE_EDUCATIONAL_RESOURCES.filter((r) => r.category === eduCategory);

  const canEvaluateGrowth = financials.completeness.canComputeFullProfitability;
  const marginTight = canEvaluateGrowth && financials.profitMarginPct < 15;
  const capacityHigh = canEvaluateGrowth && financials.capacityUtilizationPct >= 85;

  const growthRecommendations: Array<{
    rank: string;
    status: string;
    tone: StatusTone;
    title: string;
    detail: string;
    actionLabel: string;
    target: NavSection;
  }> = [
    {
      rank: t('growth.priority1'),
      status: marginTight ? t('growth.statusActionNeeded') : t('growth.statusReadyScale'),
      tone: marginTight ? 'warning' : 'positive',
      title: marginTight ? t('growth.move1TitleTight') : t('growth.move1TitleHealthy'),
      detail: marginTight
        ? t('growth.move1DetailTight', { margin: formatPercent(financials.profitMarginPct) })
        : t('growth.move1DetailHealthy', {
            margin: formatPercent(financials.profitMarginPct),
            units: formatInteger(financials.breakEvenUnits ?? 0),
            unit: planMeta.unitLabel,
          }),
      actionLabel: t('growth.move1Action'),
      target: 'simulator',
    },
    {
      rank: t('growth.priority2'),
      status: capacityHigh ? t('growth.statusNearCeiling') : t('growth.statusHeadroom'),
      tone: capacityHigh ? 'warning' : 'analytical',
      title: capacityHigh ? t('growth.move2TitleHigh') : t('growth.move2TitleLow'),
      detail: capacityHigh
        ? t('growth.move2DetailHigh', { util: financials.capacityUtilizationPct.toFixed(0) })
        : t('growth.move2DetailLow', { util: financials.capacityUtilizationPct.toFixed(0) }),
      actionLabel: t('growth.move2Action'),
      target: 'financials',
    },
    {
      rank: t('growth.priority3'),
      status: t('growth.statusPlannedTrack'),
      tone: 'accent',
      title: t('growth.move3Title'),
      detail: t('growth.move3Detail', {
        name: planMeta.name,
        rev: formatEGP(financials.breakEvenRevenue ?? 0),
      }),
      actionLabel: t('growth.move3Action'),
      target: 'advisor',
    },
  ];

  const bizDevOpportunities = [
    {
      title: t('growth.bizDev1Title'),
      channel: t('growth.bizDev1Channel'),
      description: t('growth.bizDev1Desc'),
    },
    {
      title: t('growth.bizDev2Title'),
      channel: t('growth.bizDev2Channel'),
      description: t('growth.bizDev2Desc'),
    },
    {
      title: t('growth.bizDev3Title'),
      channel: t('growth.bizDev3Channel'),
      description: t('growth.bizDev3Desc'),
    },
  ];

  const engagedCount =
    (requestedMentorId ? 1 : 0) + joinedPrograms.length + (expandedGuideId ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <span className="font-semibold text-[var(--color-analytical)]">
                {t('growth.breadcrumb')}
              </span>
              <span>/</span>
              <span className="truncate">{planMeta.name}</span>
              <DataOriginBadge
                origin={financials.completeness.dataOrigin}
                isDemo={plan.isHypotheticalDemo}
              />
            </div>
            <h1 className="nexora-page-title text-[var(--color-text-primary)]">
              {t('growth.title')}
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {t('growth.subtitle', { name: planMeta.name })}
            </p>
          </div>
          <StatusBadge tone="neutral" className="self-start lg:self-auto font-mono-num">
            {t('common.units.touchpoints', { count: engagedCount })}
          </StatusBadge>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-s-2 border-s-[var(--color-analytical)] bg-[var(--color-surface-secondary)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
          <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          <span>{t('growth.sampleDisclaimer')}</span>
        </div>
      </header>

      <UnverifiedReviewBanner
        completeness={financials.completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={() => onNavigate('builder')}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {/* Scale Your Business Summit Hero Banner */}
      <LedgerCard variant="elevated" className="overflow-hidden group relative">
        <div className="relative min-h-[148px] sm:min-h-[172px] flex flex-col justify-end">
          <VentureImage
            src={VENTURE_IMAGES.growthSummit}
            alt={t('growth.scaleBannerBadge')}
            className="absolute inset-0 h-full w-full"
            overlayClassName="ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-[#14050B]/95 via-[#1C0710]/70 to-transparent"
          />
          <div className="relative z-10 p-5 sm:p-6 max-w-xl space-y-2">
            <StatusBadge tone="accent">{t('growth.scaleBannerBadge')}</StatusBadge>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-white">
              {t('growth.nextMovesTitle', { name: planMeta.name })}
            </h2>
            <p className="text-xs sm:text-sm text-[#EAD3DC] leading-relaxed">
              {t('growth.scaleBannerSub')}
            </p>
          </div>
        </div>
      </LedgerCard>

      {/* Live Growth Readiness Indicators */}
      {!canEvaluateGrowth ? (
        <IncompleteFinancialsCard
          missingFields={financials.completeness.missingFields}
          providedCount={financials.completeness.providedRequiredCount}
          totalCount={financials.completeness.totalRequiredCount}
          onOpenBuilder={() => onNavigate('builder')}
        />
      ) : (
        <>
      <LedgerCard variant="inset" className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <p className="nexora-label">{t('growth.marginCushion')}</p>
          <p
            className={`mt-1 text-base font-bold font-mono-num ${
              marginTight ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
            }`}
          >
            {formatPercent(financials.profitMarginPct)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {marginTight ? t('growth.marginTightDesc') : t('growth.marginHealthyDesc')}
          </p>
        </div>
        <div>
          <p className="nexora-label">{t('growth.capacityUtil')}</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
            {formatPercentValue(financials.capacityUtilizationPct, false, 0)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {capacityHigh ? t('growth.capHighDesc') : t('growth.capSpareDesc')}
          </p>
        </div>
        <div>
          <p className="nexora-label">{t('growth.beTarget')}</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-analytical)]">
            {formatEGP(financials.breakEvenRevenue ?? 0)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {t('growth.baselineFloor')}
          </p>
        </div>
        <div>
          <p className="nexora-label">{t('growth.bookmarkedTracks')}</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
            {joinedPrograms.length} / {SAMPLE_INCUBATORS.length}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {requestedMentorId ? t('growth.sessionRequested') : t('growth.sessionNone')}
          </p>
        </div>
      </LedgerCard>

      {/* Recommended Priority Moves */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="nexora-section-title text-[var(--color-text-primary)]">
            {t('growth.nextMovesTitle', { name: planMeta.name })}
          </h2>
          <span className="text-xs text-[var(--color-text-muted)]">
            {t('growth.orderedByImpact')}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {growthRecommendations.map((rec) => (
            <LedgerCard
              key={rec.rank}
              className="p-5 flex flex-col justify-between gap-4 border-t-2 border-t-[var(--color-accent)]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-num font-semibold text-[var(--color-text-muted)]">
                    {rec.rank}
                  </span>
                  <StatusBadge tone={rec.tone}>{rec.status}</StatusBadge>
                </div>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)] leading-snug">
                  {rec.title}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {rec.detail}
                </p>
              </div>
              <div className="pt-2 border-t border-[var(--color-border)]">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate(rec.target)}
                  className="w-full justify-between"
                >
                  <span>{rec.actionLabel}</span>
                  <DirectionalArrow className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                </Button>
              </div>
            </LedgerCard>
          ))}
        </div>
      </section>
        </>
      )}

      {/* Educational Resources */}
      <LedgerCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--color-accent)] shrink-0" />
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('growth.eduTitle')}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {t('growth.eduSub')}
              </p>
            </div>
          </div>

          <SegmentedControl
            options={eduCategoryOptions}
            value={eduCategory}
            onChange={setEduCategory}
            ariaLabel={t('growth.eduFilterAria')}
            size="xs"
            variant="accent"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((res) => {
            const isOpen = expandedGuideId === res.id;
            const id = res.id as EduId;
            const title = t(`common.demo.eduResources.${id}.title`);
            const category = t(`common.demo.eduResources.${id}.category`);
            const duration = t(`common.demo.eduResources.${id}.duration`);
            const summary = t(`common.demo.eduResources.${id}.summary`);
            const keyTakeaway = t(`common.demo.eduResources.${id}.keyTakeaway`);

            return (
              <div
                key={res.id}
                className={`rounded-[var(--radius-md)] border p-4 space-y-2.5 transition-colors ${
                  isOpen
                    ? 'border-[var(--color-accent-border)] bg-[var(--color-surface-secondary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <StatusBadge tone="neutral">{category}</StatusBadge>
                    <span className="font-mono-num text-[var(--color-text-muted)]">
                      {duration}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedGuideId(isOpen ? null : res.id)}
                    aria-expanded={isOpen}
                    className="min-h-[32px] px-2 text-[var(--color-accent)]"
                  >
                    <span>{isOpen ? t('growth.hideTakeaway') : t('growth.readTakeaway')}</span>
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {title}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {summary}
                </p>
                {isOpen && (
                  <div className="pt-2.5 mt-2 border-t border-[var(--color-border)] rounded-[var(--radius-sm)] bg-[var(--color-positive-subtle)] px-3 py-2 text-xs text-[var(--color-positive)] font-medium">
                    {t('growth.keyActionPrefix')} {keyTakeaway}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </LedgerCard>

      {/* Expert Consultation + Incubators (6 / 6 Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <LedgerCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[var(--color-analytical)] shrink-0" />
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('growth.consultTitle')}
              </h2>
            </div>
            <StatusBadge tone={requestedMentorId ? 'positive' : 'neutral'}>
              {requestedMentorId ? t('growth.requestedCount') : t('growth.available')}
            </StatusBadge>
          </div>

          <div className="space-y-3.5">
            {SAMPLE_MENTORS.map((mentor) => {
              const requested = requestedMentorId === mentor.id;
              const mid = mentor.id as MentorId;
              const mName = t(`common.demo.mentors.${mid}.name`);
              const mSpecialty = t(`common.demo.mentors.${mid}.specialty`);
              const mAvail = t(`common.demo.mentors.${mid}.sampleAvailability`);
              const mBio = t(`common.demo.mentors.${mid}.bio`);
              return (
                <div
                  key={mentor.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-4 flex flex-col sm:flex-row gap-3.5 items-start"
                >
                  <div
                    aria-hidden="true"
                    className="h-12 w-12 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center text-sm font-bold font-mono-num text-[var(--color-accent)] shrink-0"
                  >
                    {getInitials(mentor.name)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {mName}
                      </h3>
                      {requested && (
                        <StatusBadge tone="positive">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t('growth.requested')}</span>
                        </StatusBadge>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[var(--color-analytical)]">
                      {mSpecialty} · {mAvail}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      {mBio}
                    </p>
                    <div className="pt-1.5">
                      {requested ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-positive)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t('growth.requestLogged')}</span>
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setRequestedMentorId(mentor.id)}
                        >
                          {t('growth.requestSession')}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </LedgerCard>

        <LedgerCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[var(--color-accent)] shrink-0" />
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                {t('growth.incubatorsTitle')}
              </h2>
            </div>
            <StatusBadge tone={joinedPrograms.length > 0 ? 'positive' : 'neutral'}>
              {t('growth.bookmarkedCount', { count: joinedPrograms.length })}
            </StatusBadge>
          </div>

          <div className="space-y-3.5">
            {SAMPLE_INCUBATORS.map((prog) => {
              const saved = joinedPrograms.includes(prog.id);
              const iid = prog.id as IncubatorId;
              const iName = t(`common.demo.incubators.${iid}.name`);
              const iFocus = t(`common.demo.incubators.${iid}.focus`);
              const iStage = t(`common.demo.incubators.${iid}.stage`);
              const iFormat = t(`common.demo.incubators.${iid}.format`);
              const iSupport = t(`common.demo.incubators.${iid}.sampleSupport`);
              return (
                <div
                  key={prog.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-4 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {iName}
                      </h3>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {iFocus} · {iStage} · {iFormat}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setJoinedPrograms((prev) =>
                          prev.includes(prog.id)
                            ? prev.filter((id) => id !== prog.id)
                            : [...prev, prog.id]
                        )
                      }
                      className={`shrink-0 self-start ${
                        saved
                          ? 'bg-[var(--color-positive-subtle)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                          : ''
                      }`}
                    >
                      {saved ? t('growth.bookmarked') : t('growth.bookmarkSample')}
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {iSupport}
                  </p>
                </div>
              );
            })}
          </div>
        </LedgerCard>
      </div>

      {/* Business Development Playbooks */}
      <LedgerCard className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
          <Briefcase className="h-4 w-4 text-[var(--color-positive)] shrink-0" />
          <h2 className="nexora-section-title text-[var(--color-text-primary)]">
            {t('growth.bizDevTitle')}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-[var(--color-border)]">
          {bizDevOpportunities.map((opp, idx) => (
            <div
              key={opp.title}
              className={`space-y-1.5 ${
                idx === 0
                  ? 'pb-4 md:pb-0 md:pe-5'
                  : idx === 1
                    ? 'py-4 md:py-0 md:px-5'
                    : 'pt-4 md:pt-0 md:ps-5'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-analytical)]">
                {opp.channel}
              </p>
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                {opp.title}
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {opp.description}
              </p>
            </div>
          ))}
        </div>
      </LedgerCard>
    </div>
  );
};
