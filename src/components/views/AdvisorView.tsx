import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Loader2, AlertCircle, RotateCcw, Info } from 'lucide-react';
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

interface AdvisorViewProps {
  plan: BusinessPlan;
  variables: OperatingVariables;
  scenarioMode: ScenarioMode;
  simulatedFinancials: CalculatedFinancials;
  baselineFinancials: CalculatedFinancials;
  messages: AdvisorMessage[];
  onSendMessage: (question: string) => Promise<void>;
  onClearChat: () => void;
  isLoading: boolean;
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
  isLoading,
}) => {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isLoading) return;
    setInput('');
    await onSendMessage(q);
  };

  const quickPrompts = [
    'Why did my profit decrease?',
    'What is my break-even point?',
    'Which cost is affecting profitability the most?',
    'What happens if demand drops by 15%?',
    'Is my current capital allocation balanced?',
    'Compare my current scenario with the optimistic scenario.',
    'What should I investigate before expanding?',
  ];

  const profitDelta = simulatedFinancials.netProfit - baselineFinancials.netProfit;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            AI Business Advisor
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Grounded strictly in your live NEXORA simulation calculations, saved scenarios, and
            risk profile. Every response follows a 5-part decision structure.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#141A35] hover:bg-slate-50 dark:hover:bg-[#1B2246] border border-slate-200 dark:border-[#242B4D] text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>New Conversation</span>
          </button>
        )}
      </header>

      {/* Live Grounded Financial Context Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Active Model</p>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-white truncate">{plan.name}</p>
          <p className="text-[11px] text-[#7957FF] dark:text-[#35D8F2] uppercase font-medium">
            {scenarioMode}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Effective Price / Raw Cost</p>
          <p className="mt-0.5 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
            {formatEGPDecimal(simulatedFinancials.effectiveSellingPrice)} /{' '}
            {formatEGPDecimal(variables.unitRawMaterialCost)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Monthly Revenue</p>
          <p className="mt-0.5 font-mono-num font-semibold text-[#0284C7] dark:text-[#35D8F2]">
            {formatEGP(simulatedFinancials.monthlyRevenue)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Simulated Net Profit</p>
          <p
            className={`mt-0.5 font-mono-num font-semibold ${
              simulatedFinancials.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
            }`}
          >
            {formatEGP(simulatedFinancials.netProfit, true)} (
            {formatPercent(simulatedFinancials.profitMarginPct)})
          </p>
          {profitDelta !== 0 && (
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-[#8992AA]">
              {formatEGP(profitDelta, true)} vs baseline
            </p>
          )}
        </div>
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Break-Even Point</p>
          <p className="mt-0.5 font-mono-num font-semibold text-slate-900 dark:text-white">
            {simulatedFinancials.breakEvenUnits !== null
              ? `${simulatedFinancials.breakEvenUnits} ${plan.unitLabel}s/mo`
              : 'Unviable'}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-[#8992AA]">Composite Risk</p>
          <p className="mt-0.5 font-mono-num font-semibold text-[#F6B94A]">
            {simulatedFinancials.overallRiskScore}/100 ({simulatedFinancials.riskLevel})
          </p>
        </div>
      </section>

      {/* Main Conversation Surface */}
      <div className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] flex flex-col h-[580px]">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-[#242B4D] flex items-center gap-2 text-xs text-slate-500 dark:text-[#8992AA]">
          <Info className="h-3.5 w-3.5 text-[#7957FF] dark:text-[#B6A6FF] shrink-0" />
          <span>
            Every reply is structured into{' '}
            <strong className="text-slate-800 dark:text-slate-200">1. What happened</strong> ·{' '}
            <strong className="text-slate-800 dark:text-slate-200">2. Numerical evidence</strong> ·{' '}
            <strong className="text-slate-800 dark:text-slate-200">3. Possible explanations</strong>{' '}
            · <strong className="text-slate-800 dark:text-slate-200">4. Potential alternatives</strong>{' '}
            · <strong className="text-slate-800 dark:text-slate-200">5. Assumptions & limitations</strong>.
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-5">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#7957FF]/20 to-[#35D8F2]/20 border border-[#7957FF]/35 flex items-center justify-center">
                <Bot className="h-6 w-6 text-[#7957FF] dark:text-[#35D8F2]" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Ask the Intelligence Advisor about {plan.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#8992AA] leading-relaxed">
                  Select any diagnostic prompt below or ask your own question about cost drivers,
                  break-even sensitivity, or expansion readiness.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="p-3 rounded-lg border border-slate-200 dark:border-[#242B4D] bg-slate-50 dark:bg-[#141A35] hover:border-[#7957FF] text-xs text-slate-700 dark:text-slate-200 transition-colors leading-relaxed font-medium"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#7957FF]/15 dark:bg-[#7957FF]/25 border border-[#7957FF]/40 text-slate-900 dark:text-[#F7F8FC]'
                      : msg.error
                        ? 'bg-[#FF657A]/10 border border-[#FF657A]/40 text-rose-800 dark:text-rose-200'
                        : 'bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {msg.error && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 mb-1">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Advisor Service Error</span>
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex justify-start">
              <div className="rounded-xl px-4 py-3 bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7957FF]" />
                <span>Analyzing calculated figures, scenarios, and risk score...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-[#242B4D] flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about profitability, break-even sensitivity, or expansion trade-offs..."
            className="flex-1 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#7957FF]"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] hover:opacity-95 disabled:opacity-50 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask Advisor</span>
          </button>
        </form>
      </div>
    </div>
  );
};

