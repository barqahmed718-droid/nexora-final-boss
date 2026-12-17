import React, { useEffect } from 'react';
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
import type { FounderSettings, NavSection } from '../../types/nexora';
import { NexoraBrandMark, StatusBadge } from '../common/UiPrimitives';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  activePlanName: string;
  isHypotheticalDemo: boolean;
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
  label: string;
  group: 'workspace' | 'intelligence' | 'execution';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', group: 'workspace', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover Opportunities', group: 'workspace', icon: Compass },
  { id: 'businesses', label: 'My Businesses', group: 'workspace', icon: Briefcase },
  { id: 'builder', label: 'Business Builder', group: 'workspace', icon: Wand2 },
  { id: 'financials', label: 'Financial Intelligence', group: 'intelligence', icon: Landmark },
  { id: 'simulator', label: 'Digital Twin Simulator', group: 'intelligence', icon: Cpu },
  { id: 'market', label: 'Market Simulator', group: 'intelligence', icon: Globe2 },
  { id: 'risk', label: 'Risk Analysis', group: 'intelligence', icon: ShieldAlert },
  { id: 'advisor', label: 'AI Business Advisor', group: 'intelligence', icon: Bot },
  { id: 'reports', label: 'Reports & Insights', group: 'execution', icon: FileBarChart2 },
  { id: 'growth', label: 'Growth Hub', group: 'execution', icon: TrendingUp },
  { id: 'settings', label: 'Settings', group: 'execution', icon: Settings },
];

const NAV_GROUPS: Array<{
  id: 'workspace' | 'intelligence' | 'execution';
  label: string;
}> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'intelligence', label: 'Intelligence' },
  { id: 'execution', label: 'Briefings & System' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  activePlanName,
  isHypotheticalDemo,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  settings,
  notificationCount,
  onOpenNotifications,
}) => {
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
        className={`flex h-full flex-col justify-between bg-[var(--color-surface-primary)] border-r border-[var(--color-border)] px-3 py-3.5 ${
          isMobile ? 'safe-pt safe-pb' : ''
        }`}
      >
        <div className="space-y-4 overflow-y-auto pr-0.5">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => {
                onSelect('overview');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left rounded-[var(--radius-sm)] cursor-pointer"
            >
              <NexoraBrandMark className="h-8 w-8" />
              {!isMini && (
                <div className="leading-none">
                  <span className="font-display text-base font-bold tracking-tight text-[var(--color-text-primary)] block">
                    NEXORA
                  </span>
                  <span className="text-[10px] font-medium text-[var(--color-text-muted)] tracking-wide">
                    VENTURE LEDGER
                  </span>
                </div>
              )}
            </button>

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] rounded-[var(--radius-md)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] rounded-[var(--radius-md)] transition-colors cursor-pointer"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* Active Venture Context */}
          {!isMini && (
            <div className="px-2.5 py-2 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                  Active Model
                </span>
                {isHypotheticalDemo && <StatusBadge tone="analytical">Demo</StatusBadge>}
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[var(--color-text-primary)] truncate">
                {activePlanName}
              </p>
            </div>
          )}

          {/* Grouped 12 Navigation Items */}
          <nav aria-label="Primary Navigation" className="space-y-3.5">
            {NAV_GROUPS.map((grp) => {
              const items = SIDEBAR_NAV_ITEMS.filter((i) => i.group === grp.id);
              return (
                <div key={grp.id} className="space-y-0.5">
                  {!isMini && (
                    <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      {grp.label}
                    </p>
                  )}
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={isMini ? item.label : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelect(item.id);
                          onCloseMobile();
                        }}
                        className={`relative w-full flex items-center min-h-[38px] ${
                          isMini ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                        } py-1.5 rounded-[var(--radius-md)] text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-[var(--color-accent-subtle)] text-[var(--color-text-primary)] font-semibold'
                            : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] font-medium'
                        }`}
                      >
                        {isActive && !isMini && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[var(--color-accent)]"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-[var(--color-accent)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        />
                        {!isMini && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Founder Profile & Notification Footer */}
        <div className="pt-3 border-t border-[var(--color-border)]">
          <div
            className={`flex items-center ${
              isMini ? 'justify-center' : 'justify-between gap-2 px-1'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onSelect('settings');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
              title="Open Profile & Settings"
            >
              <span className="h-8 w-8 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] text-[var(--color-text-primary)] text-xs font-mono-num font-semibold flex items-center justify-center shrink-0">
                {settings.founderName.slice(0, 2).toUpperCase() || 'NX'}
              </span>
              {!isMini && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate group-hover:text-[var(--color-accent)] transition-colors">
                    {settings.founderName}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                    {settings.founderRole}
                  </p>
                </div>
              )}
            </button>

            {!isMini && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="View notifications"
                className="relative min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] transition-colors shrink-0 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {notificationCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 px-1 min-w-[16px] h-4 rounded-full bg-[var(--color-accent)] text-[10px] font-mono-num font-bold text-white flex items-center justify-center">
                    {notificationCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          className="fixed inset-0 z-[var(--z-drawer)] lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-[var(--shadow-modal)]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
