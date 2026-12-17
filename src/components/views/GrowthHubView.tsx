import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Building2,
  Briefcase,
  CheckCircle2,
  Info,
  ArrowRight,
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
  LedgerCard,
  SegmentedControl,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

interface GrowthHubViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  onNavigate: (section: NavSection) => void;
}

type EduCategory = 'All' | SampleEducationalResource['category'];

const EDU_CATEGORY_OPTIONS: ReadonlyArray<{ id: EduCategory; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Unit Economics', label: 'Unit Economics' },
  { id: 'Pricing', label: 'Pricing' },
  { id: 'Operations', label: 'Operations' },
  { id: 'Risk Control', label: 'Risk Control' },
];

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
}) => {
  const [eduCategory, setEduCategory] = useState<EduCategory>('All');
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    SAMPLE_EDUCATIONAL_RESOURCES[0].id
  );
  const [requestedMentorId, setRequestedMentorId] = useState<string | null>(null);
  const [joinedPrograms, setJoinedPrograms] = useState<string[]>([]);

  const filteredResources =
    eduCategory === 'All'
      ? SAMPLE_EDUCATIONAL_RESOURCES
      : SAMPLE_EDUCATIONAL_RESOURCES.filter((r) => r.category === eduCategory);

  const marginTight = financials.profitMarginPct < 15;
  const capacityHigh = financials.capacityUtilizationPct >= 85;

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
      rank: 'Priority 01',
      status: marginTight ? 'Action Needed' : 'Ready to Scale',
      tone: marginTight ? 'warning' : 'positive',
      title: marginTight
        ? 'Strengthen Unit Contribution Margin Before Scaling Marketing'
        : 'Reinvest Margin Cushion Into Repeat-Customer Retention',
      detail: marginTight
        ? `Your simulated net margin is ${formatPercent(
            financials.profitMarginPct
          )}. Test a small bundle pricing increase or supplier bulk discount in the Digital Twin before expanding ad spend.`
        : `At ${formatPercent(
            financials.profitMarginPct
          )} net margin, consider testing loyalty bundles or subscription retainers to stabilize monthly volume above ${
            financials.breakEvenUnits ?? 0
          } ${plan.unitLabel}s.`,
      actionLabel: 'Test in Simulator',
      target: 'simulator',
    },
    {
      rank: 'Priority 02',
      status: capacityHigh ? 'Near Ceiling' : 'Headroom Available',
      tone: capacityHigh ? 'warning' : 'analytical',
      title: capacityHigh
        ? 'Plan Phase-2 Capacity Expansion'
        : 'Increase Utilization Without Raising Fixed Rent',
      detail: capacityHigh
        ? `Utilization is at ${financials.capacityUtilizationPct.toFixed(
            0
          )}%. Evaluate equipment upgrades or off-peak pre-orders before capacity caps your revenue.`
        : `Current volume uses ${financials.capacityUtilizationPct.toFixed(
            0
          )}% of capacity. Focus on local B2B partnerships or off-peak bundles to utilize idle capacity at near-zero extra fixed cost.`,
      actionLabel: 'Review Financial Statements',
      target: 'financials',
    },
    {
      rank: 'Priority 03',
      status: 'Planned Track',
      tone: 'accent',
      title: 'Explore B2B & Corporate Micro-Contracts',
      detail: `For ${plan.name}, securing 2–3 recurring weekly neighborhood office orders can lock in baseline break-even revenue (${formatEGP(
        financials.breakEvenRevenue ?? 0
      )}/mo) earlier each month.`,
      actionLabel: 'Ask AI Advisor',
      target: 'advisor',
    },
  ];

  const bizDevOpportunities = [
    {
      title: 'Recurring Office & Co-Working Bundles (Sample Opportunity)',
      channel: 'B2B Local Contracts',
      description:
        'Offer discounted weekly batch deliveries to nearby offices or studios to smooth weekday demand.',
    },
    {
      title: 'Loyalty Pass & Pre-Paid Credit Packs (Sample Opportunity)',
      channel: 'Cashflow Acceleration',
      description:
        'Sell 10-unit pre-paid packs at a 7% discount to bring working capital forward without taking debt.',
    },
    {
      title: 'Co-Branded Neighborhood Pop-Ups (Sample Opportunity)',
      channel: 'Low-Cost Acquisition',
      description:
        'Partner with complementary local shops (bookstores, bakeries, gyms) for weekend cross-promotions.',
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
                Strategic Execution
              </span>
              <span>/</span>
              <span className="truncate">{plan.name}</span>
            </div>
            <h1 className="nexora-page-title text-[var(--color-text-primary)]">
              Growth & Business Development Hub
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Model-driven priority moves alongside curated unit-economics playbooks, sample
              advisory sessions, and incubator tracks for {plan.name}.
            </p>
          </div>
          <StatusBadge tone="neutral" className="self-start lg:self-auto font-mono-num">
            {engagedCount} active touchpoints
          </StatusBadge>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-l-2 border-l-[var(--color-analytical)] bg-[var(--color-surface-secondary)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
          <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          <span>
            Illustrative Sample Content: Mentors, incubators, and partnership tracks below are
            prototype curriculum examples—not third-party endorsements.
          </span>
        </div>
      </header>

      {/* Live Growth Readiness Indicators */}
      <LedgerCard variant="inset" className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <p className="nexora-label">Net Margin Cushion</p>
          <p
            className={`mt-1 text-base font-bold font-mono-num ${
              marginTight ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
            }`}
          >
            {formatPercent(financials.profitMarginPct)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {marginTight ? 'Tight (<15% threshold)' : 'Healthy expansion buffer'}
          </p>
        </div>
        <div>
          <p className="nexora-label">Capacity Utilization</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
            {financials.capacityUtilizationPct.toFixed(0)}%
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {capacityHigh ? 'Approaching throughput cap' : 'Spare volume available'}
          </p>
        </div>
        <div>
          <p className="nexora-label">Monthly Break-Even Target</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-analytical)]">
            {formatEGP(financials.breakEvenRevenue ?? 0)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Baseline monthly floor
          </p>
        </div>
        <div>
          <p className="nexora-label">Bookmarked Tracks</p>
          <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
            {joinedPrograms.length} / {SAMPLE_INCUBATORS.length}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {requestedMentorId ? '1 sample session requested' : 'No sample session pending'}
          </p>
        </div>
      </LedgerCard>

      {/* Recommended Priority Moves */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="nexora-section-title text-[var(--color-text-primary)]">
            Recommended Next Moves for {plan.name}
          </h2>
          <span className="text-xs text-[var(--color-text-muted)]">Ordered by model impact</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {growthRecommendations.map((rec) => (
            <LedgerCard
              key={rec.title}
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
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                </Button>
              </div>
            </LedgerCard>
          ))}
        </div>
      </section>

      {/* Educational Resources */}
      <LedgerCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--color-accent)] shrink-0" />
            <div>
              <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                Educational Resources (Sample Curriculum)
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Expand any module to review actionable operating takeaways.
              </p>
            </div>
          </div>

          <SegmentedControl
            options={EDU_CATEGORY_OPTIONS}
            value={eduCategory}
            onChange={setEduCategory}
            ariaLabel="Filter educational modules by category"
            size="xs"
            variant="accent"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((res) => {
            const isOpen = expandedGuideId === res.id;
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
                    <StatusBadge tone="neutral">{res.category}</StatusBadge>
                    <span className="font-mono-num text-[var(--color-text-muted)]">
                      {res.duration}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedGuideId(isOpen ? null : res.id)}
                    aria-expanded={isOpen}
                    className="min-h-[32px] px-2 text-[var(--color-accent)]"
                  >
                    <span>{isOpen ? 'Hide Takeaway' : 'Read Takeaway'}</span>
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {res.title}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {res.summary}
                </p>
                {isOpen && (
                  <div className="pt-2.5 mt-2 border-t border-[var(--color-border)] rounded-[var(--radius-sm)] bg-[var(--color-positive-subtle)] px-3 py-2 text-xs text-[var(--color-positive)] font-medium">
                    Key Action: {res.keyTakeaway}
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
                Expert Consultation Opportunities (Sample)
              </h2>
            </div>
            <StatusBadge tone={requestedMentorId ? 'positive' : 'neutral'}>
              {requestedMentorId ? '1 Requested' : 'Available'}
            </StatusBadge>
          </div>

          <div className="space-y-3.5">
            {SAMPLE_MENTORS.map((mentor) => {
              const requested = requestedMentorId === mentor.id;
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
                        {mentor.name}
                      </h3>
                      {requested && (
                        <StatusBadge tone="positive">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Requested</span>
                        </StatusBadge>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[var(--color-analytical)]">
                      {mentor.specialty} · {mentor.sampleAvailability}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      {mentor.bio}
                    </p>
                    <div className="pt-1.5">
                      {requested ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-positive)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Sample consultation request logged for demo</span>
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setRequestedMentorId(mentor.id)}
                        >
                          Request Sample Session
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
                Incubators & Programs (Illustrative Samples)
              </h2>
            </div>
            <StatusBadge tone={joinedPrograms.length > 0 ? 'positive' : 'neutral'}>
              {joinedPrograms.length} Bookmarked
            </StatusBadge>
          </div>

          <div className="space-y-3.5">
            {SAMPLE_INCUBATORS.map((prog) => {
              const saved = joinedPrograms.includes(prog.id);
              return (
                <div
                  key={prog.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-4 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {prog.name}
                      </h3>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {prog.focus} · {prog.stage} · {prog.format}
                      </p>
                    </div>
                    <Button
                      variant={saved ? 'secondary' : 'secondary'}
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
                      {saved ? 'Bookmarked' : 'Bookmark Sample'}
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {prog.sampleSupport}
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
            Business Development Opportunities (Sample Playbooks)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--color-border)]">
          {bizDevOpportunities.map((opp, idx) => (
            <div
              key={opp.title}
              className={`space-y-1.5 ${
                idx === 0
                  ? 'pb-4 md:pb-0 md:pr-5'
                  : idx === 1
                    ? 'py-4 md:py-0 md:px-5'
                    : 'pt-4 md:pt-0 md:pl-5'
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
