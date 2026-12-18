import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MotionConfig, motion } from 'motion/react';
import type {
  ActivityLogItem,
  AdvisorMessage,
  BusinessPlan,
  BusinessRuntimeState,
  FounderSettings,
  MarketConditions,
  MonteCarloConfig,
  NavSection,
  NisterWorkspaceStore,
  OnboardingDraft,
  OnboardingState,
  OperatingVariables,
  OpportunitySuggestion,
  RiskItem,
  SavedReport,
  SavedScenario,
  ScenarioMode,
  WorkspaceSlice,
} from './types/nexora';
import {
  applyRiskMatrixToFinancials,
  applyScenarioPreset,
  calculateFinancials,
  deriveDynamicRiskMatrix,
  formatEGP,
  formatPercent,
} from './engine/financialEngine';
import { opportunityToDraft } from './utils/opportunityDraft';
import {
  exportFinancialSummaryCSV,
  exportFinancialSummaryPDF,
} from './utils/exportSummary';
import {
  DEFAULT_MARKET_CONDITIONS,
  DEFAULT_MONTE_CARLO_CONFIG,
  createDefaultPersonalSettings,
} from './data/demoData';
import {
  cloneBusinessWithState,
  createBusinessPlanFromSetup,
  createBusinessRuntimeState,
  createEmptyPersonalSlice,
  createFreshDemoSlice,
  createInitialOnboardingState,
  loadInitialTheme,
  saveThemePreference,
  workspaceRepository,
} from './services/workspaceRepository';
import {
  ALL_TRACKED_FIELD_KEYS,
  confirmFieldsInProvenance,
} from './services/provenance';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import {
  ToastContainer,
  ViewLoadingSkeleton,
  WorkspaceEmptyState,
  type ToastMessage,
} from './components/common/UiPrimitives';
import type { SimulatorTab } from './components/views/SimulatorView';
import { isNative, saveReportFile, setAndroidBackHandler, syncNativeTheme } from './lib/native';
import {
  changeAppLanguage,
  formatTimeValue,
  getCurrencyCode,
  getLocalizedFounderProfile,
  getLocalizedPlanMeta,
  localizeRiskItem,
  normalizeLanguage,
  setFormatPreferences,
  translateScenarioMode,
  translateUnitLabel,
} from './i18n';
import {
  buildCompactAdvisorPayload,
  isRequestCancelledError,
  postAdvisor,
} from './lib/aiApi';

const DashboardView = lazy(() =>
  import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const DiscoverView = lazy(() =>
  import('./components/views/DiscoverView').then((m) => ({ default: m.DiscoverView }))
);
const BusinessPlansView = lazy(() =>
  import('./components/views/BusinessPlansView').then((m) => ({ default: m.BusinessPlansView }))
);
const BusinessBuilderView = lazy(() =>
  import('./components/views/BusinessBuilderView').then((m) => ({ default: m.BusinessBuilderView }))
);
const FinancialIntelligenceView = lazy(() =>
  import('./components/views/FinancialIntelligenceView').then((m) => ({
    default: m.FinancialIntelligenceView,
  }))
);
const SimulatorView = lazy(() =>
  import('./components/views/SimulatorView').then((m) => ({ default: m.SimulatorView }))
);
const MarketSimulatorView = lazy(() =>
  import('./components/views/MarketSimulatorView').then((m) => ({ default: m.MarketSimulatorView }))
);
const RiskAnalysisView = lazy(() =>
  import('./components/views/RiskAnalysisView').then((m) => ({ default: m.RiskAnalysisView }))
);
const AdvisorView = lazy(() =>
  import('./components/views/AdvisorView').then((m) => ({ default: m.AdvisorView }))
);
const ReportsInsightsView = lazy(() =>
  import('./components/views/ReportsInsightsView').then((m) => ({ default: m.ReportsInsightsView }))
);
const GrowthHubView = lazy(() =>
  import('./components/views/GrowthHubView').then((m) => ({ default: m.GrowthHubView }))
);
const SettingsView = lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView }))
);

const VALID_SECTIONS: ReadonlyArray<NavSection> = [
  'overview',
  'discover',
  'businesses',
  'builder',
  'financials',
  'simulator',
  'market',
  'risk',
  'advisor',
  'reports',
  'growth',
  'settings',
];

function resolveSectionFromPath(pathname: string): NavSection {
  const segment = pathname.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() ?? '';
  if (!segment || segment === 'index.html' || segment === 'overview') {
    return 'overview';
  }
  return VALID_SECTIONS.includes(segment as NavSection)
    ? (segment as NavSection)
    : 'overview';
}

function getPathForSection(section: NavSection): string {
  return section === 'overview' ? '/' : `/${section}`;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [store, setStore] = useState<NisterWorkspaceStore>(() => workspaceRepository.loadStore());
  const [theme, setTheme] = useState<'dark' | 'light'>(loadInitialTheme);
  const [activeSection, setActiveSection] = useState<NavSection>(() =>
    typeof window !== 'undefined' && !isNative()
      ? resolveSectionFromPath(window.location.pathname)
      : 'overview'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [simulatorTab, setSimulatorTab] = useState<SimulatorTab>('controls');
  const [builderDraft, setBuilderDraft] = useState<Partial<BusinessPlan> | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [undoByPlanId, setUndoByPlanId] = useState<
    Record<string, Array<{ variables: OperatingVariables; mode: ScenarioMode }>>
  >({});

  const isDemo = store.workspaceMode === 'demo';
  const activeSlice: WorkspaceSlice = isDemo ? store.demo : store.personal;
  const plans = activeSlice.plans;
  const settings = activeSlice.settings;
  const activityLog = activeSlice.activityLog;

  const activePlan = useMemo<BusinessPlan | null>(() => {
    if (plans.length === 0) return null;
    if (activeSlice.activePlanId) {
      const matched = plans.find((p) => p.id === activeSlice.activePlanId && !p.archived);
      if (matched) return matched;
      const matchedArchived = plans.find((p) => p.id === activeSlice.activePlanId);
      if (matchedArchived) return matchedArchived;
    }
    return plans.find((p) => !p.archived) ?? null;
  }, [plans, activeSlice.activePlanId]);

  const activeRuntime = useMemo<BusinessRuntimeState | null>(() => {
    if (!activePlan) return null;
    return activeSlice.businessStates[activePlan.id] ?? createBusinessRuntimeState(activePlan);
  }, [activePlan, activeSlice.businessStates]);

  const simVariables = useMemo<OperatingVariables | null>(
    () => (activeRuntime ? activeRuntime.simVariables : null),
    [activeRuntime]
  );
  const scenarioMode: ScenarioMode = activeRuntime?.scenarioMode ?? 'baseline';
  const monteCarloConfig: MonteCarloConfig =
    activeRuntime?.monteCarloConfig ?? DEFAULT_MONTE_CARLO_CONFIG;
  const marketConditions: MarketConditions =
    activeRuntime?.marketConditions ?? DEFAULT_MARKET_CONDITIONS;
  const riskOverrides = useMemo(
    () => activeRuntime?.riskOverrides ?? {},
    [activeRuntime?.riskOverrides]
  );
  const advisorMessages: AdvisorMessage[] = useMemo(
    () => activeRuntime?.advisorMessages ?? [],
    [activeRuntime?.advisorMessages]
  );

  const advisorMessagesRef = useRef<AdvisorMessage[]>(advisorMessages);
  advisorMessagesRef.current = advisorMessages;
  const advisorAbortRef = useRef<AbortController | null>(null);
  const advisorInFlightRef = useRef(false);
  const advisorSeqRef = useRef(0);

  // Sync language, currency, number/date format preferences whenever settings/plan/lang change
  useEffect(() => {
    setFormatPreferences({
      language: normalizeLanguage(i18n.language),
      currency: activePlan?.currency ?? settings.preferredCurrency ?? 'EGP',
      numberFormat: settings.numberFormat ?? 'standard',
      dateFormat: settings.dateFormat ?? 'medium',
    });
  }, [
    i18n.language,
    activePlan?.currency,
    settings.preferredCurrency,
    settings.numberFormat,
    settings.dateFormat,
  ]);

  // Persist unified multi-business store automatically
  useEffect(() => {
    workspaceRepository.saveStore(store);
  }, [store]);

  // Sync dark/light class, accent preset, meta theme-color, and Android status bar
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const accent = settings.accentPreset ?? 'burgundy';
    if (accent === 'burgundy') {
      root.removeAttribute('data-accent');
    } else {
      root.setAttribute('data-accent', accent);
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#090306' : '#FAF6F7');
    }
    void syncNativeTheme(theme);
    saveThemePreference(theme);
  }, [theme, settings.accentPreset]);

  // Android hardware back handler
  useEffect(() => {
    setAndroidBackHandler(() => {
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return true;
      }
      if (activeSection !== 'overview') {
        setActiveSection('overview');
        return true;
      }
      return false;
    });
    return () => setAndroidBackHandler(null);
  }, [mobileMenuOpen, activeSection]);

  // Synchronize Web URL paths cleanly so deep links & browser refresh work across Cloudflare Pages SPA routes
  useEffect(() => {
    if (typeof window === 'undefined' || isNative()) return;
    const handlePopState = () => {
      setActiveSection(resolveSectionFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || isNative() || !store.onboarding.completed) return;
    const targetPath = getPathForSection(activeSection);
    if (resolveSectionFromPath(window.location.pathname) !== activeSection) {
      window.history.pushState({ section: activeSection }, '', targetPath);
    }
  }, [activeSection, store.onboarding.completed]);

  const cancelAdvisorRequest = useCallback(() => {
    advisorSeqRef.current += 1;
    advisorAbortRef.current?.abort();
    advisorAbortRef.current = null;
    advisorInFlightRef.current = false;
    setAdvisorLoading(false);
  }, []);

  // Abort any in-flight AI stream when switching active business or workspace mode
  useEffect(() => {
    cancelAdvisorRequest();
  }, [activePlan?.id, store.workspaceMode, cancelAdvisorRequest]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const updateActiveSlice = useCallback(
    (updater: (prev: WorkspaceSlice) => WorkspaceSlice) => {
      setStore((prevStore) => {
        const key = prevStore.workspaceMode === 'demo' ? 'demo' : 'personal';
        return {
          ...prevStore,
          [key]: updater(prevStore[key]),
        };
      });
    },
    []
  );

  const updateActiveRuntimeState = useCallback(
    (
      planId: string,
      updater: (prev: BusinessRuntimeState, plan: BusinessPlan) => BusinessRuntimeState
    ) => {
      updateActiveSlice((slice) => {
        const plan = slice.plans.find((p) => p.id === planId);
        if (!plan) return slice;
        const current = slice.businessStates[planId] ?? createBusinessRuntimeState(plan);
        return {
          ...slice,
          businessStates: {
            ...slice.businessStates,
            [planId]: {
              ...updater(current, plan),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [updateActiveSlice]
  );

  const logActivity = useCallback(
    (
      type: ActivityLogItem['type'],
      title: string,
      detail: string,
      planId?: string
    ) => {
      const entry: ActivityLogItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        planId,
        type,
        title,
        detail,
        timestamp: new Date().toISOString(),
      };
      updateActiveSlice((slice) => ({
        ...slice,
        activityLog: [entry, ...slice.activityLog].slice(0, 25),
      }));
    },
    [updateActiveSlice]
  );

  const setActivePlanId = useCallback(
    (planId: string | null) => {
      updateActiveSlice((slice) => ({
        ...slice,
        activePlanId: planId,
      }));
    },
    [updateActiveSlice]
  );

  const setSettings = useCallback(
    (next: FounderSettings) => {
      updateActiveSlice((slice) => ({
        ...slice,
        settings: next,
      }));
    },
    [updateActiveSlice]
  );

  const updateActivePlan = useCallback(
    (updater: (prev: BusinessPlan) => BusinessPlan) => {
      if (!activePlan) return;
      const targetId = activePlan.id;
      updateActiveSlice((slice) => {
        const currentPlan = slice.plans.find((p) => p.id === targetId);
        if (!currentPlan) return slice;
        const updatedPlan = updater(currentPlan);
        const currentRuntime =
          slice.businessStates[targetId] ?? createBusinessRuntimeState(currentPlan);
        const nextRuntime =
          currentRuntime.scenarioMode === 'baseline'
            ? { ...currentRuntime, simVariables: { ...updatedPlan.baselineVariables } }
            : currentRuntime;
        return {
          ...slice,
          plans: slice.plans.map((p) => (p.id === targetId ? updatedPlan : p)),
          businessStates: {
            ...slice.businessStates,
            [targetId]: nextRuntime,
          },
        };
      });
    },
    [activePlan, updateActiveSlice]
  );

  // Deterministic calculations strictly scoped to the active business
  const baselineFinancials = useMemo(() => {
    if (!activePlan) return null;
    return calculateFinancials(
      activePlan.availableCapital,
      activePlan.capitalAllocation,
      activePlan.baselineVariables,
      activePlan.dataProvenance,
      {
        updatedAt: activePlan.updatedAt,
        isHypotheticalDemo: activePlan.isHypotheticalDemo,
      }
    );
  }, [activePlan]);

  const baseSimulatedFinancials = useMemo(() => {
    if (!activePlan || !simVariables) return null;
    return calculateFinancials(
      activePlan.availableCapital,
      activePlan.capitalAllocation,
      simVariables,
      activePlan.dataProvenance,
      {
        updatedAt: activeRuntime?.updatedAt || activePlan.updatedAt,
        isHypotheticalDemo: activePlan.isHypotheticalDemo,
      }
    );
  }, [activePlan, simVariables, activeRuntime?.updatedAt]);

  const hasRiskOverrides = Object.keys(riskOverrides).length > 0;

  const riskItems: RiskItem[] = useMemo(() => {
    if (!activePlan || !simVariables || !baseSimulatedFinancials) return [];
    const baseRisks = deriveDynamicRiskMatrix(
      activePlan,
      simVariables,
      baseSimulatedFinancials
    );
    return baseRisks.map((item) => {
      const ov = riskOverrides[item.id];
      const overridden = ov
        ? {
            ...item,
            likelihood: ov.likelihood,
            impact: ov.impact,
            score: ov.likelihood * ov.impact,
          }
        : item;
      return localizeRiskItem(
        overridden,
        activePlan,
        simVariables,
        baseSimulatedFinancials,
        t
      );
    });
  }, [activePlan, simVariables, baseSimulatedFinancials, riskOverrides, t]);

  const simulatedFinancials = useMemo(() => {
    if (!baseSimulatedFinancials) return null;
    return applyRiskMatrixToFinancials(baseSimulatedFinancials, riskItems);
  }, [baseSimulatedFinancials, riskItems]);

  const activePlanReports = useMemo(() => {
    if (!activePlan) return [];
    return activeSlice.reports.filter((r) => r.planId === activePlan.id);
  }, [activeSlice.reports, activePlan]);

  // Onboarding handlers
  const handleUpdateOnboardingState = (updater: (prev: OnboardingState) => OnboardingState) => {
    setStore((prev) => ({
      ...prev,
      onboarding: updater(prev.onboarding),
    }));
  };

  const handleCompleteOnboarding = (draft: OnboardingDraft) => {
    const resolvedRole =
      draft.founderRole === 'Other'
        ? draft.customFounderRole.trim() || 'Founder'
        : draft.founderRole;

    const parsedTax =
      draft.taxRatePct.trim() !== '' ? Number(draft.taxRatePct) : Number.NaN;
    const hasTax = Number.isFinite(parsedTax) && parsedTax >= 0;
    const taxRatePct = hasTax ? Math.min(45, Math.max(0, parsedTax)) : undefined;
    const parsedCapital =
      draft.availableCapital.trim() !== '' ? Number(draft.availableCapital) : Number.NaN;
    const hasCapital = Number.isFinite(parsedCapital) && parsedCapital > 0;
    const basePersonal = createDefaultPersonalSettings();

    const personalSettings: FounderSettings = {
      ...basePersonal,
      founderName: draft.founderName.trim(),
      founderRole: resolvedRole,
      contactEmail: draft.contactEmail.trim(),
      defaultCountry: draft.defaultCountry.trim(),
      defaultCity: draft.defaultCity.trim(),
      defaultTaxRatePct: taxRatePct ?? basePersonal.defaultTaxRatePct,
      preferredCurrency: draft.preferredCurrency,
      defaultProjectionPeriod: draft.defaultProjectionPeriod,
      defaultStartingCapital: hasCapital ? parsedCapital : undefined,
      defaultUnitLabel: draft.preferredUnit || 'unit',
      workspaceName: draft.founderName.trim()
        ? `${draft.founderName.trim()} — NISTER`
        : basePersonal.workspaceName,
    };

    const wantsInitialBusiness =
      (draft.businessIntent === 'existing' || draft.businessIntent === 'new') &&
      Boolean(draft.businessName.trim());

    let newPlans: BusinessPlan[] = [];
    let newActiveId: string | null = null;
    const newStates: Record<string, BusinessRuntimeState> = {};

    if (wantsInitialBusiness) {
      const created = createBusinessPlanFromSetup({
        name: draft.businessName,
        industry: draft.industry,
        category: draft.businessCategory,
        description: draft.businessDescription,
        businessType: draft.businessType,
        country: draft.businessCountry || draft.defaultCountry,
        city: draft.businessCity || draft.defaultCity,
        stage: draft.businessStage,
        unitLabel: draft.preferredUnit || 'unit',
        availableCapital: hasCapital ? parsedCapital : undefined,
        capitalClassification: draft.capitalClassification ?? 'actual',
        taxRatePct,
        currency: draft.preferredCurrency,
      });
      newPlans = [created];
      newActiveId = created.id;
      newStates[created.id] = createBusinessRuntimeState(created);
      personalSettings.defaultActiveBusinessId = created.id;
    }

    void changeAppLanguage(draft.preferredLanguage);
    setFormatPreferences({
      language: draft.preferredLanguage,
      currency: draft.preferredCurrency,
      numberFormat: personalSettings.numberFormat,
      dateFormat: personalSettings.dateFormat,
    });

    setStore((prev) => ({
      ...prev,
      workspaceMode: 'personal',
      onboarding: {
        ...prev.onboarding,
        completed: true,
        currentStep: 5,
        completedAt: new Date().toISOString(),
        draft,
      },
      personal: {
        settings: personalSettings,
        plans: [...newPlans, ...prev.personal.plans],
        activePlanId: newActiveId ?? prev.personal.activePlanId,
        businessStates: { ...prev.personal.businessStates, ...newStates },
        reports: prev.personal.reports,
        activityLog: prev.personal.activityLog,
      },
    }));

    setActiveSection(draft.businessIntent === 'exploring' ? 'discover' : 'overview');
  };

  // Demo Mode Isolation Switching
  const handleEnterDemoWorkspace = () => {
    cancelAdvisorRequest();
    setBuilderDraft(null);
    setStore((prev) => ({
      ...prev,
      workspaceMode: 'demo',
      demo:
        prev.demo.plans.length > 0
          ? prev.demo
          : createFreshDemoSlice(),
    }));
    setActiveSection('overview');
    pushToast('info', t('common.appFeedback.enteredDemoTitle'));
  };

  const handleExitDemoWorkspace = () => {
    cancelAdvisorRequest();
    setBuilderDraft(null);
    setStore((prev) => ({
      ...prev,
      workspaceMode: 'personal',
    }));
    setActiveSection('overview');
    pushToast('success', t('common.appFeedback.exitedDemoTitle'));
  };

  const handleClearDemoData = () => {
    cancelAdvisorRequest();
    setStore((prev) => ({
      ...prev,
      demo: createFreshDemoSlice(),
    }));
    pushToast('info', t('common.appFeedback.demoClearedTitle'));
  };

  // Discover -> Add to Projects or Build in Wizard
  const handleAddOpportunityToProjects = (
    opp: OpportunitySuggestion,
    capitalEGP: number
  ) => {
    const draft = opportunityToDraft(opp, capitalEGP, settings, t);
    const vars = draft.baselineVariables!;
    const alloc = draft.capitalAllocation!;
    const newId = `plan-${Date.now()}`;
    const newPlan: BusinessPlan = {
      id: newId,
      name: draft.name!,
      industry: draft.industry!,
      category: draft.sector,
      sector: draft.sector!,
      businessType: draft.businessType!,
      location: draft.location!,
      country: draft.country,
      city: draft.city,
      stage: draft.stage ?? 'Idea',
      archived: false,
      currency: settings.preferredCurrency ?? 'EGP',
      conceptSummary: draft.conceptSummary!,
      unitLabel: draft.unitLabel!,
      availableCapital: capitalEGP,
      isHypotheticalDemo: isDemo,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      operationsMeta: draft.operationsMeta!,
      capitalAllocation: alloc,
      baselineVariables: vars,
      dataProvenance: draft.dataProvenance,
      savedScenarios: [
        {
          id: `scen-base-${Date.now()}`,
          name: `${translateScenarioMode('baseline', t)} — ${draft.name}`,
          mode: 'baseline',
          createdAt: new Date().toISOString(),
          notes: t('common.appFeedback.generatedFromDiscoverNote'),
          variables: vars,
          financials: calculateFinancials(
            capitalEGP,
            alloc,
            vars,
            draft.dataProvenance,
            { isHypotheticalDemo: isDemo }
          ),
        },
      ],
    };

    const runtime = createBusinessRuntimeState(newPlan);
    updateActiveSlice((slice) => ({
      ...slice,
      plans: [newPlan, ...slice.plans],
      activePlanId: newId,
      businessStates: {
        ...slice.businessStates,
        [newId]: runtime,
      },
    }));

    setActiveSection('businesses');
    logActivity(
      'discovery',
      t('common.appFeedback.addedActivityTitle', { name: newPlan.name }),
      t('common.appFeedback.addedActivityDetail', { capital: formatEGP(capitalEGP) }),
      newId
    );
    pushToast(
      'success',
      t('common.appFeedback.addedProjectTitle'),
      t('common.appFeedback.addedProjectDetail', { name: newPlan.name })
    );
  };

  const handleBuildOpportunityInWizard = (
    opp: OpportunitySuggestion,
    capitalEGP: number
  ) => {
    setBuilderDraft(opportunityToDraft(opp, capitalEGP, settings, t));
    setActiveSection('builder');
    pushToast(
      'info',
      t('common.appFeedback.builderLoadedTitle'),
      t('common.appFeedback.builderLoadedDetail', { name: opp.title })
    );
  };

  // Business Builder handlers (create or edit existing business cleanly)
  const upsertBusinessPlan = (plan: BusinessPlan, launchTarget?: 'simulator' | 'overview') => {
    const cleanPlan: BusinessPlan = {
      ...plan,
      currency: plan.currency ?? settings.preferredCurrency ?? 'EGP',
      isHypotheticalDemo: isDemo ? plan.isHypotheticalDemo : false,
    };

    updateActiveSlice((slice) => {
      const exists = slice.plans.some((p) => p.id === cleanPlan.id);
      const existingRuntime = slice.businessStates[cleanPlan.id];
      const nextRuntime: BusinessRuntimeState = existingRuntime
        ? {
            ...existingRuntime,
            simVariables:
              existingRuntime.scenarioMode === 'baseline'
                ? { ...cleanPlan.baselineVariables }
                : existingRuntime.simVariables,
            updatedAt: new Date().toISOString(),
          }
        : createBusinessRuntimeState(cleanPlan);

      return {
        ...slice,
        plans: exists
          ? slice.plans.map((p) => (p.id === cleanPlan.id ? cleanPlan : p))
          : [cleanPlan, ...slice.plans],
        activePlanId: cleanPlan.id,
        businessStates: {
          ...slice.businessStates,
          [cleanPlan.id]: nextRuntime,
        },
      };
    });

    if (launchTarget) {
      setBuilderDraft(null);
      setActiveSection(launchTarget);
    }
  };

  const handleSaveBuilderDraft = (plan: BusinessPlan) => {
    upsertBusinessPlan(plan);
    logActivity(
      'plan',
      t('common.appFeedback.draftSavedActivityTitle', { name: plan.name }),
      `${plan.industry} · ${plan.location}`,
      plan.id
    );
    pushToast(
      'success',
      t('common.appFeedback.draftSavedTitle'),
      t('common.appFeedback.draftSavedDetail', { name: plan.name })
    );
  };

  const handleGenerateFromBuilder = (plan: BusinessPlan, launchSimulator: boolean) => {
    upsertBusinessPlan(plan, launchSimulator ? 'simulator' : 'overview');
    if (launchSimulator) {
      setSimulatorTab('controls');
    }
    logActivity(
      'plan',
      t('common.appFeedback.modelGeneratedActivityTitle', { name: plan.name }),
      t('common.appFeedback.addedActivityDetail', {
        capital: formatEGP(plan.availableCapital),
      }),
      plan.id
    );
    pushToast(
      'success',
      t('common.appFeedback.modelGeneratedTitle'),
      launchSimulator
        ? t('common.appFeedback.modelGeneratedSim')
        : t('common.appFeedback.modelGeneratedOverview')
    );
  };

  // Digital Twin Simulator handlers (per-business isolated!)
  const pushUndoState = (
    planId: string,
    snapshot: OperatingVariables,
    mode: ScenarioMode
  ) => {
    setUndoByPlanId((prev) => ({
      ...prev,
      [planId]: [...(prev[planId] ?? []).slice(-14), { variables: snapshot, mode }],
    }));
  };

  const currentUndoStack = activePlan ? undoByPlanId[activePlan.id] ?? [] : [];

  const handleChangeSimVariable = (key: keyof OperatingVariables, value: number) => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    const sanitizedVal =
      key === 'productionCapacity' || key === 'employeeCount'
        ? Math.max(1, value)
        : Math.max(0, value);
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      scenarioMode: 'custom',
      simVariables: {
        ...prev.simVariables,
        [key]: sanitizedVal,
      },
    }));
  };

  const handleUndoSim = () => {
    if (!activePlan || currentUndoStack.length === 0) return;
    const last = currentUndoStack[currentUndoStack.length - 1];
    setUndoByPlanId((prev) => ({
      ...prev,
      [activePlan.id]: currentUndoStack.slice(0, -1),
    }));
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      simVariables: last.variables,
      scenarioMode: last.mode,
    }));
    pushToast('info', t('common.appFeedback.revertedTitle'));
  };

  const handleRunSimulation = () => {
    if (!activePlan || !simulatedFinancials) return;
    const localizedUnit = translateUnitLabel(activePlan.unitLabel, t);
    const localizedMode = translateScenarioMode(scenarioMode, t);
    const beLabel =
      simulatedFinancials.breakEvenUnits !== null
        ? `${simulatedFinancials.breakEvenUnits} ${localizedUnit}${t('common.units.perMonth')}`
        : t('common.units.unviable');
    logActivity(
      'simulation',
      t('common.appFeedback.simRunActivityTitle', { mode: localizedMode }),
      t('common.appFeedback.simRunActivityDetail', {
        name: activePlan.name,
        profit: formatEGP(simulatedFinancials.netProfit, true),
        margin: formatPercent(simulatedFinancials.profitMarginPct),
      }),
      activePlan.id
    );
    pushToast(
      'success',
      t('common.appFeedback.simRecalcTitle'),
      t('common.appFeedback.simRecalcDetail', {
        profit: formatEGP(simulatedFinancials.netProfit, true),
        breakEven: beLabel,
      })
    );
  };

  const handleApplyPreset = (mode: Exclude<ScenarioMode, 'custom'>) => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    const nextVars = applyScenarioPreset(activePlan.baselineVariables, mode, settings);
    const nextFin = calculateFinancials(
      activePlan.availableCapital,
      activePlan.capitalAllocation,
      nextVars,
      activePlan.dataProvenance,
      { updatedAt: activePlan.updatedAt, isHypotheticalDemo: activePlan.isHypotheticalDemo }
    );
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      scenarioMode: mode,
      simVariables: nextVars,
    }));
    logActivity(
      'simulation',
      t('common.appFeedback.switchedPresetActivityTitle', {
        mode: translateScenarioMode(mode, t),
      }),
      `${t('simulator.netProfit')}: ${formatEGP(nextFin.netProfit, true)}`,
      activePlan.id
    );
  };

  const handleApplyRawMaterialSpike20 = () => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    const spikedCost =
      Math.round(activePlan.baselineVariables.unitRawMaterialCost * 1.2 * 100) / 100;
    const nextVars = {
      ...activePlan.baselineVariables,
      unitRawMaterialCost: spikedCost,
    };
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      scenarioMode: 'custom',
      simVariables: nextVars,
    }));
    setSimulatorTab('controls');
    setActiveSection('simulator');
    logActivity(
      'simulation',
      t('common.appFeedback.rawStressActivityTitle'),
      t('common.appFeedback.rawStressActivityDetail', {
        cost: `${spikedCost.toFixed(2)} ${getCurrencyCode()}`,
      }),
      activePlan.id
    );
    pushToast(
      'warning',
      t('common.appFeedback.rawStressTitle'),
      t('common.appFeedback.rawStressDetail')
    );
  };

  const handleApplyDemandDrop15 = () => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    const droppedVol = Math.max(
      10,
      Math.round(activePlan.baselineVariables.monthlySalesVolume * 0.85)
    );
    const localizedUnit = translateUnitLabel(activePlan.unitLabel, t);
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      scenarioMode: 'custom',
      simVariables: {
        ...prev.simVariables,
        monthlySalesVolume: droppedVol,
      },
    }));
    logActivity(
      'simulation',
      t('common.appFeedback.demandDropActivityTitle'),
      t('common.appFeedback.demandDropActivityDetail', {
        volume: droppedVol,
        unit: localizedUnit,
      }),
      activePlan.id
    );
    pushToast(
      'warning',
      t('common.appFeedback.demandDropTitle'),
      t('common.appFeedback.demandDropDetail', {
        volume: droppedVol,
        unit: localizedUnit,
      })
    );
  };

  const handleResetBaseline = () => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      scenarioMode: 'baseline',
      simVariables: { ...activePlan.baselineVariables },
    }));
    pushToast('info', t('common.appFeedback.resetBaselineTitle'));
  };

  const handleSaveScenario = (name: string, notes: string) => {
    if (!activePlan || !simVariables || !simulatedFinancials) return;
    const snapshot: SavedScenario = {
      id: `scen-${Date.now()}`,
      name,
      mode: scenarioMode,
      createdAt: new Date().toISOString(),
      notes,
      variables: { ...simVariables },
      financials: simulatedFinancials,
    };
    updateActivePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      savedScenarios: [snapshot, ...prev.savedScenarios],
    }));
    logActivity(
      'simulation',
      t('common.appFeedback.scenarioSavedActivityTitle', { name }),
      `${t('simulator.netProfit')}: ${formatEGP(simulatedFinancials.netProfit, true)}`,
      activePlan.id
    );
    pushToast(
      'success',
      t('common.appFeedback.scenarioSavedTitle'),
      t('common.appFeedback.scenarioSavedDetail', { name })
    );
  };

  const handleDuplicateActiveScenario = () => {
    const label = t('common.appFeedback.dupScenarioName', {
      mode: translateScenarioMode(scenarioMode, t),
      time: formatTimeValue(new Date()),
    });
    handleSaveScenario(label, t('common.appFeedback.dupScenarioNote'));
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      simVariables: { ...scenario.variables },
      scenarioMode: scenario.mode,
    }));
    setSimulatorTab('controls');
    setActiveSection('simulator');
    pushToast('info', t('common.appFeedback.loadedScenarioTitle', { name: scenario.name }));
  };

  const handleDeleteScenario = (scenarioId: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      savedScenarios: prev.savedScenarios.filter((s) => s.id !== scenarioId),
    }));
    pushToast('info', t('common.appFeedback.removedScenarioTitle'));
  };

  const handleUpdateMonteCarloConfig = (cfg: MonteCarloConfig) => {
    if (!activePlan) return;
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      monteCarloConfig: cfg,
    }));
  };

  const handleUpdateMarketConditions = (next: MarketConditions) => {
    if (!activePlan) return;
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      marketConditions: next,
    }));
  };

  // Market Simulator -> Push to Digital Twin
  const handleApplyMarketToTwin = (shockedVars: OperatingVariables) => {
    if (!activePlan || !simVariables) return;
    pushUndoState(activePlan.id, simVariables, scenarioMode);
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      simVariables: shockedVars,
      scenarioMode: 'custom',
    }));
    setSimulatorTab('controls');
    setActiveSection('simulator');
    logActivity(
      'simulation',
      t('common.appFeedback.marketAppliedActivityTitle'),
      t('common.appFeedback.marketAppliedActivityDetail', {
        seasonality: t(`common.enums.seasonality.${marketConditions.seasonality}`),
        pressure: t(`common.enums.economicPressure.${marketConditions.economicPressure}`),
      }),
      activePlan.id
    );
    pushToast('success', t('common.appFeedback.marketAppliedTitle'));
  };

  // Risk Overrides (per-business!)
  const handleOverrideRiskScore = (riskId: string, likelihood: number, impact: number) => {
    if (!activePlan) return;
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      riskOverrides: { ...prev.riskOverrides, [riskId]: { likelihood, impact } },
    }));
    logActivity(
      'risk',
      t('common.appFeedback.riskAdjustedActivityTitle'),
      t('common.appFeedback.riskAdjustedActivityDetail', { likelihood, impact }),
      activePlan.id
    );
  };

  const handleResetRiskOverrides = () => {
    if (!activePlan) return;
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      riskOverrides: {},
    }));
    pushToast('info', t('common.appFeedback.riskResetTitle'));
  };

  // AI Advisor (strictly scoped to activePlan!)
  const sendAdvisorQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (
      !trimmed ||
      advisorInFlightRef.current ||
      !activePlan ||
      !simVariables ||
      !simulatedFinancials ||
      !baselineFinancials
    ) {
      return;
    }

    const targetPlanId = activePlan.id;
    const seq = ++advisorSeqRef.current;
    const controller = new AbortController();
    advisorAbortRef.current?.abort();
    advisorAbortRef.current = controller;
    advisorInFlightRef.current = true;

    const historySnapshot = advisorMessagesRef.current.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: AdvisorMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    updateActiveRuntimeState(targetPlanId, (prev) => ({
      ...prev,
      advisorMessages: [...prev.advisorMessages, userMsg],
    }));
    setAdvisorLoading(true);

    try {
      const payload = buildCompactAdvisorPayload({
        question: trimmed,
        history: historySnapshot,
        activePlan,
        activeVariables: simVariables,
        calculatedFinancials: simulatedFinancials,
        baselineFinancials,
        scenarioLabel: scenarioMode,
        riskItems,
        marketConditions,
        isRiskOverridden: hasRiskOverrides,
      });
      const data = await postAdvisor(payload, { signal: controller.signal });
      if (seq !== advisorSeqRef.current) return;

      const assistantMsg: AdvisorMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      updateActiveRuntimeState(targetPlanId, (prev) => ({
        ...prev,
        advisorMessages: [...prev.advisorMessages, assistantMsg],
      }));
    } catch (err: unknown) {
      if (seq !== advisorSeqRef.current || isRequestCancelledError(err)) {
        return;
      }
      const errMsg: AdvisorMessage = {
        id: `msg-e-${Date.now()}`,
        role: 'assistant',
        content:
          err instanceof Error
            ? err.message
            : t('common.appFeedback.advisorFallbackError'),
        timestamp: new Date().toISOString(),
        error: true,
      };
      updateActiveRuntimeState(targetPlanId, (prev) => ({
        ...prev,
        advisorMessages: [...prev.advisorMessages, errMsg],
      }));
    } finally {
      if (seq === advisorSeqRef.current) {
        advisorAbortRef.current = null;
        advisorInFlightRef.current = false;
        setAdvisorLoading(false);
      }
    }
  };

  const handleAskAdvisorPreset = (presetQuestion?: string) => {
    setActiveSection('advisor');
    if (presetQuestion) {
      void sendAdvisorQuestion(presetQuestion);
    }
  };

  const handleClearAdvisorChat = () => {
    cancelAdvisorRequest();
    if (!activePlan) return;
    updateActiveRuntimeState(activePlan.id, (prev) => ({
      ...prev,
      advisorMessages: [],
    }));
  };

  // Reports & Exports
  const handleGenerateReport = (recommendations: string[]) => {
    if (!activePlan || !simulatedFinancials) return;
    const localizedMode = translateScenarioMode(scenarioMode, t);
    const report: SavedReport = {
      id: `rep-${Date.now()}`,
      planId: activePlan.id,
      planName: activePlan.name,
      scenarioMode,
      provenanceOrigin: simulatedFinancials.completeness.dataOrigin,
      incompleteMetrics: !simulatedFinancials.completeness.canComputeFullProfitability,
      createdAt: new Date().toISOString(),
      executiveSummary: simulatedFinancials.completeness.canComputeFullProfitability
        ? t('common.appFeedback.generatedReportSummary', {
            name: activePlan.name,
            mode: localizedMode,
            revenue: formatEGP(simulatedFinancials.monthlyRevenue),
            profit: formatEGP(simulatedFinancials.netProfit, true),
            margin: formatPercent(simulatedFinancials.profitMarginPct),
            risk: simulatedFinancials.overallRiskScore,
          })
        : t('common.provenance.incompleteTitle'),
      recommendations,
      netProfit: simulatedFinancials.netProfit,
      revenue: simulatedFinancials.monthlyRevenue,
      breakEvenUnits: simulatedFinancials.breakEvenUnits,
      riskScore: simulatedFinancials.overallRiskScore,
    };
    updateActiveSlice((slice) => ({
      ...slice,
      reports: [report, ...slice.reports],
    }));
    logActivity(
      'report',
      t('common.appFeedback.reportGeneratedActivityTitle'),
      t('common.appFeedback.reportGeneratedActivityDetail', {
        name: activePlan.name,
        mode: localizedMode,
      }),
      activePlan.id
    );
    pushToast(
      'success',
      t('common.appFeedback.reportGeneratedTitle'),
      t('common.appFeedback.reportGeneratedDetail')
    );
  };

  const handleExportActivePDF = (recommendations?: string[]) => {
    if (!activePlan || !baselineFinancials || !simVariables || !simulatedFinancials) return;
    void exportFinancialSummaryPDF({
      plan: activePlan,
      baselineFinancials,
      simulatedVariables: simVariables,
      simulatedFinancials,
      scenarioMode,
      riskItems,
      recommendations,
    })
      .then(() => {
        pushToast(
          'success',
          t('common.appFeedback.pdfExportStarted'),
          t('common.appFeedback.pdfExportDetail', { name: activePlan.name })
        );
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error
            ? error.message
            : t('common.appFeedback.pdfExportFailedFallback');
        pushToast('warning', t('common.appFeedback.pdfExportFailed'), message);
      });
  };

  const handleExportActiveCSV = (recommendations?: string[]) => {
    if (!activePlan || !baselineFinancials || !simVariables || !simulatedFinancials) return;
    exportFinancialSummaryCSV({
      plan: activePlan,
      baselineFinancials,
      simulatedVariables: simVariables,
      simulatedFinancials,
      scenarioMode,
      riskItems,
      recommendations,
    });
    pushToast(
      'success',
      t('common.appFeedback.csvExportStarted'),
      t('common.appFeedback.csvExportDetail', { name: activePlan.name })
    );
  };

  const handleConfirmActivePlanProvenance = (
    targetClassification: 'actual' | 'confirmed_assumption'
  ) => {
    if (!activePlan) return;
    const now = new Date().toISOString();
    const updatedProv = confirmFieldsInProvenance(
      activePlan.dataProvenance,
      ALL_TRACKED_FIELD_KEYS,
      targetClassification,
      now
    );
    updateActivePlan((prev) => ({
      ...prev,
      updatedAt: now,
      dataProvenance: updatedProv,
      savedScenarios: prev.savedScenarios.map((s) => ({
        ...s,
        financials: calculateFinancials(
          prev.availableCapital,
          prev.capitalAllocation,
          s.variables,
          updatedProv,
          { updatedAt: now, isHypotheticalDemo: prev.isHypotheticalDemo }
        ),
      })),
    }));
    logActivity(
      'plan',
      targetClassification === 'actual'
        ? t('common.provenance.verifyAllActual')
        : t('common.provenance.confirmAllAssumptions'),
      activePlan.name,
      activePlan.id
    );
    pushToast(
      'success',
      targetClassification === 'actual'
        ? t('common.provenance.verifyAllActual')
        : t('common.provenance.confirmAllAssumptions'),
      activePlan.name
    );
  };

  const handleExportPlanPDF = (targetPlan: BusinessPlan) => {
    const isCurrent = targetPlan.id === activePlan?.id;
    const baseFin = calculateFinancials(
      targetPlan.availableCapital,
      targetPlan.capitalAllocation,
      targetPlan.baselineVariables,
      targetPlan.dataProvenance,
      { updatedAt: targetPlan.updatedAt, isHypotheticalDemo: targetPlan.isHypotheticalDemo }
    );
    void exportFinancialSummaryPDF({
      plan: targetPlan,
      baselineFinancials: baseFin,
      simulatedVariables:
        isCurrent && simVariables ? simVariables : targetPlan.baselineVariables,
      simulatedFinancials:
        isCurrent && simulatedFinancials ? simulatedFinancials : baseFin,
      scenarioMode: isCurrent ? scenarioMode : 'baseline',
    })
      .then(() => {
        pushToast(
          'success',
          t('common.appFeedback.pdfExportStarted'),
          t('common.appFeedback.pdfExportPlanDetail', { name: targetPlan.name })
        );
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error
            ? error.message
            : t('common.appFeedback.pdfExportFailedFallback');
        pushToast('warning', t('common.appFeedback.pdfExportFailed'), message);
      });
  };

  const handleExportPlanCSV = (targetPlan: BusinessPlan) => {
    const isCurrent = targetPlan.id === activePlan?.id;
    const baseFin = calculateFinancials(
      targetPlan.availableCapital,
      targetPlan.capitalAllocation,
      targetPlan.baselineVariables,
      targetPlan.dataProvenance,
      { updatedAt: targetPlan.updatedAt, isHypotheticalDemo: targetPlan.isHypotheticalDemo }
    );
    exportFinancialSummaryCSV({
      plan: targetPlan,
      baselineFinancials: baseFin,
      simulatedVariables:
        isCurrent && simVariables ? simVariables : targetPlan.baselineVariables,
      simulatedFinancials:
        isCurrent && simulatedFinancials ? simulatedFinancials : baseFin,
      scenarioMode: isCurrent ? scenarioMode : 'baseline',
    });
    pushToast(
      'success',
      t('common.appFeedback.csvExportStarted'),
      t('common.appFeedback.csvExportPlanDetail', { name: targetPlan.name })
    );
  };

  // Multi-Business Portfolio Actions
  const handleEditPlan = (plan: BusinessPlan) => {
    setBuilderDraft(plan);
    setActiveSection('builder');
  };

  const handleDuplicatePlan = (planId: string) => {
    const source = plans.find((p) => p.id === planId);
    if (!source) return;
    const copyName = t('common.appFeedback.planCopySuffix', { name: source.name });
    const { plan: copy, runtimeState } = cloneBusinessWithState(
      source,
      activeSlice.businessStates[planId],
      copyName
    );
    updateActiveSlice((slice) => ({
      ...slice,
      plans: [copy, ...slice.plans],
      activePlanId: copy.id,
      businessStates: {
        ...slice.businessStates,
        [copy.id]: runtimeState,
      },
    }));
    pushToast(
      'success',
      t('common.appFeedback.duplicatedPlanTitle'),
      t('common.appFeedback.duplicatedPlanDetail', { name: copy.name })
    );
  };

  const handleToggleArchivePlan = (planId: string) => {
    const target = plans.find((p) => p.id === planId);
    if (!target) return;
    const nextArchived = !target.archived;
    updateActiveSlice((slice) => {
      const nextPlans = slice.plans.map((p) =>
        p.id === planId ? { ...p, archived: nextArchived, updatedAt: new Date().toISOString() } : p
      );
      let nextActiveId = slice.activePlanId;
      if (nextArchived && slice.activePlanId === planId) {
        nextActiveId = nextPlans.find((p) => !p.archived)?.id ?? null;
      } else if (!nextArchived && !slice.activePlanId) {
        nextActiveId = planId;
      }
      return {
        ...slice,
        plans: nextPlans,
        activePlanId: nextActiveId,
      };
    });
    pushToast(
      'info',
      nextArchived
        ? t('common.appFeedback.archivedPlanTitle')
        : t('common.appFeedback.unarchivedPlanTitle'),
      target.name
    );
  };

  const handleDeletePlan = (planId: string) => {
    workspaceRepository.saveRecoverySnapshot(store);
    updateActiveSlice((slice) => {
      const nextPlans = slice.plans.filter((p) => p.id !== planId);
      const nextStates = { ...slice.businessStates };
      delete nextStates[planId];
      const nextActiveId =
        slice.activePlanId === planId
          ? nextPlans.find((p) => !p.archived)?.id ?? null
          : slice.activePlanId;
      return {
        ...slice,
        plans: nextPlans,
        activePlanId: nextActiveId,
        businessStates: nextStates,
        reports: slice.reports.filter((r) => r.planId !== planId),
      };
    });
    pushToast('info', t('common.appFeedback.deletedPlanTitle'));
  };

  // Backup, Import, Restore, Reset
  const handleExportWorkspaceBackup = async () => {
    const json = workspaceRepository.exportBackupJson(store);
    const blob = new Blob([json], { type: 'application/json' });
    await saveReportFile(blob, 'nister-workspace-backup.json');
  };

  const handleImportWorkspaceBackup = (rawJson: string) => {
    const imported = workspaceRepository.importBackupJson(rawJson, store);
    setStore(imported);
    setActiveSection('overview');
    pushToast('success', t('common.appFeedback.backupImportedTitle'));
  };

  const handleRestorePreviousBackup = () => {
    const recovered = workspaceRepository.loadRecoverySnapshot();
    if (!recovered) return;
    setStore(recovered);
    setActiveSection('overview');
    pushToast('success', t('common.appFeedback.backupRestoredTitle'));
  };

  const handleResetPersonalWorkspace = () => {
    cancelAdvisorRequest();
    workspaceRepository.saveRecoverySnapshot(store);
    setBuilderDraft(null);
    setUndoByPlanId({});
    setStore((prev) => ({
      ...prev,
      workspaceMode: 'personal',
      onboarding: createInitialOnboardingState(false, normalizeLanguage(i18n.language)),
      personal: createEmptyPersonalSlice(),
    }));
    setActiveSection('overview');
    pushToast('info', t('common.appFeedback.resetWorkspaceTitle'));
  };

  const openNewBusinessBuilder = () => {
    setBuilderDraft(null);
    setActiveSection('builder');
  };

  // First-time onboarding wall (Personal Workspace before setup completion)
  if (!isDemo && !store.onboarding.completed) {
    return (
      <MotionConfig reducedMotion="user">
        <OnboardingFlow
          state={store.onboarding}
          theme={theme}
          onToggleTheme={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
          onUpdateState={handleUpdateOnboardingState}
          onExploreDemo={handleEnterDemoWorkspace}
          onComplete={handleCompleteOnboarding}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
        />
      </MotionConfig>
    );
  }

  const activeNavPlanName = activePlan ? getLocalizedPlanMeta(activePlan, t).name : null;
  const founderProfile = getLocalizedFounderProfile(settings, t, {
    isDemoWorkspace: isDemo,
  });

  const renderNoBusinessFallback = () => (
    <WorkspaceEmptyState
      onCreateBusiness={openNewBusinessBuilder}
      onExploreDiscover={() => setActiveSection('discover')}
      onOpenBusinesses={() => setActiveSection('businesses')}
      onEnterDemo={!isDemo ? handleEnterDemoWorkspace : undefined}
      hasAnyBusinesses={plans.length > 0}
    />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[var(--color-text-primary)] flex overflow-x-clip">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          activePlanName={activeNavPlanName}
          isHypotheticalDemo={Boolean(activePlan?.isHypotheticalDemo)}
          workspaceMode={store.workspaceMode}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          settings={settings}
          notificationCount={activityLog.length}
          onOpenNotifications={() => setNotificationsOpen(true)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopBar
            activeSection={activeSection}
            activePlan={activePlan}
            plans={plans}
            settings={settings}
            workspaceMode={store.workspaceMode}
            theme={theme}
            onToggleTheme={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigate={setActiveSection}
            onCreateBusiness={openNewBusinessBuilder}
            onSelectPlan={(id) => {
              setActivePlanId(id);
              pushToast('info', t('common.appFeedback.switchedVentureTitle'));
            }}
            activityLog={activityLog}
            notificationsOpen={notificationsOpen}
            onToggleNotifications={setNotificationsOpen}
            onEnterDemoWorkspace={handleEnterDemoWorkspace}
            onExitDemoWorkspace={handleExitDemoWorkspace}
            onLaunchDemoWalkthrough={() => {
              handleEnterDemoWorkspace();
              setSimulatorTab('controls');
              setActiveSection('simulator');
            }}
          />

          <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-[calc(var(--bottom-nav-height)+var(--safe-bottom)+1.5rem)] lg:py-8 max-w-[1440px] w-full mx-auto">
            <motion.div
              key={`${store.workspaceMode}-${activePlan?.id ?? 'empty'}-${activeSection}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              <Suspense fallback={<ViewLoadingSkeleton />}>
                {activeSection === 'overview' &&
                  (activePlan && baselineFinancials && simulatedFinancials ? (
                    <DashboardView
                      plans={plans.filter((p) => !p.archived)}
                      activePlan={activePlan}
                      scenarioMode={scenarioMode}
                      baselineFinancials={baselineFinancials}
                      simulatedFinancials={simulatedFinancials}
                      riskItems={riskItems}
                      activityLog={activityLog}
                      onNavigate={setActiveSection}
                      onJumpToSimulatorTab={(tab) => {
                        setSimulatorTab(tab);
                        setActiveSection('simulator');
                      }}
                      onRunNovaStressDemo={handleApplyRawMaterialSpike20}
                      onEditBusiness={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'discover' && (
                  <DiscoverView
                    defaultCountry={founderProfile.defaultCountry}
                    defaultCity={founderProfile.defaultCity}
                    defaultCapital={settings.defaultStartingCapital}
                    onAddToProjects={handleAddOpportunityToProjects}
                    onBuildBusiness={handleBuildOpportunityInWizard}
                  />
                )}

                {activeSection === 'businesses' && (
                  <BusinessPlansView
                    plans={plans}
                    activePlanId={activePlan?.id ?? null}
                    scenarioMode={scenarioMode}
                    simulatedFinancials={simulatedFinancials}
                    isDemoWorkspace={isDemo}
                    onSelectPlan={(id) => {
                      setActivePlanId(id);
                      setActiveSection('overview');
                    }}
                    onOpenBuilder={openNewBusinessBuilder}
                    onEditPlan={handleEditPlan}
                    onDuplicatePlan={handleDuplicatePlan}
                    onToggleArchivePlan={handleToggleArchivePlan}
                    onDeletePlan={handleDeletePlan}
                    onEnterDemoWorkspace={handleEnterDemoWorkspace}
                    onOpenDiscover={() => setActiveSection('discover')}
                    onExportPlanPDF={handleExportPlanPDF}
                    onExportPlanCSV={handleExportPlanCSV}
                    onLaunchSimulatorForPlan={(id) => {
                      setActivePlanId(id);
                      setSimulatorTab('controls');
                      setActiveSection('simulator');
                    }}
                    onConfirmAllAssumptions={() =>
                      handleConfirmActivePlanProvenance('confirmed_assumption')
                    }
                    onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                  />
                )}

                {activeSection === 'builder' && (
                  <BusinessBuilderView
                    key={builderDraft?.id ?? 'new-builder'}
                    initialDraft={builderDraft}
                    defaultLocation={
                      founderProfile.defaultLocation !== t('common.workspace.locationUnset')
                        ? founderProfile.defaultLocation
                        : ''
                    }
                    defaultTaxRatePct={settings.defaultTaxRatePct}
                    onSaveDraft={handleSaveBuilderDraft}
                    onGenerateAndLaunch={handleGenerateFromBuilder}
                  />
                )}

                {activeSection === 'financials' &&
                  (activePlan && simVariables && simulatedFinancials ? (
                    <FinancialIntelligenceView
                      plan={activePlan}
                      variables={simVariables}
                      financials={simulatedFinancials}
                      defaultPeriod={settings.defaultProjectionPeriod}
                      onExportPDF={() => handleExportActivePDF()}
                      onExportCSV={() => handleExportActiveCSV()}
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'simulator' &&
                  (activePlan && simVariables && simulatedFinancials && baselineFinancials ? (
                    <SimulatorView
                      plan={activePlan}
                      variables={simVariables}
                      scenarioMode={scenarioMode}
                      simulatedFinancials={simulatedFinancials}
                      baselineFinancials={baselineFinancials}
                      activeTab={simulatorTab}
                      onChangeTab={setSimulatorTab}
                      canUndo={currentUndoStack.length > 0}
                      onUndo={handleUndoSim}
                      onRunSimulation={handleRunSimulation}
                      onChangeVariable={handleChangeSimVariable}
                      onApplyPreset={handleApplyPreset}
                      onApplyRawMaterialSpike20={handleApplyRawMaterialSpike20}
                      onApplyDemandDrop15={handleApplyDemandDrop15}
                      onResetBaseline={handleResetBaseline}
                      onSaveScenario={handleSaveScenario}
                      onDuplicateActiveScenario={handleDuplicateActiveScenario}
                      onLoadScenario={handleLoadScenario}
                      onDeleteScenario={handleDeleteScenario}
                      onAskAdvisor={handleAskAdvisorPreset}
                      onExportPDF={() => handleExportActivePDF()}
                      onExportCSV={() => handleExportActiveCSV()}
                      monteCarloConfig={monteCarloConfig}
                      onUpdateMonteCarloConfig={handleUpdateMonteCarloConfig}
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'market' &&
                  (activePlan && simVariables && simulatedFinancials && baselineFinancials ? (
                    <MarketSimulatorView
                      plan={activePlan}
                      market={marketConditions}
                      scenarioMode={scenarioMode}
                      activeVariables={simVariables}
                      activeFinancials={simulatedFinancials}
                      baselineFinancials={baselineFinancials}
                      onUpdateMarket={handleUpdateMarketConditions}
                      onApplyToDigitalTwin={handleApplyMarketToTwin}
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'risk' &&
                  (activePlan && simulatedFinancials ? (
                    <RiskAnalysisView
                      plan={activePlan}
                      financials={simulatedFinancials}
                      riskItems={riskItems}
                      hasManualOverrides={hasRiskOverrides}
                      onOverrideRiskScore={handleOverrideRiskScore}
                      onResetRiskOverrides={handleResetRiskOverrides}
                      onAskAdvisorAboutRisks={() =>
                        handleAskAdvisorPreset(
                          t('common.appFeedback.riskAdvisorPrompt', {
                            name: activePlan.name,
                            score: simulatedFinancials.overallRiskScore,
                          })
                        )
                      }
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'advisor' &&
                  (activePlan && simVariables && simulatedFinancials && baselineFinancials ? (
                    <AdvisorView
                      plan={activePlan}
                      variables={simVariables}
                      scenarioMode={scenarioMode}
                      simulatedFinancials={simulatedFinancials}
                      baselineFinancials={baselineFinancials}
                      messages={advisorMessages}
                      onSendMessage={sendAdvisorQuestion}
                      onClearChat={handleClearAdvisorChat}
                      onCancelRequest={cancelAdvisorRequest}
                      isLoading={advisorLoading}
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'reports' &&
                  (activePlan && simVariables && baselineFinancials && simulatedFinancials ? (
                    <ReportsInsightsView
                      plan={activePlan}
                      variables={simVariables}
                      scenarioMode={scenarioMode}
                      baselineFinancials={baselineFinancials}
                      simulatedFinancials={simulatedFinancials}
                      riskItems={riskItems}
                      savedReports={activePlanReports}
                      onGenerateReport={handleGenerateReport}
                      onExportPDF={handleExportActivePDF}
                      onExportCSV={handleExportActiveCSV}
                      onOpenBuilder={() => handleEditPlan(activePlan)}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'growth' &&
                  (activePlan && simulatedFinancials ? (
                    <GrowthHubView
                      plan={activePlan}
                      financials={simulatedFinancials}
                      onNavigate={setActiveSection}
                      onConfirmAllAssumptions={() =>
                        handleConfirmActivePlanProvenance('confirmed_assumption')
                      }
                      onVerifyAllActual={() => handleConfirmActivePlanProvenance('actual')}
                    />
                  ) : (
                    renderNoBusinessFallback()
                  ))}

                {activeSection === 'settings' && (
                  <SettingsView
                    settings={settings}
                    plans={plans}
                    personalPlans={store.personal.plans}
                    workspaceMode={store.workspaceMode}
                    theme={theme}
                    hasRecoveryBackup={workspaceRepository.hasRecoverySnapshot()}
                    onSetTheme={setTheme}
                    onUpdateSettings={setSettings}
                    onExportBackup={handleExportWorkspaceBackup}
                    onImportBackup={handleImportWorkspaceBackup}
                    onRestoreBackup={handleRestorePreviousBackup}
                    onClearDemoData={handleClearDemoData}
                    onResetWorkspace={handleResetPersonalWorkspace}
                    onEnterDemoWorkspace={handleEnterDemoWorkspace}
                    onExitDemoWorkspace={handleExitDemoWorkspace}
                    onRerunOnboarding={() => {
                      setStore((prev) => ({
                        ...prev,
                        workspaceMode: 'personal',
                        onboarding: {
                          ...prev.onboarding,
                          completed: false,
                          currentStep: 2,
                        },
                      }));
                    }}
                  />
                )}
              </Suspense>
            </motion.div>
          </main>
        </div>

        <MobileBottomNav
          activeSection={activeSection}
          onSelect={setActiveSection}
          onOpenMore={() => setMobileMenuOpen(true)}
        />

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
        />
      </div>
    </MotionConfig>
  );
}
