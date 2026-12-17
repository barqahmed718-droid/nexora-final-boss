import React from 'react';
import {
  LayoutDashboard,
  Cpu,
  Landmark,
  Bot,
  Menu,
} from 'lucide-react';
import type { NavSection } from '../../types/nexora';

interface MobileBottomNavProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  onOpenMore: () => void;
}

const PRIMARY_MOBILE_ITEMS: Array<{
  id: Extract<NavSection, 'overview' | 'simulator' | 'financials' | 'advisor'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'simulator', label: 'Simulator', icon: Cpu },
  { id: 'financials', label: 'Financials', icon: Landmark },
  { id: 'advisor', label: 'Advisor', icon: Bot },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  onSelect,
  onOpenMore,
}) => {
  const isPrimaryActive = PRIMARY_MOBILE_ITEMS.some((item) => item.id === activeSection);
  const isMoreActive = !isPrimaryActive;

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed inset-x-0 bottom-0 z-[var(--z-bottom-nav)] bg-[var(--color-surface-primary)] border-t border-[var(--color-border)] safe-pb"
    >
      <div className="grid grid-cols-5 h-[var(--bottom-nav-height)] px-1">
        {PRIMARY_MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--color-accent)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-[2px] rounded-b bg-[var(--color-accent)]"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-label="Open more modules"
          className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 text-[11px] font-medium transition-colors cursor-pointer ${
            isMoreActive
              ? 'text-[var(--color-accent)]'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          {isMoreActive && (
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-4 h-[2px] rounded-b bg-[var(--color-accent)]"
            />
          )}
          <Menu className="h-4 w-4 shrink-0" />
          <span className="truncate max-w-full leading-none">More</span>
        </button>
      </div>
    </nav>
  );
};
