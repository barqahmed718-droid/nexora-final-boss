import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  DataClassification,
  FinancialCompletenessReport,
  MetricOriginCategory,
  MetricTraceRecord,
  TrackedFinancialFieldKey,
} from '../../types/nexora';
import nisterLogoPng from '../../assets/branding/nister-logo.png';
import {
  HelpCircle,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  Search,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Briefcase,
  Compass,
  PlayCircle,
  Plus,
  Pencil,
} from 'lucide-react';

/** Official NISTER application logo mark (preserves original proportions cleanly). */
export const NisterLogo: React.FC<{ className?: string; alt?: string }> = ({
  className = 'h-8 w-8',
  alt = 'NISTER',
}) => (
  <img
    src={nisterLogoPng}
    alt={alt}
    draggable={false}
    className={`${className} shrink-0 aspect-square object-contain rounded-[22%] drop-shadow-[0_4px_12px_rgba(225,29,91,0.34)] select-none`}
  />
);

/** Backward-compatible alias pointing to the official NISTER emblem. */
export const NexoraBrandMark = NisterLogo;

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'nexora-rose-cta text-[var(--color-accent-foreground)] border border-white/15',
  secondary:
    'bg-[var(--color-surface-secondary)]/90 hover:bg-[var(--color-surface-hover)] text-[var(--color-text-primary)] border border-[var(--color-border-interactive)] backdrop-blur-md shadow-[var(--shadow-sm)]',
  ghost:
    'bg-transparent hover:bg-[var(--color-surface-secondary)]/75 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-transparent',
  danger:
    'bg-[var(--color-danger)] hover:opacity-90 text-white border border-white/10 shadow-[var(--shadow-sm)]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3.5 py-1.5 text-xs',
  md: 'min-h-[42px] px-4.5 py-2 text-xs',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] font-semibold transition-all duration-150 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...props}
  />
);

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }
> = ({ active = false, className = '', type = 'button', ...props }) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center min-h-[38px] min-w-[38px] p-2 rounded-[var(--radius-md)] border transition-all duration-150 cursor-pointer disabled:opacity-50 ${
      active
        ? 'bg-[var(--color-accent-subtle)] border-[var(--color-accent-border)] text-[var(--color-accent-soft)] shadow-[0_0_16px_-6px_rgba(225,29,91,0.45)]'
        : 'bg-[var(--color-surface-secondary)]/50 border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-interactive)]'
    } ${className}`}
    {...props}
  />
);

interface LedgerCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'inset' | 'elevated';
}

export const LedgerCard: React.FC<LedgerCardProps> = ({
  variant = 'default',
  className = '',
  children,
  ...props
}) => {
  const surface =
    variant === 'inset'
      ? 'bg-[var(--color-surface-secondary)]/75 border-[var(--color-border)] backdrop-blur-md'
      : variant === 'elevated'
        ? 'nexora-luxury-card backdrop-blur-xl'
        : 'bg-[var(--color-surface-primary)]/90 border-[var(--color-border)] backdrop-blur-md shadow-[var(--shadow-sm)]';

  return (
    <div
      className={`rounded-[var(--radius-lg)] border ${surface} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export type StatusTone =
  | 'neutral'
  | 'accent'
  | 'analytical'
  | 'positive'
  | 'warning'
  | 'danger';

const BADGE_STYLES: Record<StatusTone, string> = {
  neutral:
    'bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-interactive)]',
  accent:
    'bg-[var(--color-accent-subtle)] text-[var(--color-accent-soft)] border-[var(--color-accent-border)]',
  analytical:
    'bg-[var(--color-analytical-subtle)] text-[var(--color-analytical)] border-[var(--color-accent-border)]',
  positive:
    'bg-[var(--color-positive-subtle)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
  warning:
    'bg-[var(--color-warning-subtle)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
  danger:
    'bg-[var(--color-danger-subtle)] text-[var(--color-danger)] border-[var(--color-danger-border)]',
};

export const StatusBadge: React.FC<{
  tone?: StatusTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold leading-tight whitespace-nowrap ${BADGE_STYLES[tone]} ${className}`}
  >
    {children}
  </span>
);

export const MetricReadout: React.FC<{
  label: string;
  value: string;
  detail?: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger' | 'analytical';
}> = ({ label, value, detail, tone = 'default' }) => {
  const valueTone =
    tone === 'positive'
      ? 'text-[var(--color-positive)]'
      : tone === 'warning'
        ? 'text-[var(--color-warning)]'
        : tone === 'danger'
          ? 'text-[var(--color-danger)]'
          : tone === 'analytical'
            ? 'text-[var(--color-analytical)]'
            : 'text-[var(--color-text-primary)]';

  return (
    <div className="space-y-1">
      <p className="nexora-label">{label}</p>
      <p className={`text-xl font-bold nexora-metric ${valueTone}`}>{value}</p>
      {detail && (
        <p className="text-[11px] font-mono-num text-[var(--color-text-muted)]">{detail}</p>
      )}
    </div>
  );
};

export const InputField: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => (
  <input
    className={`w-full min-h-[42px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border-interactive)] px-3.5 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent-soft)] focus:ring-2 focus:ring-[var(--color-accent)]/20 transition-all ${className}`}
    {...props}
  />
);

export const SelectField: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select
    className={`w-full min-h-[42px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/85 border border-[var(--color-border-interactive)] px-3.5 py-2 text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-soft)] focus:ring-2 focus:ring-[var(--color-accent)]/20 transition-all ${className}`}
    {...props}
  >
    {children}
  </select>
);

export const SearchInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => (
  <div className="relative w-full">
    <Search className="h-3.5 w-3.5 text-[var(--color-text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="search"
      className={`w-full min-h-[38px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/80 border border-[var(--color-border-interactive)] ps-9 pe-3 py-1.5 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent-soft)] focus:bg-[var(--color-surface-primary)] focus:ring-2 focus:ring-[var(--color-accent)]/20 transition-all ${className}`}
      {...props}
    />
  </div>
);

export const VentureImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  overlayClassName?: string;
}> = ({ src, alt, className = '', overlayClassName = '' }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#2B0C1A] via-[#17060D] to-[#0C0307] ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(225,29,91,0.3),transparent_70%)]"
        >
          <Sparkles className="h-5 w-5 text-[var(--color-accent-soft)]/70" />
        </div>
      )}
      {overlayClassName && (
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${overlayClassName}`} />
      )}
    </div>
  );
};

export const AiOrbGraphic: React.FC<{
  active?: boolean;
  size?: 'sm' | 'lg';
}> = ({ active = false, size = 'lg' }) => {
  const dims = size === 'lg' ? 'h-24 w-24' : 'h-12 w-12';
  return (
    <div className="relative inline-flex items-center justify-center" aria-hidden="true">
      <div
        className={`absolute inset-0 rounded-full blur-2xl transition-opacity duration-300 ${
          active ? 'opacity-90 bg-[#F43F7A]/45' : 'opacity-65 bg-[#E11D5B]/35'
        }`}
      />
      <div
        className={`${dims} relative rounded-full nexora-ai-orb border border-white/25`}
        style={{
          background:
            'radial-gradient(circle at 32% 28%, #FFD6E5 0%, #FB719A 28%, #BE185D 62%, #4A0820 100%)',
        }}
      >
        <div
          className="absolute inset-2 rounded-full opacity-75"
          style={{
            background:
              'radial-gradient(circle at 70% 75%, rgba(255,214,229,0.32) 0%, transparent 58%)',
          }}
        />
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)]/75 px-6 py-10 text-center space-y-3 backdrop-blur-md">
    {icon && (
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] text-[var(--color-accent-soft)]">
        {icon}
      </div>
    )}
    <div className="space-y-1 max-w-md mx-auto">
      <h3 className="nexora-card-title text-[var(--color-text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{description}</p>
    </div>
    {action && <div className="pt-1">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{
  title?: string;
  message: string;
}> = ({ title, message }) => (
  <div
    role="alert"
    className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-subtle)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--color-danger)] backdrop-blur-sm"
  >
    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
    <div className="space-y-0.5">
      {title && <p className="font-semibold">{title}</p>}
      <p className="text-[var(--color-text-primary)]">{message}</p>
    </div>
  </div>
);

export const ViewLoadingSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div
      aria-busy="true"
      aria-label={t('common.primitives.loadingViewAria')}
      className="space-y-6 animate-pulse"
    >
      <div className="space-y-2">
        <div className="h-4 w-36 rounded-full bg-[var(--color-surface-secondary)]" />
        <div className="h-7 w-72 max-w-full rounded-[var(--radius-sm)] bg-[var(--color-surface-secondary)]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((k) => (
          <div
            key={k}
            className="h-28 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-primary)]/80"
          />
        ))}
      </div>
      <div className="h-64 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-primary)]/80" />
    </div>
  );
};

interface MetricTooltipProps {
  text: string;
}

export const MetricTooltip: React.FC<MetricTooltipProps> = ({ text }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('common.primitives.metricExplanationAria')}
        className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-accent-soft)] transition-colors rounded cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute end-0 top-6 z-[var(--z-dropdown)] w-64 max-w-[calc(100vw-2.5rem)] rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] p-3 text-[11px] leading-relaxed text-[var(--color-text-secondary)] shadow-[var(--shadow-md)] backdrop-blur-xl"
        >
          {text}
        </div>
      )}
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-lg)] nexora-luxury-card p-6 space-y-4 shadow-[var(--shadow-modal)]"
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="confirm-dialog-title"
            className="text-base font-bold text-[var(--color-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.primitives.closeDialogAria')}
            className="p-1 -m-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t('common.primitives.cancel')}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm}>
            {confirmLabel ?? t('common.primitives.confirm')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export interface ToastMessage {
  id: string;
  tone: 'success' | 'warning' | 'info';
  title: string;
  detail?: string;
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  const { t } = useTranslation();
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(var(--bottom-nav-height)+var(--safe-bottom)+0.75rem)] lg:bottom-5 end-4 lg:end-5 start-4 sm:start-auto z-[var(--z-toast)] flex flex-col gap-2 sm:max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto rounded-[var(--radius-md)] nexora-luxury-card p-3.5 shadow-[var(--shadow-md)] backdrop-blur-xl flex items-start gap-3"
        >
          {toast.tone === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
          )}
          {toast.tone === 'warning' && (
            <AlertTriangle className="h-4 w-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
          )}
          {toast.tone === 'info' && (
            <Info className="h-4 w-4 text-[var(--color-accent-soft)] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[var(--color-text-primary)]">{toast.title}</p>
            {toast.detail && (
              <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5 leading-snug">
                {toast.detail}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label={t('common.primitives.dismissNotificationAria')}
            className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  variant = 'surface',
  className = '',
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'xs' | 'sm';
  variant?: 'surface' | 'accent';
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)]/90 border border-[var(--color-border)] backdrop-blur-md ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        const padding =
          size === 'xs'
            ? 'min-h-[30px] px-2.5 sm:px-3 py-1 text-[11px]'
            : 'min-h-[34px] px-3 sm:px-3.5 py-1.5 text-xs';
        const activeStyle =
          variant === 'accent'
            ? 'nexora-rose-cta text-[var(--color-accent-foreground)] border-white/15 shadow-[var(--shadow-glow-accent)]'
            : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] border-[var(--color-border-interactive)] shadow-[var(--shadow-sm)]';

        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center justify-center rounded-[var(--radius-sm)] border font-semibold whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${padding} ${
              active
                ? activeStyle
                : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]/45'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Explicit RTL-aware forward arrow icon (avoids CSS transform ambiguities on inline SVGs). */
export const DirectionalArrow: React.FC<{ className?: string }> = ({
  className = 'h-3.5 w-3.5',
}) => {
  const { i18n } = useTranslation();
  return i18n.dir() === 'rtl' ? (
    <ArrowLeft className={className} aria-hidden="true" />
  ) : (
    <ArrowRight className={className} aria-hidden="true" />
  );
};

/** Explicit RTL-aware step chevron for next/previous controls. */
export const DirectionalChevron: React.FC<{
  direction: 'next' | 'prev';
  className?: string;
}> = ({ direction, className = 'h-3.5 w-3.5' }) => {
  const { i18n } = useTranslation();
  const isRtl = i18n.dir() === 'rtl';
  const showLeft = direction === 'prev' ? !isRtl : isRtl;
  return showLeft ? (
    <ChevronLeft className={className} aria-hidden="true" />
  ) : (
    <ChevronRight className={className} aria-hidden="true" />
  );
};

/** Consistent empty state for business-dependent screens when no business is active yet. */
export const WorkspaceEmptyState: React.FC<{
  onCreateBusiness: () => void;
  onExploreDiscover?: () => void;
  onOpenBusinesses?: () => void;
  onEnterDemo?: () => void;
  hasAnyBusinesses?: boolean;
}> = ({
  onCreateBusiness,
  onExploreDiscover,
  onOpenBusinesses,
  onEnterDemo,
  hasAnyBusinesses = false,
}) => {
  const { t } = useTranslation();
  return (
    <LedgerCard variant="elevated" className="p-8 sm:p-10 text-center max-w-2xl mx-auto my-6 space-y-5">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--color-accent-subtle)] border border-[var(--color-accent-border)] flex items-center justify-center text-[var(--color-accent-soft)] shadow-[var(--shadow-sm)]">
        <Briefcase className="h-6 w-6" />
      </div>
      <div className="space-y-2 max-w-lg mx-auto">
        <h2 className="text-lg sm:text-xl font-bold font-display text-[var(--color-text-primary)]">
          {t('common.workspace.emptyBusinessTitle')}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
          {t('common.workspace.emptyBusinessDesc')}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <Button variant="primary" size="md" onClick={onCreateBusiness}>
          <Plus className="h-4 w-4" />
          <span>{t('common.workspace.emptyCreateBtn')}</span>
        </Button>
        {hasAnyBusinesses && onOpenBusinesses && (
          <Button variant="secondary" size="md" onClick={onOpenBusinesses}>
            <Briefcase className="h-4 w-4" />
            <span>{t('common.workspace.emptyManageBtn')}</span>
          </Button>
        )}
        {onExploreDiscover && (
          <Button variant="secondary" size="md" onClick={onExploreDiscover}>
            <Compass className="h-4 w-4 text-[var(--color-analytical)]" />
            <span>{t('common.workspace.emptyDiscoverBtn')}</span>
          </Button>
        )}
        {onEnterDemo && (
          <Button variant="ghost" size="md" onClick={onEnterDemo}>
            <PlayCircle className="h-4 w-4 text-[var(--color-accent-soft)]" />
            <span>{t('common.workspace.emptyDemoBtn')}</span>
          </Button>
        )}
      </div>
    </LedgerCard>
  );
};

export function getOriginTone(origin: MetricOriginCategory | DataClassification): StatusTone {
  switch (origin) {
    case 'actual':
      return 'positive';
    case 'assumed':
    case 'confirmed_assumption':
      return 'analytical';
    case 'mixed':
      return 'accent';
    case 'unverified':
    case 'unverified_assumption':
      return 'warning';
    case 'incomplete':
    case 'missing':
    default:
      return 'neutral';
  }
}

export const DataOriginBadge: React.FC<{
  origin: MetricOriginCategory | DataClassification;
  isDemo?: boolean;
  isForecast?: boolean;
  className?: string;
}> = ({ origin, isDemo = false, isForecast = false, className = '' }) => {
  const { t } = useTranslation();

  if (isDemo) {
    return (
      <StatusBadge tone="accent" className={className}>
        {t('common.provenance.demoSampleTag')}
      </StatusBadge>
    );
  }

  const labelKey = (():
    | 'common.provenance.originActual'
    | 'common.provenance.originAssumed'
    | 'common.provenance.originMixed'
    | 'common.provenance.originUnverified'
    | 'common.provenance.missing'
    | 'common.provenance.originIncomplete' => {
    switch (origin) {
      case 'actual':
        return 'common.provenance.originActual';
      case 'confirmed_assumption':
      case 'assumed':
        return 'common.provenance.originAssumed';
      case 'mixed':
        return 'common.provenance.originMixed';
      case 'unverified_assumption':
      case 'unverified':
        return 'common.provenance.originUnverified';
      case 'missing':
        return 'common.provenance.missing';
      case 'incomplete':
      default:
        return 'common.provenance.originIncomplete';
    }
  })();

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <StatusBadge tone={getOriginTone(origin)}>{t(labelKey)}</StatusBadge>
      {isForecast && (
        <StatusBadge tone="analytical">{t('common.provenance.forecastTag')}</StatusBadge>
      )}
    </span>
  );
};

export const UnverifiedReviewBanner: React.FC<{
  completeness: FinancialCompletenessReport;
  isDemo?: boolean;
  onEditInBuilder?: () => void;
  onConfirmAllAssumptions?: () => void;
  onVerifyAllActual?: () => void;
}> = ({
  completeness,
  isDemo = false,
  onEditInBuilder,
  onConfirmAllAssumptions,
  onVerifyAllActual,
}) => {
  const { t } = useTranslation();
  if (isDemo || !completeness.hasUnverifiedAssumptions) return null;

  return (
    <div
      role="status"
      className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-subtle)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertTriangle className="h-4 w-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold text-[var(--color-text-primary)]">
            {t('common.provenance.unverifiedBannerTitle')}
          </p>
          <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed">
            {t('common.provenance.unverifiedBannerBody')}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onConfirmAllAssumptions && (
          <Button variant="secondary" size="sm" onClick={onConfirmAllAssumptions}>
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-analytical)]" />
            <span>{t('common.provenance.confirmAllAssumptions')}</span>
          </Button>
        )}
        {onVerifyAllActual && (
          <Button variant="secondary" size="sm" onClick={onVerifyAllActual}>
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-positive)]" />
            <span>{t('common.provenance.verifyAllActual')}</span>
          </Button>
        )}
        {onEditInBuilder && (
          <Button variant="primary" size="sm" onClick={onEditInBuilder}>
            <Pencil className="h-3.5 w-3.5" />
            <span>{t('common.provenance.reviewUnverifiedBtn')}</span>
          </Button>
        )}
      </div>
    </div>
  );
};

export const IncompleteFinancialsCard: React.FC<{
  title?: string;
  description?: string;
  missingFields: ReadonlyArray<TrackedFinancialFieldKey>;
  providedCount?: number;
  totalCount?: number;
  onOpenBuilder?: () => void;
  className?: string;
}> = ({
  title,
  description,
  missingFields,
  providedCount,
  totalCount,
  onOpenBuilder,
  className = '',
}) => {
  const { t } = useTranslation();

  return (
    <LedgerCard variant="inset" className={`p-5 sm:p-6 space-y-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-9 w-9 rounded-[var(--radius-md)] bg-[var(--color-surface-primary)] border border-[var(--color-border-interactive)] flex items-center justify-center shrink-0">
            <Info className="h-4 w-4 text-[var(--color-accent-soft)]" />
          </div>
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
              {title ?? t('common.provenance.incompleteTitle')}
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed max-w-2xl">
              {description ?? t('common.provenance.incompleteBody')}
            </p>
          </div>
        </div>
        {typeof providedCount === 'number' && typeof totalCount === 'number' && (
          <StatusBadge tone="neutral" className="font-mono-num shrink-0">
            {t('common.provenance.completenessBadge', {
              provided: providedCount,
              total: totalCount,
            })}
          </StatusBadge>
        )}
      </div>

      {missingFields.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)]">
            {t('common.provenance.missingFieldsLabel')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {missingFields.map((fk) => (
              <span
                key={fk}
                className="px-2 py-0.5 rounded-full text-[11px] border border-[var(--color-border)] bg-[var(--color-surface-primary)] text-[var(--color-text-secondary)]"
              >
                {t(`common.provenance.fields.${fk}`, { defaultValue: fk })}
              </span>
            ))}
          </div>
        </div>
      )}

      {onOpenBuilder && (
        <div>
          <Button variant="primary" size="sm" onClick={onOpenBuilder}>
            <Pencil className="h-3.5 w-3.5" />
            <span>{t('common.provenance.completeInBuilder')}</span>
          </Button>
        </div>
      )}
    </LedgerCard>
  );
};

export const MetricTracePopover: React.FC<{
  trace: MetricTraceRecord;
  fallbackText: string;
}> = ({ trace, fallbackText }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('common.primitives.metricExplanationAria')}
        className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-accent-soft)] transition-colors rounded cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute end-0 top-6 z-[var(--z-dropdown)] w-72 max-w-[calc(100vw-2.5rem)] rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] p-3 text-[11px] leading-relaxed text-[var(--color-text-secondary)] shadow-[var(--shadow-md)] backdrop-blur-xl space-y-2"
        >
          <p>{fallbackText}</p>
          <div className="pt-1.5 border-t border-[var(--color-border)] space-y-1 text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-muted)]">
                {t('common.provenance.sourceLabel')}:
              </span>
              <DataOriginBadge origin={trace.origin} />
            </div>
            <div>
              <span className="text-[var(--color-text-muted)]">
                {t('common.provenance.formulaLabel')}:{' '}
              </span>
              <span className="font-mono-num text-[var(--color-text-primary)]">{trace.formula}</span>
            </div>
            {trace.lastUpdatedAt && (
              <div className="text-[var(--color-text-muted)]">
                {t('common.provenance.updatedLabel')}:{' '}
                {trace.lastUpdatedAt.slice(0, 10)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
