import type { TFunction } from 'i18next';
import type {
  ActivityLogItem,
  BusinessPlan,
  BusinessType,
  CalculatedFinancials,
  FounderSettings,
  OperatingVariables,
  OpportunitySuggestion,
  RiskItem,
  SavedReport,
  SavedScenario,
  ScenarioMode,
  SensitivityRow,
} from '../types/nexora';
import { formatCurrency, formatPercentValue } from './format';

type StatusTone = 'neutral' | 'accent' | 'analytical' | 'positive' | 'warning' | 'danger';

export function translateBusinessType(type: BusinessType, t: TFunction): string {
  switch (type) {
    case 'Online':
      return t('common.enums.businessType.Online');
    case 'Physical':
      return t('common.enums.businessType.Physical');
    case 'Hybrid':
      return t('common.enums.businessType.Hybrid');
  }
}

export function translateRiskLevel(
  level: 'Low' | 'Moderate' | 'Elevated' | 'High',
  t: TFunction
): string {
  switch (level) {
    case 'Low':
      return t('common.enums.riskLevel.Low');
    case 'Moderate':
      return t('common.enums.riskLevel.Moderate');
    case 'Elevated':
      return t('common.enums.riskLevel.Elevated');
    case 'High':
      return t('common.enums.riskLevel.High');
  }
}

export function translateBreakEvenStatus(
  status: CalculatedFinancials['breakEvenStatus'],
  t: TFunction
): string {
  return t(`common.enums.breakEvenStatus.${status}`);
}

export function translateScenarioMode(mode: ScenarioMode, t: TFunction): string {
  return t(`common.enums.scenarioMode.${mode}`);
}

export function translateComplexityLevel(
  level: 'Low' | 'Moderate' | 'High',
  t: TFunction
): string {
  return t(`common.enums.complexity.${level}`);
}

export function translateCompetitionLevel(
  level: 'Low' | 'Moderate' | 'High',
  t: TFunction
): string {
  return t(`common.enums.competition.${level}`);
}

export function getRiskSeverityMeta(
  score: number,
  t: TFunction
): { label: string; tone: StatusTone } {
  if (score >= 16) {
    return { label: t('common.enums.riskSeverity.critical'), tone: 'danger' };
  }
  if (score >= 10) {
    return { label: t('common.enums.riskSeverity.elevated'), tone: 'warning' };
  }
  return { label: t('common.enums.riskSeverity.managed'), tone: 'positive' };
}

export function translateUnitLabel(unitLabel: string, t: TFunction): string {
  const normalized = unitLabel.trim().toLowerCase();
  if (normalized === 'cup' || normalized === 'cups' || normalized === 'كوب' || normalized === 'أكواب') {
    return t('common.units.cup');
  }
  if (normalized === 'meal' || normalized === 'meals' || normalized === 'وجبة' || normalized === 'وجبات') {
    return t('common.units.meal');
  }
  if (
    normalized === 'retainer' ||
    normalized === 'retainers' ||
    normalized === 'عقد شهري' ||
    normalized === 'عقود شهرية' ||
    normalized === 'اشتراك شهري'
  ) {
    return t('common.units.retainer');
  }
  if (normalized === 'order' || normalized === 'orders' || normalized === 'طلب' || normalized === 'طلبات') {
    return t('common.units.order');
  }
  if (normalized === 'session' || normalized === 'sessions' || normalized === 'جلسة' || normalized === 'جلسات') {
    return t('common.units.session');
  }
  if (normalized === 'seat' || normalized === 'seats' || normalized === 'مقعد' || normalized === 'مقاعد') {
    return t('common.units.seat');
  }
  if (normalized === 'unit' || normalized === 'units' || normalized === 'وحدة' || normalized === 'وحدات' || !normalized) {
    return t('common.units.unit');
  }
  return unitLabel;
}

function isExactFounderDefault(value: string, enDefault: string, arDefault: string): boolean {
  const trimmed = value.trim();
  return trimmed === enDefault || trimmed === arDefault;
}

export function getLocalizedFounderProfile(
  settings: FounderSettings,
  t: TFunction,
  options?: { isDemoWorkspace?: boolean }
): {
  founderName: string;
  founderRole: string;
  defaultCountry: string;
  defaultCity: string;
  defaultLocation: string;
} {
  const isDemo = Boolean(options?.isDemoWorkspace);
  const founderName =
    isDemo && isExactFounderDefault(settings.founderName, 'Mariam', 'مريم')
      ? t('common.demo.founder.name')
      : settings.founderName.trim() || t('common.workspace.defaultFounderName');
  const founderRole =
    isDemo &&
    isExactFounderDefault(
      settings.founderRole,
      'Founder & Strategist',
      'مؤسسة ومخططة استراتيجية'
    )
      ? t('common.demo.founder.role')
      : translateRoleLabel(settings.founderRole, t);
  const defaultCountry =
    isDemo && isExactFounderDefault(settings.defaultCountry, 'Egypt', 'مصر')
      ? t('common.demo.founder.country')
      : settings.defaultCountry.trim();
  const defaultCity =
    isDemo && isExactFounderDefault(settings.defaultCity, 'Cairo', 'القاهرة')
      ? t('common.demo.founder.city')
      : settings.defaultCity.trim();

  const isDemoPair =
    isDemo &&
    isExactFounderDefault(settings.defaultCity, 'Cairo', 'القاهرة') &&
    isExactFounderDefault(settings.defaultCountry, 'Egypt', 'مصر');

  const combinedLocation = [defaultCity, defaultCountry].filter(Boolean).join(', ');

  return {
    founderName,
    founderRole,
    defaultCountry,
    defaultCity,
    defaultLocation: isDemoPair
      ? t('common.demo.founder.location')
      : combinedLocation || t('common.workspace.locationUnset'),
  };
}

export function translateRoleLabel(role: string, t: TFunction): string {
  const trimmed = role.trim();
  if (!trimmed) return t('common.roles.Founder');
  if (
    trimmed === 'Founder' ||
    trimmed === 'Business Owner' ||
    trimmed === 'Entrepreneur' ||
    trimmed === 'Investor' ||
    trimmed === 'Financial Analyst' ||
    trimmed === 'Consultant' ||
    trimmed === 'Other'
  ) {
    return t(`common.roles.${trimmed}`);
  }
  return trimmed;
}

export function translateBusinessStage(
  stage: BusinessPlan['stage'] | undefined,
  t: TFunction
): string {
  if (!stage) return '';
  return t(`common.enums.businessStage.${stage}`);
}

export function getFounderInitials(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return 'NS';
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return trimmed.charAt(0);
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function getLocalizedPlanMeta(
  plan: BusinessPlan,
  t: TFunction
): {
  name: string;
  industry: string;
  sector: string;
  location: string;
  conceptSummary: string;
  unitLabel: string;
  targetCustomer: string;
  productsOrServices: string;
  supplierInfo: string;
  operatingSchedule: string;
  distributionModel: string;
  revenueStreams: string;
} {
  if (plan.id === 'demo-nova-coffee-lab') {
    return {
      name: t('common.demo.novaCoffeeLab.name'),
      industry: t('common.demo.novaCoffeeLab.industry'),
      sector: t('common.demo.novaCoffeeLab.sector'),
      location: t('common.demo.novaCoffeeLab.location'),
      conceptSummary: t('common.demo.novaCoffeeLab.conceptSummary'),
      unitLabel: translateUnitLabel(plan.unitLabel, t),
      targetCustomer: t('common.demo.novaCoffeeLab.targetCustomer'),
      productsOrServices: t('common.demo.novaCoffeeLab.productsOrServices'),
      supplierInfo: t('common.demo.novaCoffeeLab.supplierInfo'),
      operatingSchedule: t('common.demo.novaCoffeeLab.operatingSchedule'),
      distributionModel: t('common.demo.novaCoffeeLab.distributionModel'),
      revenueStreams: t('common.demo.novaCoffeeLab.revenueStreams'),
    };
  }

  return {
    name: plan.name,
    industry: plan.industry,
    sector: plan.sector,
    location: plan.location,
    conceptSummary: plan.conceptSummary,
    unitLabel: translateUnitLabel(plan.unitLabel, t),
    targetCustomer: plan.operationsMeta.targetCustomer,
    productsOrServices: plan.operationsMeta.productsOrServices,
    supplierInfo: plan.operationsMeta.supplierInfo,
    operatingSchedule: plan.operationsMeta.operatingSchedule,
    distributionModel: plan.operationsMeta.distributionModel,
    revenueStreams: plan.operationsMeta.revenueStreams,
  };
}

const DEMO_SCENARIO_IDS = new Set([
  'scen-baseline-nova',
  'scen-optimistic-nova',
  'scen-realistic-nova',
  'scen-pessimistic-nova',
  'scen-spike20-nova',
] as const);

export function getLocalizedScenarioText(
  scenario: SavedScenario,
  t: TFunction
): { name: string; notes: string } {
  if (DEMO_SCENARIO_IDS.has(scenario.id as never)) {
    const id = scenario.id as
      | 'scen-baseline-nova'
      | 'scen-optimistic-nova'
      | 'scen-realistic-nova'
      | 'scen-pessimistic-nova'
      | 'scen-spike20-nova';
    return {
      name: t(`common.demo.novaCoffeeLab.scenarios.${id}.name`),
      notes: t(`common.demo.novaCoffeeLab.scenarios.${id}.notes`),
    };
  }
  return { name: scenario.name, notes: scenario.notes };
}

function translateActivityDetailTokens(text: string, t: TFunction): string {
  return text
    .replace(/\bNova Coffee Lab\b/g, t('common.demo.novaCoffeeLab.name'))
    .replace(/\bBASELINE\b/g, t('common.enums.scenarioMode.baseline'))
    .replace(/\bOPTIMISTIC\b/g, t('common.enums.scenarioMode.optimistic'))
    .replace(/\bREALISTIC\b/g, t('common.enums.scenarioMode.realistic'))
    .replace(/\bPESSIMISTIC\b/g, t('common.enums.scenarioMode.pessimistic'))
    .replace(/\bCUSTOM\b/g, t('common.enums.scenarioMode.custom'));
}

export function getLocalizedActivity(
  item: ActivityLogItem,
  t: TFunction
): { title: string; detail: string } {
  if (item.id === 'act-1' || item.id === 'act-2') {
    return {
      title: t(`common.demo.activities.${item.id}.title`),
      detail: t(`common.demo.activities.${item.id}.detail`),
    };
  }

  const { title, detail } = item;

  if (title === 'Generated Executive Report' || title === 'تم إنشاء تقرير تنفيذي') {
    return {
      title: t('common.appFeedback.reportGeneratedActivityTitle'),
      detail: translateActivityDetailTokens(detail, t),
    };
  }

  if (title === 'Adjusted Risk Matrix Weighting' || title === 'تم تعديل أوزان مصفوفة المخاطر') {
    const scoreMatch = detail.match(/(\d+)\s*[×xX]\s*(\d+)/);
    return {
      title: t('common.appFeedback.riskAdjustedActivityTitle'),
      detail: scoreMatch
        ? t('common.appFeedback.riskAdjustedActivityDetail', {
            likelihood: scoreMatch[1],
            impact: scoreMatch[2],
          })
        : detail,
    };
  }

  if (title === 'Applied +20% raw material stress') {
    return {
      title: t('common.appFeedback.rawStressActivityTitle'),
      detail,
    };
  }

  if (title === 'Applied -15% demand drop') {
    return {
      title: t('common.appFeedback.demandDropActivityTitle'),
      detail,
    };
  }

  if (title === 'Applied market shock to Digital Twin') {
    return {
      title: t('common.appFeedback.marketAppliedActivityTitle'),
      detail,
    };
  }

  const ranMatch = title.match(/^Ran\s+(BASELINE|OPTIMISTIC|REALISTIC|PESSIMISTIC|CUSTOM)\s+simulation$/i);
  if (ranMatch) {
    const mode = ranMatch[1].toLowerCase() as ScenarioMode;
    return {
      title: t('common.appFeedback.simRunActivityTitle', {
        mode: translateScenarioMode(mode, t),
      }),
      detail: translateActivityDetailTokens(detail, t),
    };
  }

  const switchMatch = title.match(/^Switched to\s+(BASELINE|OPTIMISTIC|REALISTIC|PESSIMISTIC|CUSTOM)\s+preset$/i);
  if (switchMatch) {
    const mode = switchMatch[1].toLowerCase() as ScenarioMode;
    return {
      title: t('common.appFeedback.switchedPresetActivityTitle', {
        mode: translateScenarioMode(mode, t),
      }),
      detail: translateActivityDetailTokens(detail, t),
    };
  }

  const savedScenMatch = title.match(/^Saved scenario:\s*(.+)$/);
  if (savedScenMatch) {
    return {
      title: t('common.appFeedback.scenarioSavedActivityTitle', { name: savedScenMatch[1] }),
      detail: translateActivityDetailTokens(detail, t),
    };
  }

  return {
    title: translateActivityDetailTokens(title, t),
    detail: translateActivityDetailTokens(detail, t),
  };
}

export function localizeSavedReportSummary(rep: SavedReport, t: TFunction): string {
  if (
    typeof rep.revenue === 'number' &&
    typeof rep.netProfit === 'number' &&
    typeof rep.riskScore === 'number'
  ) {
    const planName =
      rep.planId === 'demo-nova-coffee-lab'
        ? t('common.demo.novaCoffeeLab.name')
        : rep.planName;
    return t('common.appFeedback.generatedReportSummary', {
      name: planName,
      mode: translateScenarioMode(rep.scenarioMode, t),
      revenue: formatCurrency(rep.revenue),
      profit: formatCurrency(rep.netProfit, { showSign: true }),
      margin: formatRatioPct(rep.netProfit, rep.revenue),
      risk: rep.riskScore,
    });
  }
  return rep.executiveSummary;
}

type KnownRiskId =
  | 'risk-financial'
  | 'risk-supply'
  | 'risk-operational'
  | 'risk-demand'
  | 'risk-market'
  | 'risk-liquidity';

const KNOWN_RISK_IDS = new Set<string>([
  'risk-financial',
  'risk-supply',
  'risk-operational',
  'risk-demand',
  'risk-market',
  'risk-liquidity',
]);

export function getLocalizedRiskShortCode(risk: RiskItem, t: TFunction): string {
  if (KNOWN_RISK_IDS.has(risk.id)) {
    return t(`common.riskMatrix.shortCodes.${risk.id as KnownRiskId}`);
  }
  return risk.category.split(' ')[0].slice(0, 4);
}

export function localizeRiskItem(
  item: RiskItem,
  plan: BusinessPlan,
  variables: OperatingVariables,
  financials: CalculatedFinancials,
  t: TFunction
): RiskItem {
  if (!KNOWN_RISK_IDS.has(item.id)) return item;
  const id = item.id as KnownRiskId;
  const unit = translateUnitLabel(plan.unitLabel, t);
  const category = t(`common.riskMatrix.categories.${id}`);
  const title = t(`common.riskMatrix.items.${id}.title`);
  const affectedVariables = t(`common.riskMatrix.items.${id}.affectedVariables`, {
    returnObjects: true,
  }) as unknown as string[];
  const mitigationOptions = [
    t(`common.riskMatrix.items.${id}.mitigation1`),
    t(`common.riskMatrix.items.${id}.mitigation2`),
  ];

  let description = item.description;
  switch (id) {
    case 'risk-financial':
      description = t('common.riskMatrix.items.risk-financial.description', {
        fixedCost: formatCurrency(financials.monthlyFixedCost),
        breakEven: financials.breakEvenUnits ?? t('common.units.na'),
        unit,
      });
      break;
    case 'risk-supply':
      description = t('common.riskMatrix.items.risk-supply.description', {
        unitCost: formatCurrency(financials.effectiveUnitVariableCost, { decimals: 2 }),
        unit,
      });
      break;
    case 'risk-operational':
      description = t('common.riskMatrix.items.risk-operational.description', {
        capacity: financials.effectiveCapacity,
        unit,
        utilization: financials.capacityUtilizationPct.toFixed(0),
      });
      break;
    case 'risk-demand':
      description = t('common.riskMatrix.items.risk-demand.description', {
        progress: financials.breakEvenProgressPct.toFixed(0),
        breakEven: financials.breakEvenUnits ?? 0,
      });
      break;
    case 'risk-market':
      description = t('common.riskMatrix.items.risk-market.description', {
        discount: variables.discountPct,
      });
      break;
    case 'risk-liquidity':
      description = t('common.riskMatrix.items.risk-liquidity.description', {
        openingCash: formatCurrency(financials.openingCash),
        reserve: formatCurrency(plan.capitalAllocation.emergencyReserve),
      });
      break;
  }

  return {
    ...item,
    category,
    title,
    description,
    affectedVariables: Array.isArray(affectedVariables) ? affectedVariables : item.affectedVariables,
    mitigationOptions,
  };
}

export function localizeSensitivityRow(
  row: SensitivityRow,
  unitLabel: string,
  t: TFunction
): SensitivityRow {
  const unit = translateUnitLabel(unitLabel, t);
  let label = row.label;
  switch (row.variableKey) {
    case 'sellingPrice':
      label = t('common.sensitivityDrivers.sellingPrice', { unit });
      break;
    case 'monthlySalesVolume':
      label = t('common.sensitivityDrivers.monthlySalesVolume');
      break;
    case 'unitRawMaterialCost':
      label = t('common.sensitivityDrivers.unitRawMaterialCost', { unit });
      break;
    case 'rentExpenses':
      label = t('common.sensitivityDrivers.rentExpenses');
      break;
    case 'laborExpenses':
      label = t('common.sensitivityDrivers.laborExpenses');
      break;
    case 'monthlyMarketingBudget':
      label = t('common.sensitivityDrivers.monthlyMarketingBudget');
      break;
    default:
      break;
  }
  return { ...row, label };
}

type SampleOppId =
  | 'sample-opp-coffee'
  | 'sample-opp-mealprep'
  | 'sample-opp-social-studio';

const SAMPLE_OPP_IDS = new Set<string>([
  'sample-opp-coffee',
  'sample-opp-mealprep',
  'sample-opp-social-studio',
]);

export function localizeOpportunity(
  opp: OpportunitySuggestion,
  t: TFunction
): OpportunitySuggestion {
  if (!SAMPLE_OPP_IDS.has(opp.id)) return opp;
  const id = opp.id as SampleOppId;
  const resources = [
    t(`common.demo.opportunities.${id}.res1`),
    t(`common.demo.opportunities.${id}.res2`),
    t(`common.demo.opportunities.${id}.res3`),
    ...(id === 'sample-opp-coffee' ? [t('common.demo.opportunities.sample-opp-coffee.res4')] : []),
  ];

  return {
    ...opp,
    title: t(`common.demo.opportunities.${id}.title`),
    sector: t(`common.demo.opportunities.${id}.sector`),
    unitLabel: translateUnitLabel(opp.unitLabel, t),
    concept: t(`common.demo.opportunities.${id}.concept`),
    whyItMatches: t(`common.demo.opportunities.${id}.whyItMatches`),
    potentialProfitRange: t(`common.demo.opportunities.${id}.potentialProfitRange`),
    revenueAssumptions: {
      ...opp.revenueAssumptions,
      rationale: t(`common.demo.opportunities.${id}.rationale`),
    },
    mainRisks: [
      t(`common.demo.opportunities.${id}.risk1`),
      t(`common.demo.opportunities.${id}.risk2`),
    ],
    requiredResources: resources,
    assumptionsDisclaimer: t(`common.demo.opportunities.${id}.disclaimer`),
    dataSourcesNote: t(`common.demo.opportunities.${id}.dataSources`),
  };
}

export function formatRatioPct(numerator: number, denominator: number): string {
  const pct = denominator > 0 ? (numerator / denominator) * 100 : 0;
  return formatPercentValue(pct, false, 1);
}
