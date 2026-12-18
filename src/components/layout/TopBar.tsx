import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  Plus,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import type {
  ActivityLogItem,
  BusinessPlan,
  FounderSettings,
  NavSection,
  WorkspaceMode,
} from '../../types/nexora';
import {
  getFounderInitials,
  getLocalizedActivity,
  getLocalizedFounderProfile,
  getLocalizedPlanMeta,
  getLocalizedScenarioText,
} from '../../i18n/helpers';
import { SIDEBAR_NAV_ITEMS } from './Sidebar';
import { Button, IconButton, SearchInput, StatusBadge } from '../common/UiPrimitives';

interface TopBarProps {
  activeSection: NavSection;
  activePlan: BusinessPlan | null;
  plans: BusinessPlan[];
  settings: FounderSettings;
  workspaceMode: WorkspaceMode;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection) => void;
  onCreateBusiness: () => void;
  onSelectPlan: (planId: string) => void;
  activityLog: ActivityLogItem[];
  notificationsOpen: boolean;
  onToggleNotifications: (open: boolean) => void;
  onEnterDemoWorkspace: () => void;
  onExitDemoWorkspace: () => void;
  onLaunchDemoWalkthrough: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  activePlan,
  plans,
  settings,
  workspaceMode,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onNavigate,
  onCreateBusiness,
  onSelectPlan,
  activityLog,
  notificationsOpen,
  onToggleNotifications,
  onEnterDemoWorkspace,
  onExitDemoWorkspace,
  onLaunchDemoWalkthrough,
}) => {
  const { t, i18n } = useTranslation();
  const isDemo = workspaceMode === 'demo';
  const founderProfile = getLocalizedFounderProfile(settings, t, { isDemoWorkspace: isDemo });
  const activePlans = useMemo(() => plans.filter((p) => !p.archived), [plans]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [planMenuOpen, setPlanMenuOpen] = useState(false);
  const topBarRef = useRef<HTMLElement | null>(null);

  const activeNav = SIDEBAR_NAV_ITEMS.find((i) => i.id === activeSection);
  const currentSectionLabel = activeNav ? t(activeNav.labelKey) : t('common.nav.overview');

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
      const label = t(nav.labelKey);
      const enLabel = i18n.t(nav.labelKey, { lng: 'en' }).toLowerCase();
      const keywords = t(`common.topbar.searchKeywords.${nav.id}`).toLowerCase();
      if (
        label.toLowerCase().includes(q) ||
        enLabel.includes(q) ||
        keywords.includes(q) ||
        nav.id.toLowerCase().includes(q)
      ) {
        results.push({
          id: `nav-${nav.id}`,
          kind: t('common.topbar.searchKinds.module'),
          label,
          sublabel: t('common.topbar.searchNavigateSublabel'),
          action: () => onNavigate(nav.id),
        });
      }
    }

    for (const p of plans) {
      const planMeta = getLocalizedPlanMeta(p, t);
      if (
        p.name.toLowerCase().includes(q) ||
        planMeta.name.toLowerCase().includes(q) ||
        p.industry.toLowerCase().includes(q) ||
        planMeta.industry.toLowerCase().includes(q)
      ) {
        results.push({
          id: `plan-${p.id}`,
          kind: t('common.topbar.searchKinds.venture'),
          label: planMeta.name,
          sublabel: `${planMeta.industry} · ${planMeta.location}`,
          action: () => {
            onSelectPlan(p.id);
            onNavigate('overview');
          },
        });
      }
    }

    if (activePlan) {
      for (const s of activePlan.savedScenarios) {
        const localized = getLocalizedScenarioText(s, t);
        if (localized.name.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)) {
          results.push({
            id: `scen-${s.id}`,
            kind: t('common.topbar.searchKinds.scenario'),
            label: localized.name,
            sublabel: `${t(`common.enums.scenarioMode.${s.mode}`)} · ${activePlan.name}`,
            action: () => onNavigate('simulator'),
          });
        }
      }
    }

    return results.slice(0, 7);
  }, [searchQuery, plans, activePlan, onNavigate, onSelectPlan, t, i18n]);

  return (
    <>
      <header
        ref={topBarRef}
        className="sticky top-0 z-[var(--z-sticky)] safe-pt nexora-glass border-b border-[var(--color-border)]"
      >
        <div className="h-[var(--topbar-height)] px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Start: Mobile Drawer Trigger + Context Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <IconButton
              onClick={onOpenMobileMenu}
              aria-label={t('common.topbar.openMenuAria')}
              className="lg:hidden -ms-1"
            >
              <Menu className="h-5 w-5" />
            </IconButton>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              {/* Global Active Business Selector (Desktop & Mobile) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPlanMenuOpen((v) => !v);
                    setProfileMenuOpen(false);
                    onToggleNotifications(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)]/75 border border-[var(--color-border-interactive)] text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-accent-soft)] transition-all cursor-pointer max-w-[140px] sm:max-w-[210px]"
                  title={t('common.topbar.switchVentureTitle')}
                >
                  <Briefcase className="h-3.5 w-3.5 text-[var(--color-accent-soft)] shrink-0" />
                  <span className="truncate">
                    {activePlan ? getLocalizedPlanMeta(activePlan, t).name : t('common.topbar.noActiveBusiness')}
                  </span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-[var(--color-text-muted)]" />
                </button>

                {planMenuOpen && (
                  <div className="fixed sm:absolute start-4 sm:start-0 top-[calc(var(--safe-top)+4rem)] sm:top-10 z-[var(--z-dropdown)] w-72 max-w-[calc(100vw-2rem)] rounded-[var(--radius-md)] nexora-luxury-card shadow-[var(--shadow-md)] py-1.5 backdrop-blur-xl">
                    <div className="px-3 py-1.5 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                        {isDemo
                          ? t('common.sidebar.demoBadge')
                          : t('common.topbar.ventureModelsCount', { count: activePlans.length })}
                      </span>
                      <StatusBadge tone={isDemo ? 'warning' : 'analytical'}>
                        {isDemo ? t('common.topbar.enterDemoBtn') : t('common.topbar.personalWorkspace')}
                      </StatusBadge>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                      {activePlans.length === 0 ? (
                        <p className="px-3 py-3 text-xs text-[var(--color-text-muted)]">
                          {t('common.topbar.noActiveBusiness')}
                        </p>
                      ) : (
                        activePlans.map((p) => {
                          const selected = p.id === activePlan?.id;
                          const pMeta = getLocalizedPlanMeta(p, t);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                onSelectPlan(p.id);
                                setPlanMenuOpen(false);
                              }}
                              className="w-full px-3 py-2 text-start text-xs hover:bg-[var(--color-surface-hover)]/65 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[var(--color-text-primary)] truncate">
                                  {pMeta.name}
                                </p>
                                <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                                  {pMeta.industry}
                                </p>
                              </div>
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-[var(--color-accent-soft)] shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                    <div className="pt-1.5 mt-1 border-t border-[var(--color-border)] px-2 space-y-1">
                      {!isDemo && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlanMenuOpen(false);
                            onCreateBusiness();
                          }}
                          className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] text-start text-xs font-semibold text-[var(--color-accent-soft)] hover:bg-[var(--color-accent-subtle)] flex items-center gap-2 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" />
                          <span>{t('common.topbar.createBusinessQuick')}</span>
                        </button>
                      )}
                      {isDemo ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPlanMenuOpen(false);
                            onExitDemoWorkspace();
                          }}
                          className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] text-start text-xs font-semibold text-[var(--color-positive)] hover:bg-[var(--color-positive-subtle)] flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5 shrink-0" />
                          <span>{t('common.topbar.exitDemoBtn')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPlanMenuOpen(false);
                            onEnterDemoWorkspace();
                          }}
                          className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] text-start text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] flex items-center gap-2 cursor-pointer"
                        >
                          <PlayCircle className="h-3.5 w-3.5 text-[var(--color-accent-soft)] shrink-0" />
                          <span>{t('common.topbar.profileDemo')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <span className="text-[var(--color-border-interactive)] hidden sm:inline">/</span>
              <span className="hidden sm:inline font-display font-bold text-[var(--color-text-primary)] whitespace-nowrap truncate tracking-tight">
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
              placeholder={t('common.topbar.searchPlaceholder')}
              aria-label={t('common.topbar.searchAria')}
            />
            {searchFocused && searchQuery.trim() && (
              <div className="absolute inset-x-0 top-11 z-[var(--z-dropdown)] rounded-[var(--radius-md)] nexora-luxury-card shadow-[var(--shadow-md)] overflow-hidden backdrop-blur-xl">
                {searchResults.length === 0 ? (
                  <p className="p-3 text-xs text-[var(--color-text-muted)]">
                    {t('common.topbar.searchNoResults')}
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
                        className="w-full px-3.5 py-2.5 text-start hover:bg-[var(--color-surface-hover)]/65 transition-colors flex items-center justify-between gap-2 cursor-pointer"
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

          {/* End: Notifications, Help Center, Theme Switcher, Founder Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <IconButton
                active={notificationsOpen}
                onClick={() => {
                  onToggleNotifications(!notificationsOpen);
                  setProfileMenuOpen(false);
                  setPlanMenuOpen(false);
                }}
                aria-label={t('common.topbar.notificationsAria')}
                aria-expanded={notificationsOpen}
              >
                <Bell className="h-4 w-4" />
                {activityLog.length > 0 && (
                  <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-[var(--color-accent-soft)] shadow-[0_0_8px_rgba(251,113,154,0.9)]" />
                )}
              </IconButton>

              {notificationsOpen && (
                <div className="fixed sm:absolute end-4 sm:end-0 top-[calc(var(--safe-top)+4rem)] sm:top-12 z-[var(--z-dropdown)] w-80 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] nexora-luxury-card shadow-[var(--shadow-md)] overflow-hidden backdrop-blur-xl">
                  <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {t('common.topbar.notificationsTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleNotifications(false)}
                      aria-label={t('common.topbar.closeNotificationsAria')}
                      className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--color-border)]">
                    {activityLog.slice(0, 6).map((item) => {
                      const localized = getLocalizedActivity(item, t);
                      return (
                        <div key={item.id} className="px-4 py-2.5 space-y-0.5">
                          <p className="text-xs font-medium text-[var(--color-text-primary)]">
                            {localized.title}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {localized.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <IconButton
              onClick={() => setHelpOpen(true)}
              aria-label={t('common.topbar.helpAria')}
              title={t('common.topbar.helpTitle')}
            >
              <HelpCircle className="h-4 w-4" />
            </IconButton>

            <IconButton
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? t('common.topbar.switchToLight')
                  : t('common.topbar.switchToDark')
              }
              title={
                theme === 'dark'
                  ? t('common.topbar.switchToLight')
                  : t('common.topbar.switchToDark')
              }
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--color-gold)]" />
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
                className="inline-flex items-center gap-2 min-h-[38px] ps-1.5 pe-2 py-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/55 hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-interactive)] transition-all cursor-pointer"
              >
                {settings.avatarDataUrl ? (
                  <img
                    src={settings.avatarDataUrl}
                    alt={founderProfile.founderName}
                    className="h-7 w-7 rounded-full object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <span className="h-7 w-7 rounded-full nexora-rose-cta text-white text-[11px] font-mono-num font-bold flex items-center justify-center border border-white/20">
                    {getFounderInitials(founderProfile.founderName)}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                  {founderProfile.founderName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute end-0 top-12 z-[var(--z-dropdown)] w-60 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] nexora-luxury-card shadow-[var(--shadow-md)] py-1.5 backdrop-blur-xl">
                  <div className="px-3.5 py-2 border-b border-[var(--color-border)]">
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {founderProfile.founderName}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      {founderProfile.defaultLocation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('businesses');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-start text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]/65 flex items-center gap-2 cursor-pointer"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
                    <span>{t('common.topbar.profileBusinesses', { count: activePlans.length })}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-start text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]/65 flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[var(--color-accent-soft)]" />
                    <span>{t('common.topbar.profileSettings')}</span>
                  </button>
                  {isDemo ? (
                    <button
                      type="button"
                      onClick={() => {
                        onExitDemoWorkspace();
                        setProfileMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-start text-xs text-[var(--color-positive)] hover:bg-[var(--color-positive-subtle)] flex items-center gap-2 font-semibold cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('common.topbar.exitDemoBtn')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onEnterDemoWorkspace();
                        setProfileMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-start text-xs text-[var(--color-accent-soft)] hover:bg-[var(--color-surface-hover)]/65 flex items-center gap-2 font-semibold cursor-pointer"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>{t('common.topbar.profileDemo')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Demo Isolation Banner */}
        {isDemo && (
          <div className="px-4 sm:px-6 py-2 bg-[var(--color-warning-subtle)] border-t border-[var(--color-warning-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--color-warning)] shrink-0" />
              <div className="min-w-0 text-xs">
                <span className="font-bold text-[var(--color-warning)]">
                  {t('common.topbar.demoBannerTitle')}
                </span>
                <span className="hidden md:inline text-[var(--color-text-secondary)] ms-2">
                  {t('common.topbar.demoBannerSub')}
                </span>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={onExitDemoWorkspace} className="min-h-[30px] px-3 py-1">
              <LogOut className="h-3 w-3" />
              <span>{t('common.topbar.exitDemoBtn')}</span>
            </Button>
          </div>
        )}
      </header>

      {/* Help Center & Accounting Equations Modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-center-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[var(--radius-lg)] nexora-luxury-card p-6 space-y-5 shadow-[var(--shadow-modal)] max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[var(--color-accent-soft)] shrink-0" />
                <div>
                  <h2
                    id="help-center-title"
                    className="text-base font-bold text-[var(--color-text-primary)]"
                  >
                    {t('common.topbar.helpModal.title')}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {t('common.topbar.helpModal.subtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label={t('common.topbar.helpModal.closeAria')}
                className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text-primary)]">
                {t('common.topbar.helpModal.equationsHeading')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono-num text-[11px]">
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq1')}
                </div>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq2')}
                </div>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq3')}
                </div>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq4')}
                </div>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq5')}
                </div>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border)]">
                  {t('common.topbar.helpModal.eq6')}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text-primary)]">
                {t('common.topbar.helpModal.demoHeading')}
              </p>
              <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                <li>{t('common.topbar.helpModal.demoStep1')}</li>
                <li>{t('common.topbar.helpModal.demoStep2')}</li>
                <li>{t('common.topbar.helpModal.demoStep3')}</li>
                <li>{t('common.topbar.helpModal.demoStep4')}</li>
                <li>{t('common.topbar.helpModal.demoStep5')}</li>
                <li>{t('common.topbar.helpModal.demoStep6')}</li>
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
                {t('common.topbar.helpModal.jumpCta')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
