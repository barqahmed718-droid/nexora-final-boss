import React, { useState } from 'react';
import { HelpCircle, X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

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
        className="text-slate-400 hover:text-cyan-400 transition-colors focus-visible:outline-none"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute right-0 top-6 z-40 w-60 rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#151B38] p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 shadow-xl"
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
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#10152B] p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
              danger
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-[#7957FF] hover:bg-[#6642F0]'
            }`}
          >
            {confirmLabel}
          </button>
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
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#141A35]/95 backdrop-blur-md p-3.5 shadow-xl flex items-start gap-3"
        >
          {t.tone === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-[#31C48D] shrink-0 mt-0.5" />
          )}
          {t.tone === 'warning' && (
            <AlertTriangle className="h-4 w-4 text-[#F6B94A] shrink-0 mt-0.5" />
          )}
          {t.tone === 'info' && (
            <Info className="h-4 w-4 text-[#35D8F2] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.title}</p>
            {t.detail && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                {t.detail}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

