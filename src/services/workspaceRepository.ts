import {
  DEFAULT_MARKET_CONDITIONS,
  DEFAULT_MONTE_CARLO_CONFIG,
  DEMO_FOUNDER_SETTINGS,
  INITIAL_ACTIVITY_LOG,
  createDefaultPersonalSettings,
  createDemoCoffeeShopPlan,
} from '../data/demoData';
import {
  calculateFinancials,
  clampNonNegative,
  isValidV2Plan,
  sanitizeRestoredPlan,
} from '../engine/financialEngine';
import { normalizeCurrency } from '../i18n/format';
import { getSavedLanguage, normalizeLanguage } from '../i18n/config';
import {
  ALL_TRACKED_FIELD_KEYS,
  cloneProvenanceMap,
  createBlankCapitalAllocation,
  createBlankOperatingVariables,
  createDemoProvenanceMap,
  createMissingProvenanceMap,
  makeFieldRecord,
  sanitizeBusinessProvenance,
} from './provenance';
import type {
  ActivityLogItem,
  BusinessPlan,
  BusinessProvenanceMap,
  BusinessRuntimeState,
  BusinessStage,
  BusinessType,
  CapitalAllocation,
  FinancialPeriod,
  FounderSettings,
  MarketConditions,
  MonteCarloConfig,
  NisterWorkspaceStore,
  OnboardingDraft,
  OnboardingState,
  OperatingVariables,
  SavedReport,
  ScenarioMode,
  SupportedCurrency,
  WorkspaceSlice,
} from '../types/nexora';

export const NISTER_STORAGE_KEYS = {
  store: 'nister_v3_store',
  recoveryBackup: 'nister_v3_recovery_backup',
  theme: 'nister_v3_theme',
} as const;

export const LEGACY_NEXORA_STORAGE_KEYS = {
  plans: 'nexora_v2_plans',
  activePlanId: 'nexora_v2_active_id',
  settings: 'nexora_v2_settings',
  theme: 'nexora_v2_theme',
  reports: 'nexora_v2_reports',
  activity: 'nexora_v2_activity',
} as const;

/**
 * Abstract repository contract separating UI state management from persistence.
 * LocalStorage implementation runs synchronously on-device today; future cloud sync
 * can implement CloudSyncAdapter without rewriting views or engine code.
 */
export interface WorkspaceRepository {
  loadStore(): NisterWorkspaceStore;
  saveStore(store: NisterWorkspaceStore): void;
  saveRecoverySnapshot(store: NisterWorkspaceStore): void;
  loadRecoverySnapshot(): NisterWorkspaceStore | null;
  hasRecoverySnapshot(): boolean;
  exportBackupJson(store: NisterWorkspaceStore): string;
  importBackupJson(rawJson: string, currentStore: NisterWorkspaceStore): NisterWorkspaceStore;
}

/**
 * Integration boundary reserved for future authenticated cloud sync.
 * Currently unimplemented because NISTER operates offline/local-first without
 * an external database backend.
 */
export interface CloudSyncAdapter {
  readonly enabled: false;
  pushWorkspace?(snapshot: NisterWorkspaceStore): Promise<void>;
  pullWorkspace?(): Promise<NisterWorkspaceStore | null>;
}

export interface WorkspaceBackupFile {
  brand: 'NISTER';
  schemaVersion: 3;
  exportedAt: string;
  store?: NisterWorkspaceStore;
  // Backward-compatible legacy export fields
  settings?: FounderSettings;
  plans?: BusinessPlan[];
}

export function createInitialOnboardingDraft(
  preferredLanguage: 'en' | 'ar' = 'en'
): OnboardingDraft {
  return {
    founderName: '',
    founderRole: 'Founder',
    customFounderRole: '',
    contactEmail: '',
    defaultCountry: '',
    defaultCity: '',
    preferredLanguage,
    preferredCurrency: 'EGP',
    businessIntent: null,
    businessName: '',
    industry: 'Food & Beverage',
    businessCategory: '',
    businessDescription: '',
    businessType: 'Physical',
    businessCountry: '',
    businessCity: '',
    businessStage: 'Idea',
    taxRatePct: '',
    availableCapital: '',
    capitalClassification: 'actual',
    defaultProjectionPeriod: 'monthly',
    preferredUnit: 'unit',
  };
}

export function createInitialOnboardingState(
  completed = false,
  preferredLanguage: 'en' | 'ar' = 'en'
): OnboardingState {
  return {
    completed,
    currentStep: 1,
    completedAt: completed ? new Date().toISOString() : undefined,
    draft: createInitialOnboardingDraft(preferredLanguage),
  };
}

export function createBusinessRuntimeState(plan: BusinessPlan): BusinessRuntimeState {
  return {
    simVariables: { ...plan.baselineVariables },
    scenarioMode: 'baseline',
    monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
    marketConditions: { ...DEFAULT_MARKET_CONDITIONS },
    riskOverrides: {},
    advisorMessages: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyPersonalSlice(): WorkspaceSlice {
  return {
    settings: createDefaultPersonalSettings(),
    plans: [],
    activePlanId: null,
    businessStates: {},
    reports: [],
    activityLog: [],
  };
}

export function createFreshDemoSlice(): WorkspaceSlice {
  const demoPlan = createDemoCoffeeShopPlan();
  return {
    settings: { ...DEMO_FOUNDER_SETTINGS },
    plans: [demoPlan],
    activePlanId: demoPlan.id,
    businessStates: {
      [demoPlan.id]: createBusinessRuntimeState(demoPlan),
    },
    reports: [],
    activityLog: [...INITIAL_ACTIVITY_LOG],
  };
}

export function sanitizeFounderSettings(
  raw: unknown,
  fallback: FounderSettings
): FounderSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const src = raw as Partial<FounderSettings>;
  const safePeriod: FinancialPeriod =
    src.defaultProjectionPeriod === 'quarterly' || src.defaultProjectionPeriod === 'annual'
      ? src.defaultProjectionPeriod
      : fallback.defaultProjectionPeriod ?? 'monthly';

  return {
    ...fallback,
    founderName: typeof src.founderName === 'string' ? src.founderName : fallback.founderName,
    founderRole: typeof src.founderRole === 'string' && src.founderRole.trim() ? src.founderRole : fallback.founderRole,
    contactEmail: typeof src.contactEmail === 'string' ? src.contactEmail : fallback.contactEmail,
    avatarDataUrl:
      typeof src.avatarDataUrl === 'string' && src.avatarDataUrl.startsWith('data:image/')
        ? src.avatarDataUrl
        : undefined,
    defaultCountry:
      typeof src.defaultCountry === 'string' ? src.defaultCountry : fallback.defaultCountry,
    defaultCity: typeof src.defaultCity === 'string' ? src.defaultCity : fallback.defaultCity,
    defaultTaxRatePct:
      typeof src.defaultTaxRatePct === 'number' && Number.isFinite(src.defaultTaxRatePct)
        ? Math.min(45, Math.max(0, src.defaultTaxRatePct))
        : fallback.defaultTaxRatePct,
    preferredCurrency: normalizeCurrency(src.preferredCurrency ?? fallback.preferredCurrency),
    numberFormat: src.numberFormat === 'compact' ? 'compact' : 'standard',
    dateFormat:
      src.dateFormat === 'short' || src.dateFormat === 'iso' ? src.dateFormat : 'medium',
    defaultProjectionPeriod: safePeriod,
    defaultStartingCapital:
      typeof src.defaultStartingCapital === 'number' && Number.isFinite(src.defaultStartingCapital)
        ? Math.max(0, src.defaultStartingCapital)
        : fallback.defaultStartingCapital,
    defaultUnitLabel:
      typeof src.defaultUnitLabel === 'string' && src.defaultUnitLabel.trim()
        ? src.defaultUnitLabel.trim()
        : fallback.defaultUnitLabel,
    workspaceName:
      typeof src.workspaceName === 'string' && src.workspaceName.trim()
        ? src.workspaceName.trim()
        : fallback.workspaceName,
    defaultActiveBusinessId:
      typeof src.defaultActiveBusinessId === 'string' ? src.defaultActiveBusinessId : null,
    accentPreset:
      src.accentPreset === 'crimson' || src.accentPreset === 'gold' ? src.accentPreset : 'burgundy',
    optimisticVolumeBoostPct:
      typeof src.optimisticVolumeBoostPct === 'number' && Number.isFinite(src.optimisticVolumeBoostPct)
        ? Math.min(100, Math.max(5, src.optimisticVolumeBoostPct))
        : fallback.optimisticVolumeBoostPct,
    optimisticCostReliefPct:
      typeof src.optimisticCostReliefPct === 'number' && Number.isFinite(src.optimisticCostReliefPct)
        ? Math.min(50, Math.max(0, src.optimisticCostReliefPct))
        : fallback.optimisticCostReliefPct,
    pessimisticVolumeDropPct:
      typeof src.pessimisticVolumeDropPct === 'number' && Number.isFinite(src.pessimisticVolumeDropPct)
        ? Math.min(80, Math.max(5, src.pessimisticVolumeDropPct))
        : fallback.pessimisticVolumeDropPct,
    pessimisticCostSpikePct:
      typeof src.pessimisticCostSpikePct === 'number' && Number.isFinite(src.pessimisticCostSpikePct)
        ? Math.min(100, Math.max(0, src.pessimisticCostSpikePct))
        : fallback.pessimisticCostSpikePct,
  };
}

function deduplicateAndSanitizePlans(
  rawPlans: unknown,
  options: { allowDemo: boolean }
): BusinessPlan[] {
  if (!Array.isArray(rawPlans)) return [];
  const seen = new Set<string>();
  const result: BusinessPlan[] = [];
  for (const candidate of rawPlans) {
    if (!isValidV2Plan(candidate)) continue;
    const clean = sanitizeRestoredPlan(candidate);
    if (!options.allowDemo && (clean.isHypotheticalDemo || clean.id === 'demo-nova-coffee-lab')) {
      continue;
    }
    if (seen.has(clean.id)) continue;
    seen.add(clean.id);
    result.push(clean);
  }
  return result;
}

function sanitizeRuntimeState(
  raw: unknown,
  plan: BusinessPlan
): BusinessRuntimeState {
  const base = createBusinessRuntimeState(plan);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const src = raw as Partial<BusinessRuntimeState>;
  const vars = src.simVariables && typeof src.simVariables === 'object'
    ? ({ ...plan.baselineVariables, ...src.simVariables } as OperatingVariables)
    : base.simVariables;

  // Never let missing capacity silently clamp volume down when capacity is unprovided
  if (
    plan.dataProvenance?.['var.productionCapacity']?.classification === 'missing' &&
    (src.simVariables?.productionCapacity === undefined || src.simVariables?.productionCapacity === 0)
  ) {
    vars.productionCapacity = 0;
  }

  const validModes: ScenarioMode[] = ['baseline', 'optimistic', 'realistic', 'pessimistic', 'custom'];
  const scenarioMode = validModes.includes(src.scenarioMode as ScenarioMode)
    ? (src.scenarioMode as ScenarioMode)
    : 'baseline';

  const monteCarloConfig: MonteCarloConfig =
    src.monteCarloConfig && typeof src.monteCarloConfig === 'object'
      ? { ...DEFAULT_MONTE_CARLO_CONFIG, ...src.monteCarloConfig }
      : base.monteCarloConfig;

  const marketConditions: MarketConditions =
    src.marketConditions && typeof src.marketConditions === 'object'
      ? { ...DEFAULT_MARKET_CONDITIONS, ...src.marketConditions }
      : base.marketConditions;

  const riskOverrides =
    src.riskOverrides && typeof src.riskOverrides === 'object' && !Array.isArray(src.riskOverrides)
      ? src.riskOverrides
      : {};

  const advisorMessages = Array.isArray(src.advisorMessages)
    ? src.advisorMessages.filter(
        (m) =>
          m &&
          typeof m === 'object' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
    : [];

  return {
    simVariables: vars,
    scenarioMode,
    monteCarloConfig,
    marketConditions,
    riskOverrides,
    advisorMessages,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : base.updatedAt,
  };
}

function sanitizeWorkspaceSlice(
  raw: unknown,
  options: { isDemo: boolean }
): WorkspaceSlice {
  const fallback = options.isDemo ? createFreshDemoSlice() : createEmptyPersonalSlice();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const src = raw as Partial<WorkspaceSlice>;
  const settings = sanitizeFounderSettings(
    src.settings,
    options.isDemo ? DEMO_FOUNDER_SETTINGS : createDefaultPersonalSettings()
  );

  let plans = deduplicateAndSanitizePlans(src.plans, { allowDemo: options.isDemo });
  if (options.isDemo && plans.length === 0) {
    plans = [createDemoCoffeeShopPlan()];
  }

  const nonArchived = plans.filter((p) => !p.archived);
  const candidatePool = nonArchived.length > 0 ? nonArchived : plans;
  let activePlanId: string | null =
    typeof src.activePlanId === 'string' && plans.some((p) => p.id === src.activePlanId)
      ? src.activePlanId
      : candidatePool[0]?.id ?? null;

  if (options.isDemo && !activePlanId && plans[0]) {
    activePlanId = plans[0].id;
  }

  const rawStates =
    src.businessStates && typeof src.businessStates === 'object' && !Array.isArray(src.businessStates)
      ? (src.businessStates as Record<string, unknown>)
      : {};

  const businessStates: Record<string, BusinessRuntimeState> = {};
  for (const plan of plans) {
    businessStates[plan.id] = sanitizeRuntimeState(rawStates[plan.id], plan);
  }

  const validPlanIds = new Set(plans.map((p) => p.id));
  const reports: SavedReport[] = Array.isArray(src.reports)
    ? src.reports.filter(
        (r): r is SavedReport =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof r.id === 'string' &&
          typeof r.planId === 'string' &&
          validPlanIds.has(r.planId)
      )
    : [];

  const activityLog: ActivityLogItem[] = Array.isArray(src.activityLog)
    ? src.activityLog.filter(
        (a): a is ActivityLogItem =>
          Boolean(a) &&
          typeof a === 'object' &&
          typeof a.id === 'string' &&
          typeof a.title === 'string'
      )
    : [];

  return {
    settings,
    plans,
    activePlanId,
    businessStates,
    reports,
    activityLog:
      options.isDemo && activityLog.length === 0 ? [...INITIAL_ACTIVITY_LOG] : activityLog,
  };
}

function sanitizeOnboardingState(raw: unknown): OnboardingState {
  const savedLang = getSavedLanguage();
  const base = createInitialOnboardingState(false, savedLang);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const src = raw as Partial<OnboardingState>;
  const stepNum = Number(src.currentStep);
  const currentStep: 1 | 2 | 3 | 4 | 5 =
    stepNum === 2 || stepNum === 3 || stepNum === 4 || stepNum === 5 ? stepNum : 1;

  return {
    completed: Boolean(src.completed),
    currentStep,
    completedAt: typeof src.completedAt === 'string' ? src.completedAt : undefined,
    draft: {
      ...base.draft,
      ...(src.draft && typeof src.draft === 'object' ? src.draft : {}),
      preferredLanguage: normalizeLanguage(src.draft?.preferredLanguage ?? savedLang),
      preferredCurrency: normalizeCurrency(src.draft?.preferredCurrency ?? 'EGP'),
    },
  };
}

export function sanitizeWorkspaceStore(raw: unknown): NisterWorkspaceStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const lang = getSavedLanguage();
    return {
      schemaVersion: 3,
      workspaceMode: 'personal',
      onboarding: createInitialOnboardingState(false, lang),
      personal: createEmptyPersonalSlice(),
      demo: createFreshDemoSlice(),
      lastSavedAt: new Date().toISOString(),
    };
  }

  const src = raw as Partial<NisterWorkspaceStore>;
  const personal = sanitizeWorkspaceSlice(src.personal, { isDemo: false });
  const demo = sanitizeWorkspaceSlice(src.demo, { isDemo: true });
  const onboarding = sanitizeOnboardingState(src.onboarding);

  // If the personal workspace already has user businesses, ensure onboarding isn't blocking returning users
  if (personal.plans.length > 0 && !onboarding.completed) {
    onboarding.completed = true;
    onboarding.completedAt = onboarding.completedAt || new Date().toISOString();
  }

  return {
    schemaVersion: 3,
    workspaceMode: src.workspaceMode === 'demo' ? 'demo' : 'personal',
    onboarding,
    personal,
    demo,
    lastSavedAt:
      typeof src.lastSavedAt === 'string' ? src.lastSavedAt : new Date().toISOString(),
  };
}

function readLocalJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function migrateLegacyV2ToStore(): NisterWorkspaceStore {
  const lang = getSavedLanguage();
  const legacyPlansRaw = readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.plans);
  const legacySettingsRaw = readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.settings);
  const legacyReportsRaw = readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.reports);
  const legacyActivityRaw = readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.activity);
  let legacyActiveId: string | null = null;
  try {
    legacyActiveId = localStorage.getItem(LEGACY_NEXORA_STORAGE_KEYS.activePlanId);
  } catch {
    legacyActiveId = null;
  }

  const nonDemoPlans = deduplicateAndSanitizePlans(legacyPlansRaw, { allowDemo: false });

  const legacyFounderName =
    legacySettingsRaw &&
    typeof legacySettingsRaw === 'object' &&
    typeof (legacySettingsRaw as Partial<FounderSettings>).founderName === 'string'
      ? (legacySettingsRaw as Partial<FounderSettings>).founderName!.trim()
      : '';

  const hasCustomizedProfile =
    Boolean(legacyFounderName) && legacyFounderName !== 'Mariam' && legacyFounderName !== 'مريم';

  const hasUserReports =
    Array.isArray(legacyReportsRaw) &&
    legacyReportsRaw.some(
      (r) =>
        r &&
        typeof r === 'object' &&
        (r as Partial<SavedReport>).planId !== 'demo-nova-coffee-lab'
    );

  // Clean fresh install or untouched v2 Nova Coffee Lab demo -> start properly in onboarding
  if (nonDemoPlans.length === 0 && !hasCustomizedProfile && !hasUserReports) {
    return {
      schemaVersion: 3,
      workspaceMode: 'personal',
      onboarding: createInitialOnboardingState(false, lang),
      personal: createEmptyPersonalSlice(),
      demo: createFreshDemoSlice(),
      lastSavedAt: new Date().toISOString(),
    };
  }

  // Migrate real user plans, settings, and reports safely without losing anything
  const personalSettings = sanitizeFounderSettings(
    legacySettingsRaw,
    createDefaultPersonalSettings()
  );
  if (!hasCustomizedProfile && (personalSettings.founderName === 'Mariam' || personalSettings.founderName === 'مريم')) {
    personalSettings.founderName = '';
  }

  const businessStates: Record<string, BusinessRuntimeState> = {};
  for (const plan of nonDemoPlans) {
    businessStates[plan.id] = createBusinessRuntimeState(plan);
  }

  const validIds = new Set(nonDemoPlans.map((p) => p.id));
  const reports = Array.isArray(legacyReportsRaw)
    ? legacyReportsRaw.filter(
        (r): r is SavedReport =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof (r as SavedReport).planId === 'string' &&
          validIds.has((r as SavedReport).planId)
      )
    : [];

  const activityLog = Array.isArray(legacyActivityRaw)
    ? legacyActivityRaw.filter(
        (a): a is ActivityLogItem =>
          Boolean(a) &&
          typeof a === 'object' &&
          (a as ActivityLogItem).id !== 'act-1' &&
          (a as ActivityLogItem).id !== 'act-2'
      )
    : [];

  const activePlanId =
    legacyActiveId && validIds.has(legacyActiveId)
      ? legacyActiveId
      : nonDemoPlans[0]?.id ?? null;

  return {
    schemaVersion: 3,
    workspaceMode: 'personal',
    onboarding: createInitialOnboardingState(true, lang),
    personal: {
      settings: personalSettings,
      plans: nonDemoPlans,
      activePlanId,
      businessStates,
      reports,
      activityLog,
    },
    demo: createFreshDemoSlice(),
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Create a new personal business strictly from user-provided information with ZERO
 * silent invented numbers. Any unprovided financial field stays `'missing'`.
 */
export function createBusinessPlanFromSetup(input: {
  id?: string;
  name: string;
  industry: string;
  category?: string;
  description?: string;
  businessType: BusinessType;
  country?: string;
  city?: string;
  stage?: BusinessStage;
  unitLabel?: string;
  availableCapital?: number;
  capitalClassification?: 'actual' | 'confirmed_assumption';
  taxRatePct?: number;
  currency?: SupportedCurrency;
  capitalAllocation?: Partial<CapitalAllocation>;
  baselineVariables?: Partial<OperatingVariables>;
  dataProvenance?: BusinessProvenanceMap;
}): BusinessPlan {
  const now = new Date().toISOString();
  const unitLabel = input.unitLabel?.trim() || 'unit';
  const country = input.country?.trim() || '';
  const city = input.city?.trim() || '';
  const location = [city, country].filter(Boolean).join(', ') || 'Local Market';

  const capitalAllocation: CapitalAllocation = {
    ...createBlankCapitalAllocation(),
    ...(input.capitalAllocation ?? {}),
  };

  const baselineVariables: OperatingVariables = {
    ...createBlankOperatingVariables(),
    ...(input.baselineVariables ?? {}),
  };

  const provenance = input.dataProvenance
    ? sanitizeBusinessProvenance(input.dataProvenance, {
        id: input.id || 'draft',
        isHypotheticalDemo: false,
        createdAt: now,
        updatedAt: now,
      })
    : createMissingProvenanceMap(now);

  let availableCapital = 0;
  if (
    typeof input.availableCapital === 'number' &&
    Number.isFinite(input.availableCapital) &&
    input.availableCapital >= 0
  ) {
    availableCapital = clampNonNegative(input.availableCapital);
    if (!input.dataProvenance) {
      const capClass = input.capitalClassification ?? 'actual';
      provenance.availableCapital = makeFieldRecord(
        capClass,
        capClass === 'actual' ? 'user_actual' : 'user_assumption',
        now
      );
    }
  }

  if (
    typeof input.taxRatePct === 'number' &&
    Number.isFinite(input.taxRatePct) &&
    input.taxRatePct >= 0
  ) {
    baselineVariables.taxRatePct = Math.min(45, Math.max(0, input.taxRatePct));
    if (!input.dataProvenance) {
      provenance['var.taxRatePct'] = makeFieldRecord(
        'confirmed_assumption',
        'user_assumption',
        now
      );
    }
  }

  const id = input.id || `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const baselineFinancials = calculateFinancials(
    availableCapital,
    capitalAllocation,
    baselineVariables,
    provenance,
    { updatedAt: now, isHypotheticalDemo: false }
  );

  return {
    id,
    name: input.name.trim(),
    industry: input.industry.trim() || 'General Commerce',
    category: input.category?.trim() || undefined,
    sector: input.category?.trim() || input.industry.trim() || 'General Commerce',
    businessType: input.businessType,
    location,
    country: country || undefined,
    city: city || undefined,
    stage: input.stage ?? 'Startup',
    archived: false,
    currency: normalizeCurrency(input.currency),
    conceptSummary:
      input.description?.trim() ||
      `${input.name.trim()} — ${input.businessType} model initialized in NISTER.`,
    unitLabel,
    availableCapital,
    isHypotheticalDemo: false,
    createdAt: now,
    updatedAt: now,
    operationsMeta: {
      targetCustomer: 'Target customer segment (optional — editable in Business Builder)',
      productsOrServices: input.category?.trim() || input.industry.trim() || '',
      supplierInfo: '',
      operatingSchedule: '',
      distributionModel: `${input.businessType} delivery model`,
      revenueStreams: '',
    },
    capitalAllocation,
    baselineVariables,
    dataProvenance: provenance,
    savedScenarios:
      baselineFinancials.completeness.providedRequiredCount > 0
        ? [
            {
              id: `scen-base-${Date.now()}`,
              name: `Baseline — ${input.name.trim()}`,
              mode: 'baseline',
              createdAt: now,
              notes: 'Initial confirmed/actual baseline configuration.',
              variables: baselineVariables,
              financials: baselineFinancials,
            },
          ]
        : [],
  };
}

export function cloneBusinessWithState(
  sourcePlan: BusinessPlan,
  sourceState: BusinessRuntimeState | undefined,
  duplicateName: string
): { plan: BusinessPlan; runtimeState: BusinessRuntimeState } {
  const newId = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const clonedProvenance: BusinessProvenanceMap = sourcePlan.isHypotheticalDemo
    ? (() => {
        const map = createDemoProvenanceMap(now);
        for (const key of ALL_TRACKED_FIELD_KEYS) {
          map[key] = makeFieldRecord(
            'confirmed_assumption',
            'user_assumption',
            now,
            'Cloned from Demo illustrative template — verify before real decisions'
          );
        }
        return map;
      })()
    : cloneProvenanceMap(sourcePlan.dataProvenance) ??
      sanitizeBusinessProvenance(undefined, sourcePlan);

  const plan: BusinessPlan = {
    ...sourcePlan,
    id: newId,
    name: duplicateName,
    archived: false,
    isHypotheticalDemo: false,
    createdAt: now,
    updatedAt: now,
    dataProvenance: clonedProvenance,
    savedScenarios: sourcePlan.savedScenarios.map((s, idx) => ({
      ...s,
      id: `scen-${Date.now()}-${idx}`,
      variables: { ...s.variables },
      financials: calculateFinancials(
        sourcePlan.availableCapital,
        sourcePlan.capitalAllocation,
        s.variables,
        clonedProvenance,
        { updatedAt: now, isHypotheticalDemo: false }
      ),
    })),
  };

  const baseState = sourceState ?? createBusinessRuntimeState(plan);
  const runtimeState: BusinessRuntimeState = {
    ...baseState,
    simVariables: { ...baseState.simVariables },
    monteCarloConfig: { ...baseState.monteCarloConfig },
    marketConditions: { ...baseState.marketConditions },
    riskOverrides: { ...baseState.riskOverrides },
    advisorMessages: baseState.advisorMessages.map((m) => ({ ...m })),
    updatedAt: now,
  };

  return { plan, runtimeState };
}

function storeNeedsProvenanceMigration(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const src = raw as Partial<NisterWorkspaceStore>;
  const personalPlans = Array.isArray(src.personal?.plans) ? src.personal.plans : [];
  return personalPlans.some(
    (p) => p && typeof p === 'object' && !(p as BusinessPlan).dataProvenance
  );
}

class LocalWorkspaceRepository implements WorkspaceRepository {
  loadStore(): NisterWorkspaceStore {
    const existing = readLocalJson(NISTER_STORAGE_KEYS.store);
    if (existing) {
      if (storeNeedsProvenanceMigration(existing) && !this.hasRecoverySnapshot()) {
        // Preserve untouched pre-provenance snapshot before upgrading (e.g. True luck backup)
        try {
          const snapshot = {
            brand: 'NISTER' as const,
            schemaVersion: 3 as const,
            exportedAt: new Date().toISOString(),
            store: existing as NisterWorkspaceStore,
          };
          localStorage.setItem(NISTER_STORAGE_KEYS.recoveryBackup, JSON.stringify(snapshot));
        } catch {
          // ignore quota error
        }
      }
      return sanitizeWorkspaceStore(existing);
    }

    const hasLegacyV2 =
      Boolean(readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.plans)) ||
      Boolean(readLocalJson(LEGACY_NEXORA_STORAGE_KEYS.settings));
    const migrated = migrateLegacyV2ToStore();
    if (hasLegacyV2 && migrated.personal.plans.length > 0 && !this.hasRecoverySnapshot()) {
      this.saveRecoverySnapshot(migrated);
    }
    return migrated;
  }

  saveStore(store: NisterWorkspaceStore): void {
    try {
      const payload: NisterWorkspaceStore = {
        ...store,
        schemaVersion: 3,
        lastSavedAt: new Date().toISOString(),
      };
      localStorage.setItem(NISTER_STORAGE_KEYS.store, JSON.stringify(payload));
    } catch {
      // ignore quota/private-mode storage errors
    }
  }

  saveRecoverySnapshot(store: NisterWorkspaceStore): void {
    try {
      const snapshot: WorkspaceBackupFile = {
        brand: 'NISTER',
        schemaVersion: 3,
        exportedAt: new Date().toISOString(),
        store,
      };
      localStorage.setItem(NISTER_STORAGE_KEYS.recoveryBackup, JSON.stringify(snapshot));
    } catch {
      // ignore storage errors
    }
  }

  loadRecoverySnapshot(): NisterWorkspaceStore | null {
    const parsed = readLocalJson(NISTER_STORAGE_KEYS.recoveryBackup);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Partial<WorkspaceBackupFile>;
    if (candidate.store) {
      return sanitizeWorkspaceStore(candidate.store);
    }
    return null;
  }

  hasRecoverySnapshot(): boolean {
    try {
      return Boolean(localStorage.getItem(NISTER_STORAGE_KEYS.recoveryBackup));
    } catch {
      return false;
    }
  }

  exportBackupJson(store: NisterWorkspaceStore): string {
    const backup: WorkspaceBackupFile = {
      brand: 'NISTER',
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      store,
    };
    return JSON.stringify(backup, null, 2);
  }

  importBackupJson(rawJson: string, currentStore: NisterWorkspaceStore): NisterWorkspaceStore {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error('Invalid backup JSON format.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Backup file must be a JSON object.');
    }

    // Save a recovery snapshot of current state before replacing
    this.saveRecoverySnapshot(currentStore);

    const record = parsed as Partial<WorkspaceBackupFile>;
    if (record.store && typeof record.store === 'object') {
      return sanitizeWorkspaceStore(record.store);
    }

    // Support importing older legacy v2 backup exports cleanly
    if (Array.isArray(record.plans) || (record.settings && typeof record.settings === 'object')) {
      const importedPlans = deduplicateAndSanitizePlans(record.plans, { allowDemo: false });
      const importedSettings = sanitizeFounderSettings(
        record.settings,
        currentStore.personal.settings
      );
      const businessStates: Record<string, BusinessRuntimeState> = {};
      for (const plan of importedPlans) {
        businessStates[plan.id] = createBusinessRuntimeState(plan);
      }
      return {
        schemaVersion: 3,
        workspaceMode: 'personal',
        onboarding: createInitialOnboardingState(true, getSavedLanguage()),
        personal: {
          settings: importedSettings,
          plans: importedPlans,
          activePlanId: importedPlans[0]?.id ?? null,
          businessStates,
          reports: currentStore.personal.reports,
          activityLog: currentStore.personal.activityLog,
        },
        demo: currentStore.demo,
        lastSavedAt: new Date().toISOString(),
      };
    }

    throw new Error('Unrecognized NISTER backup structure.');
  }
}

export const workspaceRepository: WorkspaceRepository = new LocalWorkspaceRepository();

export function loadInitialTheme(): 'dark' | 'light' {
  try {
    const raw =
      localStorage.getItem(NISTER_STORAGE_KEYS.theme) ??
      localStorage.getItem(LEGACY_NEXORA_STORAGE_KEYS.theme);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // fallback
  }
  return 'dark';
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(NISTER_STORAGE_KEYS.theme, theme);
  } catch {
    // ignore storage errors
  }
}
