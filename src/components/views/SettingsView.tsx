import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  Sun,
  Moon,
  Server,
  Loader2,
  Sliders,
  User,
  Database,
  Palette,
  Languages,
  Globe2,
  Briefcase,
  PlayCircle,
  LogOut,
  History,
  Trash2,
  Sparkles,
  Camera,
} from 'lucide-react';
import type {
  AccentPreset,
  BusinessPlan,
  DateFormatMode,
  FinancialPeriod,
  FounderSettings,
  NumberFormatMode,
  SupportedCurrency,
  WorkspaceMode,
} from '../../types/nexora';
import {
  SUPPORTED_CURRENCIES,
  changeAppLanguage,
  formatCurrency,
  getFounderInitials,
  getLocalizedFounderProfile,
  normalizeLanguage,
  type AppLanguage,
} from '../../i18n';
import {
  SYSTEM_PROJECTION_PERIODS,
  SYSTEM_ROLES,
} from '../../data/systemData';
import {
  Button,
  ConfirmDialog,
  ErrorBanner,
  InputField,
  LedgerCard,
  NisterLogo,
  SegmentedControl,
  SelectField,
  StatusBadge,
} from '../common/UiPrimitives';
import {
  checkBackendHealth,
  clearConfiguredApiBaseUrl,
  getBuiltInApiBaseUrl,
  getConfiguredApiBaseUrl,
  hasCustomApiBaseUrlOverride,
  resolveApiBaseUrl,
  setConfiguredApiBaseUrl,
} from '../../lib/aiApi';
import { isNative } from '../../lib/native';

interface SettingsViewProps {
  settings: FounderSettings;
  plans: BusinessPlan[];
  personalPlans: BusinessPlan[];
  workspaceMode: WorkspaceMode;
  theme: 'dark' | 'light';
  hasRecoveryBackup: boolean;
  onSetTheme: (theme: 'dark' | 'light') => void;
  onUpdateSettings: (next: FounderSettings) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (rawJson: string) => void;
  onRestoreBackup: () => void;
  onClearDemoData: () => void;
  onResetWorkspace: () => void;
  onEnterDemoWorkspace: () => void;
  onExitDemoWorkspace: () => void;
  onRerunOnboarding: () => void;
}

type SettingsCategory =
  | 'all'
  | 'profile'
  | 'regional'
  | 'workspace'
  | 'appearance'
  | 'scenarios'
  | 'backend'
  | 'data'
  | 'about';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  plans,
  personalPlans,
  workspaceMode,
  theme,
  hasRecoveryBackup,
  onSetTheme,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onRestoreBackup,
  onClearDemoData,
  onResetWorkspace,
  onEnterDemoWorkspace,
  onExitDemoWorkspace,
  onRerunOnboarding,
}) => {
  const { t, i18n } = useTranslation();
  const activeLanguage: AppLanguage = normalizeLanguage(i18n.language);
  const isDemo = workspaceMode === 'demo';
  const founderProfile = getLocalizedFounderProfile(settings, t, {
    isDemoWorkspace: isDemo,
  });

  const [category, setCategory] = useState<SettingsCategory>('all');
  const [savedNotice, setSavedNotice] = useState(false);
  const [languageFeedback, setLanguageFeedback] = useState(false);
  const [switchingLang, setSwitchingLang] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearDemoOpen, setConfirmClearDemoOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [apiUrlInput, setApiUrlInput] = useState<string>(() => getConfiguredApiBaseUrl());
  const [hasCustomOverride, setHasCustomOverride] = useState<boolean>(() =>
    hasCustomApiBaseUrlOverride()
  );
  const builtInApiUrl = getBuiltInApiBaseUrl();
  const [apiTestStatus, setApiTestStatus] = useState<{
    tone: 'idle' | 'loading' | 'ok' | 'error';
    message: string;
  }>({ tone: 'idle', message: '' });

  const savedTimerRef = useRef<number | null>(null);
  const langTimerRef = useRef<number | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      if (langTimerRef.current !== null) {
        window.clearTimeout(langTimerRef.current);
      }
    };
  }, []);

  const categoryOptions: ReadonlyArray<{ id: SettingsCategory; label: string }> = [
    { id: 'all', label: t('settings.categories.all') },
    { id: 'profile', label: t('settings.categories.profile') },
    { id: 'regional', label: t('settings.categories.regional') },
    { id: 'workspace', label: t('settings.categories.workspace') },
    { id: 'appearance', label: t('settings.categories.appearance') },
    { id: 'scenarios', label: t('settings.categories.scenarios') },
    { id: 'backend', label: t('settings.categories.backend') },
    { id: 'data', label: t('settings.categories.data') },
    { id: 'about', label: t('settings.categories.about') },
  ];

  const showSection = (target: Exclude<SettingsCategory, 'all'>) =>
    category === 'all' || category === target;

  const handleSelectLanguage = async (next: AppLanguage) => {
    if (next === activeLanguage || switchingLang) return;
    setSwitchingLang(true);
    try {
      await changeAppLanguage(next);
      setLanguageFeedback(true);
      if (langTimerRef.current !== null) {
        window.clearTimeout(langTimerRef.current);
      }
      langTimerRef.current = window.setTimeout(() => {
        setLanguageFeedback(false);
        langTimerRef.current = null;
      }, 2400);
    } finally {
      setSwitchingLang(false);
    }
  };

  const handleSaveApiUrl = () => {
    try {
      const saved = setConfiguredApiBaseUrl(apiUrlInput);
      setApiUrlInput(saved);
      setHasCustomOverride(Boolean(saved));
      setApiTestStatus({
        tone: 'ok',
        message: saved
          ? t('settings.savedCustomUrl', { url: saved })
          : builtInApiUrl
            ? t('settings.clearedUseBuiltIn', { url: builtInApiUrl })
            : t('settings.clearedUseOrigin'),
      });
    } catch (err: unknown) {
      setApiTestStatus({
        tone: 'error',
        message: err instanceof Error ? err.message : t('settings.invalidUrlFallback'),
      });
    }
  };

  const handleResetApiUrl = () => {
    clearConfiguredApiBaseUrl();
    setApiUrlInput('');
    setHasCustomOverride(false);
    setApiTestStatus({
      tone: 'ok',
      message: builtInApiUrl
        ? t('settings.restoredBuiltIn', { url: builtInApiUrl })
        : t('settings.restoredSameOrigin'),
    });
  };

  const handleTestBackend = async () => {
    setApiTestStatus({ tone: 'loading', message: t('settings.checkingHealth') });
    try {
      const saved = setConfiguredApiBaseUrl(apiUrlInput);
      setApiUrlInput(saved);
      setHasCustomOverride(Boolean(saved));
      const res = await checkBackendHealth();
      setApiTestStatus({
        tone: res.aiConfigured ? 'ok' : 'error',
        message: res.aiConfigured
          ? t('settings.connectedReady', { target: res.target })
          : t('settings.connectedMissingKey', { target: res.target }),
      });
    } catch (err: unknown) {
      setApiTestStatus({
        tone: 'error',
        message: err instanceof Error ? err.message : t('settings.unreachableFallback'),
      });
    }
  };

  const handleField = <K extends keyof FounderSettings>(
    key: K,
    value: FounderSettings[K]
  ) => {
    onUpdateSettings({ ...settings, [key]: value });
    setSavedNotice(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedTimerRef.current = null;
    }, 2200);
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        handleField('avatarDataUrl', canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const raw = await file.text();
      onImportBackup(raw);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : t('settings.importErrorTitle'));
    }
  };

  const activeCurrency = settings.preferredCurrency ?? 'EGP';
  const activeNumberFmt = settings.numberFormat ?? 'standard';
  const activeDateFmt = settings.dateFormat ?? 'medium';
  const activePeriod = settings.defaultProjectionPeriod ?? 'monthly';
  const activeAccent = settings.accentPreset ?? 'burgundy';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              {t('settings.breadcrumb')}
            </span>
            <span>/</span>
            <span className="font-mono-num">
              {t('settings.modelsCount', { count: plans.length })}
            </span>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            {t('settings.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {t('settings.subtitle')}
          </p>
        </div>

        <div className="shrink-0 self-start lg:self-auto">
          {savedNotice ? (
            <StatusBadge tone="positive">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t('settings.savedLocally')}</span>
            </StatusBadge>
          ) : (
            <StatusBadge tone="neutral">{t('settings.autoSaved')}</StatusBadge>
          )}
        </div>
      </header>

      {/* Mobile Category Filter */}
      <div className="lg:hidden">
        <SegmentedControl
          options={categoryOptions}
          value={category}
          onChange={setCategory}
          ariaLabel={t('settings.filterAria')}
          size="xs"
        />
      </div>

      {/* 3 / 9 Configuration Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Desktop Category Navigation */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20">
          <LedgerCard variant="inset" className="p-2.5 space-y-1">
            <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              {t('settings.categoriesLabel')}
            </p>
            {categoryOptions.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[38px] px-3 py-2 rounded-[var(--radius-md)] text-xs font-medium text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent)] border border-[var(--color-accent-border)] font-semibold'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-primary)] border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </LedgerCard>
        </aside>

        {/* Configuration Panels */}
        <div className="lg:col-span-9 space-y-5">
          {/* 1. Founder Profile */}
          {showSection('profile') && (
            <LedgerCard variant="elevated" className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center shrink-0">
                  <User className="h-4 w-4 text-[var(--color-accent-soft)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.profileTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.profileSub')}
                  </p>
                </div>
              </div>

              {/* Optional Profile Avatar */}
              <div className="flex flex-wrap items-center gap-4">
                {settings.avatarDataUrl ? (
                  <img
                    src={settings.avatarDataUrl}
                    alt={founderProfile.founderName}
                    className="h-14 w-14 rounded-full object-cover border-2 border-[var(--color-accent-border)] shrink-0"
                  />
                ) : (
                  <span className="h-14 w-14 rounded-full nexora-rose-cta text-white text-base font-mono-num font-bold flex items-center justify-center border border-white/25 shrink-0">
                    {getFounderInitials(founderProfile.founderName)}
                  </span>
                )}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.avatarLabel')}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={handleAvatarFile}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>{t('settings.avatarUpload')}</span>
                    </Button>
                    {settings.avatarDataUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleField('avatarDataUrl', undefined)}
                      >
                        {t('settings.avatarRemove')}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-founder-name"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('settings.founderName')}
                  </label>
                  <InputField
                    id="set-founder-name"
                    type="text"
                    value={isDemo ? founderProfile.founderName : settings.founderName}
                    placeholder={t('settings.founderNamePlaceholder')}
                    onChange={(e) => handleField('founderName', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-founder-role"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('settings.founderRole')}
                  </label>
                  <SelectField
                    id="set-founder-role"
                    value={
                      SYSTEM_ROLES.some((r) => r !== 'Other' && r === settings.founderRole)
                        ? settings.founderRole
                        : 'Other'
                    }
                    onChange={(e) => handleField('founderRole', e.target.value)}
                  >
                    {SYSTEM_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(`common.roles.${r}`)}
                      </option>
                    ))}
                  </SelectField>
                </div>
                {(!SYSTEM_ROLES.some((r) => r !== 'Other' && r === settings.founderRole) ||
                  settings.founderRole === 'Other') && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="set-founder-custom-role"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      {t('common.onboarding.customRoleLabel')}
                    </label>
                    <InputField
                      id="set-founder-custom-role"
                      type="text"
                      value={settings.founderRole === 'Other' ? '' : settings.founderRole}
                      placeholder={t('common.onboarding.customRolePlaceholder')}
                      onChange={(e) => handleField('founderRole', e.target.value || 'Other')}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-contact-email"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    {t('settings.contactEmail')}
                  </label>
                  <InputField
                    id="set-contact-email"
                    type="email"
                    dir="ltr"
                    value={settings.contactEmail ?? ''}
                    placeholder={t('settings.contactEmailPlaceholder')}
                    onChange={(e) => handleField('contactEmail', e.target.value)}
                  />
                </div>
              </div>
            </LedgerCard>
          )}

          {/* 2. Regional, Language & Formatting Preferences */}
          {showSection('regional') && (
            <LedgerCard className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Globe2 className="h-4 w-4 text-[var(--color-analytical)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.regionalTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.regionalSub')}
                  </p>
                </div>
              </div>

              {/* Language Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/70 border border-[var(--color-border)]">
                <div className="flex items-center gap-2.5">
                  <Languages className="h-4 w-4 text-[var(--color-accent-soft)] shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {t('settings.languageTitle')}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      {t('settings.languageDesc')}
                    </p>
                  </div>
                </div>
                <div
                  role="tablist"
                  aria-label={t('settings.languageAria')}
                  className="inline-flex items-center gap-1 p-1 rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border)] shrink-0 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    data-lang-option="en"
                    aria-selected={activeLanguage === 'en'}
                    disabled={switchingLang}
                    onClick={() => void handleSelectLanguage('en')}
                    className={`inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer ${
                      activeLanguage === 'en'
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <span>{t('settings.languageEn')}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    data-lang-option="ar"
                    aria-selected={activeLanguage === 'ar'}
                    disabled={switchingLang}
                    onClick={() => void handleSelectLanguage('ar')}
                    className={`inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer ${
                      activeLanguage === 'ar'
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <span>{t('settings.languageAr')}</span>
                  </button>
                </div>
              </div>

              {languageFeedback && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] px-3.5 py-2 text-xs flex items-center gap-2 text-[var(--color-positive)]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('settings.languageSavedFeedback')}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="set-currency" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.preferredCurrency')}
                  </label>
                  <SelectField
                    id="set-currency"
                    value={activeCurrency}
                    onChange={(e) => handleField('preferredCurrency', e.target.value as SupportedCurrency)}
                  >
                    {(Object.keys(SUPPORTED_CURRENCIES) as SupportedCurrency[]).map((code) => (
                      <option key={code} value={code}>
                        {activeLanguage === 'ar'
                          ? SUPPORTED_CURRENCIES[code].nameAr
                          : SUPPORTED_CURRENCIES[code].nameEn}
                      </option>
                    ))}
                  </SelectField>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-country" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.defaultCountry')}
                  </label>
                  <InputField
                    id="set-country"
                    type="text"
                    value={isDemo ? founderProfile.defaultCountry : settings.defaultCountry}
                    placeholder={t('settings.defaultCountryPlaceholder')}
                    onChange={(e) => handleField('defaultCountry', e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-city" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.defaultCity')}
                  </label>
                  <InputField
                    id="set-city"
                    type="text"
                    value={isDemo ? founderProfile.defaultCity : settings.defaultCity}
                    placeholder={t('settings.defaultCityPlaceholder')}
                    onChange={(e) => handleField('defaultCity', e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-tax" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.defaultTaxRate')}
                  </label>
                  <InputField
                    id="set-tax"
                    type="number"
                    min={0}
                    max={45}
                    value={settings.defaultTaxRatePct}
                    onChange={(e) =>
                      handleField('defaultTaxRatePct', Math.max(0, Number(e.target.value) || 0))
                    }
                    className="font-mono-num"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-num-fmt" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.numberFormatLabel')}
                  </label>
                  <SelectField
                    id="set-num-fmt"
                    value={activeNumberFmt}
                    onChange={(e) => handleField('numberFormat', e.target.value as NumberFormatMode)}
                  >
                    <option value="standard">
                      {activeCurrency === 'EGP'
                        ? t('settings.numberFormatStandard')
                        : `${t('settings.numberFormatStandard').split('(')[0].trim()} (${formatCurrency(45315, { currency: activeCurrency, compact: false })})`}
                    </option>
                    <option value="compact">
                      {activeCurrency === 'EGP'
                        ? t('settings.numberFormatCompact')
                        : `${t('settings.numberFormatCompact').split('(')[0].trim()} (${formatCurrency(45315, { currency: activeCurrency, compact: true })})`}
                    </option>
                  </SelectField>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-date-fmt" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.dateFormatLabel')}
                  </label>
                  <SelectField
                    id="set-date-fmt"
                    value={activeDateFmt}
                    onChange={(e) => handleField('dateFormat', e.target.value as DateFormatMode)}
                  >
                    <option value="medium">{t('settings.dateFormatMedium')}</option>
                    <option value="short">{t('settings.dateFormatShort')}</option>
                    <option value="iso">{t('settings.dateFormatIso')}</option>
                  </SelectField>
                </div>
              </div>
            </LedgerCard>
          )}

          {/* 3. Workspace Preferences & Demo Access */}
          {showSection('workspace') && (
            <LedgerCard className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Briefcase className="h-4 w-4 text-[var(--color-accent-soft)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.workspaceTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.workspaceSub')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="set-ws-name" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.workspaceNameLabel')}
                  </label>
                  <InputField
                    id="set-ws-name"
                    type="text"
                    value={settings.workspaceName ?? ''}
                    placeholder={t('settings.workspaceNamePlaceholder')}
                    onChange={(e) => handleField('workspaceName', e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-def-biz" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.defaultBusinessLabel')}
                  </label>
                  <SelectField
                    id="set-def-biz"
                    value={settings.defaultActiveBusinessId ?? ''}
                    onChange={(e) =>
                      handleField('defaultActiveBusinessId', e.target.value || null)
                    }
                  >
                    <option value="">{t('settings.defaultBusinessNone')}</option>
                    {personalPlans
                      .filter((p) => !p.archived)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </SelectField>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-def-period" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {t('settings.defaultPeriodLabel')}
                  </label>
                  <SelectField
                    id="set-def-period"
                    value={activePeriod}
                    onChange={(e) =>
                      handleField('defaultProjectionPeriod', e.target.value as FinancialPeriod)
                    }
                  >
                    {SYSTEM_PROJECTION_PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {t(`common.enums.period.${p}Full`)}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/70 border border-[var(--color-border)]">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                    {t('settings.demoAccessLabel')}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {isDemo ? t('settings.demoAccessActive') : t('settings.demoAccessPersonal')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!isDemo && (
                    <Button variant="secondary" size="sm" onClick={onRerunOnboarding}>
                      <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent-soft)]" />
                      <span>{t('settings.rerunOnboardingBtn')}</span>
                    </Button>
                  )}
                  {isDemo ? (
                    <Button variant="primary" size="sm" onClick={onExitDemoWorkspace}>
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('settings.exitDemoBtn')}</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={onEnterDemoWorkspace}>
                      <PlayCircle className="h-3.5 w-3.5 text-[var(--color-accent-soft)]" />
                      <span>{t('settings.enterDemoBtn')}</span>
                    </Button>
                  )}
                </div>
              </div>
            </LedgerCard>
          )}

          {/* 4. Appearance */}
          {showSection('appearance') && (
            <LedgerCard variant="elevated" className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center shrink-0">
                    <Palette className="h-4 w-4 text-[var(--color-accent-soft)]" />
                  </div>
                  <div>
                    <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                      {t('settings.appearanceTitle')}
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                      {t('settings.appearanceDesc')}
                    </p>
                  </div>
                </div>

                <div
                  role="tablist"
                  aria-label={t('settings.appearanceAria')}
                  className="inline-flex items-center gap-1 p-1 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] shrink-0 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={theme === 'dark'}
                    onClick={() => onSetTheme('dark')}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>{t('settings.darkMode')}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={theme === 'light'}
                    onClick={() => onSetTheme('light')}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer ${
                      theme === 'light'
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>{t('settings.lightMode')}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)]">
                <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                  {t('settings.accentLabel')}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'burgundy' as AccentPreset, label: t('settings.accentBurgundy'), swatch: '#E11D5B' },
                      { id: 'crimson' as AccentPreset, label: t('settings.accentCrimson'), swatch: '#BE123C' },
                      { id: 'gold' as AccentPreset, label: t('settings.accentGold'), swatch: '#D97757' },
                    ]
                  ).map((acc) => {
                    const active = activeAccent === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => handleField('accentPreset', acc.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-[var(--color-accent-subtle)] text-[var(--color-text-primary)] border-[var(--color-accent-border)]'
                            : 'bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-white/25"
                          style={{ backgroundColor: acc.swatch }}
                        />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </LedgerCard>
          )}

          {/* 5. Scenario Multipliers */}
          {showSection('scenarios') && (
            <LedgerCard className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Sliders className="h-4 w-4 text-[var(--color-accent)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.scenariosTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.scenariosSub')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] p-4 space-y-3.5">
                  <StatusBadge tone="positive">{t('settings.optimisticBadge')}</StatusBadge>
                  <div className="space-y-1.5">
                    <label htmlFor="set-opt-vol" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('settings.optVolBoost')}
                    </label>
                    <InputField
                      id="set-opt-vol"
                      type="number"
                      min={5}
                      max={100}
                      value={settings.optimisticVolumeBoostPct}
                      onChange={(e) =>
                        handleField('optimisticVolumeBoostPct', Number(e.target.value) || 0)
                      }
                      className="font-mono-num bg-[var(--color-surface-primary)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="set-opt-cost" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('settings.optCostRelief')}
                    </label>
                    <InputField
                      id="set-opt-cost"
                      type="number"
                      min={0}
                      max={50}
                      value={settings.optimisticCostReliefPct}
                      onChange={(e) =>
                        handleField('optimisticCostReliefPct', Number(e.target.value) || 0)
                      }
                      className="font-mono-num bg-[var(--color-surface-primary)]"
                    />
                  </div>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-subtle)] p-4 space-y-3.5">
                  <StatusBadge tone="danger">{t('settings.pessimisticBadge')}</StatusBadge>
                  <div className="space-y-1.5">
                    <label htmlFor="set-pes-vol" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('settings.pesVolDrop')}
                    </label>
                    <InputField
                      id="set-pes-vol"
                      type="number"
                      min={5}
                      max={80}
                      value={settings.pessimisticVolumeDropPct}
                      onChange={(e) =>
                        handleField('pessimisticVolumeDropPct', Number(e.target.value) || 0)
                      }
                      className="font-mono-num bg-[var(--color-surface-primary)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="set-pes-cost" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                      {t('settings.pesCostSpike')}
                    </label>
                    <InputField
                      id="set-pes-cost"
                      type="number"
                      min={0}
                      max={100}
                      value={settings.pessimisticCostSpikePct}
                      onChange={(e) =>
                        handleField('pessimisticCostSpikePct', Number(e.target.value) || 0)
                      }
                      className="font-mono-num bg-[var(--color-surface-primary)]"
                    />
                  </div>
                </div>
              </div>
            </LedgerCard>
          )}

          {/* 6. Backend AI Server Connection */}
          {showSection('backend') && (
            <LedgerCard className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Server className="h-4 w-4 text-[var(--color-accent)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.backendTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.backendDescBase')}{' '}
                    {builtInApiUrl
                      ? t('settings.backendDescBuiltIn')
                      : isNative()
                        ? t('settings.backendDescNative')
                        : t('settings.backendDescWeb')}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="set-api-url" className="sr-only">
                  {t('settings.backendUrlAria')}
                </label>
                <InputField
                  id="set-api-url"
                  type="url"
                  dir="ltr"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder={
                    builtInApiUrl
                      ? t('settings.placeholderBuiltIn', { url: builtInApiUrl })
                      : isNative()
                        ? t('settings.placeholderNative')
                        : t('settings.placeholderWeb')
                  }
                  className="flex-1 font-mono-num"
                />
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="secondary" onClick={handleSaveApiUrl}>
                    {t('settings.saveUrl')}
                  </Button>
                  {hasCustomOverride && (
                    <Button variant="ghost" onClick={handleResetApiUrl}>
                      {t('settings.useDefault')}
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    onClick={() => void handleTestBackend()}
                    disabled={apiTestStatus.tone === 'loading'}
                  >
                    {apiTestStatus.tone === 'loading' && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>{t('settings.testConnection')}</span>
                  </Button>
                </div>
              </div>

              <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                {t('settings.activeTargetLabel')}{' '}
                <span className="text-[var(--color-text-secondary)]" dir="ltr">
                  {resolveApiBaseUrl()
                    ? `${resolveApiBaseUrl()} (${hasCustomOverride ? t('settings.targetCustom') : t('settings.targetBuiltIn')})`
                    : isNative()
                      ? t('settings.targetNotSet')
                      : t('settings.targetSameOrigin')}
                </span>
              </p>

              {apiTestStatus.tone === 'error' && apiTestStatus.message && (
                <ErrorBanner title={t('settings.healthFailedTitle')} message={apiTestStatus.message} />
              )}

              {apiTestStatus.tone === 'ok' && apiTestStatus.message && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] px-3.5 py-2.5 text-xs flex items-center gap-2 text-[var(--color-positive)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{apiTestStatus.message}</span>
                </div>
              )}

              {apiTestStatus.tone === 'loading' && apiTestStatus.message && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-secondary)] px-3.5 py-2.5 text-xs flex items-center gap-2 text-[var(--color-text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0 text-[var(--color-accent)]" />
                  <span>{apiTestStatus.message}</span>
                </div>
              )}
            </LedgerCard>
          )}

          {/* 7. Workspace Data, Backup & Recovery */}
          {showSection('data') && (
            <LedgerCard className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Database className="h-4 w-4 text-[var(--color-analytical)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.dataTitle')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('settings.dataSub')}
                  </p>
                </div>
              </div>

              {importError && (
                <ErrorBanner title={t('settings.importErrorTitle')} message={importError} />
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="secondary" size="sm" onClick={() => void onExportBackup()}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('settings.exportJson')}</span>
                </Button>

                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => void handleImportFile(e)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => backupInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t('settings.importJson')}</span>
                </Button>

                {hasRecoveryBackup && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmRestoreOpen(true)}
                  >
                    <History className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                    <span>{t('settings.restoreBackupBtn')}</span>
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmClearDemoOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--color-warning)]" />
                  <span>{t('settings.clearDemoBtn')}</span>
                </Button>

                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('settings.resetDemoBtn')}</span>
                </Button>
              </div>

              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/70 border border-[var(--color-border)] space-y-1">
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  {t('settings.syncBoundaryTitle')}
                </p>
                <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                  {t('settings.syncBoundaryDesc')}
                </p>
              </div>
            </LedgerCard>
          )}

          {/* 8. About NISTER */}
          {showSection('about') && (
            <LedgerCard variant="elevated" className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
              <NisterLogo className="h-14 w-14 shrink-0" />
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    {t('settings.aboutTitle')}
                  </h2>
                  <StatusBadge tone="accent">{t('settings.aboutVersion')}</StatusBadge>
                </div>
                <p className="text-xs font-medium text-[var(--color-accent-soft)]">
                  {t('settings.aboutSubtitle')}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {t('settings.aboutDesc')}
                </p>
              </div>
            </LedgerCard>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearDemoOpen}
        title={t('settings.clearDemoDialogTitle')}
        message={t('settings.clearDemoDialogMsg')}
        confirmLabel={t('settings.clearDemoDialogConfirm')}
        onConfirm={() => {
          setConfirmClearDemoOpen(false);
          onClearDemoData();
        }}
        onCancel={() => setConfirmClearDemoOpen(false)}
      />

      <ConfirmDialog
        open={confirmRestoreOpen}
        title={t('settings.restoreBackupDialogTitle')}
        message={t('settings.restoreBackupDialogMsg')}
        confirmLabel={t('settings.restoreBackupDialogConfirm')}
        onConfirm={() => {
          setConfirmRestoreOpen(false);
          onRestoreBackup();
        }}
        onCancel={() => setConfirmRestoreOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title={t('settings.resetDialogTitle')}
        message={t('settings.resetDialogMsg')}
        confirmLabel={t('settings.resetDialogConfirm')}
        danger
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetWorkspace();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
