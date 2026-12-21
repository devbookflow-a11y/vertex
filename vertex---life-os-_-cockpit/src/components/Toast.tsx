import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

export const Toast: React.FC = () => {
  const { toast, dismissToast } = usePlanner();
  if (!toast) return null;

  const toneStyles = {
    default: 'bg-popover text-popover-foreground border-input',
    success: 'bg-popover text-popover-foreground border-success/40',
    warning: 'bg-popover text-popover-foreground border-warning/40',
    error: 'bg-popover text-popover-foreground border-destructive/40',
  }[toast.tone ?? 'default'];

  const iconClass =
    toast.tone === 'success'
      ? 'text-success'
      : toast.tone === 'warning'
        ? 'text-warning'
        : toast.tone === 'error'
          ? 'text-destructive'
          : 'text-primary';

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warning' || toast.tone === 'error'
        ? AlertTriangle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-4 right-4 bottom-[calc(84px+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-24 lg:bottom-6 md:max-w-sm z-[70] pointer-events-none flex justify-center md:justify-end"
    >
      <div
        className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl animate-sheet-up ${toneStyles}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
        <span className="leading-snug flex-1">{toast.text}</span>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Fechar aviso"
          className="p-1 opacity-70 hover:opacity-100 transition-opacity shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
