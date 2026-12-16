import React, { useState } from 'react';
import { Download, RotateCcw, CheckCircle2, Sun, Moon } from 'lucide-react';
import type { BusinessPlan, FounderSettings } from '../../types/nexora';
import { ConfirmDialog } from '../common/UiPrimitives';

interface SettingsViewProps {
  settings: FounderSettings;
  plans: BusinessPlan[];
  theme: 'dark' | 'light';
  onSetTheme: (theme: 'dark' | 'light') => void;
  onUpdateSettings: (next: FounderSettings) => void;
  onResetWorkspace: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  plans,
  theme,
  onSetTheme,
  onUpdateSettings,
  onResetWorkspace,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleField = <K extends keyof FounderSettings>(
    key: K,
    value: FounderSettings[K]
  ) => {
    onUpdateSettings({ ...settings, [key]: value });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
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
    <div className="space-y-7 max-w-4xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F7F8FC]">
            Settings & Simulation Calibration
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#8992AA] mt-1">
            Personalize your founder profile, appearance mode, default tax & location parameters,
            and scenario preset multipliers.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#31C48D]">
            <CheckCircle2 className="h-4 w-4" />
            <span>Saved locally</span>
          </span>
        )}
      </header>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Interface Theme</h2>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] mt-0.5">
            Midnight Navy Dark Mode is the primary NEXORA experience; switch to Light Mode anytime.
          </p>
        </div>
        <div className="flex items-center gap-2 p-1 rounded-lg bg-slate-100 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              theme === 'dark'
                ? 'bg-[#7957FF] text-white'
                : 'text-slate-600 dark:text-[#8992AA]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Dark Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              theme === 'light'
                ? 'bg-[#7957FF] text-white'
                : 'text-slate-600 dark:text-[#8992AA]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Light Mode</span>
          </button>
        </div>
      </section>

      {/* Founder Profile */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Founder Profile & Regional Defaults
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Founder Name
            </span>
            <input
              type="text"
              value={settings.founderName}
              onChange={(e) => handleField('founderName', e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Role / Title
            </span>
            <input
              type="text"
              value={settings.founderRole}
              onChange={(e) => handleField('founderRole', e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Default Country
            </span>
            <input
              type="text"
              value={settings.defaultCountry}
              onChange={(e) => handleField('defaultCountry', e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Default City
            </span>
            <input
              type="text"
              value={settings.defaultCity}
              onChange={(e) => handleField('defaultCity', e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Default Tax Rate (%)
            </span>
            <input
              type="number"
              min={0}
              max={45}
              value={settings.defaultTaxRatePct}
              onChange={(e) =>
                handleField('defaultTaxRatePct', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
        </div>
      </section>

      {/* Scenario Multipliers */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Digital Twin Scenario Multipliers
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] mt-0.5">
            Control how Optimistic and Pessimistic preset buttons adjust baseline assumptions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Optimistic Sales Volume Boost (%)
            </span>
            <input
              type="number"
              min={5}
              max={100}
              value={settings.optimisticVolumeBoostPct}
              onChange={(e) =>
                handleField('optimisticVolumeBoostPct', Number(e.target.value) || 0)
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Optimistic Bulk Cost Relief (%)
            </span>
            <input
              type="number"
              min={0}
              max={50}
              value={settings.optimisticCostReliefPct}
              onChange={(e) =>
                handleField('optimisticCostReliefPct', Number(e.target.value) || 0)
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Pessimistic Sales Volume Drop (%)
            </span>
            <input
              type="number"
              min={5}
              max={80}
              value={settings.pessimisticVolumeDropPct}
              onChange={(e) =>
                handleField('pessimisticVolumeDropPct', Number(e.target.value) || 0)
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Pessimistic Raw Material Cost Spike (%)
            </span>
            <input
              type="number"
              min={0}
              max={100}
              value={settings.pessimisticCostSpikePct}
              onChange={(e) =>
                handleField('pessimisticCostSpikePct', Number(e.target.value) || 0)
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-300 dark:border-[#242B4D] px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#7957FF]"
            />
          </label>
        </div>
      </section>

      {/* Workspace Data */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Workspace Data</h2>
          <p className="text-xs text-slate-500 dark:text-[#8992AA] mt-0.5">
            All business models, saved scenarios, and generated reports persist locally in your
            browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#141A35] hover:bg-slate-200 dark:hover:bg-[#1B2246] border border-slate-200 dark:border-[#242B4D] text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON Backup</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF657A]/12 hover:bg-[#FF657A]/20 border border-[#FF657A]/35 text-rose-700 dark:text-[#FF657A] text-xs font-semibold whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Demo Default</span>
          </button>
        </div>
      </section>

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

