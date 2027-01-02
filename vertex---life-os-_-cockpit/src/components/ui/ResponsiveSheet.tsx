import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ResponsiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  footerLeft?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Unified Modal / Bottom-Sheet Shell for Vertex OS (Obsidian Dark & Warm Cream):
 * - Backdrop: balanced darkening + soft blur (bg-black/30 in Warm Cream, bg-black/60 in Obsidian Dark),
 *   dismisses on backdrop click or ESC key.
 * - Strict 3-zone flex layout: sticky Header (shrink-0), internally scrollable Body (flex-1 min-h-0 overflow-y-auto),
 *   and sticky Footer (shrink-0) with safe-area padding on iPhone/iOS.
 * - Mobile (< 768px): Bottom sheet (rounded-t-3xl, max-h-[90dvh], grab handle).
 * - Desktop (>= 768px): Centered elevated card dialog (md:rounded-3xl, max-h-[90dvh]).
 */
export const ResponsiveSheet: React.FC<ResponsiveSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'md:max-w-lg',
  headerRight,
  footer,
  footerLeft,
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

  const hasFooter = Boolean(footer || footerLeft);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center bg-black/30 dark:bg-black/60 backdrop-blur-sm p-0 md:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col max-h-[90dvh] w-full ${maxWidthClass} overflow-hidden rounded-t-3xl md:rounded-3xl border border-[var(--card-border)] dark:border-white/10 bg-card text-card-foreground shadow-[0_24px_64px_-16px_rgba(0,0,0,0.32)] dark:shadow-[0_24px_70px_-12px_rgba(0,0,0,0.75)] animate-sheet-up`}
      >
        {/* Mobile grab handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="h-1 w-10 rounded-full bg-foreground/15 dark:bg-white/20" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--card-border)] dark:border-white/10 shrink-0">
          <div className="min-w-0 pt-0.5">
            <h2 className="text-base font-semibold tracking-tight text-card-foreground truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground active:scale-95 transition-all cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4 ${
            hasFooter ? '' : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </div>

        {/* Sticky Footer */}
        {hasFooter && (
          <div className="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-[var(--card-border)] dark:border-white/10 bg-card flex flex-wrap items-center justify-end gap-2.5">
            {footerLeft && (
              <div className="mr-auto flex items-center gap-2">{footerLeft}</div>
            )}
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ModalShell = ResponsiveSheet;
