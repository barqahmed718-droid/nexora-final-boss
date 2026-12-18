import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Compass,
  Briefcase,
  Wand2,
  Landmark,
  Cpu,
  Globe2,
  ShieldAlert,
  Bot,
  FileBarChart2,
  TrendingUp,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  X,
} from 'lucide-react';
import type { FounderSettings, NavSection, WorkspaceMode } from '../../types/nexora';
import { getFounderInitials, getLocalizedFounderProfile } from '../../i18n';
import { NisterLogo, StatusBadge } from '../common/UiPrimitives';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  activePlanName: string | null;
  isHypotheticalDemo: boolean;
  workspaceMode: WorkspaceMode;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  settings: FounderSettings;
  notificationCount: number;
  onOpenNotifications: () => void;
}

export const SIDEBAR_NAV_ITEMS: Array<{
  id: NavSection;
  labelKey:
    | 'common.nav.overview'
    | 'common.nav.discover'
    | 'common.nav.businesses'
    | 'common.nav.builder'
    | 'common.nav.financials'
    | 'common.nav.simulator'
    | 'common.nav.market'
    | 'common.nav.risk'
    | 'common.nav.advisor'
    | 'common.nav.reports'
    | 'common.nav.growth'
    | 'common.nav.settings';
  group: 'workspace' | 'intelligence' | 'execution';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', labelKey: 'common.nav.overview', group: 'workspace', icon: LayoutDashboard },
  { id: 'discover', labelKey: 'common.nav.discover', group: 'workspace', icon: Compass },
  { id: 'businesses', labelKey: 'common.nav.businesses', group: 'workspace', icon: Briefcase },
  { id: 'builder', labelKey: 'common.nav.builder', group: 'workspace', icon: Wand2 },
  { id: 'financials', labelKey: 'common.nav.financials', group: 'intelligence', icon: Landmark },
  { id: 'simulator', labelKey: 'common.nav.simulator', group: 'intelligence', icon: Cpu },
  { id: 'market', labelKey: 'common.nav.market', group: 'intelligence', icon: Globe2 },
  { id: 'risk', labelKey: 'common.nav.risk', group: 'intelligence', icon: ShieldAlert },
  { id: 'advisor', labelKey: 'common.nav.advisor', group: 'intelligence', icon: Bot },
  { id: 'reports', labelKey: 'common.nav.reports', group: 'execution', icon: FileBarChart2 },
  { id: 'growth', labelKey: 'common.nav.growth', group: 'execution', icon: TrendingUp },
  { id: 'settings', labelKey: 'common.nav.settings', group: 'execution', icon: Settings },
];

const NAV_GROUPS: Array<{
  id: 'workspace' | 'intelligence' | 'execution';
  labelKey: 'common.navGroups.workspace' | 'common.navGroups.intelligence' | 'common.navGroups.execution';
}> = [
  { id: 'workspace', labelKey: 'common.navGroups.workspace' },
  { id: 'intelligence', labelKey: 'common.navGroups.intelligence' },
  { id: 'execution', labelKey: 'common.navGroups.execution' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  activePlanName,
  isHypotheticalDemo,
  workspaceMode,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  settings,
  notificationCount,
  onOpenNotifications,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const renderSidebarBody = (isMobile: boolean) => {
    const isMini = !isMobile && collapsed;

    return (
      <div
        className={`relative overflow-hidden flex h-full flex-col justify-between bg-[var(--color-surface-primary)] border-e border-[var(--color-border-interactive)] px-3 py-4 ${
          isMobile ? 'safe-pt safe-pb' : ''
        }`}
      >
        {/* Subtle Luxury Burgundy Ambient Sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-75 dark:opacity-100"
          style={{
            background:
              'radial-gradient(120% 45% at 15% 18%, rgba(225, 29, 91, 0.16) 0%, transparent 65%), radial-gradient(95% 40% at 85% 86%, rgba(157, 23, 77, 0.16) 0%, transparent 70%)',
          }}
        />

        <div className="relative z-10 space-y-4 overflow-y-auto pe-0.5">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => {
                onSelect('overview');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-start rounded-[var(--radius-sm)] cursor-pointer group"
            >
              <NisterLogo className="h-9 w-9" />
              {!isMini && (
                <div className="leading-none">
                  <span className="font-display text-base font-bold tracking-tight text-[var(--color-text-primary)] block group-hover:text-[var(--color-accent-soft)] transition-colors">
                    {t('common.brand.name')}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--color-text-muted)] tracking-wider uppercase">
                    {t('common.brand.tagline')}
                  </span>
                </div>
              )}
            </button>

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={t('common.sidebar.closeMenuAria')}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] rounded-[var(--radius-md)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={
                  collapsed
                    ? t('common.sidebar.expandSidebarAria')
                    : t('common.sidebar.collapseSidebarAria')
                }
                title={
                  collapsed
                    ? t('common.sidebar.expandSidebarAria')
                    : t('common.sidebar.collapseSidebarAria')
                }
                className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] rounded-[var(--radius-md)] transition-colors cursor-pointer"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4 rtl-flip" />
                ) : (
                  <PanelLeftClose className="h-4 w-4 rtl-flip" />
                )}
              </button>
            )}
          </div>

          {/* Active Venture Context Card */}
          {!isMini && (
            <div className="px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border-interactive)] backdrop-blur-md shadow-[var(--shadow-sm)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                  {t('common.sidebar.activeModel')}
                </span>
                {workspaceMode === 'demo' || isHypotheticalDemo ? (
                  <StatusBadge tone="accent">{t('common.sidebar.demoBadge')}</StatusBadge>
                ) : null}
              </div>
              <p className="mt-1 text-xs font-bold text-[var(--color-text-primary)] truncate">
                {activePlanName || t('common.workspace.noBusinessesBadge')}
              </p>
            </div>
          )}

          {/* Grouped 12 Navigation Items */}
          <nav aria-label={t('common.sidebar.primaryNavAria')} className="space-y-3.5">
            {NAV_GROUPS.map((grp) => {
              const items = SIDEBAR_NAV_ITEMS.filter((i) => i.group === grp.id);
              return (
                <div key={grp.id} className="space-y-1">
                  {!isMini && (
                    <p className="px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      {t(grp.labelKey)}
                    </p>
                  )}
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    const label = t(item.labelKey);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={isMini ? label : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelect(item.id);
                          onCloseMobile();
                        }}
                        className={`relative w-full flex items-center min-h-[39px] ${
                          isMini ? 'justify-center px-2' : 'gap-2.5 px-3'
                        } py-1.5 rounded-[var(--radius-md)] text-[13px] transition-all duration-150 whitespace-nowrap cursor-pointer border ${
                          isActive
                            ? 'ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-[#E11D5B]/28 via-[#9D174D]/18 to-transparent border-[var(--color-accent-border)] text-[var(--color-text-primary)] font-semibold shadow-[0_6px_18px_-8px_rgba(225,29,91,0.55)]'
                            : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)]/70 font-medium'
                        }`}
                      >
                        {isActive && !isMini && (
                          <span
                            aria-hidden="true"
                            className="absolute start-0 top-1.5 bottom-1.5 w-[3px] rounded-e bg-[var(--color-accent-soft)] shadow-[0_0_8px_rgba(251,113,154,0.8)]"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-[var(--color-accent-soft)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        />
                        {!isMini && <span className="truncate">{label}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Founder Profile & Notification Footer */}
        {(() => {
          const founderProfile = getLocalizedFounderProfile(settings, t, {
            isDemoWorkspace: workspaceMode === 'demo',
          });
          return (
            <div className="relative z-10 pt-3 border-t border-[var(--color-border)]">
              <div
                className={`flex items-center rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/60 border border-[var(--color-border)] p-1.5 ${
                  isMini ? 'justify-center' : 'justify-between gap-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect('settings');
                    onCloseMobile();
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-start group cursor-pointer"
                  title={t('common.sidebar.openSettingsTitle')}
                >
                  {settings.avatarDataUrl ? (
                    <img
                      src={settings.avatarDataUrl}
                      alt={founderProfile.founderName}
                      className="h-8 w-8 rounded-full object-cover shrink-0 border border-white/25"
                    />
                  ) : (
                    <span className="h-8 w-8 rounded-full nexora-rose-cta text-white text-xs font-mono-num font-bold flex items-center justify-center shrink-0 border border-white/20">
                      {getFounderInitials(founderProfile.founderName)}
                    </span>
                  )}
                  {!isMini && (
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate group-hover:text-[var(--color-accent-soft)] transition-colors">
                        {founderProfile.founderName}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                        {founderProfile.founderRole}
                      </p>
                    </div>
                  )}
                </button>

                {!isMini && (
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    aria-label={t('common.sidebar.viewNotificationsAria')}
                    className="relative min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0 cursor-pointer"
                  >
                    <Bell className="h-4 w-4" />
                    {notificationCount > 0 && (
                      <span className="absolute top-0.5 end-0.5 px-1 min-w-[16px] h-4 rounded-full bg-[var(--color-accent)] text-[10px] font-mono-num font-bold text-white flex items-center justify-center shadow-[0_0_8px_rgba(225,29,91,0.7)]">
                        {notificationCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('common.sidebar.workspaceNavAria')}
          className="fixed inset-0 z-[var(--z-drawer)] lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[284px] max-w-[85vw] h-full shadow-[var(--shadow-modal)]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
