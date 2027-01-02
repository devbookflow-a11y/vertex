import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  SkipForward,
  Timer,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { WORKOUT_EFFORT_LABELS, WorkoutEffortLevel } from '../../types/planner';
import {
  formatDurationSummaryPT,
  formatRestCountdown,
  formatStopwatch,
  getSessionElapsedMs,
  getSessionProgress,
  playRestCompleteFeedback,
} from '../../utils/workoutSession';
import { ExercisePhotoLightbox, ExerciseThumbnail, LightboxExercisePhoto } from './ExerciseImageTools';

const REST_PRESET_OPTIONS = [45, 60, 90, 120] as const;

const EFFORT_OPTIONS: {
  id: WorkoutEffortLevel;
  label: string;
  hint: string;
}[] = [
  { id: 'light', label: WORKOUT_EFFORT_LABELS.light, hint: 'Recuperação / tranquilo' },
  { id: 'ideal', label: WORKOUT_EFFORT_LABELS.ideal, hint: 'Ritmo consistente' },
  { id: 'intense', label: WORKOUT_EFFORT_LABELS.intense, hint: 'Esforço máximo' },
];

export const FocusedWorkoutPlayer: React.FC = () => {
  const {
    state,
    activeWorkoutSession,
    workoutPlayerOpen,
    minimizeFocusedWorkout,
    updateActiveWorkoutSession,
    discardFocusedWorkout,
    completeFocusedWorkout,
  } = usePlanner();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [restFinishedBanner, setRestFinishedBanner] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [effortLevel, setEffortLevel] = useState<WorkoutEffortLevel>('ideal');
  const [sessionNotes, setSessionNotes] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxExercisePhoto | null>(null);

  const restAlertedForEndsAtRef = useRef<number | null>(null);
  const exerciseRefs = useRef<Record<string, HTMLElement | null>>({});

  // Lock background scroll while full-screen player is open
  useEffect(() => {
    if (!workoutPlayerOpen || !activeWorkoutSession) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [workoutPlayerOpen, activeWorkoutSession]);

  // Reset modal transient states when opening/changing session
  useEffect(() => {
    if (!workoutPlayerOpen) {
      setFinishModalOpen(false);
      setConfirmDiscard(false);
    }
  }, [workoutPlayerOpen]);

  // Timestamp-driven tick + instant refresh when returning from iOS screen lock or tab switch
  useEffect(() => {
    if (!workoutPlayerOpen || !activeWorkoutSession) return;

    const syncClock = () => setNowMs(Date.now());
    syncClock();

    const intervalId = window.setInterval(syncClock, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncClock);
    };
  }, [workoutPlayerOpen, activeWorkoutSession]);

  // Detect rest timer completion (timestamp-based so background lock still alerts cleanly)
  const restEndsAt = activeWorkoutSession?.restEndsAt ?? null;
  const restRemainingMs = restEndsAt !== null ? Math.max(0, restEndsAt - nowMs) : 0;

  useEffect(() => {
    if (!workoutPlayerOpen || !activeWorkoutSession || restEndsAt === null) return;
    if (restRemainingMs === 0 && restAlertedForEndsAtRef.current !== restEndsAt) {
      restAlertedForEndsAtRef.current = restEndsAt;
      setRestFinishedBanner(true);
      playRestCompleteFeedback(state.settings.pomodoroSoundEnabled !== false);
      updateActiveWorkoutSession((prev) => ({
        ...prev,
        restEndsAt: null,
      }));
    }
  }, [
    workoutPlayerOpen,
    activeWorkoutSession,
    restEndsAt,
    restRemainingMs,
    state.settings.pomodoroSoundEnabled,
    updateActiveWorkoutSession,
  ]);

  const progress = useMemo(
    () => (activeWorkoutSession ? getSessionProgress(activeWorkoutSession) : null),
    [activeWorkoutSession]
  );

  if (!workoutPlayerOpen || !activeWorkoutSession || !progress) {
    return null;
  }

  const isPaused = activeWorkoutSession.pausedAt !== null;
  const elapsedMs = getSessionElapsedMs(activeWorkoutSession, nowMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const stopwatchDisplay = formatStopwatch(elapsedMs);
  const isResting = restEndsAt !== null && restRemainingMs > 0;
  const restProgressPct =
    isResting && activeWorkoutSession.restDurationSeconds > 0
      ? Math.max(
          0,
          Math.min(100, (restRemainingMs / (activeWorkoutSession.restDurationSeconds * 1000)) * 100)
        )
      : 0;
  const allSetsDone = progress.totalSets > 0 && progress.completedSets === progress.totalSets;

  const handleTogglePause = () => {
    const ts = Date.now();
    setNowMs(ts);
    updateActiveWorkoutSession((prev) => {
      if (prev.pausedAt === null) {
        return { ...prev, pausedAt: ts };
      }
      const deltaPaused = Math.max(0, ts - prev.pausedAt);
      return {
        ...prev,
        pausedAt: null,
        accumulatedPausedMs: prev.accumulatedPausedMs + deltaPaused,
      };
    });
  };

  const handleToggleSet = (exerciseId: string, setIndex: number) => {
    const ts = Date.now();
    let autoAdvanceTargetId: string | null = null;
    let markedSetAsDone = false;

    updateActiveWorkoutSession((prev) => {
      const nextExercises = prev.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.index !== setIndex) return s;
            const nextDone = !s.done;
            if (nextDone) markedSetAsDone = true;
            return { ...s, done: nextDone };
          }),
        };
      });

      const updatedExercise = nextExercises.find((ex) => ex.id === exerciseId);
      const exerciseNowComplete = Boolean(
        updatedExercise &&
          updatedExercise.sets.length > 0 &&
          updatedExercise.sets.every((s) => s.done)
      );

      let nextActiveId = prev.activeExerciseId;
      if (markedSetAsDone && exerciseNowComplete) {
        const currentIdx = nextExercises.findIndex((ex) => ex.id === exerciseId);
        // Find next incomplete exercise after current, or wrap to first incomplete
        const nextAfter = nextExercises
          .slice(currentIdx + 1)
          .find((ex) => ex.sets.some((s) => !s.done));
        const firstIncomplete = nextExercises.find((ex) => ex.sets.some((s) => !s.done));
        const nextPending = nextAfter ?? firstIncomplete ?? null;
        nextActiveId = nextPending ? nextPending.id : null;
        autoAdvanceTargetId = nextActiveId;
      }

      const restSeconds = prev.restDefaultSeconds || 60;
      const nextRestEndsAt = markedSetAsDone ? ts + restSeconds * 1000 : prev.restEndsAt;

      return {
        ...prev,
        exercises: nextExercises,
        activeExerciseId: nextActiveId,
        restEndsAt: nextRestEndsAt,
        restDurationSeconds: markedSetAsDone ? restSeconds : prev.restDurationSeconds,
      };
    });

    if (markedSetAsDone) {
      setRestFinishedBanner(false);
      setNowMs(ts);
    }

    if (autoAdvanceTargetId) {
      window.setTimeout(() => {
        const el = exerciseRefs.current[autoAdvanceTargetId!];
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 160);
    }
  };

  const handleToggleExerciseAccordion = (exerciseId: string) => {
    updateActiveWorkoutSession((prev) => ({
      ...prev,
      activeExerciseId: prev.activeExerciseId === exerciseId ? null : exerciseId,
    }));
  };

  const handleSetRestPreset = (seconds: number) => {
    const ts = Date.now();
    setRestFinishedBanner(false);
    setNowMs(ts);
    updateActiveWorkoutSession((prev) => ({
      ...prev,
      restDefaultSeconds: seconds,
      restEndsAt: prev.restEndsAt !== null ? ts + seconds * 1000 : null,
      restDurationSeconds: seconds,
    }));
  };

  const handleStartManualRest = () => {
    const ts = Date.now();
    setRestFinishedBanner(false);
    setNowMs(ts);
    updateActiveWorkoutSession((prev) => {
      const secs = prev.restDefaultSeconds || 60;
      return {
        ...prev,
        restEndsAt: ts + secs * 1000,
        restDurationSeconds: secs,
      };
    });
  };

  const handleAdjustRest = (deltaSeconds: number) => {
    const ts = Date.now();
    setNowMs(ts);
    updateActiveWorkoutSession((prev) => {
      if (prev.restEndsAt === null) return prev;
      const remainingMs = Math.max(0, prev.restEndsAt - ts);
      const nextRemainingMs = Math.max(5_000, remainingMs + deltaSeconds * 1000);
      const nextDurationSeconds = Math.max(
        prev.restDurationSeconds,
        Math.ceil(nextRemainingMs / 1000)
      );
      return {
        ...prev,
        restEndsAt: ts + nextRemainingMs,
        restDurationSeconds: nextDurationSeconds,
      };
    });
  };

  const handleSkipRest = () => {
    setRestFinishedBanner(false);
    updateActiveWorkoutSession((prev) => ({
      ...prev,
      restEndsAt: null,
    }));
  };

  const handleOpenFinishModal = () => {
    setNowMs(Date.now());
    setConfirmDiscard(false);
    setFinishModalOpen(true);
  };

  const handleSaveAndComplete = (e: React.FormEvent) => {
    e.preventDefault();
    completeFocusedWorkout({
      effortLevel,
      notes: sessionNotes,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Modo Treino Focado — ${activeWorkoutSession.workoutTitle}`}
      className="fixed inset-0 z-[70] flex flex-col bg-[#F7F4EF] dark:bg-[#050507] text-[var(--text-main)] overflow-hidden"
    >
      {/* =========================================================
          1. TOPO FIXO — CRONÔMETRO + CONTROLES + PROGRESSO (iOS Safe Area Top)
         ========================================================= */}
      <header className="shrink-0 border-b border-[var(--card-border)] bg-[#FFFFFF]/95 dark:bg-[#0B0B0F]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-3.5 space-y-3">
          {/* Row 1: Minimize + Title + Status */}
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={minimizeFocusedWorkout}
              aria-label="Minimizar treino em andamento"
              title="Minimizar (o cronômetro continua rodando)"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0"
            >
              <ChevronDown className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                  Modo Treino Focado
                </span>
                {isPaused && (
                  <span className="text-[11px] font-semibold text-warning shrink-0">
                    · Pausado
                  </span>
                )}
              </div>
              <h1 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] truncate leading-snug">
                {activeWorkoutSession.workoutTitle}
              </h1>
            </div>

            {progress.totalSets > 0 && (
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-xs font-semibold text-[var(--text-main)]">
                  {progress.completedSets}/{progress.totalSets} séries
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {progress.completedExercises}/{progress.totalExercises} exerc.
                </div>
              </div>
            )}
          </div>

          {/* Row 2: High-Contrast Stopwatch + Touch-Friendly Pause/Resume & Finalizar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div
                aria-live="off"
                className={`font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none ${
                  isPaused ? 'text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                }`}
              >
                {stopwatchDisplay}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTogglePause}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 min-h-[44px] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap active:scale-[0.98] ${
                  isPaused
                    ? 'border-[var(--accent)]/50 bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)]'
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="h-4 w-4 fill-current shrink-0" />
                    <span>Retomar</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4 shrink-0" />
                    <span>Pausar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenFinishModal}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 min-h-[44px] text-xs sm:text-sm font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <Flag className="h-4 w-4 shrink-0" />
                <span>Finalizar</span>
              </button>
            </div>
          </div>

          {/* Row 3: Discreet Progress Bar */}
          {progress.totalSets > 0 && (
            <div className="space-y-1">
              <div
                className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden"
                role="progressbar"
                aria-valuenow={progress.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progresso das séries do treino"
              >
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{
                    width: `${progress.pct}%`,
                    backgroundColor: allSetsDone ? 'var(--lime)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* =========================================================
          2. CORPO ROLÁVEL — ACORDEÃO DE EXERCÍCIOS EM FOCO
         ========================================================= */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-2xl px-4 py-4 pb-8 space-y-3">
          {activeWorkoutSession.workoutFocus && (
            <p className="text-xs text-[var(--text-muted)] px-1">
              Foco: <span className="text-[var(--text-main)] font-medium">{activeWorkoutSession.workoutFocus}</span>
            </p>
          )}

          {/* Banner gentil quando todas as séries forem concluídas */}
          {allSetsDone && (
            <div className="rounded-2xl border border-[var(--lime)]/40 bg-[var(--success-soft)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className="h-5 w-5 shrink-0"
                  style={{ color: 'var(--lime)' }}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-main)]">
                    Todas as séries concluídas!
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Pronto para registrar o resumo e finalizar a sessão.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenFinishModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 min-h-[40px] text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>Finalizar Treino</span>
              </button>
            </div>
          )}

          {/* Caso o treino não tenha exercícios cadastrados (sessão livre) */}
          {activeWorkoutSession.exercises.length === 0 ? (
            <div className="bento rounded-2xl p-8 text-center space-y-3">
              <Dumbbell className="h-8 w-8 mx-auto text-[var(--accent)] opacity-80" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  Sessão em andamento
                </p>
                <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto leading-relaxed">
                  Nenhum exercício listado nesta ficha. Use o cronômetro acima e o timer de descanso
                  abaixo para acompanhar sua sessão livremente.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeWorkoutSession.exercises.map((ex, exIdx) => {
                const doneSets = ex.sets.filter((s) => s.done).length;
                const totalSets = ex.sets.length;
                const isExerciseDone = totalSets > 0 && doneSets === totalSets;
                const isExpanded = activeWorkoutSession.activeExerciseId === ex.id;

                return (
                  <article
                    key={ex.id}
                    ref={(node) => {
                      exerciseRefs.current[ex.id] = node;
                    }}
                    className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                      isExpanded
                        ? 'border-[var(--accent)]/60 bg-[var(--card)] ring-1 ring-[var(--accent)]/20'
                        : isExerciseDone
                          ? 'border-[var(--card-border)] bg-[var(--card)]/70 opacity-80'
                          : 'border-[var(--card-border)] bg-[var(--card)]'
                    }`}
                  >
                    {/* Accordion Header */}
                    <div className="flex items-center gap-3 px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleExerciseAccordion(ex.id)}
                        aria-expanded={isExpanded}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-semibold shrink-0 transition-colors ${
                            isExerciseDone
                              ? 'text-[#050507]'
                              : isExpanded
                                ? 'bg-[var(--accent)] text-white'
                                : 'border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                          style={
                            isExerciseDone
                              ? { backgroundColor: 'var(--lime)' }
                              : undefined
                          }
                        >
                          {isExerciseDone ? (
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          ) : (
                            exIdx + 1
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <h2
                              className={`text-sm sm:text-[15px] font-semibold leading-snug truncate ${
                                isExerciseDone
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-main)]'
                              }`}
                            >
                              {ex.name}
                            </h2>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                            {ex.setsReps && <span>{ex.setsReps}</span>}
                            {ex.setsReps && <span aria-hidden="true">·</span>}
                            <span
                              className={
                                isExerciseDone
                                  ? 'font-semibold'
                                  : isExpanded
                                    ? 'text-[var(--accent)] font-semibold'
                                    : ''
                              }
                              style={isExerciseDone ? { color: 'var(--lime)' } : undefined}
                            >
                              {doneSets}/{totalSets} {totalSets === 1 ? 'série' : 'séries'}
                            </span>
                          </div>
                        </div>
                      </button>

                      {ex.imageUrl && (
                        <ExerciseThumbnail
                          src={ex.imageUrl}
                          alt={ex.name}
                          onClick={() =>
                            setLightboxPhoto({
                              src: ex.imageUrl!,
                              exerciseName: ex.name,
                              setsReps: ex.setsReps,
                              workoutTitle: activeWorkoutSession.workoutTitle,
                            })
                          }
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleExerciseAccordion(ex.id)}
                        aria-label={isExpanded ? `Recolher ${ex.name}` : `Expandir ${ex.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors shrink-0"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {/* Accordion Body: Discrete Set Rows */}
                    {isExpanded && (
                      <div className="px-4 pb-3.5 pt-1 border-t border-[var(--card-border)]/80 divide-y divide-[var(--card-border)]/65">
                        {ex.sets.map((setItem) => (
                          <button
                            key={setItem.index}
                            type="button"
                            onClick={() => handleToggleSet(ex.id, setItem.index)}
                            aria-pressed={setItem.done}
                            className={`w-full flex items-center justify-between gap-3 py-2.5 min-h-[52px] text-left transition-colors active:scale-[0.995] ${
                              setItem.done ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`font-mono text-xs font-semibold tabular-nums w-16 shrink-0 ${
                                  setItem.done
                                    ? 'text-[var(--text-muted)]'
                                    : 'text-[var(--text-main)]'
                                }`}
                              >
                                Série {setItem.index}
                              </span>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                                {setItem.repsLabel && (
                                  <span className="text-[var(--text-main)]/85">
                                    {setItem.repsLabel}
                                  </span>
                                )}
                                {setItem.loadLabel && (
                                  <>
                                    {setItem.repsLabel && <span aria-hidden="true">·</span>}
                                    <span>{setItem.loadLabel}</span>
                                  </>
                                )}
                                {!setItem.repsLabel && !setItem.loadLabel && (
                                  <span>Executar série</span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 transition-all shrink-0 ${
                                setItem.done
                                  ? 'text-[#050507]'
                                  : 'border-[var(--card-hover)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                              }`}
                              style={
                                setItem.done
                                  ? {
                                      backgroundColor: 'var(--lime)',
                                      borderColor: 'var(--lime)',
                                    }
                                  : undefined
                              }
                            >
                              <Check
                                className={`h-4 w-4 stroke-[2.75] ${
                                  setItem.done ? 'opacity-100' : 'opacity-35'
                                }`}
                              />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* =========================================================
          3. BARRA INFERIOR FIXA — TIMER DE DESCANSO INTEGRADO (iOS Safe Area Bottom)
         ========================================================= */}
      <footer className="shrink-0 border-t border-[var(--card-border)] bg-[#FFFFFF]/95 dark:bg-[#0B0B0F]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        {/* Countdown Progress Strip */}
        {isResting && (
          <div className="h-1 w-full bg-[var(--card-border)] overflow-hidden">
            <div
              className="h-full transition-all duration-200 ease-linear"
              style={{
                width: `${restProgressPct}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        )}

        <div className="mx-auto w-full max-w-2xl px-4 py-3">
          {restFinishedBanner && !isResting ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--lime)]/45 bg-[var(--success-soft)] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--lime)' }}
                />
                <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">
                  Descanso concluído — hora da próxima série!
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleStartManualRest}
                  className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[36px]"
                >
                  +{activeWorkoutSession.restDefaultSeconds}s
                </button>
                <button
                  type="button"
                  onClick={() => setRestFinishedBanner(false)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity min-h-[36px]"
                >
                  Ok
                </button>
              </div>
            </div>
          ) : isResting ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Timer className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Descanso
                  </span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[var(--text-main)] leading-none">
                    {formatRestCountdown(restRemainingMs)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAdjustRest(-15)}
                    aria-label="Subtrair 15 segundos do descanso"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 min-h-[40px] font-mono text-xs font-semibold text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                  >
                    <Minus className="h-3 w-3" />
                    <span>15s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustRest(15)}
                    aria-label="Adicionar 15 segundos ao descanso"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 min-h-[40px] font-mono text-xs font-semibold text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    <span>15s</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSkipRest}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-tint)] px-3 min-h-[40px] text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors whitespace-nowrap"
                  >
                    <SkipForward className="h-3.5 w-3.5 shrink-0" />
                    <span>Pular descanso</span>
                  </button>
                </div>
              </div>

              {/* Presets rápidos de descanso */}
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span className="shrink-0">Padrão:</span>
                <div className="flex items-center gap-1">
                  {REST_PRESET_OPTIONS.map((sec) => {
                    const active = activeWorkoutSession.restDefaultSeconds === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleSetRestPreset(sec)}
                        className={`rounded-lg px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Timer className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="text-xs text-[var(--text-muted)] mr-1">Descanso:</span>
                {REST_PRESET_OPTIONS.map((sec) => {
                  const active = activeWorkoutSession.restDefaultSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleSetRestPreset(sec)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-medium transition-colors min-h-[34px] ${
                        active
                          ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleStartManualRest}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 min-h-[36px] text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Iniciar descanso</span>
              </button>
            </div>
          )}
        </div>
      </footer>

      {/* =========================================================
          4. MODAL DE RESUMO AO FINALIZAR O TREINO
         ========================================================= */}
      {finishModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-workout-heading"
          onClick={() => setFinishModalOpen(false)}
          className="fixed inset-0 z-30 flex items-end md:items-center justify-center bg-black/30 dark:bg-black/60 backdrop-blur-sm p-0 md:p-5 animate-fade-in"
        >
          <form
            onSubmit={handleSaveAndComplete}
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col max-h-[90dvh] w-full md:max-w-md rounded-t-3xl md:rounded-3xl border border-[var(--card-border)] dark:border-white/10 bg-card text-card-foreground shadow-2xl overflow-hidden animate-sheet-up"
          >
            {/* Mobile grab handle */}
            <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
              <span className="h-1 w-10 rounded-full bg-foreground/15 dark:bg-white/20" />
            </div>

            {/* Sticky Header */}
            <div className="px-5 py-4 border-b border-[var(--card-border)] dark:border-white/10 shrink-0">
              <p className="text-[11px] font-medium text-muted-foreground">
                Resumo da sessão
              </p>
              <h2
                id="finish-workout-heading"
                className="text-base font-semibold tracking-tight text-card-foreground leading-snug mt-0.5 truncate"
              >
                {activeWorkoutSession.workoutTitle}
              </h2>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
              {/* Real Duration + Sets/Exercises Summary */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-[11px] text-muted-foreground">Tempo total real</span>
                  <p className="font-mono text-sm sm:text-base font-semibold tabular-nums text-foreground">
                    {formatDurationSummaryPT(elapsedSeconds)}
                  </p>
                </div>
                <div className="space-y-0.5 min-w-0 border-l border-[var(--card-border)] pl-3">
                  <span className="text-[11px] text-muted-foreground">Execução</span>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-foreground">
                    {progress.completedExercises}/{progress.totalExercises} exerc.
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {progress.completedSets}/{progress.totalSets} séries
                  </p>
                </div>
              </div>

              {/* Percepção de esforço / energia */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-muted-foreground">
                  Percepção de esforço
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {EFFORT_OPTIONS.map((opt) => {
                    const selected = effortLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEffortLevel(opt.id)}
                        aria-pressed={selected}
                        className={`rounded-xl border px-2.5 py-2.5 min-h-[44px] text-center transition-all cursor-pointer ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-foreground hover:border-[var(--card-hover)]'
                        }`}
                      >
                        <span className="block text-xs sm:text-sm">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Observações opcionais */}
              <div className="space-y-1.5">
                <label
                  htmlFor="focused-workout-notes"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Observações da sessão (opcional)
                </label>
                <textarea
                  id="focused-workout-notes"
                  rows={2}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Ex.: aumentei a carga no supino, ótima energia hoje..."
                  className="w-full rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 focus-visible:border-[var(--accent)] resize-none transition-all"
                />
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-[var(--card-border)] dark:border-white/10 bg-card space-y-2.5">
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFinishModalOpen(false)}
                  className="flex-1 inline-flex items-center justify-center rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 min-h-[42px] text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors cursor-pointer"
                >
                  Voltar ao treino
                </button>
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 min-h-[42px] text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  <span>Salvar e Concluir</span>
                </button>
              </div>

              {/* Discreet discard option */}
              <div className="flex justify-center">
                {confirmDiscard ? (
                  <div className="inline-flex items-center gap-2.5 text-xs py-1">
                    <span className="text-muted-foreground">Descartar sem salvar?</span>
                    <button
                      type="button"
                      onClick={discardFocusedWorkout}
                      className="font-semibold text-destructive hover:underline cursor-pointer"
                    >
                      Sim, descartar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive transition-colors py-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Descartar treino</span>
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Optional Exercise Photo Lightbox */}
      <ExercisePhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
};
