import type {
  BusinessPlan,
  BusinessProvenanceMap,
  CapitalAllocation,
  DataClassification,
  DataSourceOrigin,
  FieldProvenanceRecord,
  MetricOriginCategory,
  OperatingVariables,
  TrackedFinancialFieldKey,
} from '../types/nexora';

export const TRACKED_CAPITAL_KEYS: ReadonlyArray<keyof CapitalAllocation> = [
  'equipment',
  'rawMaterials',
  'setupCosts',
  'operations',
  'marketing',
  'emergencyReserve',
];

export const TRACKED_OPERATING_KEYS: ReadonlyArray<keyof OperatingVariables> = [
  'sellingPrice',
  'discountPct',
  'avgTransactionValue',
  'expectedCustomers',
  'monthlySalesVolume',
  'customerRetentionPct',
  'demandGrowthRatePct',
  'unitRawMaterialCost',
  'supplierPriceChangePct',
  'laborExpenses',
  'rentExpenses',
  'utilitiesExpenses',
  'transportationExpenses',
  'monthlyMarketingBudget',
  'taxRatePct',
  'productionCapacity',
  'operationalEfficiencyPct',
  'employeeCount',
  'productionWastePct',
  'inventoryBufferDays',
  'adConversionRatePct',
  'customerAcquisitionCost',
  'digitalChannelSharePct',
];

export const ALL_TRACKED_FIELD_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  'availableCapital',
  ...TRACKED_CAPITAL_KEYS.map((k): TrackedFinancialFieldKey => `cap.${k}`),
  ...TRACKED_OPERATING_KEYS.map((k): TrackedFinancialFieldKey => `var.${k}`),
];

export const REQUIRED_REVENUE_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  'var.sellingPrice',
  'var.monthlySalesVolume',
];

export const REQUIRED_UNIT_ECON_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  'var.sellingPrice',
  'var.unitRawMaterialCost',
];

export const REQUIRED_CAPITAL_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  'availableCapital',
  'cap.equipment',
  'cap.rawMaterials',
  'cap.setupCosts',
  'cap.operations',
  'cap.marketing',
  'cap.emergencyReserve',
];

export const REQUIRED_PROFITABILITY_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  'var.sellingPrice',
  'var.monthlySalesVolume',
  'var.unitRawMaterialCost',
  'var.productionCapacity',
  'var.laborExpenses',
  'var.rentExpenses',
  'var.utilitiesExpenses',
  'var.transportationExpenses',
  'var.monthlyMarketingBudget',
  'var.taxRatePct',
];

export const REQUIRED_FORECAST_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = [
  ...REQUIRED_PROFITABILITY_KEYS,
  'var.demandGrowthRatePct',
  'availableCapital',
];

export const ALL_CORE_COMPLETENESS_KEYS: ReadonlyArray<TrackedFinancialFieldKey> = Array.from(
  new Set<TrackedFinancialFieldKey>([
    ...REQUIRED_CAPITAL_KEYS,
    ...REQUIRED_PROFITABILITY_KEYS,
    'var.demandGrowthRatePct',
  ])
);

export function createBlankCapitalAllocation(): CapitalAllocation {
  return {
    equipment: 0,
    rawMaterials: 0,
    setupCosts: 0,
    operations: 0,
    marketing: 0,
    emergencyReserve: 0,
  };
}

export function createBlankOperatingVariables(): OperatingVariables {
  return {
    sellingPrice: 0,
    discountPct: 0,
    avgTransactionValue: 0,
    expectedCustomers: 0,
    monthlySalesVolume: 0,
    customerRetentionPct: 0,
    demandGrowthRatePct: 0,
    unitRawMaterialCost: 0,
    supplierPriceChangePct: 0,
    laborExpenses: 0,
    rentExpenses: 0,
    utilitiesExpenses: 0,
    transportationExpenses: 0,
    monthlyMarketingBudget: 0,
    taxRatePct: 0,
    productionCapacity: 0,
    operationalEfficiencyPct: 0,
    employeeCount: 0,
    productionWastePct: 0,
    inventoryBufferDays: 0,
    adConversionRatePct: 0,
    customerAcquisitionCost: 0,
    digitalChannelSharePct: 0,
  };
}

export function makeFieldRecord(
  classification: DataClassification,
  source: DataSourceOrigin,
  timestamp = new Date().toISOString(),
  note?: string
): FieldProvenanceRecord {
  return {
    classification,
    confirmed:
      classification === 'actual' || classification === 'confirmed_assumption',
    source,
    updatedAt: timestamp,
    ...(note ? { note } : {}),
  };
}

export function createMissingProvenanceMap(
  timestamp = new Date().toISOString()
): BusinessProvenanceMap {
  const map: BusinessProvenanceMap = {};
  for (const key of ALL_TRACKED_FIELD_KEYS) {
    map[key] = makeFieldRecord('missing', 'system_missing', timestamp);
  }
  return map;
}

export function createUniformProvenanceMap(
  classification: DataClassification,
  source: DataSourceOrigin,
  timestamp = new Date().toISOString(),
  note?: string
): BusinessProvenanceMap {
  const map: BusinessProvenanceMap = {};
  for (const key of ALL_TRACKED_FIELD_KEYS) {
    map[key] = makeFieldRecord(classification, source, timestamp, note);
  }
  return map;
}

export function createDemoProvenanceMap(
  timestamp = '2026-11-27T12:00:00.000Z'
): BusinessProvenanceMap {
  return createUniformProvenanceMap(
    'confirmed_assumption',
    'demo_sample',
    timestamp,
    'Illustrative Demo Workspace assumption'
  );
}

export function createLegacyUnverifiedProvenanceMap(
  plan: Pick<BusinessPlan, 'updatedAt' | 'createdAt' | 'isHypotheticalDemo' | 'id'>,
  note = 'Migrated legacy or imported numeric value with unverified origin'
): BusinessProvenanceMap {
  const timestamp = plan.updatedAt || plan.createdAt || new Date().toISOString();
  if (plan.isHypotheticalDemo || plan.id === 'demo-nova-coffee-lab') {
    return createDemoProvenanceMap(timestamp);
  }
  return createUniformProvenanceMap(
    'unverified_assumption',
    'legacy_migration',
    timestamp,
    note
  );
}

const VALID_CLASSIFICATIONS: ReadonlySet<DataClassification> = new Set([
  'actual',
  'confirmed_assumption',
  'unverified_assumption',
  'missing',
]);

const VALID_SOURCES: ReadonlySet<DataSourceOrigin> = new Set([
  'user_actual',
  'user_assumption',
  'guided_estimate',
  'legacy_migration',
  'demo_sample',
  'derived_engine',
  'system_missing',
]);

/**
 * Safely validates or initializes provenance for a BusinessPlan.
 * Crucial invariant: if a persisted/migrated non-demo business lacks `dataProvenance`,
 * every existing numeric field is classified as `unverified_assumption` (`confirmed: false`),
 * NEVER silently re-labeled as `actual`.
 */
export function sanitizeBusinessProvenance(
  rawProvenance: unknown,
  plan: Pick<BusinessPlan, 'id' | 'isHypotheticalDemo' | 'createdAt' | 'updatedAt'>
): BusinessProvenanceMap {
  const timestamp = plan.updatedAt || plan.createdAt || new Date().toISOString();
  if (!rawProvenance || typeof rawProvenance !== 'object' || Array.isArray(rawProvenance)) {
    return createLegacyUnverifiedProvenanceMap(plan);
  }

  const rawMap = rawProvenance as Record<string, unknown>;
  const hasAnyValidKey = ALL_TRACKED_FIELD_KEYS.some((k) => rawMap[k] != null);
  if (!hasAnyValidKey) {
    return createLegacyUnverifiedProvenanceMap(plan);
  }

  const fallbackClass: DataClassification = plan.isHypotheticalDemo
    ? 'confirmed_assumption'
    : 'missing';
  const fallbackSource: DataSourceOrigin = plan.isHypotheticalDemo
    ? 'demo_sample'
    : 'system_missing';

  const result: BusinessProvenanceMap = {};
  for (const key of ALL_TRACKED_FIELD_KEYS) {
    const entry = rawMap[key];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      result[key] = makeFieldRecord(fallbackClass, fallbackSource, timestamp);
      continue;
    }
    const rec = entry as Partial<FieldProvenanceRecord>;
    const classification: DataClassification = VALID_CLASSIFICATIONS.has(
      rec.classification as DataClassification
    )
      ? (rec.classification as DataClassification)
      : fallbackClass;

    const source: DataSourceOrigin = VALID_SOURCES.has(rec.source as DataSourceOrigin)
      ? (rec.source as DataSourceOrigin)
      : classification === 'actual'
        ? 'user_actual'
        : classification === 'confirmed_assumption'
          ? 'user_assumption'
          : classification === 'unverified_assumption'
            ? 'legacy_migration'
            : 'system_missing';

    result[key] = {
      classification,
      confirmed:
        classification === 'actual'
          ? Boolean(rec.confirmed ?? true)
          : classification === 'confirmed_assumption'
            ? Boolean(rec.confirmed ?? true)
            : false,
      source,
      updatedAt: typeof rec.updatedAt === 'string' && rec.updatedAt ? rec.updatedAt : timestamp,
      ...(typeof rec.note === 'string' && rec.note.trim() ? { note: rec.note.trim() } : {}),
    };
  }
  return result;
}

export function cloneProvenanceMap(
  provenance: BusinessProvenanceMap | undefined
): BusinessProvenanceMap | undefined {
  if (!provenance) return undefined;
  const copy: BusinessProvenanceMap = {};
  for (const key of ALL_TRACKED_FIELD_KEYS) {
    const item = provenance[key];
    if (item) {
      copy[key] = { ...item };
    }
  }
  return copy;
}

export function getFieldProvenance(
  provenance: BusinessProvenanceMap | undefined,
  key: TrackedFinancialFieldKey
): FieldProvenanceRecord {
  const existing = provenance?.[key];
  if (existing) return existing;
  return makeFieldRecord('missing', 'system_missing');
}

export function getFieldValueFromPlan(
  availableCapital: number,
  capitalAllocation: CapitalAllocation,
  variables: OperatingVariables,
  key: TrackedFinancialFieldKey
): number {
  if (key === 'availableCapital') return availableCapital;
  if (key.startsWith('cap.')) {
    const capKey = key.slice(4) as keyof CapitalAllocation;
    return capitalAllocation[capKey];
  }
  const varKey = key.slice(4) as keyof OperatingVariables;
  return variables[varKey];
}

export function classifyMetricOriginFromInputs(
  classifications: ReadonlyArray<DataClassification>
): MetricOriginCategory {
  if (classifications.length === 0) return 'incomplete';
  if (classifications.some((c) => c === 'missing')) return 'incomplete';
  if (classifications.some((c) => c === 'unverified_assumption')) return 'unverified';
  const hasActual = classifications.some((c) => c === 'actual');
  const hasAssumed = classifications.some((c) => c === 'confirmed_assumption');
  if (hasActual && hasAssumed) return 'mixed';
  if (hasActual) return 'actual';
  return 'assumed';
}

export function summarizeProvenance(provenance: BusinessProvenanceMap | undefined): {
  actualCount: number;
  confirmedAssumptionCount: number;
  unverifiedCount: number;
  missingCount: number;
  overallOrigin: MetricOriginCategory;
  coreProvidedCount: number;
  coreTotalCount: number;
  coreCompletionPct: number;
} {
  if (!provenance) {
    return {
      actualCount: 0,
      confirmedAssumptionCount: 0,
      unverifiedCount: ALL_TRACKED_FIELD_KEYS.length,
      missingCount: 0,
      overallOrigin: 'unverified',
      coreProvidedCount: ALL_CORE_COMPLETENESS_KEYS.length,
      coreTotalCount: ALL_CORE_COMPLETENESS_KEYS.length,
      coreCompletionPct: 100,
    };
  }

  let actualCount = 0;
  let confirmedAssumptionCount = 0;
  let unverifiedCount = 0;
  let missingCount = 0;

  for (const key of ALL_CORE_COMPLETENESS_KEYS) {
    const cls = provenance[key]?.classification ?? 'missing';
    if (cls === 'actual') actualCount += 1;
    else if (cls === 'confirmed_assumption') confirmedAssumptionCount += 1;
    else if (cls === 'unverified_assumption') unverifiedCount += 1;
    else missingCount += 1;
  }

  const coreTotalCount = ALL_CORE_COMPLETENESS_KEYS.length;
  const coreProvidedCount = coreTotalCount - missingCount;
  const coreCompletionPct = Math.round((coreProvidedCount / coreTotalCount) * 100);

  let overallOrigin: MetricOriginCategory;
  if (missingCount === coreTotalCount) {
    overallOrigin = 'incomplete';
  } else if (missingCount > 0) {
    overallOrigin = 'incomplete';
  } else if (unverifiedCount > 0) {
    overallOrigin = 'unverified';
  } else if (actualCount > 0 && confirmedAssumptionCount > 0) {
    overallOrigin = 'mixed';
  } else if (actualCount > 0) {
    overallOrigin = 'actual';
  } else {
    overallOrigin = 'assumed';
  }

  return {
    actualCount,
    confirmedAssumptionCount,
    unverifiedCount,
    missingCount,
    overallOrigin,
    coreProvidedCount,
    coreTotalCount,
    coreCompletionPct,
  };
}

/** Batch-confirm or verify unverified fields inside a provenance map without touching underlying values. */
export function confirmFieldsInProvenance(
  provenance: BusinessProvenanceMap | undefined,
  keys: ReadonlyArray<TrackedFinancialFieldKey>,
  targetClassification: 'actual' | 'confirmed_assumption',
  timestamp = new Date().toISOString()
): BusinessProvenanceMap {
  const next: BusinessProvenanceMap = { ...(provenance ?? {}) };
  for (const key of keys) {
    const prev = next[key];
    if (!prev || prev.classification === 'missing') continue;
    next[key] = {
      ...prev,
      classification: targetClassification,
      confirmed: true,
      source: targetClassification === 'actual' ? 'user_actual' : 'user_assumption',
      updatedAt: timestamp,
    };
  }
  return next;
}
