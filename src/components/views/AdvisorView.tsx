import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bot, Send, Loader2, RotateCcw, ShieldCheck, ArrowUpRight } from 'lucide-react';
import type {
  AdvisorMessage,
  BusinessPlan,
  CalculatedFinancials,
  OperatingVariables,
  ScenarioMode,
} from '../../types/nexora';
import {
  formatEGP,
  formatEGPDecimal,
  formatPercent,
} from '../../engine/financialEngine';
import {
  AiOrbGraphic,
  Button,
  DataOriginBadge,
  ErrorBanner,
  IncompleteFinancialsCard,
  InputField,
  LedgerCard,
  StatusBadge,
  UnverifiedReviewBanner,
  type StatusTone,
} from '../common/UiPrimitives';
import {
  formatInteger,
  formatTimeValue,
  getLocalizedPlanMeta,
  translateScenarioMode,
} from '../../i18n';

interface AdvisorViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  scenarioMode: ScenarioMode;
  simulatedFinancials: CalculatedFinancials;
  baselineFinancials: CalculatedFinancials;
  messages: AdvisorMessage[];
  onSendMessage: (question: string) => Promise<void>;
  onClearChat: () => void;
  onCancelRequest?: () => void;
  isLoading: boolean;
  onOpenBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}

function renderFormattedInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-[var(--color-text-primary)]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function renderStructuredBrief(content: string): React.ReactNode {
  const lines = content.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1.5" aria-hidden="true" />;
        }

        const isNumberedSection = /^([1-5]\.\s+|\*\*?[1-5]\.\s+|#{1,3}\s+)/.test(line);
        if (isNumberedSection) {
          const cleaned = line.replace(/^#{1,3}\s+/, '');
          return (
            <p
              key={idx}
              className="pt-2 first:pt-0 text-[13px] font-semibold text-[var(--color-text-primary)] border-b border-[var(--color-border)] pb-1"
            >
              {renderFormattedInline(cleaned)}
            </p>
          );
        }

        const isBullet = /^[-*•]\s+/.test(line);
        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2 ps-1">
              <span
                className="mt-2 h-1 w-1 rounded-full bg-[var(--color-analytical)] shrink-0"
                aria-hidden="true"
              />
              <p className="flex-1">{renderFormattedInline(line.replace(/^[-*•]\s+/, ''))}</p>
            </div>
          );
        }

        return <p key={idx}>{renderFormattedInline(line)}</p>;
      })}
    </div>
  );
}

export const AdvisorView: React.FC<AdvisorViewProps> = ({
  plan,
  variables,
  scenarioMode,
  simulatedFinancials,
  baselineFinancials,
  messages,
  onSendMessage,
  onClearChat,
  onCancelRequest,
  isLoading,
  onOpenBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t, i18n } = useTranslation();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const planMeta = getLocalizedPlanMeta(plan, t);
  const modeLabel = translateScenarioMode(scenarioMode, t);
  const quickPrompts = t('advisor.quickPrompts', { returnObjects: true }) as unknown as string[];
  const protocolSteps = t('advisor.protocolSteps', {
    returnObjects: true,
  }) as unknown as string[];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isLoading) return;
    setInput('');
    await onSendMessage(q);
  };

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;

  const riskTone: StatusTone =
    simulatedFinancials.overallRiskScore >= 70
      ? 'danger'
      : simulatedFinancials.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('advisor.breadcrumb')}
            </span>
            <span>/</span>
            <span className="truncate">{planMeta.name}</span>
            <StatusBadge
              tone="accent"
              className={i18n.language === 'ar' ? '' : 'uppercase'}
            >
              {modeLabel}
            </StatusBadge>
            <DataOriginBadge
              origin={simulatedFinancials.completeness.dataOrigin}
              isDemo={plan.isHypotheticalDemo}
              isForecast={scenarioMode !== 'baseline'}
            />
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('advisor.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {t('advisor.subtitle')}
          </p>
        </div>

        {messages.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onClearChat}
            className="shrink-0 self-start lg:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('advisor.newConversation')}</span>
          </Button>
        )}
      </header>

      <UnverifiedReviewBanner
        completeness={simulatedFinancials.completeness}
        isDemo={plan.isHypotheticalDemo}
        onEditInBuilder={onOpenBuilder}
        onConfirmAllAssumptions={onConfirmAllAssumptions}
        onVerifyAllActual={onVerifyAllActual}
      />

      {!simulatedFinancials.completeness.canComputeFullProfitability && (
        <IncompleteFinancialsCard
          missingFields={simulatedFinancials.completeness.missingFields}
          providedCount={simulatedFinancials.completeness.providedRequiredCount}
          totalCount={simulatedFinancials.completeness.totalRequiredCount}
          onOpenBuilder={onOpenBuilder}
        />
      )}

      {/* 4 / 8 Institutional Decision Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Calculated Model Ledger */}
        <aside className="lg:col-span-4 space-y-4">
          <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
              <div className="min-w-0">
                <p className="nexora-label">{t('advisor.calculatedModelData')}</p>
                <h2 className="nexora-card-title text-[var(--color-text-primary)] truncate mt-0.5">
                  {planMeta.name}
                </h2>
              </div>
              {simulatedFinancials.completeness.canComputeFullProfitability ? (
                <StatusBadge tone={riskTone} className="font-mono-num shrink-0">
                  {t('advisor.riskBadge', { score: simulatedFinancials.overallRiskScore })}
                </StatusBadge>
              ) : (
                <DataOriginBadge
                  origin={simulatedFinancials.completeness.dataOrigin}
                  isDemo={plan.isHypotheticalDemo}
                />
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">{t('advisor.priceRawCost')}</span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {simulatedFinancials.completeness.canComputeUnitEconomics
                    ? `${formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)} / ${formatEGPDecimal(variables.unitRawMaterialCost)}`
                    : t('common.provenance.incompleteShort')}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">{t('advisor.monthlyRevenue')}</span>
                <span className="font-mono-num font-semibold text-[var(--color-analytical)]">
                  {simulatedFinancials.completeness.canComputeRevenue
                    ? formatEGP(simulatedFinancials.monthlyRevenue)
                    : t('common.provenance.incompleteShort')}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">
                  {t('advisor.simulatedNetProfit')}
                </span>
                <div className="sm:text-end">
                  {simulatedFinancials.completeness.canComputeFullProfitability ? (
                    <>
                      <span
                        className={`font-mono-num font-semibold ${
                          simulatedFinancials.netProfit >= 0
                            ? 'text-[var(--color-positive)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {formatEGP(simulatedFinancials.netProfit, true)} (
                        {formatPercent(simulatedFinancials.profitMarginPct)})
                      </span>
                      {profitDelta !== 0 && (
                        <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                          {t('advisor.vsBaseline', { delta: formatEGP(profitDelta, true) })}
                        </p>
                      )}
                    </>
                  ) : (
                    <span className="font-mono-num font-semibold text-[var(--color-text-muted)]">
                      {t('common.provenance.incompleteShort')}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1">
                <span className="text-[var(--color-text-muted)]">{t('advisor.breakEvenPoint')}</span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {!simulatedFinancials.completeness.canComputeFullProfitability
                    ? t('common.provenance.incompleteShort')
                    : simulatedFinancials.breakEvenUnits !== null
                      ? `${formatInteger(simulatedFinancials.breakEvenUnits)} ${planMeta.unitLabel}${t('common.units.perMonth')}`
                      : t('common.units.unviable')}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-analytical)] shrink-0" />
                <span>{t('advisor.protocolTitle')}</span>
              </div>
              <ol className="space-y-1 text-[11px] text-[var(--color-text-muted)]">
                {Array.isArray(protocolSteps) &&
                  protocolSteps.map((item) => <li key={item}>{item}</li>)}
              </ol>
            </div>
          </LedgerCard>
        </aside>

        {/* Right: Intelligence Brief Console */}
        <LedgerCard variant="elevated" className="lg:col-span-8 flex flex-col min-h-[450px] max-h-[74dvh] lg:h-[clamp(540px,68dvh,740px)] overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface-secondary)]/85 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bot className="h-4 w-4 text-[var(--color-accent-soft)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                {t('advisor.briefsTitle')}
              </span>
            </div>
            <StatusBadge tone="accent">
              {t('advisor.groundedBadge', { mode: modeLabel })}
            </StatusBadge>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-4 space-y-6">
                <AiOrbGraphic active={isLoading} size="lg" />
                <div className="space-y-2">
                  <h2 className="text-lg font-bold font-display text-[var(--color-text-primary)]">
                    {t('advisor.emptyTitle', { name: planMeta.name })}
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed max-w-lg mx-auto">
                    {t('advisor.emptyDesc')}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-start">
                  {Array.isArray(quickPrompts) &&
                    quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isLoading}
                        onClick={() => void onSendMessage(prompt)}
                        className="min-h-[46px] px-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-secondary)]/85 hover:border-[var(--color-accent-soft)] hover:bg-[var(--color-accent-subtle)] disabled:opacity-50 text-xs text-[var(--color-text-primary)] transition-all flex items-center justify-between gap-2.5 font-medium cursor-pointer text-start shadow-[var(--shadow-sm)]"
                      >
                        <span className="leading-snug">{prompt}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-accent-soft)] shrink-0 rtl-flip" />
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[90%] sm:max-w-[82%] rounded-[var(--radius-md)] px-4 py-3 bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                          {t('advisor.founderInquiry')}
                        </p>
                        <p className="text-sm leading-relaxed text-[var(--color-text-primary)] whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  );
                }

                if (msg.error) {
                  return (
                    <div key={msg.id}>
                      <ErrorBanner title={t('advisor.serviceErrorTitle')} message={msg.content} />
                    </div>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-s-2 border-s-[var(--color-accent)] bg-[var(--color-surface-secondary)] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-analytical)]">
                        {t('advisor.briefHeader', { mode: modeLabel })}
                      </span>
                      <span className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                        {formatTimeValue(msg.timestamp)}
                      </span>
                    </div>
                    {renderStructuredBrief(msg.content)}
                  </article>
                );
              })
            )}

            {isLoading && (
              <div
                aria-live="polite"
                className="rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-secondary)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-text-secondary)]"
              >
                <div className="inline-flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent)] shrink-0" />
                  <span>{t('advisor.loadingText')}</span>
                </div>
                {onCancelRequest && (
                  <Button variant="danger" size="sm" onClick={onCancelRequest}>
                    {t('advisor.cancel')}
                  </Button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3.5 sm:p-4 border-t border-[var(--color-border)] bg-[var(--color-surface-primary)] flex items-center gap-2.5"
          >
            <label htmlFor="advisor-question-input" className="sr-only">
              {t('advisor.formInputAria')}
            </label>
            <InputField
              id="advisor-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('advisor.formPlaceholder')}
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={isLoading || !input.trim()}
              aria-label={t('advisor.sendAria')}
              className="shrink-0"
            >
              <Send className="h-3.5 w-3.5 rtl-flip" />
              <span>{t('advisor.askAdvisorBtn')}</span>
            </Button>
          </form>
        </LedgerCard>
      </div>
    </div>
  );
};
