import i18next, { type TFunction } from 'i18next';
import { getLocalizedFounderProfile, translateBusinessType } from '../i18n';
import {
  ALL_TRACKED_FIELD_KEYS,
  makeFieldRecord,
} from '../services/provenance';
import type {
  BusinessPlan,
  BusinessProvenanceMap,
  FounderSettings,
  OperatingVariables,
  OpportunitySuggestion,
} from '../types/nexora';

export function opportunityToDraft(
  opp: OpportunitySuggestion,
  capitalEGP: number,
  settings: FounderSettings,
  t: TFunction = i18next.t.bind(i18next)
): Partial<BusinessPlan> {
  const founderProfile = getLocalizedFounderProfile(settings, t);
  const localizedType = translateBusinessType(opp.businessType, t);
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

  const now = new Date().toISOString();
  const dataProvenance: BusinessProvenanceMap = {};
  for (const key of ALL_TRACKED_FIELD_KEYS) {
    if (key === 'availableCapital') {
      dataProvenance[key] = makeFieldRecord(
        'confirmed_assumption',
        'user_assumption',
        now,
        'Capital figure entered in Discovery filter (review or verify as actual)'
      );
    } else {
      dataProvenance[key] = makeFieldRecord(
        'confirmed_assumption',
        'guided_estimate',
        now,
        `Heuristic opportunity assumption from "${opp.title}" — confirm or replace with actual quotes`
      );
    }
  }

  return {
    name: opp.title,
    industry: opp.sector,
    sector: opp.sector,
    businessType: opp.businessType,
    country: founderProfile.defaultCountry || undefined,
    city: founderProfile.defaultCity || undefined,
    location:
      founderProfile.defaultCity || founderProfile.defaultCountry
        ? [founderProfile.defaultCity, founderProfile.defaultCountry].filter(Boolean).join(', ')
        : t('common.workspace.globalMarket'),
    stage: 'Idea',
    currency: settings.preferredCurrency ?? 'EGP',
    conceptSummary: opp.concept,
    unitLabel: opp.unitLabel || t('common.units.unit'),
    availableCapital: capitalEGP,
    dataProvenance,
    operationsMeta: {
      targetCustomer: founderProfile.defaultCity
        ? t('common.appFeedback.discoverTargetCustomer', {
            type: localizedType,
            city: founderProfile.defaultCity,
          })
        : t('common.appFeedback.discoverTargetCustomerNoCity', {
            type: localizedType,
          }),
      productsOrServices: opp.title,
      supplierInfo: opp.requiredResources.join(', '),
      operatingSchedule: t('common.appFeedback.discoverScheduleDaily'),
      distributionModel: t('common.appFeedback.discoverDistributionTemplate', {
        type: localizedType,
      }),
      revenueStreams: opp.revenueAssumptions.rationale,
    },
    capitalAllocation: opp.costCategories,
    baselineVariables: vars,
  };
}
