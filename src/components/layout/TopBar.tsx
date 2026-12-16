import React, { useMemo, useState } from 'react';
import {
  Menu,
  Search,
  Bell,
  HelpCircle,
  Sun,
  Moon,
  ChevronDown,
  X,
  BookOpen,
  PlayCircle,
  Settings,
  Briefcase,
} from 'lucide-react';
import type {
  ActivityLogItem,
  BusinessPlan,
  FounderSettings,
  NavSection,
} from '../../types/nexora';
import { SIDEBAR_NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  activePlan: BusinessPlan;
  plans: BusinessPlan[];
  settings: FounderSettings;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection) => void;
  onSelectPlan: (planId: string) => void;
  activityLog: ActivityLogItem[];
  notificationsOpen: boolean;
  onToggleNotifications: (open: boolean) => void;
  onLaunchDemoWalkthrough: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  activePlan,
  plans,
  settings,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onNavigate,
  onSelectPlan,
  activityLog,
  notificationsOpen,
  onToggleNotifications,
  onLaunchDemoWalkthrough,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const currentSectionLabel =
    SIDEBAR_NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Overview';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      kind: string;
      label: string;
      sublabel: string;
      action: () => void;
    }> = [];

    for (const nav of SIDEBAR_NAV_ITEMS) {
      if (nav.label.toLowerCase().includes(q)) {
        results.push({
          id: `nav-${nav.id}`,
          kind: 'Workspace',
          label: nav.label,
          sublabel: 'Navigate to module',
          action: () => onNavigate(nav.id),
        });
      }
    }

    for (const p of plans) {
      if (
        p.name.toLowerCase().includes(q) ||
        p.industry.toLowerCase().includes(q)
      ) {
        results.push({
          id: `plan-${p.id}`,
          kind: 'Business Model',
          label: p.name,
          sublabel: `${p.industry} · ${p.location}`,
          action: () => {
            onSelectPlan(p.id);
            onNavigate('overview');
          },
        });
      }
    }

    for (const s of activePlan.savedScenarios) {
      if (s.name.toLowerCase().includes(q)) {
        results.push({
          id: `scen-${s.id}`,
          kind: 'Saved Scenario',
          label: s.name,
          sublabel: `${s.mode.toUpperCase()} · ${activePlan.name}`,
          action: () => onNavigate('simulator'),
        });
      }
    }

    return results.slice(0, 7);
  }, [searchQuery, plans, activePlan, onNavigate, onSelectPlan]);

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-[#0D1226]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#242B4D] px-4 sm:px-6 flex items-center justify-between gap-4 transition-colors">
        {/* Left: Mobile drawer trigger + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-md"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <span className="text-slate-400 dark:text-[#8992AA] hidden md:inline truncate max-w-[180px]">
              {activePlan.name}
            </span>
            <span className="text-slate-300 dark:text-slate-600 hidden md:inline">/</span>
            <span className="font-semibold text-slate-900 dark:text-[#F7F8FC] whitespace-nowrap truncate">
              {currentSectionLabel}
            </span>
          </div>
        </div>

        {/* Center: Global Search */}
        <div className="relative flex-1 max-w-sm hidden md:block">
          <Search className="h-3.5 w-3.5 text-slate-400 dark:text-[#8992AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules, businesses, or scenarios..."
            className="w-full rounded-lg bg-slate-100 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-[#F7F8FC] placeholder:text-slate-400 dark:placeholder:text-[#8992AA] focus:outline-none focus:border-[#7957FF]"
          />
          {searchFocused && searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-10 z-50 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#141A35] shadow-2xl overflow-hidden">
              {searchResults.length === 0 ? (
                <p className="p-3 text-xs text-slate-500 dark:text-[#8992AA]">
                  No matching pages, businesses, or scenarios.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#242B4D]">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onMouseDown={() => {
                        res.action();
                        setSearchQuery('');
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#1B2246] transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {res.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8992AA] truncate">
                          {res.sublabel}
                        </p>
                      </div>
                      <span className="text-[10px] font-medium text-[#7957FF] dark:text-[#35D8F2] shrink-0">
                        {res.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Notifications, Help Center, Theme Switcher, User Profile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Notifications Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                onToggleNotifications(!notificationsOpen);
                setProfileMenuOpen(false);
              }}
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#8992AA] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#141A35] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {activityLog.length > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#35D8F2]" />
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#141A35] shadow-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#242B4D] flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Simulation & Risk Activity
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleNotifications(false)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-[#242B4D]">
                  {activityLog.slice(0, 6).map((item) => (
                    <div key={item.id} className="px-4 py-2.5 space-y-0.5">
                      <p className="text-xs font-medium text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8992AA]">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Help Center */}
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Help Center"
            title="Help Center & Demo Guide"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#8992AA] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#141A35] transition-colors"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#8992AA] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#141A35] transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#F6B94A]" />
            ) : (
              <Moon className="h-4 w-4 text-[#7957FF]" />
            )}
          </button>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                onToggleNotifications(false);
              }}
              className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#141A35] transition-colors"
            >
              <span className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7957FF] to-[#35D8F2] text-white text-[11px] font-bold flex items-center justify-center">
                {settings.founderName.slice(0, 2).toUpperCase() || 'NX'}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-[#F7F8FC] whitespace-nowrap">
                {settings.founderName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#141A35] shadow-2xl py-1.5">
                <div className="px-3.5 py-2 border-b border-slate-100 dark:border-[#242B4D]">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {settings.founderName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8992AA]">
                    {settings.defaultCity}, {settings.defaultCountry}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('businesses');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2246] flex items-center gap-2"
                >
                  <Briefcase className="h-3.5 w-3.5 text-[#35D8F2]" />
                  <span>My Businesses ({plans.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2246] flex items-center gap-2"
                >
                  <Settings className="h-3.5 w-3.5 text-[#7957FF]" />
                  <span>Workspace Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLaunchDemoWalkthrough();
                    setProfileMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-[#7957FF] dark:text-[#35D8F2] hover:bg-slate-50 dark:hover:bg-[#1B2246] flex items-center gap-2 font-medium"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>Open Nova Coffee Lab Demo</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Help Center & Accounting Formulas Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-[#242B4D] bg-white dark:bg-[#10152B] p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-[#242B4D]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[#7957FF]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    NEXORA Help Center & Accounting Methodology
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#8992AA]">
                    Deterministic formulas powering every screen and demo walkthrough
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">
                Deterministic Financial Equations
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono-num text-[11px]">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Revenue = Effective Price × Units Sold
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Variable Costs = Unit Cost × (1 + Waste%) × Units
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Gross Profit = Revenue − Variable Costs
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Net Profit = Operating Profit − Taxes
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Break-Even = Fixed Costs ÷ Contribution Margin
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
                  Cash Balance = Opening + Inflows − Outflows
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">
                Nova Coffee Lab (EGP 50,000) — Guided Demo Journey
              </p>
              <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                <li>Review the baseline KPIs and 6 live charts on Overview.</li>
                <li>Open Digital Twin Simulator and test +20% raw material cost.</li>
                <li>Reduce monthly demand by 15% or switch to Pessimistic Scenario.</li>
                <li>Compare Baseline vs. Pessimistic in Scenario Laboratory.</li>
                <li>Open AI Business Advisor to ask why profit & break-even shifted.</li>
                <li>Save the scenario and generate a PDF/CSV Executive Report.</li>
              </ol>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  onLaunchDemoWalkthrough();
                }}
                className="px-4 py-2 rounded-lg bg-[#7957FF] hover:bg-[#6642F0] text-white text-xs font-semibold"
              >
                Jump to Digital Twin Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

