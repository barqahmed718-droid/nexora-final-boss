import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Cpu,
  Save,
  Sparkles,
  Check,
  Coffee,
  UtensilsCrossed,
  ShoppingBag,
  Dumbbell,
  ShoppingCart,
  Briefcase,
} from 'lucide-react';
import type {
  BusinessPlan,
  BusinessProvenanceMap,
  BusinessStage,
  BusinessType,
  CapitalAllocation,
  OperatingVariables,
  TrackedFinancialFieldKey,
} from '../../types/nexora';
import { SYSTEM_BUSINESS_STAGES } from '../../data/systemData';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  ALL_TRACKED_FIELD_KEYS,
  TRACKED_CAPITAL_KEYS,
  cloneProvenanceMap,
  confirmFieldsInProvenance,
  createMissingProvenanceMap,
  makeFieldRecord,
  sanitizeBusinessProvenance,
} from '../../services/provenance';
import {
  formatInteger,
  getCurrencyCode,
  translateBusinessType,
  translateUnitLabel,
} from '../../i18n';
import {
  Button,
  DataOriginBadge,
  DirectionalChevron,
  ErrorBanner,
  IncompleteFinancialsCard,
  InputField,
  LedgerCard,
  SelectField,
  StatusBadge,
  UnverifiedReviewBanner,
  type StatusTone,
} from '../common/UiPrimitives';

interface BusinessBuilderViewProps {
  initialDraft: Partial<BusinessPlan> | null;
  defaultLocation: string;
  defaultTaxRatePct: number;
  onSaveDraft: (plan: BusinessPlan) => void;
  onGenerateAndLaunch: (plan: BusinessPlan, launchSimulator: boolean) => void;
}

export const BusinessBuilderView: React.FC<BusinessBuilderViewProps> = ({
  initialDraft,
  defaultLocation,
  defaultTaxRatePct,
  onSaveDraft,
  onGenerateAndLaunch,
}) => {
  const { t } = useTranslation();
  const steps = [
    t('builder.steps.s1'),
    t('builder.steps.s2'),
    t('builder.steps.s3'),
    t('builder.steps.s4'),
    t('builder.steps.s5'),
  ];
  const [step, setStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [estimateIncludeCapital, setEstimateIncludeCapital] = useState(true);
  const [estimateIncludeOpEx, setEstimateIncludeOpEx] = useState(true);
  const [estimateIncludePricing, setEstimateIncludePricing] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const draftIdRef = useRef<string | null>(initialDraft?.id ?? null);

  const [provenance, setProvenance] = useState<BusinessProvenanceMap>(() => {
    if (initialDraft?.id) {
      return sanitizeBusinessProvenance(initialDraft.dataProvenance, {
        id: initialDraft.id,
        isHypotheticalDemo: initialDraft.isHypotheticalDemo ?? false,
        createdAt: initialDraft.createdAt ?? new Date().toISOString(),
        updatedAt: initialDraft.updatedAt ?? new Date().toISOString(),
      });
    }
    if (initialDraft?.dataProvenance) {
      return cloneProvenanceMap(initialDraft.dataProvenance) ?? createMissingProvenanceMap();
    }
    return createMissingProvenanceMap();
  });

  const [name, setName] = useState(initialDraft?.name ?? '');
  const [industry, setIndustry] = useState(initialDraft?.industry ?? '');
  const [businessType, setBusinessType] = useState<BusinessType>(
    initialDraft?.businessType ?? 'Hybrid'
  );
  const [stage, setStage] = useState<BusinessStage>(initialDraft?.stage ?? 'Startup');
  const [location, setLocation] = useState(initialDraft?.location ?? defaultLocation);
  const [unitLabel, setUnitLabel] = useState(
    initialDraft?.unitLabel ? translateUnitLabel(initialDraft.unitLabel, t) : t('common.units.unit')
  );
  const [productsOrServices, setProductsOrServices] = useState(
    initialDraft?.operationsMeta?.productsOrServices ?? ''
  );
  const [targetCustomer, setTargetCustomer] = useState(
    initialDraft?.operationsMeta?.targetCustomer ?? ''
  );
  const [conceptSummary, setConceptSummary] = useState(
    initialDraft?.conceptSummary ?? ''
  );

  // Step 2: Operations
  const [productionCapacity, setProductionCapacity] = useState(
    initialDraft?.baselineVariables?.productionCapacity ?? 0
  );
  const [employeeCount, setEmployeeCount] = useState(
    initialDraft?.baselineVariables?.employeeCount ?? 0
  );
  const [supplierInfo, setSupplierInfo] = useState(
    initialDraft?.operationsMeta?.supplierInfo ?? ''
  );
  const [operatingSchedule, setOperatingSchedule] = useState(
    initialDraft?.operationsMeta?.operatingSchedule ?? ''
  );
  const [distributionModel, setDistributionModel] = useState(
    initialDraft?.operationsMeta?.distributionModel ?? ''
  );

  // Step 3: Financial Setup
  const [availableCapital, setAvailableCapital] = useState(
    initialDraft?.availableCapital ?? 0
  );
  const [equipment, setEquipment] = useState(
    initialDraft?.capitalAllocation?.equipment ?? 0
  );
  const [rawMaterialsCap, setRawMaterialsCap] = useState(
    initialDraft?.capitalAllocation?.rawMaterials ?? 0
  );
  const [setupCosts, setSetupCosts] = useState(
    initialDraft?.capitalAllocation?.setupCosts ?? 0
  );
  const [operationsBuffer, setOperationsBuffer] = useState(
    initialDraft?.capitalAllocation?.operations ?? 0
  );
  const [launchMarketing, setLaunchMarketing] = useState(
    initialDraft?.capitalAllocation?.marketing ?? 0
  );
  const [emergencyReserve, setEmergencyReserve] = useState(
    initialDraft?.capitalAllocation?.emergencyReserve ?? 0
  );

  const [rentExpenses, setRentExpenses] = useState(
    initialDraft?.baselineVariables?.rentExpenses ?? 0
  );
  const [laborExpenses, setLaborExpenses] = useState(
    initialDraft?.baselineVariables?.laborExpenses ?? 0
  );
  const [utilitiesExpenses, setUtilitiesExpenses] = useState(
    initialDraft?.baselineVariables?.utilitiesExpenses ?? 0
  );
  const [transportationExpenses, setTransportationExpenses] = useState(
    initialDraft?.baselineVariables?.transportationExpenses ?? 0
  );
  const [monthlyMarketingBudget, setMonthlyMarketingBudget] = useState(
    initialDraft?.baselineVariables?.monthlyMarketingBudget ?? 0
  );
  const [unitRawMaterialCost, setUnitRawMaterialCost] = useState(
    initialDraft?.baselineVariables?.unitRawMaterialCost ?? 0
  );
  const [taxRatePct, setTaxRatePct] = useState(
    initialDraft?.baselineVariables?.taxRatePct ?? 0
  );

  // Step 4: Revenue Model
  const [sellingPrice, setSellingPrice] = useState(
    initialDraft?.baselineVariables?.sellingPrice ?? 0
  );
  const [monthlySalesVolume, setMonthlySalesVolume] = useState(
    initialDraft?.baselineVariables?.monthlySalesVolume ?? 0
  );
  const [revenueStreams, setRevenueStreams] = useState(
    initialDraft?.operationsMeta?.revenueStreams ?? ''
  );
  const [demandGrowthRatePct, setDemandGrowthRatePct] = useState(
    initialDraft?.baselineVariables?.demandGrowthRatePct ?? 0
  );

  useEffect(() => {
    if (initialDraft) {
      draftIdRef.current = initialDraft.id ?? null;
      if (initialDraft.name) setName(initialDraft.name);
      if (initialDraft.industry) setIndustry(initialDraft.industry);
      if (initialDraft.businessType) setBusinessType(initialDraft.businessType);
      if (initialDraft.stage) setStage(initialDraft.stage);
      if (initialDraft.location) setLocation(initialDraft.location);
      if (initialDraft.unitLabel) setUnitLabel(translateUnitLabel(initialDraft.unitLabel, t));
      if (initialDraft.conceptSummary) setConceptSummary(initialDraft.conceptSummary);
      if (initialDraft.id) {
        setProvenance(
          sanitizeBusinessProvenance(initialDraft.dataProvenance, {
            id: initialDraft.id,
            isHypotheticalDemo: initialDraft.isHypotheticalDemo ?? false,
            createdAt: initialDraft.createdAt ?? new Date().toISOString(),
            updatedAt: initialDraft.updatedAt ?? new Date().toISOString(),
          })
        );
      } else if (initialDraft.dataProvenance) {
        setProvenance(cloneProvenanceMap(initialDraft.dataProvenance) ?? createMissingProvenanceMap());
      }
      if (initialDraft.operationsMeta) {
        if (initialDraft.operationsMeta.productsOrServices) {
          setProductsOrServices(initialDraft.operationsMeta.productsOrServices);
        }
        if (initialDraft.operationsMeta.targetCustomer) {
          setTargetCustomer(initialDraft.operationsMeta.targetCustomer);
        }
        if (initialDraft.operationsMeta.supplierInfo) {
          setSupplierInfo(initialDraft.operationsMeta.supplierInfo);
        }
        if (initialDraft.operationsMeta.operatingSchedule) {
          setOperatingSchedule(initialDraft.operationsMeta.operatingSchedule);
        }
        if (initialDraft.operationsMeta.distributionModel) {
          setDistributionModel(initialDraft.operationsMeta.distributionModel);
        }
        if (initialDraft.operationsMeta.revenueStreams) {
          setRevenueStreams(initialDraft.operationsMeta.revenueStreams);
        }
      }
      if (initialDraft.availableCapital !== undefined) setAvailableCapital(initialDraft.availableCapital);
      if (initialDraft.capitalAllocation) {
        setEquipment(initialDraft.capitalAllocation.equipment);
        setRawMaterialsCap(initialDraft.capitalAllocation.rawMaterials);
        setSetupCosts(initialDraft.capitalAllocation.setupCosts);
        setOperationsBuffer(initialDraft.capitalAllocation.operations);
        setLaunchMarketing(initialDraft.capitalAllocation.marketing);
        setEmergencyReserve(initialDraft.capitalAllocation.emergencyReserve);
      }
      if (initialDraft.baselineVariables) {
        setSellingPrice(initialDraft.baselineVariables.sellingPrice);
        setUnitRawMaterialCost(initialDraft.baselineVariables.unitRawMaterialCost);
        setMonthlySalesVolume(initialDraft.baselineVariables.monthlySalesVolume);
        setProductionCapacity(initialDraft.baselineVariables.productionCapacity);
        setEmployeeCount(initialDraft.baselineVariables.employeeCount);
        setDemandGrowthRatePct(initialDraft.baselineVariables.demandGrowthRatePct);
        setRentExpenses(initialDraft.baselineVariables.rentExpenses);
        setLaborExpenses(initialDraft.baselineVariables.laborExpenses);
        setUtilitiesExpenses(initialDraft.baselineVariables.utilitiesExpenses);
        setTransportationExpenses(initialDraft.baselineVariables.transportationExpenses);
        setMonthlyMarketingBudget(initialDraft.baselineVariables.monthlyMarketingBudget);
        setTaxRatePct(initialDraft.baselineVariables.taxRatePct);
      }
      setStep(0);
    }
  }, [initialDraft, t]);

  const capitalAllocation: CapitalAllocation = {
    equipment,
    rawMaterials: rawMaterialsCap,
    setupCosts,
    operations: operationsBuffer,
    marketing: launchMarketing,
    emergencyReserve,
  };

  const setFieldClassification = (
    key: TrackedFinancialFieldKey,
    classification: 'actual' | 'confirmed_assumption' | 'missing',
    setter?: (n: number) => void
  ) => {
    const now = new Date().toISOString();
    if (classification === 'missing' && setter) {
      setter(0);
    }
    setProvenance((prev) => ({
      ...prev,
      [key]: makeFieldRecord(
        classification,
        classification === 'actual'
          ? 'user_actual'
          : classification === 'confirmed_assumption'
            ? 'user_assumption'
            : 'system_missing',
        now
      ),
    }));
  };

  const handleNumericInputChange = (
    key: TrackedFinancialFieldKey,
    rawStr: string,
    setter: (n: number) => void,
    options?: { min?: number; max?: number }
  ) => {
    const now = new Date().toISOString();
    if (rawStr.trim() === '') {
      setter(0);
      setProvenance((prev) => ({
        ...prev,
        [key]: makeFieldRecord('missing', 'system_missing', now),
      }));
      return;
    }
    let parsed = Number(rawStr);
    if (!Number.isFinite(parsed)) return;
    if (options?.min !== undefined) parsed = Math.max(options.min, parsed);
    if (options?.max !== undefined) parsed = Math.min(options.max, parsed);
    setter(parsed);
    setProvenance((prev) => {
      const existing = prev[key];
      const nextCls =
        existing?.classification === 'confirmed_assumption'
          ? 'confirmed_assumption'
          : 'actual';
      return {
        ...prev,
        [key]: makeFieldRecord(
          nextCls,
          nextCls === 'actual' ? 'user_actual' : 'user_assumption',
          now
        ),
      };
    });
  };

  const markUnfilledCapitalZero = () => {
    const now = new Date().toISOString();
    setProvenance((prev) => {
      const next = { ...prev };
      for (const capKey of TRACKED_CAPITAL_KEYS) {
        const fk: TrackedFinancialFieldKey = `cap.${capKey}`;
        if (!next[fk] || next[fk]?.classification === 'missing') {
          next[fk] = makeFieldRecord('actual', 'user_actual', now, 'Confirmed 0 outlay');
        }
      }
      return next;
    });
  };

  const baselineVariables: OperatingVariables = {
    ...(initialDraft?.baselineVariables ?? {}),
    sellingPrice,
    discountPct: initialDraft?.baselineVariables?.discountPct ?? 0,
    avgTransactionValue: initialDraft?.baselineVariables?.avgTransactionValue ?? sellingPrice,
    expectedCustomers:
      initialDraft?.baselineVariables?.expectedCustomers ??
      Math.round(monthlySalesVolume * 0.7),
    monthlySalesVolume,
    customerRetentionPct: initialDraft?.baselineVariables?.customerRetentionPct ?? 0,
    demandGrowthRatePct,
    unitRawMaterialCost,
    supplierPriceChangePct: initialDraft?.baselineVariables?.supplierPriceChangePct ?? 0,
    laborExpenses,
    rentExpenses,
    utilitiesExpenses,
    transportationExpenses,
    monthlyMarketingBudget,
    taxRatePct,
    productionCapacity,
    operationalEfficiencyPct:
      initialDraft?.baselineVariables?.operationalEfficiencyPct ?? 0,
    employeeCount,
    productionWastePct: initialDraft?.baselineVariables?.productionWastePct ?? 0,
    inventoryBufferDays: initialDraft?.baselineVariables?.inventoryBufferDays ?? 14,
    adConversionRatePct: initialDraft?.baselineVariables?.adConversionRatePct ?? 0,
    customerAcquisitionCost: initialDraft?.baselineVariables?.customerAcquisitionCost ?? 0,
    digitalChannelSharePct:
      initialDraft?.baselineVariables?.digitalChannelSharePct ??
      (businessType === 'Online' ? 100 : 50),
  };

  const previewFin = calculateFinancials(
    availableCapital,
    capitalAllocation,
    baselineVariables,
    provenance,
    { updatedAt: new Date().toISOString(), isHypotheticalDemo: initialDraft?.isHypotheticalDemo }
  );

  const buildPlanObject = (): BusinessPlan => {
    const now = new Date().toISOString();
    const id = draftIdRef.current ?? (draftIdRef.current = `plan-${Date.now()}`);
    const planName = name.trim() || t('builder.defaults.untitled');
    const hasCoreData = previewFin.completeness.providedRequiredCount > 0;
    const baselineSnapshot = {
      id:
        initialDraft?.savedScenarios?.find((s) => s.mode === 'baseline')?.id ??
        `scen-base-${Date.now()}`,
      name: t('builder.defaults.baselineName', { name: planName }),
      mode: 'baseline' as const,
      createdAt:
        initialDraft?.savedScenarios?.find((s) => s.mode === 'baseline')?.createdAt ?? now,
      notes: t('builder.defaults.wizardNotes'),
      variables: baselineVariables,
      financials: previewFin,
    };
    const preservedScenarios =
      Array.isArray(initialDraft?.savedScenarios) && initialDraft.savedScenarios.length > 0
        ? [
            baselineSnapshot,
            ...initialDraft.savedScenarios
              .filter((s) => s.mode !== 'baseline')
              .map((s) => ({
                ...s,
                financials: calculateFinancials(
                  availableCapital,
                  capitalAllocation,
                  s.variables,
                  provenance,
                  { updatedAt: now, isHypotheticalDemo: initialDraft?.isHypotheticalDemo }
                ),
              })),
          ]
        : hasCoreData
          ? [baselineSnapshot]
          : [];

    return {
      id,
      name: planName,
      industry: industry.trim() || t('builder.defaults.generalIndustry'),
      category: initialDraft?.category,
      sector: industry.trim() || t('builder.defaults.generalIndustry'),
      businessType,
      stage,
      archived: initialDraft?.archived ?? false,
      currency: initialDraft?.currency,
      country: initialDraft?.country,
      city: initialDraft?.city,
      location: location.trim() || defaultLocation,
      conceptSummary: conceptSummary.trim(),
      unitLabel: unitLabel.trim() || t('common.units.unit'),
      availableCapital,
      isHypotheticalDemo: initialDraft?.isHypotheticalDemo ?? false,
      createdAt: initialDraft?.createdAt ?? now,
      updatedAt: now,
      operationsMeta: {
        targetCustomer,
        productsOrServices,
        supplierInfo,
        operatingSchedule,
        distributionModel,
        revenueStreams,
      },
      capitalAllocation,
      baselineVariables,
      dataProvenance: cloneProvenanceMap(provenance),
      savedScenarios: preservedScenarios,
    };
  };

  const validateStep = (targetStep: number): boolean => {
    setValidationError(null);
    for (let s = step; s < targetStep; s += 1) {
      if (s === 0 && (!name.trim() || !industry.trim())) {
        setStep(0);
        setValidationError(t('builder.errNameIndustry'));
        return false;
      }
    }
    setStep(targetStep);
    return true;
  };

  const riskTone: StatusTone =
    previewFin.overallRiskScore >= 70
      ? 'danger'
      : previewFin.overallRiskScore >= 48
        ? 'warning'
        : 'positive';

  const progressPct = Math.round(((step + 1) / steps.length) * 100);
  const localizedUnit = translateUnitLabel(unitLabel, t);
  const currencyCode = getCurrencyCode(initialDraft?.currency);

  const quickTemplates: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    industry: string;
    businessType: BusinessType;
    unit: string;
    price: number;
    unitCost: number;
    volume: number;
    capacity: number;
    capital: number;
    allocation: CapitalAllocation;
    rent: number;
    labor: number;
    utilities: number;
    transport: number;
    marketing: number;
  }> = [
    {
      id: 'cafe',
      label: t('builder.templates.cafe'),
      icon: Coffee,
      industry: 'Specialty Coffee',
      businessType: 'Physical',
      unit: t('common.units.cup'),
      price: 68,
      unitCost: 22,
      volume: 680,
      capacity: 950,
      capital: 50000,
      allocation: {
        equipment: 18000,
        rawMaterials: 6000,
        setupCosts: 10500,
        operations: 5000,
        marketing: 2500,
        emergencyReserve: 4500,
      },
      rent: 6000,
      labor: 6500,
      utilities: 1400,
      transport: 800,
      marketing: 2500,
    },
    {
      id: 'restaurant',
      label: t('builder.templates.restaurant'),
      icon: UtensilsCrossed,
      industry: 'Food & Hospitality',
      businessType: 'Hybrid',
      unit: t('common.units.meal'),
      price: 145,
      unitCost: 62,
      volume: 420,
      capacity: 600,
      capital: 75000,
      allocation: {
        equipment: 28000,
        rawMaterials: 11000,
        setupCosts: 12000,
        operations: 9000,
        marketing: 4000,
        emergencyReserve: 7000,
      },
      rent: 8500,
      labor: 9500,
      utilities: 2200,
      transport: 1500,
      marketing: 3500,
    },
    {
      id: 'retail',
      label: t('builder.templates.retail'),
      icon: ShoppingBag,
      industry: 'Specialty Retail',
      businessType: 'Physical',
      unit: t('common.units.unit'),
      price: 280,
      unitCost: 130,
      volume: 240,
      capacity: 360,
      capital: 65000,
      allocation: {
        equipment: 14000,
        rawMaterials: 22000,
        setupCosts: 9000,
        operations: 7000,
        marketing: 3500,
        emergencyReserve: 6000,
      },
      rent: 7000,
      labor: 6000,
      utilities: 1200,
      transport: 1100,
      marketing: 3000,
    },
    {
      id: 'fitness',
      label: t('builder.templates.fitness'),
      icon: Dumbbell,
      industry: 'Fitness & Wellness',
      businessType: 'Physical',
      unit: t('common.units.retainer'),
      price: 850,
      unitCost: 140,
      volume: 75,
      capacity: 110,
      capital: 85000,
      allocation: {
        equipment: 38000,
        rawMaterials: 3000,
        setupCosts: 14000,
        operations: 10000,
        marketing: 5000,
        emergencyReserve: 8500,
      },
      rent: 11000,
      labor: 9500,
      utilities: 2400,
      transport: 600,
      marketing: 4000,
    },
    {
      id: 'ecommerce',
      label: t('builder.templates.ecommerce'),
      icon: ShoppingCart,
      industry: 'E-Commerce & D2C',
      businessType: 'Online',
      unit: t('common.units.unit'),
      price: 340,
      unitCost: 155,
      volume: 220,
      capacity: 400,
      capital: 45000,
      allocation: {
        equipment: 6500,
        rawMaterials: 16500,
        setupCosts: 4500,
        operations: 5500,
        marketing: 6000,
        emergencyReserve: 4500,
      },
      rent: 1500,
      labor: 4500,
      utilities: 600,
      transport: 2800,
      marketing: 5500,
    },
    {
      id: 'workspace',
      label: t('builder.templates.workspace'),
      icon: Briefcase,
      industry: 'Creative & Advisory Services',
      businessType: 'Online',
      unit: t('common.units.retainer'),
      price: 6500,
      unitCost: 900,
      volume: 6,
      capacity: 10,
      capital: 30000,
      allocation: {
        equipment: 14000,
        rawMaterials: 1500,
        setupCosts: 2500,
        operations: 4000,
        marketing: 2500,
        emergencyReserve: 3500,
      },
      rent: 1500,
      labor: 4500,
      utilities: 600,
      transport: 600,
      marketing: 2000,
    },
  ];

  const pendingTemplate = pendingTemplateId
    ? quickTemplates.find((tpl) => tpl.id === pendingTemplateId) ?? null
    : null;

  const confirmApplyTemplate = () => {
    if (!pendingTemplate) return;
    const tpl = pendingTemplate;
    const now = new Date().toISOString();
    setSelectedTemplate(tpl.id);
    if (!industry.trim()) setIndustry(tpl.industry);
    setBusinessType(tpl.businessType);
    setUnitLabel(tpl.unit);

    const appliedKeys: TrackedFinancialFieldKey[] = [];

    if (estimateIncludeCapital) {
      setAvailableCapital(tpl.capital);
      setEquipment(tpl.allocation.equipment);
      setRawMaterialsCap(tpl.allocation.rawMaterials);
      setSetupCosts(tpl.allocation.setupCosts);
      setOperationsBuffer(tpl.allocation.operations);
      setLaunchMarketing(tpl.allocation.marketing);
      setEmergencyReserve(tpl.allocation.emergencyReserve);
      appliedKeys.push(
        'availableCapital',
        'cap.equipment',
        'cap.rawMaterials',
        'cap.setupCosts',
        'cap.operations',
        'cap.marketing',
        'cap.emergencyReserve'
      );
    }

    if (estimateIncludeOpEx) {
      setRentExpenses(tpl.rent);
      setLaborExpenses(tpl.labor);
      setUtilitiesExpenses(tpl.utilities);
      setTransportationExpenses(tpl.transport);
      setMonthlyMarketingBudget(tpl.marketing);
      setUnitRawMaterialCost(tpl.unitCost);
      setTaxRatePct(defaultTaxRatePct || 14);
      appliedKeys.push(
        'var.rentExpenses',
        'var.laborExpenses',
        'var.utilitiesExpenses',
        'var.transportationExpenses',
        'var.monthlyMarketingBudget',
        'var.unitRawMaterialCost',
        'var.taxRatePct'
      );
    }

    if (estimateIncludePricing) {
      setSellingPrice(tpl.price);
      setMonthlySalesVolume(tpl.volume);
      setProductionCapacity(tpl.capacity);
      setEmployeeCount(2);
      setDemandGrowthRatePct(3);
      appliedKeys.push(
        'var.sellingPrice',
        'var.monthlySalesVolume',
        'var.productionCapacity',
        'var.employeeCount',
        'var.demandGrowthRatePct'
      );
    }

    setProvenance((prev) => {
      const next = { ...prev };
      for (const fk of appliedKeys) {
        next[fk] = makeFieldRecord(
          'confirmed_assumption',
          'guided_estimate',
          now,
          `Confirmed heuristic estimation (${tpl.label})`
        );
      }
      return next;
    });
    setPendingTemplateId(null);
  };

  const renderTrackedNumberField = (params: {
    id: string;
    label: string;
    fieldKey: TrackedFinancialFieldKey;
    value: number;
    setter: (n: number) => void;
    min?: number;
    max?: number;
    step?: number;
    className?: string;
    wrapperClassName?: string;
  }) => {
    const rec = provenance[params.fieldKey];
    const cls = rec?.classification ?? 'missing';
    const isMissing = cls === 'missing';
    return (
      <div className={`space-y-1.5 ${params.wrapperClassName ?? ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <label
            htmlFor={params.id}
            className="text-xs font-medium text-[var(--color-text-secondary)]"
          >
            {params.label}
          </label>
          <div className="inline-flex items-center gap-1">
            {cls === 'unverified_assumption' && (
              <StatusBadge tone="warning" className="text-[10px] py-0 px-1.5">
                {t('common.provenance.unverifiedAssumption')}
              </StatusBadge>
            )}
            <button
              type="button"
              onClick={() => setFieldClassification(params.fieldKey, 'actual')}
              disabled={isMissing}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                cls === 'actual'
                  ? 'bg-[var(--color-positive-subtle)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                  : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {t('common.provenance.markActual')}
            </button>
            <button
              type="button"
              onClick={() => setFieldClassification(params.fieldKey, 'confirmed_assumption')}
              disabled={isMissing}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                cls === 'confirmed_assumption'
                  ? 'bg-[var(--color-analytical-subtle)] text-[var(--color-analytical)] border-[var(--color-analytical-border)]'
                  : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {t('common.provenance.markAssumption')}
            </button>
            {!isMissing && (
              <button
                type="button"
                onClick={() =>
                  setFieldClassification(params.fieldKey, 'missing', params.setter)
                }
                className="px-1.5 py-0.5 rounded text-[10px] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
              >
                {t('common.provenance.clearField')}
              </button>
            )}
          </div>
        </div>
        <InputField
          id={params.id}
          type="number"
          min={params.min ?? 0}
          max={params.max}
          step={params.step ?? 1}
          value={isMissing ? '' : params.value}
          placeholder={t('common.provenance.missing')}
          onChange={(e) =>
            handleNumericInputChange(params.fieldKey, e.target.value, params.setter, {
              min: params.min ?? 0,
              max: params.max,
            })
          }
          className={`font-mono-num ${params.className ?? ''}`}
        />
      </div>
    );
  };

  const handleOpenTemplatePreview = (tpl: (typeof quickTemplates)[number]) => {
    setEstimateIncludeCapital(true);
    setEstimateIncludeOpEx(true);
    setEstimateIncludePricing(true);
    setPendingTemplateId(tpl.id);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('builder.breadcrumb')}
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {t('builder.stepCounter', {
                current: step + 1,
                total: steps.length,
                pct: progressPct,
              })}
            </span>
            {initialDraft && (
              <StatusBadge tone="accent">{t('builder.seededBadge')}</StatusBadge>
            )}
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('builder.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {t('builder.subtitle')}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => onSaveDraft(buildPlanObject())}
          className="shrink-0 self-start lg:self-auto"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{t('builder.saveDraftNow')}</span>
        </Button>
      </header>

      {/* Numbered Luxury Stepper & Progress Bar */}
      <div className="space-y-3">
        <div
          aria-hidden="true"
          className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #E11D5B 0%, #FB719A 100%)',
            }}
          />
        </div>

        <nav
          aria-label={t('builder.stepsAria')}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
        >
          {steps.map((label, idx) => {
            const active = step === idx;
            const completed = idx < step;
            return (
              <button
                key={idx}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (idx <= step || validateStep(idx)) setStep(idx);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-xs font-medium text-start flex items-center gap-2.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--color-accent-soft)] ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-[#E11D5B]/25 to-transparent text-[var(--color-text-primary)] font-semibold shadow-[0_6px_18px_-8px_rgba(225,29,91,0.45)]'
                    : completed
                      ? 'border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] text-[var(--color-positive)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-primary)]/80 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-interactive)]'
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0 ${
                    active
                      ? 'nexora-rose-cta text-white'
                      : completed
                        ? 'bg-[var(--color-positive)] text-white'
                        : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border border-[var(--color-border-interactive)]'
                  }`}
                >
                  {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span className="truncate">{label.replace(/^\d+\.\s*/, '')}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main 8 / 4 Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Step Form Card */}
        <LedgerCard className="lg:col-span-8 p-5 sm:p-6 space-y-6">
          {step === 0 && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-[var(--color-border)]">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('builder.step1Title')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('builder.step1Sub')}
                </p>
              </div>

              {previewFin.completeness.hasUnverifiedAssumptions && (
                <UnverifiedReviewBanner
                  completeness={previewFin.completeness}
                  isDemo={initialDraft?.isHypotheticalDemo}
                  onConfirmAllAssumptions={() =>
                    setProvenance((prev) =>
                      confirmFieldsInProvenance(prev, ALL_TRACKED_FIELD_KEYS, 'confirmed_assumption')
                    )
                  }
                  onVerifyAllActual={() =>
                    setProvenance((prev) =>
                      confirmFieldsInProvenance(prev, ALL_TRACKED_FIELD_KEYS, 'actual')
                    )
                  }
                />
              )}

              {!initialDraft && previewFin.completeness.overallStatus === 'empty' && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/70 px-3.5 py-2.5 text-xs text-[var(--color-text-secondary)]">
                  {t('builder.blankPersonalHint')}
                </div>
              )}

              {/* Optional Guided Estimation Workflow */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    {t('builder.quickTemplatesTitle')}
                  </span>
                  {selectedTemplate && (
                    <StatusBadge tone="analytical">
                      {t('builder.templateApplied', {
                        name:
                          quickTemplates.find((tpl) => tpl.id === selectedTemplate)?.label ??
                          selectedTemplate,
                      })}
                    </StatusBadge>
                  )}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {t('builder.quickTemplatesHelper')}
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {quickTemplates.map((tpl) => {
                    const Icon = tpl.icon;
                    const active = selectedTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleOpenTemplatePreview(tpl)}
                        className={`flex flex-col items-center justify-center gap-1.5 min-h-[72px] p-2.5 rounded-[var(--radius-md)] border text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--color-accent-soft)] bg-[var(--color-accent-subtle)] text-[var(--color-text-primary)] shadow-[0_6px_18px_-8px_rgba(225,29,91,0.5)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-secondary)]/70 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-interactive)] hover:bg-[var(--color-surface-hover)]/60'
                        }`}
                      >
                        <span
                          className={`h-8 w-8 rounded-[var(--radius-sm)] flex items-center justify-center ${
                            active
                              ? 'nexora-rose-cta text-white'
                              : 'bg-[var(--color-surface-primary)] border border-[var(--color-border-interactive)] text-[var(--color-accent-soft)]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="truncate max-w-full text-[11px]">{tpl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-name"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.nameLabel')}
                  </label>
                  <InputField
                    id="bb-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-industry"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.industryLabel')}
                  </label>
                  <InputField
                    id="bb-industry"
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-type"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.typeLabel')}
                  </label>
                  <SelectField
                    id="bb-type"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                  >
                    <option value="Online">{translateBusinessType('Online', t)}</option>
                    <option value="Physical">{translateBusinessType('Physical', t)}</option>
                    <option value="Hybrid">{translateBusinessType('Hybrid', t)}</option>
                  </SelectField>
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-stage"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('common.onboarding.businessStageLabel')}
                  </label>
                  <SelectField
                    id="bb-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value as BusinessStage)}
                  >
                    {SYSTEM_BUSINESS_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {t(`common.enums.businessStage.${st}`)}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-unit"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.unitLabel')}
                  </label>
                  <InputField
                    id="bb-unit"
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-products"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.productsLabel')}
                  </label>
                  <InputField
                    id="bb-products"
                    type="text"
                    value={productsOrServices}
                    onChange={(e) => setProductsOrServices(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-customer"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.customerLabel')}
                  </label>
                  <InputField
                    id="bb-customer"
                    type="text"
                    value={targetCustomer}
                    onChange={(e) => setTargetCustomer(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-summary"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.summaryLabel')}
                  </label>
                  <textarea
                    id="bb-summary"
                    rows={3}
                    value={conceptSummary}
                    onChange={(e) => setConceptSummary(e.target.value)}
                    className="w-full rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)] transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-[var(--color-border)]">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('builder.step2Title')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('builder.step2Sub')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderTrackedNumberField({
                  id: 'bb-capacity',
                  label: t('builder.capacityLabel', { unit: localizedUnit }),
                  fieldKey: 'var.productionCapacity',
                  value: productionCapacity,
                  setter: setProductionCapacity,
                  min: 1,
                })}
                {renderTrackedNumberField({
                  id: 'bb-staff',
                  label: t('builder.staffLabel'),
                  fieldKey: 'var.employeeCount',
                  value: employeeCount,
                  setter: setEmployeeCount,
                  min: 1,
                })}
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-supplier"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.supplierLabel')}
                  </label>
                  <InputField
                    id="bb-supplier"
                    type="text"
                    value={supplierInfo}
                    onChange={(e) => setSupplierInfo(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-schedule"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.scheduleLabel')}
                  </label>
                  <InputField
                    id="bb-schedule"
                    type="text"
                    value={operatingSchedule}
                    onChange={(e) => setOperatingSchedule(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-location"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.locationLabel')}
                  </label>
                  <InputField
                    id="bb-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-dist"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.distLabel')}
                  </label>
                  <InputField
                    id="bb-dist"
                    type="text"
                    value={distributionModel}
                    onChange={(e) => setDistributionModel(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
                  <div>
                    <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                      {t('builder.step3CapTitle')}
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                      {t('builder.step3CapSub')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={markUnfilledCapitalZero}>
                      <span>{t('builder.markUnusedZeroBtn')}</span>
                    </Button>
                    <StatusBadge
                      tone={
                        !previewFin.completeness.canComputeCapital
                          ? 'neutral'
                          : previewFin.remainingCapital >= 0
                            ? 'positive'
                            : 'danger'
                      }
                      className="font-mono-num"
                    >
                      {previewFin.completeness.canComputeCapital
                        ? t('builder.bufferBadge', {
                            amount: formatEGP(previewFin.remainingCapital, true),
                          })
                        : t('common.provenance.incompleteShort')}
                    </StatusBadge>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {renderTrackedNumberField({
                    id: 'bb-cap-avail',
                    label: t('builder.startingCapLabel', { currency: currencyCode }),
                    fieldKey: 'availableCapital',
                    value: availableCapital,
                    setter: setAvailableCapital,
                    step: 1000,
                    wrapperClassName: 'sm:col-span-2 lg:col-span-3',
                    className: 'sm:max-w-xs',
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-equip',
                    label: t('builder.equipCostLabel', { currency: currencyCode }),
                    fieldKey: 'cap.equipment',
                    value: equipment,
                    setter: setEquipment,
                    step: 500,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-raw',
                    label: t('builder.rawCapLabel', { currency: currencyCode }),
                    fieldKey: 'cap.rawMaterials',
                    value: rawMaterialsCap,
                    setter: setRawMaterialsCap,
                    step: 500,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-setup',
                    label: t('builder.setupCostLabel', { currency: currencyCode }),
                    fieldKey: 'cap.setupCosts',
                    value: setupCosts,
                    setter: setSetupCosts,
                    step: 500,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-ops',
                    label: t('builder.opsBufferLabel', { currency: currencyCode }),
                    fieldKey: 'cap.operations',
                    value: operationsBuffer,
                    setter: setOperationsBuffer,
                    step: 500,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-mkt',
                    label: t('builder.launchMktLabel', { currency: currencyCode }),
                    fieldKey: 'cap.marketing',
                    value: launchMarketing,
                    setter: setLaunchMarketing,
                    step: 500,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-cap-res',
                    label: t('builder.reserveLabel', { currency: currencyCode }),
                    fieldKey: 'cap.emergencyReserve',
                    value: emergencyReserve,
                    setter: setEmergencyReserve,
                    step: 500,
                  })}
                </div>
              </div>

              <div className="pt-5 border-t border-[var(--color-border)] space-y-4">
                <h3 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('builder.step3OpTitle')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {renderTrackedNumberField({
                    id: 'bb-rent',
                    label: t('builder.rentLabel', { currency: currencyCode }),
                    fieldKey: 'var.rentExpenses',
                    value: rentExpenses,
                    setter: setRentExpenses,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-labor',
                    label: t('builder.laborLabel', { currency: currencyCode }),
                    fieldKey: 'var.laborExpenses',
                    value: laborExpenses,
                    setter: setLaborExpenses,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-mkt',
                    label: t('builder.mktMonthlyLabel', { currency: currencyCode }),
                    fieldKey: 'var.monthlyMarketingBudget',
                    value: monthlyMarketingBudget,
                    setter: setMonthlyMarketingBudget,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-util',
                    label: t('builder.utilLabel', { currency: currencyCode }),
                    fieldKey: 'var.utilitiesExpenses',
                    value: utilitiesExpenses,
                    setter: setUtilitiesExpenses,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-trans',
                    label: t('builder.transLabel', { currency: currencyCode }),
                    fieldKey: 'var.transportationExpenses',
                    value: transportationExpenses,
                    setter: setTransportationExpenses,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-unitcost',
                    label: t('builder.unitCostLabel', { unit: localizedUnit, currency: currencyCode }),
                    fieldKey: 'var.unitRawMaterialCost',
                    value: unitRawMaterialCost,
                    setter: setUnitRawMaterialCost,
                    step: 0.5,
                  })}
                  {renderTrackedNumberField({
                    id: 'bb-taxrate',
                    label: t('common.onboarding.taxRateLabel'),
                    fieldKey: 'var.taxRatePct',
                    value: taxRatePct,
                    setter: setTaxRatePct,
                    min: 0,
                    max: 45,
                    step: 0.5,
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-[var(--color-border)]">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  {t('builder.step4Title')}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('builder.step4Sub')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderTrackedNumberField({
                  id: 'bb-price',
                  label: t('builder.sellingPriceLabel', { unit: localizedUnit, currency: currencyCode }),
                  fieldKey: 'var.sellingPrice',
                  value: sellingPrice,
                  setter: setSellingPrice,
                })}
                {renderTrackedNumberField({
                  id: 'bb-volume',
                  label: t('builder.volumeLabel', { unit: localizedUnit }),
                  fieldKey: 'var.monthlySalesVolume',
                  value: monthlySalesVolume,
                  setter: setMonthlySalesVolume,
                  step: 10,
                })}
                {renderTrackedNumberField({
                  id: 'bb-growth',
                  label: t('builder.growthLabel'),
                  fieldKey: 'var.demandGrowthRatePct',
                  value: demandGrowthRatePct,
                  setter: setDemandGrowthRatePct,
                  min: -10,
                  max: 25,
                  step: 0.5,
                })}
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-streams"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('builder.streamsLabel')}
                  </label>
                  <InputField
                    id="bb-streams"
                    type="text"
                    value={revenueStreams}
                    onChange={(e) => setRevenueStreams(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-positive)]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t('builder.step5Ready')}</span>
                </div>
                <StatusBadge tone="neutral">
                  {t('builder.modelTypeBadge', {
                    type: translateBusinessType(businessType, t),
                  })}
                </StatusBadge>
              </div>

              {previewFin.completeness.overallStatus !== 'complete' && (
                <IncompleteFinancialsCard
                  missingFields={previewFin.completeness.missingFields}
                  providedCount={previewFin.completeness.providedRequiredCount}
                  totalCount={previewFin.completeness.totalRequiredCount}
                />
              )}

              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="nexora-label">{t('builder.startupOutlay')}</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
                    {previewFin.completeness.canComputeCapital
                      ? formatEGP(previewFin.totalStartupCost)
                      : t('common.provenance.incompleteShort')}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {previewFin.completeness.canComputeCapital
                      ? t('builder.bufferLine', {
                          amount: formatEGP(previewFin.remainingCapital),
                        })
                      : t('common.provenance.missing')}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">{t('builder.projectedRevenue')}</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-analytical)]">
                    {previewFin.completeness.canComputeRevenue
                      ? formatEGP(previewFin.monthlyRevenue)
                      : t('common.provenance.incompleteShort')}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">{t('builder.projectedNetProfit')}</p>
                  <p
                    className={`mt-1 text-base font-bold font-mono-num ${
                      !previewFin.completeness.canComputeFullProfitability
                        ? 'text-[var(--color-text-muted)]'
                        : previewFin.netProfit >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {previewFin.completeness.canComputeFullProfitability
                      ? formatEGP(previewFin.netProfit, true)
                      : t('common.provenance.incompleteShort')}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {previewFin.completeness.canComputeFullProfitability
                      ? t('builder.marginLine', {
                          pct: formatPercent(previewFin.profitMarginPct),
                        })
                      : t('common.provenance.missing')}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">{t('builder.breakEvenPoint')}</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
                    {!previewFin.completeness.canComputeFullProfitability
                      ? t('common.provenance.incompleteShort')
                      : previewFin.breakEvenUnits !== null
                        ? t('builder.breakEvenVal', {
                            count: previewFin.breakEvenUnits,
                            unit: localizedUnit,
                          })
                        : t('common.units.unviable')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                <div className="space-y-1">
                  <p className="nexora-label">{t('builder.ventureFootprint')}</p>
                  <p className="text-[var(--color-text-primary)] font-medium">
                    {name} · {industry}
                  </p>
                  <p className="text-[var(--color-text-secondary)]">
                    {location} · {operatingSchedule}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="nexora-label">{t('builder.opsDist')}</p>
                  <p className="text-[var(--color-text-primary)] font-medium">
                    {t('builder.opsDistLine', {
                      cap: formatInteger(productionCapacity),
                      unit: localizedUnit,
                      staff: t('common.units.staffCount', { count: employeeCount }),
                    })}
                  </p>
                  <p className="text-[var(--color-text-secondary)]">{distributionModel}</p>
                </div>
              </div>
            </div>
          )}

          {validationError && (
            <ErrorBanner title={t('builder.validationTitle')} message={validationError} />
          )}

          {/* Wizard Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-border)]">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => onSaveDraft(buildPlanObject())}>
                <Save className="h-3.5 w-3.5" />
                <span>{t('builder.saveDraft')}</span>
              </Button>
              {step > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <DirectionalChevron direction="prev" className="h-3.5 w-3.5" />
                  <span>{t('builder.previousStep')}</span>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {step < 4 ? (
                <Button variant="primary" size="sm" onClick={() => validateStep(step + 1)}>
                  <span>{t('builder.continueBtn')}</span>
                  <DirectionalChevron direction="next" className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onGenerateAndLaunch(buildPlanObject(), false)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    <span>{t('builder.generateModel')}</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onGenerateAndLaunch(buildPlanObject(), true)}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    <span>{t('builder.launchDigitalTwin')}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </LedgerCard>

        {/* Live Telemetry Rail */}
        <LedgerCard variant="inset" className="lg:col-span-4 p-5 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div className="min-w-0">
              <p className="nexora-label">{t('builder.livePreview')}</p>
              <h3 className="nexora-card-title text-[var(--color-text-primary)] truncate mt-0.5">
                {name.trim() || t('builder.defaults.untitled')}
              </h3>
            </div>
            <DataOriginBadge
              origin={previewFin.completeness.dataOrigin}
              isDemo={initialDraft?.isHypotheticalDemo}
              className="shrink-0"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">{t('builder.monthlyRevenue')}</span>
              <span className="font-mono-num font-semibold text-[var(--color-analytical)]">
                {previewFin.completeness.canComputeRevenue
                  ? formatEGP(previewFin.monthlyRevenue)
                  : t('common.provenance.incompleteShort')}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">{t('builder.netProfit')}</span>
              <span
                className={`font-mono-num font-semibold ${
                  !previewFin.completeness.canComputeFullProfitability
                    ? 'text-[var(--color-text-muted)]'
                    : previewFin.netProfit >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                }`}
              >
                {previewFin.completeness.canComputeFullProfitability
                  ? `${formatEGP(previewFin.netProfit, true)} (${formatPercent(previewFin.profitMarginPct)})`
                  : t('common.provenance.incompleteShort')}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">{t('builder.startupOutlay')}</span>
              <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {previewFin.completeness.canComputeCapital
                  ? formatEGP(previewFin.totalStartupCost)
                  : t('common.provenance.incompleteShort')}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">
                {t('builder.unallocatedBuffer')}
              </span>
              <span
                className={`font-mono-num font-semibold ${
                  !previewFin.completeness.canComputeCapital
                    ? 'text-[var(--color-text-muted)]'
                    : previewFin.remainingCapital >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-danger)]'
                }`}
              >
                {previewFin.completeness.canComputeCapital
                  ? formatEGP(previewFin.remainingCapital, true)
                  : t('common.provenance.incompleteShort')}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">{t('financials.breakEvenVolume')}</span>
              <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {!previewFin.completeness.canComputeFullProfitability
                  ? t('common.provenance.incompleteShort')
                  : previewFin.breakEvenUnits !== null
                    ? t('builder.breakEvenVal', {
                        count: previewFin.breakEvenUnits,
                        unit: localizedUnit,
                      })
                    : t('common.units.unviable')}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
            {t('common.provenance.completenessBadge', {
              provided: previewFin.completeness.providedRequiredCount,
              total: previewFin.completeness.totalRequiredCount,
            })}{' '}
            ·{' '}
            {previewFin.completeness.canComputeFullProfitability
              ? t('builder.engineFootnote', { rate: taxRatePct })
              : t('common.provenance.incompleteBody')}
          </p>
        </LedgerCard>
      </div>

      {/* Guided Estimation Confirmation Modal */}
      {pendingTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[var(--z-modal)] bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
        >
          <LedgerCard variant="elevated" className="w-full max-w-lg p-6 space-y-4">
            <div className="space-y-1.5">
              <StatusBadge tone="analytical">{t('common.provenance.confirmedAssumption')}</StatusBadge>
              <h3 className="nexora-card-title text-[var(--color-text-primary)]">
                {t('builder.estimateModalTitle', { name: pendingTemplate.label })}
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {t('builder.estimateModalDesc')}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-start gap-2.5 p-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={estimateIncludeCapital}
                  onChange={(e) => setEstimateIncludeCapital(e.target.checked)}
                  className="mt-0.5 accent-[#E11D5B]"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    {t('builder.step3CapTitle')} ({formatEGP(pendingTemplate.capital)})
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {t('common.capitalLabels.equipment')}: {formatEGP(pendingTemplate.allocation.equipment)} ·{' '}
                    {t('common.capitalLabels.emergencyReserve')}: {formatEGP(pendingTemplate.allocation.emergencyReserve)}
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={estimateIncludeOpEx}
                  onChange={(e) => setEstimateIncludeOpEx(e.target.checked)}
                  className="mt-0.5 accent-[#E11D5B]"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    {t('builder.step3OpTitle')}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {t('financials.opRent')}: {formatEGP(pendingTemplate.rent)} ·{' '}
                    {t('financials.opLabor')}: {formatEGP(pendingTemplate.labor)} ·{' '}
                    {pendingTemplate.unitCost} {currencyCode}/{pendingTemplate.unit}
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={estimateIncludePricing}
                  onChange={(e) => setEstimateIncludePricing(e.target.checked)}
                  className="mt-0.5 accent-[#E11D5B]"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    {t('builder.step4Title')}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    {pendingTemplate.price} {currencyCode}/{pendingTemplate.unit} ·{' '}
                    {pendingTemplate.volume}/{pendingTemplate.capacity} {pendingTemplate.unit}
                  </p>
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <Button variant="ghost" size="sm" onClick={() => setPendingTemplateId(null)}>
                <span>{t('builder.estimateCancel')}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!estimateIncludeCapital && !estimateIncludeOpEx && !estimateIncludePricing}
                onClick={confirmApplyTemplate}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t('builder.estimateConfirmApply')}</span>
              </Button>
            </div>
          </LedgerCard>
        </div>
      )}
    </div>
  );
};
