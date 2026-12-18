import type {
  ActivityLogItem,
  BusinessPlan,
  FounderSettings,
  MarketConditions,
  MonteCarloConfig,
  OpportunitySuggestion,
} from '../types/nexora';
import { applyScenarioPreset, calculateFinancials } from '../engine/financialEngine';
import { createDemoProvenanceMap } from '../services/provenance';

export const DEMO_FOUNDER_SETTINGS: FounderSettings = {
  founderName: 'Mariam',
  founderRole: 'Founder & Strategist',
  contactEmail: '',
  defaultCountry: 'Egypt',
  defaultCity: 'Cairo',
  defaultTaxRatePct: 14,
  preferredCurrency: 'EGP',
  numberFormat: 'standard',
  dateFormat: 'medium',
  defaultProjectionPeriod: 'monthly',
  defaultStartingCapital: 50000,
  defaultUnitLabel: 'cup',
  workspaceName: 'Nova Coffee Lab (Demo)',
  defaultActiveBusinessId: 'demo-nova-coffee-lab',
  accentPreset: 'burgundy',
  optimisticVolumeBoostPct: 22,
  optimisticCostReliefPct: 8,
  pessimisticVolumeDropPct: 15,
  pessimisticCostSpikePct: 20,
};

export function createDefaultPersonalSettings(): FounderSettings {
  return {
    founderName: '',
    founderRole: 'Founder',
    contactEmail: '',
    defaultCountry: '',
    defaultCity: '',
    defaultTaxRatePct: 14,
    preferredCurrency: 'EGP',
    numberFormat: 'standard',
    dateFormat: 'medium',
    defaultProjectionPeriod: 'monthly',
    defaultStartingCapital: undefined,
    defaultUnitLabel: 'unit',
    workspaceName: 'My NISTER Workspace',
    defaultActiveBusinessId: null,
    accentPreset: 'burgundy',
    optimisticVolumeBoostPct: 22,
    optimisticCostReliefPct: 8,
    pessimisticVolumeDropPct: 15,
    pessimisticCostSpikePct: 20,
  };
}

/** Neutral fallback defaults — personal workspaces never hardcode a fictional founder. */
export const DEFAULT_SETTINGS: FounderSettings = createDefaultPersonalSettings();

export const DEFAULT_MARKET_CONDITIONS: MarketConditions = {
  competitorIntensity: 45,
  demandShiftPct: 0,
  supplierInflationPct: 0,
  seasonality: 'Normal',
  preferenceShiftPct: 0,
  economicPressure: 'Mild',
  newCompetitorEntry: false,
};

export const DEFAULT_MONTE_CARLO_CONFIG: MonteCarloConfig = {
  trials: 500,
  seed: 2026,
  demandVariancePct: 20,
  rawMaterialVariancePct: 20,
  priceVariancePct: 8,
  operatingExpenseVariancePct: 12,
};

export function createDemoCoffeeShopPlan(): BusinessPlan {
  const availableCapital = 50000;
  const capitalAllocation = {
    equipment: 20000,
    rawMaterials: 6500,
    setupCosts: 8000,
    operations: 5000,
    marketing: 2500,
    emergencyReserve: 4500,
  };

  const baselineVariables = {
    sellingPrice: 68,
    discountPct: 2,
    avgTransactionValue: 82,
    expectedCustomers: 420,
    monthlySalesVolume: 680,
    customerRetentionPct: 68,
    demandGrowthRatePct: 3,
    unitRawMaterialCost: 22,
    supplierPriceChangePct: 0,
    laborExpenses: 6500,
    rentExpenses: 6000,
    utilitiesExpenses: 1400,
    transportationExpenses: 800,
    monthlyMarketingBudget: 2500,
    taxRatePct: 14,
    productionCapacity: 950,
    operationalEfficiencyPct: 95,
    employeeCount: 2,
    productionWastePct: 3,
    inventoryBufferDays: 14,
    adConversionRatePct: 3.4,
    customerAcquisitionCost: 42,
    digitalChannelSharePct: 65,
  };

  const demoProv = createDemoProvenanceMap('2026-11-27T12:00:00.000Z');
  const demoMeta = {
    updatedAt: '2026-11-27T12:00:00.000Z',
    isHypotheticalDemo: true,
  };

  const baselineFinancials = calculateFinancials(
    availableCapital,
    capitalAllocation,
    baselineVariables,
    demoProv,
    demoMeta
  );

  const optimisticVars = applyScenarioPreset(baselineVariables, 'optimistic', DEMO_FOUNDER_SETTINGS);
  const realisticVars = applyScenarioPreset(baselineVariables, 'realistic', DEMO_FOUNDER_SETTINGS);
  const pessimisticVars = applyScenarioPreset(baselineVariables, 'pessimistic', DEMO_FOUNDER_SETTINGS);

  const rawSpike20Vars = {
    ...baselineVariables,
    unitRawMaterialCost: 26.4,
  };

  return {
    id: 'demo-nova-coffee-lab',
    name: 'Nova Coffee Lab',
    industry: 'Food & Beverage',
    category: 'Specialty Coffee & Beverages',
    sector: 'Specialty Coffee & Micro-Hospitality',
    businessType: 'Physical',
    location: 'Cairo, Egypt',
    country: 'Egypt',
    city: 'Cairo',
    stage: 'Startup',
    archived: false,
    currency: 'EGP',
    conceptSummary:
      'Hypothetical Demo Venture: A compact specialty espresso & cold-brew takeaway bar designed around lean fixed rent, high-margin signature drinks, and neighborhood commuter retention.',
    unitLabel: 'cup',
    availableCapital,
    isHypotheticalDemo: true,
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-27T12:00:00.000Z',
    dataProvenance: demoProv,
    operationsMeta: {
      targetCustomer: 'Neighborhood commuters, university students, and remote professionals',
      productsOrServices: 'Specialty espresso, iced lattes, cold brew bottles, and grab-and-go pastries',
      supplierInfo: 'Local specialty roaster (weekly delivery) + wholesale dairy distributor',
      operatingSchedule: '7 days/week · 7:30 AM – 10:30 PM',
      distributionModel: 'Takeaway counter + local delivery aggregator',
      revenueStreams: 'Walk-in beverage sales, morning commuter bundles, cold brew multi-packs',
    },
    capitalAllocation,
    baselineVariables,
    savedScenarios: [
      {
        id: 'scen-baseline-nova',
        name: 'BASELINE — Nova Coffee Lab',
        mode: 'baseline',
        createdAt: '2026-11-25T10:30:00.000Z',
        notes: 'Hypothetical starting assumptions: EGP 68/cup, 680 cups/month, EGP 22 raw cost.',
        variables: baselineVariables,
        financials: baselineFinancials,
      },
      {
        id: 'scen-optimistic-nova',
        name: 'OPTIMISTIC — Morning Rush Expansion',
        mode: 'optimistic',
        createdAt: '2026-11-26T09:15:00.000Z',
        notes: 'Favorable commuter volume (+22%) and wholesale bean discount (-8%).',
        variables: optimisticVars,
        financials: calculateFinancials(availableCapital, capitalAllocation, optimisticVars),
      },
      {
        id: 'scen-realistic-nova',
        name: 'REALISTIC — Moderate Ramp',
        mode: 'realistic',
        createdAt: '2026-11-26T12:00:00.000Z',
        notes: 'Moderate 96% volume realization with +3% mild supplier drift.',
        variables: realisticVars,
        financials: calculateFinancials(availableCapital, capitalAllocation, realisticVars),
      },
      {
        id: 'scen-pessimistic-nova',
        name: 'PESSIMISTIC — Cost Shock + Demand Dip',
        mode: 'pessimistic',
        createdAt: '2026-11-26T15:30:00.000Z',
        notes: 'Tests +20% raw material spike paired with -15% demand drop and rent/utility inflation.',
        variables: pessimisticVars,
        financials: calculateFinancials(availableCapital, capitalAllocation, pessimisticVars),
      },
      {
        id: 'scen-spike20-nova',
        name: '+20% Raw Material Cost Stress Test',
        mode: 'custom',
        createdAt: '2026-11-27T08:45:00.000Z',
        notes: 'Isolates a +20% increase in coffee beans, milk, and cups (EGP 22 -> EGP 26.40).',
        variables: rawSpike20Vars,
        financials: calculateFinancials(availableCapital, capitalAllocation, rawSpike20Vars),
      },
    ],
  };
}

export const INITIAL_ACTIVITY_LOG: ActivityLogItem[] = [
  {
    id: 'act-1',
    type: 'simulation',
    title: 'Preloaded Nova Coffee Lab Digital Twin',
    detail: 'Hypothetical EGP 50,000 Specialty Coffee model initialized with 5 scenarios.',
    timestamp: '2026-11-27T12:00:00.000Z',
  },
  {
    id: 'act-2',
    type: 'risk',
    title: 'Supply Chain Stress Test Ready',
    detail: '+20% raw material cost sensitivity benchmark calculated against baseline.',
    timestamp: '2026-11-27T11:30:00.000Z',
  },
];

export const FALLBACK_DEMO_OPPORTUNITIES: OpportunitySuggestion[] = [
  {
    id: 'sample-opp-coffee',
    title: 'Micro Specialty Coffee & Cold Brew Kiosk (Sample)',
    sector: 'Specialty Coffee',
    businessType: 'Physical',
    unitLabel: 'cup',
    concept:
      'Compact takeaway coffee bar near office hubs offering high-margin espresso and bottled cold brew with minimal seating overhead.',
    whyItMatches:
      'Fits tightly inside an EGP 50,000 budget using refurbished compact espresso hardware and lean staffing.',
    estimatedStartupCapital: 46500,
    estimatedMonthlyOperatingCost: 17200,
    potentialProfitRange: 'EGP 8,200 – EGP 15,000 / mo (Hypothetical)',
    modeledMonthlyProfit: 11723,
    operationalComplexity: 'Moderate',
    modeledRiskLevel: 'Moderate',
    competitionLevel: 'High',
    costCategories: {
      equipment: 20000,
      rawMaterials: 6500,
      setupCosts: 8000,
      operations: 5000,
      marketing: 2500,
      emergencyReserve: 4500,
    },
    revenueAssumptions: {
      sellingPrice: 68,
      unitRawMaterialCost: 22,
      monthlySalesVolume: 680,
      monthlyMarketingBudget: 2500,
      laborExpenses: 6500,
      rentExpenses: 6000,
      utilitiesExpenses: 1400,
      transportationExpenses: 800,
      productionCapacity: 950,
      rationale: '22–25 cups/day average across commuter and afternoon windows.',
    },
    mainRisks: [
      'Coffee bean and dairy supplier price volatility',
      'Foot-traffic dependence on exact street corner visibility',
    ],
    requiredResources: ['Compact espresso machine', 'Grinder', 'Kiosk lease', 'POS tablet'],
    assumptionsDisclaimer: 'Illustrative planning assumptions for demonstration only.',
    dataSourcesNote: 'Sample internal benchmark template — verify local rent and supplier quotes.',
  },
  {
    id: 'sample-opp-mealprep',
    title: 'Cloud Kitchen Protein Meal Subscriptions (Sample)',
    sector: 'Food & Nutrition',
    businessType: 'Hybrid',
    unitLabel: 'meal',
    concept:
      'Weekly pre-ordered balanced lunch boxes prepared from a shared commissary kitchen for gym members and office workers.',
    whyItMatches:
      'Predictable pre-paid weekly demand lowers waste and keeps upfront equipment spend modest.',
    estimatedStartupCapital: 42000,
    estimatedMonthlyOperatingCost: 14800,
    potentialProfitRange: 'EGP 9,000 – EGP 16,500 / mo (Hypothetical)',
    modeledMonthlyProfit: 12968,
    operationalComplexity: 'Moderate',
    modeledRiskLevel: 'Moderate',
    competitionLevel: 'Moderate',
    costCategories: {
      equipment: 14000,
      rawMaterials: 7500,
      setupCosts: 6000,
      operations: 6000,
      marketing: 3500,
      emergencyReserve: 5000,
    },
    revenueAssumptions: {
      sellingPrice: 135,
      unitRawMaterialCost: 62,
      monthlySalesVolume: 420,
      monthlyMarketingBudget: 3500,
      laborExpenses: 5500,
      rentExpenses: 3500,
      utilitiesExpenses: 1000,
      transportationExpenses: 1300,
      productionCapacity: 600,
      rationale: '35 weekly subscribers ordering 3 lunches/week.',
    },
    mainRisks: [
      'Cold-chain delivery timing during peak lunch hours',
      'Ingredient cost spikes on poultry and packaging',
    ],
    requiredResources: ['Commissary kitchen slot', 'Vacuum sealer', 'Delivery rider partner'],
    assumptionsDisclaimer: 'Illustrative planning assumptions for demonstration only.',
    dataSourcesNote: 'Sample internal benchmark template — verify local kitchen rental rates.',
  },
  {
    id: 'sample-opp-social-studio',
    title: 'Short-Form Content & Brand Retainer Studio (Sample)',
    sector: 'Creative & Digital Services',
    businessType: 'Online',
    unitLabel: 'retainer',
    concept:
      'Boutique monthly content production and ad creative agency serving local clinics, cafes, and D2C retail shops.',
    whyItMatches:
      'Ultra-low fixed rent and high gross margins make it resilient against inventory inflation.',
    estimatedStartupCapital: 28000,
    estimatedMonthlyOperatingCost: 9200,
    potentialProfitRange: 'EGP 12,000 – EGP 21,000 / mo (Hypothetical)',
    modeledMonthlyProfit: 16052,
    operationalComplexity: 'Low',
    modeledRiskLevel: 'Low',
    competitionLevel: 'Moderate',
    costCategories: {
      equipment: 15000,
      rawMaterials: 1000,
      setupCosts: 2500,
      operations: 3500,
      marketing: 2500,
      emergencyReserve: 3500,
    },
    revenueAssumptions: {
      sellingPrice: 6500,
      unitRawMaterialCost: 900,
      monthlySalesVolume: 5,
      monthlyMarketingBudget: 2000,
      laborExpenses: 4500,
      rentExpenses: 1500,
      utilitiesExpenses: 600,
      transportationExpenses: 600,
      productionCapacity: 8,
      rationale: '5 monthly SME retainer clients with part-time video editor support.',
    },
    mainRisks: [
      'Client churn if ad ROI expectations are misaligned',
      'Founder time bottleneck beyond 6 active retainers',
    ],
    requiredResources: ['Mirrorless camera/mic kit', 'Editing workstation', 'Portfolio case studies'],
    assumptionsDisclaimer: 'Illustrative planning assumptions for demonstration only.',
    dataSourcesNote: 'Sample internal benchmark template — validate local SME retainer budgets.',
  },
];

export interface SampleEducationalResource {
  id: string;
  category: 'Unit Economics' | 'Pricing' | 'Operations' | 'Risk Control';
  title: string;
  duration: string;
  summary: string;
  keyTakeaway: string;
}

export const SAMPLE_EDUCATIONAL_RESOURCES: SampleEducationalResource[] = [
  {
    id: 'edu-1',
    category: 'Unit Economics',
    title: 'Mastering Contribution Margin Before Signing a Lease',
    duration: '8 min read',
    summary:
      'Learn how raw material volatility affects contribution margin and why high revenue can still hide thin unit economics.',
    keyTakeaway:
      'Always test a +20% supplier cost shock against your fixed rent before committing capital.',
  },
  {
    id: 'edu-2',
    category: 'Pricing',
    title: 'Value-Based Pricing vs. Cost-Plus Markup for Micro-Brands',
    duration: '6 min guide',
    summary:
      'Compare pure cost-plus pricing against tiered specialty bundling to protect profit margins during inflation.',
    keyTakeaway:
      'A 6% price adjustment paired with an add-on pastry or combo often offsets a 20% ingredient cost rise.',
  },
  {
    id: 'edu-3',
    category: 'Operations',
    title: 'Capacity Bottlenecks & Peak-Hour Throughput Planning',
    duration: '10 min playbook',
    summary:
      'Identify when equipment limits cap your revenue ceiling even when marketing demand continues to grow.',
    keyTakeaway:
      'Do not spend additional marketing budget once demand exceeds 90% of monthly production capacity.',
  },
  {
    id: 'edu-4',
    category: 'Risk Control',
    title: 'Structuring an Emergency Working Capital Buffer',
    duration: '5 min checklist',
    summary:
      'Separate initial launch setup costs from 3-month operating runway so early slow weeks do not force closure.',
    keyTakeaway:
      'Preserve at least 8–12% of starting capital in an untouched emergency reserve.',
  },
];

export interface SampleIncubatorProgram {
  id: string;
  name: string;
  focus: string;
  stage: string;
  format: string;
  sampleSupport: string;
}

export const SAMPLE_INCUBATORS: SampleIncubatorProgram[] = [
  {
    id: 'inc-1',
    name: 'Sample Cohort: Nile Micro-Venture Studio',
    focus: 'Retail, Specialty F&B & Local Commerce',
    stage: 'Pre-Launch & Validation',
    format: '10-Week Hybrid Cohort (Illustrative Sample)',
    sampleSupport: 'Sample curriculum on supplier sourcing, unit economics & micro-leases.',
  },
  {
    id: 'inc-2',
    name: 'Sample Program: Delta Makers & Craft Accelerator',
    focus: 'Artisanal Production & D2C E-Commerce',
    stage: 'First 100 Customers',
    format: '8-Week Workshop Series (Illustrative Sample)',
    sampleSupport: 'Sample mentorship on packaging unit costs and marketplace logistics.',
  },
  {
    id: 'inc-3',
    name: 'Sample Track: Cairo Early-Stage Founder Lab',
    focus: 'Digital Services & Lean Local Ventures',
    stage: 'Idea to Pilot',
    format: '6-Week Financial Modeling Lab (Illustrative Sample)',
    sampleSupport: 'Sample peer review of break-even assumptions and pilot experiments.',
  },
];

export interface SampleMentorProfile {
  id: string;
  name: string;
  specialty: string;
  experience: string;
  sampleAvailability: string;
  bio: string;
}

export const SAMPLE_MENTORS: SampleMentorProfile[] = [
  {
    id: 'mentor-1',
    name: 'Karim El-Masry (Sample Advisor Profile)',
    specialty: 'F&B Unit Economics & Retail Rollouts',
    experience: '12 years advising independent hospitality & retail founders',
    sampleAvailability: 'Sample Slot: Tuesdays & Thursdays',
    bio: 'Focuses on supplier negotiation, lease-to-revenue ratios, and stress-testing startup budgets before opening day.',
  },
  {
    id: 'mentor-2',
    name: 'Nourhan Adel (Sample Advisor Profile)',
    specialty: 'Go-To-Market & Acquisition Cost Efficiency',
    experience: '9 years in MENA consumer brand launches',
    sampleAvailability: 'Sample Slot: Mondays & Wednesdays',
    bio: 'Helps early founders avoid overspending on paid ads before validating repeat customer retention.',
  },
];

