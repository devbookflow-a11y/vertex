import React from 'react';
import { ArrowDownRight, ArrowUpRight, MoreHorizontal } from 'lucide-react';

export interface ObsidianKpiCardProps {
  label: string;
  value: React.ReactNode;
  trendText: string;
  trendTone?: 'positive' | 'warning' | 'neutral';
  onAction?: () => void;
  actionLabel?: string;
}

/**
 * Reusable Obsidian Dark SaaS KPI Bento Card:
 * - Surface: #111116 (dark) / #FFFFFF (light) with subtle 1px hairline border & rounded-2xl
 * - Header: discrete muted title on left + interactive action icon on right
 * - Value: bold tabular-nums primary figure
 * - Footer: directional trend indicator (↗ #8FD84A for positive, ↘ #F9D354 for attention)
 */
export const ObsidianKpiCard: React.FC<ObsidianKpiCardProps> = ({
  label,
  value,
  trendText,
  trendTone = 'positive',
  onAction,
  actionLabel,
}) => {
  const toneClass =
    trendTone === 'positive'
      ? 'text-success'
      : trendTone === 'warning'
        ? 'text-warning'
        : 'text-muted-foreground';

  const Wrapper = onAction ? 'button' : 'div';

  return (
    <Wrapper
      {...(onAction
        ? {
            type: 'button' as const,
            onClick: onAction,
            'aria-label': actionLabel ?? `Abrir ${label}`,
          }
        : {})}
      className={`group w-full text-left rounded-2xl border border-border bg-card p-4 sm:p-5 transition-colors duration-150 ${
        onAction
          ? 'hover:border-primary/40 hover:bg-card/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 cursor-pointer'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground truncate">{label}</span>
        {onAction ? (
          <span
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground group-hover:text-foreground group-hover:bg-secondary transition-colors shrink-0"
            aria-hidden="true"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        ) : (
          <MoreHorizontal className="h-4 w-4 text-muted-foreground/70 shrink-0" aria-hidden="true" />
        )}
      </div>

      <div className="mt-2.5 text-2xl sm:text-3xl font-semibold tracking-tight text-foreground tabular-nums leading-none truncate">
        {value}
      </div>

      <div className={`mt-2.5 flex items-center gap-1 text-[11px] font-medium ${toneClass}`}>
        {trendTone === 'positive' && <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />}
        {trendTone === 'warning' && <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />}
        <span className="truncate tabular-nums">{trendText}</span>
      </div>
    </Wrapper>
  );
};
