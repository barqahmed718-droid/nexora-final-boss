import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Building2,
  Briefcase,
  CheckCircle2,
  Info,
  ArrowRight,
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

interface GrowthHubViewProps {
  plan: BusinessPlan;
  financials: CalculatedFinancials;
  onNavigate: (section: NavSection) => void;
}

export const GrowthHubView: React.FC<GrowthHubViewProps> = ({
  plan,
  financials,
  onNavigate,
}) => {
  const [eduCategory, setEduCategory] = useState<
    'All' | SampleEducationalResource['category']
  >('All');
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    SAMPLE_EDUCATIONAL_RESOURCES[0].id
  );
  const [requestedMentorId, setRequestedMentorId] = useState<string | null>(null);
  const [joinedPrograms, setJoinedPrograms] = useState<string[]>([]);

  const filteredResources =
    eduCategory === 'All'
      ? SAMPLE_EDUCATIONAL_RESOURCES
      : SAMPLE_EDUCATIONAL_RESOURCES.filter((r) => r.category === eduCategory);

  const growthRecommendations = [
    {
      title:
        financials.profitMarginPct < 15
          ? 'Strengthen Unit Contribution Margin Before Scaling Marketing'
          : 'Reinvest Margin Cushion Into Repeat-Customer Retention',
      detail:
        financials.profitMarginPct < 15
          ? `Your simulated net margin is ${formatPercent(
              financials.profitMarginPct
            )}. Test a small bundle pricing increase or supplier bulk discount in the Digital Twin before expanding ad spend.`
          : `At ${formatPercent(
              financials.profitMarginPct
            )} net margin, consider testing loyalty bundles or subscription retainers to stabilize monthly volume above ${
              financials.breakEvenUnits ?? 0
            } ${plan.unitLabel}s.`,
      actionLabel: 'Test in Simulator',
      target: 'simulator' as NavSection,
    },
    {
      title:
        financials.capacityUtilizationPct >= 85
          ? 'Plan Phase-2 Capacity Expansion'
          : 'Increase Utilization Without Raising Fixed Rent',
      detail:
        financials.capacityUtilizationPct >= 85
          ? `Utilization is at ${financials.capacityUtilizationPct.toFixed(
              0
            )}%. Evaluate equipment upgrades or off-peak pre-orders before capacity caps your revenue.`
          : `Current volume uses ${financials.capacityUtilizationPct.toFixed(
              0
            )}% of capacity. Focus on local B2B partnerships or off-peak bundles to utilize idle capacity at near-zero extra fixed cost.`,
      actionLabel: 'Review Financial Statements',
      target: 'financials' as NavSection,
    },
    {
      title: 'Explore B2B & Corporate Micro-Contracts',
      detail: `For ${plan.name}, securing 2–3 recurring weekly neighborhood office orders can lock in baseline break-even revenue (${formatEGP(
        financials.breakEvenRevenue ?? 0
      )}/mo) earlier each month.`,
      actionLabel: 'Ask AI Advisor',
      target: 'advisor' as NavSection,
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

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Growth & Business Development Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1 max-w-3xl">
            Tailored next-step recommendations alongside curated educational playbooks, sample
            advisory sessions, and entrepreneurship programs for {plan.name}.
          </p>
        </div>
        <div className="rounded-lg border border-[#35D8F2]/35 bg-[#35D8F2]/8 px-4 py-2.5 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <Info className="h-4 w-4 text-[#0284C7] dark:text-[#35D8F2] shrink-0" />
          <span>
            Illustrative Sample Content: Mentors, incubators, and partnership tracks below are
            prototype curriculum examples—not third-party endorsements.
          </span>
        </div>
      </header>

      {/* Dynamic Growth Recommendations */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Recommended Next Moves for {plan.name}
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {growthRecommendations.map((rec) => (
            <article
              key={rec.title}
              className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rec.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(rec.target)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7957FF] dark:text-[#35D8F2] hover:underline whitespace-nowrap"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Educational Resources */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#7957FF]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Educational Resources (Sample Curriculum)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
            {(['All', 'Unit Economics', 'Pricing', 'Operations', 'Risk Control'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEduCategory(cat)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    eduCategory === cat
                      ? 'bg-[#7957FF] text-white'
                      : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((res) => {
            const isOpen = expandedGuideId === res.id;
            return (
              <div
                key={res.id}
                className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#8992AA]">
                  <span>
                    {res.category} · {res.duration}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedGuideId(isOpen ? null : res.id)}
                    className="text-[#7957FF] dark:text-[#35D8F2] font-semibold hover:underline whitespace-nowrap"
                  >
                    {isOpen ? 'Hide Takeaway' : 'Read Takeaway'}
                  </button>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {res.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {res.summary}
                </p>
                {isOpen && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#242B4D] text-xs text-emerald-700 dark:text-[#31C48D]">
                    Key Action: {res.keyTakeaway}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Expert Consultation + Incubators */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#35D8F2]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Expert Consultation Opportunities (Sample)
            </h2>
          </div>

          <div className="space-y-4">
            {SAMPLE_MENTORS.map((mentor, idx) => {
              const requested = requestedMentorId === mentor.id;
              return (
                <div
                  key={mentor.id}
                  className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 flex flex-col sm:flex-row gap-4 items-start"
                >
                  <div className="h-14 w-14 rounded-xl overflow-hidden bg-slate-200 dark:bg-[#1B1D45] border border-slate-300 dark:border-[#242B4D] shrink-0">
                    {idx === 0 ? (
                      <img
                        src="/src/assets/images/avatar_advisor_mentor_1795815800509.jpg"
                        alt={mentor.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#7957FF]/30 to-[#35D8F2]/30 text-sm font-bold text-slate-800 dark:text-white">
                        NA
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {mentor.name}
                    </h3>
                    <p className="text-xs text-[#7957FF] dark:text-[#35D8F2] font-medium">
                      {mentor.specialty} · {mentor.sampleAvailability}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {mentor.bio}
                    </p>
                    <div className="pt-2">
                      {requested ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#31C48D]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Sample consultation request logged for demo</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRequestedMentorId(mentor.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#7957FF]/12 hover:bg-[#7957FF]/20 border border-[#7957FF]/35 text-[#7957FF] dark:text-[#B6A6FF] text-xs font-semibold transition-colors"
                        >
                          Request Sample Session
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#7957FF]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Incubators & Programs (Illustrative Samples)
            </h2>
          </div>

          <div className="space-y-3.5">
            {SAMPLE_INCUBATORS.map((prog) => {
              const saved = joinedPrograms.includes(prog.id);
              return (
                <div
                  key={prog.id}
                  className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {prog.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                        {prog.focus} · {prog.stage} · {prog.format}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setJoinedPrograms((prev) =>
                          prev.includes(prog.id)
                            ? prev.filter((id) => id !== prog.id)
                            : [...prev, prog.id]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        saved
                          ? 'bg-[#31C48D]/15 border border-[#31C48D]/35 text-[#31C48D]'
                          : 'bg-white dark:bg-[#10152B] border border-slate-200 dark:border-[#242B4D] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {saved ? 'Bookmarked' : 'Bookmark Sample'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {prog.sampleSupport}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Business Development Playbooks */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#31C48D]" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Business Development Opportunities (Sample Playbooks)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {bizDevOpportunities.map((opp) => (
            <div
              key={opp.title}
              className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] p-4 space-y-1.5"
            >
              <p className="text-[11px] text-[#7957FF] dark:text-[#35D8F2] font-semibold">
                {opp.channel}
              </p>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{opp.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {opp.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

