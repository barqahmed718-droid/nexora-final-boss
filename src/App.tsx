import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import type {
  ActivityLogItem,
  AdvisorMessage,
  BusinessPlan,
  FounderSettings,
  MarketConditions,
  MonteCarloConfig,
  NavSection,
  OperatingVariables,
  OpportunitySuggestion,
  RiskItem,
  SavedReport,
  SavedScenario,
  ScenarioMode,
} from './types/nexora';
import {
  applyScenarioPreset,
  calculateFinancials,
  deriveDynamicRiskMatrix,
  formatEGP,
  formatPercent,
} from './engine/financialEngine';
import {
  exportFinancialSummaryCSV,
  exportFinancialSummaryPDF,
} from './utils/exportSummary';
import {
  createDemoCoffeeShopPlan,
  DEFAULT_MARKET_CONDITIONS,
  DEFAULT_MONTE_CARLO_CONFIG,
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITY_LOG,
} from './data/demoData';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ToastContainer, type ToastMessage } from './components/common/UiPrimitives';
import { DashboardView } from './components/views/DashboardView';
import { DiscoverView } from './components/views/DiscoverView';
import { BusinessPlansView } from './components/views/BusinessPlansView';
import { BusinessBuilderView } from './components/views/BusinessBuilderView';
import { FinancialIntelligenceView } from './components/views/FinancialIntelligenceView';
import { SimulatorView, type SimulatorTab } from './components/views/SimulatorView';
import { MarketSimulatorView } from './components/views/MarketSimulatorView';
import { RiskAnalysisView } from './components/views/RiskAnalysisView';
import { AdvisorView } from './components/views/AdvisorView';
import { ReportsInsightsView } from './components/views/ReportsInsightsView';
import { GrowthHubView } from './components/views/GrowthHubView';
import { SettingsView } from './components/views/SettingsView';
import { setAndroidBackHandler } from './lib/native';
import { postAdvisor } from './lib/aiApi';

const STORAGE_KEYS = {
  plans: 'nexora_v2_plans',
  activePlanId: 'nexora_v2_active_id',
  settings: 'nexora_v2_settings',
  theme: 'nexora_v2_theme',
  reports: 'nexora_v2_reports',
  activity: 'nexora_v2_activity',
};

function isValidV2Plan(candidate: unknown): candidate is BusinessPlan {
  if (!candidate || typeof candidate !== 'object') return false;
  const p = candidate as BusinessPlan;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    p.operationsMeta != null &&
    p.baselineVariables != null &&
    typeof p.baselineVariables.laborExpenses === 'number'
  );
}

function loadInitialPlans(): BusinessPlan[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.plans);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidV2Plan);
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // fallback to Nova Coffee Lab demo
  }
  return [createDemoCoffeeShopPlan()];
}

function loadInitialSettings(): FounderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // fallback
  }
  return DEFAULT_SETTINGS;
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // fallback
  }
  return 'dark';
}

function loadInitialReports(): SavedReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.reports);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

function loadInitialActivity(): ActivityLogItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.activity);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }
  return INITIAL_ACTIVITY_LOG;
}

function opportunityToDraft(
  opp: OpportunitySuggestion,
  capitalEGP: number,
  settings: FounderSettings
): Partial<BusinessPlan> {
  const vars: OperatingVariables = {
    sellingPrice: opp.revenueAssumptions.sellingPrice,
    discountPct: 0,
    avgTransactionValue: Math.round(opp.revenueAssumptions.sellingPrice * 1.15),
    expectedCustomers: Math.round(opp.revenueAssumptions.monthlySalesVolume * 0.65),
    monthlySalesVolume: opp.revenueAssumptions.monthlySalesVolume,
    customerRetentionPct: 60,
    demandGrowthRatePct: 2.5,
    unitRawMaterialCost: opp.revenueAssumptions.unitRawMaterialCost,
    supplierPriceChangePct: 0,
    laborExpenses: opp.revenueAssumptions.laborExpenses,
    rentExpenses: opp.revenueAssumptions.rentExpenses,
    utilitiesExpenses: opp.revenueAssumptions.utilitiesExpenses,
    transportationExpenses: opp.revenueAssumptions.transportationExpenses,
    monthlyMarketingBudget: opp.revenueAssumptions.monthlyMarketingBudget,
    taxRatePct: settings.defaultTaxRatePct,
    productionCapacity: Math.max(
      opp.revenueAssumptions.monthlySalesVolume,
      opp.revenueAssumptions.productionCapacity
    ),
    operationalEfficiencyPct: 92,
    employeeCount: opp.revenueAssumptions.laborExpenses > 8000 ? 3 : 2,
    productionWastePct: 3,
    inventoryBufferDays: 14,
    adConversionRatePct: 3,
    customerAcquisitionCost: 45,
    digitalChannelSharePct: opp.businessType === 'Online' ? 95 : 55,
  };

  return {
    name: opp.title,
    industry: opp.sector,
    sector: opp.sector,
    businessType: opp.businessType,
    location: `${settings.defaultCity}, ${settings.defaultCountry}`,
    conceptSummary: opp.concept,
    unitLabel: opp.unitLabel || 'unit',
    availableCapital: capitalEGP,
    operationsMeta: {
      targetCustomer: `Local ${opp.businessType.toLowerCase()} customers in ${settings.defaultCity}`,
      productsOrServices: opp.title,
      supplierInfo: opp.requiredResources.join(', '),
      operatingSchedule: 'Daily operating schedule',
      distributionModel: `${opp.businessType} model`,
      revenueStreams: opp.revenueAssumptions.rationale,
    },
    capitalAllocation: opp.costCategories,
    baselineVariables: vars,
  };
}

export default function App() {
  const [plans, setPlans] = useState<BusinessPlan[]>(loadInitialPlans);
  const [activePlanId, setActivePlanId] = useState<string>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.activePlanId);
      if (savedId) return savedId;
    } catch {
      // fallback
    }
    return plans[0]?.id || 'demo-nova-coffee-lab';
  });
  const [settings, setSettings] = useState<FounderSettings>(loadInitialSettings);
  const [theme, setTheme] = useState<'dark' | 'light'>(loadInitialTheme);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Android hardware back: close the drawer, then go back to the overview,
  // and only then let the system leave the app.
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
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? plans[0],
    [plans, activePlanId]
  );

  // Simulator state & undo stack
  const [simVariables, setSimVariables] = useState<OperatingVariables>(
    () => ({ ...activePlan.baselineVariables })
  );
  const [undoStack, setUndoStack] = useState<OperatingVariables[]>([]);
  const [scenarioMode, setScenarioMode] = useState<ScenarioMode>('baseline');
  const [simulatorTab, setSimulatorTab] = useState<SimulatorTab>('controls');
  const [monteCarloConfig, setMonteCarloConfig] = useState<MonteCarloConfig>(
    DEFAULT_MONTE_CARLO_CONFIG
  );

  // Market conditions & Risk overrides
  const [marketConditions, setMarketConditions] = useState<MarketConditions>(
    DEFAULT_MARKET_CONDITIONS
  );
  const [riskOverrides, setRiskOverrides] = useState<
    Record<string, { likelihood: number; impact: number }>
  >({});

  // Business Builder draft state
  const [builderDraft, setBuilderDraft] = useState<Partial<BusinessPlan> | null>(null);

  // AI Advisor, Activity Log, Saved Reports, Toasts
  const [advisorMessages, setAdvisorMessages] = useState<AdvisorMessage[]>([]);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>(loadInitialActivity);
  const [savedReports, setSavedReports] = useState<SavedReport[]>(loadInitialReports);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const logActivity = useCallback(
    (type: ActivityLogItem['type'], title: string, detail: string) => {
      const entry: ActivityLogItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type,
        title,
        detail,
        timestamp: new Date().toISOString(),
      };
      setActivityLog((prev) => [entry, ...prev].slice(0, 25));
    },
    []
  );

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Reset simulation & chat when switching active plan
  useEffect(() => {
    setSimVariables({ ...activePlan.baselineVariables });
    setUndoStack([]);
    setScenarioMode('baseline');
    setRiskOverrides({});
    setAdvisorMessages([]);
  }, [activePlan.id]);

  // Persist workspace data
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(plans));
      localStorage.setItem(STORAGE_KEYS.activePlanId, activePlan.id);
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(savedReports));
      localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(activityLog));
    } catch {
      // ignore storage quota errors
    }
  }, [plans, activePlan.id, settings, savedReports, activityLog]);

  const baselineFinancials = useMemo(
    () =>
      calculateFinancials(
        activePlan.availableCapital,
        activePlan.capitalAllocation,
        activePlan.baselineVariables
      ),
    [activePlan]
  );

  const simulatedFinancials = useMemo(
    () =>
      calculateFinancials(
        activePlan.availableCapital,
        activePlan.capitalAllocation,
        simVariables
      ),
    [activePlan.availableCapital, activePlan.capitalAllocation, simVariables]
  );

  const riskItems: RiskItem[] = useMemo(() => {
    const baseRisks = deriveDynamicRiskMatrix(
      activePlan,
      simVariables,
      simulatedFinancials
    );
    return baseRisks.map((item) => {
      const ov = riskOverrides[item.id];
      if (!ov) return item;
      return {
        ...item,
        likelihood: ov.likelihood,
        impact: ov.impact,
        score: ov.likelihood * ov.impact,
      };
    });
  }, [activePlan, simVariables, simulatedFinancials, riskOverrides]);

  const updateActivePlan = (updater: (prev: BusinessPlan) => BusinessPlan) => {
    setPlans((prevPlans) =>
      prevPlans.map((p) => {
        if (p.id !== activePlan.id) return p;
        const updated = updater(p);
        if (scenarioMode === 'baseline') {
          setSimVariables({ ...updated.baselineVariables });
        }
        return updated;
      })
    );
  };

  // Discover -> Add to Projects or Build in Wizard
  const handleAddOpportunityToProjects = (
    opp: OpportunitySuggestion,
    capitalEGP: number
  ) => {
    const draft = opportunityToDraft(opp, capitalEGP, settings);
    const vars = draft.baselineVariables!;
    const alloc = draft.capitalAllocation!;
    const newId = `plan-${Date.now()}`;
    const newPlan: BusinessPlan = {
      id: newId,
      name: draft.name!,
      industry: draft.industry!,
      sector: draft.sector!,
      businessType: draft.businessType!,
      location: draft.location!,
      conceptSummary: draft.conceptSummary!,
      unitLabel: draft.unitLabel!,
      availableCapital: capitalEGP,
      isHypotheticalDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      operationsMeta: draft.operationsMeta!,
      capitalAllocation: alloc,
      baselineVariables: vars,
      savedScenarios: [
        {
          id: `scen-base-${Date.now()}`,
          name: `BASELINE — ${draft.name}`,
          mode: 'baseline',
          createdAt: new Date().toISOString(),
          notes: 'Generated from Opportunity Discovery assumptions.',
          variables: vars,
          financials: calculateFinancials(capitalEGP, alloc, vars),
        },
      ],
    };
    setPlans((prev) => [newPlan, ...prev]);
    setActivePlanId(newId);
    setActiveSection('businesses');
    logActivity('discovery', `Added ${newPlan.name}`, `Capital: ${formatEGP(capitalEGP)}`);
    pushToast('success', 'Added to My Businesses', `${newPlan.name} is now your active model.`);
  };

  const handleBuildOpportunityInWizard = (
    opp: OpportunitySuggestion,
    capitalEGP: number
  ) => {
    setBuilderDraft(opportunityToDraft(opp, capitalEGP, settings));
    setActiveSection('builder');
    pushToast('info', 'Loaded Into Business Builder', `Customize ${opp.title} step-by-step.`);
  };

  // Business Builder handlers
  const handleSaveBuilderDraft = (plan: BusinessPlan) => {
    setPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      return exists ? prev.map((p) => (p.id === plan.id ? plan : p)) : [plan, ...prev];
    });
    setActivePlanId(plan.id);
    logActivity('plan', `Saved Draft: ${plan.name}`, `${plan.industry} · ${plan.location}`);
    pushToast('success', 'Business Draft Saved', `${plan.name} added to My Businesses.`);
  };

  const handleGenerateFromBuilder = (plan: BusinessPlan, launchSimulator: boolean) => {
    setPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      return exists ? prev.map((p) => (p.id === plan.id ? plan : p)) : [plan, ...prev];
    });
    setActivePlanId(plan.id);
    setSimVariables({ ...plan.baselineVariables });
    setScenarioMode('baseline');
    setBuilderDraft(null);
    setActiveSection(launchSimulator ? 'simulator' : 'overview');
    logActivity('plan', `Generated Model: ${plan.name}`, `Capital: ${formatEGP(plan.availableCapital)}`);
    pushToast(
      'success',
      'Business Model Generated',
      launchSimulator ? 'Digital Twin ready for simulation.' : 'Executive overview updated.'
    );
  };

  // Digital Twin Simulator handlers
  const pushUndoState = (snapshot: OperatingVariables) => {
    setUndoStack((prev) => [...prev.slice(-14), snapshot]);
  };

  const handleChangeSimVariable = (key: keyof OperatingVariables, value: number) => {
    pushUndoState(simVariables);
    setScenarioMode('custom');
    setSimVariables((prev) => ({
      ...prev,
      [key]: key === 'productionCapacity' || key === 'employeeCount'
        ? Math.max(1, value)
        : Math.max(0, value),
    }));
  };

  const handleUndoSim = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setSimVariables(last);
      return prev.slice(0, -1);
    });
    pushToast('info', 'Reverted Last Parameter Change');
  };

  const handleRunSimulation = () => {
    logActivity(
      'simulation',
      `Ran ${scenarioMode.toUpperCase()} Simulation`,
      `${activePlan.name}: Net Profit ${formatEGP(simulatedFinancials.netProfit, true)} (${formatPercent(
        simulatedFinancials.profitMarginPct
      )})`
    );
    pushToast(
      'success',
      'Simulation Recalculated',
      `Net Profit: ${formatEGP(simulatedFinancials.netProfit, true)} · Break-Even: ${
        simulatedFinancials.breakEvenUnits ?? 'Unviable'
      } ${activePlan.unitLabel}s/mo`
    );
  };

  const handleApplyPreset = (mode: Exclude<ScenarioMode, 'custom'>) => {
    pushUndoState(simVariables);
    const nextVars = applyScenarioPreset(activePlan.baselineVariables, mode, settings);
    const nextFin = calculateFinancials(
      activePlan.availableCapital,
      activePlan.capitalAllocation,
      nextVars
    );
    setScenarioMode(mode);
    setSimVariables(nextVars);
    logActivity(
      'simulation',
      `Switched to ${mode.toUpperCase()} Scenario`,
      `Net Profit: ${formatEGP(nextFin.netProfit, true)}`
    );
  };

  const handleApplyRawMaterialSpike20 = () => {
    pushUndoState(simVariables);
    const spikedCost =
      Math.round(activePlan.baselineVariables.unitRawMaterialCost * 1.2 * 100) / 100;
    const nextVars = {
      ...activePlan.baselineVariables,
      unitRawMaterialCost: spikedCost,
    };
    setScenarioMode('custom');
    setSimVariables(nextVars);
    setSimulatorTab('controls');
    setActiveSection('simulator');
    logActivity(
      'simulation',
      'Applied +20% Raw Material Cost Stress',
      `Unit raw cost raised to ${spikedCost.toFixed(2)} EGP`
    );
    pushToast('warning', '+20% Raw Material Stress Applied', 'Review margin & break-even impact.');
  };

  const handleApplyDemandDrop15 = () => {
    pushUndoState(simVariables);
    const droppedVol = Math.max(10, Math.round(activePlan.baselineVariables.monthlySalesVolume * 0.85));
    setScenarioMode('custom');
    setSimVariables((prev) => ({
      ...prev,
      monthlySalesVolume: droppedVol,
    }));
    logActivity('simulation', 'Applied -15% Demand Drop', `Volume reduced to ${droppedVol} ${activePlan.unitLabel}s`);
    pushToast('warning', '-15% Monthly Demand Applied', `Volume set to ${droppedVol} ${activePlan.unitLabel}s/mo.`);
  };

  const handleResetBaseline = () => {
    pushUndoState(simVariables);
    setScenarioMode('baseline');
    setSimVariables({ ...activePlan.baselineVariables });
    pushToast('info', 'Reset to Baseline Plan');
  };

  const handleSaveScenario = (name: string, notes: string) => {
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
    logActivity('simulation', `Saved Scenario: ${name}`, `Net Profit: ${formatEGP(simulatedFinancials.netProfit, true)}`);
    pushToast('success', 'Scenario Saved', `${name} added to Scenario Laboratory.`);
  };

  const handleDuplicateActiveScenario = () => {
    const label = `${scenarioMode.toUpperCase()} Copy (${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })})`;
    handleSaveScenario(label, 'Duplicated snapshot from active Digital Twin state.');
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    pushUndoState(simVariables);
    setSimVariables({ ...scenario.variables });
    setScenarioMode(scenario.mode);
    setSimulatorTab('controls');
    setActiveSection('simulator');
    pushToast('info', `Loaded ${scenario.name}`);
  };

  const handleDeleteScenario = (scenarioId: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      savedScenarios: prev.savedScenarios.filter((s) => s.id !== scenarioId),
    }));
    pushToast('info', 'Scenario Removed');
  };

  // Market Simulator -> Push to Digital Twin
  const handleApplyMarketToTwin = (shockedVars: OperatingVariables) => {
    pushUndoState(simVariables);
    setSimVariables(shockedVars);
    setScenarioMode('custom');
    setSimulatorTab('controls');
    setActiveSection('simulator');
    logActivity('simulation', 'Pushed Market Shock to Digital Twin', `${marketConditions.seasonality} · ${marketConditions.economicPressure} pressure`);
    pushToast('success', 'Market Conditions Applied to Digital Twin');
  };

  // Risk Overrides
  const handleOverrideRiskScore = (riskId: string, likelihood: number, impact: number) => {
    setRiskOverrides((prev) => ({ ...prev, [riskId]: { likelihood, impact } }));
    logActivity('risk', 'Adjusted Risk Matrix Weighting', `Updated likelihood/impact score (${likelihood}×${impact})`);
  };

  // AI Advisor
  const sendAdvisorQuestion = async (question: string) => {
    const userMsg: AdvisorMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    setAdvisorMessages((prev) => [...prev, userMsg]);
    setAdvisorLoading(true);

    try {
      const data = await postAdvisor({
        question,
        history: advisorMessages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        activePlan,
        activeVariables: simVariables,
        calculatedFinancials: simulatedFinancials,
        baselineFinancials,
        scenarioLabel: scenarioMode,
        riskItems,
      });
      const assistantMsg: AdvisorMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      setAdvisorMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const errMsg: AdvisorMessage = {
        id: `msg-e-${Date.now()}`,
        role: 'assistant',
        content:
          err instanceof Error ? err.message : 'Unable to reach AI Advisor right now.',
        timestamp: new Date().toISOString(),
        error: true,
      };
      setAdvisorMessages((prev) => [...prev, errMsg]);
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleAskAdvisorPreset = (presetQuestion?: string) => {
    setActiveSection('advisor');
    if (presetQuestion) {
      void sendAdvisorQuestion(presetQuestion);
    }
  };

  // Reports & Exports
  const handleGenerateReport = (recommendations: string[]) => {
    const report: SavedReport = {
      id: `rep-${Date.now()}`,
      planId: activePlan.id,
      planName: activePlan.name,
      scenarioMode,
      createdAt: new Date().toISOString(),
      executiveSummary: `${activePlan.name} (${scenarioMode.toUpperCase()}) projects ${formatEGP(
        simulatedFinancials.monthlyRevenue
      )} revenue and ${formatEGP(simulatedFinancials.netProfit, true)} net profit (${formatPercent(
        simulatedFinancials.profitMarginPct
      )} margin), with risk score ${simulatedFinancials.overallRiskScore}/100.`,
      recommendations,
      netProfit: simulatedFinancials.netProfit,
      revenue: simulatedFinancials.monthlyRevenue,
      breakEvenUnits: simulatedFinancials.breakEvenUnits,
      riskScore: simulatedFinancials.overallRiskScore,
    };
    setSavedReports((prev) => [report, ...prev]);
    logActivity('report', `Generated Executive Report`, `${activePlan.name} (${scenarioMode.toUpperCase()})`);
    pushToast('success', 'Executive Report Generated', 'Saved to Reports & Insights archive.');
  };

  const handleExportActivePDF = (recommendations?: string[]) => {
    exportFinancialSummaryPDF({
      plan: activePlan,
      baselineFinancials,
      simulatedVariables: simVariables,
      simulatedFinancials,
      scenarioMode,
      riskItems,
      recommendations,
    });
    pushToast('success', 'PDF Export Started', `${activePlan.name} executive report downloaded.`);
  };

  const handleExportActiveCSV = (recommendations?: string[]) => {
    exportFinancialSummaryCSV({
      plan: activePlan,
      baselineFinancials,
      simulatedVariables: simVariables,
      simulatedFinancials,
      scenarioMode,
      riskItems,
      recommendations,
    });
    pushToast('success', 'CSV Export Started', `${activePlan.name} financial dataset downloaded.`);
  };

  const handleExportPlanPDF = (targetPlan: BusinessPlan) => {
    const isCurrent = targetPlan.id === activePlan.id;
    const baseFin = calculateFinancials(
      targetPlan.availableCapital,
      targetPlan.capitalAllocation,
      targetPlan.baselineVariables
    );
    exportFinancialSummaryPDF({
      plan: targetPlan,
      baselineFinancials: baseFin,
      simulatedVariables: isCurrent ? simVariables : targetPlan.baselineVariables,
      simulatedFinancials: isCurrent ? simulatedFinancials : baseFin,
      scenarioMode: isCurrent ? scenarioMode : 'baseline',
    });
    pushToast('success', 'PDF Export Started', `${targetPlan.name} exported.`);
  };

  const handleExportPlanCSV = (targetPlan: BusinessPlan) => {
    const isCurrent = targetPlan.id === activePlan.id;
    const baseFin = calculateFinancials(
      targetPlan.availableCapital,
      targetPlan.capitalAllocation,
      targetPlan.baselineVariables
    );
    exportFinancialSummaryCSV({
      plan: targetPlan,
      baselineFinancials: baseFin,
      simulatedVariables: isCurrent ? simVariables : targetPlan.baselineVariables,
      simulatedFinancials: isCurrent ? simulatedFinancials : baseFin,
      scenarioMode: isCurrent ? scenarioMode : 'baseline',
    });
    pushToast('success', 'CSV Export Started', `${targetPlan.name} exported.`);
  };

  // Business Management actions
  const handleDuplicatePlan = (planId: string) => {
    const source = plans.find((p) => p.id === planId);
    if (!source) return;
    const copyId = `plan-${Date.now()}`;
    const copy: BusinessPlan = {
      ...source,
      id: copyId,
      name: `${source.name} (Copy)`,
      isHypotheticalDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setPlans((prev) => [copy, ...prev]);
    setActivePlanId(copyId);
    pushToast('success', 'Business Model Duplicated', `${copy.name} is now active.`);
  };

  const handleDeletePlan = (planId: string) => {
    if (plans.length <= 1) return;
    const nextPlans = plans.filter((p) => p.id !== planId);
    setPlans(nextPlans);
    if (activePlanId === planId && nextPlans[0]) {
      setActivePlanId(nextPlans[0].id);
    }
    pushToast('info', 'Business Model Deleted');
  };

  const handleRestoreDemo = () => {
    const demo = createDemoCoffeeShopPlan();
    setPlans((prev) => [demo, ...prev.filter((p) => p.id !== demo.id)]);
    setActivePlanId(demo.id);
    setSimVariables({ ...demo.baselineVariables });
    setScenarioMode('baseline');
    setActiveSection('overview');
    pushToast('success', 'Nova Coffee Lab Demo Restored');
  };

  const handleResetWorkspace = () => {
    const demo = createDemoCoffeeShopPlan();
    setPlans([demo]);
    setActivePlanId(demo.id);
    setSettings(DEFAULT_SETTINGS);
    setSimVariables({ ...demo.baselineVariables });
    setUndoStack([]);
    setScenarioMode('baseline');
    setMarketConditions(DEFAULT_MARKET_CONDITIONS);
    setMonteCarloConfig(DEFAULT_MONTE_CARLO_CONFIG);
    setRiskOverrides({});
    setSavedReports([]);
    setActivityLog(INITIAL_ACTIVITY_LOG);
    setAdvisorMessages([]);
    setActiveSection('overview');
    pushToast('info', 'Workspace Reset to Nova Coffee Lab Default');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F4F6FB] dark:bg-[#0B1024] text-slate-900 dark:text-[#F7F8FC] flex transition-colors">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          activePlanName={activePlan.name}
          isHypotheticalDemo={activePlan.isHypotheticalDemo}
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
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigate={setActiveSection}
            onSelectPlan={(id) => {
              setActivePlanId(id);
              pushToast('info', 'Switched Active Venture');
            }}
            activityLog={activityLog}
            notificationsOpen={notificationsOpen}
            onToggleNotifications={setNotificationsOpen}
            onLaunchDemoWalkthrough={() => {
              handleRestoreDemo();
              setSimulatorTab('controls');
              setActiveSection('simulator');
            }}
          />

          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'overview' && (
                <DashboardView
                  plans={plans}
                  activePlan={activePlan}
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
                />
              )}

              {activeSection === 'discover' && (
                <DiscoverView
                  defaultCountry={settings.defaultCountry}
                  defaultCity={settings.defaultCity}
                  onAddToProjects={handleAddOpportunityToProjects}
                  onBuildBusiness={handleBuildOpportunityInWizard}
                />
              )}

              {activeSection === 'businesses' && (
                <BusinessPlansView
                  plans={plans}
                  activePlanId={activePlan.id}
                  onSelectPlan={(id) => {
                    setActivePlanId(id);
                    setActiveSection('overview');
                  }}
                  onOpenBuilder={() => {
                    setBuilderDraft(null);
                    setActiveSection('builder');
                  }}
                  onDuplicatePlan={handleDuplicatePlan}
                  onDeletePlan={handleDeletePlan}
                  onRestoreDemo={handleRestoreDemo}
                  onExportPlanPDF={handleExportPlanPDF}
                  onExportPlanCSV={handleExportPlanCSV}
                  onLaunchSimulatorForPlan={(id) => {
                    setActivePlanId(id);
                    setSimulatorTab('controls');
                    setActiveSection('simulator');
                  }}
                />
              )}

              {activeSection === 'builder' && (
                <BusinessBuilderView
                  initialDraft={builderDraft}
                  defaultLocation={`${settings.defaultCity}, ${settings.defaultCountry}`}
                  defaultTaxRatePct={settings.defaultTaxRatePct}
                  onSaveDraft={handleSaveBuilderDraft}
                  onGenerateAndLaunch={handleGenerateFromBuilder}
                />
              )}

              {activeSection === 'financials' && (
                <FinancialIntelligenceView
                  plan={activePlan}
                  variables={simVariables}
                  financials={simulatedFinancials}
                  onExportPDF={() => handleExportActivePDF()}
                  onExportCSV={() => handleExportActiveCSV()}
                />
              )}

              {activeSection === 'simulator' && (
                <SimulatorView
                  plan={activePlan}
                  variables={simVariables}
                  scenarioMode={scenarioMode}
                  simulatedFinancials={simulatedFinancials}
                  baselineFinancials={baselineFinancials}
                  activeTab={simulatorTab}
                  onChangeTab={setSimulatorTab}
                  canUndo={undoStack.length > 0}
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
                  onUpdateMonteCarloConfig={setMonteCarloConfig}
                />
              )}

              {activeSection === 'market' && (
                <MarketSimulatorView
                  plan={activePlan}
                  market={marketConditions}
                  baselineFinancials={baselineFinancials}
                  onUpdateMarket={setMarketConditions}
                  onApplyToDigitalTwin={handleApplyMarketToTwin}
                />
              )}

              {activeSection === 'risk' && (
                <RiskAnalysisView
                  plan={activePlan}
                  financials={simulatedFinancials}
                  riskItems={riskItems}
                  onOverrideRiskScore={handleOverrideRiskScore}
                  onResetRiskOverrides={() => {
                    setRiskOverrides({});
                    pushToast('info', 'Reset Risk Matrix to Live Model Defaults');
                  }}
                  onAskAdvisorAboutRisks={() =>
                    handleAskAdvisorPreset(
                      `Review my top modeled risks for ${activePlan.name} (Composite score ${simulatedFinancials.overallRiskScore}/100) and recommend cost-effective risk mitigations.`
                    )
                  }
                />
              )}

              {activeSection === 'advisor' && (
                <AdvisorView
                  plan={activePlan}
                  variables={simVariables}
                  scenarioMode={scenarioMode}
                  simulatedFinancials={simulatedFinancials}
                  baselineFinancials={baselineFinancials}
                  messages={advisorMessages}
                  onSendMessage={sendAdvisorQuestion}
                  onClearChat={() => setAdvisorMessages([])}
                  isLoading={advisorLoading}
                />
              )}

              {activeSection === 'reports' && (
                <ReportsInsightsView
                  plan={activePlan}
                  variables={simVariables}
                  scenarioMode={scenarioMode}
                  baselineFinancials={baselineFinancials}
                  simulatedFinancials={simulatedFinancials}
                  riskItems={riskItems}
                  savedReports={savedReports}
                  onGenerateReport={handleGenerateReport}
                  onExportPDF={handleExportActivePDF}
                  onExportCSV={handleExportActiveCSV}
                />
              )}

              {activeSection === 'growth' && (
                <GrowthHubView
                  plan={activePlan}
                  financials={simulatedFinancials}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  settings={settings}
                  plans={plans}
                  theme={theme}
                  onSetTheme={setTheme}
                  onUpdateSettings={setSettings}
                  onResetWorkspace={handleResetWorkspace}
                />
              )}
            </motion.div>
          </main>
        </div>

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    </MotionConfig>
  );
}

