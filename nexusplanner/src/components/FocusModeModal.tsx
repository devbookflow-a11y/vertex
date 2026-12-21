import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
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
import { formatDuration, formatSafeUrl, generateId } from '../types/planner';
import { playFocusCompleteChime } from '../utils/sound';
import { PillarBadge } from './PillarBadge';

type PresetId = '25' | '50' | '15' | 'custom';

const PRESETS: { id: PresetId; label: string; short: string; minutes: number }[] = [
  { id: '25', label: '25m (Pomodoro)', short: '25m', minutes: 25 },
  { id: '50', label: '50m (Deep Work)', short: '50m', minutes: 50 },
  { id: '15', label: '15m (Sprint)', short: '15m', minutes: 15 },
  { id: 'custom', label: 'Personalizado', short: 'Custom', minutes: 35 },
];

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusModeModal: React.FC = () => {
  const {
    state,
    focusTaskId,
    closeFocusMode,
    toggleTaskCompleted,
    toggleTaskSubtask,
    updateTask,
    addTaskFocusMinutes,
  } = usePlanner();

  const task = useMemo(
    () => (focusTaskId ? state.tasks.find((t) => t.id === focusTaskId) ?? null : null),
    [focusTaskId, state.tasks]
  );

  const defaultFocusMins = state.settings.defaultFocusMinutes ?? 25;
  const defaultSound = state.settings.pomodoroSoundEnabled ?? true;

  const [preset, setPreset] = useState<PresetId>(String(defaultFocusMins) as PresetId);
  const [customMinutes, setCustomMinutes] = useState<number>(35);
  const [durationSeconds, setDurationSeconds] = useState<number>(defaultFocusMins * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(defaultFocusMins * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [cycleFinished, setCycleFinished] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(defaultSound);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState<string>('');

  // Accurate real-clock tracking for elapsed focus seconds not yet saved
  const unsavedElapsedSecRef = useRef<number>(0);
  const lastTickMsRef = useRef<number | null>(null);
  const completedHandledRef = useRef<boolean>(false);

  // Reset timer cleanly whenever a new task opens Focus Mode
  useEffect(() => {
    if (!focusTaskId) {
      setRunning(false);
      setCycleFinished(false);
      unsavedElapsedSecRef.current = 0;
      lastTickMsRef.current = null;
      completedHandledRef.current = false;
      return;
    }
    const mins = state.settings.defaultFocusMinutes ?? 25;
    const initialPreset: PresetId =
      mins === 15 ? '15' : mins === 50 ? '50' : '25';
    setPreset(initialPreset);
    setDurationSeconds(mins * 60);
    setRemainingSeconds(mins * 60);
    setSoundEnabled(state.settings.pomodoroSoundEnabled ?? true);
    setRunning(false);
    setCycleFinished(false);
    unsavedElapsedSecRef.current = 0;
    lastTickMsRef.current = null;
    completedHandledRef.current = false;
    setNewSubtaskTitle('');
  }, [focusTaskId, state.settings.defaultFocusMinutes, state.settings.pomodoroSoundEnabled]);

  // Escape key closes Focus Mode (saving elapsed minutes if >= 1m)
  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Drift-resistant interval timer
  useEffect(() => {
    if (!running || !task) {
      lastTickMsRef.current = null;
      return;
    }

    lastTickMsRef.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const prev = lastTickMsRef.current ?? now;
      const deltaSec = Math.floor((now - prev) / 1000);
      if (deltaSec <= 0) return;
      lastTickMsRef.current = prev + deltaSec * 1000;

      unsavedElapsedSecRef.current += deltaSec;

      setRemainingSeconds((curr) => {
        const next = Math.max(0, curr - deltaSec);
        if (next === 0 && !completedHandledRef.current) {
          completedHandledRef.current = true;
          setRunning(false);
          setCycleFinished(true);
          if (soundEnabled) {
            playFocusCompleteChime();
          }
          const minsToLog = Math.max(1, Math.round(unsavedElapsedSecRef.current / 60));
          unsavedElapsedSecRef.current = 0;
          addTaskFocusMinutes(task.id, minsToLog);
        }
        return next;
      });
    }, 250);

    return () => window.clearInterval(interval);
  }, [running, task, soundEnabled, addTaskFocusMinutes]);

  if (!task) return null;

  const commitUnsavedMinutesIfAny = () => {
    const wholeMinutes = Math.floor(unsavedElapsedSecRef.current / 60);
    if (wholeMinutes >= 1) {
      addTaskFocusMinutes(task.id, wholeMinutes);
      unsavedElapsedSecRef.current -= wholeMinutes * 60;
    }
  };

  const handleClose = () => {
    setRunning(false);
    commitUnsavedMinutesIfAny();
    closeFocusMode();
  };

  const applyDurationMinutes = (mins: number) => {
    const safeMins = Math.max(1, Math.min(180, Math.round(mins)));
    setRunning(false);
    commitUnsavedMinutesIfAny();
    unsavedElapsedSecRef.current = 0;
    completedHandledRef.current = false;
    setCycleFinished(false);
    setDurationSeconds(safeMins * 60);
    setRemainingSeconds(safeMins * 60);
  };

  const handleSelectPreset = (nextPreset: PresetId) => {
    setPreset(nextPreset);
    if (nextPreset === 'custom') {
      applyDurationMinutes(customMinutes);
    } else {
      const found = PRESETS.find((p) => p.id === nextPreset);
      if (found) applyDurationMinutes(found.minutes);
    }
  };

  const handleReset = () => {
    setRunning(false);
    commitUnsavedMinutesIfAny();
    unsavedElapsedSecRef.current = 0;
    completedHandledRef.current = false;
    setCycleFinished(false);
    setRemainingSeconds(durationSeconds);
  };

  const handleToggleRun = () => {
    if (remainingSeconds === 0) {
      completedHandledRef.current = false;
      setCycleFinished(false);
      setRemainingSeconds(durationSeconds);
      setRunning(true);
      return;
    }
    setRunning((r) => !r);
  };

  const handleCompleteTask = () => {
    setRunning(false);
    // Log elapsed focus even if under 60s? Only log >= 1 min to keep analytics truthful
    commitUnsavedMinutesIfAny();
    if (!task.completed) {
      toggleTaskCompleted(task.id);
    }
    if (soundEnabled) {
      playFocusCompleteChime();
    }
    closeFocusMode();
  };

  const handleQuickAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    const nextSubs = [
      ...(task.subtasks ?? []),
      { id: generateId('sub'), title: trimmed, done: false },
    ];
    updateTask(task.id, { subtasks: nextSubs });
    setNewSubtaskTitle('');
  };

  const progressRatio =
    durationSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / durationSeconds)) : 0;
  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);
  const safeUrl = formatSafeUrl(task.externalUrl);
  const subtasks = task.subtasks ?? [];
  const doneSubtasks = subtasks.filter((s) => s.done).length;
  const unsavedMinsPreview = Math.floor(unsavedElapsedSecRef.current / 60);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-mode-title"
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
              <PillarBadge pillar={task.pillar} compact />
              {(task.focusedMinutes ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-secondary border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                  <Clock className="h-2.5 w-2.5 text-primary" />
                  {formatDuration(task.focusedMinutes ?? 0)} focados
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-input bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4" />}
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
            aria-label="Fechar Modo Foco"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-input bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Focus Stage */}
      <div className="mx-auto flex flex-1 w-full max-w-3xl flex-col items-center justify-center px-4 sm:px-6 py-6 sm:py-8 gap-6">
        {/* Task Title */}
        <div className="text-center max-w-xl space-y-1.5">
          <h1
            id="focus-mode-title"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground leading-snug"
          >
            {task.title}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            Estimativa: {formatDuration(task.durationMinutes)}
            {unsavedMinsPreview >= 1 ? ` · +${unsavedMinsPreview}m nesta sessão` : ''}
          </p>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-secondary p-1.5 border border-input">
          {PRESETS.map((p) => {
            const active = preset === p.id;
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
        {preset === 'custom' && (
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
              value={customMinutes}
              onChange={(e) => {
                const v = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                setCustomMinutes(v);
                applyDurationMinutes(v);
              }}
              className="w-16 rounded-lg border border-input bg-secondary px-2 py-1 text-center text-xs font-semibold text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring/50"
            />
            <span className="text-xs text-muted-foreground">min</span>
          </div>
        )}

        {/* Circular SVG Timer Ring + Large Tabular Digital Readout */}
        <div className="relative flex items-center justify-center h-[240px] w-[240px] sm:h-[264px] sm:w-[264px]">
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
            <span className="text-5xl sm:text-6xl font-semibold tracking-tight text-foreground tabular-nums leading-none">
              {formatClock(remainingSeconds)}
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
                  ? 'Em foco profundo...'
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
                <span>{remainingSeconds === 0 ? 'Novo Ciclo' : 'Iniciar Foco'}</span>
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

          <button
            type="button"
            onClick={handleCompleteTask}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-success/40 bg-success-soft px-4 text-xs font-semibold text-success hover:bg-success hover:text-[#050507] transition-all duration-150"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Concluir Tarefa</span>
          </button>
        </div>

        {/* Subtasks Checklist inside Focus Mode */}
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
                      className={`text-xs leading-snug ${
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
              className="flex-1 h-9 rounded-xl border border-input bg-secondary/70 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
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
      </div>
    </div>
  );
};
