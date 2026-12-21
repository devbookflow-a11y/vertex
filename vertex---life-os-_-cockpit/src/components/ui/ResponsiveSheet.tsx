import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ResponsiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Hybrid responsive overlay styled in Class OS / Obsidian Dark:
 * - Strict 3-zone flex layout: fixed Header (shrink-0), internally scrollable Body (flex-1 min-h-0 overflow-y-auto),
 *   and always-visible Footer (shrink-0) so action buttons never clip on short viewports or mobile keyboards.
 * - Mobile (< 768px): Tactile Bottom Sheet with grab handle & safe-area padding
 * - Desktop (>= 768px): Centered Dialog with crisp border & backdrop
 * Supports ESC key and backdrop click dismissal.
 */
export const ResponsiveSheet: React.FC<ResponsiveSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'md:max-w-lg',
  headerRight,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center bg-black/60 dark:bg-black/75 backdrop-blur-[2px] p-0 md:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col max-h-[85vh] sm:max-h-[88vh] w-full ${maxWidthClass} overflow-hidden rounded-t-2xl md:rounded-2xl border border-border dark:border-white/10 bg-card text-card-foreground shadow-2xl animate-sheet-up`}
      >
        {/* Mobile grab handle */}
        <div className="md:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
          <span className="h-1 w-10 rounded-full bg-border dark:bg-white/15" />
        </div>

        {/* Fixed Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border dark:border-white/10 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-card-foreground truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 ${
            footer ? '' : 'pb-safe'
          }`}
        >
          {children}
        </div>

        {/* Always-Visible Footer */}
        {footer && (
          <div className="shrink-0 px-5 py-3.5 border-t border-border dark:border-white/10 bg-card pb-safe flex flex-wrap items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
