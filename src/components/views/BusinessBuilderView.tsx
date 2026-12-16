import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Save,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import type {
  BusinessPlan,
  BusinessType,
  CapitalAllocation,
  OperatingVariables,
} from '../../types/nexora';
import { calculateFinancials, formatEGP, formatPercent } from '../../engine/financialEngine';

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
    initialDraft?.operationsMeta?.revenueStreams ?? 'Single-item sales, bundle packs, monthly subscriptions'
  );
  const [demandGrowthRatePct, setDemandGrowthRatePct] = useState(
    initialDraft?.baselineVariables?.demandGrowthRatePct ?? 3
  );

  useEffect(() => {
    if (initialDraft) {
      if (initialDraft.name) setName(initialDraft.name);
      if (initialDraft.industry) setIndustry(initialDraft.industry);
      if (initialDraft.businessType) setBusinessType(initialDraft.businessType);
      if (initialDraft.location) setLocation(initialDraft.location);
      if (initialDraft.unitLabel) setUnitLabel(initialDraft.unitLabel);
      if (initialDraft.conceptSummary) setConceptSummary(initialDraft.conceptSummary);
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
    const id = `plan-${Date.now()}`;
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
    if (step === 0 && (!name.trim() || !industry.trim())) {
      setValidationError('Please enter a business name and industry.');
      return false;
    }
    if (step === 1 && productionCapacity < 1) {
      setValidationError('Production capacity must be at least 1 unit/month.');
      return false;
    }
    if (step === 2 && availableCapital < 1000) {
      setValidationError('Starting capital must be at least EGP 1,000.');
      return false;
    }
    if (step === 3 && sellingPrice <= 0) {
      setValidationError('Selling price must be greater than zero.');
      return false;
    }
    setStep(targetStep);
    return true;
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
          Guided Business Builder
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#8992AA]">
          Construct a full digital business blueprint in five structured steps and immediately test
          it in the Digital Twin Simulator.
        </p>
      </header>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              if (idx <= step || validateStep(idx)) setStep(idx);
            }}
            className={`px-3 py-2.5 rounded-lg border text-xs font-medium text-left transition-colors ${
              step === idx
                ? 'border-[#7957FF] bg-[#7957FF]/12 text-[#7957FF] dark:text-[#F7F8FC]'
                : idx < step
                  ? 'border-[#31C48D]/40 bg-[#31C48D]/10 text-[#31C48D]'
                  : 'border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] text-slate-500 dark:text-[#8992AA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Step Content Card */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-6">
        {step === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Business Name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Industry
              </span>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Business Model Type
              </span>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              >
                <option value="Online">Online</option>
                <option value="Physical">Physical</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Primary Unit Sold (e.g., cup, order, subscription)
              </span>
              <input
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Products or Services
              </span>
              <input
                type="text"
                value={productsOrServices}
                onChange={(e) => setProductsOrServices(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Target Customer
              </span>
              <input
                type="text"
                value={targetCustomer}
                onChange={(e) => setTargetCustomer(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Concept Summary
              </span>
              <textarea
                rows={2}
                value={conceptSummary}
                onChange={(e) => setConceptSummary(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Monthly Production Capacity ({unitLabel}s)
              </span>
              <input
                type="number"
                min={1}
                value={productionCapacity}
                onChange={(e) => setProductionCapacity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Number of Employees
              </span>
              <input
                type="number"
                min={1}
                value={employeeCount}
                onChange={(e) => setEmployeeCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Supplier Information
              </span>
              <input
                type="text"
                value={supplierInfo}
                onChange={(e) => setSupplierInfo(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Operating Schedule
              </span>
              <input
                type="text"
                value={operatingSchedule}
                onChange={(e) => setOperatingSchedule(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Location & Distribution Model
              </span>
              <input
                type="text"
                value={`${location} · ${distributionModel}`}
                onChange={(e) => {
                  const parts = e.target.value.split('·');
                  setLocation((parts[0] ?? '').trim());
                  if (parts[1]) setDistributionModel(parts[1].trim());
                }}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Starting Capital (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={availableCapital}
                  onChange={(e) => setAvailableCapital(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Equipment Costs (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={equipment}
                  onChange={(e) => setEquipment(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Initial Raw Materials (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={rawMaterialsCap}
                  onChange={(e) => setRawMaterialsCap(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Setup & Other Costs (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={setupCosts}
                  onChange={(e) => setSetupCosts(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Operations Working Buffer (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={operationsBuffer}
                  onChange={(e) => setOperationsBuffer(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Emergency Reserve (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={emergencyReserve}
                  onChange={(e) => setEmergencyReserve(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-[#242B4D] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Monthly Rent (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  value={rentExpenses}
                  onChange={(e) => setRentExpenses(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Monthly Salaries / Labor (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  value={laborExpenses}
                  onChange={(e) => setLaborExpenses(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Monthly Marketing (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  value={monthlyMarketingBudget}
                  onChange={(e) =>
                    setMonthlyMarketingBudget(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Utilities (EGP/mo)
                </span>
                <input
                  type="number"
                  min={0}
                  value={utilitiesExpenses}
                  onChange={(e) => setUtilitiesExpenses(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Transport & Other (EGP/mo)
                </span>
                <input
                  type="number"
                  min={0}
                  value={transportationExpenses}
                  onChange={(e) =>
                    setTransportationExpenses(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                  Unit Raw Material Cost / {unitLabel} (EGP)
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={unitRawMaterialCost}
                  onChange={(e) =>
                    setUnitRawMaterialCost(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Selling Price per {unitLabel} (EGP)
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Expected Monthly Sales Volume ({unitLabel}s)
              </span>
              <input
                type="number"
                min={0}
                step={10}
                value={monthlySalesVolume}
                onChange={(e) =>
                  setMonthlySalesVolume(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Expected Monthly Growth Assumption (%)
              </span>
              <input
                type="number"
                min={-10}
                max={25}
                step={0.5}
                value={demandGrowthRatePct}
                onChange={(e) => setDemandGrowthRatePct(Number(e.target.value) || 0)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#8992AA]">
                Revenue Streams
              </span>
              <input
                type="text"
                value={revenueStreams}
                onChange={(e) => setRevenueStreams(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#31C48D]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Blueprint Ready — Mathematical Preview</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                <p className="text-[11px] text-slate-400">Startup Outlay</p>
                <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
                  {formatEGP(previewFin.totalStartupCost)}
                </p>
                <p className="text-[11px] text-slate-500 font-mono-num">
                  Buffer: {formatEGP(previewFin.remainingCapital)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                <p className="text-[11px] text-slate-400">Projected Revenue</p>
                <p className="mt-1 text-base font-bold font-mono-num text-[#35D8F2]">
                  {formatEGP(previewFin.monthlyRevenue)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                <p className="text-[11px] text-slate-400">Projected Net Profit</p>
                <p
                  className={`mt-1 text-base font-bold font-mono-num ${
                    previewFin.netProfit >= 0 ? 'text-[#31C48D]' : 'text-[#FF657A]'
                  }`}
                >
                  {formatEGP(previewFin.netProfit, true)}
                </p>
                <p className="text-[11px] text-slate-500 font-mono-num">
                  Margin: {formatPercent(previewFin.profitMarginPct)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                <p className="text-[11px] text-slate-400">Break-Even Point</p>
                <p className="mt-1 text-base font-bold font-mono-num text-slate-900 dark:text-white">
                  {previewFin.breakEvenUnits !== null
                    ? `${previewFin.breakEvenUnits} ${unitLabel}s/mo`
                    : 'Unviable'}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8992AA]">
              {name} · {industry} ({businessType}) · {location} · Capacity: {productionCapacity}{' '}
              {unitLabel}s/mo · Staff: {employeeCount}
            </p>
          </div>
        )}

        {validationError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-center gap-2 text-xs text-rose-500 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Wizard Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-[#242B4D]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSaveDraft(buildPlanObject())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Draft</span>
            </button>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#242B4D] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A35]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous Step</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {step < 4 ? (
              <button
                type="button"
                onClick={() => validateStep(step + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
              >
                <span>Continue</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onGenerateAndLaunch(buildPlanObject(), false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#7957FF]/40 bg-[#7957FF]/12 text-[#7957FF] dark:text-[#B6A6FF] text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate Business Model</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateAndLaunch(buildPlanObject(), true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#7957FF] to-[#35D8F2] text-white text-xs font-semibold"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  <span>Launch Digital Twin</span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

