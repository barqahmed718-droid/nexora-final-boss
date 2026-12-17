import React, { useId, useState } from 'react';
import type {
  CalculatedFinancials,
  CapitalAllocation,
  MonteCarloResult,
  MonthlyProjectionPoint,
  OperatingVariables,
  RiskItem,
  SensitivityRow,
  TimeHorizonMonths,
} from '../../types/nexora';
import { formatEGP } from '../../engine/financialEngine';

function formatCompactAxis(value: number): string {
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(0)}k`;
  }
  return `${Math.round(value)}`;
}

/** Supports desktop hover previews without leaving touch taps stuck, while allowing tap-to-pin on mobile. */
function useChartIndexSelection() {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const activeIdx = pinnedIdx ?? hoverIdx;

  const getPointerProps = (idx: number, label: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') setHoverIdx(idx);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') setHoverIdx((cur) => (cur === idx ? null : cur));
    },
    onClick: () => {
      setPinnedIdx((cur) => (cur === idx ? null : idx));
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setPinnedIdx((cur) => (cur === idx ? null : idx));
      } else if (e.key === 'Escape') {
        setPinnedIdx(null);
      }
    },
  });

  return {
    activeIdx,
    isPinned: pinnedIdx !== null,
    clearPinned: () => setPinnedIdx(null),
    getPointerProps,
  };
}

const ChartEmpty: React.FC<{ message: string }> = ({ message }) => (
  <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-interactive)] bg-[var(--color-surface-secondary)] px-4 py-8 text-center text-xs text-[var(--color-text-muted)]">
    {message}
  </div>
);

/* 1. Revenue vs. Expenses Bar Chart */
export const RevenueVsExpensesChart: React.FC<{
  projection: MonthlyProjectionPoint[];
}> = ({ projection }) => {
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const points = projection.slice(0, 12);
  if (points.length === 0) {
    return <ChartEmpty message="No monthly projection series available." />;
  }

  const width = 560;
  const height = 212;
  const pad = { top: 16, right: 14, bottom: 28, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxY = Math.max(5000, ...points.flatMap((p) => [p.revenue, p.expenses]));
  const slotW = plotW / points.length;
  const barW = Math.max(6, Math.min(16, slotW * 0.32));
  const yScale = (v: number) => pad.top + plotH - (v / maxY) * plotH;
  const activePoint = activeIdx !== null ? points[activeIdx] : undefined;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none touch-pan-y"
        role="img"
        aria-label="12-month revenue vs expenses bar chart"
      >
        {[0, 0.5, 1].map((t) => {
          const val = Math.round(maxY * t);
          const y = yScale(val);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={t === 0 ? 'var(--color-border-interactive)' : 'var(--color-border)'}
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-text-muted)"
                className="text-[10px] font-mono-num"
              >
                {formatCompactAxis(val)}
              </text>
            </g>
          );
        })}

        {points.map((p, i) => {
          const cx = pad.left + i * slotW + slotW / 2;
          const isSelected = activeIdx === i;
          const dimmed = activeIdx !== null && !isSelected;
          const revH = Math.max(2, plotH - (yScale(p.revenue) - pad.top));
          const expH = Math.max(2, plotH - (yScale(p.expenses) - pad.top));

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                `${p.label}: Revenue ${formatEGP(p.revenue)}, Expenses ${formatEGP(p.expenses)}`
              )}
            >
              {isSelected && (
                <rect
                  x={pad.left + i * slotW + 2}
                  y={pad.top}
                  width={Math.max(4, slotW - 4)}
                  height={plotH}
                  rx={4}
                  fill="var(--color-surface-secondary)"
                  opacity={0.75}
                />
              )}
              <rect
                x={cx - barW - 1}
                y={yScale(p.revenue)}
                width={barW}
                height={revH}
                rx={2}
                fill="var(--color-analytical)"
                opacity={dimmed ? 0.35 : 0.92}
                className="transition-opacity duration-150"
              />
              <rect
                x={cx + 1}
                y={yScale(p.expenses)}
                width={barW}
                height={expH}
                rx={2}
                fill="#64748B"
                opacity={dimmed ? 0.32 : 0.82}
                className="transition-opacity duration-150"
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fill={isSelected ? 'var(--color-text-primary)' : 'var(--color-text-muted)'}
                fontWeight={isSelected ? 600 : 400}
                className="text-[10px] font-mono-num"
              >
                {p.label}
              </text>
              {/* Generous full-column hit target for mobile touch */}
              <rect
                x={pad.left + i * slotW}
                y={pad.top}
                width={slotW}
                height={plotH + pad.bottom - 4}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-4 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--color-analytical)]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#64748B]" />
            Total Expenses
          </span>
        </div>

        {activePoint ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">{activePoint.label}</span>
            <span>Rev {formatEGP(activePoint.revenue)}</span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>Exp {formatEGP(activePoint.expenses)}</span>
            {isPinned && (
              <button
                type="button"
                onClick={clearPinned}
                className="ml-1 text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            Tap or hover any month to inspect
          </span>
        )}
      </div>
    </div>
  );
};

/* 2. Monthly Profit Trend Line + Area */
export const MonthlyProfitTrendChart: React.FC<{
  projection: MonthlyProjectionPoint[];
}> = ({ projection }) => {
  const gradId = useId();
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const points = projection.slice(0, 12);
  if (points.length === 0) {
    return <ChartEmpty message="No monthly profit trajectory available." />;
  }

  const width = 560;
  const height = 212;
  const pad = { top: 16, right: 16, bottom: 28, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => p.monthlyNetProfit);
  const minY = Math.min(0, ...vals);
  const maxY = Math.max(1000, ...vals);
  const range = Math.max(1000, maxY - minY);
  const endingPositive = points[points.length - 1].monthlyNetProfit >= 0;
  const strokeToken = endingPositive ? 'var(--color-positive)' : 'var(--color-danger)';

  const xScale = (i: number) =>
    points.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (points.length - 1)) * plotW;
  const yScale = (v: number) => pad.top + plotH - ((v - minY) / range) * plotH;
  const slotW = plotW / points.length;

  const lineD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(p.monthlyNetProfit)}`)
    .join(' ');
  const zeroY = yScale(0);
  const areaD = `${lineD} L ${xScale(points.length - 1)} ${yScale(minY)} L ${xScale(0)} ${yScale(minY)} Z`;
  const activePoint = activeIdx !== null ? points[activeIdx] : undefined;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none touch-pan-y"
        role="img"
        aria-label="12-month net profit trajectory line chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeToken} stopOpacity="0.20" />
            <stop offset="100%" stopColor={strokeToken} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={yScale(maxY)}
          y2={yScale(maxY)}
          stroke="var(--color-border)"
          strokeDasharray="3 3"
        />
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={zeroY}
          y2={zeroY}
          stroke="var(--color-border-interactive)"
          strokeDasharray="3 3"
        />
        <text
          x={pad.left - 8}
          y={yScale(maxY) + 4}
          textAnchor="end"
          fill="var(--color-text-muted)"
          className="text-[10px] font-mono-num"
        >
          {formatCompactAxis(maxY)}
        </text>
        <text
          x={pad.left - 8}
          y={zeroY + 3.5}
          textAnchor="end"
          fill="var(--color-text-muted)"
          className="text-[10px] font-mono-num"
        >
          0
        </text>

        <path d={areaD} fill={`url(#${gradId})`} />
        <path
          d={lineD}
          fill="none"
          stroke={strokeToken}
          strokeWidth={2.25}
          strokeLinejoin="round"
        />

        {activeIdx !== null && (
          <line
            x1={xScale(activeIdx)}
            x2={xScale(activeIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="var(--color-border-interactive)"
            strokeWidth={1}
          />
        )}

        {points.map((p, i) => {
          const isSelected = activeIdx === i;
          const dotColor =
            p.monthlyNetProfit >= 0 ? 'var(--color-positive)' : 'var(--color-danger)';
          const cx = xScale(i);

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                `${p.label}: Net profit ${formatEGP(p.monthlyNetProfit, true)}`
              )}
            >
              <circle
                cx={cx}
                cy={yScale(p.monthlyNetProfit)}
                r={isSelected ? 5 : 3}
                fill={dotColor}
                stroke="var(--color-surface-primary)"
                strokeWidth={1.75}
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fill={isSelected ? 'var(--color-text-primary)' : 'var(--color-text-muted)'}
                fontWeight={isSelected ? 600 : 400}
                className="text-[10px] font-mono-num"
              >
                {p.label}
              </text>
              <rect
                x={cx - slotW / 2}
                y={pad.top}
                width={slotW}
                height={plotH + pad.bottom - 4}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--color-text-secondary)]">
          Monthly Net Profit Trajectory (Compounded Demand)
        </span>
        {activePoint ? (
          <div className="flex items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">{activePoint.label}</span>
            <span
              className={
                activePoint.monthlyNetProfit >= 0
                  ? 'text-[var(--color-positive)] font-semibold'
                  : 'text-[var(--color-danger)] font-semibold'
              }
            >
              {formatEGP(activePoint.monthlyNetProfit, true)}
            </span>
            {isPinned && (
              <button
                type="button"
                onClick={clearPinned}
                className="text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">Tap or hover point</span>
        )}
      </div>
    </div>
  );
};

/* 3. Capital Allocation Donut Chart */
export const CapitalDonutChart: React.FC<{
  allocation: CapitalAllocation;
  availableCapital: number;
}> = ({ allocation, availableCapital }) => {
  const { activeIdx, getPointerProps } = useChartIndexSelection();

  const segments = [
    { key: 'equipment', label: 'Equipment', value: allocation.equipment, color: 'var(--color-accent)' },
    { key: 'rawMaterials', label: 'Raw Materials', value: allocation.rawMaterials, color: 'var(--color-analytical)' },
    { key: 'setupCosts', label: 'Setup Costs', value: allocation.setupCosts, color: '#64748B' },
    { key: 'operations', label: 'Operations', value: allocation.operations, color: '#475569' },
    { key: 'marketing', label: 'Marketing', value: allocation.marketing, color: 'var(--color-warning)' },
    { key: 'emergencyReserve', label: 'Emergency Reserve', value: allocation.emergencyReserve, color: 'var(--color-positive)' },
  ];

  const sumAllocated = segments.reduce((s, item) => s + Math.max(0, item.value), 0);
  if (sumAllocated <= 0) {
    return <ChartEmpty message="No startup capital allocation has been assigned yet." />;
  }

  const total = Math.max(1, sumAllocated);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;
  const activeSeg = activeIdx !== null ? segments[activeIdx] : undefined;
  const activeSharePct = activeSeg
    ? ((Math.max(0, activeSeg.value) / total) * 100).toFixed(1)
    : null;

  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-3.5">
      <div className="relative w-32 h-32 shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90 touch-pan-y">
          <circle
            cx={80}
            cy={80}
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={17}
          />
          {segments.map((seg, idx) => {
            const pct = Math.max(0, seg.value) / total;
            const dash = pct * circumference;
            const offset = -cumulativePct * circumference;
            cumulativePct += pct;
            if (pct <= 0) return null;
            const isSelected = activeIdx === idx;
            const dimmed = activeIdx !== null && !isSelected;

            return (
              <circle
                key={seg.key}
                cx={80}
                cy={80}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isSelected ? 21 : 17}
                opacity={dimmed ? 0.32 : 1}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-200 cursor-pointer"
                {...getPointerProps(idx, `${seg.label}: ${formatEGP(seg.value)}`)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          {activeSeg ? (
            <>
              <span className="text-[10px] text-[var(--color-text-muted)] truncate max-w-full">
                {activeSeg.label}
              </span>
              <span className="text-xs font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(activeSeg.value)}
              </span>
              <span className="text-[10px] font-mono-num text-[var(--color-accent)]">
                {activeSharePct}% share
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] text-[var(--color-text-muted)]">Allocated</span>
              <span className="text-xs font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(total)}
              </span>
              <span className="text-[10px] font-mono-num text-[var(--color-analytical)]">
                {availableCapital > 0 ? `${Math.round((total / availableCapital) * 100)}%` : '0%'}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-1 text-[11px] min-w-0">
        {segments.map((seg, idx) => {
          const share = ((Math.max(0, seg.value) / total) * 100).toFixed(1);
          const isSelected = activeIdx === idx;
          return (
            <button
              key={seg.key}
              type="button"
              {...getPointerProps(idx, `${seg.label}: ${formatEGP(seg.value)} (${share}%)`)}
              className={`w-full flex items-center justify-between gap-1.5 rounded-[var(--radius-sm)] px-1.5 py-1 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--color-surface-secondary)]'
                  : 'hover:bg-[var(--color-surface-secondary)]/70'
              }`}
            >
              <span className="flex items-center gap-2 text-[var(--color-text-secondary)] whitespace-nowrap">
                <span
                  className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className={isSelected ? 'font-semibold text-[var(--color-text-primary)]' : ''}>
                  {seg.label}
                </span>
              </span>
              <span className="font-mono-num text-[var(--color-text-primary)] whitespace-nowrap shrink-0">
                {formatEGP(seg.value)}{' '}
                <span className="text-[var(--color-text-muted)]">({share}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 4. Business Performance Radar Chart */
export const BusinessRadarChart: React.FC<{
  financials: CalculatedFinancials;
  planCapital: number;
  reserve: number;
}> = ({ financials, planCapital, reserve }) => {
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  const axes = [
    {
      label: 'Profitability',
      score: Math.min(100, Math.max(10, Math.round(financials.profitMarginPct * 3))),
    },
    {
      label: 'Gross Margin',
      score: Math.min(100, Math.max(10, Math.round(financials.grossMarginPct * 1.25))),
    },
    {
      label: 'Liquidity',
      score:
        planCapital > 0
          ? Math.min(100, Math.max(15, Math.round((reserve / planCapital) * 550)))
          : 25,
    },
    {
      label: 'Capacity Fit',
      score: financials.isCapacityConstrained
        ? 55
        : Math.min(100, Math.max(20, Math.round(financials.capacityUtilizationPct))),
    },
    {
      label: 'Risk Control',
      score: Math.max(10, 100 - financials.overallRiskScore),
    },
  ];

  const cx = 140;
  const cy = 114;
  const maxR = 72;

  const pointAt = (idx: number, pct: number) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (pct / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const polygonPoints = axes
    .map((a, i) => {
      const pt = pointAt(i, a.score);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 280 232"
          className="w-full max-w-[270px] h-auto select-none touch-pan-y"
          role="img"
          aria-label="5-axis business performance radar chart"
        >
          {[25, 50, 75, 100].map((ring) => {
            const ringPts = axes
              .map((_, i) => {
                const pt = pointAt(i, ring);
                return `${pt.x},${pt.y}`;
              })
              .join(' ');
            return (
              <polygon
                key={ring}
                points={ringPts}
                fill="none"
                stroke="var(--color-border)"
                strokeWidth={1}
              />
            );
          })}

          {axes.map((a, i) => {
            const outer = pointAt(i, 100);
            const labelPt = pointAt(i, 126);
            const isSelected = activeIdx === i;
            return (
              <g key={a.label}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="var(--color-border-interactive)"
                  strokeWidth={isSelected ? 1.5 : 1}
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y + 3}
                  textAnchor="middle"
                  fill={isSelected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}
                  fontWeight={isSelected ? 700 : 500}
                  className="text-[9.5px]"
                >
                  {a.label}
                </text>
              </g>
            );
          })}

          <polygon
            points={polygonPoints}
            fill="var(--color-accent)"
            fillOpacity={0.18}
            stroke="var(--color-accent)"
            strokeWidth={2}
          />

          {axes.map((a, i) => {
            const pt = pointAt(i, a.score);
            const isSelected = activeIdx === i;
            return (
              <g
                key={a.label}
                className="cursor-pointer focus:outline-none"
                {...getPointerProps(i, `${a.label}: ${a.score}/100`)}
              >
                <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 5 : 3.5}
                  fill="var(--color-analytical)"
                  stroke="var(--color-surface-primary)"
                  strokeWidth={1.75}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid grid-cols-5 gap-1 pt-1 border-t border-[var(--color-border)] text-center">
        {axes.map((a, i) => (
          <button
            key={a.label}
            type="button"
            {...getPointerProps(i, `${a.label}: ${a.score} out of 100`)}
            className={`rounded-[var(--radius-xs)] px-1 py-1.5 transition-colors cursor-pointer ${
              activeIdx === i
                ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent)]'
                : 'hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]'
            }`}
          >
            <p className="text-[9px] truncate">{a.label.split(' ')[0]}</p>
            <p className="text-[11px] font-bold font-mono-num text-[var(--color-text-primary)]">
              {a.score}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};

/* 5. Risk Distribution Chart */
export const RiskDistributionChart: React.FC<{ risks: RiskItem[] }> = ({
  risks,
}) => {
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (risks.length === 0) {
    return <ChartEmpty message="No risk assessment factors configured." />;
  }

  return (
    <div className="space-y-2.5">
      {risks.map((r, i) => {
        const pct = Math.min(100, Math.max(4, (r.score / 25) * 100));
        const barColor =
          r.score >= 16
            ? 'var(--color-danger)'
            : r.score >= 10
              ? 'var(--color-warning)'
              : 'var(--color-positive)';
        const isSelected = activeIdx === i;

        return (
          <button
            key={r.id}
            type="button"
            {...getPointerProps(i, `${r.category}: ${r.score} of 25`)}
            className={`w-full text-left space-y-1 rounded-[var(--radius-sm)] p-1.5 -mx-1.5 transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[var(--color-surface-secondary)]'
                : 'hover:bg-[var(--color-surface-secondary)]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--color-text-secondary)] font-medium truncate">
                {r.category}
              </span>
              <span className="font-mono-num text-[var(--color-text-primary)] shrink-0">
                {r.score}
                <span className="text-[var(--color-text-muted)]">/25</span>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
            {isSelected && (
              <p className="text-[10px] font-mono-num text-[var(--color-text-muted)] pt-0.5">
                {r.title} · L:{r.likelihood} × I:{r.impact}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
};

/* 6. Multi-Scenario Comparison Chart */
export const ScenarioComparisonChart: React.FC<{
  scenarios: Array<{
    name: string;
    revenue: number;
    expenses: number;
    netProfit: number;
  }>;
}> = ({ scenarios }) => {
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (scenarios.length === 0) {
    return <ChartEmpty message="No scenarios available to compare." />;
  }

  const maxVal = Math.max(
    1000,
    ...scenarios.flatMap((s) => [
      Math.abs(s.revenue),
      Math.abs(s.expenses),
      Math.abs(s.netProfit),
    ])
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--color-text-muted)] pb-1 border-b border-[var(--color-border)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[var(--color-analytical)]" />
          Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[#64748B]" />
          Cost
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[var(--color-positive)]" />
          Net Outcome
        </span>
      </div>

      <div className="space-y-3">
        {scenarios.map((s, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <div
              key={s.name}
              {...getPointerProps(
                idx,
                `${s.name}: Rev ${formatEGP(s.revenue)}, Cost ${formatEGP(s.expenses)}, Net ${formatEGP(s.netProfit, true)}`
              )}
              className={`space-y-1.5 rounded-[var(--radius-sm)] p-2 -mx-2 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--color-surface-secondary)]'
                  : 'hover:bg-[var(--color-surface-secondary)]/55'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="font-semibold text-[var(--color-text-primary)] truncate">
                  {s.name}
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[11px]">
                  <span className="text-[var(--color-analytical)] whitespace-nowrap">
                    Rev {formatEGP(s.revenue)}
                  </span>
                  <span className="text-[var(--color-text-secondary)] whitespace-nowrap">
                    Cost {formatEGP(s.expenses)}
                  </span>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      s.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                    }`}
                  >
                    Net {formatEGP(s.netProfit, true)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--color-analytical)] transition-all duration-300"
                    style={{ width: `${Math.min(100, (s.revenue / maxVal) * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#64748B] transition-all duration-300"
                    style={{ width: `${Math.min(100, (s.expenses / maxVal) * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (Math.abs(s.netProfit) / maxVal) * 100)}%`,
                      backgroundColor:
                        s.netProfit >= 0 ? 'var(--color-positive)' : 'var(--color-danger)',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 7. Break-Even Cost-Volume-Profit Curve */
export const BreakEvenCurveChart: React.FC<{
  variables: OperatingVariables;
  financials: CalculatedFinancials;
  unitLabel: string;
}> = ({ variables, financials, unitLabel }) => {
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [pinnedX, setPinnedX] = useState<number | null>(null);

  const width = 620;
  const height = 248;
  const pad = { top: 24, right: 20, bottom: 34, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxUnits = Math.max(
    100,
    Math.ceil(
      Math.max(
        financials.effectiveCapacity * 1.1,
        variables.monthlySalesVolume * 1.25,
        (financials.breakEvenUnits ?? 0) * 1.3
      ) / 50
    ) * 50
  );

  const maxRev = maxUnits * financials.effectiveSellingPrice;
  const maxCost =
    financials.monthlyFixedCost + maxUnits * financials.effectiveUnitVariableCost;
  const maxY = Math.max(10000, Math.ceil(Math.max(maxRev, maxCost) * 1.1));

  if (maxUnits <= 0 || maxY <= 0) {
    return <ChartEmpty message="Enter selling price and cost inputs to plot break-even threshold." />;
  }

  const xScale = (u: number) => pad.left + (u / maxUnits) * plotW;
  const yScale = (v: number) => pad.top + plotH - (v / maxY) * plotH;

  const beUnits = financials.breakEvenUnits;
  const beValid = beUnits !== null && beUnits <= maxUnits;
  const beY = beValid && beUnits !== null ? beUnits * financials.effectiveSellingPrice : 0;

  const mapClientXToViewX = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * width;
    if (relX >= pad.left && relX <= width - pad.right) return relX;
    return null;
  };

  const activeX = pinnedX ?? hoverX;
  const inspectedUnits =
    activeX !== null
      ? Math.max(0, Math.min(maxUnits, Math.round(((activeX - pad.left) / plotW) * maxUnits)))
      : null;

  // Place BE badge cleanly away from crossing lines and clamped inside plot box
  const beBadgeX = beValid && beUnits !== null ? Math.min(width - pad.right - 98, Math.max(pad.left + 8, xScale(beUnits) - 42)) : 0;
  const beDotY = beValid ? yScale(beY) : 0;
  const beBadgeY = beDotY > pad.top + 40 ? beDotY - 32 : Math.min(pad.top + plotH - 22, beDotY + 14);

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none touch-pan-y cursor-crosshair"
        role="img"
        aria-label="Break-even cost-volume-profit curve"
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          const x = mapClientXToViewX(e.clientX, e.currentTarget);
          setHoverX(x);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setHoverX(null);
        }}
        onClick={(e) => {
          const x = mapClientXToViewX(e.clientX, e.currentTarget);
          if (x !== null) {
            setPinnedX(x);
          }
        }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const tick = Math.round(maxY * t);
          const y = yScale(tick);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={t === 0 ? 'var(--color-border-interactive)' : 'var(--color-border)'}
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-text-muted)"
                className="text-[10px] font-mono-num"
              >
                {formatCompactAxis(tick)}
              </text>
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const u = Math.round(maxUnits * t);
          return (
            <text
              key={t}
              x={xScale(u)}
              y={height - 10}
              textAnchor="middle"
              fill="var(--color-text-muted)"
              className="text-[10px] font-mono-num"
            >
              {u}
            </text>
          );
        })}

        {/* Total Cost Line */}
        <line
          x1={xScale(0)}
          y1={yScale(financials.monthlyFixedCost)}
          x2={xScale(maxUnits)}
          y2={yScale(maxCost)}
          stroke="var(--color-warning)"
          strokeWidth={2}
        />

        {/* Revenue Line */}
        <line
          x1={xScale(0)}
          y1={yScale(0)}
          x2={xScale(maxUnits)}
          y2={yScale(maxRev)}
          stroke="var(--color-analytical)"
          strokeWidth={2.5}
        />

        {/* Active Volume Marker */}
        <line
          x1={xScale(financials.effectiveSalesVolume)}
          x2={xScale(financials.effectiveSalesVolume)}
          y1={pad.top}
          y2={pad.top + plotH}
          stroke="var(--color-accent)"
          strokeOpacity={0.45}
          strokeDasharray="4 3"
          strokeWidth={1.25}
        />
        <circle
          cx={xScale(financials.effectiveSalesVolume)}
          cy={yScale(financials.monthlyRevenue)}
          r={4.5}
          fill="var(--color-accent)"
          stroke="var(--color-surface-primary)"
          strokeWidth={1.75}
        />

        {/* Break-Even Intersection & Non-overlapping Callout */}
        {beValid && beUnits !== null && (
          <g>
            <line
              x1={xScale(beUnits)}
              y1={beDotY}
              x2={beBadgeX + 42}
              y2={beBadgeY + (beBadgeY < beDotY ? 18 : 0)}
              stroke="var(--color-positive)"
              strokeOpacity={0.65}
              strokeWidth={1}
            />
            <circle
              cx={xScale(beUnits)}
              cy={beDotY}
              r={5}
              fill="var(--color-positive)"
              stroke="var(--color-surface-primary)"
              strokeWidth={1.75}
            />
            <rect
              x={beBadgeX}
              y={beBadgeY}
              width={92}
              height={18}
              rx={4}
              fill="var(--color-surface-elevated)"
              stroke="var(--color-positive-border)"
              strokeWidth={1}
            />
            <text
              x={beBadgeX + 46}
              y={beBadgeY + 12}
              textAnchor="middle"
              fill="var(--color-positive)"
              className="text-[9.5px] font-mono-num font-semibold"
            >
              BE {beUnits} {unitLabel}s
            </text>
          </g>
        )}

        {/* Active Hover/Tap Crosshair */}
        {inspectedUnits !== null && (
          <g>
            <line
              x1={xScale(inspectedUnits)}
              x2={xScale(inspectedUnits)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="var(--color-text-secondary)"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
            <circle
              cx={xScale(inspectedUnits)}
              cy={yScale(inspectedUnits * financials.effectiveSellingPrice)}
              r={4}
              fill="var(--color-analytical)"
              stroke="var(--color-surface-primary)"
              strokeWidth={1.5}
            />
            <circle
              cx={xScale(inspectedUnits)}
              cy={yScale(
                financials.monthlyFixedCost +
                  inspectedUnits * financials.effectiveUnitVariableCost
              )}
              r={4}
              fill="var(--color-warning)"
              stroke="var(--color-surface-primary)"
              strokeWidth={1.5}
            />
          </g>
        )}
      </svg>

      <div className="min-h-[36px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3.5 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--color-analytical)]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--color-warning)]" />
            Total Costs
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--color-positive)]" />
            Break-Even
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--color-accent)]" />
            Active Vol
          </span>
        </div>

        {inspectedUnits !== null ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold">
              {inspectedUnits} {unitLabel}s
            </span>
            <span>
              Rev {formatEGP(inspectedUnits * financials.effectiveSellingPrice)}
            </span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>
              Op. Profit{' '}
              {formatEGP(
                inspectedUnits * financials.effectiveSellingPrice -
                  (financials.monthlyFixedCost +
                    inspectedUnits * financials.effectiveUnitVariableCost),
                true
              )}
            </span>
            {pinnedX !== null && (
              <button
                type="button"
                onClick={() => setPinnedX(null)}
                className="text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            Tap or scrub curve to inspect unit profit
          </span>
        )}
      </div>
    </div>
  );
};

/* 8. Sensitivity Tornado Chart */
export const SensitivityTornadoChart: React.FC<{
  rows: SensitivityRow[];
  baseProfit: number;
}> = ({ rows, baseProfit }) => {
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (rows.length === 0) {
    return <ChartEmpty message="No sensitivity parameters computed." />;
  }

  const allVals = [baseProfit, ...rows.flatMap((r) => [r.lowNetProfit, r.highNetProfit])];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals, minV + 1000);
  const range = Math.max(1000, maxV - minV);
  const basePct = ((baseProfit - minV) / range) * 100;

  return (
    <div className="space-y-3">
      {rows.map((r, idx) => {
        const minBar = Math.min(r.lowNetProfit, r.highNetProfit);
        const maxBar = Math.max(r.lowNetProfit, r.highNetProfit);
        const leftPct = ((minBar - minV) / range) * 100;
        const widthPct = Math.max(2, ((maxBar - minBar) / range) * 100);
        const baseSplitPct = Math.max(
          0,
          Math.min(100, ((basePct - leftPct) / Math.max(0.01, widthPct)) * 100)
        );
        const isSelected = activeIdx === idx;

        return (
          <button
            key={r.variableKey}
            type="button"
            {...getPointerProps(
              idx,
              `${r.label}: ${formatEGP(minBar, true)} to ${formatEGP(maxBar, true)}`
            )}
            className={`w-full text-left space-y-1.5 rounded-[var(--radius-sm)] p-2 -mx-2 transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[var(--color-surface-secondary)]'
                : 'hover:bg-[var(--color-surface-secondary)]/55'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--color-text-primary)]">
                {r.label}{' '}
                <span className="text-[var(--color-text-muted)] font-mono-num">
                  ({r.changeLabel})
                </span>
              </span>
              <span className="font-mono-num text-[11px] text-[var(--color-text-secondary)]">
                Swing{' '}
                <span className="text-[var(--color-analytical)] font-semibold">
                  {formatEGP(r.profitSwing)}
                </span>
              </span>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden">
              <div
                className="absolute top-0 bottom-0 rounded-full"
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  background: `linear-gradient(90deg, var(--color-danger) 0%, var(--color-danger) ${baseSplitPct}%, var(--color-positive) ${baseSplitPct}%, var(--color-positive) 100%)`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text-primary)]"
                style={{ left: `${basePct}%` }}
                title={`Baseline Profit: ${formatEGP(baseProfit)}`}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono-num text-[var(--color-text-muted)]">
              <span>Low: {formatEGP(minBar, true)}</span>
              <span>High: {formatEGP(maxBar, true)}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
};

/* 9. Monte Carlo Profit Distribution Histogram */
export const MonteCarloHistogramChart: React.FC<{
  result: MonteCarloResult;
}> = ({ result }) => {
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  if (result.histogram.length === 0) {
    return <ChartEmpty message="No simulation trials available." />;
  }

  const maxCount = Math.max(1, ...result.histogram.map((b) => b.count));
  const activeBucket = activeIdx !== null ? result.histogram[activeIdx] : undefined;

  return (
    <div className="space-y-2.5">
      <div className="h-44 flex items-end gap-1.5 pt-6 border-b border-[var(--color-border)]">
        {result.histogram.map((bucket, idx) => {
          const hPct = Math.max(4, (bucket.count / maxCount) * 100);
          const isSelected = activeIdx === idx;
          const dimmed = activeIdx !== null && !isSelected;

          return (
            <button
              key={idx}
              type="button"
              {...getPointerProps(
                idx,
                `${formatEGP(bucket.minVal, true)} to ${formatEGP(bucket.maxVal, true)}: ${bucket.count} trials`
              )}
              className="flex-1 flex flex-col items-center justify-end h-full focus:outline-none cursor-pointer"
            >
              <span
                className={`text-[10px] font-mono-num mb-1 transition-opacity ${
                  isSelected
                    ? 'opacity-100 text-[var(--color-text-primary)] font-semibold'
                    : 'opacity-0'
                }`}
              >
                {bucket.count}
              </span>
              <div
                className="w-full rounded-t-[4px] transition-opacity duration-150"
                style={{
                  height: `${hPct}%`,
                  backgroundColor: bucket.isNegative
                    ? 'var(--color-danger)'
                    : 'var(--color-accent)',
                  opacity: dimmed ? 0.35 : isSelected ? 1 : 0.82,
                }}
              />
            </button>
          );
        })}
      </div>

      <div className="flex justify-between text-[10px] font-mono-num text-[var(--color-text-muted)]">
        {result.histogram.map((b, i) => (
          <span key={i} className="flex-1 text-center truncate">
            {b.bucketLabel}
          </span>
        ))}
      </div>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {activeBucket ? (
          <>
            <span className="font-mono-num text-[var(--color-text-primary)]">
              Range {formatEGP(activeBucket.minVal, true)} to {formatEGP(activeBucket.maxVal, true)}
            </span>
            <span className="font-mono-num font-semibold text-[var(--color-accent)]">
              {activeBucket.count} trials (
              {((activeBucket.count / Math.max(1, result.trials)) * 100).toFixed(1)}%)
              {isPinned && (
                <button
                  type="button"
                  onClick={clearPinned}
                  className="ml-2 text-[10px] font-sans hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </span>
          </>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            Tap or hover any distribution bar to inspect probability bin
          </span>
        )}
      </div>
    </div>
  );
};

/* 10. Time-Based Simulation Cash & Revenue Chart (1M - 24M) */
export const TimeHorizonChart: React.FC<{
  projection: MonthlyProjectionPoint[];
  horizon: TimeHorizonMonths;
}> = ({ projection, horizon }) => {
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const slice = projection.slice(0, horizon);
  if (slice.length === 0) {
    return <ChartEmpty message="No multi-month cash flow projection available." />;
  }

  const width = 620;
  const height = 224;
  const pad = { top: 18, right: 18, bottom: 28, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = [0, ...slice.flatMap((p) => [p.revenue, p.expenses, p.cashBalance])];
  const minY = Math.min(...allVals);
  const maxY = Math.max(1000, ...allVals);
  const range = Math.max(1000, maxY - minY);

  const xScale = (i: number) =>
    slice.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (slice.length - 1)) * plotW;
  const yScale = (v: number) => pad.top + plotH - ((v - minY) / range) * plotH;
  const slotW = plotW / slice.length;

  const buildPath = (getter: (p: MonthlyProjectionPoint) => number) =>
    slice.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(getter(p))}`).join(' ');

  const activePoint = activeIdx !== null ? slice[activeIdx] : undefined;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none touch-pan-y"
        role="img"
        aria-label="Multi-month revenue, expense, and cash balance projection chart"
      >
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={yScale(maxY)}
          y2={yScale(maxY)}
          stroke="var(--color-border)"
          strokeDasharray="3 3"
        />
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={yScale(0)}
          y2={yScale(0)}
          stroke="var(--color-border-interactive)"
          strokeDasharray="3 3"
        />
        <text
          x={pad.left - 8}
          y={yScale(maxY) + 4}
          textAnchor="end"
          fill="var(--color-text-muted)"
          className="text-[10px] font-mono-num"
        >
          {formatCompactAxis(maxY)}
        </text>
        <text
          x={pad.left - 8}
          y={yScale(0) + 3.5}
          textAnchor="end"
          fill="var(--color-text-muted)"
          className="text-[10px] font-mono-num"
        >
          0
        </text>

        {slice.length > 1 && (
          <>
            <path
              d={buildPath((p) => p.revenue)}
              fill="none"
              stroke="var(--color-analytical)"
              strokeWidth={2}
            />
            <path
              d={buildPath((p) => p.expenses)}
              fill="none"
              stroke="#64748B"
              strokeWidth={1.75}
              strokeDasharray="4 2"
            />
            <path
              d={buildPath((p) => p.cashBalance)}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth={2.5}
            />
          </>
        )}

        {activeIdx !== null && (
          <line
            x1={xScale(activeIdx)}
            x2={xScale(activeIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="var(--color-border-interactive)"
            strokeWidth={1}
          />
        )}

        {slice.map((p, i) => {
          const showLabel = slice.length <= 12 || i % 2 === 0 || i === slice.length - 1;
          const isSelected = activeIdx === i;
          const cx = xScale(i);

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                `${p.label}: Rev ${formatEGP(p.revenue)}, Cash ${formatEGP(p.cashBalance)}`
              )}
            >
              {isSelected && (
                <>
                  <circle
                    cx={cx}
                    cy={yScale(p.revenue)}
                    r={3.5}
                    fill="var(--color-analytical)"
                    stroke="var(--color-surface-primary)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={cx}
                    cy={yScale(p.expenses)}
                    r={3.5}
                    fill="#64748B"
                    stroke="var(--color-surface-primary)"
                    strokeWidth={1.5}
                  />
                </>
              )}
              <circle
                cx={cx}
                cy={yScale(p.cashBalance)}
                r={isSelected ? 5 : 3}
                fill="var(--color-accent)"
                stroke="var(--color-surface-primary)"
                strokeWidth={1.5}
              />
              {showLabel && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fill={isSelected ? 'var(--color-text-primary)' : 'var(--color-text-muted)'}
                  fontWeight={isSelected ? 600 : 400}
                  className="text-[10px] font-mono-num"
                >
                  {p.label}
                </text>
              )}
              <rect
                x={cx - slotW / 2}
                y={pad.top}
                width={slotW}
                height={plotH + pad.bottom - 4}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>

      <div className="min-h-[36px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-4 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--color-analytical)]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[#64748B]" />
            Expenses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--color-accent)]" />
            Ending Cash
          </span>
        </div>

        {activePoint ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">{activePoint.label}</span>
            <span>Rev {formatEGP(activePoint.revenue)}</span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>Cash {formatEGP(activePoint.cashBalance)}</span>
            {isPinned && (
              <button
                type="button"
                onClick={clearPinned}
                className="text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">Tap or hover month marker</span>
        )}
      </div>
    </div>
  );
};

/* 11. Interactive 5x5 Risk Matrix Heatmap */
export const RiskMatrixHeatmap: React.FC<{
  risks: RiskItem[];
  selectedRiskId: string | null;
  onSelectRisk: (id: string) => void;
}> = ({ risks, selectedRiskId, onSelectRisk }) => {
  if (risks.length === 0) {
    return <ChartEmpty message="No risk heatmap metrics available." />;
  }

  const levels = [5, 4, 3, 2, 1];
  const impacts = [1, 2, 3, 4, 5];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-1.5 text-[10px]">
        <div className="flex items-center justify-end pr-1 text-[var(--color-text-muted)] font-medium">
          L \ I
        </div>
        {impacts.map((imp) => (
          <div
            key={imp}
            className="text-center font-mono-num text-[var(--color-text-muted)] py-1"
          >
            I:{imp}
          </div>
        ))}

        {levels.map((lik) => (
          <React.Fragment key={lik}>
            <div className="flex items-center justify-end pr-1.5 font-mono-num text-[var(--color-text-muted)]">
              L:{lik}
            </div>
            {impacts.map((imp) => {
              const cellScore = lik * imp;
              const matches = risks.filter(
                (r) => r.likelihood === lik && r.impact === imp
              );
              const bgClass =
                cellScore >= 16
                  ? 'bg-[var(--color-danger-subtle)] border-[var(--color-danger-border)]'
                  : cellScore >= 9
                    ? 'bg-[var(--color-warning-subtle)] border-[var(--color-warning-border)]'
                    : 'bg-[var(--color-positive-subtle)] border-[var(--color-positive-border)]';

              return (
                <div
                  key={`${lik}-${imp}`}
                  className={`min-h-[44px] rounded-[var(--radius-sm)] border p-1 flex flex-wrap items-center justify-center gap-1 ${bgClass}`}
                >
                  {matches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectRisk(m.id)}
                      title={`${m.category}: ${m.title} (${m.score}/25)`}
                      className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[9px] font-bold transition-colors cursor-pointer ${
                        selectedRiskId === m.id
                          ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-sm)]'
                          : 'bg-[var(--color-surface-primary)] text-[var(--color-text-primary)] border border-[var(--color-border-interactive)] hover:border-[var(--color-accent)]'
                      }`}
                    >
                      {m.category.split(' ')[0].slice(0, 4)}
                    </button>
                  ))}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Likelihood (L) vs. Impact (I) matrix. Tap any plotted tag to inspect mitigations.
      </p>
    </div>
  );
};
