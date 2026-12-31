import React, { useEffect, useState } from 'react';
import { Dumbbell, Play, Trash2 } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  formatStopwatch,
  getSessionElapsedMs,
  getSessionProgress,
} from '../../utils/workoutSession';

/**
 * Discreet top banner rendered when an unfinished workout session exists in localStorage
 * and the full-screen player is minimized or the app was reloaded.
 */
export const ActiveWorkoutResumeBanner: React.FC = () => {
  const {
    activeWorkoutSession,
    workoutPlayerOpen,
    resumeFocusedWorkout,
    discardFocusedWorkout,
  } = usePlanner();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (!activeWorkoutSession || workoutPlayerOpen) return;
    const sync = () => setNowMs(Date.now());
    sync();
    const id = window.setInterval(sync, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [activeWorkoutSession, workoutPlayerOpen]);

  useEffect(() => {
    setConfirmDiscard(false);
  }, [activeWorkoutSession?.id, workoutPlayerOpen]);

  if (!activeWorkoutSession || workoutPlayerOpen) {
    return null;
  }

  const elapsedMs = getSessionElapsedMs(activeWorkoutSession, nowMs);
  const progress = getSessionProgress(activeWorkoutSession);
  const isPaused = activeWorkoutSession.pausedAt !== null;

  return (
    <div
      role="status"
      aria-label="Treino em andamento"
      className="mb-4 rounded-2xl border border-[var(--accent)]/35 bg-[var(--card)] px-3.5 py-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent)] shrink-0">
          <Dumbbell className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[var(--text-main)] truncate leading-snug">
            Retomar treino em andamento · {activeWorkoutSession.workoutTitle}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums truncate">
            {formatStopwatch(elapsedMs)}
            {isPaused ? ' (pausado)' : ''}
            {progress.totalSets > 0 && ` · ${progress.completedSets}/${progress.totalSets} séries`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={resumeFocusedWorkout}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity min-h-[34px] whitespace-nowrap"
        >
          <Play className="h-3 w-3 fill-current shrink-0" />
          <span>Retomar</span>
        </button>

        {confirmDiscard ? (
          <button
            type="button"
            onClick={discardFocusedWorkout}
            className="inline-flex items-center gap-1 rounded-xl border border-destructive/45 bg-destructive/15 px-2.5 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white transition-colors min-h-[34px] whitespace-nowrap"
          >
            <span>Descartar</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDiscard(true)}
            aria-label="Descartar treino em andamento"
            title="Descartar treino em andamento"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
