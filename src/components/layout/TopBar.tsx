import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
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
  Check,
} from 'lucide-react';
import type {
  ActivityLogItem,
  BusinessPlan,
  FounderSettings,
  NavSection,
} from '../../types/nexora';
import { SIDEBAR_NAV_ITEMS } from './Sidebar';
import { Button, IconButton, SearchInput, StatusBadge } from '../common/UiPrimitives';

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
  const [planMenuOpen, setPlanMenuOpen] = useState(false);
  const topBarRef = useRef<HTMLElement | null>(null);

  const currentSectionLabel =
    SIDEBAR_NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Overview';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setProfileMenuOpen(false);
        setPlanMenuOpen(false);
        setHelpOpen(false);
        onToggleNotifications(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (topBarRef.current && !topBarRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
        setPlanMenuOpen(false);
        onToggleNotifications(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [onToggleNotifications]);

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
          kind: 'Module',
          label: nav.label,
          sublabel: 'Navigate to screen',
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
          kind: 'Venture',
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
          kind: 'Scenario',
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
      <header
        ref={topBarRef}
        className="sticky top-0 z-[var(--z-sticky)] safe-pt bg-[var(--color-surface-primary)] border-b border-[var(--color-border)]"
      >
        <div className="h-[var(--topbar-height)] px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Mobile Drawer Trigger + Context Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <IconButton
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden -ml-1.5"
            >
              <Menu className="h-5 w-5" />
            </IconButton>

            <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              {/* Plan Switcher */}
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    setPlanMenuOpen((v) => !v);
                    setProfileMenuOpen(false);
                    onToggleNotifications(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] transition-colors cursor-pointer max-w-[190px]"
                  title="Switch active venture model"
                >
                  <span className="truncate">{activePlan.name}</span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-[var(--color-text-muted)]" />
                </button>

                {planMenuOpen && (
                  <div className="absolute left-0 top-9 z-[var(--z-dropdown)] w-64 rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-md)] py-1">
                    <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Venture Models ({plans.length})
                    </p>
                    <div className="max-h-56 overflow-y-auto">
                      {plans.map((p) => {
                        const selected = p.id === activePlan.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              onSelectPlan(p.id);
                              setPlanMenuOpen(false);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--color-surface-secondary)] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--color-text-primary)] truncate">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                                {p.industry}
                              </p>
                            </div>
                            {selected && (
                              <Check className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <span className="text-[var(--color-border-interactive)] hidden md:inline">/</span>
              <span className="font-display font-semibold text-[var(--color-text-primary)] whitespace-nowrap truncate">
                {currentSectionLabel}
              </span>
            </div>
          </div>

          {/* Center: Global Search */}
          <div className="relative flex-1 max-w-sm hidden md:block">
            <SearchInput
              id="topbar-global-search"
              name="globalSearch"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search modules, ventures, or scenarios..."
              aria-label="Search modules, ventures, or scenarios"
            />
            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-10 z-[var(--z-dropdown)] rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-md)] overflow-hidden">
                {searchResults.length === 0 ? (
                  <p className="p-3 text-xs text-[var(--color-text-muted)]">
                    No matching modules, ventures, or scenarios.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onMouseDown={() => {
                          res.action();
                          setSearchQuery('');
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--color-surface-secondary)] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                            {res.label}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                            {res.sublabel}
                          </p>
                        </div>
                        <StatusBadge tone="accent">{res.kind}</StatusBadge>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications, Help Center, Theme Switcher, Founder Menu */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="relative">
              <IconButton
                active={notificationsOpen}
                onClick={() => {
                  onToggleNotifications(!notificationsOpen);
                  setProfileMenuOpen(false);
                  setPlanMenuOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell className="h-4 w-4" />
                {activityLog.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--color-analytical)]" />
                )}
              </IconButton>

              {notificationsOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-[calc(var(--safe-top)+3.75rem)] sm:top-11 z-[var(--z-dropdown)] w-80 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-md)] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--color-border)] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                      Simulation & Risk Activity
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleNotifications(false)}
                      aria-label="Close notifications"
                      className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--color-border)]">
                    {activityLog.slice(0, 6).map((item) => (
                      <div key={item.id} className="px-4 py-2.5 space-y-0.5">
                        <p className="text-xs font-medium text-[var(--color-text-primary)]">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-secondary)]">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <IconButton
              onClick={() => setHelpOpen(true)}
              aria-label="Help Center"
              title="Help Center & Accounting Equations"
            >
              <HelpCircle className="h-4 w-4" />
            </IconButton>

            <IconButton
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--color-warning)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--color-accent)]" />
              )}
            </IconButton>

            {/* Founder Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  onToggleNotifications(false);
                  setPlanMenuOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                className="inline-flex items-center gap-2 min-h-[38px] pl-1.5 pr-2 py-1 rounded-[var(--radius-md)] hover:bg-[var(--color-surface-secondary)] transition-colors cursor-pointer"
              >
                <span className="h-7 w-7 rounded-[var(--radius-sm)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] text-[var(--color-accent)] text-[11px] font-mono-num font-bold flex items-center justify-center">
                  {settings.founderName.slice(0, 2).toUpperCase() || 'NX'}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                  {settings.founderName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-11 z-[var(--z-dropdown)] w-56 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-md)] py-1.5">
                  <div className="px-3.5 py-2 border-b border-[var(--color-border)]">
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {settings.founderName}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      {settings.defaultCity}, {settings.defaultCountry}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('businesses');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] flex items-center gap-2 cursor-pointer"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                    <span>My Businesses ({plans.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    <span>Workspace Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchDemoWalkthrough();
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[var(--color-accent)] hover:bg-[var(--color-surface-secondary)] flex items-center gap-2 font-semibold cursor-pointer"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>Open Nova Coffee Lab Demo</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Help Center & Accounting Equations Modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-center-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] p-6 space-y-5 shadow-[var(--shadow-modal)] max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[var(--color-accent)]" />
                <div>
                  <h2
                    id="help-center-title"
                    className="text-base font-bold text-[var(--color-text-primary)]"
                  >
                    NEXORA Help Center & Accounting Methodology
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Deterministic formulas powering every screen and demo walkthrough
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help modal"
                className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text-primary)]">
                Deterministic Financial Equations
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono-num text-[11px]">
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Revenue = Effective Price × Units Sold
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Variable Costs = Unit Cost × (1 + Waste%) × Units
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Gross Profit = Revenue − Variable Costs
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Net Profit = Operating Profit − Taxes
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Break-Even = Fixed Costs ÷ Contribution Margin
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
                  Cash Balance = Opening + Inflows − Outflows
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text-primary)]">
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
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setHelpOpen(false);
                  onLaunchDemoWalkthrough();
                }}
              >
                Jump to Digital Twin Demo
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
