import React from 'react';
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
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover Opportunities', icon: Compass },
  { id: 'businesses', label: 'My Businesses', icon: Briefcase },
  { id: 'builder', label: 'Business Builder', icon: Wand2 },
  { id: 'financials', label: 'Financial Intelligence', icon: Landmark },
  { id: 'simulator', label: 'Digital Twin Simulator', icon: Cpu },
  { id: 'market', label: 'Market Simulator', icon: Globe2 },
  { id: 'risk', label: 'Risk Analysis', icon: ShieldAlert },
  { id: 'advisor', label: 'AI Business Advisor', icon: Bot },
  { id: 'reports', label: 'Reports & Insights', icon: FileBarChart2 },
  { id: 'growth', label: 'Growth Hub', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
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
  const renderSidebarBody = (isMobile: boolean) => {
    const isMini = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0D1226] border-r border-slate-200 dark:border-[#242B4D] px-3 py-4 transition-colors">
        <div className="space-y-4 overflow-y-auto pr-0.5">
          {/* Logo & Collapse Toggle */}
          <div className="flex items-center justify-between px-1.5">
            <button
              type="button"
              onClick={() => {
                onSelect('overview');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none rounded-md"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7957FF] to-[#35D8F2] text-white font-display font-bold text-sm shadow-sm shrink-0">
                N
              </span>
              {!isMini && (
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F7F8FC] whitespace-nowrap">
                  NEXORA
                </span>
              )}
            </button>

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-[#8992AA] dark:hover:text-white rounded-md transition-colors"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* Active Venture Summary */}
          {!isMini && (
            <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#141A35] border border-slate-200 dark:border-[#242B4D]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-[#8992AA]">
                  Active Model
                </span>
                {isHypotheticalDemo && (
                  <span className="text-[10px] font-medium text-[#7957FF] dark:text-[#35D8F2]">
                    Demo Mode
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-[#F7F8FC] truncate">
                {activePlanName}
              </p>
            </div>
          )}

          {/* 12 Navigation Items */}
          <nav aria-label="Primary Navigation" className="space-y-0.5">
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={isMini ? item.label : undefined}
                  onClick={() => {
                    onSelect(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center ${
                    isMini ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                  } py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7957FF] ${
                    isActive
                      ? 'bg-[#7957FF]/12 dark:bg-gradient-to-r dark:from-[#7957FF]/22 dark:to-[#35D8F2]/10 text-[#7957FF] dark:text-[#F7F8FC] border border-[#7957FF]/35'
                      : 'text-slate-600 dark:text-[#8992AA] hover:text-slate-900 dark:hover:text-[#F7F8FC] hover:bg-slate-100 dark:hover:bg-[#161D3B] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? 'text-[#7957FF] dark:text-[#35D8F2]'
                        : 'text-slate-400 dark:text-[#8992AA]'
                    }`}
                  />
                  {!isMini && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Notification Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-[#242B4D] space-y-2">
          <div
            className={`flex items-center ${
              isMini ? 'justify-center' : 'justify-between gap-2 px-1.5'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onSelect('settings');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 min-w-0 text-left group"
              title="Open Profile & Settings"
            >
              <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#1B1D45] to-[#7957FF] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {settings.founderName.slice(0, 2).toUpperCase() || 'NX'}
              </span>
              {!isMini && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F7F8FC] truncate group-hover:text-[#7957FF] dark:group-hover:text-[#35D8F2] transition-colors">
                    {settings.founderName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8992AA] truncate">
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
                className="relative p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#8992AA] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161D3B] transition-colors shrink-0"
              >
                <Bell className="h-4 w-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 px-1 min-w-[16px] h-4 rounded-full bg-[#7957FF] text-[10px] font-mono font-bold text-white flex items-center justify-center">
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
          collapsed ? 'w-[72px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};

