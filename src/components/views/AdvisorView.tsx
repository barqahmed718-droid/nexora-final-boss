import React, { useEffect, useRef, useState } from 'react';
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
  Button,
  ErrorBanner,
  InputField,
  LedgerCard,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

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
}

const QUICK_PROMPTS = [
  'Why did my profit decrease?',
  'What is my break-even point?',
  'Which cost is affecting profitability the most?',
  'What happens if demand drops by 15%?',
  'Is my current capital allocation balanced?',
  'Compare my current scenario with the optimistic scenario.',
  'What should I investigate before expanding?',
];

const PROTOCOL_STEPS = [
  '1. What happened',
  '2. Numerical evidence',
  '3. Possible explanations',
  '4. Potential alternatives',
  '5. Assumptions & limitations',
];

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
            <div key={idx} className="flex items-start gap-2 pl-1">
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
}) => {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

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
              AI Decision Intelligence
            </span>
            <span>/</span>
            <span className="truncate">{plan.name}</span>
            <StatusBadge tone="accent" className="uppercase">
              {scenarioMode}
            </StatusBadge>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            AI Business Advisor
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Grounded strictly in live NEXORA calculations, baseline vs. scenario deltas, and risk
            exposure. Every advisory brief follows a 5-part analytical protocol.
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
            <span>New Conversation</span>
          </Button>
        )}
      </header>

      {/* 4 / 8 Institutional Decision Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Calculated Model Ledger */}
        <aside className="lg:col-span-4 space-y-4">
          <LedgerCard variant="inset" className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
              <div className="min-w-0">
                <p className="nexora-label">Calculated Model Data</p>
                <h2 className="nexora-card-title text-[var(--color-text-primary)] truncate mt-0.5">
                  {plan.name}
                </h2>
              </div>
              <StatusBadge tone={riskTone} className="font-mono-num shrink-0">
                Risk {simulatedFinancials.overallRiskScore}/100
              </StatusBadge>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">Price / Raw Cost</span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)} /{' '}
                  {formatEGPDecimal(variables.unitRawMaterialCost)}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">Monthly Revenue</span>
                <span className="font-mono-num font-semibold text-[var(--color-analytical)]">
                  {formatEGP(simulatedFinancials.monthlyRevenue)}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1 border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">Simulated Net Profit</span>
                <div className="sm:text-right">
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
                      {formatEGP(profitDelta, true)} vs baseline
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1">
                <span className="text-[var(--color-text-muted)]">Break-Even Point</span>
                <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                  {simulatedFinancials.breakEvenUnits !== null
                    ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
                    : 'Unviable'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-analytical)] shrink-0" />
                <span>5-Part Response Protocol</span>
              </div>
              <ol className="space-y-1 text-[11px] text-[var(--color-text-muted)]">
                {PROTOCOL_STEPS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </div>
          </LedgerCard>
        </aside>

        {/* Right: Intelligence Brief Console */}
        <LedgerCard className="lg:col-span-8 flex flex-col min-h-[420px] max-h-[72dvh] lg:h-[clamp(520px,66dvh,720px)] overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface-secondary)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bot className="h-4 w-4 text-[var(--color-accent)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                Generated Advisory Briefs
              </span>
            </div>
            <StatusBadge tone="neutral">
              Grounded in {scenarioMode} figures
            </StatusBadge>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-4 space-y-5">
                <div className="h-11 w-11 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center">
                  <Bot className="h-5 w-5 text-[var(--color-accent)]" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-bold text-[var(--color-text-primary)]">
                    Interrogate Your Financial Model for {plan.name}
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed max-w-lg mx-auto">
                    Select any diagnostic prompt below or ask a specific question about unit costs,
                    break-even headroom, demand drops, or expansion trade-offs.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isLoading}
                      onClick={() => void onSendMessage(prompt)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] hover:border-[var(--color-accent)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50 text-xs text-[var(--color-text-primary)] transition-colors flex items-center justify-between gap-2 font-medium cursor-pointer text-left"
                    >
                      <span>{prompt}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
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
                          Founder Inquiry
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
                      <ErrorBanner title="Advisor Service Error" message={msg.content} />
                    </div>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-l-2 border-l-[var(--color-accent)] bg-[var(--color-surface-secondary)] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-analytical)]">
                        AI Decision Brief · {scenarioMode}
                      </span>
                      <span className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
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
                  <span>Analyzing calculated figures, scenarios, and risk score...</span>
                </div>
                {onCancelRequest && (
                  <Button variant="danger" size="sm" onClick={onCancelRequest}>
                    Cancel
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
              Ask the AI Business Advisor
            </label>
            <InputField
              id="advisor-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about profitability, break-even sensitivity, or expansion trade-offs..."
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={isLoading || !input.trim()}
              className="shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ask Advisor</span>
            </Button>
          </form>
        </LedgerCard>
      </div>
    </div>
  );
};
