import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Save,
  Sparkles,
  Check,
} from 'lucide-react';
import type {
  BusinessPlan,
  BusinessType,
  CapitalAllocation,
  OperatingVariables,
} from '../../types/nexora';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';
import {
  Button,
  ErrorBanner,
  InputField,
  LedgerCard,
  SelectField,
  StatusBadge,
  type StatusTone,
} from '../common/UiPrimitives';

interface BusinessBuilderViewProps {
  initialDraft: Partial<BusinessPlan> | null;
  defaultLocation: string;
  defaultTaxRatePct: number;
  onSaveDraft: (plan: BusinessPlan) => void;
  onGenerateAndLaunch: (plan: BusinessPlan, launchSimulator: boolean) => void;
}

const STEPS = [
  '1. Business Identity',
  '2. Operations',
  '3. Financial Setup',
  '4. Revenue Model',
  '5. Review & Generate',
];

export const BusinessBuilderView: React.FC<BusinessBuilderViewProps> = ({
  initialDraft,
  defaultLocation,
  defaultTaxRatePct,
  onSaveDraft,
  onGenerateAndLaunch,
}) => {
  const [step, setStep] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const draftIdRef = useRef<string | null>(initialDraft?.id ?? null);

  const [name, setName] = useState(initialDraft?.name ?? 'New Urban Venture');
  const [industry, setIndustry] = useState(initialDraft?.industry ?? 'Specialty Retail');
  const [businessType, setBusinessType] = useState<BusinessType>(
    initialDraft?.businessType ?? 'Hybrid'
  );
  const [location, setLocation] = useState(initialDraft?.location ?? defaultLocation);
  const [unitLabel, setUnitLabel] = useState(initialDraft?.unitLabel ?? 'unit');
  const [productsOrServices, setProductsOrServices] = useState(
    initialDraft?.operationsMeta?.productsOrServices ?? 'Signature consumer products & curated bundles'
  );
  const [targetCustomer, setTargetCustomer] = useState(
    initialDraft?.operationsMeta?.targetCustomer ?? 'Young professionals and neighborhood households'
  );
  const [conceptSummary, setConceptSummary] = useState(
    initialDraft?.conceptSummary ??
      'Lean venture model focused on high repeat retention and controlled fixed overhead.'
  );

  // Step 2: Operations
  const [productionCapacity, setProductionCapacity] = useState(
    initialDraft?.baselineVariables?.productionCapacity ?? 800
  );
  const [employeeCount, setEmployeeCount] = useState(
    initialDraft?.baselineVariables?.employeeCount ?? 2
  );
  const [supplierInfo, setSupplierInfo] = useState(
    initialDraft?.operationsMeta?.supplierInfo ?? 'Primary local wholesale distributor + backup vendor'
  );
  const [operatingSchedule, setOperatingSchedule] = useState(
    initialDraft?.operationsMeta?.operatingSchedule ?? '6 days/week · 9:00 AM – 9:00 PM'
  );
  const [distributionModel, setDistributionModel] = useState(
    initialDraft?.operationsMeta?.distributionModel ?? 'Direct storefront + local courier delivery'
  );

  // Step 3: Financial Setup
  const [availableCapital, setAvailableCapital] = useState(
    initialDraft?.availableCapital ?? 60000
  );
  const [equipment, setEquipment] = useState(
    initialDraft?.capitalAllocation?.equipment ?? 20000
  );
  const [rawMaterialsCap, setRawMaterialsCap] = useState(
    initialDraft?.capitalAllocation?.rawMaterials ?? 8000
  );
  const [setupCosts, setSetupCosts] = useState(
    initialDraft?.capitalAllocation?.setupCosts ?? 8000
  );
  const [operationsBuffer, setOperationsBuffer] = useState(
    initialDraft?.capitalAllocation?.operations ?? 7000
  );
  const [launchMarketing, setLaunchMarketing] = useState(
    initialDraft?.capitalAllocation?.marketing ?? 3000
  );
  const [emergencyReserve, setEmergencyReserve] = useState(
    initialDraft?.capitalAllocation?.emergencyReserve ?? 6000
  );

  const [rentExpenses, setRentExpenses] = useState(
    initialDraft?.baselineVariables?.rentExpenses ?? 6000
  );
  const [laborExpenses, setLaborExpenses] = useState(
    initialDraft?.baselineVariables?.laborExpenses ?? 7000
  );
  const [utilitiesExpenses, setUtilitiesExpenses] = useState(
    initialDraft?.baselineVariables?.utilitiesExpenses ?? 1400
  );
  const [transportationExpenses, setTransportationExpenses] = useState(
    initialDraft?.baselineVariables?.transportationExpenses ?? 900
  );
  const [monthlyMarketingBudget, setMonthlyMarketingBudget] = useState(
    initialDraft?.baselineVariables?.monthlyMarketingBudget ?? 2500
  );
  const [unitRawMaterialCost, setUnitRawMaterialCost] = useState(
    initialDraft?.baselineVariables?.unitRawMaterialCost ?? 35
  );

  // Step 4: Revenue Model
  const [sellingPrice, setSellingPrice] = useState(
    initialDraft?.baselineVariables?.sellingPrice ?? 95
  );
  const [monthlySalesVolume, setMonthlySalesVolume] = useState(
    initialDraft?.baselineVariables?.monthlySalesVolume ?? 500
  );
  const [revenueStreams, setRevenueStreams] = useState(
    initialDraft?.operationsMeta?.revenueStreams ??
      'Single-item sales, bundle packs, monthly subscriptions'
  );
  const [demandGrowthRatePct, setDemandGrowthRatePct] = useState(
    initialDraft?.baselineVariables?.demandGrowthRatePct ?? 3
  );

  useEffect(() => {
    if (initialDraft) {
      draftIdRef.current = initialDraft.id ?? null;
      if (initialDraft.name) setName(initialDraft.name);
      if (initialDraft.industry) setIndustry(initialDraft.industry);
      if (initialDraft.businessType) setBusinessType(initialDraft.businessType);
      if (initialDraft.location) setLocation(initialDraft.location);
      if (initialDraft.unitLabel) setUnitLabel(initialDraft.unitLabel);
      if (initialDraft.conceptSummary) setConceptSummary(initialDraft.conceptSummary);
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
      if (initialDraft.availableCapital) setAvailableCapital(initialDraft.availableCapital);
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
      }
      setStep(0);
    }
  }, [initialDraft]);

  const capitalAllocation: CapitalAllocation = {
    equipment,
    rawMaterials: rawMaterialsCap,
    setupCosts,
    operations: operationsBuffer,
    marketing: launchMarketing,
    emergencyReserve,
  };

  const baselineVariables: OperatingVariables = {
    sellingPrice,
    discountPct: 0,
    avgTransactionValue: sellingPrice,
    expectedCustomers: Math.round(monthlySalesVolume * 0.7),
    monthlySalesVolume,
    customerRetentionPct: 65,
    demandGrowthRatePct,
    unitRawMaterialCost,
    supplierPriceChangePct: 0,
    laborExpenses,
    rentExpenses,
    utilitiesExpenses,
    transportationExpenses,
    monthlyMarketingBudget,
    taxRatePct: defaultTaxRatePct,
    productionCapacity,
    operationalEfficiencyPct: 95,
    employeeCount,
    productionWastePct: 2,
    inventoryBufferDays: 14,
    adConversionRatePct: 3.0,
    customerAcquisitionCost: 45,
    digitalChannelSharePct: businessType === 'Online' ? 100 : 50,
  };

  const previewFin = calculateFinancials(
    availableCapital,
    capitalAllocation,
    baselineVariables
  );

  const buildPlanObject = (): BusinessPlan => {
    const id = draftIdRef.current ?? (draftIdRef.current = `plan-${Date.now()}`);
    return {
      id,
      name: name.trim() || 'Untitled Venture',
      industry: industry.trim() || 'General Commerce',
      sector: industry.trim() || 'General Commerce',
      businessType,
      location: location.trim() || defaultLocation,
      conceptSummary: conceptSummary.trim(),
      unitLabel: unitLabel.trim() || 'unit',
      availableCapital,
      isHypotheticalDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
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
      savedScenarios: [
        {
          id: `scen-base-${Date.now()}`,
          name: `BASELINE — ${name.trim() || 'New Venture'}`,
          mode: 'baseline',
          createdAt: new Date().toISOString(),
          notes: 'Generated from Business Builder Wizard.',
          variables: baselineVariables,
          financials: previewFin,
        },
      ],
    };
  };

  const validateStep = (targetStep: number): boolean => {
    setValidationError(null);
    for (let s = step; s < targetStep; s += 1) {
      if (s === 0 && (!name.trim() || !industry.trim())) {
        setStep(0);
        setValidationError('Please enter a business name and industry.');
        return false;
      }
      if (s === 1 && productionCapacity < 1) {
        setStep(1);
        setValidationError('Production capacity must be at least 1 unit/month.');
        return false;
      }
      if (s === 2 && availableCapital < 1000) {
        setStep(2);
        setValidationError('Starting capital must be at least EGP 1,000.');
        return false;
      }
      if (s === 3 && sellingPrice <= 0) {
        setStep(3);
        setValidationError('Selling price must be greater than zero.');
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

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              Venture Architect
            </span>
            <span>/</span>
            <span className="font-mono-num">
              Step {step + 1} of {STEPS.length} ({progressPct}%)
            </span>
            {initialDraft && <StatusBadge tone="accent">Seeded from Opportunity</StatusBadge>}
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Guided Business Builder
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Construct a full venture blueprint in five structured steps with real-time unit
            economics preview, then test it inside the Digital Twin Simulator.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => onSaveDraft(buildPlanObject())}
          className="shrink-0 self-start lg:self-auto"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Draft Now</span>
        </Button>
      </header>

      {/* Progress & Step Navigation */}
      <div className="space-y-2.5">
        <div
          aria-hidden="true"
          className="h-1 w-full rounded-full bg-[var(--color-surface-secondary)] overflow-hidden"
        >
          <div
            className="h-full bg-[var(--color-accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <nav
          aria-label="Business Builder steps"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
        >
          {STEPS.map((label, idx) => {
            const active = step === idx;
            const completed = idx < step;
            return (
              <button
                key={label}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (idx <= step || validateStep(idx)) setStep(idx);
                }}
                className={`min-h-[40px] px-3 py-2 rounded-[var(--radius-md)] border text-xs font-medium text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-subtle)] text-[var(--color-text-primary)] font-semibold'
                    : completed
                      ? 'border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] text-[var(--color-positive)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-primary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <span className="truncate">{label}</span>
                {completed && <Check className="h-3.5 w-3.5 shrink-0" />}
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
                  Core Identity & Market Positioning
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Define what the venture sells, its operating footprint, and its unit of measure.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-name"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Business Name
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
                    Industry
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
                    Business Model Type
                  </label>
                  <SelectField
                    id="bb-type"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                  >
                    <option value="Online">Online</option>
                    <option value="Physical">Physical</option>
                    <option value="Hybrid">Hybrid</option>
                  </SelectField>
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-unit"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Primary Unit Sold (e.g., cup, order, subscription)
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
                    Products or Services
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
                    Target Customer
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
                    Concept Summary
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
                  Capacity, Staffing & Supply Logistics
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Configure throughput limits, team size, vendors, and fulfillment geography.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-capacity"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Monthly Production Capacity ({unitLabel}s)
                  </label>
                  <InputField
                    id="bb-capacity"
                    type="number"
                    min={1}
                    value={productionCapacity}
                    onChange={(e) =>
                      setProductionCapacity(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-staff"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Number of Employees
                  </label>
                  <InputField
                    id="bb-staff"
                    type="number"
                    min={1}
                    value={employeeCount}
                    onChange={(e) => setEmployeeCount(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-num"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="bb-supplier"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Supplier Information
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
                    Operating Schedule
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
                    Operating Location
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
                    Distribution Model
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
                      Startup Capital & Allocation
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                      Allocate initial capital across equipment, inventory, setup, and buffer.
                    </p>
                  </div>
                  <StatusBadge
                    tone={previewFin.remainingCapital >= 0 ? 'positive' : 'danger'}
                    className="font-mono-num"
                  >
                    Buffer: {formatEGP(previewFin.remainingCapital, true)}
                  </StatusBadge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                    <label
                      htmlFor="bb-cap-avail"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Starting Capital (EGP)
                    </label>
                    <InputField
                      id="bb-cap-avail"
                      type="number"
                      min={0}
                      step={1000}
                      value={availableCapital}
                      onChange={(e) =>
                        setAvailableCapital(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num sm:max-w-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-equip"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Equipment Costs (EGP)
                    </label>
                    <InputField
                      id="bb-cap-equip"
                      type="number"
                      min={0}
                      step={500}
                      value={equipment}
                      onChange={(e) => setEquipment(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-raw"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Initial Raw Materials (EGP)
                    </label>
                    <InputField
                      id="bb-cap-raw"
                      type="number"
                      min={0}
                      step={500}
                      value={rawMaterialsCap}
                      onChange={(e) =>
                        setRawMaterialsCap(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-setup"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Setup & Other Costs (EGP)
                    </label>
                    <InputField
                      id="bb-cap-setup"
                      type="number"
                      min={0}
                      step={500}
                      value={setupCosts}
                      onChange={(e) => setSetupCosts(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-ops"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Operations Buffer (EGP)
                    </label>
                    <InputField
                      id="bb-cap-ops"
                      type="number"
                      min={0}
                      step={500}
                      value={operationsBuffer}
                      onChange={(e) =>
                        setOperationsBuffer(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-mkt"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Launch Marketing (EGP)
                    </label>
                    <InputField
                      id="bb-cap-mkt"
                      type="number"
                      min={0}
                      step={500}
                      value={launchMarketing}
                      onChange={(e) =>
                        setLaunchMarketing(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-cap-res"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Emergency Reserve (EGP)
                    </label>
                    <InputField
                      id="bb-cap-res"
                      type="number"
                      min={0}
                      step={500}
                      value={emergencyReserve}
                      onChange={(e) =>
                        setEmergencyReserve(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[var(--color-border)] space-y-4">
                <h3 className="nexora-section-title text-[var(--color-text-primary)]">
                  Recurring Monthly & Unit Operating Costs
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-rent"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Monthly Rent (EGP)
                    </label>
                    <InputField
                      id="bb-rent"
                      type="number"
                      min={0}
                      value={rentExpenses}
                      onChange={(e) => setRentExpenses(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-labor"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Monthly Salaries / Labor (EGP)
                    </label>
                    <InputField
                      id="bb-labor"
                      type="number"
                      min={0}
                      value={laborExpenses}
                      onChange={(e) => setLaborExpenses(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-mkt"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Monthly Marketing (EGP)
                    </label>
                    <InputField
                      id="bb-mkt"
                      type="number"
                      min={0}
                      value={monthlyMarketingBudget}
                      onChange={(e) =>
                        setMonthlyMarketingBudget(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-util"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Utilities (EGP/mo)
                    </label>
                    <InputField
                      id="bb-util"
                      type="number"
                      min={0}
                      value={utilitiesExpenses}
                      onChange={(e) =>
                        setUtilitiesExpenses(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-trans"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Transport & Other (EGP/mo)
                    </label>
                    <InputField
                      id="bb-trans"
                      type="number"
                      min={0}
                      value={transportationExpenses}
                      onChange={(e) =>
                        setTransportationExpenses(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bb-unitcost"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Unit Raw Material Cost / {unitLabel} (EGP)
                    </label>
                    <InputField
                      id="bb-unitcost"
                      type="number"
                      min={0}
                      step={0.5}
                      value={unitRawMaterialCost}
                      onChange={(e) =>
                        setUnitRawMaterialCost(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-mono-num"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-[var(--color-border)]">
                <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                  Pricing & Demand Trajectory
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Set baseline unit economics, initial sales run-rate, and monthly growth rate.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-price"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Selling Price per {unitLabel} (EGP)
                  </label>
                  <InputField
                    id="bb-price"
                    type="number"
                    min={1}
                    step={1}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-volume"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Expected Monthly Sales Volume ({unitLabel}s)
                  </label>
                  <InputField
                    id="bb-volume"
                    type="number"
                    min={0}
                    step={10}
                    value={monthlySalesVolume}
                    onChange={(e) =>
                      setMonthlySalesVolume(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-growth"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Expected Monthly Growth Assumption (%)
                  </label>
                  <InputField
                    id="bb-growth"
                    type="number"
                    min={-10}
                    max={25}
                    step={0.5}
                    value={demandGrowthRatePct}
                    onChange={(e) => setDemandGrowthRatePct(Number(e.target.value) || 0)}
                    className="font-mono-num"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="bb-streams"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Revenue Streams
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
                  <span>Blueprint Ready — Final Executive Verification</span>
                </div>
                <StatusBadge tone="neutral">{businessType} Model</StatusBadge>
              </div>

              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="nexora-label">Startup Outlay</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
                    {formatEGP(previewFin.totalStartupCost)}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    Buffer: {formatEGP(previewFin.remainingCapital)}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">Projected Revenue</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-analytical)]">
                    {formatEGP(previewFin.monthlyRevenue)}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">Projected Net Profit</p>
                  <p
                    className={`mt-1 text-base font-bold font-mono-num ${
                      previewFin.netProfit >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {formatEGP(previewFin.netProfit, true)}
                  </p>
                  <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                    Margin: {formatPercent(previewFin.profitMarginPct)}
                  </p>
                </div>
                <div>
                  <p className="nexora-label">Break-Even Point</p>
                  <p className="mt-1 text-base font-bold font-mono-num text-[var(--color-text-primary)]">
                    {previewFin.breakEvenUnits !== null
                      ? `${previewFin.breakEvenUnits} ${unitLabel}s/mo`
                      : 'Unviable'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                <div className="space-y-1">
                  <p className="nexora-label">Venture & Footprint</p>
                  <p className="text-[var(--color-text-primary)] font-medium">
                    {name} · {industry}
                  </p>
                  <p className="text-[var(--color-text-secondary)]">
                    {location} · {operatingSchedule}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="nexora-label">Operations & Distribution</p>
                  <p className="text-[var(--color-text-primary)] font-medium">
                    Capacity {productionCapacity} {unitLabel}s/mo · {employeeCount} staff
                  </p>
                  <p className="text-[var(--color-text-secondary)]">{distributionModel}</p>
                </div>
              </div>
            </div>
          )}

          {validationError && <ErrorBanner title="Validation Required" message={validationError} />}

          {/* Wizard Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-border)]">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => onSaveDraft(buildPlanObject())}>
                <Save className="h-3.5 w-3.5" />
                <span>Save Draft</span>
              </Button>
              {step > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous Step</span>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {step < 4 ? (
                <Button variant="primary" size="sm" onClick={() => validateStep(step + 1)}>
                  <span>Continue</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onGenerateAndLaunch(buildPlanObject(), false)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    <span>Generate Business Model</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onGenerateAndLaunch(buildPlanObject(), true)}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    <span>Launch Digital Twin</span>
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
              <p className="nexora-label">Live Blueprint Preview</p>
              <h3 className="nexora-card-title text-[var(--color-text-primary)] truncate mt-0.5">
                {name.trim() || 'Untitled Venture'}
              </h3>
            </div>
            <StatusBadge tone={riskTone} className="font-mono-num shrink-0">
              Risk {previewFin.overallRiskScore}/100
            </StatusBadge>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">Monthly Revenue</span>
              <span className="font-mono-num font-semibold text-[var(--color-analytical)]">
                {formatEGP(previewFin.monthlyRevenue)}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">Net Profit</span>
              <span
                className={`font-mono-num font-semibold ${
                  previewFin.netProfit >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }`}
              >
                {formatEGP(previewFin.netProfit, true)} ({formatPercent(previewFin.profitMarginPct)})
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">Startup Outlay</span>
              <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {formatEGP(previewFin.totalStartupCost)}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">Unallocated Buffer</span>
              <span
                className={`font-mono-num font-semibold ${
                  previewFin.remainingCapital >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-danger)]'
                }`}
              >
                {formatEGP(previewFin.remainingCapital, true)}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-text-muted)]">Break-Even Volume</span>
              <span className="font-mono-num font-semibold text-[var(--color-text-primary)]">
                {previewFin.breakEvenUnits !== null
                  ? `${previewFin.breakEvenUnits} ${unitLabel}s/mo`
                  : 'Unviable'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
            Calculated live from step inputs using NEXORA&apos;s core financial engine ({defaultTaxRatePct}% default tax rate).
          </p>
        </LedgerCard>
      </div>
    </div>
  );
};
