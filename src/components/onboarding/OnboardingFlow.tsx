import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Globe2,
  Layers,
  Moon,
  PlayCircle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import {
  SYSTEM_BUSINESS_STAGES,
  SYSTEM_COUNTRIES,
  SYSTEM_FINANCIAL_UNITS,
  SYSTEM_INDUSTRIES,
  SYSTEM_PROJECTION_PERIODS,
  SYSTEM_ROLES,
} from '../../data/systemData';
import {
  SUPPORTED_CURRENCIES,
  changeAppLanguage,
  normalizeLanguage,
  translateBusinessType,
  translateUnitLabel,
  type AppLanguage,
} from '../../i18n';
import type {
  BusinessStage,
  BusinessType,
  FinancialPeriod,
  OnboardingBusinessIntent,
  OnboardingDraft,
  OnboardingState,
  SupportedCurrency,
} from '../../types/nexora';
import {
  Button,
  DirectionalArrow,
  DirectionalChevron,
  ErrorBanner,
  InputField,
  LedgerCard,
  NisterLogo,
  SelectField,
  StatusBadge,
} from '../common/UiPrimitives';

interface OnboardingFlowProps {
  state: OnboardingState;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onUpdateState: (updater: (prev: OnboardingState) => OnboardingState) => void;
  onExploreDemo: () => void;
  onComplete: (finalDraft: OnboardingDraft) => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  state,
  theme,
  onToggleTheme,
  onUpdateState,
  onExploreDemo,
  onComplete,
}) => {
  const { t, i18n } = useTranslation();
  const activeLang: AppLanguage = normalizeLanguage(i18n.language);
  const { currentStep, draft } = state;

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [countrySearch, setCountrySearch] = useState(draft.defaultCountry);
  const [hideOptionalBusinessFields, setHideOptionalBusinessFields] = useState(false);

  const updateDraft = (patch: Partial<OnboardingDraft>) => {
    setErrorMsg(null);
    onUpdateState((prev) => ({
      ...prev,
      draft: {
        ...prev.draft,
        ...patch,
      },
    }));
  };

  const goToStep = (nextStep: 1 | 2 | 3 | 4 | 5) => {
    setErrorMsg(null);
    onUpdateState((prev) => ({
      ...prev,
      currentStep: nextStep,
    }));
  };

  const matchedCountry = useMemo(() => {
    const q = (draft.defaultCountry || countrySearch).trim().toLowerCase();
    return SYSTEM_COUNTRIES.find(
      (c) => c.country.toLowerCase() === q || c.countryAr.toLowerCase() === q
    );
  }, [draft.defaultCountry, countrySearch]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return SYSTEM_COUNTRIES;
    return SYSTEM_COUNTRIES.filter(
      (c) =>
        c.country.toLowerCase().includes(q) ||
        c.countryAr.toLowerCase().includes(q) ||
        c.defaultCurrency.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const selectedIndustryObj = useMemo(
    () =>
      SYSTEM_INDUSTRIES.find(
        (ind) => ind.en === draft.industry || ind.ar === draft.industry
      ) ?? SYSTEM_INDUSTRIES[0],
    [draft.industry]
  );

  const handleLanguageChange = async (lang: AppLanguage) => {
    updateDraft({ preferredLanguage: lang });
    await changeAppLanguage(lang);
  };

  const needsBusinessDetails =
    draft.businessIntent === 'existing' || draft.businessIntent === 'new';

  const handleNext = () => {
    if (currentStep === 2) {
      goToStep(3);
      return;
    }

    if (currentStep === 3) {
      if (!draft.businessIntent) {
        setErrorMsg(t('common.onboarding.errIntentRequired'));
        return;
      }
      if (needsBusinessDetails && !draft.businessName.trim()) {
        setErrorMsg(t('common.onboarding.errBusinessNameRequired'));
        return;
      }
      goToStep(4);
      return;
    }

    if (currentStep === 4) {
      goToStep(5);
    }
  };

  const currencyMeta = SUPPORTED_CURRENCIES[draft.preferredCurrency];
  const resolvedRoleDisplay =
    draft.founderRole === 'Other'
      ? draft.customFounderRole.trim() || t('common.roles.Other')
      : t(`common.roles.${draft.founderRole}`, { defaultValue: draft.founderRole });

  return (
    <div className="min-h-screen text-[var(--color-text-primary)] flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-10 safe-pt safe-pb">
      {/* Top Minimal Brand + Controls Bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between gap-3 pb-4">
        <div className="flex items-center gap-3">
          <NisterLogo className="h-10 w-10" />
          <div className="leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-[var(--color-text-primary)] block">
              {t('common.brand.name')}
            </span>
            <span className="text-[10px] font-semibold text-[var(--color-text-muted)] tracking-wider uppercase">
              {t('common.brand.tagline')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label={t('common.onboarding.languageLabel')}
            className="inline-flex items-center p-0.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLang === 'en'}
              onClick={() => void handleLanguageChange('en')}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer transition-colors ${
                activeLang === 'en'
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLang === 'ar'}
              onClick={() => void handleLanguageChange('ar')}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer transition-colors ${
                activeLang === 'ar'
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              العربية
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? t('common.topbar.switchToLight') : t('common.topbar.switchToDark')
            }
            className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[var(--color-gold)]" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--color-accent)]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Step Card Container */}
      <main className="max-w-3xl w-full mx-auto my-auto py-4">
        {/* Progress Pill (Steps 2–5) */}
        {currentStep > 1 && (
          <div className="mb-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
              <span className="font-mono-num font-semibold text-[var(--color-accent-soft)]">
                {t('common.onboarding.stepIndicator', { current: currentStep, total: 5 })}
              </span>
              <span>{Math.round((currentStep / 5) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border)] overflow-hidden">
              <div
                className="h-full rounded-full nexora-rose-cta transition-all duration-300"
                style={{ width: `${(currentStep / 5) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 1 — WELCOME */}
        {currentStep === 1 && (
          <LedgerCard variant="elevated" className="p-6 sm:p-10 text-center space-y-7 relative overflow-hidden">
            <div className="flex justify-center">
              <div className="p-2 rounded-3xl bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] shadow-[var(--shadow-glow-accent)]">
                <NisterLogo className="h-24 w-24 sm:h-28 sm:w-28" />
              </div>
            </div>

            <div className="space-y-3 max-w-xl mx-auto">
              <StatusBadge tone="accent">NISTER · v3.0</StatusBadge>
              <h1 className="nexora-display text-[var(--color-text-primary)]">
                {t('common.onboarding.welcomeTitle')}
              </h1>
              <p className="text-base sm:text-lg font-medium text-[var(--color-accent-soft)]">
                {t('common.onboarding.welcomeSubtitle')}
              </p>
              <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                {t('common.onboarding.welcomeDesc')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 max-w-md mx-auto">
              <Button
                variant="primary"
                size="md"
                onClick={() => goToStep(2)}
                className="flex-1 min-h-[46px] text-sm"
              >
                <Rocket className="h-4 w-4" />
                <span>{t('common.onboarding.setupWorkspaceCta')}</span>
                <DirectionalArrow className="h-4 w-4" />
              </Button>

              <Button
                variant="secondary"
                size="md"
                onClick={onExploreDemo}
                className="flex-1 min-h-[46px] text-sm"
              >
                <PlayCircle className="h-4 w-4 text-[var(--color-accent-soft)]" />
                <span>{t('common.onboarding.exploreDemoCta')}</span>
              </Button>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-[var(--color-text-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-positive)] shrink-0" />
              <span>{t('common.onboarding.welcomePrivacyNote')}</span>
            </div>
          </LedgerCard>
        )}

        {/* STEP 2 — FOUNDER PROFILE */}
        {currentStep === 2 && (
          <LedgerCard variant="elevated" className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3 pb-4 border-b border-[var(--color-border)]">
              <div className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center shrink-0">
                <User className="h-5 w-5 text-[var(--color-accent-soft)]" />
              </div>
              <div>
                <h2 className="nexora-page-title text-[var(--color-text-primary)]">
                  {t('common.onboarding.step2Title')}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-0.5">
                  {t('common.onboarding.step2Subtitle')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ob-name" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.fullNameLabel')}
                </label>
                <InputField
                  id="ob-name"
                  type="text"
                  value={draft.founderName}
                  placeholder={t('common.onboarding.fullNamePlaceholder')}
                  onChange={(e) => updateDraft({ founderName: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-role" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.roleLabel')}
                </label>
                <SelectField
                  id="ob-role"
                  value={draft.founderRole}
                  onChange={(e) => updateDraft({ founderRole: e.target.value })}
                >
                  {SYSTEM_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`common.roles.${r}`)}
                    </option>
                  ))}
                </SelectField>
              </div>

              {draft.founderRole === 'Other' && (
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="ob-custom-role" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('common.onboarding.customRoleLabel')}
                  </label>
                  <InputField
                    id="ob-custom-role"
                    type="text"
                    value={draft.customFounderRole}
                    placeholder={t('common.onboarding.customRolePlaceholder')}
                    onChange={(e) => updateDraft({ customFounderRole: e.target.value })}
                  />
                </div>
              )}

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="ob-country" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.countryLabel')}
                </label>
                <InputField
                  id="ob-country"
                  type="text"
                  value={countrySearch}
                  placeholder={t('common.onboarding.countrySearchPlaceholder')}
                  onChange={(e) => {
                    setCountrySearch(e.target.value);
                    updateDraft({ defaultCountry: e.target.value });
                  }}
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {filteredCountries.slice(0, 6).map((c) => {
                    const display = activeLang === 'ar' ? c.countryAr : c.country;
                    const selected =
                      draft.defaultCountry === c.country || draft.defaultCountry === c.countryAr;
                    return (
                      <button
                        key={c.country}
                        type="button"
                        onClick={() => {
                          setCountrySearch(display);
                          updateDraft({
                            defaultCountry: display,
                            defaultCity:
                              c.cities[0] && !draft.defaultCity
                                ? activeLang === 'ar'
                                  ? c.cities[0].ar
                                  : c.cities[0].en
                                : draft.defaultCity,
                            preferredCurrency: c.defaultCurrency,
                          });
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent-soft)] border-[var(--color-accent-border)]'
                            : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        {display}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-city" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.cityLabel')}
                </label>
                <InputField
                  id="ob-city"
                  type="text"
                  value={draft.defaultCity}
                  placeholder={t('common.onboarding.citySearchPlaceholder')}
                  onChange={(e) => updateDraft({ defaultCity: e.target.value })}
                />
                {matchedCountry && matchedCountry.cities.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {matchedCountry.cities.slice(0, 4).map((ct) => {
                      const cLabel = activeLang === 'ar' ? ct.ar : ct.en;
                      return (
                        <button
                          key={ct.en}
                          type="button"
                          onClick={() => updateDraft({ defaultCity: cLabel })}
                          className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                            draft.defaultCity === cLabel
                              ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent-soft)] border-[var(--color-accent-border)]'
                              : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border-[var(--color-border)]'
                          }`}
                        >
                          {cLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-email" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.emailLabel')}
                </label>
                <InputField
                  id="ob-email"
                  type="email"
                  dir="ltr"
                  value={draft.contactEmail}
                  placeholder={t('common.onboarding.emailPlaceholder')}
                  onChange={(e) => updateDraft({ contactEmail: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-lang" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.languageLabel')}
                </label>
                <SelectField
                  id="ob-lang"
                  value={activeLang}
                  onChange={(e) => void handleLanguageChange(normalizeLanguage(e.target.value))}
                >
                  <option value="en">English (LTR)</option>
                  <option value="ar">العربية (RTL)</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-currency" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.currencyLabel')}
                </label>
                <SelectField
                  id="ob-currency"
                  value={draft.preferredCurrency}
                  onChange={(e) =>
                    updateDraft({ preferredCurrency: e.target.value as SupportedCurrency })
                  }
                >
                  {(Object.keys(SUPPORTED_CURRENCIES) as SupportedCurrency[]).map((code) => (
                    <option key={code} value={code}>
                      {activeLang === 'ar'
                        ? SUPPORTED_CURRENCIES[code].nameAr
                        : SUPPORTED_CURRENCIES[code].nameEn}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--color-border)]">
              <Button variant="ghost" onClick={() => goToStep(1)}>
                <DirectionalChevron direction="prev" className="h-4 w-4" />
                <span>{t('common.onboarding.backBtn')}</span>
              </Button>
              <Button variant="primary" onClick={handleNext}>
                <span>{t('common.onboarding.continueBtn')}</span>
                <DirectionalChevron direction="next" className="h-4 w-4" />
              </Button>
            </div>
          </LedgerCard>
        )}

        {/* STEP 3 — BUSINESS SETUP */}
        {currentStep === 3 && (
          <LedgerCard variant="elevated" className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3 pb-4 border-b border-[var(--color-border)]">
              <div className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center shrink-0">
                <Briefcase className="h-5 w-5 text-[var(--color-accent-soft)]" />
              </div>
              <div>
                <h2 className="nexora-page-title text-[var(--color-text-primary)]">
                  {t('common.onboarding.step3Title')}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-0.5">
                  {t('common.onboarding.step3Question')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'existing' as OnboardingBusinessIntent,
                    icon: Building2,
                    title: t('common.onboarding.intentExistingTitle'),
                    desc: t('common.onboarding.intentExistingDesc'),
                  },
                  {
                    id: 'new' as OnboardingBusinessIntent,
                    icon: Sparkles,
                    title: t('common.onboarding.intentNewTitle'),
                    desc: t('common.onboarding.intentNewDesc'),
                  },
                  {
                    id: 'exploring' as OnboardingBusinessIntent,
                    icon: Compass,
                    title: t('common.onboarding.intentExploringTitle'),
                    desc: t('common.onboarding.intentExploringDesc'),
                  },
                  {
                    id: 'none' as OnboardingBusinessIntent,
                    icon: Layers,
                    title: t('common.onboarding.intentNoneTitle'),
                    desc: t('common.onboarding.intentNoneDesc'),
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = draft.businessIntent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      updateDraft({
                        businessIntent: opt.id,
                        businessCountry: draft.businessCountry || draft.defaultCountry,
                        businessCity: draft.businessCity || draft.defaultCity,
                      });
                    }}
                    className={`p-4 rounded-[var(--radius-md)] border text-start transition-all cursor-pointer space-y-1.5 ${
                      active
                        ? 'bg-[var(--color-accent-subtle)] border-[var(--color-accent-soft)] shadow-[var(--shadow-sm)]'
                        : 'bg-[var(--color-surface-secondary)]/70 border-[var(--color-border)] hover:border-[var(--color-border-interactive)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={`h-4 w-4 ${
                          active ? 'text-[var(--color-accent-soft)]' : 'text-[var(--color-text-muted)]'
                        }`}
                      />
                      {active && <CheckCircle2 className="h-4 w-4 text-[var(--color-accent-soft)]" />}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[var(--color-text-primary)]">
                      {opt.title}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] leading-snug">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {needsBusinessDetails && (
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/75 border border-[var(--color-border)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--color-text-primary)]">
                    {t('common.onboarding.businessDetailsHeading')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setHideOptionalBusinessFields((v) => !v)}
                    className="text-[11px] font-semibold text-[var(--color-accent-soft)] hover:underline cursor-pointer"
                  >
                    {hideOptionalBusinessFields
                      ? t('common.onboarding.showOptionalBtn')
                      : t('common.onboarding.skipOptionalBtn')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="ob-bname" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('common.onboarding.businessNameLabel')} *
                    </label>
                    <InputField
                      id="ob-bname"
                      type="text"
                      value={draft.businessName}
                      placeholder={t('common.onboarding.businessNamePlaceholder')}
                      onChange={(e) => updateDraft({ businessName: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ob-ind" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('common.onboarding.industryLabel')}
                    </label>
                    <SelectField
                      id="ob-ind"
                      value={selectedIndustryObj.en}
                      onChange={(e) => {
                        const found = SYSTEM_INDUSTRIES.find((i) => i.en === e.target.value);
                        updateDraft({
                          industry: e.target.value,
                          businessCategory: found?.categories[0]?.en ?? '',
                          businessType: found?.defaultType ?? draft.businessType,
                          preferredUnit: found?.defaultUnit ?? draft.preferredUnit,
                        });
                      }}
                    >
                      {SYSTEM_INDUSTRIES.map((ind) => (
                        <option key={ind.id} value={ind.en}>
                          {activeLang === 'ar' ? ind.ar : ind.en}
                        </option>
                      ))}
                    </SelectField>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ob-cat" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('common.onboarding.categoryLabel')}
                    </label>
                    <SelectField
                      id="ob-cat"
                      value={draft.businessCategory || selectedIndustryObj.categories[0]?.en || ''}
                      onChange={(e) => updateDraft({ businessCategory: e.target.value })}
                    >
                      {selectedIndustryObj.categories.map((cat) => (
                        <option key={cat.en} value={cat.en}>
                          {activeLang === 'ar' ? cat.ar : cat.en}
                        </option>
                      ))}
                    </SelectField>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ob-btype" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('common.onboarding.businessTypeLabel')}
                    </label>
                    <SelectField
                      id="ob-btype"
                      value={draft.businessType}
                      onChange={(e) => updateDraft({ businessType: e.target.value as BusinessType })}
                    >
                      {(['Physical', 'Online', 'Hybrid'] as BusinessType[]).map((bt) => (
                        <option key={bt} value={bt}>
                          {translateBusinessType(bt, t)}
                        </option>
                      ))}
                    </SelectField>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ob-bstage" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('common.onboarding.businessStageLabel')}
                    </label>
                    <SelectField
                      id="ob-bstage"
                      value={draft.businessStage}
                      onChange={(e) => updateDraft({ businessStage: e.target.value as BusinessStage })}
                    >
                      {SYSTEM_BUSINESS_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {t(`common.enums.businessStage.${st}`)}
                        </option>
                      ))}
                    </SelectField>
                  </div>

                  {!hideOptionalBusinessFields && (
                    <>
                      <div className="space-y-1.5">
                        <label htmlFor="ob-bcountry" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {t('common.onboarding.countryLabel')}
                        </label>
                        <InputField
                          id="ob-bcountry"
                          type="text"
                          value={draft.businessCountry}
                          placeholder={t('common.onboarding.countrySearchPlaceholder')}
                          onChange={(e) => updateDraft({ businessCountry: e.target.value })}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="ob-bcity" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {t('common.onboarding.cityLabel')}
                        </label>
                        <InputField
                          id="ob-bcity"
                          type="text"
                          value={draft.businessCity}
                          placeholder={t('common.onboarding.citySearchPlaceholder')}
                          onChange={(e) => updateDraft({ businessCity: e.target.value })}
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label htmlFor="ob-bdesc" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {t('common.onboarding.descriptionLabel')}
                        </label>
                        <InputField
                          id="ob-bdesc"
                          type="text"
                          value={draft.businessDescription}
                          placeholder={t('common.onboarding.descriptionPlaceholder')}
                          onChange={(e) => updateDraft({ businessDescription: e.target.value })}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {errorMsg && <ErrorBanner title={t('builder.validationTitle')} message={errorMsg} />}

            <div className="flex items-center justify-between pt-4 border-t border-[var(--color-border)]">
              <Button variant="ghost" onClick={() => goToStep(2)}>
                <DirectionalChevron direction="prev" className="h-4 w-4" />
                <span>{t('common.onboarding.backBtn')}</span>
              </Button>
              <Button variant="primary" onClick={handleNext}>
                <span>{t('common.onboarding.continueBtn')}</span>
                <DirectionalChevron direction="next" className="h-4 w-4" />
              </Button>
            </div>
          </LedgerCard>
        )}

        {/* STEP 4 — FINANCIAL PREFERENCES */}
        {currentStep === 4 && (
          <LedgerCard variant="elevated" className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3 pb-4 border-b border-[var(--color-border)]">
              <div className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center shrink-0">
                <Globe2 className="h-5 w-5 text-[var(--color-accent-soft)]" />
              </div>
              <div>
                <h2 className="nexora-page-title text-[var(--color-text-primary)]">
                  {t('common.onboarding.step4Title')}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-0.5">
                  {t('common.onboarding.step4Subtitle')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ob-fin-curr" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.currencyLabel')}
                </label>
                <SelectField
                  id="ob-fin-curr"
                  value={draft.preferredCurrency}
                  onChange={(e) =>
                    updateDraft({ preferredCurrency: e.target.value as SupportedCurrency })
                  }
                >
                  {(Object.keys(SUPPORTED_CURRENCIES) as SupportedCurrency[]).map((code) => (
                    <option key={code} value={code}>
                      {activeLang === 'ar'
                        ? SUPPORTED_CURRENCIES[code].nameAr
                        : SUPPORTED_CURRENCIES[code].nameEn}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-tax" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.taxRateLabel')}
                </label>
                <InputField
                  id="ob-tax"
                  type="number"
                  min={0}
                  max={45}
                  value={draft.taxRatePct}
                  placeholder={t('common.onboarding.taxRatePlaceholder')}
                  onChange={(e) => updateDraft({ taxRatePct: e.target.value })}
                  className="font-mono-num"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-cap" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.capitalLabel')} ({currencyMeta.code})
                </label>
                <InputField
                  id="ob-cap"
                  type="number"
                  min={0}
                  value={draft.availableCapital}
                  placeholder={t('common.onboarding.capitalPlaceholder')}
                  onChange={(e) => updateDraft({ availableCapital: e.target.value })}
                  className="font-mono-num"
                />
              </div>

              {Number(draft.availableCapital) > 0 && (
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="ob-cap-cls" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('common.onboarding.capitalClassLabel')}
                  </label>
                  <SelectField
                    id="ob-cap-cls"
                    value={draft.capitalClassification ?? 'actual'}
                    onChange={(e) =>
                      updateDraft({
                        capitalClassification:
                          e.target.value === 'confirmed_assumption' ? 'confirmed_assumption' : 'actual',
                      })
                    }
                  >
                    <option value="actual">{t('common.onboarding.capitalClassActual')}</option>
                    <option value="confirmed_assumption">{t('common.onboarding.capitalClassAssumed')}</option>
                  </SelectField>
                </div>
              )}

              <div className="sm:col-span-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/70 px-3.5 py-2.5 text-[11px] text-[var(--color-text-secondary)] leading-relaxed">
                {t('common.onboarding.noSilentDefaultsNote')}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ob-period" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.periodLabel')}
                </label>
                <SelectField
                  id="ob-period"
                  value={draft.defaultProjectionPeriod}
                  onChange={(e) =>
                    updateDraft({ defaultProjectionPeriod: e.target.value as FinancialPeriod })
                  }
                >
                  {SYSTEM_PROJECTION_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {t(`common.enums.period.${p}Full`)}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="ob-unit" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('common.onboarding.unitLabel')}
                </label>
                <SelectField
                  id="ob-unit"
                  value={draft.preferredUnit}
                  onChange={(e) => updateDraft({ preferredUnit: e.target.value })}
                >
                  {SYSTEM_FINANCIAL_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {translateUnitLabel(u, t)} ({u})
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--color-border)]">
              <Button variant="ghost" onClick={() => goToStep(3)}>
                <DirectionalChevron direction="prev" className="h-4 w-4" />
                <span>{t('common.onboarding.backBtn')}</span>
              </Button>
              <Button variant="primary" onClick={handleNext}>
                <span>{t('common.onboarding.createWorkspaceBtn')}</span>
                <DirectionalChevron direction="next" className="h-4 w-4" />
              </Button>
            </div>
          </LedgerCard>
        )}

        {/* STEP 5 — WORKSPACE CREATION CONFIRMATION */}
        {currentStep === 5 && (
          <LedgerCard variant="elevated" className="p-6 sm:p-9 space-y-6 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--color-positive-subtle)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)]">
              <Check className="h-7 w-7" />
            </div>

            <div className="space-y-2 max-w-lg mx-auto">
              <h2 className="nexora-display text-[var(--color-text-primary)]">
                {t('common.onboarding.step5Title')}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
                {t('common.onboarding.step5Subtitle')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-start max-w-2xl mx-auto">
              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="nexora-label">{t('common.onboarding.summaryFounder')}</p>
                <p className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                  {draft.founderName.trim() || t('common.workspace.defaultFounderName')}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] truncate">
                  {resolvedRoleDisplay}
                  {(draft.defaultCity || draft.defaultCountry) &&
                    ` · ${[draft.defaultCity, draft.defaultCountry].filter(Boolean).join(', ')}`}
                </p>
              </div>

              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="nexora-label">{t('common.onboarding.summaryCurrencyLang')}</p>
                <p className="text-sm font-bold text-[var(--color-text-primary)]">
                  {activeLang === 'ar' ? currencyMeta.nameAr : currencyMeta.nameEn}
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {activeLang === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}
                </p>
              </div>

              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="nexora-label">{t('common.onboarding.summaryBusiness')}</p>
                <p className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                  {needsBusinessDetails && draft.businessName.trim()
                    ? draft.businessName.trim()
                    : t('common.onboarding.summaryNoBusiness')}
                </p>
                {needsBusinessDetails && draft.businessName.trim() && (
                  <p className="text-xs text-[var(--color-text-muted)] truncate">
                    {translateBusinessType(draft.businessType, t)} ·{' '}
                    {t(`common.enums.businessStage.${draft.businessStage}`)}
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] space-y-1">
                <p className="nexora-label">{t('common.onboarding.summaryPreferences')}</p>
                <p className="text-sm font-bold text-[var(--color-text-primary)] font-mono-num">
                  {t('common.onboarding.taxRateLabel')}:{' '}
                  {draft.taxRatePct.trim() ? `${draft.taxRatePct}%` : t('common.provenance.missing')}
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t(`common.enums.period.${draft.defaultProjectionPeriod}`)} ·{' '}
                  {translateUnitLabel(draft.preferredUnit || 'unit', t)}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button variant="ghost" onClick={() => goToStep(4)}>
                <DirectionalChevron direction="prev" className="h-4 w-4" />
                <span>{t('common.onboarding.backBtn')}</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => onComplete(draft)}
                className="min-h-[44px] px-6"
              >
                <span>
                  {draft.businessIntent === 'exploring'
                    ? t('common.onboarding.finishGoDiscover')
                    : t('common.onboarding.finishEnterDashboard')}
                </span>
                <DirectionalArrow className="h-4 w-4" />
              </Button>
            </div>
          </LedgerCard>
        )}
      </main>

      <footer className="max-w-4xl w-full mx-auto pt-4 text-center text-[11px] text-[var(--color-text-muted)]">
        NISTER · {t('common.brand.tagline')}
      </footer>
    </div>
  );
};
