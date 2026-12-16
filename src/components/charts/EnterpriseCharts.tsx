import React, { useState } from 'react';
import type {
  CalculatedFinancials,
  CapitalAllocation,
  MonteCarloResult,
  MonthlyProjectionPoint,
  OperatingVariables,
  RiskItem,
  SavedScenario,
  SensitivityRow,
  TimeHorizonMonths,
} from '../../types/nexora';
import { formatEGP } from '../../engine/financialEngine';

/* 1. Revenue vs. Expenses Bar + Line Chart */
export const RevenueVsExpensesChart: React.FC<{
  projection: MonthlyProjectionPoint[];
}> = ({ projection }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = projection.slice(0, 12);
  const width = 560;
  const height = 210;
  const pad = { top: 16, right: 16, bottom: 28, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxY = Math.max(
    5000,
    ...points.flatMap((p) => [p.revenue, p.expenses])
  );
  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.max(6, slotW * 0.34);
  const yScale = (v: number) => pad.top + plotH - (v / maxY) * plotH;

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        {[0, 0.5, 1].map((t) => {
          const val = Math.round(maxY * t);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={yScale(val)}
                y2={yScale(val)}
                stroke="rgba(137,146,170,0.16)"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={yScale(val) + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {val >= 1000 ? `${Math.round(val / 1000)}k` : val}
              </text>
            </g>
          );
        })}

        {points.map((p, i) => {
          const cx = pad.left + i * slotW + slotW / 2;
          const revH = Math.max(2, plotH - (yScale(p.revenue) - pad.top));
          const expH = Math.max(2, plotH - (yScale(p.expenses) - pad.top));
          return (
            <g
              key={p.month}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={cx - barW - 1}
                y={yScale(p.revenue)}
                width={barW}
                height={revH}
                rx={2}
                fill="#35D8F2"
                opacity={hoverIdx === i ? 1 : 0.85}
                className="transition-all duration-200"
              />
              <rect
                x={cx + 1}
                y={yScale(p.expenses)}
                width={barW}
                height={expH}
                rx={2}
                fill="#7957FF"
                opacity={hoverIdx === i ? 1 : 0.78}
                className="transition-all duration-200"
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8992AA]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#35D8F2]" />
            Revenue
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7957FF]" />
            Total Expenses
          </span>
        </div>
        {hoverIdx !== null && points[hoverIdx] && (
          <span className="font-mono-num text-slate-800 dark:text-slate-200">
            {points[hoverIdx].label}: Rev {formatEGP(points[hoverIdx].revenue)} · Exp{' '}
            {formatEGP(points[hoverIdx].expenses)}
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
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = projection.slice(0, 12);
  const width = 560;
  const height = 210;
  const pad = { top: 16, right: 16, bottom: 28, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => p.monthlyNetProfit);
  const minY = Math.min(0, ...vals);
  const maxY = Math.max(1000, ...vals);
  const range = Math.max(1000, maxY - minY);

  const xScale = (i: number) =>
    pad.left + (i / Math.max(1, points.length - 1)) * plotW;
  const yScale = (v: number) =>
    pad.top + plotH - ((v - minY) / range) * plotH;

  const lineD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(p.monthlyNetProfit)}`)
    .join(' ');
  const areaD = `${lineD} L ${xScale(points.length - 1)} ${yScale(minY)} L ${xScale(0)} ${yScale(minY)} Z`;

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        <defs>
          <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#31C48D" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#31C48D" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={yScale(0)}
          y2={yScale(0)}
          stroke="rgba(137,146,170,0.3)"
          strokeDasharray="3 3"
        />
        <text
          x={pad.left - 8}
          y={yScale(maxY) + 4}
          textAnchor="end"
          className="fill-slate-400 text-[10px] font-mono"
        >
          {Math.round(maxY / 1000)}k
        </text>
        <text
          x={pad.left - 8}
          y={yScale(0) + 3}
          textAnchor="end"
          className="fill-slate-400 text-[10px] font-mono"
        >
          0
        </text>
        <path d={areaD} fill="url(#profitGrad)" />
        <path
          d={lineD}
          fill="none"
          stroke="#31C48D"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g
            key={p.month}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={xScale(i)}
              cy={yScale(p.monthlyNetProfit)}
              r={hoverIdx === i ? 5 : 3}
              fill={p.monthlyNetProfit >= 0 ? '#31C48D' : '#FF657A'}
              stroke="#10152B"
              strokeWidth={1.5}
            />
            <text
              x={xScale(i)}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8992AA]">
        <span>Monthly Net Profit Trajectory (Compounded Demand Growth)</span>
        {hoverIdx !== null && points[hoverIdx] && (
          <span className="font-mono-num text-slate-800 dark:text-slate-200">
            {points[hoverIdx].label}: {formatEGP(points[hoverIdx].monthlyNetProfit, true)}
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
  const segments = [
    { key: 'equipment', label: 'Equipment', value: allocation.equipment, color: '#7957FF' },
    { key: 'rawMaterials', label: 'Raw Materials', value: allocation.rawMaterials, color: '#35D8F2' },
    { key: 'setupCosts', label: 'Setup Costs', value: allocation.setupCosts, color: '#B6A6FF' },
    { key: 'operations', label: 'Operations', value: allocation.operations, color: '#6366F1' },
    { key: 'marketing', label: 'Marketing', value: allocation.marketing, color: '#F6B94A' },
    { key: 'emergencyReserve', label: 'Emergency Reserve', value: allocation.emergencyReserve, color: '#31C48D' },
  ];

  const total = Math.max(
    1,
    segments.reduce((s, item) => s + Math.max(0, item.value), 0)
  );
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
          <circle
            cx={80}
            cy={80}
            r={radius}
            fill="none"
            stroke="rgba(137,146,170,0.16)"
            strokeWidth={18}
          />
          {segments.map((seg) => {
            const pct = Math.max(0, seg.value) / total;
            const dash = pct * circumference;
            const offset = -cumulativePct * circumference;
            cumulativePct += pct;
            if (pct <= 0) return null;
            return (
              <circle
                key={seg.key}
                cx={80}
                cy={80}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={18}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-300"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-slate-500 dark:text-[#8992AA]">Allocated</span>
          <span className="text-xs font-bold font-mono-num text-slate-900 dark:text-white">
            {formatEGP(total)}
          </span>
          <span className="text-[10px] font-mono-num text-[#35D8F2]">
            {availableCapital > 0 ? `${Math.round((total / availableCapital) * 100)}%` : '0%'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        {segments.map((seg) => {
          const share = ((Math.max(0, seg.value) / total) * 100).toFixed(1);
          return (
            <div key={seg.key} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <span
                  className="h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span>{seg.label}</span>
              </span>
              <span className="font-mono-num text-slate-500 dark:text-[#8992AA]">
                {formatEGP(seg.value)} ({share}%)
              </span>
            </div>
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

  const cx = 130;
  const cy = 115;
  const maxR = 76;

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
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 260 230" className="w-full max-w-[260px] h-auto select-none">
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
              stroke="rgba(137,146,170,0.2)"
              strokeWidth={1}
            />
          );
        })}

        {axes.map((a, i) => {
          const outer = pointAt(i, 100);
          const labelPt = pointAt(i, 122);
          return (
            <g key={a.label}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(137,146,170,0.22)"
                strokeWidth={1}
              />
              <text
                x={labelPt.x}
                y={labelPt.y + 3}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-[#B6A6FF] text-[9.5px] font-medium"
              >
                {a.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(121, 87, 255, 0.28)"
          stroke="#35D8F2"
          strokeWidth={2}
        />

        {axes.map((a, i) => {
          const pt = pointAt(i, a.score);
          return (
            <circle
              key={a.label}
              cx={pt.x}
              cy={pt.y}
              r={3.5}
              fill="#35D8F2"
              stroke="#10152B"
              strokeWidth={1.5}
            />
          );
        })}
      </svg>
    </div>
  );
};

/* 5. Risk Distribution Chart */
export const RiskDistributionChart: React.FC<{ risks: RiskItem[] }> = ({
  risks,
}) => {
  return (
    <div className="space-y-3">
      {risks.map((r) => {
        const pct = (r.score / 25) * 100;
        const barColor =
          r.score >= 16 ? '#FF657A' : r.score >= 10 ? '#F6B94A' : '#31C48D';
        return (
          <div key={r.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                {r.category}
              </span>
              <span className="font-mono-num text-slate-500 dark:text-[#8992AA]">
                {r.score}/25
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#1B2246] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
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
  const maxVal = Math.max(
    1000,
    ...scenarios.flatMap((s) => [
      Math.abs(s.revenue),
      Math.abs(s.expenses),
      Math.abs(s.netProfit),
    ])
  );

  return (
    <div className="space-y-4">
      {scenarios.map((s) => (
        <div key={s.name} className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
              {s.name}
            </span>
            <div className="flex items-center gap-3 font-mono-num text-[11px]">
              <span className="text-[#35D8F2]">Rev: {formatEGP(s.revenue)}</span>
              <span className="text-[#7957FF]">Cost: {formatEGP(s.expenses)}</span>
              <span
                className={
                  s.netProfit >= 0 ? 'text-[#31C48D] font-semibold' : 'text-[#FF657A] font-semibold'
                }
              >
                Net: {formatEGP(s.netProfit, true)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1B2246] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#35D8F2] transition-all duration-300"
                style={{ width: `${Math.min(100, (s.revenue / maxVal) * 100)}%` }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1B2246] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#7957FF] transition-all duration-300"
                style={{ width: `${Math.min(100, (s.expenses / maxVal) * 100)}%` }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1B2246] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, (Math.abs(s.netProfit) / maxVal) * 100)}%`,
                  backgroundColor: s.netProfit >= 0 ? '#31C48D' : '#FF657A',
                }}
              />
            </div>
          </div>
        </div>
      ))}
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
  const width = 620;
  const height = 250;
  const pad = { top: 20, right: 24, bottom: 38, left: 60 };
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

  const xScale = (u: number) => pad.left + (u / maxUnits) * plotW;
  const yScale = (v: number) => pad.top + plotH - (v / maxY) * plotH;

  const beUnits = financials.breakEvenUnits;
  const beValid = beUnits !== null && beUnits <= maxUnits;
  const beY = beValid && beUnits !== null ? beUnits * financials.effectiveSellingPrice : 0;

  const hoveredUnits =
    hoverX !== null
      ? Math.max(
          0,
          Math.min(maxUnits, Math.round(((hoverX - pad.left) / plotW) * maxUnits))
        )
      : null;

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none overflow-visible"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          if (relX >= pad.left && relX <= width - pad.right) {
            setHoverX(relX);
          } else {
            setHoverX(null);
          }
        }}
        onMouseLeave={() => setHoverX(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const tick = Math.round(maxY * t);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={yScale(tick)}
                y2={yScale(tick)}
                stroke="rgba(137,146,170,0.14)"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={yScale(tick) + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {tick >= 1000 ? `${Math.round(tick / 1000)}k` : tick}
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
              y={height - 12}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono"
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
          stroke="#F6B94A"
          strokeWidth={2.2}
        />

        {/* Revenue Line */}
        <line
          x1={xScale(0)}
          y1={yScale(0)}
          x2={xScale(maxUnits)}
          y2={yScale(maxRev)}
          stroke="#35D8F2"
          strokeWidth={2.5}
        />

        {/* Active Volume Marker */}
        <line
          x1={xScale(financials.effectiveSalesVolume)}
          x2={xScale(financials.effectiveSalesVolume)}
          y1={pad.top}
          y2={pad.top + plotH}
          stroke="rgba(121,87,255,0.45)"
          strokeWidth={1.25}
        />
        <circle
          cx={xScale(financials.effectiveSalesVolume)}
          cy={yScale(financials.monthlyRevenue)}
          r={4.5}
          fill="#35D8F2"
          stroke="#10152B"
          strokeWidth={1.5}
        />

        {beValid && beUnits !== null && (
          <g>
            <circle
              cx={xScale(beUnits)}
              cy={yScale(beY)}
              r={5.5}
              fill="#31C48D"
              stroke="#10152B"
              strokeWidth={1.5}
            />
            <text
              x={Math.min(width - pad.right - 72, xScale(beUnits) + 8)}
              y={Math.max(pad.top + 14, yScale(beY) - 8)}
              className="fill-[#31C48D] text-[10px] font-mono font-semibold"
            >
              BE: {beUnits} {unitLabel}s
            </text>
          </g>
        )}

        {hoveredUnits !== null && (
          <line
            x1={xScale(hoveredUnits)}
            x2={xScale(hoveredUnits)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="rgba(247,248,252,0.3)"
          />
        )}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8992AA]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[#35D8F2]" />
            Revenue
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-[#F6B94A]" />
            Total Costs
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#31C48D]" />
            Break-Even
          </span>
        </div>
        {hoveredUnits !== null && (
          <span className="font-mono-num text-slate-800 dark:text-slate-200">
            At {hoveredUnits} {unitLabel}s: Rev{' '}
            {formatEGP(hoveredUnits * financials.effectiveSellingPrice)} · Op. Profit{' '}
            {formatEGP(
              hoveredUnits * financials.effectiveSellingPrice -
                (financials.monthlyFixedCost +
                  hoveredUnits * financials.effectiveUnitVariableCost),
              true
            )}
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
  const allVals = [baseProfit, ...rows.flatMap((r) => [r.lowNetProfit, r.highNetProfit])];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals, minV + 1000);
  const range = Math.max(1000, maxV - minV);
  const basePct = ((baseProfit - minV) / range) * 100;

  return (
    <div className="space-y-4">
      {rows.map((r) => {
        const minBar = Math.min(r.lowNetProfit, r.highNetProfit);
        const maxBar = Math.max(r.lowNetProfit, r.highNetProfit);
        const leftPct = ((minBar - minV) / range) * 100;
        const widthPct = Math.max(2, ((maxBar - minBar) / range) * 100);

        return (
          <div key={r.variableKey} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {r.label}{' '}
                <span className="text-slate-400 font-mono-num">({r.changeLabel})</span>
              </span>
              <span className="font-mono-num text-[11px] text-slate-500 dark:text-[#8992AA]">
                Range: {formatEGP(minBar, true)} to {formatEGP(maxBar, true)} · Swing{' '}
                <span className="text-[#35D8F2] font-semibold">
                  {formatEGP(r.profitSwing)}
                </span>
              </span>
            </div>
            <div className="relative h-3 w-full rounded-full bg-slate-200 dark:bg-[#1B2246]">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#FF657A] via-[#7957FF] to-[#31C48D]"
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              />
              <div
                className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-white dark:bg-[#F7F8FC]"
                style={{ left: `${basePct}%` }}
                title={`Baseline Profit: ${formatEGP(baseProfit)}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* 9. Monte Carlo Profit Distribution Histogram */
export const MonteCarloHistogramChart: React.FC<{
  result: MonteCarloResult;
}> = ({ result }) => {
  const maxCount = Math.max(1, ...result.histogram.map((b) => b.count));

  return (
    <div className="space-y-3">
      <div className="h-44 flex items-end gap-1.5 pt-4 border-b border-slate-200 dark:border-[#242B4D]">
        {result.histogram.map((bucket, idx) => {
          const hPct = Math.max(4, (bucket.count / maxCount) * 100);
          return (
            <div
              key={idx}
              className="flex-1 flex flex-col items-center justify-end h-full group"
              title={`${formatEGP(bucket.minVal, true)} to ${formatEGP(bucket.maxVal, true)}: ${bucket.count} trials`}
            >
              <span className="text-[10px] font-mono-num text-slate-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {bucket.count}
              </span>
              <div
                className={`w-full rounded-t-md transition-all duration-300 ${
                  bucket.isNegative
                    ? 'bg-[#FF657A]/80 group-hover:bg-[#FF657A]'
                    : 'bg-[#7957FF]/85 group-hover:bg-[#35D8F2]'
                }`}
                style={{ height: `${hPct}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] font-mono-num text-slate-500 dark:text-[#8992AA]">
        {result.histogram.map((b, i) => (
          <span key={i} className="flex-1 text-center truncate">
            {b.bucketLabel}
          </span>
        ))}
      </div>
    </div>
  );
};

/* 10. Time-Based Simulation Cash & Revenue Chart (1M - 24M) */
export const TimeHorizonChart: React.FC<{
  projection: MonthlyProjectionPoint[];
  horizon: TimeHorizonMonths;
}> = ({ projection, horizon }) => {
  const slice = projection.slice(0, horizon);
  const width = 620;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 28, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = [
    0,
    ...slice.flatMap((p) => [p.revenue, p.expenses, p.cashBalance]),
  ];
  const minY = Math.min(...allVals);
  const maxY = Math.max(1000, ...allVals);
  const range = Math.max(1000, maxY - minY);

  const xScale = (i: number) =>
    slice.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (slice.length - 1)) * plotW;
  const yScale = (v: number) => pad.top + plotH - ((v - minY) / range) * plotH;

  const buildPath = (getter: (p: MonthlyProjectionPoint) => number) =>
    slice
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(getter(p))}`)
      .join(' ');

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={yScale(0)}
          y2={yScale(0)}
          stroke="rgba(137,146,170,0.28)"
          strokeDasharray="3 3"
        />
        <text
          x={pad.left - 8}
          y={yScale(maxY) + 4}
          textAnchor="end"
          className="fill-slate-400 text-[10px] font-mono"
        >
          {Math.round(maxY / 1000)}k
        </text>
        <text
          x={pad.left - 8}
          y={yScale(0) + 3}
          textAnchor="end"
          className="fill-slate-400 text-[10px] font-mono"
        >
          0
        </text>

        {slice.length > 1 && (
          <>
            <path d={buildPath((p) => p.revenue)} fill="none" stroke="#35D8F2" strokeWidth={2.2} />
            <path d={buildPath((p) => p.expenses)} fill="none" stroke="#F6B94A" strokeWidth={2} />
            <path d={buildPath((p) => p.cashBalance)} fill="none" stroke="#7957FF" strokeWidth={2.5} />
          </>
        )}

        {slice.map((p, i) => {
          const showLabel = slice.length <= 12 || i % 2 === 0 || i === slice.length - 1;
          return (
            <g key={p.month}>
              <circle cx={xScale(i)} cy={yScale(p.cashBalance)} r={3} fill="#7957FF" />
              {showLabel && (
                <text
                  x={xScale(i)}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-[#8992AA]">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-[#35D8F2]" />
          Monthly Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-[#F6B94A]" />
          Monthly Expenses
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-[#7957FF]" />
          Ending Cash Balance
        </span>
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
  const levels = [5, 4, 3, 2, 1];
  const impacts = [1, 2, 3, 4, 5];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-1.5 text-[10px]">
        <div className="flex items-center justify-end pr-1 text-slate-400 font-medium">
          L \ I
        </div>
        {impacts.map((imp) => (
          <div key={imp} className="text-center font-mono text-slate-400 py-1">
            I:{imp}
          </div>
        ))}

        {levels.map((lik) => (
          <React.Fragment key={lik}>
            <div className="flex items-center justify-end pr-1.5 font-mono text-slate-400">
              L:{lik}
            </div>
            {impacts.map((imp) => {
              const cellScore = lik * imp;
              const matches = risks.filter(
                (r) => r.likelihood === lik && r.impact === imp
              );
              const bgClass =
                cellScore >= 16
                  ? 'bg-[#FF657A]/25 border-[#FF657A]/40'
                  : cellScore >= 9
                    ? 'bg-[#F6B94A]/20 border-[#F6B94A]/35'
                    : 'bg-[#31C48D]/15 border-[#31C48D]/30';

              return (
                <div
                  key={`${lik}-${imp}`}
                  className={`min-h-[42px] rounded-md border p-1 flex flex-wrap items-center justify-center gap-1 ${bgClass}`}
                >
                  {matches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectRisk(m.id)}
                      title={`${m.category}: ${m.title} (${m.score}/25)`}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-transform ${
                        selectedRiskId === m.id
                          ? 'bg-white text-slate-900 scale-105 shadow-sm'
                          : 'bg-[#10152B] text-white hover:scale-105'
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
      <p className="text-[11px] text-slate-500 dark:text-[#8992AA]">
        Likelihood (L) vs. Impact (I) matrix. Click any plotted risk tag to inspect mitigations.
      </p>
    </div>
  );
};

