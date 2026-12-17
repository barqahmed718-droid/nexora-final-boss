import type {
  BusinessPlan,
  CalculatedFinancials,
  OperatingVariables,
  RiskItem,
  ScenarioMode,
} from '../types/nexora';
import {
  calculateFinancials,
  deriveDynamicRiskMatrix,
  formatEGP,
  formatEGPDecimal,
  formatPercent,
} from '../engine/financialEngine';
import { saveReportFile } from '../lib/native';

export interface ExportSummaryPayload {
  plan: BusinessPlan;
  baselineFinancials: CalculatedFinancials;
  simulatedVariables?: OperatingVariables;
  simulatedFinancials?: CalculatedFinancials;
  scenarioMode?: ScenarioMode;
  riskItems?: RiskItem[];
  recommendations?: string[];
}

function makeFileSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'nexora-business-plan';
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const safe =
    trimmed.length > 0 && /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvRow(cells: Array<string | number>): string {
  return cells.map(escapeCsvCell).join(',');
}

function triggerFileDownload(blob: Blob, filename: string): void {
  // Works in the browser and inside the Android shell (see src/lib/native.ts).
  void saveReportFile(blob, filename);
}

export function exportFinancialSummaryCSV(payload: ExportSummaryPayload): void {
  const { plan, baselineFinancials } = payload;
  const simVars = payload.simulatedVariables ?? plan.baselineVariables;
  const simFin =
    payload.simulatedFinancials ??
    calculateFinancials(
      plan.availableCapital,
      plan.capitalAllocation,
      simVars
    );
  const risks = payload.riskItems ?? deriveDynamicRiskMatrix(plan, simVars, simFin);
  const modeLabel = payload.scenarioMode ?? 'baseline';
  const generatedAt = new Date().toISOString().slice(0, 10);

  const rows: string[] = [];

  rows.push(toCsvRow(['NEXORA — Executive Financial Plan & Simulation Report']));
  rows.push(toCsvRow(['Generated On', generatedAt]));
  rows.push(toCsvRow(['Business Name', plan.name]));
  rows.push(toCsvRow(['Industry / Type', `${plan.industry} (${plan.businessType})`]));
  rows.push(toCsvRow(['Location', plan.location]));
  rows.push(
    toCsvRow([
      'Model Classification',
      plan.isHypotheticalDemo
        ? 'Hypothetical Demo Model (Nova Coffee Lab)'
        : 'User Simulation Model',
    ])
  );
  rows.push(
    toCsvRow([
      'Data Limitations',
      'Deterministic outputs derived from editable assumptions; not verified market predictions.',
    ])
  );
  rows.push('');

  // 1. Capital Allocation
  rows.push(toCsvRow(['1. STARTUP CAPITAL ALLOCATION', 'Amount (EGP)', 'Share of Budget (%)']));
  const capEntries: Array<[string, number]> = [
    ['Equipment', plan.capitalAllocation.equipment],
    ['Initial Raw Materials', plan.capitalAllocation.rawMaterials],
    ['Setup Costs', plan.capitalAllocation.setupCosts],
    ['Operations Buffer', plan.capitalAllocation.operations],
    ['Launch Marketing', plan.capitalAllocation.marketing],
    ['Emergency Reserve', plan.capitalAllocation.emergencyReserve],
  ];
  for (const [label, amount] of capEntries) {
    const share =
      plan.availableCapital > 0
        ? Number(((amount / plan.availableCapital) * 100).toFixed(1))
        : 0;
    rows.push(toCsvRow([label, amount, share]));
  }
  rows.push(toCsvRow(['Total Startup Cost', baselineFinancials.totalStartupCost, '']));
  rows.push(toCsvRow(['Available Investable Capital', plan.availableCapital, '']));
  rows.push(toCsvRow(['Remaining Unallocated Buffer', baselineFinancials.remainingCapital, '']));
  rows.push('');

  // 2. Baseline vs Active Simulation Comparison
  rows.push(
    toCsvRow([
      '2. BASELINE VS. SIMULATION COMPARISON',
      'Baseline Plan',
      `Active Simulation (${modeLabel})`,
      'Delta',
    ])
  );

  const baseVars = plan.baselineVariables;
  const comparisonRows: Array<[string, number | string, number | string, number | string]> = [
    [
      `Effective Selling Price / ${plan.unitLabel} (EGP)`,
      Number(baselineFinancials.effectiveSellingPrice.toFixed(2)),
      Number(simFin.effectiveSellingPrice.toFixed(2)),
      Number((simFin.effectiveSellingPrice - baselineFinancials.effectiveSellingPrice).toFixed(2)),
    ],
    [
      `Effective Variable Cost / ${plan.unitLabel} (EGP)`,
      Number(baselineFinancials.effectiveUnitVariableCost.toFixed(2)),
      Number(simFin.effectiveUnitVariableCost.toFixed(2)),
      Number((simFin.effectiveUnitVariableCost - baselineFinancials.effectiveUnitVariableCost).toFixed(2)),
    ],
    [
      `Effective Sales Volume (${plan.unitLabel}s/mo)`,
      baselineFinancials.effectiveSalesVolume,
      simFin.effectiveSalesVolume,
      simFin.effectiveSalesVolume - baselineFinancials.effectiveSalesVolume,
    ],
    [
      'Labor Expenses (EGP/mo)',
      baseVars.laborExpenses,
      simVars.laborExpenses,
      simVars.laborExpenses - baseVars.laborExpenses,
    ],
    [
      'Rent Expenses (EGP/mo)',
      baseVars.rentExpenses,
      simVars.rentExpenses,
      simVars.rentExpenses - baseVars.rentExpenses,
    ],
    [
      'Utilities & Transport (EGP/mo)',
      baseVars.utilitiesExpenses + baseVars.transportationExpenses,
      simVars.utilitiesExpenses + simVars.transportationExpenses,
      simVars.utilitiesExpenses +
        simVars.transportationExpenses -
        (baseVars.utilitiesExpenses + baseVars.transportationExpenses),
    ],
    [
      'Marketing Budget (EGP/mo)',
      baseVars.monthlyMarketingBudget,
      simVars.monthlyMarketingBudget,
      simVars.monthlyMarketingBudget - baseVars.monthlyMarketingBudget,
    ],
    [
      'Monthly Revenue (EGP)',
      Math.round(baselineFinancials.monthlyRevenue),
      Math.round(simFin.monthlyRevenue),
      Math.round(simFin.monthlyRevenue - baselineFinancials.monthlyRevenue),
    ],
    [
      'Total Monthly Costs (EGP)',
      Math.round(baselineFinancials.totalMonthlyExpenses),
      Math.round(simFin.totalMonthlyExpenses),
      Math.round(simFin.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses),
    ],
    [
      'Gross Profit (EGP)',
      Math.round(baselineFinancials.grossProfit),
      Math.round(simFin.grossProfit),
      Math.round(simFin.grossProfit - baselineFinancials.grossProfit),
    ],
    [
      'Operating Profit (EGP)',
      Math.round(baselineFinancials.operatingProfit),
      Math.round(simFin.operatingProfit),
      Math.round(simFin.operatingProfit - baselineFinancials.operatingProfit),
    ],
    [
      'Applicable Taxes (EGP)',
      Math.round(baselineFinancials.applicableTaxes),
      Math.round(simFin.applicableTaxes),
      Math.round(simFin.applicableTaxes - baselineFinancials.applicableTaxes),
    ],
    [
      'Net Profit (EGP)',
      Math.round(baselineFinancials.netProfit),
      Math.round(simFin.netProfit),
      Math.round(simFin.netProfit - baselineFinancials.netProfit),
    ],
    [
      'Net Profit Margin (%)',
      Number(baselineFinancials.profitMarginPct.toFixed(1)),
      Number(simFin.profitMarginPct.toFixed(1)),
      Number((simFin.profitMarginPct - baselineFinancials.profitMarginPct).toFixed(1)),
    ],
    [
      `Break-Even Units (${plan.unitLabel}s/mo)`,
      baselineFinancials.breakEvenUnits ?? 'Unviable',
      simFin.breakEvenUnits ?? 'Unviable',
      baselineFinancials.breakEvenUnits !== null && simFin.breakEvenUnits !== null
        ? simFin.breakEvenUnits - baselineFinancials.breakEvenUnits
        : 'N/A',
    ],
    [
      'Overall Risk Score (0-100)',
      baselineFinancials.overallRiskScore,
      simFin.overallRiskScore,
      simFin.overallRiskScore - baselineFinancials.overallRiskScore,
    ],
  ];

  for (const r of comparisonRows) {
    rows.push(toCsvRow(r));
  }
  rows.push('');

  // 3. 12-Month Projection
  rows.push(
    toCsvRow([
      '3. 12-MONTH PROJECTION (ACTIVE SIMULATION)',
      'Units Sold',
      'Revenue (EGP)',
      'Total Expenses (EGP)',
      'Net Profit (EGP)',
      'Cash Balance (EGP)',
    ])
  );
  for (const pt of simFin.twelveMonthProjection) {
    rows.push(
      toCsvRow([
        `Month ${pt.month}`,
        pt.unitsSold,
        pt.revenue,
        pt.expenses,
        pt.monthlyNetProfit,
        pt.cashBalance,
      ])
    );
  }
  rows.push('');

  // 4. Risk Matrix
  rows.push(
    toCsvRow(['4. RISK INTELLIGENCE MATRIX', 'Risk Title', 'Likelihood (1-5)', 'Impact (1-5)', 'Score (1-25)'])
  );
  for (const rk of risks) {
    rows.push(toCsvRow([rk.category, rk.title, rk.likelihood, rk.impact, rk.score]));
  }
  rows.push('');

  // 5. Saved Scenarios
  if (plan.savedScenarios.length > 0) {
    rows.push(
      toCsvRow([
        '5. SAVED SCENARIOS',
        'Mode',
        'Monthly Revenue (EGP)',
        'Total Costs (EGP)',
        'Net Profit (EGP)',
        'Profit Margin (%)',
        'Break-Even Units',
        'Risk Score',
        'Notes',
      ])
    );
    for (const s of plan.savedScenarios) {
      rows.push(
        toCsvRow([
          s.name,
          s.mode,
          Math.round(s.financials.monthlyRevenue),
          Math.round(s.financials.totalMonthlyExpenses),
          Math.round(s.financials.netProfit),
          Number(s.financials.profitMarginPct.toFixed(1)),
          s.financials.breakEvenUnits ?? 'Unviable',
          s.financials.overallRiskScore,
          s.notes,
        ])
      );
    }
  }

  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `${makeFileSlug(plan.name)}-nexora-report.csv`);
}

export async function exportFinancialSummaryPDF(payload: ExportSummaryPayload): Promise<void> {
  const { plan, baselineFinancials } = payload;
  const simVars = payload.simulatedVariables ?? plan.baselineVariables;
  const simFin =
    payload.simulatedFinancials ??
    calculateFinancials(
      plan.availableCapital,
      plan.capitalAllocation,
      simVars
    );
  const risks = payload.riskItems ?? deriveDynamicRiskMatrix(plan, simVars, simFin);
  const modeLabel = payload.scenarioMode ?? 'baseline';
  const generatedAt = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 274) {
      doc.addPage();
      y = 18;
    }
  };

  // Midnight Navy Header
  doc.setFillColor(16, 21, 43);
  doc.rect(0, 0, pageW, 35, 'F');
  doc.setTextColor(247, 248, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('NEXORA — Executive Business & Simulation Report', margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(182, 166, 255);
  doc.text(
    `${plan.name}  |  ${plan.industry} (${plan.businessType})  |  ${plan.location}  |  ${generatedAt}`,
    margin,
    22
  );
  doc.setTextColor(53, 216, 242);
  doc.setFontSize(8.5);
  doc.text(
    plan.isHypotheticalDemo
      ? 'Hypothetical Demo Model — Deterministic simulation outputs, not verified market guarantees.'
      : 'User Simulation Model — Deterministic outputs from editable assumptions, not guarantees.',
    margin,
    29
  );

  y = 43;

  // 1. Executive Summary & Capital
  doc.setTextColor(16, 21, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Executive Summary & Business Model Overview', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const conceptLines = doc.splitTextToSize(plan.conceptSummary, contentW);
  doc.text(conceptLines, margin, y);
  y += conceptLines.length * 4.2 + 4;

  const kpis = [
    { label: 'Investable Capital', val: formatEGP(plan.availableCapital) },
    { label: 'Startup Outlay', val: formatEGP(baselineFinancials.totalStartupCost) },
    { label: 'Simulated Net Profit', val: formatEGP(simFin.netProfit, true) },
    { label: 'Risk Score', val: `${simFin.overallRiskScore}/100 (${simFin.riskLevel})` },
  ];
  const boxW = (contentW - 9) / 4;
  kpis.forEach((box, i) => {
    const bx = margin + i * (boxW + 3);
    doc.setFillColor(247, 248, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, boxW, 15, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.label, bx + 3, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(16, 21, 43);
    doc.text(box.val, bx + 3, y + 11.5);
  });
  y += 21;

  // 2. Capital Requirements
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text('2. Capital Requirements Breakdown', margin, y);
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text('Category', margin + 3, y + 4.5);
  doc.text('Allocation', margin + 120, y + 4.5, { align: 'right' });
  doc.text('Share', pageW - margin - 3, y + 4.5, { align: 'right' });
  y += 6.5;

  const capList: Array<[string, number]> = [
    ['Equipment', plan.capitalAllocation.equipment],
    ['Raw Materials (Initial)', plan.capitalAllocation.rawMaterials],
    ['Setup Costs', plan.capitalAllocation.setupCosts],
    ['Operations Buffer', plan.capitalAllocation.operations],
    ['Launch Marketing', plan.capitalAllocation.marketing],
    ['Emergency Reserve', plan.capitalAllocation.emergencyReserve],
  ];
  doc.setFont('helvetica', 'normal');
  capList.forEach(([label, val], idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    const share =
      plan.availableCapital > 0
        ? `${((val / plan.availableCapital) * 100).toFixed(1)}%`
        : '0.0%';
    doc.setTextColor(51, 65, 85);
    doc.text(label, margin + 3, y + 4.2);
    doc.text(formatEGP(val), margin + 120, y + 4.2, { align: 'right' });
    doc.text(share, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  y += 7;
  ensureSpace(80);

  // 3. Financial Comparison: Baseline vs Active Simulation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text(`3. Scenario Comparison — Baseline vs. ${modeLabel.toUpperCase()}`, margin, y);
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text('Metric', margin + 3, y + 4.5);
  doc.text('Baseline', margin + 106, y + 4.5, { align: 'right' });
  doc.text('Active Sim', margin + 144, y + 4.5, { align: 'right' });
  doc.text('Delta', pageW - margin - 3, y + 4.5, { align: 'right' });
  y += 6.5;

  const compRows: Array<[string, string, string, string]> = [
    [
      `Effective Price / ${plan.unitLabel}`,
      formatEGPDecimal(baselineFinancials.effectiveSellingPrice),
      formatEGPDecimal(simFin.effectiveSellingPrice),
      formatEGPDecimal(simFin.effectiveSellingPrice - baselineFinancials.effectiveSellingPrice),
    ],
    [
      `Effective Variable Cost / ${plan.unitLabel}`,
      formatEGPDecimal(baselineFinancials.effectiveUnitVariableCost),
      formatEGPDecimal(simFin.effectiveUnitVariableCost),
      formatEGPDecimal(
        simFin.effectiveUnitVariableCost - baselineFinancials.effectiveUnitVariableCost
      ),
    ],
    [
      `Units Sold (${plan.unitLabel}s/mo)`,
      String(baselineFinancials.effectiveSalesVolume),
      String(simFin.effectiveSalesVolume),
      String(simFin.effectiveSalesVolume - baselineFinancials.effectiveSalesVolume),
    ],
    [
      'Monthly Revenue',
      formatEGP(baselineFinancials.monthlyRevenue),
      formatEGP(simFin.monthlyRevenue),
      formatEGP(simFin.monthlyRevenue - baselineFinancials.monthlyRevenue, true),
    ],
    [
      'Total Monthly Costs',
      formatEGP(baselineFinancials.totalMonthlyExpenses),
      formatEGP(simFin.totalMonthlyExpenses),
      formatEGP(simFin.totalMonthlyExpenses - baselineFinancials.totalMonthlyExpenses, true),
    ],
    [
      'Gross Profit',
      formatEGP(baselineFinancials.grossProfit),
      formatEGP(simFin.grossProfit),
      formatEGP(simFin.grossProfit - baselineFinancials.grossProfit, true),
    ],
    [
      'Net Profit (After Tax)',
      formatEGP(baselineFinancials.netProfit, true),
      formatEGP(simFin.netProfit, true),
      formatEGP(simFin.netProfit - baselineFinancials.netProfit, true),
    ],
    [
      'Profit Margin (%)',
      formatPercent(baselineFinancials.profitMarginPct),
      formatPercent(simFin.profitMarginPct),
      formatPercent(simFin.profitMarginPct - baselineFinancials.profitMarginPct, true),
    ],
    [
      `Break-Even (${plan.unitLabel}s/mo)`,
      baselineFinancials.breakEvenUnits !== null
        ? String(baselineFinancials.breakEvenUnits)
        : 'Unviable',
      simFin.breakEvenUnits !== null ? String(simFin.breakEvenUnits) : 'Unviable',
      baselineFinancials.breakEvenUnits !== null && simFin.breakEvenUnits !== null
        ? String(simFin.breakEvenUnits - baselineFinancials.breakEvenUnits)
        : 'N/A',
    ],
  ];

  doc.setFont('helvetica', 'normal');
  compRows.forEach(([m, b, s, d], idx) => {
    ensureSpace(6);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(m, margin + 3, y + 4.2);
    doc.text(b, margin + 106, y + 4.2, { align: 'right' });
    doc.text(s, margin + 144, y + 4.2, { align: 'right' });
    doc.text(d, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  y += 7;
  ensureSpace(46);

  // 4. Risk Matrix Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 21, 43);
  doc.text('4. Risk Intelligence Matrix Summary', margin, y);
  y += 4.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8.5);
  doc.text('Risk Category', margin + 3, y + 4.5);
  doc.text('Key Exposure', margin + 52, y + 4.5);
  doc.text('Score', pageW - margin - 3, y + 4.5, { align: 'right' });
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  risks.forEach((rk, idx) => {
    ensureSpace(6);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 5.8, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(rk.category, margin + 3, y + 4.2);
    doc.text(rk.title.slice(0, 52), margin + 52, y + 4.2);
    doc.text(`${rk.score}/25`, pageW - margin - 3, y + 4.2, { align: 'right' });
    y += 5.8;
  });

  // 5. Saved Scenarios
  if (plan.savedScenarios.length > 0) {
    y += 7;
    ensureSpace(35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 21, 43);
    doc.text('5. Saved Scenarios Archive', margin, y);
    y += 4.5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 6.5, 'F');
    doc.setFontSize(8.5);
    doc.text('Scenario', margin + 3, y + 4.5);
    doc.text('Revenue', margin + 106, y + 4.5, { align: 'right' });
    doc.text('Net Profit', margin + 144, y + 4.5, { align: 'right' });
    doc.text('Break-Even', pageW - margin - 3, y + 4.5, { align: 'right' });
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    plan.savedScenarios.slice(0, 8).forEach((s, idx) => {
      ensureSpace(6);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentW, 5.8, 'F');
      }
      doc.setTextColor(30, 41, 59);
      doc.text(s.name.slice(0, 42), margin + 3, y + 4.2);
      doc.text(formatEGP(s.financials.monthlyRevenue), margin + 106, y + 4.2, {
        align: 'right',
      });
      doc.text(formatEGP(s.financials.netProfit, true), margin + 144, y + 4.2, {
        align: 'right',
      });
      doc.text(
        s.financials.breakEvenUnits !== null
          ? `${s.financials.breakEvenUnits} ${plan.unitLabel}s`
          : 'Unviable',
        pageW - margin - 3,
        y + 4.2,
        { align: 'right' }
      );
      y += 5.8;
    });
  }

  // Page footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, 283, pageW - margin, 283);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'NEXORA — Your Business. Before Reality. Figures reflect editable assumptions, not guaranteed market outcomes.',
      margin,
      288
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, 288, { align: 'right' });
  }

  await saveReportFile(
    doc.output('blob'),
    `${makeFileSlug(plan.name)}-nexora-report.pdf`
  );
}

