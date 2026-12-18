import React from 'react';
import { useTranslation } from 'react-i18next';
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
  labelKey:
    | 'common.mobileNav.overview'
    | 'common.mobileNav.simulator'
    | 'common.mobileNav.financials'
    | 'common.mobileNav.advisor';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', labelKey: 'common.mobileNav.overview', icon: LayoutDashboard },
  { id: 'simulator', labelKey: 'common.mobileNav.simulator', icon: Cpu },
  { id: 'financials', labelKey: 'common.mobileNav.financials', icon: Landmark },
  { id: 'advisor', labelKey: 'common.mobileNav.advisor', icon: Bot },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  onSelect,
  onOpenMore,
}) => {
  const { t } = useTranslation();
  const isPrimaryActive = PRIMARY_MOBILE_ITEMS.some((item) => item.id === activeSection);
  const isMoreActive = !isPrimaryActive;

  return (
    <nav
      aria-label={t('common.mobileNav.ariaLabel')}
      className="lg:hidden fixed inset-x-0 bottom-0 z-[var(--z-bottom-nav)] nexora-glass border-t border-[var(--color-border-interactive)] safe-pb shadow-[0_-10px_28px_rgba(0,0,0,0.45)]"
    >
      <div className="grid grid-cols-5 h-[var(--bottom-nav-height)] px-1.5">
        {PRIMARY_MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 text-[11px] font-medium transition-all cursor-pointer rounded-[var(--radius-sm)] ${
                active
                  ? 'text-[var(--color-accent-soft)] font-semibold'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {active && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#FB719A] via-[#E11D5B] to-[#FB719A] shadow-[0_2px_10px_rgba(225,29,91,0.8)]"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 inset-y-1.5 rounded-[var(--radius-sm)] bg-[var(--color-accent-subtle)] -z-10"
                  />
                </>
              )}
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full leading-none">{t(item.labelKey)}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-label={t('common.mobileNav.openMoreAria')}
          className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 text-[11px] font-medium transition-all cursor-pointer rounded-[var(--radius-sm)] ${
            isMoreActive
              ? 'text-[var(--color-accent-soft)] font-semibold'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          {isMoreActive && (
            <>
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#FB719A] via-[#E11D5B] to-[#FB719A] shadow-[0_2px_10px_rgba(225,29,91,0.8)]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-x-1.5 inset-y-1.5 rounded-[var(--radius-sm)] bg-[var(--color-accent-subtle)] -z-10"
              />
            </>
          )}
          <Menu className="h-4 w-4 shrink-0" />
          <span className="truncate max-w-full leading-none">{t('common.mobileNav.more')}</span>
        </button>
      </div>
    </nav>
  );
};
