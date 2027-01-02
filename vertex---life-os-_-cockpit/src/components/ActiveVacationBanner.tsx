import React, { useMemo, useState } from 'react';
import { PauseCircle, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  VACATION_PERIOD_TYPE_LABELS,
  getTodayDateKey,
  isDateInPause,
} from '../types/planner';

function formatDayMonthBR(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

export const ActiveVacationBanner: React.FC = () => {
  const { state, openVacationModal, endVacationPeriodToday } = usePlanner();
  const [confirmEnd, setConfirmEnd] = useState(false);

  const todayKey = getTodayDateKey();
  const activePause = useMemo(
    () => isDateInPause(todayKey, state.vacation_periods),
    [todayKey, state.vacation_periods]
  );

  if (!activePause) return null;

  const activeFeatures = [
    activePause.pauseFixedBlocks ? 'blocos fixos pausados' : null,
    activePause.pauseRecurringTasks ? 'recorrentes pausadas' : null,
    activePause.freezeStreaks ? 'streaks congelados' : null,
    activePause.hideBurnoutAlerts ? 'alertas suaves ocultos' : null,
  ].filter(Boolean);

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 bento rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full max-w-full overflow-hidden animate-fade-in"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent)] shrink-0 mt-0.5 sm:mt-0"
          aria-hidden="true"
        >
          <PauseCircle className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-x-2 sm:gap-y-0.5">
            <p className="text-xs sm:text-[13px] font-semibold text-[var(--text-main)] leading-snug whitespace-normal break-words">
              Modo Pausa ativo: {activePause.title}{' '}
              <span className="font-mono font-medium text-[var(--text-muted)] whitespace-nowrap">
                — até {formatDayMonthBR(activePause.endDate)}
              </span>
            </p>
            <span className="self-start sm:self-center rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0">
              {VACATION_PERIOD_TYPE_LABELS[activePause.type]}
            </span>
          </div>
          {activeFeatures.length > 0 && (
            <p className="text-[11px] text-[var(--text-muted)] leading-snug whitespace-normal break-words">
              {activeFeatures.join(' · ')}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {confirmEnd ? (
          <>
            <span className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
              Encerrar agora?
            </span>
            <button
              type="button"
              onClick={() => {
                endVacationPeriodToday(activePause.id);
                setConfirmEnd(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity min-h-[34px] whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Confirmar</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmEnd(false)}
              className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors min-h-[34px] whitespace-nowrap cursor-pointer"
            >
              Cancelar
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => openVacationModal(activePause)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[34px] whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              <span>Ajustar</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[34px] whitespace-nowrap cursor-pointer"
            >
              <span>Encerrar hoje</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
