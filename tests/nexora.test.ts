import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  applyMarketConditionsToVariables,
  applyRiskMatrixToFinancials,
  applyScenarioPreset,
  calculateFinancials,
  computeCompositeRiskScore,
  computeSensitivityAnalysis,
  deriveDynamicRiskMatrix,
  isValidV2Plan,
  runMonteCarloSimulation,
  sanitizeRestoredPlan,
  scaleFinancialsForPeriod,
} from '../src/engine/financialEngine';
import {
  createDemoCoffeeShopPlan,
  DEFAULT_MARKET_CONDITIONS,
  DEFAULT_MONTE_CARLO_CONFIG,
  DEFAULT_SETTINGS,
  FALLBACK_DEMO_OPPORTUNITIES,
} from '../src/data/demoData';
import { normalizeDiscoverResponse } from '../src/lib/discoverNormalizer';
import { buildCompactAdvisorPayload, normalizeApiBaseUrl } from '../src/lib/aiApi';
import i18next from 'i18next';
import { opportunityToDraft } from '../src/utils/opportunityDraft';
import { isAllowedOrigin } from '../worker/src/cors';
import { enCommon } from '../src/locales/en/common';
import { arCommon } from '../src/locales/ar/common';
import { enViewsA } from '../src/locales/en/viewsA';
import { arViewsA } from '../src/locales/ar/viewsA';
import { enViewsB } from '../src/locales/en/viewsB';
import { arViewsB } from '../src/locales/ar/viewsB';
import { enCharts } from '../src/locales/en/charts';
import { arCharts } from '../src/locales/ar/charts';
import {
  changeAppLanguage,
  formatCurrency,
  getCurrencyCode,
  initI18n,
  setFormatPreferences,
  translateUnitLabel,
} from '../src/i18n';
import {
  LEGACY_NEXORA_STORAGE_KEYS,
  NISTER_STORAGE_KEYS,
  cloneBusinessWithState,
  createBusinessPlanFromSetup,
  createFreshDemoSlice,
  sanitizeWorkspaceStore,
  workspaceRepository,
} from '../src/services/workspaceRepository';
import { buildFinancialSummaryCSVContent } from '../src/utils/exportSummary';
import {
  ALL_TRACKED_FIELD_KEYS,
  confirmFieldsInProvenance,
  createBlankCapitalAllocation,
  createBlankOperatingVariables,
  createUniformProvenanceMap,
  makeFieldRecord,
} from '../src/services/provenance';

function flattenKeys(obj: unknown, prefix = ''): string[] {
  if (Array.isArray(obj)) {
    return [`${prefix}:array(${obj.length})`];
  }
  if (obj && typeof obj === 'object') {
    const keys: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      keys.push(...flattenKeys(v, next));
    }
    return keys.sort();
  }
  return [prefix];
}

test('Financial formulas reconcile revenue, operating costs, taxes, outflows, and net profit cleanly', () => {
  const plan = createDemoCoffeeShopPlan();
  const fin = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables
  );

  assert.equal(Math.round(fin.monthlyRevenue), 45315);
  assert.equal(Math.round(fin.totalMonthlyExpenses), 32609);
  assert.equal(Math.round(fin.operatingProfit), 12706);
  assert.equal(Math.round(fin.applicableTaxes), 1779);
  assert.equal(Math.round(fin.totalMonthlyOutflows), 34388);
  assert.equal(Math.round(fin.netProfit), 10928);

  // Exact continuous identities
  assert.ok(Math.abs(fin.monthlyRevenue - fin.monthlyVariableCost - fin.grossProfit) < 1e-9);
  assert.ok(Math.abs(fin.monthlyRevenue - fin.totalMonthlyExpenses - fin.operatingProfit) < 1e-9);
  assert.ok(Math.abs(fin.operatingProfit - fin.applicableTaxes - fin.netProfit) < 1e-9);
  assert.ok(Math.abs(fin.totalMonthlyExpenses + fin.applicableTaxes - fin.totalMonthlyOutflows) < 1e-9);
  assert.ok(Math.abs(fin.monthlyRevenue - fin.totalMonthlyOutflows - fin.netProfit) < 1e-9);

  // Zero tax when operating profit is negative
  const lossFin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, {
    ...plan.baselineVariables,
    monthlySalesVolume: 200,
  });
  assert.ok(lossFin.operatingProfit < 0);
  assert.equal(lossFin.applicableTaxes, 0);
  assert.equal(lossFin.totalMonthlyOutflows, lossFin.totalMonthlyExpenses);
  assert.equal(lossFin.netProfit, lossFin.operatingProfit);

  // Scaling across periods preserves outflow identity
  const annual = scaleFinancialsForPeriod(fin, 'annual');
  assert.equal(annual.multiplier, 12);
  assert.ok(Math.abs(annual.revenue - annual.totalOutflows - annual.netProfit) < 1e-6);
});

test('Break-even calculations handle baseline (392), stressed price (930), capacity caps, and unviable margin', () => {
  const plan = createDemoCoffeeShopPlan();
  const baseFin = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables
  );
  assert.equal(baseFin.breakEvenUnits, 392);
  assert.equal(baseFin.breakEvenStatus, 'Profitable');

  const stressedFin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, {
    ...plan.baselineVariables,
    sellingPrice: 42,
  });
  assert.equal(stressedFin.breakEvenUnits, 930);
  assert.equal(stressedFin.breakEvenStatus, 'Operating Loss');

  const unviableFin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, {
    ...plan.baselineVariables,
    sellingPrice: 20,
  });
  assert.equal(unviableFin.breakEvenUnits, null);
  assert.equal(unviableFin.breakEvenRevenue, null);
  assert.equal(unviableFin.breakEvenStatus, 'Unviable Unit Margin');

  const cappedFin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, {
    ...plan.baselineVariables,
    monthlySalesVolume: 2000,
  });
  assert.equal(cappedFin.isCapacityConstrained, true);
  assert.equal(cappedFin.effectiveSalesVolume, cappedFin.effectiveCapacity);
});

test('Capital allocation separates upfront outlays, retained cash reserves, unallocated buffer, and opening cash', () => {
  const plan = createDemoCoffeeShopPlan();
  const fin = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables
  );

  assert.equal(fin.upfrontOutlays, 37000);
  assert.equal(fin.retainedCashReserves, 9500);
  assert.equal(fin.totalStartupCost, 46500);
  assert.equal(fin.remainingCapital, 3500);
  assert.equal(fin.unallocatedCapital, 3500);
  assert.equal(fin.openingCash, 13000);
  assert.equal(fin.isOverBudget, false);
  assert.equal(fin.upfrontOutlays + fin.openingCash, plan.availableCapital);

  // Over-budget plan check
  const overFin = calculateFinancials(30000, plan.capitalAllocation, plan.baselineVariables);
  assert.equal(overFin.isOverBudget, true);
  assert.equal(overFin.remainingCapital, -16500);
  assert.equal(overFin.openingCash, 0);
});

test('Scenario switching, sensitivity analysis, and Monte Carlo simulation behave deterministically', () => {
  const plan = createDemoCoffeeShopPlan();
  const opt = applyScenarioPreset(plan.baselineVariables, 'optimistic', DEFAULT_SETTINGS);
  const real = applyScenarioPreset(plan.baselineVariables, 'realistic', DEFAULT_SETTINGS);
  const pess = applyScenarioPreset(plan.baselineVariables, 'pessimistic', DEFAULT_SETTINGS);

  const fOpt = calculateFinancials(plan.availableCapital, plan.capitalAllocation, opt);
  const fReal = calculateFinancials(plan.availableCapital, plan.capitalAllocation, real);
  const fPess = calculateFinancials(plan.availableCapital, plan.capitalAllocation, pess);

  assert.ok(fOpt.netProfit > fReal.netProfit);
  assert.ok(fReal.netProfit > fPess.netProfit);

  const sens = computeSensitivityAnalysis(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables,
    plan.unitLabel
  );
  assert.equal(sens.length, 6);
  assert.ok(sens[0].profitSwing >= sens[1].profitSwing);

  const mc1 = runMonteCarloSimulation(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables,
    DEFAULT_MONTE_CARLO_CONFIG
  );
  const mc2 = runMonteCarloSimulation(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables,
    DEFAULT_MONTE_CARLO_CONFIG
  );
  assert.deepEqual(mc1, mc2);
  assert.ok(mc1.p10Profit <= mc1.medianProfit && mc1.medianProfit <= mc1.p90Profit);
});

test('Unified risk engine produces identical scores across calculateFinancials, deriveDynamicRiskMatrix, and overrides', () => {
  const plan = createDemoCoffeeShopPlan();
  const variants = [
    plan.baselineVariables,
    applyScenarioPreset(plan.baselineVariables, 'optimistic'),
    applyScenarioPreset(plan.baselineVariables, 'realistic'),
    applyScenarioPreset(plan.baselineVariables, 'pessimistic'),
    { ...plan.baselineVariables, sellingPrice: 42 },
  ];

  for (const vars of variants) {
    const fin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, vars);
    const matrix = deriveDynamicRiskMatrix(plan, vars, fin);
    const compositeFromMatrix = computeCompositeRiskScore(matrix.map((m) => m.score));
    const applied = applyRiskMatrixToFinancials(fin, matrix);

    assert.equal(fin.overallRiskScore, compositeFromMatrix);
    assert.equal(applied.overallRiskScore, fin.overallRiskScore);
    assert.equal(applied.riskLevel, fin.riskLevel);
  }

  // Override propagation test
  const baseFin = calculateFinancials(
    plan.availableCapital,
    plan.capitalAllocation,
    plan.baselineVariables
  );
  const matrix = deriveDynamicRiskMatrix(plan, plan.baselineVariables, baseFin);
  const overriddenMatrix = matrix.map((r, i) =>
    i < 3 ? { ...r, likelihood: 5, impact: 5, score: 25 } : r
  );
  const overriddenFin = applyRiskMatrixToFinancials(baseFin, overriddenMatrix);
  assert.ok(overriddenFin.overallRiskScore > baseFin.overallRiskScore);
  assert.equal(overriddenFin.overallRiskScore, 62);
  assert.equal(overriddenFin.riskLevel, 'Elevated');

  // Cross-screen active scenario sync (stressed low price 42 -> break-even 930 cups)
  const lowPriceVars = { ...plan.baselineVariables, sellingPrice: 42 };
  const lowFin = calculateFinancials(plan.availableCapital, plan.capitalAllocation, lowPriceVars);
  const lowMatrix = deriveDynamicRiskMatrix(plan, lowPriceVars, lowFin);
  const lowSynced = applyRiskMatrixToFinancials(lowFin, lowMatrix);
  const advisorPayload = buildCompactAdvisorPayload({
    question: 'Break-even?',
    history: [],
    activePlan: plan,
    activeVariables: lowPriceVars,
    calculatedFinancials: lowSynced,
    baselineFinancials: baseFin,
    scenarioLabel: 'custom',
    riskItems: lowMatrix,
    isRiskOverridden: false,
  });
  assert.equal(advisorPayload.calculatedFinancials.breakEvenUnits, 930);
  assert.equal(advisorPayload.calculatedFinancials.overallRiskScore, lowSynced.overallRiskScore);
});

test('Persistence validation and workspace recovery filter corrupted plans and recalculate stale scenarios', () => {
  const demo = createDemoCoffeeShopPlan();
  assert.equal(isValidV2Plan(demo), true);
  assert.equal(isValidV2Plan(null), false);
  assert.equal(isValidV2Plan({ id: 'x', name: 'y' }), false);

  const stalePlan = {
    ...demo,
    savedScenarios: [
      {
        ...demo.savedScenarios[0],
        financials: {
          ...demo.savedScenarios[0].financials,
          overallRiskScore: 99,
          totalMonthlyOutflows: 0,
        },
      },
    ],
  };
  const sanitized = sanitizeRestoredPlan(stalePlan);
  assert.equal(sanitized.savedScenarios[0].financials.overallRiskScore, 24);
  assert.equal(Math.round(sanitized.savedScenarios[0].financials.totalMonthlyOutflows), 34388);
});

function normalizePluralKey(k: string): string {
  return k.replace(/_(zero|one|two|few|many|other)$/, '_PLURAL');
}

function uniqueBaseKeys(obj: unknown): string[] {
  return Array.from(new Set(flattenKeys(obj).map(normalizePluralKey))).sort();
}

test('Localization keysets match identically between English and Arabic, and Discover drafts localize cleanly', async () => {
  await initI18n();
  await changeAppLanguage('ar');
  assert.deepEqual(uniqueBaseKeys(enCommon), uniqueBaseKeys(arCommon));
  assert.deepEqual(uniqueBaseKeys(enViewsA), uniqueBaseKeys(arViewsA));
  assert.deepEqual(uniqueBaseKeys(enViewsB), uniqueBaseKeys(arViewsB));
  assert.deepEqual(uniqueBaseKeys(enCharts), uniqueBaseKeys(arCharts));

  assert.equal(translateUnitLabel('cup', i18next.t.bind(i18next)), 'كوب');

  const arDraft = opportunityToDraft(
    FALLBACK_DEMO_OPPORTUNITIES[0],
    50000,
    DEFAULT_SETTINGS,
    i18next.t.bind(i18next)
  );
  assert.ok(!arDraft.operationsMeta?.operatingSchedule.includes('Daily operating schedule'));
  assert.ok(!arDraft.operationsMeta?.targetCustomer.includes('Local physical'));

  await changeAppLanguage('en');
});

test('Sample opportunities align with engine profit, Discover normalizer prevents math drift, and Advisor payload stays compact', () => {
  for (const opp of FALLBACK_DEMO_OPPORTUNITIES) {
    const draft = opportunityToDraft(opp, opp.estimatedStartupCapital, DEFAULT_SETTINGS);
    const fin = calculateFinancials(
      draft.availableCapital!,
      draft.capitalAllocation!,
      draft.baselineVariables!
    );
    assert.equal(Math.round(fin.netProfit), opp.modeledMonthlyProfit);
  }

  const normalized = normalizeDiscoverResponse({
    methodologySummary: 'Test summary',
    opportunities: [
      {
        id: 'ai-1',
        title: 'AI Craft Bakery',
        sector: 'Food',
        businessType: 'Physical',
        unitLabel: 'loaf',
        estimatedStartupCapital: 40000,
        estimatedMonthlyOperatingCost: 999999,
        modeledMonthlyProfit: 999999, // Hallucinated AI profit must be overridden by deterministic math
        costCategories: {
          equipment: 15000,
          rawMaterials: 7000,
          setupCosts: 6000,
          operations: 5000,
          marketing: 3000,
          emergencyReserve: 4000,
        },
        revenueAssumptions: {
          sellingPrice: 100,
          unitRawMaterialCost: 40,
          monthlySalesVolume: 300,
          monthlyMarketingBudget: 2000,
          laborExpenses: 5000,
          rentExpenses: 4000,
          utilitiesExpenses: 1000,
          transportationExpenses: 1000,
          productionCapacity: 500,
          rationale: '10/day',
        },
      },
    ],
  });
  assert.equal(normalized.opportunities[0].estimatedMonthlyOperatingCost, 13000);
  assert.notEqual(normalized.opportunities[0].modeledMonthlyProfit, 999999);
  assert.equal(normalized.opportunities[0].modeledMonthlyProfit, 3990);

  // Advisor compact payload & URL validation + Worker CORS
  const demo = createDemoCoffeeShopPlan();
  const baseFin = calculateFinancials(
    demo.availableCapital,
    demo.capitalAllocation,
    demo.baselineVariables
  );
  const risks = deriveDynamicRiskMatrix(demo, demo.baselineVariables, baseFin);
  const payload = buildCompactAdvisorPayload({
    question: 'Explain tax and cash buffer.',
    history: [],
    activePlan: demo,
    activeVariables: demo.baselineVariables,
    calculatedFinancials: baseFin,
    baselineFinancials: baseFin,
    scenarioLabel: 'baseline',
    riskItems: risks,
    isRiskOverridden: true,
  });
  assert.equal('twelveMonthProjection' in payload.calculatedFinancials, false);
  assert.equal(payload.isRiskOverridden, true);
  assert.equal(Math.round(payload.calculatedFinancials.totalMonthlyOutflows), 34388);
  assert.equal(payload.calculatedFinancials.upfrontOutlays, 37000);

  assert.equal(
    normalizeApiBaseUrl('https://nexora-ai-backend.barqahmed718.workers.dev/'),
    'https://nexora-ai-backend.barqahmed718.workers.dev'
  );
  assert.throws(() => normalizeApiBaseUrl('ftp://bad-protocol.example.com'));

  const mockEnv = { APP_URL: '', CORS_ALLOWED_ORIGINS: '' };
  assert.equal(
    isAllowedOrigin('capacitor://localhost', mockEnv, 'https://nexora-ai-backend.barqahmed718.workers.dev'),
    true
  );
  assert.equal(
    isAllowedOrigin('http://localhost:5173', mockEnv, 'https://nexora-ai-backend.barqahmed718.workers.dev'),
    true
  );
  assert.equal(
    isAllowedOrigin('https://evil.example.com', mockEnv, 'https://nexora-ai-backend.barqahmed718.workers.dev'),
    false
  );
});

function withMemoryLocalStorage(run: (storage: Record<string, string>) => void): void {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const backing: Record<string, string> = {};
  const mockStorage: Storage = {
    get length() {
      return Object.keys(backing).length;
    },
    clear() {
      for (const k of Object.keys(backing)) delete backing[k];
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(backing, key) ? backing[key] : null;
    },
    key(index: number) {
      return Object.keys(backing)[index] ?? null;
    },
    removeItem(key: string) {
      delete backing[key];
    },
    setItem(key: string, value: string) {
      backing[key] = String(value);
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  try {
    run(backing);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  }
}

test('Fresh install onboarding and legacy v2 migration keep personal workspace free of demo contamination', () => {
  withMemoryLocalStorage((backing) => {
    // 1. Clean fresh install -> incomplete onboarding, 0 personal businesses, clean founder defaults
    const fresh = workspaceRepository.loadStore();
    assert.equal(fresh.schemaVersion, 3);
    assert.equal(fresh.workspaceMode, 'personal');
    assert.equal(fresh.onboarding.completed, false);
    assert.equal(fresh.personal.plans.length, 0);
    assert.equal(fresh.personal.activePlanId, null);
    assert.equal(fresh.personal.settings.founderName, '');
    assert.equal(fresh.demo.plans.length, 1);
    assert.equal(fresh.demo.plans[0].id, 'demo-nova-coffee-lab');

    // 2. Legacy v2 with untouched default demo -> still opens cleanly into onboarding without demo business
    for (const k of Object.keys(backing)) delete backing[k];
    const demoPlan = createDemoCoffeeShopPlan();
    backing[LEGACY_NEXORA_STORAGE_KEYS.plans] = JSON.stringify([demoPlan]);
    backing[LEGACY_NEXORA_STORAGE_KEYS.settings] = JSON.stringify(DEFAULT_SETTINGS);
    backing[LEGACY_NEXORA_STORAGE_KEYS.activePlanId] = demoPlan.id;

    const migratedUntouched = workspaceRepository.loadStore();
    assert.equal(migratedUntouched.onboarding.completed, false);
    assert.equal(migratedUntouched.personal.plans.length, 0);
    assert.equal(migratedUntouched.demo.plans[0].id, 'demo-nova-coffee-lab');

    // 3. Legacy v2 with a real user custom business + demo plan -> migrates ONLY user business & completes onboarding
    for (const k of Object.keys(backing)) delete backing[k];
    const customPlan = createBusinessPlanFromSetup({
      id: 'user-bakery-1',
      name: 'Apex Artisan Bakery',
      industry: 'Food & Beverage',
      businessType: 'Physical',
      country: 'Saudi Arabia',
      city: 'Riyadh',
      currency: 'SAR',
      availableCapital: 120000,
    });
    backing[LEGACY_NEXORA_STORAGE_KEYS.plans] = JSON.stringify([demoPlan, customPlan]);
    backing[LEGACY_NEXORA_STORAGE_KEYS.settings] = JSON.stringify({
      ...DEFAULT_SETTINGS,
      founderName: 'Tariq Al-Mansoor',
      preferredCurrency: 'SAR',
    });
    backing[LEGACY_NEXORA_STORAGE_KEYS.activePlanId] = customPlan.id;

    const migratedUser = workspaceRepository.loadStore();
    assert.equal(migratedUser.onboarding.completed, true);
    assert.equal(migratedUser.personal.settings.founderName, 'Tariq Al-Mansoor');
    assert.equal(migratedUser.personal.settings.preferredCurrency, 'SAR');
    assert.equal(migratedUser.personal.plans.length, 1);
    assert.equal(migratedUser.personal.plans[0].id, 'user-bakery-1');
    assert.equal(migratedUser.personal.activePlanId, 'user-bakery-1');
    assert.ok(migratedUser.personal.businessStates['user-bakery-1']);
  });
});

test('Multi-business runtime isolation and cloning prevent cross-business data leaks', () => {
  const bizA = createBusinessPlanFromSetup({
    id: 'biz-a',
    name: 'Cloud Studio',
    industry: 'SaaS / Technology',
    category: 'B2B Productivity',
    businessType: 'Online',
    stage: 'Operating',
    currency: 'USD',
    availableCapital: 80000,
  });
  const bizB = createBusinessPlanFromSetup({
    id: 'biz-b',
    name: 'Riyadh Roastery',
    industry: 'Food & Beverage',
    category: 'Specialty Coffee',
    businessType: 'Physical',
    stage: 'Startup',
    currency: 'SAR',
    availableCapital: 150000,
  });

  const store = sanitizeWorkspaceStore({
    schemaVersion: 3,
    workspaceMode: 'personal',
    onboarding: { completed: true, currentStep: 5 },
    personal: {
      settings: { ...DEFAULT_SETTINGS, founderName: 'Nadia' },
      // Inject demo plan intentionally to confirm sanitizer strips demo plans out of personal slice
      plans: [bizA, bizB, createDemoCoffeeShopPlan()],
      activePlanId: 'biz-a',
      businessStates: {},
      reports: [],
      activityLog: [],
    },
    demo: createFreshDemoSlice(),
  });

  assert.equal(store.personal.plans.length, 2);
  assert.equal(store.personal.plans.some((p) => p.id === 'demo-nova-coffee-lab'), false);
  assert.ok(store.personal.businessStates['biz-a']);
  assert.ok(store.personal.businessStates['biz-b']);

  const { plan: clonedPlan, runtimeState: clonedState } = cloneBusinessWithState(
    bizA,
    store.personal.businessStates['biz-a'],
    'Cloud Studio — EU Expansion'
  );
  assert.notEqual(clonedPlan.id, bizA.id);
  assert.equal(clonedPlan.archived, false);
  assert.equal(clonedPlan.isHypotheticalDemo, false);

  clonedState.simVariables.sellingPrice = 299;
  clonedState.marketConditions.supplierInflationPct = 14;
  assert.notEqual(
    store.personal.businessStates['biz-a'].simVariables.sellingPrice,
    clonedState.simVariables.sellingPrice
  );
  assert.notEqual(
    store.personal.businessStates['biz-a'].marketConditions.supplierInflationPct,
    clonedState.marketConditions.supplierInflationPct
  );

  // Advisor payload only carries active business context & market conditions
  const finA = calculateFinancials(
    bizA.availableCapital,
    bizA.capitalAllocation,
    store.personal.businessStates['biz-a'].simVariables
  );
  const risksA = deriveDynamicRiskMatrix(
    bizA,
    store.personal.businessStates['biz-a'].simVariables,
    finA
  );
  const advisorPayload = buildCompactAdvisorPayload({
    question: 'Compare margins',
    history: [],
    activePlan: bizA,
    activeVariables: store.personal.businessStates['biz-a'].simVariables,
    calculatedFinancials: finA,
    baselineFinancials: calculateFinancials(
      bizA.availableCapital,
      bizA.capitalAllocation,
      bizA.baselineVariables
    ),
    scenarioLabel: 'custom',
    riskItems: risksA,
    isRiskOverridden: false,
    marketConditions: store.personal.businessStates['biz-a'].marketConditions,
  });
  assert.equal(advisorPayload.activePlan.name, 'Cloud Studio');
  assert.equal(advisorPayload.activePlan.category, 'B2B Productivity');
  assert.equal(advisorPayload.activePlan.stage, 'Operating');
  assert.equal(advisorPayload.activePlan.currency, 'USD');
  assert.ok(advisorPayload.marketConditions);
});

test('Backup export/import, recovery snapshots, and multi-currency export preserve isolation', async () => {
  await initI18n();
  await changeAppLanguage('en');

  withMemoryLocalStorage((backing) => {
    const initial = workspaceRepository.loadStore();
    const usdBiz = createBusinessPlanFromSetup({
      id: 'biz-usd',
      name: 'Nile Analytics',
      industry: 'Consulting',
      businessType: 'Online',
      currency: 'USD',
      availableCapital: 60000,
    });
    const storeV1 = sanitizeWorkspaceStore({
      ...initial,
      onboarding: { completed: true, currentStep: 5 },
      personal: {
        ...initial.personal,
        settings: { ...DEFAULT_SETTINGS, founderName: 'Omar', preferredCurrency: 'USD' },
        plans: [usdBiz],
        activePlanId: usdBiz.id,
      },
    });
    workspaceRepository.saveStore(storeV1);
    assert.ok(backing[NISTER_STORAGE_KEYS.store]);
    const exportedJson = workspaceRepository.exportBackupJson(storeV1);
    assert.ok(exportedJson.includes('"brand": "NISTER"'));

    // Replace with a second backup and confirm prior store is preserved in automatic recovery snapshot
    const altBiz = createBusinessPlanFromSetup({
      id: 'biz-alt',
      name: 'Alex Logistics',
      industry: 'Logistics',
      businessType: 'Hybrid',
      currency: 'EGP',
    });
    const replacementJson = workspaceRepository.exportBackupJson({
      ...storeV1,
      personal: {
        ...storeV1.personal,
        settings: { ...DEFAULT_SETTINGS, founderName: 'Laila' },
        plans: [altBiz],
        activePlanId: altBiz.id,
      },
    });
    const imported = workspaceRepository.importBackupJson(replacementJson, storeV1);
    assert.equal(imported.personal.plans[0].name, 'Alex Logistics');
    assert.equal(workspaceRepository.hasRecoverySnapshot(), true);

    const recovered = workspaceRepository.loadRecoverySnapshot();
    assert.ok(recovered);
    assert.equal(recovered.personal.plans[0].name, 'Nile Analytics');
    assert.equal(recovered.personal.settings.founderName, 'Omar');

    // CSV export for a USD business carries NISTER identity and USD headers instead of hardcoded EGP
    const usdFin = calculateFinancials(
      usdBiz.availableCapital,
      usdBiz.capitalAllocation,
      usdBiz.baselineVariables
    );
    const csvText = buildFinancialSummaryCSVContent({
      plan: usdBiz,
      baselineFinancials: usdFin,
      lang: 'en',
    });
    assert.ok(csvText.includes('NISTER'));
    assert.ok(csvText.includes('(USD)'));
    assert.equal(csvText.includes('(EGP)'), false);
  });

  // Verify EN & AR multi-currency formatters and restore defaults afterward
  try {
    setFormatPreferences({ currency: 'USD', numberFormat: 'standard', language: 'en' });
    assert.equal(getCurrencyCode(), 'USD');
    assert.ok(formatCurrency(45315).includes('$'));

    setFormatPreferences({ currency: 'SAR', numberFormat: 'compact', language: 'ar' });
    assert.equal(getCurrencyCode(), 'ر.س.');
    assert.ok(formatCurrency(45315).includes('ر.س.'));

    assert.equal(enCommon.brand.name, 'NISTER');
    assert.equal(arCommon.brand.name, 'NISTER');
    assert.equal(
      JSON.stringify(enCommon.brand).includes('NEXORA') ||
        JSON.stringify(arCommon.brand).includes('نيكسورا'),
      false
    );
  } finally {
    setFormatPreferences({
      currency: 'EGP',
      numberFormat: 'standard',
      dateFormat: 'medium',
      language: 'en',
    });
  }
});

test('Importing pre-provenance v3 backup preserves personal business, separates simulator override, classifies legacy fields as unverified_assumption, creates recovery snapshot, and preserves Demo', () => {
  const backupPath = path.resolve(
    process.cwd(),
    'tests',
    'fixtures',
    'nister-workspace-backup.json'
  );
  const hasLocalFixture = fs.existsSync(backupPath);
  const syntheticDemoSlice = createFreshDemoSlice();
  const syntheticPlan: import('../src/types/nexora').BusinessPlan = {
    ...syntheticDemoSlice.plans[0],
    id: 'plan-legacy-synth-1',
    name: 'Legacy Sample Studio',
    isHypotheticalDemo: false,
    availableCapital: 50000,
    dataProvenance: undefined,
    baselineVariables: {
      ...syntheticDemoSlice.plans[0].baselineVariables,
      sellingPrice: 120,
    },
    savedScenarios: [
      {
        ...syntheticDemoSlice.plans[0].savedScenarios[0],
        id: 'scen-base-legacy-1',
      },
    ],
  };
  const fallbackBackup = {
    brand: 'NISTER',
    schemaVersion: 3,
    store: {
      schemaVersion: 3,
      workspaceMode: 'personal',
      onboarding: { completed: true, currentStep: 5 },
      personal: {
        settings: { ...DEFAULT_SETTINGS, founderName: 'Alex Founder' },
        plans: [syntheticPlan],
        activePlanId: syntheticPlan.id,
        businessStates: {
          [syntheticPlan.id]: {
            simVariables: {
              ...syntheticPlan.baselineVariables,
              sellingPrice: 83,
            },
            scenarioMode: 'custom',
            monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
            marketConditions: { ...DEFAULT_MARKET_CONDITIONS },
            riskOverrides: {},
            advisorMessages: [],
            updatedAt: '2026-12-18T00:00:00.000Z',
          },
        },
        reports: [],
        activityLog: [],
      },
      demo: syntheticDemoSlice,
    },
  };
  const rawBackup = hasLocalFixture ? fs.readFileSync(backupPath, 'utf8') : JSON.stringify(fallbackBackup);
  const parsedRaw = JSON.parse(rawBackup);
  const expectedPlanId = hasLocalFixture ? 'plan-1797554386212-myer' : 'plan-legacy-synth-1';
  const expectedPlanName = hasLocalFixture ? 'True luck' : 'Legacy Sample Studio';
  const expectedScenarioId = hasLocalFixture ? 'scen-base-1797554386212' : 'scen-base-legacy-1';

  withMemoryLocalStorage((backing) => {
    // Case A: Existing stored pre-provenance v3 workspace upgraded via loadStore()
    backing[NISTER_STORAGE_KEYS.store] = JSON.stringify(parsedRaw.store);
    const upgraded = workspaceRepository.loadStore();

    // Recovery backup must be created BEFORE provenance migration overwrites storage
    assert.equal(workspaceRepository.hasRecoverySnapshot(), true);
    const rawRecoveryText = backing[NISTER_STORAGE_KEYS.recoveryBackup];
    assert.ok(rawRecoveryText);
    const recoveryObj = JSON.parse(rawRecoveryText);
    assert.equal(
      recoveryObj.store.personal.plans[0].dataProvenance,
      undefined,
      'Pre-migration recovery snapshot must preserve untouched legacy structure'
    );

    // Personal workspace & migrated business preserved verbatim
    assert.equal(upgraded.personal.plans.length, 1);
    const migratedPlan = upgraded.personal.plans[0];
    assert.equal(migratedPlan.id, expectedPlanId);
    assert.equal(migratedPlan.name, expectedPlanName);
    assert.equal(migratedPlan.isHypotheticalDemo, false);
    assert.equal(migratedPlan.availableCapital, 50000);
    assert.equal(migratedPlan.baselineVariables.sellingPrice, 120);
    assert.equal(migratedPlan.savedScenarios.length, 1);
    assert.equal(migratedPlan.savedScenarios[0].id, expectedScenarioId);

    // Every legacy field without explicit origin must be classified as unverified_assumption, NEVER actual
    const migratedProv = migratedPlan.dataProvenance;
    assert.ok(migratedProv);
    for (const key of ALL_TRACKED_FIELD_KEYS) {
      const entry: import('../src/types/nexora').FieldProvenanceRecord | undefined =
        migratedProv[key];
      assert.ok(entry, `Expected provenance record for ${key}`);
      assert.equal(entry.classification, 'unverified_assumption');
      assert.equal(entry.confirmed, false);
      assert.equal(entry.source, 'legacy_migration');
    }

    // Simulator override (sellingPrice: 83, mode: custom) stays strictly isolated from baseline (120)
    const simState = upgraded.personal.businessStates[expectedPlanId];
    assert.ok(simState);
    assert.equal(simState.scenarioMode, 'custom');
    assert.equal(simState.simVariables.sellingPrice, 83);
    assert.equal(migratedPlan.baselineVariables.sellingPrice, 120);

    // Financial engine reports unverified origin cleanly on baseline & simulator
    const baseFin = calculateFinancials(
      migratedPlan.availableCapital,
      migratedPlan.capitalAllocation,
      migratedPlan.baselineVariables,
      migratedPlan.dataProvenance
    );
    assert.equal(baseFin.completeness.dataOrigin, 'unverified');
    assert.equal(baseFin.completeness.hasUnverifiedAssumptions, true);
    assert.equal(baseFin.completeness.actualFieldCount, 0);

    // Demo workspace Nova Coffee Lab remains intact and isolated
    assert.equal(upgraded.demo.plans.length, 1);
    const novaDemo = upgraded.demo.plans[0];
    assert.equal(novaDemo.id, 'demo-nova-coffee-lab');
    assert.equal(novaDemo.isHypotheticalDemo, true);
    assert.equal(novaDemo.savedScenarios.length, 5);
    assert.equal(novaDemo.dataProvenance?.['var.sellingPrice']?.classification, 'confirmed_assumption');
    assert.equal(novaDemo.dataProvenance?.['var.sellingPrice']?.source, 'demo_sample');
    assert.equal(
      upgraded.personal.plans.some((p) => p.id === 'demo-nova-coffee-lab'),
      false
    );

    // Case B: Importing exact backup via importBackupJson() preserves prior store in recovery & restores plan
    const priorStore = workspaceRepository.loadStore();
    const imported = workspaceRepository.importBackupJson(rawBackup, priorStore);
    assert.equal(imported.personal.plans[0].name, expectedPlanName);
    assert.equal(imported.personal.businessStates[expectedPlanId].simVariables.sellingPrice, 83);
    assert.equal(imported.personal.plans[0].baselineVariables.sellingPrice, 120);
    assert.equal(imported.demo.plans[0].name, 'Nova Coffee Lab');

    // Case C: Always verify synthetic pre-provenance fallback fixture directly (CI parity)
    const synthImported = workspaceRepository.importBackupJson(
      JSON.stringify(fallbackBackup),
      priorStore
    );
    assert.equal(synthImported.personal.plans[0].name, 'Legacy Sample Studio');
    assert.equal(
      synthImported.personal.plans[0].dataProvenance?.['var.sellingPrice']?.classification,
      'unverified_assumption'
    );
    assert.equal(
      synthImported.personal.businessStates['plan-legacy-synth-1'].simVariables.sellingPrice,
      83
    );
  });
});

test('Real-Data-First: empty personal business & partial inputs refuse fabricated numbers', async () => {
  await initI18n();
  await changeAppLanguage('en');

  // 1. Brand-new personal business without optional financial figures has ZERO fabricated defaults
  const blankBiz = createBusinessPlanFromSetup({
    id: 'biz-blank-1',
    name: 'Cedar Advisory',
    industry: 'Consulting',
    businessType: 'Online',
    currency: 'USD',
  });
  assert.equal(blankBiz.availableCapital, 0);
  assert.equal(blankBiz.baselineVariables.sellingPrice, 0);
  assert.equal(blankBiz.baselineVariables.monthlySalesVolume, 0);
  assert.equal(blankBiz.savedScenarios.length, 0);
  assert.equal(blankBiz.dataProvenance?.availableCapital?.classification, 'missing');
  assert.equal(blankBiz.dataProvenance?.['var.sellingPrice']?.classification, 'missing');

  const emptyFin = calculateFinancials(
    blankBiz.availableCapital,
    blankBiz.capitalAllocation,
    blankBiz.baselineVariables,
    blankBiz.dataProvenance
  );
  assert.equal(emptyFin.completeness.overallStatus, 'empty');
  assert.equal(emptyFin.completeness.dataOrigin, 'incomplete');
  assert.equal(emptyFin.completeness.providedRequiredCount, 0);
  assert.equal(emptyFin.completeness.canComputeCapital, false);
  assert.equal(emptyFin.completeness.canComputeRevenue, false);
  assert.equal(emptyFin.completeness.canComputeFullProfitability, false);
  assert.equal(emptyFin.completeness.canComputeProjections, false);
  assert.equal(emptyFin.twelveMonthProjection.length, 0);
  assert.equal(emptyFin.twentyFourMonthProjection.length, 0);
  assert.equal(emptyFin.completeness.metricTraces.monthlyRevenue.status, 'incomplete');
  assert.equal(emptyFin.completeness.metricTraces.netProfit.status, 'incomplete');
  assert.equal(deriveDynamicRiskMatrix(blankBiz, blankBiz.baselineVariables, emptyFin).length, 0);

  // Incomplete CSV omits 12M forecast and flags Needs Inputs rather than inventing zeros
  const emptyCsv = buildFinancialSummaryCSVContent({
    plan: blankBiz,
    baselineFinancials: emptyFin,
    lang: 'en',
  });
  assert.ok(emptyCsv.includes('Needs Inputs'));
  assert.equal(emptyCsv.includes('12-Month Financial Projection'), false);

  // 2. Partial business: Revenue actuals provided, costs/capacity/tax/capital still missing
  const partialVars = {
    ...createBlankOperatingVariables(),
    sellingPrice: 150,
    monthlySalesVolume: 100,
  };
  const partialProv = {
    ...blankBiz.dataProvenance,
    'var.sellingPrice': makeFieldRecord('actual', 'user_actual'),
    'var.monthlySalesVolume': makeFieldRecord('actual', 'user_actual'),
  };
  const partialFin = calculateFinancials(
    0,
    createBlankCapitalAllocation(),
    partialVars,
    partialProv
  );
  assert.equal(partialFin.completeness.overallStatus, 'partial');
  assert.equal(partialFin.completeness.canComputeRevenue, true);
  assert.equal(partialFin.monthlyRevenue, 15000);
  assert.equal(partialFin.completeness.metricTraces.monthlyRevenue.origin, 'actual');
  assert.equal(partialFin.completeness.canComputeFullProfitability, false);
  assert.equal(partialFin.completeness.canComputeProjections, false);
  assert.equal(partialFin.completeness.metricTraces.netProfit.status, 'incomplete');
  assert.equal(partialFin.twelveMonthProjection.length, 0);
  assert.equal(deriveDynamicRiskMatrix(blankBiz, partialVars, partialFin).length, 0);
});

test('Real-Data-First: actual, confirmed assumption, mixed calculations, advisor payload provenance, simulator isolation & backup round-trip', () => {
  const baseDemo = createDemoCoffeeShopPlan();

  // 1. Full Actual Data vs Confirmed Assumptions vs Mixed Rollup
  const actualProv = createUniformProvenanceMap('actual', 'user_actual');
  const actualFin = calculateFinancials(
    baseDemo.availableCapital,
    baseDemo.capitalAllocation,
    baseDemo.baselineVariables,
    actualProv
  );
  assert.equal(actualFin.completeness.overallStatus, 'complete');
  assert.equal(actualFin.completeness.dataOrigin, 'actual');
  assert.equal(actualFin.completeness.canComputeFullProfitability, true);
  assert.equal(actualFin.completeness.canComputeProjections, true);
  assert.equal(actualFin.twelveMonthProjection.length, 12);
  assert.equal(actualFin.completeness.metricTraces.monthlyRevenue.origin, 'actual');
  assert.equal(actualFin.completeness.metricTraces.netProfit.origin, 'actual');

  const mixedProv = {
    ...actualProv,
    'var.rentExpenses': makeFieldRecord('confirmed_assumption', 'user_assumption'),
    'var.demandGrowthRatePct': makeFieldRecord('confirmed_assumption', 'guided_estimate'),
  };
  const mixedFin = calculateFinancials(
    baseDemo.availableCapital,
    baseDemo.capitalAllocation,
    baseDemo.baselineVariables,
    mixedProv
  );
  assert.equal(mixedFin.completeness.metricTraces.monthlyRevenue.origin, 'actual');
  assert.equal(mixedFin.completeness.metricTraces.netProfit.origin, 'mixed');
  assert.equal(mixedFin.completeness.dataOrigin, 'mixed');

  // 2. Confirming unverified values upgrades provided fields without mutating missing fields
  const withMissing = {
    ...createUniformProvenanceMap('unverified_assumption', 'legacy_migration'),
    'cap.marketing': makeFieldRecord('missing', 'system_missing'),
  };
  const confirmed = confirmFieldsInProvenance(
    withMissing,
    ALL_TRACKED_FIELD_KEYS,
    'confirmed_assumption'
  );
  assert.equal(confirmed['var.sellingPrice']?.classification, 'confirmed_assumption');
  assert.equal(confirmed['cap.marketing']?.classification, 'missing');

  // 3. Simulator presets & market shocks never mutate baseline records
  const originalSellingPrice = baseDemo.baselineVariables.sellingPrice;
  const shockedVars = applyMarketConditionsToVariables(baseDemo.baselineVariables, {
    competitorIntensity: 70,
    demandShiftPct: -20,
    supplierInflationPct: 15,
    seasonality: 'Off-Peak',
    preferenceShiftPct: 0,
    economicPressure: 'Severe',
    newCompetitorEntry: true,
  });
  assert.equal(baseDemo.baselineVariables.sellingPrice, originalSellingPrice);
  assert.notEqual(shockedVars.discountPct, baseDemo.baselineVariables.discountPct);

  // 4. Advisor payload carries explicit dataProvenanceSummary for anti-hallucination grounding
  const personalPlan: typeof baseDemo = {
    ...baseDemo,
    id: 'personal-mixed-1',
    isHypotheticalDemo: false,
    dataProvenance: mixedProv,
  };
  const risks = deriveDynamicRiskMatrix(personalPlan, personalPlan.baselineVariables, mixedFin);
  const payload = buildCompactAdvisorPayload({
    question: 'Explain net profit reliability',
    history: [],
    activePlan: personalPlan,
    activeVariables: personalPlan.baselineVariables,
    calculatedFinancials: mixedFin,
    baselineFinancials: mixedFin,
    scenarioLabel: 'baseline',
    riskItems: risks,
  });
  assert.equal(payload.dataProvenanceSummary.overallOrigin, 'mixed');
  assert.ok(payload.dataProvenanceSummary.assumedFields.includes('var.rentExpenses'));
  assert.ok(payload.dataProvenanceSummary.actualFields.includes('var.sellingPrice'));
  assert.equal(payload.dataProvenanceSummary.unverifiedFields.length, 0);

  // 5. Export -> Import backup round-trip preserves field provenance classifications
  withMemoryLocalStorage(() => {
    const store = sanitizeWorkspaceStore({
      schemaVersion: 3,
      workspaceMode: 'personal',
      onboarding: { completed: true, currentStep: 5 },
      personal: {
        settings: { ...DEFAULT_SETTINGS, founderName: 'Alex Founder' },
        plans: [personalPlan],
        activePlanId: personalPlan.id,
        businessStates: {},
        reports: [],
        activityLog: [],
      },
      demo: createFreshDemoSlice(),
    });
    const backupText = workspaceRepository.exportBackupJson(store);
    const restored = workspaceRepository.importBackupJson(backupText, store);
    assert.equal(
      restored.personal.plans[0].dataProvenance?.['var.sellingPrice']?.classification,
      'actual'
    );
    assert.equal(
      restored.personal.plans[0].dataProvenance?.['var.rentExpenses']?.classification,
      'confirmed_assumption'
    );
    assert.equal(restored.demo.plans[0].id, 'demo-nova-coffee-lab');
  });
});
