import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import {
  formatCompactCurrencyAxis,
  formatInteger,
  formatMonthShort,
  formatPercentValue,
  getLocalizedRiskShortCode,
  translateUnitLabel,
} from '../../i18n';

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
  const { t } = useTranslation();
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const points = projection.slice(0, 12);
  if (points.length === 0) {
    return <ChartEmpty message={t('charts.revenueVsExpenses.empty')} />;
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
      <div dir="ltr">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none touch-pan-y"
          role="img"
          aria-label={t('charts.revenueVsExpenses.ariaLabel')}
        >
        {[0, 0.5, 1].map((tickVal) => {
          const val = Math.round(maxY * tickVal);
          const y = yScale(val);
          return (
            <g key={tickVal}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={tickVal === 0 ? 'var(--color-border-interactive)' : 'var(--color-border)'}
                strokeDasharray={tickVal === 0 ? undefined : '3 3'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-text-muted)"
                className="text-[10px] font-mono-num"
              >
                {formatCompactCurrencyAxis(val)}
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
          const monthLabel = formatMonthShort(p.month);

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                t('charts.revenueVsExpenses.itemAria', {
                  label: monthLabel,
                  revenue: formatEGP(p.revenue),
                  expenses: formatEGP(p.expenses),
                })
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
                rx={3}
                fill="var(--chart-series-2)"
                opacity={dimmed ? 0.35 : 0.94}
                className="transition-opacity duration-150"
              />
              <rect
                x={cx + 1}
                y={yScale(p.expenses)}
                width={barW}
                height={expH}
                rx={3}
                fill="var(--chart-series-6)"
                opacity={dimmed ? 0.32 : 0.86}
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
                {monthLabel}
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
      </div>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-4 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--chart-series-2)]" />
            {t('charts.common.revenue')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--chart-series-6)]" />
            {t('charts.common.totalExpenses')}
          </span>
        </div>

        {activePoint ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">
              {formatMonthShort(activePoint.month)}
            </span>
            <span>
              {t('charts.common.revShort')} {formatEGP(activePoint.revenue)}
            </span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>
              {t('charts.common.expShort')} {formatEGP(activePoint.expenses)}
            </span>
            {isPinned && (
              <button
                type="button"
                onClick={clearPinned}
                className="ms-1 text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                {t('charts.common.clear')}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {t('charts.revenueVsExpenses.hint')}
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
  const { t } = useTranslation();
  const gradId = useId();
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const points = projection.slice(0, 12);
  if (points.length === 0) {
    return <ChartEmpty message={t('charts.profitTrend.empty')} />;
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
      <div dir="ltr">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none touch-pan-y"
          role="img"
          aria-label={t('charts.profitTrend.ariaLabel')}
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
          {formatCompactCurrencyAxis(maxY)}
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
          const monthLabel = formatMonthShort(p.month);

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                t('charts.profitTrend.itemAria', {
                  label: monthLabel,
                  profit: formatEGP(p.monthlyNetProfit, true),
                })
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
                {monthLabel}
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
      </div>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--color-text-secondary)]">
          {t('charts.profitTrend.legendLabel')}
        </span>
        {activePoint ? (
          <div className="flex items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">
              {formatMonthShort(activePoint.month)}
            </span>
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
                {t('charts.common.clear')}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {t('charts.profitTrend.hint')}
          </span>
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
  const { t } = useTranslation();
  const { activeIdx, getPointerProps } = useChartIndexSelection();

  const segments = [
    { key: 'equipment', label: t('common.capitalLabels.equipment'), value: allocation.equipment, color: 'var(--chart-series-1)' },
    { key: 'rawMaterials', label: t('common.capitalLabels.rawMaterials'), value: allocation.rawMaterials, color: 'var(--chart-series-2)' },
    { key: 'setupCosts', label: t('common.capitalLabels.setupCosts'), value: allocation.setupCosts, color: 'var(--chart-series-5)' },
    { key: 'operations', label: t('common.capitalLabels.operations'), value: allocation.operations, color: 'var(--chart-series-6)' },
    { key: 'marketing', label: t('common.capitalLabels.marketing'), value: allocation.marketing, color: 'var(--chart-series-4)' },
    { key: 'emergencyReserve', label: t('common.capitalLabels.emergencyReserve'), value: allocation.emergencyReserve, color: 'var(--chart-series-3)' },
  ];

  const sumAllocated = segments.reduce((s, item) => s + Math.max(0, item.value), 0);
  if (sumAllocated <= 0) {
    return <ChartEmpty message={t('charts.capitalDonut.empty')} />;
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
      <div dir="ltr" className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90 touch-pan-y">
          <circle
            cx={80}
            cy={80}
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={15}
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
                strokeWidth={isSelected ? 19 : 15}
                opacity={dimmed ? 0.32 : 1}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-200 cursor-pointer"
                {...getPointerProps(idx, `${seg.label}: ${formatEGP(seg.value)}`)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-5">
          {activeSeg ? (
            <>
              <span className="text-[10px] text-[var(--color-text-muted)] truncate max-w-full">
                {activeSeg.label}
              </span>
              <span className="text-[11px] font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(activeSeg.value)}
              </span>
              <span className="text-[10px] font-mono-num text-[var(--color-accent)]">
                {t('charts.capitalDonut.sharePct', { pct: activeSharePct ?? '0.0' })}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] text-[var(--color-text-muted)]">
                {t('charts.common.allocated')}
              </span>
              <span className="text-[11px] font-bold font-mono-num text-[var(--color-text-primary)]">
                {formatEGP(total)}
              </span>
              <span className="text-[10px] font-mono-num text-[var(--color-analytical)]">
                {availableCapital > 0
                  ? formatPercentValue((total / availableCapital) * 100, false, 0)
                  : formatPercentValue(0, false, 0)}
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
              {...getPointerProps(
                idx,
                t('charts.capitalDonut.itemAria', {
                  label: seg.label,
                  amount: formatEGP(seg.value),
                  share,
                })
              )}
              className={`w-full flex items-center justify-between gap-1.5 rounded-[var(--radius-sm)] px-1.5 py-1 text-start transition-colors cursor-pointer ${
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
  const { t } = useTranslation();
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  const axes = [
    {
      key: 'profitability',
      label: t('charts.radar.axes.profitability'),
      score: Math.min(100, Math.max(10, Math.round(financials.profitMarginPct * 3))),
    },
    {
      key: 'grossMargin',
      label: t('charts.radar.axes.grossMargin'),
      score: Math.min(100, Math.max(10, Math.round(financials.grossMarginPct * 1.25))),
    },
    {
      key: 'liquidity',
      label: t('charts.radar.axes.liquidity'),
      score:
        planCapital > 0
          ? Math.min(100, Math.max(15, Math.round((reserve / planCapital) * 550)))
          : 25,
    },
    {
      key: 'capacityFit',
      label: t('charts.radar.axes.capacityFit'),
      score: financials.isCapacityConstrained
        ? 55
        : Math.min(100, Math.max(20, Math.round(financials.capacityUtilizationPct))),
    },
    {
      key: 'riskControl',
      label: t('charts.radar.axes.riskControl'),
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
      <div dir="ltr" className="flex flex-col items-center">
        <svg
          viewBox="0 0 280 232"
          className="w-full max-w-[270px] h-auto select-none touch-pan-y"
          role="img"
          aria-label={t('charts.radar.ariaLabel')}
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
              <g key={a.key}>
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
            fill="var(--chart-series-1)"
            fillOpacity={0.24}
            stroke="var(--chart-series-1)"
            strokeWidth={2}
          />

          {axes.map((a, i) => {
            const pt = pointAt(i, a.score);
            const isSelected = activeIdx === i;
            return (
              <g
                key={a.key}
                className="cursor-pointer focus:outline-none"
                {...getPointerProps(i, `${a.label}: ${a.score}/100`)}
              >
                <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 5 : 3.5}
                  fill="var(--chart-series-2)"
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
            key={a.key}
            type="button"
            title={a.label}
            {...getPointerProps(
              i,
              t('charts.radar.scoreOutOf100', { label: a.label, score: a.score })
            )}
            className={`rounded-[var(--radius-xs)] px-1 py-1.5 transition-colors cursor-pointer ${
              activeIdx === i
                ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent)]'
                : 'hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]'
            }`}
          >
            <p className="text-[9px] truncate">{a.label}</p>
            <p className="text-[11px] font-bold font-mono-num text-[var(--color-text-primary)]">
              {formatInteger(a.score)}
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
  const { t } = useTranslation();
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (risks.length === 0) {
    return <ChartEmpty message={t('charts.riskDist.empty')} />;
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
            {...getPointerProps(
              i,
              t('charts.riskDist.itemAria', {
                category: r.category,
                score: r.score,
              })
            )}
            className={`w-full text-start space-y-1 rounded-[var(--radius-sm)] p-1.5 -mx-1.5 transition-colors cursor-pointer ${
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
                {formatInteger(r.score)}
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
                {t('charts.riskDist.detail', {
                  title: r.title,
                  likelihood: r.likelihood,
                  impact: r.impact,
                })}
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
  const { t } = useTranslation();
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (scenarios.length === 0) {
    return <ChartEmpty message={t('charts.scenarioComp.empty')} />;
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
          <span className="h-2 w-2 rounded-[2px] bg-[var(--chart-series-2)]" />
          {t('charts.common.revenue')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[var(--chart-series-6)]" />
          {t('charts.common.cost')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[var(--color-positive)]" />
          {t('charts.common.netOutcome')}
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
                t('charts.scenarioComp.itemAria', {
                  name: s.name,
                  revenue: formatEGP(s.revenue),
                  expenses: formatEGP(s.expenses),
                  netProfit: formatEGP(s.netProfit, true),
                })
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
                    {t('charts.common.revShort')} {formatEGP(s.revenue)}
                  </span>
                  <span className="text-[var(--color-text-secondary)] whitespace-nowrap">
                    {t('charts.common.costShort')} {formatEGP(s.expenses)}
                  </span>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      s.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {t('charts.common.netShort')} {formatEGP(s.netProfit, true)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--chart-series-2)] transition-all duration-300"
                    style={{ width: `${Math.min(100, (s.revenue / maxVal) * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--chart-series-6)] transition-all duration-300"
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
  const { t } = useTranslation();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [pinnedX, setPinnedX] = useState<number | null>(null);

  const unit = translateUnitLabel(unitLabel, t);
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
    return <ChartEmpty message={t('charts.breakEven.empty')} />;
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
  const beBadgeX = beValid && beUnits !== null ? Math.min(width - pad.right - 108, Math.max(pad.left + 8, xScale(beUnits) - 48)) : 0;
  const beDotY = beValid ? yScale(beY) : 0;
  const beBadgeY = beDotY > pad.top + 40 ? beDotY - 32 : Math.min(pad.top + plotH - 22, beDotY + 14);

  return (
    <div className="space-y-2.5">
      <div dir="ltr">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none touch-pan-y cursor-crosshair"
          role="img"
          aria-label={t('charts.breakEven.ariaLabel')}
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
        {[0, 0.25, 0.5, 0.75, 1].map((tickPct) => {
          const tick = Math.round(maxY * tickPct);
          const y = yScale(tick);
          return (
            <g key={tickPct}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={tickPct === 0 ? 'var(--color-border-interactive)' : 'var(--color-border)'}
                strokeDasharray={tickPct === 0 ? undefined : '3 3'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-text-muted)"
                className="text-[10px] font-mono-num"
              >
                {formatCompactCurrencyAxis(tick)}
              </text>
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((tickPct) => {
          const u = Math.round(maxUnits * tickPct);
          return (
            <text
              key={tickPct}
              x={xScale(u)}
              y={height - 10}
              textAnchor="middle"
              fill="var(--color-text-muted)"
              className="text-[10px] font-mono-num"
            >
              {formatInteger(u)}
            </text>
          );
        })}

        {/* Total Cost Line */}
        <line
          x1={xScale(0)}
          y1={yScale(financials.monthlyFixedCost)}
          x2={xScale(maxUnits)}
          y2={yScale(maxCost)}
          stroke="var(--chart-series-4)"
          strokeWidth={2}
        />

        {/* Revenue Line */}
        <line
          x1={xScale(0)}
          y1={yScale(0)}
          x2={xScale(maxUnits)}
          y2={yScale(maxRev)}
          stroke="var(--chart-series-2)"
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
              x2={beBadgeX + 52}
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
              width={104}
              height={18}
              rx={4}
              fill="var(--color-surface-elevated)"
              stroke="var(--color-positive-border)"
              strokeWidth={1}
            />
            <text
              x={beBadgeX + 52}
              y={beBadgeY + 12}
              textAnchor="middle"
              fill="var(--color-positive)"
              className="text-[9.5px] font-mono-num font-semibold"
            >
              {t('charts.breakEven.badge', { units: beUnits, unit })}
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
              fill="var(--chart-series-2)"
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
              fill="var(--chart-series-4)"
              stroke="var(--color-surface-primary)"
              strokeWidth={1.5}
            />
          </g>
        )}
        </svg>
      </div>

      <div className="min-h-[36px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3.5 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--chart-series-2)]" />
            {t('charts.common.revenue')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--chart-series-4)]" />
            {t('charts.common.totalCosts')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--color-positive)]" />
            {t('charts.common.breakEven')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--chart-series-1)]" />
            {t('charts.common.activeVol')}
          </span>
        </div>

        {inspectedUnits !== null ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold">
              {t('charts.breakEven.unitsCount', { count: inspectedUnits, unit })}
            </span>
            <span>
              {t('charts.common.revShort')}{' '}
              {formatEGP(inspectedUnits * financials.effectiveSellingPrice)}
            </span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>
              {t('charts.common.opProfitShort')}{' '}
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
                {t('charts.common.clear')}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {t('charts.breakEven.hint')}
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
  const { t } = useTranslation();
  const { activeIdx, getPointerProps } = useChartIndexSelection();
  if (rows.length === 0) {
    return <ChartEmpty message={t('charts.sensitivity.empty')} />;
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
              t('charts.sensitivity.itemAria', {
                label: r.label,
                min: formatEGP(minBar, true),
                max: formatEGP(maxBar, true),
              })
            )}
            className={`w-full text-start space-y-1.5 rounded-[var(--radius-sm)] p-2 -mx-2 transition-colors cursor-pointer ${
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
                {t('charts.sensitivity.swing')}{' '}
                <span className="text-[var(--color-analytical)] font-semibold">
                  {formatEGP(r.profitSwing)}
                </span>
              </span>
            </div>
            <div
              dir="ltr"
              className="relative h-2.5 w-full rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden"
            >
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
                title={t('charts.sensitivity.baselineTitle', {
                  profit: formatEGP(baseProfit),
                })}
              />
            </div>
            <div
              dir="ltr"
              className="flex justify-between text-[10px] font-mono-num text-[var(--color-text-muted)]"
            >
              <span>
                {t('charts.common.lowShort')}: {formatEGP(minBar, true)}
              </span>
              <span>
                {t('charts.common.highShort')}: {formatEGP(maxBar, true)}
              </span>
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
  const { t } = useTranslation();
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  if (result.histogram.length === 0) {
    return <ChartEmpty message={t('charts.monteCarlo.empty')} />;
  }

  const maxCount = Math.max(1, ...result.histogram.map((b) => b.count));
  const activeBucket = activeIdx !== null ? result.histogram[activeIdx] : undefined;

  return (
    <div className="space-y-2.5">
      <div
        dir="ltr"
        className="h-44 flex items-end gap-1.5 pt-6 border-b border-[var(--color-border)]"
      >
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
                t('charts.monteCarlo.itemAria', {
                  min: formatEGP(bucket.minVal, true),
                  max: formatEGP(bucket.maxVal, true),
                  count: bucket.count,
                })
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
                {formatInteger(bucket.count)}
              </span>
              <div
                className="w-full rounded-t-[4px] transition-opacity duration-150"
                style={{
                  height: `${hPct}%`,
                  backgroundColor: bucket.isNegative
                    ? 'var(--color-danger)'
                    : 'var(--chart-series-3)',
                  opacity: dimmed ? 0.35 : isSelected ? 1 : 0.86,
                }}
              />
            </button>
          );
        })}
      </div>

      <div
        dir="ltr"
        className="flex justify-between text-[10px] font-mono-num text-[var(--color-text-muted)]"
      >
        {result.histogram.map((b, i) => (
          <span key={i} className="flex-1 text-center truncate">
            {formatCompactCurrencyAxis(b.minVal)}
          </span>
        ))}
      </div>

      <div className="min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {activeBucket ? (
          <>
            <span className="font-mono-num text-[var(--color-text-primary)]">
              {t('charts.monteCarlo.rangeText', {
                min: formatEGP(activeBucket.minVal, true),
                max: formatEGP(activeBucket.maxVal, true),
              })}
            </span>
            <span className="font-mono-num font-semibold text-[var(--color-accent)]">
              {t('charts.monteCarlo.trialsShare', {
                count: activeBucket.count,
                pct: ((activeBucket.count / Math.max(1, result.trials)) * 100).toFixed(1),
              })}
              {isPinned && (
                <button
                  type="button"
                  onClick={clearPinned}
                  className="ms-2 text-[10px] font-sans hover:underline cursor-pointer"
                >
                  {t('charts.common.clear')}
                </button>
              )}
            </span>
          </>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {t('charts.monteCarlo.hint')}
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
  const { t } = useTranslation();
  const { activeIdx, isPinned, clearPinned, getPointerProps } = useChartIndexSelection();
  const slice = projection.slice(0, horizon);
  if (slice.length === 0) {
    return <ChartEmpty message={t('charts.timeHorizon.empty')} />;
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
      <div dir="ltr">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none touch-pan-y"
          role="img"
          aria-label={t('charts.timeHorizon.ariaLabel')}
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
          {formatCompactCurrencyAxis(maxY)}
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
              stroke="var(--chart-series-2)"
              strokeWidth={2.2}
            />
            <path
              d={buildPath((p) => p.expenses)}
              fill="none"
              stroke="var(--chart-series-6)"
              strokeWidth={1.85}
              strokeDasharray="4 2"
            />
            <path
              d={buildPath((p) => p.cashBalance)}
              fill="none"
              stroke="var(--chart-series-1)"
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
          const monthLabel = formatMonthShort(p.month);

          return (
            <g
              key={p.month}
              className="cursor-pointer focus:outline-none"
              {...getPointerProps(
                i,
                t('charts.timeHorizon.itemAria', {
                  label: monthLabel,
                  revenue: formatEGP(p.revenue),
                  cash: formatEGP(p.cashBalance),
                })
              )}
            >
              {isSelected && (
                <>
                  <circle
                    cx={cx}
                    cy={yScale(p.revenue)}
                    r={3.5}
                    fill="var(--chart-series-2)"
                    stroke="var(--color-surface-primary)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={cx}
                    cy={yScale(p.expenses)}
                    r={3.5}
                    fill="var(--chart-series-6)"
                    stroke="var(--color-surface-primary)"
                    strokeWidth={1.5}
                  />
                </>
              )}
              <circle
                cx={cx}
                cy={yScale(p.cashBalance)}
                r={isSelected ? 5 : 3}
                fill="var(--chart-series-1)"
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
                  {monthLabel}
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
      </div>

      <div className="min-h-[36px] rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-4 text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--chart-series-2)]" />
            {t('charts.common.revenue')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--chart-series-6)]" />
            {t('charts.common.expenses')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[var(--chart-series-1)]" />
            {t('charts.common.endingCash')}
          </span>
        </div>

        {activePoint ? (
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[var(--color-text-primary)]">
            <span className="font-semibold text-[var(--color-accent)]">
              {formatMonthShort(activePoint.month)}
            </span>
            <span>
              {t('charts.common.revShort')} {formatEGP(activePoint.revenue)}
            </span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span>
              {t('charts.common.cashShort')} {formatEGP(activePoint.cashBalance)}
            </span>
            {isPinned && (
              <button
                type="button"
                onClick={clearPinned}
                className="text-[10px] font-sans font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                {t('charts.common.clear')}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {t('charts.timeHorizon.hint')}
          </span>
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
  const { t } = useTranslation();
  if (risks.length === 0) {
    return <ChartEmpty message={t('charts.riskMatrix.empty')} />;
  }

  const levels = [5, 4, 3, 2, 1];
  const impacts = [1, 2, 3, 4, 5];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-1.5 text-[10px]">
        <div className="flex items-center justify-end pe-1 text-[var(--color-text-muted)] font-medium">
          {t('charts.riskMatrix.corner')}
        </div>
        {impacts.map((imp) => (
          <div
            key={imp}
            className="text-center font-mono-num text-[var(--color-text-muted)] py-1"
          >
            {t('charts.riskMatrix.impactPrefix', { val: imp })}
          </div>
        ))}

        {levels.map((lik) => (
          <React.Fragment key={lik}>
            <div className="flex items-center justify-end pe-1.5 font-mono-num text-[var(--color-text-muted)]">
              {t('charts.riskMatrix.likelihoodPrefix', { val: lik })}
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
                      {getLocalizedRiskShortCode(m, t)}
                    </button>
                  ))}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        {t('charts.riskMatrix.legend')}
      </p>
    </div>
  );
};

/* 12. Mini Ascending Revenue Sparkline Bars */
export const MiniRevenueSparkBars: React.FC<{
  values: number[];
  className?: string;
}> = ({ values, className = '' }) => {
  const slice = values.slice(0, 8);
  if (slice.length === 0) return null;
  const max = Math.max(1, ...slice.map((v) => Math.abs(v)));

  return (
    <div
      dir="ltr"
      aria-hidden="true"
      className={`flex items-end gap-1 h-12 ${className}`}
    >
      {slice.map((v, idx) => {
        const pct = Math.max(18, Math.round((Math.max(0, v) / max) * 100));
        const isLast = idx === slice.length - 1;
        return (
          <div
            key={idx}
            className="flex-1 min-w-[5px] rounded-t-[3px] transition-all duration-300"
            style={{
              height: `${pct}%`,
              background: isLast
                ? 'linear-gradient(180deg, #FB719A 0%, #E11D5B 100%)'
                : `linear-gradient(180deg, rgba(251,113,154,${0.32 + idx * 0.08}) 0%, rgba(190,24,93,${0.22 + idx * 0.07}) 100%)`,
              boxShadow: isLast ? '0 0 12px rgba(225,29,91,0.55)' : undefined,
            }}
          />
        );
      })}
    </div>
  );
};

/* 13. Risk Score Semi-Circular Arc Gauge */
export const RiskScoreArcGauge: React.FC<{
  score: number;
  label?: string;
}> = ({ score, label }) => {
  const gradId = useId();
  const clamped = Math.max(0, Math.min(100, score));
  const r = 48;
  const circumference = Math.PI * r;
  const filled = (clamped / 100) * circumference;

  return (
    <div dir="ltr" className="relative w-32 h-[74px] flex items-end justify-center shrink-0">
      <svg viewBox="0 0 120 72" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--color-positive)" />
            <stop offset="55%" stopColor="var(--color-warning)" />
            <stop offset="100%" stopColor="var(--color-danger)" />
          </linearGradient>
        </defs>
        <path
          d="M 12 60 A 48 48 0 0 1 108 60"
          fill="none"
          stroke="var(--color-border-interactive)"
          strokeWidth={10}
          strokeLinecap="round"
        />
        <path
          d="M 12 60 A 48 48 0 0 1 108 60"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      {label && (
        <span className="absolute bottom-0 text-[10px] font-mono-num font-semibold text-[var(--color-text-muted)]">
          {label}
        </span>
      )}
    </div>
  );
};

/* 14. Six-Axis Category Risk Exposure Radar */
export const RiskCategoryRadarChart: React.FC<{
  risks: RiskItem[];
  selectedRiskId: string | null;
  onSelectRisk: (id: string) => void;
}> = ({ risks, selectedRiskId, onSelectRisk }) => {
  const { t } = useTranslation();
  if (risks.length === 0) {
    return <ChartEmpty message={t('charts.riskDist.empty')} />;
  }

  const cx = 140;
  const cy = 114;
  const maxR = 72;

  const pointAt = (idx: number, pct: number) => {
    const angle = (Math.PI * 2 * idx) / risks.length - Math.PI / 2;
    const r = (pct / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const polyPts = risks
    .map((r, i) => {
      const pct = Math.min(100, Math.max(12, Math.round((r.score / 25) * 100)));
      const pt = pointAt(i, pct);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  return (
    <div dir="ltr" className="flex flex-col items-center">
      <svg
        viewBox="0 0 280 232"
        className="w-full max-w-[280px] h-auto select-none touch-pan-y"
        role="img"
        aria-label={t('risk.radarTitle')}
      >
        {[25, 50, 75, 100].map((ring) => {
          const ringPts = risks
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

        {risks.map((r, i) => {
          const outer = pointAt(i, 100);
          const labelPt = pointAt(i, 126);
          const selected = selectedRiskId === r.id;
          const pct = Math.round((r.score / 25) * 100);
          return (
            <g key={r.id}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="var(--color-border-interactive)"
                strokeWidth={selected ? 1.5 : 1}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                fill={selected ? 'var(--color-accent-soft)' : 'var(--color-text-secondary)'}
                fontWeight={selected ? 700 : 500}
                className="text-[9px]"
              >
                {getLocalizedRiskShortCode(r, t)} ({pct}%)
              </text>
            </g>
          );
        })}

        <polygon
          points={polyPts}
          fill="var(--chart-series-1)"
          fillOpacity={0.22}
          stroke="var(--chart-series-1)"
          strokeWidth={2}
        />

        {risks.map((r, i) => {
          const pct = Math.min(100, Math.max(12, Math.round((r.score / 25) * 100)));
          const pt = pointAt(i, pct);
          const selected = selectedRiskId === r.id;
          const dotColor =
            r.score >= 16
              ? 'var(--color-danger)'
              : r.score >= 10
                ? 'var(--color-warning)'
                : 'var(--chart-series-2)';
          return (
            <g
              key={r.id}
              role="button"
              tabIndex={0}
              aria-label={`${r.category}: ${r.score}/25`}
              onClick={() => onSelectRisk(r.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectRisk(r.id);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={selected ? 5.5 : 3.75}
                fill={dotColor}
                stroke="var(--color-surface-primary)"
                strokeWidth={1.75}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* 15. Stylized Regional Market Network Pulse Map */
export const MarketPulseMap: React.FC<{
  competitorIntensity: number;
  demandShiftPct: number;
  newCompetitorEntry: boolean;
}> = ({ competitorIntensity, demandShiftPct, newCompetitorEntry }) => {
  const gradId = useId();
  const pulseR = 18 + Math.round((competitorIntensity / 100) * 26);

  const nodes = [
    { x: 185, y: 68, primary: true },
    { x: 132, y: 52, primary: false },
    { x: 242, y: 56, primary: false },
    { x: 148, y: 98, primary: false },
    { x: 230, y: 102, primary: false },
    { x: 88, y: 74, primary: false },
    { x: 294, y: 84, primary: false },
  ];

  return (
    <div dir="ltr" className="relative h-32 w-full rounded-[var(--radius-md)] overflow-hidden bg-gradient-to-br from-[#1C0711] via-[#12040A] to-[#0A0205] border border-[var(--color-border-interactive)]">
      <svg viewBox="0 0 380 130" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FB719A" stopOpacity="0.58" />
            <stop offset="55%" stopColor="#E11D5B" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#E11D5B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Coordinate grid lines */}
        {[32, 65, 98].map((y) => (
          <line
            key={`h-${y}`}
            x1={0}
            x2={380}
            y1={y}
            y2={y}
            stroke="rgba(251,113,154,0.08)"
            strokeDasharray="3 4"
          />
        ))}
        {[76, 152, 228, 304].map((x) => (
          <line
            key={`v-${x}`}
            x1={x}
            x2={x}
            y1={0}
            y2={130}
            stroke="rgba(251,113,154,0.08)"
            strokeDasharray="3 4"
          />
        ))}

        {/* Stylized region contour arcs */}
        <path
          d="M 40 92 Q 115 24 190 54 T 345 48"
          fill="none"
          stroke="rgba(251,113,154,0.16)"
          strokeWidth={1.2}
        />
        <path
          d="M 65 114 Q 170 52 255 86 T 360 105"
          fill="none"
          stroke="rgba(56,189,248,0.14)"
          strokeWidth={1}
        />

        {/* Network vectors from hub */}
        {nodes.slice(1).map((n, idx) => (
          <line
            key={idx}
            x1={nodes[0].x}
            y1={nodes[0].y}
            x2={n.x}
            y2={n.y}
            stroke={idx % 2 === 0 ? 'rgba(251,113,154,0.38)' : 'rgba(56,189,248,0.3)'}
            strokeWidth={1.1}
            strokeDasharray="3 3"
          />
        ))}

        {/* Epicenter glow */}
        <circle cx={nodes[0].x} cy={nodes[0].y} r={pulseR * 1.35} fill={`url(#${gradId})`} />
        <circle
          cx={nodes[0].x}
          cy={nodes[0].y}
          r={pulseR * 0.72}
          fill="none"
          stroke={demandShiftPct >= 0 ? 'rgba(52,211,153,0.45)' : 'rgba(245,158,11,0.5)'}
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Nodes */}
        {nodes.map((n, idx) => (
          <circle
            key={idx}
            cx={n.x}
            cy={n.y}
            r={n.primary ? 4.5 : 2.6}
            fill={
              n.primary
                ? '#FB719A'
                : newCompetitorEntry && idx === 2
                  ? '#EF4444'
                  : idx % 2 === 0
                    ? '#FBBF24'
                    : '#38BDF8'
            }
          />
        ))}
      </svg>
    </div>
  );
};
