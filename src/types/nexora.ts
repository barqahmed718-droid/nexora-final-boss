export type NavSection =
  | 'overview'
  | 'discover'
  | 'businesses'
  | 'builder'
  | 'financials'
  | 'simulator'
  | 'market'
  | 'risk'
  | 'advisor'
  | 'reports'
  | 'growth'
  | 'settings';

export type ScenarioMode =
  | 'baseline'
  | 'optimistic'
  | 'realistic'
  | 'pessimistic'
  | 'custom';

export type BusinessType = 'Online' | 'Physical' | 'Hybrid';

export type TimeHorizonMonths = 1 | 3 | 6 | 12 | 24;

export type FinancialPeriod = 'monthly' | 'quarterly' | 'annual';

export type SupportedCurrency =
  | 'EGP'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'SAR'
  | 'AED'
  | 'KWD'
  | 'QAR';

export type NumberFormatMode = 'standard' | 'compact';

export type DateFormatMode = 'medium' | 'short' | 'iso';

export type AccentPreset = 'burgundy' | 'crimson' | 'gold';

export type BusinessStage =
  | 'Idea'
  | 'Startup'
  | 'Operating'
  | 'Growing'
  | 'Expanding';

export type WorkspaceMode = 'personal' | 'demo';

export type OnboardingBusinessIntent = 'existing' | 'new' | 'exploring' | 'none';

/**
 * Mandatory NISTER Real-Data-First field classifications.
 * - 'actual': Explicit user-entered verified data or verified imported records.
 * - 'confirmed_assumption': User-entered or guided estimate explicitly confirmed for modeling.
 * - 'unverified_assumption': Migrated/legacy numeric field with unknown origin (never promoted to actual automatically).
 * - 'missing': Field has never been entered or confirmed (never treated as a real 0).
 */
export type DataClassification =
  | 'actual'
  | 'confirmed_assumption'
  | 'unverified_assumption'
  | 'missing';

export type MetricOriginCategory =
  | 'actual'
  | 'assumed'
  | 'mixed'
  | 'unverified'
  | 'incomplete';

export type DataSourceOrigin =
  | 'user_actual'
  | 'user_assumption'
  | 'guided_estimate'
  | 'legacy_migration'
  | 'demo_sample'
  | 'derived_engine'
  | 'system_missing';

export type TrackedFinancialFieldKey =
  | 'availableCapital'
  | `cap.${keyof CapitalAllocation}`
  | `var.${keyof OperatingVariables}`;

export interface FieldProvenanceRecord {
  classification: DataClassification;
  confirmed: boolean;
  source: DataSourceOrigin;
  updatedAt: string;
  note?: string;
}

export type BusinessProvenanceMap = Partial<
  Record<TrackedFinancialFieldKey, FieldProvenanceRecord>
>;

export type TrackedMetricKey =
  | 'monthlyRevenue'
  | 'totalMonthlyExpenses'
  | 'grossProfit'
  | 'operatingProfit'
  | 'applicableTaxes'
  | 'netProfit'
  | 'breakEvenUnits'
  | 'totalStartupCost'
  | 'openingCash'
  | 'roiAnnualPct'
  | 'overallRiskScore';

export interface MetricTraceInputItem {
  key: TrackedFinancialFieldKey;
  value: number | null;
  classification: DataClassification;
}

export interface MetricTraceRecord {
  id: TrackedMetricKey;
  value: number | null;
  status: 'ready' | 'incomplete';
  origin: MetricOriginCategory;
  formula: string;
  dataSource: string;
  inputs: MetricTraceInputItem[];
  missingInputs: TrackedFinancialFieldKey[];
  lastUpdatedAt?: string;
}

export interface FinancialCompletenessReport {
  overallStatus: 'complete' | 'partial' | 'empty';
  dataOrigin: MetricOriginCategory;
  providedRequiredCount: number;
  totalRequiredCount: number;
  completionPct: number;
  actualFieldCount: number;
  confirmedAssumptionCount: number;
  unverifiedAssumptionCount: number;
  missingFieldCount: number;
  missingFields: TrackedFinancialFieldKey[];
  canComputeRevenue: boolean;
  canComputeUnitEconomics: boolean;
  canComputeCapital: boolean;
  canComputeFullProfitability: boolean;
  canComputeProjections: boolean;
  hasUnverifiedAssumptions: boolean;
  metricTraces: Record<TrackedMetricKey, MetricTraceRecord>;
}

export interface CapitalAllocation {
  equipment: number;
  rawMaterials: number;
  setupCosts: number;
  operations: number;
  marketing: number;
  emergencyReserve: number;
}

export interface OperatingVariables {
  // Pricing
  sellingPrice: number;
  discountPct: number;
  avgTransactionValue: number;
  // Demand
  expectedCustomers: number;
  monthlySalesVolume: number;
  customerRetentionPct: number;
  demandGrowthRatePct: number;
  // Costs
  unitRawMaterialCost: number;
  supplierPriceChangePct: number;
  laborExpenses: number;
  rentExpenses: number;
  utilitiesExpenses: number;
  transportationExpenses: number;
  monthlyMarketingBudget: number;
  taxRatePct: number;
  // Operations
  productionCapacity: number;
  operationalEfficiencyPct: number;
  employeeCount: number;
  productionWastePct: number;
  inventoryBufferDays: number;
  // Marketing
  adConversionRatePct: number;
  customerAcquisitionCost: number;
  digitalChannelSharePct: number;
}

export interface MonthlyProjectionPoint {
  month: number;
  label: string;
  unitsSold: number;
  revenue: number;
  variableCosts: number;
  fixedCosts: number;
  expenses: number;
  operatingProfit: number;
  taxes: number;
  monthlyNetProfit: number;
  cumulativeCashflow: number;
  cashBalance: number;
  inventoryValue: number;
  recommendedEmployees: number;
}

export interface CalculatedFinancials {
  upfrontOutlays: number;
  retainedCashReserves: number;
  totalStartupCost: number;
  remainingCapital: number;
  unallocatedCapital: number;
  isOverBudget: boolean;
  capitalUtilizationPct: number;
  effectiveSellingPrice: number;
  effectiveUnitVariableCost: number;
  effectiveCapacity: number;
  effectiveSalesVolume: number;
  isCapacityConstrained: boolean;
  capacityUtilizationPct: number;
  monthlyVariableCost: number;
  monthlyFixedCost: number;
  totalMonthlyExpenses: number;
  totalMonthlyOutflows: number;
  monthlyRevenue: number;
  grossProfit: number;
  operatingProfit: number;
  applicableTaxes: number;
  netProfit: number;
  grossMarginPct: number;
  operatingMarginPct: number;
  profitMarginPct: number;
  contributionMarginPerUnit: number;
  breakEvenUnits: number | null;
  breakEvenRevenue: number | null;
  breakEvenProgressPct: number;
  paybackMonths: number | null;
  roiAnnualPct: number;
  openingCash: number;
  endingMonth1Cash: number;
  monthlyCashFlow: number;
  breakEvenStatus:
    | 'Profitable'
    | 'Near Break-Even'
    | 'Operating Loss'
    | 'Unviable Unit Margin';
  twelveMonthProjection: MonthlyProjectionPoint[];
  twentyFourMonthProjection: MonthlyProjectionPoint[];
  overallRiskScore: number; // 0-100
  riskLevel: 'Low' | 'Moderate' | 'Elevated' | 'High';
  completeness: FinancialCompletenessReport;
}

export interface SavedScenario {
  id: string;
  name: string;
  mode: ScenarioMode;
  createdAt: string;
  notes: string;
  variables: OperatingVariables;
  financials: CalculatedFinancials;
}

export interface BusinessOperationsMeta {
  targetCustomer: string;
  productsOrServices: string;
  supplierInfo: string;
  operatingSchedule: string;
  distributionModel: string;
  revenueStreams: string;
}

export interface BusinessPlan {
  id: string;
  name: string;
  industry: string;
  category?: string;
  sector: string;
  businessType: BusinessType;
  location: string;
  country?: string;
  city?: string;
  stage?: BusinessStage;
  archived?: boolean;
  currency?: SupportedCurrency;
  conceptSummary: string;
  unitLabel: string;
  availableCapital: number;
  isHypotheticalDemo: boolean;
  createdAt: string;
  updatedAt: string;
  operationsMeta: BusinessOperationsMeta;
  capitalAllocation: CapitalAllocation;
  baselineVariables: OperatingVariables;
  savedScenarios: SavedScenario[];
  dataProvenance?: BusinessProvenanceMap;
}

export interface OpportunityDiscoveryInput {
  capitalEGP: number;
  country: string;
  city: string;
  interests: string;
  skills: string;
  weeklyHours: number;
  industry: string;
  riskTolerance: 'Low' | 'Moderate' | 'High';
  businessType: BusinessType;
  goalHorizon: 'Short-term' | 'Long-term';
}

export interface OpportunitySuggestion {
  id: string;
  title: string;
  sector: string;
  businessType: BusinessType;
  unitLabel: string;
  concept: string;
  whyItMatches: string;
  estimatedStartupCapital: number;
  estimatedMonthlyOperatingCost: number;
  potentialProfitRange: string;
  modeledMonthlyProfit: number;
  operationalComplexity: 'Low' | 'Moderate' | 'High';
  modeledRiskLevel: 'Low' | 'Moderate' | 'High';
  competitionLevel: 'Low' | 'Moderate' | 'High';
  costCategories: CapitalAllocation;
  revenueAssumptions: {
    sellingPrice: number;
    unitRawMaterialCost: number;
    monthlySalesVolume: number;
    monthlyMarketingBudget: number;
    laborExpenses: number;
    rentExpenses: number;
    utilitiesExpenses: number;
    transportationExpenses: number;
    productionCapacity: number;
    rationale: string;
  };
  mainRisks: string[];
  requiredResources: string[];
  assumptionsDisclaimer: string;
  dataSourcesNote: string;
}

export interface OpportunityDiscoveryResponse {
  methodologySummary: string;
  opportunities: OpportunitySuggestion[];
}

export type RiskCategory =
  | 'Financial Risk'
  | 'Operational Risk'
  | 'Market Risk'
  | 'Supply Chain Risk'
  | 'Demand Risk'
  | 'Liquidity Risk';

export interface RiskItem {
  id: string;
  category: RiskCategory;
  title: string;
  description: string;
  likelihood: number; // 1-5
  impact: number; // 1-5
  score: number; // 1-25
  affectedVariables: string[];
  mitigationOptions: string[];
}

export interface MarketConditions {
  competitorIntensity: number; // 0 (calm) to 100 (intense)
  demandShiftPct: number; // -40 to +40
  supplierInflationPct: number; // -15 to +50
  seasonality: 'Off-Peak' | 'Normal' | 'Peak Season';
  preferenceShiftPct: number; // -25 to +25
  economicPressure: 'Mild' | 'Moderate' | 'Severe';
  newCompetitorEntry: boolean;
}

export interface MonteCarloConfig {
  trials: number;
  seed: number;
  demandVariancePct: number;
  rawMaterialVariancePct: number;
  priceVariancePct: number;
  operatingExpenseVariancePct: number;
}

export interface MonteCarloResult {
  trials: number;
  medianProfit: number;
  p10Profit: number;
  p90Profit: number;
  negativeOutcomeProbabilityPct: number;
  minCashBalance12M: number;
  maxCashBalance12M: number;
  histogram: Array<{
    bucketLabel: string;
    minVal: number;
    maxVal: number;
    count: number;
    isNegative: boolean;
  }>;
}

export interface SensitivityRow {
  variableKey: keyof OperatingVariables;
  label: string;
  changeLabel: string;
  lowNetProfit: number;
  highNetProfit: number;
  lowBreakEven: number | null;
  highBreakEven: number | null;
  profitSwing: number;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  error?: boolean;
}

export interface ActivityLogItem {
  id: string;
  planId?: string;
  type: 'simulation' | 'plan' | 'report' | 'discovery' | 'risk';
  title: string;
  detail: string;
  timestamp: string;
}

export interface SavedReport {
  id: string;
  planId: string;
  planName: string;
  scenarioMode: ScenarioMode;
  provenanceOrigin?: MetricOriginCategory;
  incompleteMetrics?: boolean;
  createdAt: string;
  executiveSummary: string;
  recommendations: string[];
  netProfit: number;
  revenue: number;
  breakEvenUnits: number | null;
  riskScore: number;
}

export interface FounderSettings {
  founderName: string;
  founderRole: string;
  contactEmail?: string;
  avatarDataUrl?: string;
  defaultCountry: string;
  defaultCity: string;
  defaultTaxRatePct: number;
  preferredCurrency?: SupportedCurrency;
  numberFormat?: NumberFormatMode;
  dateFormat?: DateFormatMode;
  defaultProjectionPeriod?: FinancialPeriod;
  defaultStartingCapital?: number;
  defaultUnitLabel?: string;
  workspaceName?: string;
  defaultActiveBusinessId?: string | null;
  accentPreset?: AccentPreset;
  optimisticVolumeBoostPct: number;
  optimisticCostReliefPct: number;
  pessimisticVolumeDropPct: number;
  pessimisticCostSpikePct: number;
}

/** Per-business isolated simulation, market, risk, and AI session state. */
export interface BusinessRuntimeState {
  simVariables: OperatingVariables;
  scenarioMode: ScenarioMode;
  monteCarloConfig: MonteCarloConfig;
  marketConditions: MarketConditions;
  riskOverrides: Record<string, { likelihood: number; impact: number }>;
  advisorMessages: AdvisorMessage[];
  updatedAt: string;
}

export interface OnboardingDraft {
  founderName: string;
  founderRole: string;
  customFounderRole: string;
  contactEmail: string;
  defaultCountry: string;
  defaultCity: string;
  preferredLanguage: 'en' | 'ar';
  preferredCurrency: SupportedCurrency;
  businessIntent: OnboardingBusinessIntent | null;
  businessName: string;
  industry: string;
  businessCategory: string;
  businessDescription: string;
  businessType: BusinessType;
  businessCountry: string;
  businessCity: string;
  businessStage: BusinessStage;
  taxRatePct: string;
  availableCapital: string;
  capitalClassification?: 'actual' | 'confirmed_assumption';
  defaultProjectionPeriod: FinancialPeriod;
  preferredUnit: string;
}

export interface OnboardingState {
  completed: boolean;
  currentStep: 1 | 2 | 3 | 4 | 5;
  completedAt?: string;
  draft: OnboardingDraft;
}

export interface WorkspaceSlice {
  settings: FounderSettings;
  plans: BusinessPlan[];
  activePlanId: string | null;
  businessStates: Record<string, BusinessRuntimeState>;
  reports: SavedReport[];
  activityLog: ActivityLogItem[];
}

export interface NisterWorkspaceStore {
  schemaVersion: 3;
  workspaceMode: WorkspaceMode;
  onboarding: OnboardingState;
  personal: WorkspaceSlice;
  demo: WorkspaceSlice;
  lastSavedAt: string;
}

