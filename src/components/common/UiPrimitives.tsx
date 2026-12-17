import React, { useEffect, useState } from 'react';
import {
  HelpCircle,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  Search,
  AlertCircle,
} from 'lucide-react';

/** Crisp geometric NEXORA ledger mark (Cobalt Indigo + Ice Teal baseline). */
export const NexoraBrandMark: React.FC<{ className?: string }> = ({
  className = 'h-8 w-8',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={`${className} shrink-0`}
  >
    <rect
      x="1"
      y="1"
      width="30"
      height="30"
      rx="7"
      fill="var(--color-surface-secondary)"
      stroke="var(--color-border-interactive)"
      strokeWidth="1.25"
    />
    <path
      d="M9 22V10L16 18.5L23 10V22"
      stroke="var(--color-accent)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="23" cy="10" r="2.2" fill="var(--color-analytical)" />
  </svg>
);

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-[var(--color-accent-foreground)] border border-transparent shadow-[var(--shadow-sm)]',
  secondary:
    'bg-[var(--color-surface-primary)] hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] border border-[var(--color-border-interactive)]',
  ghost:
    'bg-transparent hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-transparent',
  danger:
    'bg-[var(--color-danger)] hover:opacity-90 text-white border border-transparent',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[40px] px-4 py-2 text-xs',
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
    className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...props}
  />
);

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }
> = ({ active = false, className = '', type = 'button', ...props }) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center min-h-[38px] min-w-[38px] p-2 rounded-[var(--radius-md)] border transition-colors cursor-pointer disabled:opacity-50 ${
      active
        ? 'bg-[var(--color-accent-subtle)] border-[var(--color-accent-border)] text-[var(--color-accent)]'
        : 'bg-transparent border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)]'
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
      ? 'bg-[var(--color-surface-secondary)] border-[var(--color-border)]'
      : variant === 'elevated'
        ? 'bg-[var(--color-surface-elevated)] border-[var(--color-border-interactive)] shadow-[var(--shadow-md)]'
        : 'bg-[var(--color-surface-primary)] border-[var(--color-border)]';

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
    'bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border)]',
  accent:
    'bg-[var(--color-accent-subtle)] text-[var(--color-accent)] border-[var(--color-accent-border)]',
  analytical:
    'bg-[var(--color-analytical-subtle)] text-[var(--color-analytical)] border-[var(--color-border-interactive)]',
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
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-xs)] border text-[11px] font-medium leading-tight whitespace-nowrap ${BADGE_STYLES[tone]} ${className}`}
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
    className={`w-full min-h-[40px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)] transition-colors ${className}`}
    {...props}
  />
);

export const SelectField: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select
    className={`w-full min-h-[40px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border-interactive)] px-3 py-2 text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)] transition-colors ${className}`}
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
    <Search className="h-3.5 w-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="search"
      className={`w-full min-h-[36px] rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] pl-8 pr-3 py-1.5 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)] focus:bg-[var(--color-surface-primary)] transition-colors ${className}`}
      {...props}
    />
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] px-6 py-10 text-center space-y-3">
    {icon && (
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]">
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
    className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-subtle)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--color-danger)]"
  >
    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
    <div className="space-y-0.5">
      {title && <p className="font-semibold">{title}</p>}
      <p className="text-[var(--color-text-primary)]">{message}</p>
    </div>
  </div>
);

export const ViewLoadingSkeleton: React.FC = () => (
  <div
    aria-busy="true"
    aria-label="Loading workspace view"
    className="space-y-6 animate-pulse"
  >
    <div className="space-y-2">
      <div className="h-4 w-36 rounded bg-[var(--color-surface-secondary)]" />
      <div className="h-7 w-72 max-w-full rounded bg-[var(--color-surface-secondary)]" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map((k) => (
        <div
          key={k}
          className="h-28 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-primary)]"
        />
      ))}
    </div>
    <div className="h-64 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-primary)]" />
  </div>
);

interface MetricTooltipProps {
  text: string;
}

export const MetricTooltip: React.FC<MetricTooltipProps> = ({ text }) => {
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
        aria-label="Metric explanation"
        className="p-1 -m-1 text-[var(--color-text-muted)] hover:text-[var(--color-accent)] transition-colors rounded cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute right-0 top-6 z-[var(--z-dropdown)] w-64 max-w-[calc(100vw-2.5rem)] rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] p-2.5 text-[11px] leading-relaxed text-[var(--color-text-secondary)] shadow-[var(--shadow-md)]"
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
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}) => {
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
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-primary)] p-6 space-y-4 shadow-[var(--shadow-modal)]"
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
            aria-label="Close dialog"
            className="p-1 -m-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm}>
            {confirmLabel}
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
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(var(--bottom-nav-height)+var(--safe-bottom)+0.75rem)] lg:bottom-5 right-4 lg:right-5 left-4 sm:left-auto z-[var(--z-toast)] flex flex-col gap-2 sm:max-w-sm pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto rounded-[var(--radius-md)] border border-[var(--color-border-interactive)] bg-[var(--color-surface-elevated)] p-3.5 shadow-[var(--shadow-md)] flex items-start gap-3"
        >
          {t.tone === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
          )}
          {t.tone === 'warning' && (
            <AlertTriangle className="h-4 w-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
          )}
          {t.tone === 'info' && (
            <Info className="h-4 w-4 text-[var(--color-analytical)] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[var(--color-text-primary)]">{t.title}</p>
            {t.detail && (
              <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5 leading-snug">
                {t.detail}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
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
      className={`inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] border border-[var(--color-border)] ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        const padding =
          size === 'xs'
            ? 'min-h-[30px] px-2 sm:px-2.5 py-1 text-[11px]'
            : 'min-h-[34px] px-2.5 sm:px-3 py-1.5 text-xs';
        const activeStyle =
          variant === 'accent'
            ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] border-transparent shadow-[var(--shadow-sm)]'
            : 'bg-[var(--color-surface-primary)] text-[var(--color-text-primary)] border-[var(--color-border-interactive)] shadow-[var(--shadow-sm)]';

        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center justify-center rounded-[var(--radius-sm)] border font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${padding} ${
              active
                ? activeStyle
                : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
