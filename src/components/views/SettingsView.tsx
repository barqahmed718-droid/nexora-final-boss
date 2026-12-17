import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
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
} from 'lucide-react';
import type { BusinessPlan, FounderSettings } from '../../types/nexora';
import {
  Button,
  ConfirmDialog,
  ErrorBanner,
  InputField,
  LedgerCard,
  SegmentedControl,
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
  theme: 'dark' | 'light';
  onSetTheme: (theme: 'dark' | 'light') => void;
  onUpdateSettings: (next: FounderSettings) => void;
  onResetWorkspace: () => void;
}

type SettingsCategory = 'all' | 'appearance' | 'profile' | 'scenarios' | 'backend' | 'data';

const CATEGORY_OPTIONS: ReadonlyArray<{ id: SettingsCategory; label: string }> = [
  { id: 'all', label: 'All Settings' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'profile', label: 'Founder & Region' },
  { id: 'scenarios', label: 'Scenario Calibration' },
  { id: 'backend', label: 'AI Server' },
  { id: 'data', label: 'Workspace Data' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  plans,
  theme,
  onSetTheme,
  onUpdateSettings,
  onResetWorkspace,
}) => {
  const [category, setCategory] = useState<SettingsCategory>('all');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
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

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const showSection = (target: Exclude<SettingsCategory, 'all'>) =>
    category === 'all' || category === target;

  const handleSaveApiUrl = () => {
    try {
      const saved = setConfiguredApiBaseUrl(apiUrlInput);
      setApiUrlInput(saved);
      setHasCustomOverride(Boolean(saved));
      setApiTestStatus({
        tone: 'ok',
        message: saved
          ? `Saved custom backend URL: ${saved}`
          : builtInApiUrl
            ? `Cleared custom override. Using built-in cloud backend (${builtInApiUrl}).`
            : 'Cleared custom URL. Using default origin.',
      });
    } catch (err: unknown) {
      setApiTestStatus({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Invalid backend server URL.',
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
        ? `Restored built-in cloud backend (${builtInApiUrl}).`
        : 'Cleared custom override. Using same-origin (/api).',
    });
  };

  const handleTestBackend = async () => {
    setApiTestStatus({ tone: 'loading', message: 'Checking backend health...' });
    try {
      const saved = setConfiguredApiBaseUrl(apiUrlInput);
      setApiUrlInput(saved);
      setHasCustomOverride(Boolean(saved));
      const res = await checkBackendHealth();
      setApiTestStatus({
        tone: res.aiConfigured ? 'ok' : 'error',
        message: res.aiConfigured
          ? `Connected to ${res.target} · Gemini AI Ready`
          : `Connected to ${res.target}, but GEMINI_API_KEY is not configured on the server.`,
      });
    } catch (err: unknown) {
      setApiTestStatus({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not reach backend server.',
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

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      plans,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexora-workspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="pb-5 border-b border-[var(--color-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="font-semibold text-[var(--color-analytical)]">
              Workspace Configuration
            </span>
            <span>/</span>
            <span className="font-mono-num">{plans.length} Local Models</span>
          </div>
          <h1 className="nexora-page-title text-[var(--color-text-primary)]">
            Settings & Simulation Calibration
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Configure appearance, founder regional defaults, scenario preset bounds, backend AI
            connectivity, and local JSON backup recovery.
          </p>
        </div>

        <div className="shrink-0 self-start lg:self-auto">
          {savedNotice ? (
            <StatusBadge tone="positive">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Saved locally</span>
            </StatusBadge>
          ) : (
            <StatusBadge tone="neutral">Auto-saved in browser storage</StatusBadge>
          )}
        </div>
      </header>

      {/* Mobile Category Filter */}
      <div className="lg:hidden">
        <SegmentedControl
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
          ariaLabel="Filter settings categories"
          size="xs"
        />
      </div>

      {/* 3 / 9 Asymmetric Calibration Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Desktop Category Navigation */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20">
          <LedgerCard variant="inset" className="p-2.5 space-y-1">
            <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Categories
            </p>
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[38px] px-3 py-2 rounded-[var(--radius-md)] text-xs font-medium text-left transition-colors cursor-pointer ${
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

        {/* Calibration Panels */}
        <div className="lg:col-span-9 space-y-5">
          {/* Appearance */}
          {showSection('appearance') && (
            <LedgerCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Palette className="h-4 w-4 text-[var(--color-accent)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Interface Theme
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Precision Financial Terminal dark mode is the primary workspace; switch to
                    high-contrast editorial light mode anytime.
                  </p>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Select interface theme"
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
                  <span>Dark Mode</span>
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
                  <span>Light Mode</span>
                </button>
              </div>
            </LedgerCard>
          )}

          {/* Founder Profile & Regional Defaults */}
          {showSection('profile') && (
            <LedgerCard className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <User className="h-4 w-4 text-[var(--color-analytical)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Founder Profile & Regional Defaults
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Used to prefill new venture blueprints, Discovery queries, and exported dossiers.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-founder-name"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Founder Name
                  </label>
                  <InputField
                    id="set-founder-name"
                    type="text"
                    value={settings.founderName}
                    onChange={(e) => handleField('founderName', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-founder-role"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Role / Title
                  </label>
                  <InputField
                    id="set-founder-role"
                    type="text"
                    value={settings.founderRole}
                    onChange={(e) => handleField('founderRole', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-country"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Default Country
                  </label>
                  <InputField
                    id="set-country"
                    type="text"
                    value={settings.defaultCountry}
                    onChange={(e) => handleField('defaultCountry', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-city"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Default City
                  </label>
                  <InputField
                    id="set-city"
                    type="text"
                    value={settings.defaultCity}
                    onChange={(e) => handleField('defaultCity', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="set-tax"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Default Tax Rate (%)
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
              </div>
            </LedgerCard>
          )}

          {/* Scenario Multipliers */}
          {showSection('scenarios') && (
            <LedgerCard className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Sliders className="h-4 w-4 text-[var(--color-accent)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Digital Twin Scenario Multipliers
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Control how Optimistic and Pessimistic preset buttons adjust baseline assumptions.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-positive-border)] bg-[var(--color-positive-subtle)] p-4 space-y-3.5">
                  <StatusBadge tone="positive">Optimistic Upside Bounds</StatusBadge>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="set-opt-vol"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Optimistic Sales Volume Boost (%)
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
                    <label
                      htmlFor="set-opt-cost"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Optimistic Bulk Cost Relief (%)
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
                  <StatusBadge tone="danger">Pessimistic Stress Bounds</StatusBadge>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="set-pes-vol"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Pessimistic Sales Volume Drop (%)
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
                    <label
                      htmlFor="set-pes-cost"
                      className="block text-xs font-medium text-[var(--color-text-secondary)]"
                    >
                      Pessimistic Raw Material Cost Spike (%)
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

          {/* Backend AI Server Connection */}
          {showSection('backend') && (
            <LedgerCard className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border)]">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Server className="h-4 w-4 text-[var(--color-accent)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Backend AI Server Connection
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Gemini API credentials stay strictly on the Express backend.{' '}
                    {builtInApiUrl
                      ? 'This build is pre-configured with the hosted HTTPS cloud backend. Enter a URL below only if you want an optional custom override.'
                      : isNative()
                        ? 'On Android, enter your hosted HTTPS backend URL (or build with VITE_API_BASE_URL).'
                        : 'Leave blank on the web to use the same-origin server (/api), or enter a custom backend URL.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="set-api-url" className="sr-only">
                  Backend AI Server URL
                </label>
                <InputField
                  id="set-api-url"
                  type="url"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder={
                    builtInApiUrl
                      ? `Optional custom override (default: ${builtInApiUrl})`
                      : isNative()
                        ? 'https://your-nexora-backend.onrender.com'
                        : 'Leave blank for same-origin (/api)'
                  }
                  className="flex-1 font-mono-num"
                />
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="secondary" onClick={handleSaveApiUrl}>
                    Save URL
                  </Button>
                  {hasCustomOverride && (
                    <Button variant="ghost" onClick={handleResetApiUrl}>
                      Use Default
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
                    <span>Test Connection</span>
                  </Button>
                </div>
              </div>

              <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">
                Active target:{' '}
                <span className="text-[var(--color-text-secondary)]">
                  {resolveApiBaseUrl()
                    ? `${resolveApiBaseUrl()} (${hasCustomOverride ? 'Custom Override' : 'Built-in Cloud Server'})`
                    : isNative()
                      ? 'Not set (Android requires hosted HTTPS URL)'
                      : 'Same-origin (/api)'}
                </span>
              </p>

              {apiTestStatus.tone === 'error' && apiTestStatus.message && (
                <ErrorBanner title="Backend Health Check Failed" message={apiTestStatus.message} />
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

          {/* Workspace Data & Recovery */}
          {showSection('data') && (
            <LedgerCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  <Database className="h-4 w-4 text-[var(--color-analytical)]" />
                </div>
                <div>
                  <h2 className="nexora-section-title text-[var(--color-text-primary)]">
                    Workspace Data & Recovery
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    All business models, saved scenarios, and generated reports persist locally in
                    your browser.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button variant="secondary" size="sm" onClick={handleExportJson}>
                  <Download className="h-3.5 w-3.5" />
                  <span>Export JSON Backup</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset to Demo Default</span>
                </Button>
              </div>
            </LedgerCard>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Workspace to Nova Coffee Lab Demo?"
        message="This will clear custom plans and saved reports stored locally in this browser and restore the default Nova Coffee Lab (EGP 50,000) demo workspace."
        confirmLabel="Reset Workspace"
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
