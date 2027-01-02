import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  ActiveFocusTimerState,
  FocusTargetKind,
  FocusTimerMode,
  PillarId,
  Task,
  WheelOfLifeMacroPillar,
  doesTaskOccurOnDate,
  formatDuration,
  formatSafeUrl,
  generateId,
  getTodayDateKey,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  parseDateKey,
} from '../types/planner';
import {
  FOCUS_MACRO_PILLARS,
  createIdleFocusTimerState,
  formatFocusClock,
  getFocusTimerDisplaySeconds,
  getFocusTimerElapsedMs,
  getMacroPillarMeta,
  getTargetSecondsForMode,
  isFocusTimerActive,
  isFocusTimerPaused,
  isFocusTimerRunning,
} from '../utils/focusTimerSession';
import { playFocusCompleteChime } from '../utils/sound';
import { PillarBadge } from './PillarBadge';

const TASK_PRESETS: { id: FocusTimerMode; label: string; short: string; minutes?: number }[] = [
  { id: '25', label: '25m (Pomodoro)', short: '25m', minutes: 25 },
  { id: '50', label: '50m (Deep Work)', short: '50m', minutes: 50 },
  { id: '15', label: '15m (Sprint)', short: '15m', minutes: 15 },
  { id: 'custom', label: 'Personalizado', short: 'Custom' },
];

const LAUNCHER_PRESETS: { id: FocusTimerMode; label: string; short: string }[] = [
  { id: '25', label: '25m (Pomodoro)', short: '25m' },
  { id: '50', label: '50m (Deep Work)', short: '50m' },
  { id: 'free', label: 'Livre (Cronômetro)', short: 'Livre' },
  { id: 'custom', label: 'Personalizado', short: 'Custom' },
];

export const FocusModeModal: React.FC = () => {
  const {
    state,
    focusTaskId,
    focusModalOpen,
    focusLaunchSource,
    activeFocusTimer,
    setActiveFocusTimer,
    closeFocusMode,
    toggleTaskCompleted,
    toggleTaskSubtask,
    updateTask,
    addFocusSession,
    showToast,
  } = usePlanner();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [cycleFinished, setCycleFinished] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    state.settings.pomodoroSoundEnabled ?? true
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState<string>('');

  const completedHandledRef = useRef<boolean>(false);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Keep sound preference synced when modal opens
  useEffect(() => {
    if (focusModalOpen) {
      setSoundEnabled(state.settings.pomodoroSoundEnabled ?? true);
      setNowMs(Date.now());
      setNewSubtaskTitle('');
      if (isFocusTimerActive(activeFocusTimer)) {
        setCycleFinished(false);
        completedHandledRef.current = false;
      }
    }
  }, [focusModalOpen, state.settings.pomodoroSoundEnabled]);

  const isTaskLaunch = focusLaunchSource === 'task';

  // Active linked task (in task mode, always focusTaskId; in launcher mode, only if targetKind === 'task')
  const activeTaskId = isTaskLaunch
    ? focusTaskId
    : activeFocusTimer.targetKind === 'task'
      ? activeFocusTimer.linkedTaskId
      : null;

  const task = useMemo<Task | null>(
    () => (activeTaskId ? state.tasks.find((t) => t.id === activeTaskId) ?? null : null),
    [activeTaskId, state.tasks]
  );

  // Pending tasks for the active date (shown in launcher target selector)
  const todaySelectableTasks = useMemo(() => {
    const dk = activeFocusTimer.dateKey || getTodayDateKey();
    const dow = parseDateKey(dk).getDay();
    const map = new Map<string, Task>();
    for (const t of state.tasks) {
      if (t.archived) continue;
      if (isTaskCompletedOnDate(t, dk)) continue;
      const isForDay =
        isTaskTop3ForDate(t, dk) ||
        doesTaskOccurOnDate(t, dk, state.vacation_periods) ||
        (!t.dueDate && t.plannedDay === dow);
      if (isForDay) {
        map.set(t.id, t);
      }
    }
    if (task && !task.archived && !map.has(task.id)) {
      map.set(task.id, task);
    }
    return Array.from(map.values());
  }, [state.tasks, state.vacation_periods, activeFocusTimer.dateKey, task]);

  const running = isFocusTimerRunning(activeFocusTimer);
  const paused = isFocusTimerPaused(activeFocusTimer);
  const hasStarted = isFocusTimerActive(activeFocusTimer);

  const elapsedMs = getFocusTimerElapsedMs(activeFocusTimer, nowMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const displaySeconds = getFocusTimerDisplaySeconds(activeFocusTimer, nowMs);

  const commitSession = useCallback(
    (
      sourceTimer: ActiveFocusTimerState,
      completionNowMs: number,
      options: { isAutoFinish: boolean; silentIfShort?: boolean }
    ): boolean => {
      const rawElapsedSec = Math.floor(
        getFocusTimerElapsedMs(sourceTimer, completionNowMs) / 1000
      );
      const effectiveSeconds =
        sourceTimer.targetSeconds !== null && options.isAutoFinish
          ? sourceTimer.targetSeconds
          : rawElapsedSec;

      if (effectiveSeconds < 60) {
        if (!options.silentIfShort) {
          showToast('Foque pelo menos 1 minuto para salvar a sessão.', 'warning');
        }
        return false;
      }

      const resolvedTaskId =
        isTaskLaunch && focusTaskId
          ? focusTaskId
          : sourceTimer.targetKind === 'task'
            ? sourceTimer.linkedTaskId
            : null;
      const linkedTaskObj = resolvedTaskId
        ? state.tasks.find((t) => t.id === resolvedTaskId)
        : undefined;

      const macroMeta = getMacroPillarMeta(sourceTimer.macroPillar);
      const pillarId: PillarId = linkedTaskObj
        ? linkedTaskObj.pillar
        : sourceTimer.targetKind === 'pillar'
          ? macroMeta.mappedPillarId
          : sourceTimer.linkedPillarId || 'focus';

      const startedIso = new Date(
        sourceTimer.startedAt ?? completionNowMs - effectiveSeconds * 1000
      ).toISOString();
      const completedIso = new Date(completionNowMs).toISOString();

      addFocusSession({
        date: sourceTimer.dateKey || getTodayDateKey(),
        mode: sourceTimer.mode,
        durationSeconds: effectiveSeconds,
        taskId: linkedTaskObj?.id,
        taskTitle: linkedTaskObj?.title,
        customTitle:
          sourceTimer.targetKind === 'free' && sourceTimer.customTitle.trim()
            ? sourceTimer.customTitle.trim()
            : undefined,
        macroPillar:
          sourceTimer.targetKind === 'pillar' ? sourceTimer.macroPillar : undefined,
        pillarId,
        startedAt: startedIso,
        completedAt: completedIso,
      });

      return true;
    },
    [addFocusSession, focusTaskId, isTaskLaunch, showToast, state.tasks]
  );

  const resetTimerToIdle = useCallback(
    (source: ActiveFocusTimerState) => {
      setActiveFocusTimer(
        createIdleFocusTimerState({
          mode: source.mode,
          customMinutes: source.customMinutes,
          targetKind: source.targetKind,
          linkedTaskId: source.linkedTaskId,
          linkedPillarId: source.linkedPillarId,
          macroPillar: source.macroPillar,
          customTitle: source.customTitle,
          dateKey: source.dateKey,
        })
      );
      setNowMs(Date.now());
    },
    [setActiveFocusTimer]
  );

  // Real-time timestamp tick + visibility/focus resync (survives tab switch & screen lock)
  useEffect(() => {
    if (!running) return;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (
        activeFocusTimer.targetSeconds !== null &&
        !completedHandledRef.current &&
        getFocusTimerElapsedMs(activeFocusTimer, current) >=
          activeFocusTimer.targetSeconds * 1000
      ) {
        completedHandledRef.current = true;
        commitSession(activeFocusTimer, current, { isAutoFinish: true });
        if (soundEnabledRef.current) {
          playFocusCompleteChime();
        }
        setCycleFinished(true);
        resetTimerToIdle(activeFocusTimer);
        window.setTimeout(() => {
          completedHandledRef.current = false;
        }, 400);
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [running, activeFocusTimer, commitSession, resetTimerToIdle]);

  const handleClose = useCallback(() => {
    if (isTaskLaunch) {
      // Preserve exact original task-mode close flow: save >= 1 min & reset
      if (isFocusTimerActive(activeFocusTimer)) {
        commitSession(activeFocusTimer, Date.now(), {
          isAutoFinish: false,
          silentIfShort: true,
        });
        resetTimerToIdle(activeFocusTimer);
      }
      setCycleFinished(false);
      closeFocusMode();
      return;
    }

    // Launcher mode: minimize overlay while keeping an active session alive in localStorage
    closeFocusMode();
  }, [isTaskLaunch, activeFocusTimer, commitSession, resetTimerToIdle, closeFocusMode]);

  // Escape key closes Focus Mode
  useEffect(() => {
    if (!focusModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusModalOpen, handleClose]);

  // Guard: do not render when closed (or when task mode has an invalid task id)
  if (!focusModalOpen) return null;
  if (isTaskLaunch && !task) return null;

  const handleSelectPreset = (nextMode: FocusTimerMode) => {
    if (hasStarted && elapsedSeconds >= 60) {
      if (isTaskLaunch) {
        commitSession(activeFocusTimer, Date.now(), {
          isAutoFinish: false,
          silentIfShort: true,
        });
      } else {
        showToast('Conclua ou reinicie a sessão atual antes de trocar o modo.', 'warning');
        return;
      }
    }
    completedHandledRef.current = false;
    setCycleFinished(false);
    setActiveFocusTimer((prev) =>
      createIdleFocusTimerState({
        mode: nextMode,
        customMinutes: prev.customMinutes,
        targetKind: prev.targetKind,
        linkedTaskId: prev.linkedTaskId,
        linkedPillarId: prev.linkedPillarId,
        macroPillar: prev.macroPillar,
        customTitle: prev.customTitle,
        dateKey: prev.dateKey,
      })
    );
    setNowMs(Date.now());
  };

  const handleCustomMinutesChange = (rawValue: number) => {
    const safeMins = Math.max(1, Math.min(180, Math.round(rawValue) || 1));
    completedHandledRef.current = false;
    setCycleFinished(false);
    setActiveFocusTimer((prev) => {
      if (isFocusTimerActive(prev)) {
        return {
          ...prev,
          mode: 'custom',
          customMinutes: safeMins,
          targetSeconds: safeMins * 60,
        };
      }
      return createIdleFocusTimerState({
        mode: 'custom',
        customMinutes: safeMins,
        targetKind: prev.targetKind,
        linkedTaskId: prev.linkedTaskId,
        linkedPillarId: prev.linkedPillarId,
        macroPillar: prev.macroPillar,
        customTitle: prev.customTitle,
        dateKey: prev.dateKey,
      });
    });
    setNowMs(Date.now());
  };

  const handleToggleRun = () => {
    const current = Date.now();
    setNowMs(current);
    setCycleFinished(false);
    completedHandledRef.current = false;

    if (!hasStarted) {
      setActiveFocusTimer((prev) => ({
        ...prev,
        targetSeconds: getTargetSecondsForMode(prev.mode, prev.customMinutes),
        startedAt: current,
        pausedAt: null,
        accumulatedPausedMs: 0,
      }));
      return;
    }

    if (running) {
      setActiveFocusTimer((prev) => ({
        ...prev,
        pausedAt: current,
      }));
      return;
    }

    if (paused && activeFocusTimer.pausedAt !== null) {
      const pausedDelta = Math.max(0, current - activeFocusTimer.pausedAt);
      setActiveFocusTimer((prev) => ({
        ...prev,
        pausedAt: null,
        accumulatedPausedMs: prev.accumulatedPausedMs + pausedDelta,
      }));
    }
  };

  const handleReset = () => {
    if (isTaskLaunch && hasStarted && elapsedSeconds >= 60) {
      commitSession(activeFocusTimer, Date.now(), {
        isAutoFinish: false,
        silentIfShort: true,
      });
    }
    completedHandledRef.current = false;
    setCycleFinished(false);
    resetTimerToIdle(activeFocusTimer);
  };

  const handleCompleteTask = () => {
    if (!task) return;
    if (hasStarted) {
      commitSession(activeFocusTimer, Date.now(), {
        isAutoFinish: false,
        silentIfShort: true,
      });
      resetTimerToIdle(activeFocusTimer);
    }
    if (!task.completed) {
      toggleTaskCompleted(task.id);
    }
    if (soundEnabled) {
      playFocusCompleteChime();
    }
    setCycleFinished(false);
    closeFocusMode();
  };

  const handleConcludeAndSaveLauncher = () => {
    if (!hasStarted || elapsedSeconds < 60) {
      showToast('Foque pelo menos 1 minuto para salvar a sessão.', 'warning');
      return;
    }
    const saved = commitSession(activeFocusTimer, Date.now(), { isAutoFinish: false });
    if (saved) {
      if (soundEnabled) {
        playFocusCompleteChime();
      }
      resetTimerToIdle(activeFocusTimer);
      setCycleFinished(false);
      closeFocusMode();
    }
  };

  const handleChangeTargetKind = (kind: FocusTargetKind) => {
    setActiveFocusTimer((prev) => {
      if (kind === 'task') {
        const firstTask =
          (prev.linkedTaskId
            ? todaySelectableTasks.find((t) => t.id === prev.linkedTaskId)
            : null) ?? todaySelectableTasks[0] ?? null;
        return {
          ...prev,
          targetKind: 'task',
          linkedTaskId: firstTask?.id ?? null,
          linkedPillarId: firstTask?.pillar ?? prev.linkedPillarId,
        };
      }
      if (kind === 'pillar') {
        const meta = getMacroPillarMeta(prev.macroPillar);
        return {
          ...prev,
          targetKind: 'pillar',
          linkedTaskId: null,
          linkedPillarId: meta.mappedPillarId,
        };
      }
      return {
        ...prev,
        targetKind: 'free',
        linkedTaskId: null,
        linkedPillarId: 'focus',
      };
    });
  };

  const handleSelectLauncherTask = (taskId: string) => {
    const found = state.tasks.find((t) => t.id === taskId);
    setActiveFocusTimer((prev) => ({
      ...prev,
      targetKind: 'task',
      linkedTaskId: taskId || null,
      linkedPillarId: found ? found.pillar : prev.linkedPillarId,
    }));
  };

  const handleSelectMacroPillar = (macro: WheelOfLifeMacroPillar) => {
    const meta = getMacroPillarMeta(macro);
    setActiveFocusTimer((prev) => ({
      ...prev,
      targetKind: 'pillar',
      linkedTaskId: null,
      macroPillar: macro,
      linkedPillarId: meta.mappedPillarId,
    }));
  };

  const handleQuickAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    const nextSubs = [
      ...(task.subtasks ?? []),
      { id: generateId('sub'), title: trimmed, done: false },
    ];
    updateTask(task.id, { subtasks: nextSubs });
    setNewSubtaskTitle('');
  };

  // SVG Ring Progress
  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio =
    activeFocusTimer.targetSeconds !== null && activeFocusTimer.targetSeconds > 0
      ? Math.min(1, Math.max(0, elapsedMs / (activeFocusTimer.targetSeconds * 1000)))
      : hasStarted
        ? ((elapsedSeconds % 3600) / 3600)
        : 0;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const safeUrl = task ? formatSafeUrl(task.externalUrl) : null;
  const subtasks = task?.subtasks ?? [];
  const doneSubtasks = subtasks.filter((s) => s.done).length;
  const elapsedMinutesPreview = Math.floor(elapsedSeconds / 60);
  const macroPillarMeta = getMacroPillarMeta(activeFocusTimer.macroPillar);

  const presetsToRender = isTaskLaunch ? TASK_PRESETS : LAUNCHER_PRESETS;

  const displaySessionTitle = task
    ? task.title
    : activeFocusTimer.targetKind === 'pillar'
      ? `Foco em ${macroPillarMeta.label}`
      : activeFocusTimer.customTitle.trim() || 'Sessão de Foco Livre';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-mode-title"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
      className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-xl overflow-y-auto animate-fade-in"
    >
      {/* Top Minimal Header */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-border/70 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary">
              Modo Foco · Deep Work
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              {task ? (
                <>
                  <PillarBadge pillar={task.pillar} compact />
                  {(task.focusedMinutes ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-secondary border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                      <Clock className="h-2.5 w-2.5 text-primary" />
                      {formatDuration(task.focusedMinutes ?? 0)} focados
                    </span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        activeFocusTimer.targetKind === 'pillar'
                          ? macroPillarMeta.hex
                          : 'var(--accent)',
                    }}
                  />
                  <span className="truncate">
                    {activeFocusTimer.targetKind === 'pillar'
                      ? macroPillarMeta.label
                      : activeFocusTimer.customTitle.trim() || 'Foco livre'}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Silenciar alerta sonoro' : 'Ativar alerta sonoro'}
            title={soundEnabled ? 'Som suave ao concluir ciclo ativado' : 'Som silenciado'}
            className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-input bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-primary" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir link externo da tarefa"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Abrir App</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label={
              !isTaskLaunch && hasStarted
                ? 'Minimizar Modo Foco mantendo sessão ativa'
                : 'Fechar Modo Foco'
            }
            title={
              !isTaskLaunch && hasStarted
                ? 'Minimizar (a sessão continua salva no card Timer de Foco)'
                : 'Fechar'
            }
            className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-input bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Focus Stage */}
      <div className="mx-auto flex flex-1 w-full max-w-3xl flex-col items-center justify-center px-4 sm:px-6 py-6 sm:py-8 gap-5 sm:gap-6">
        {/* Title / Subtitle */}
        <div className="text-center max-w-xl space-y-1.5">
          <h1
            id="focus-mode-title"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground leading-snug break-words"
          >
            {displaySessionTitle}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            {task ? (
              <>
                Estimativa: {formatDuration(task.durationMinutes)}
                {elapsedMinutesPreview >= 1 ? ` · +${elapsedMinutesPreview}m nesta sessão` : ''}
              </>
            ) : (
              <>
                {activeFocusTimer.mode === 'free'
                  ? 'Cronômetro progressivo'
                  : `Meta de ${Math.round((activeFocusTimer.targetSeconds ?? 1500) / 60)} min`}
                {elapsedMinutesPreview >= 1 ? ` · ${elapsedMinutesPreview}m acumulados` : ''}
              </>
            )}
          </p>
        </div>

        {/* Launcher-Only Target Selector (Task of Day / Macro Pillar / Free Focus) */}
        {!isTaskLaunch && (
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Em que você quer focar?
              </span>
              <div
                role="tablist"
                aria-label="Tipo de alvo do Deep Work"
                className="inline-flex items-center gap-0.5 rounded-xl bg-secondary p-0.5 border border-input"
              >
                {(
                  [
                    { id: 'task', label: 'Tarefa' },
                    { id: 'pillar', label: 'Pilar' },
                    { id: 'free', label: 'Foco livre' },
                  ] as const
                ).map((opt) => {
                  const active = activeFocusTimer.targetKind === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleChangeTargetKind(opt.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeFocusTimer.targetKind === 'task' && (
              <div className="relative">
                {todaySelectableTasks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground text-center">
                    Nenhuma tarefa pendente para hoje. Escolha um pilar ou Foco livre acima.
                  </p>
                ) : (
                  <>
                    <select
                      aria-label="Escolher tarefa do dia"
                      value={activeFocusTimer.linkedTaskId ?? ''}
                      onChange={(e) => handleSelectLauncherTask(e.target.value)}
                      className="h-10 w-full appearance-none rounded-xl border border-input bg-secondary px-3 pr-8 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 truncate cursor-pointer"
                    >
                      {todaySelectableTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    />
                  </>
                )}
              </div>
            )}

            {activeFocusTimer.targetKind === 'pillar' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {FOCUS_MACRO_PILLARS.map((p) => {
                  const active = activeFocusTimer.macroPillar === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectMacroPillar(p.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'border-primary bg-[var(--primary-soft)] text-foreground'
                          : 'border-input bg-secondary/70 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.hex }}
                      />
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeFocusTimer.targetKind === 'free' && (
              <input
                type="text"
                maxLength={80}
                value={activeFocusTimer.customTitle}
                onChange={(e) =>
                  setActiveFocusTimer((prev) => ({
                    ...prev,
                    customTitle: e.target.value,
                  }))
                }
                placeholder="Título da sessão (opcional — ex.: Leitura, Estudo, Planejamento)"
                className="h-10 w-full rounded-xl border border-input bg-secondary/70 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
              />
            )}
          </div>
        )}

        {/* Preset Selector */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-secondary p-1.5 border border-input">
          {presetsToRender.map((p) => {
            const active = activeFocusTimer.mode === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-card text-foreground border border-border shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className="sm:hidden">{p.short}</span>
                <span className="hidden sm:inline">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Minutes Inline Adjuster */}
        {activeFocusTimer.mode === 'custom' && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 animate-fade-in">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <label htmlFor="focus-custom-mins" className="text-xs text-muted-foreground">
              Minutos:
            </label>
            <input
              id="focus-custom-mins"
              type="number"
              min={1}
              max={180}
              value={activeFocusTimer.customMinutes}
              onChange={(e) => handleCustomMinutesChange(Number(e.target.value))}
              className="w-16 rounded-lg border border-input bg-secondary px-2 py-1 text-center text-xs font-semibold text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring/50"
            />
            <span className="text-xs text-muted-foreground">min</span>
          </div>
        )}

        {/* Circular SVG Timer Ring + Large Tabular Digital Readout */}
        <div className="relative flex items-center justify-center h-[232px] w-[232px] sm:h-[264px] sm:w-[264px]">
          <svg
            viewBox="0 0 240 240"
            className="h-full w-full -rotate-90 drop-shadow-[0_0_24px_rgba(128,87,227,0.16)]"
            aria-hidden="true"
          >
            <circle
              cx="120"
              cy="120"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              className="text-secondary"
              strokeWidth="10"
            />
            <circle
              cx="120"
              cy="120"
              r={ringRadius}
              fill="none"
              stroke={cycleFinished ? 'var(--success)' : 'var(--primary)'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <span className="text-4xl sm:text-6xl font-semibold tracking-tight text-foreground tabular-nums leading-none">
              {formatFocusClock(displaySeconds)}
            </span>
            <span
              className={`mt-2.5 text-xs font-medium ${
                cycleFinished
                  ? 'text-success'
                  : running
                    ? 'text-primary'
                    : 'text-muted-foreground'
              }`}
            >
              {cycleFinished
                ? 'Ciclo concluído · tempo salvo!'
                : running
                  ? activeFocusTimer.mode === 'free'
                    ? 'Cronômetro em foco...'
                    : 'Em foco profundo...'
                  : paused
                    ? 'Sessão pausada'
                    : 'Pronto para iniciar'}
            </span>
          </div>
        </div>

        {/* Primary Timer Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-md">
          <button
            type="button"
            onClick={handleToggleRun}
            className="flex-1 min-w-[150px] h-12 flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-[0_0_24px_-6px_var(--primary)] hover:bg-primary-hover active:scale-[0.99] transition-all duration-150"
          >
            {running ? (
              <>
                <Pause className="h-4 w-4" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {paused
                    ? 'Retomar'
                    : cycleFinished
                      ? 'Novo Ciclo'
                      : 'Iniciar Foco'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Reiniciar timer"
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-input bg-secondary px-4 text-xs font-medium text-foreground hover:bg-accent transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reiniciar</span>
          </button>

          {isTaskLaunch ? (
            <button
              type="button"
              onClick={handleCompleteTask}
              className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-success/40 bg-success-soft px-4 text-xs font-semibold text-success hover:bg-success hover:text-[#050507] transition-all duration-150"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Concluir Tarefa</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConcludeAndSaveLauncher}
              className={`flex h-12 items-center justify-center gap-1.5 rounded-2xl border px-4 text-xs font-semibold transition-all duration-150 ${
                hasStarted && elapsedSeconds >= 60
                  ? 'border-success/40 bg-success-soft text-success hover:bg-success hover:text-[#050507]'
                  : 'border-input bg-secondary/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Concluir / Salvar</span>
            </button>
          )}
        </div>

        {/* Subtasks Checklist (shown whenever a task is linked — both task mode & launcher task selection) */}
        {task && (
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Checklist de Subtarefas
              </span>
              {subtasks.length > 0 && (
                <span className="text-[11px] font-medium text-primary tabular-nums">
                  {doneSubtasks}/{subtasks.length} concluídas
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full obsidian-progress-fill transition-all duration-300"
                    style={{
                      width: `${Math.round((doneSubtasks / subtasks.length) * 100)}%`,
                    }}
                  />
                </div>

                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {subtasks.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => toggleTaskSubtask(task.id, sub.id)}
                      className="w-full flex items-center gap-2.5 rounded-xl border border-border/70 bg-secondary/50 px-3 py-2 text-left hover:bg-accent/50 transition-colors"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
                          sub.done
                            ? 'bg-success border-success text-[#050507]'
                            : 'border-input bg-card'
                        }`}
                      >
                        {sub.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                      <span
                        className={`min-w-0 flex-1 text-xs leading-snug break-words ${
                          sub.done ? 'line-through text-muted-foreground' : 'text-foreground'
                        }`}
                      >
                        {sub.title}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Quick Add Subtask right inside Focus Mode */}
            <form onSubmit={handleQuickAddSubtask} className="flex items-center gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                placeholder="Adicionar micro-passo agora..."
                className="min-w-0 flex-1 h-10 sm:h-9 rounded-xl border border-input bg-secondary/70 px-3 text-base sm:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
              />
              <button
                type="submit"
                disabled={!newSubtaskTitle.trim()}
                className="flex h-9 items-center gap-1 rounded-xl border border-input bg-secondary px-3 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary disabled:opacity-40 transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Passo</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
