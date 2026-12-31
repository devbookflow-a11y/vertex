import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Flame,
  Link2,
  Moon,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DEFAULT_ROUTINE_RESET_TIME,
  PILLAR_LIST,
  PillarId,
  RoutineFlow,
  RoutineTimeOfDay,
  formatDaysOfWeekSummary,
  formatSafeUrl,
  getHabitCurrentStreak,
  getTodayDateKey,
  isRoutineFlowScheduledOnDay,
  parseDateKey,
  toDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import { FieldLabel, TactileInput } from '../ui/TactileFormControls';

const PERIODS: {
  id: RoutineTimeOfDay;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'morning', label: 'Manhã', subtitle: 'Ativação e clareza inicial', icon: Sunrise },
  { id: 'afternoon', label: 'Tarde', subtitle: 'Cadência e execução sustentada', icon: Sun },
  { id: 'evening', label: 'Noite', subtitle: 'Desaceleração e preparo', icon: Moon },
  { id: 'weekly', label: 'Semanal', subtitle: 'Rituais de fechamento e revisão', icon: Repeat },
];

const WEEKDAYS_SUN_FIRST: { id: number; letter: string; short: string; label: string }[] = [
  { id: 0, letter: 'D', short: 'Dom', label: 'Domingo' },
  { id: 1, letter: 'S', short: 'Seg', label: 'Segunda' },
  { id: 2, letter: 'T', short: 'Ter', label: 'Terça' },
  { id: 3, letter: 'Q', short: 'Qua', label: 'Quarta' },
  { id: 4, letter: 'Q', short: 'Qui', label: 'Quinta' },
  { id: 5, letter: 'S', short: 'Sex', label: 'Sexta' },
  { id: 6, letter: 'S', short: 'Sáb', label: 'Sábado' },
];

function formatDaysOfWeekBullets(daysOfWeek?: number[]): string {
  if (!daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.length >= 7) {
    return 'Todos os dias';
  }
  const unique = Array.from(new Set(daysOfWeek.filter((d) => d >= 0 && d <= 6)));
  if (unique.length === 5 && [1, 2, 3, 4, 5].every((d) => unique.includes(d))) {
    return 'Seg – Sex';
  }
  if (unique.length === 2 && unique.includes(0) && unique.includes(6)) {
    return 'Fins de semana';
  }
  const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => unique.includes(d));
  const map: Record<number, string> = {
    0: 'Dom',
    1: 'Seg',
    2: 'Ter',
    3: 'Qua',
    4: 'Qui',
    5: 'Sex',
    6: 'Sáb',
  };
  return ordered.map((d) => map[d]).join(' • ');
}

export const RoutinesTab: React.FC = () => {
  const {
    state,
    addRoutineFlow,
    updateRoutineFlow,
    deleteRoutineFlow,
    toggleRoutineStep,
    resetRoutineFlow,
    updateSettings,
    navigateTo,
    showToast,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const todayDow = todayDate.getDay();

  const [scopeFilter, setScopeFilter] = useState<'today' | 'all'>('today');
  const [expandedFlows, setExpandedFlows] = useState<Record<string, boolean>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingFlow, setEditingFlow] = useState<RoutineFlow | null>(null);

  // Reset-time popover state
  const [resetPopoverOpen, setResetPopoverOpen] = useState(false);
  const currentResetTime = state.settings.routineResetTime || DEFAULT_ROUTINE_RESET_TIME;
  const [draftResetTime, setDraftResetTime] = useState<string>(currentResetTime);
  const resetPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftResetTime(currentResetTime);
  }, [currentResetTime]);

  useEffect(() => {
    if (!resetPopoverOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (resetPopoverRef.current && !resetPopoverRef.current.contains(event.target as Node)) {
        setResetPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [resetPopoverOpen]);

  const handleSaveResetTime = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = /^\d{2}:\d{2}$/.test(draftResetTime)
      ? draftResetTime
      : DEFAULT_ROUTINE_RESET_TIME;
    updateSettings({ routineResetTime: cleaned });
    setResetPopoverOpen(false);
    showToast(`Horário de reinício atualizado para ${cleaned}.`, 'success');
  };

  // Form states
  const [title, setTitle] = useState('');
  const [timeOfDay, setTimeOfDay] = useState<RoutineTimeOfDay>('morning');
  const [pillarId, setPillarId] = useState<PillarId>('personal');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [externalUrl, setExternalUrl] = useState('');
  const [stepDrafts, setStepDrafts] = useState<{ id?: string; text: string; done?: boolean }[]>([
    { text: '' },
    { text: '' },
  ]);

  const openNewSheet = (presetPeriod: RoutineTimeOfDay = 'morning') => {
    setEditingFlow(null);
    setTitle('');
    setTimeOfDay(presetPeriod);
    setPillarId('personal');
    setDaysOfWeek([0, 1, 2, 3, 4, 5, 6]);
    setExternalUrl('');
    setStepDrafts([{ text: '' }, { text: '' }]);
    setSheetOpen(true);
  };

  const openEditSheet = (flow: RoutineFlow) => {
    setEditingFlow(flow);
    setTitle(flow.title);
    setTimeOfDay(flow.timeOfDay);
    setPillarId(flow.pillarId);
    setDaysOfWeek(
      flow.daysOfWeek && flow.daysOfWeek.length > 0 && flow.daysOfWeek.length < 7
        ? [...flow.daysOfWeek].sort((a, b) => a - b)
        : [0, 1, 2, 3, 4, 5, 6]
    );
    setExternalUrl(flow.externalUrl ?? '');
    setStepDrafts(
      flow.steps.length > 0
        ? flow.steps.map((s) => ({ id: s.id, text: s.text, done: s.done }))
        : [{ text: '' }]
    );
    setSheetOpen(true);
  };

  const toggleDaySelection = (dow: number) => {
    setDaysOfWeek((prev) => {
      if (prev.includes(dow)) {
        const next = prev.filter((d) => d !== dow);
        return next.length === 0 ? [dow] : next;
      }
      return [...prev, dow].sort((a, b) => a - b);
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    const cleanedSteps = stepDrafts.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text);
    if (!cleanedTitle) return;

    const normalizedDays =
      daysOfWeek.length === 0 || daysOfWeek.length >= 7
        ? undefined
        : Array.from(new Set(daysOfWeek)).sort((a, b) => a - b);

    if (editingFlow) {
      updateRoutineFlow(editingFlow.id, {
        title: cleanedTitle,
        timeOfDay,
        pillarId,
        daysOfWeek: normalizedDays,
        externalUrl: externalUrl.trim() || undefined,
        steps: cleanedSteps.map((s, idx) => ({
          id: s.id ?? `st_${Date.now()}_${idx}`,
          text: s.text,
          done: Boolean(s.done),
        })),
      });
      showToast('Rotina atualizada.', 'success');
    } else {
      addRoutineFlow({
        title: cleanedTitle,
        timeOfDay,
        pillarId,
        daysOfWeek: normalizedDays,
        externalUrl: externalUrl.trim() || undefined,
        steps: cleanedSteps.map((s) => ({ text: s.text })),
      });
    }
    setSheetOpen(false);
  };

  const toggleAllStepsInFlow = (flow: RoutineFlow) => {
    if (flow.steps.length === 0) return;
    const allDone = flow.steps.every((s) => s.done);
    updateRoutineFlow(flow.id, {
      steps: flow.steps.map((s) => ({ ...s, done: !allDone })),
    });
  };

  // KPI calculations — considering ONLY routines scheduled for today (date.getDay())
  const scheduledTodayFlows = useMemo(
    () => state.routineFlows.filter((f) => isRoutineFlowScheduledOnDay(f, todayDow)),
    [state.routineFlows, todayDow]
  );

  const todayStats = useMemo(() => {
    const totalFlows = scheduledTodayFlows.length;
    const completedFlows = scheduledTodayFlows.filter(
      (f) => f.steps.length > 0 && f.steps.every((s) => s.done)
    ).length;
    const totalSteps = scheduledTodayFlows.reduce((acc, f) => acc + f.steps.length, 0);
    const doneSteps = scheduledTodayFlows.reduce(
      (acc, f) => acc + f.steps.filter((s) => s.done).length,
      0
    );
    const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
    return { totalFlows, completedFlows, totalSteps, doneSteps, pct };
  }, [scheduledTodayFlows]);

  // Habit + routine streak & weekly consistency for side KPIs and mini heatmap
  const weeklyAnalytics = useMemo(() => {
    const bestHabitStreak = state.habits.reduce(
      (max, h) => Math.max(max, getHabitCurrentStreak(h, todayKey)),
      0
    );

    // Build current week Sun..Sat
    const startOfWeek = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate() - todayDow,
      12,
      0,
      0
    );

    const currentWeekDays = WEEKDAYS_SUN_FIRST.map((wd, idx) => {
      const d = new Date(
        startOfWeek.getFullYear(),
        startOfWeek.getMonth(),
        startOfWeek.getDate() + idx,
        12,
        0,
        0
      );
      const dateKey = toDateKey(d);
      const scheduledFlows = state.routineFlows.filter((f) => isRoutineFlowScheduledOnDay(f, wd.id));
      const habitsDone = state.habits.filter((h) => h.completedDates.includes(dateKey)).length;
      const isToday = dateKey === todayKey;
      const isFuture = dateKey > todayKey;

      let ratio = 0;
      if (isToday && scheduledFlows.length > 0) {
        const tSteps = scheduledFlows.reduce((a, f) => a + f.steps.length, 0);
        const dSteps = scheduledFlows.reduce(
          (a, f) => a + f.steps.filter((s) => s.done).length,
          0
        );
        ratio = tSteps > 0 ? dSteps / tSteps : 0;
      } else if (!isFuture && state.habits.length > 0) {
        ratio = Math.min(1, habitsDone / state.habits.length);
      }

      return {
        ...wd,
        dateKey,
        dayNum: d.getDate(),
        scheduledCount: scheduledFlows.length,
        habitsDone,
        isToday,
        isFuture,
        ratio,
      };
    });

    // 28-day mini matrix (4 weeks x 7 days)
    const matrixStart = new Date(
      startOfWeek.getFullYear(),
      startOfWeek.getMonth(),
      startOfWeek.getDate() - 21,
      12,
      0,
      0
    );
    const matrixWeeks: {
      dateKey: string;
      dow: number;
      hasScheduled: boolean;
      isToday: boolean;
      isFuture: boolean;
      intensity: number;
    }[][] = [];

    let activeDaysCount = 0;
    let eligibleDaysCount = 0;

    for (let w = 0; w < 4; w++) {
      const row = [];
      for (let dow = 0; dow < 7; dow++) {
        const d = new Date(
          matrixStart.getFullYear(),
          matrixStart.getMonth(),
          matrixStart.getDate() + w * 7 + dow,
          12,
          0,
          0
        );
        const dateKey = toDateKey(d);
        const isToday = dateKey === todayKey;
        const isFuture = dateKey > todayKey;
        const hasScheduled = state.routineFlows.some((f) => isRoutineFlowScheduledOnDay(f, dow));

        let intensity = 0;
        if (!isFuture) {
          const habitsCompleted = state.habits.filter((h) => h.completedDates.includes(dateKey)).length;
          if (hasScheduled || state.habits.length > 0) {
            eligibleDaysCount += 1;
          }
          if (isToday) {
            const routineScore = todayStats.pct / 100;
            const habitScore = state.habits.length > 0 ? habitsCompleted / state.habits.length : 0;
            intensity = Math.max(routineScore, habitScore);
          } else if (state.habits.length > 0) {
            intensity = Math.min(1, habitsCompleted / state.habits.length);
          }
          if (intensity > 0) activeDaysCount += 1;
        }

        row.push({ dateKey, dow, hasScheduled, isToday, isFuture, intensity });
      }
      matrixWeeks.push(row);
    }

    const weeklyConsistencyPct =
      eligibleDaysCount > 0 ? Math.round((activeDaysCount / eligibleDaysCount) * 100) : todayStats.pct;

    return {
      bestHabitStreak,
      currentWeekDays,
      matrixWeeks,
      weeklyConsistencyPct,
    };
  }, [state.habits, state.routineFlows, todayDate, todayDow, todayKey, todayStats.pct]);

  const visibleFlows = useMemo(() => {
    if (scopeFilter === 'today') {
      return scheduledTodayFlows;
    }
    return state.routineFlows;
  }, [scopeFilter, scheduledTodayFlows, state.routineFlows]);

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)] font-mono">
            RITMOS &amp; ROTINAS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] mt-1 whitespace-normal break-words">
            Rotinas Diárias e Semanais
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 whitespace-normal break-words leading-snug">
            Checklists sequenciais por período e dia da semana • reinício automático às{' '}
            <span className="font-mono text-[var(--text-main)]">{currentResetTime}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Scope segmented toggle */}
          <div className="inline-flex items-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setScopeFilter('today')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                scopeFilter === 'today'
                  ? 'text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              style={scopeFilter === 'today' ? { backgroundColor: 'var(--accent)' } : undefined}
            >
              Hoje ({scheduledTodayFlows.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                scopeFilter === 'all'
                  ? 'text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              style={scopeFilter === 'all' ? { backgroundColor: 'var(--accent)' } : undefined}
            >
              Todas ({state.routineFlows.length})
            </button>
          </div>

          {/* Reset-Time Popover Button */}
          <div className="relative" ref={resetPopoverRef}>
            <button
              type="button"
              onClick={() => setResetPopoverOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
              aria-expanded={resetPopoverOpen}
              aria-haspopup="dialog"
            >
              <Clock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span className="font-mono">{currentResetTime}</span>
            </button>

            {resetPopoverOpen && (
              <form
                onSubmit={handleSaveResetTime}
                role="dialog"
                aria-label="Configurar horário de reinício das rotinas"
                className="bento absolute right-0 top-full mt-2 z-30 w-72 rounded-2xl p-4 shadow-2xl space-y-3 animate-fade-in"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-main)]">
                    Reinício Diário Automático
                  </span>
                  <button
                    type="button"
                    onClick={() => setResetPopoverOpen(false)}
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    aria-label="Fechar"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Rotinas diárias zeram automaticamente a cada dia a partir deste horário local.
                  Rotinas semanais zeram às segundas-feiras.
                </p>
                <input
                  type="time"
                  value={draftResetTime}
                  onChange={(e) => setDraftResetTime(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-sm font-mono text-[var(--text-main)] focus:outline-none focus:ring-2"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetPopoverOpen(false)}
                    className="rounded-lg border border-[var(--card-border)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Salvar
                  </button>
                </div>
              </form>
            )}
          </div>

          <button
            type="button"
            onClick={() => openNewSheet('morning')}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            <span>Nova Rotina</span>
          </button>
        </div>
      </div>

      {/* Compact Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Conclusão Hoje
            </span>
            <span
              className="text-xs font-mono font-semibold"
              style={{ color: todayStats.pct === 100 ? 'var(--lime)' : 'var(--accent)' }}
            >
              {todayStats.pct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {todayStats.doneSteps}/{todayStats.totalSteps}
            </span>
            <span className="text-xs text-[var(--text-muted)]">passos</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${todayStats.pct}%`,
                backgroundColor: todayStats.pct === 100 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Rotinas de Hoje
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {todayStats.completedFlows}/{todayStats.totalFlows}
            </span>
            <span className="text-xs text-[var(--text-muted)]">completas</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {WEEKDAYS_SUN_FIRST[todayDow]?.label} • filtradas por dia ativo
          </p>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Consistência 28d
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className="text-2xl font-mono font-semibold tabular-nums"
              style={{ color: 'var(--lime)' }}
            >
              {weeklyAnalytics.weeklyConsistencyPct}%
            </span>
            <span className="text-xs text-[var(--text-muted)]">dias ativos</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">Ritmo das últimas 4 semanas</p>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Melhor Streak
            </span>
            <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {weeklyAnalytics.bestHabitStreak}d
            </span>
            <span className="text-xs text-[var(--text-muted)]">sequência</span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('habits')}
            className="text-left text-[11px] font-medium hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            Ver painel de Hábitos →
          </button>
        </div>
      </div>

      {/* Main 12-Col Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Column (lg:col-span-8): Routines grouped by Period */}
        <div className="lg:col-span-8 space-y-5">
          {PERIODS.map((period) => {
            const periodFlows = visibleFlows.filter((f) => f.timeOfDay === period.id);
            const Icon = period.icon;
            const totalSteps = periodFlows.reduce((a, f) => a + f.steps.length, 0);
            const doneSteps = periodFlows.reduce(
              (a, f) => a + f.steps.filter((s) => s.done).length,
              0
            );
            const periodPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

            return (
              <section key={period.id} className="bento rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl shrink-0"
                      style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent)' }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                        {period.label}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                        {period.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start">
                    {periodFlows.length > 0 && (
                      <span className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-mono text-[var(--text-main)] tabular-nums">
                        {doneSteps}/{totalSteps} • {periodPct}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openNewSheet(period.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>

                {periodFlows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/50 px-4 py-5 text-center">
                    <p className="text-xs text-[var(--text-muted)]">
                      {scopeFilter === 'today'
                        ? `Nenhuma rotina de ${period.label.toLowerCase()} programada para hoje.`
                        : `Nenhuma rotina configurada para ${period.label.toLowerCase()}.`}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--card-border)]">
                    {periodFlows.map((flow) => {
                      const doneCount = flow.steps.filter((s) => s.done).length;
                      const totalCount = flow.steps.length;
                      const isComplete = totalCount > 0 && doneCount === totalCount;
                      const isScheduledToday = isRoutineFlowScheduledOnDay(flow, todayDow);
                      const isExpanded = expandedFlows[flow.id] ?? true;
                      const pillar = PILLAR_LIST.find((p) => p.id === flow.pillarId);
                      const safeUrl = formatSafeUrl(flow.externalUrl);
                      const activeDays =
                        flow.daysOfWeek && flow.daysOfWeek.length > 0 && flow.daysOfWeek.length < 7
                          ? flow.daysOfWeek
                          : [0, 1, 2, 3, 4, 5, 6];

                      return (
                        <div key={flow.id} className="py-4 first:pt-1 last:pb-0 space-y-3">
                          {/* Routine Top Row */}
                          <div className="flex items-start gap-3">
                            {/* Circular routine check button */}
                            <button
                              type="button"
                              onClick={() => toggleAllStepsInFlow(flow)}
                              aria-label={
                                isComplete
                                  ? `Desmarcar rotina ${flow.title}`
                                  : `Concluir rotina ${flow.title}`
                              }
                              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all"
                              style={
                                isComplete
                                  ? {
                                      backgroundColor: 'var(--accent)',
                                      borderColor: 'var(--accent)',
                                      color: '#ffffff',
                                    }
                                  : {
                                      borderColor:
                                        doneCount > 0 ? 'var(--accent)' : 'var(--card-hover)',
                                      backgroundColor:
                                        doneCount > 0 ? 'var(--accent-tint)' : 'transparent',
                                    }
                              }
                            >
                              {isComplete ? (
                                <Check className="h-3 w-3 stroke-[2.75]" />
                              ) : doneCount > 0 ? (
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: 'var(--accent)' }}
                                />
                              ) : null}
                            </button>

                            {/* Routine Title + Metadata + Weekday Badges (ZERO TRUNCATE) */}
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedFlows((prev) => ({
                                        ...prev,
                                        [flow.id]: !isExpanded,
                                      }))
                                    }
                                    className="text-left group flex items-start gap-1.5 w-full"
                                  >
                                    <span
                                      className={`text-sm font-semibold whitespace-normal break-words leading-snug flex-1 min-w-0 ${
                                        isComplete
                                          ? 'line-through text-[var(--text-muted)]'
                                          : 'text-[var(--text-main)]'
                                      }`}
                                    >
                                      {flow.title}
                                    </span>
                                    {totalCount > 0 && (
                                      <span className="mt-0.5 text-[var(--text-muted)] shrink-0">
                                        {isExpanded ? (
                                          <ChevronDown className="h-4 w-4" />
                                        ) : (
                                          <ChevronRight className="h-4 w-4" />
                                        )}
                                      </span>
                                    )}
                                  </button>

                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)] mt-1">
                                    <span>{formatDaysOfWeekBullets(flow.daysOfWeek)}</span>
                                    {pillar && (
                                      <>
                                        <span>•</span>
                                        <span className="inline-flex items-center gap-1">
                                          <span
                                            className="h-1.5 w-1.5 rounded-full shrink-0"
                                            style={{ backgroundColor: pillar.hex }}
                                          />
                                          {pillar.label}
                                        </span>
                                      </>
                                    )}
                                    {totalCount > 0 && (
                                      <>
                                        <span>•</span>
                                        <span className="font-mono tabular-nums text-[var(--text-main)]">
                                          {doneCount}/{totalCount} passos
                                        </span>
                                      </>
                                    )}
                                    {!isScheduledToday && (
                                      <>
                                        <span>•</span>
                                        <span className="rounded px-1.5 py-0.5 text-[10px] bg-[var(--bg-surface)] border border-[var(--card-border)]">
                                          Fora de hoje
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* Side controls: mini weekday bar + actions */}
                                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                                  {/* Visual mini D S T Q Q S S indicator */}
                                  <div
                                    className="inline-flex items-center gap-1"
                                    title={formatDaysOfWeekSummary(flow.daysOfWeek)}
                                    aria-label={`Dias da semana: ${formatDaysOfWeekSummary(flow.daysOfWeek)}`}
                                  >
                                    {WEEKDAYS_SUN_FIRST.map((wd) => {
                                      const active = activeDays.includes(wd.id);
                                      const isTodayChip = wd.id === todayDow;
                                      return (
                                        <span
                                          key={wd.id}
                                          className={`flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-mono font-semibold transition-colors ${
                                            active
                                              ? 'text-white'
                                              : 'hatch-cell text-[var(--text-muted)] border border-[var(--card-border)] opacity-60'
                                          } ${isTodayChip ? 'ring-1 ring-[var(--text-main)]/40' : ''}`}
                                          style={
                                            active
                                              ? {
                                                  backgroundColor: 'var(--accent)',
                                                  opacity: isTodayChip ? 1 : 0.78,
                                                }
                                              : undefined
                                          }
                                        >
                                          {wd.letter}
                                        </span>
                                      );
                                    })}
                                  </div>

                                  <div className="flex items-center gap-0.5">
                                    {safeUrl && (
                                      <a
                                        href={safeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Abrir recurso vinculado"
                                        aria-label="Abrir recurso vinculado"
                                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                    {doneCount > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => resetRoutineFlow(flow.id)}
                                        title="Reiniciar passos"
                                        aria-label="Reiniciar passos"
                                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openEditSheet(flow)}
                                      title="Editar rotina"
                                      aria-label="Editar rotina"
                                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteRoutineFlow(flow.id)}
                                      title="Excluir rotina"
                                      aria-label="Excluir rotina"
                                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--bg-surface)] transition-colors"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Sequential Steps List */}
                              {isExpanded && flow.steps.length > 0 && (
                                <ul className="mt-2.5 pl-1 space-y-1.5">
                                  {flow.steps.map((step, idx) => (
                                    <li key={step.id}>
                                      <button
                                        type="button"
                                        onClick={() => toggleRoutineStep(flow.id, step.id)}
                                        className="w-full flex items-start gap-2.5 rounded-xl px-2.5 py-1.5 text-left hover:bg-[var(--bg-surface)] transition-colors"
                                      >
                                        <span
                                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                                          style={
                                            step.done
                                              ? {
                                                  backgroundColor: 'var(--accent)',
                                                  borderColor: 'var(--accent)',
                                                  color: '#ffffff',
                                                }
                                              : {
                                                  borderColor: 'var(--card-hover)',
                                                  backgroundColor: 'transparent',
                                                }
                                          }
                                        >
                                          {step.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                        </span>
                                        <span className="font-mono text-[10px] text-[var(--text-muted)] mt-0.5 shrink-0">
                                          {String(idx + 1).padStart(2, '0')}
                                        </span>
                                        <span
                                          className={`text-xs whitespace-normal break-words leading-snug flex-1 min-w-0 ${
                                            step.done
                                              ? 'line-through text-[var(--text-muted)]'
                                              : 'text-[var(--text-main)]'
                                          }`}
                                        >
                                          {step.text}
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Right Sidebar Column (lg:col-span-4): Weekly Consistency Mini Heatmap + Summary */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Current Week Routine Pulse */}
          <section className="bento rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words">
                  Pulso Semanal de Rotinas
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 whitespace-normal break-words">
                  Dias sem rotinas programadas aparecem hachurados
                </p>
              </div>
              <span
                className="font-mono text-xs font-semibold shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                7 dias
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {weeklyAnalytics.currentWeekDays.map((day) => {
                const hasAny = day.scheduledCount > 0;
                const fillOpacity = day.ratio > 0 ? Math.max(0.25, day.ratio) : 0;
                return (
                  <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                    <span
                      className={`text-[10px] font-mono ${
                        day.isToday
                          ? 'font-semibold text-[var(--text-main)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {day.letter}
                    </span>
                    <div
                      title={`${day.label} (${day.dayNum}) • ${day.scheduledCount} ${
                        day.scheduledCount === 1 ? 'rotina' : 'rotinas'
                      }`}
                      className={`relative h-10 w-full rounded-xl border flex flex-col items-center justify-center transition-colors ${
                        !hasAny
                          ? 'hatch-cell border-[var(--card-border)] opacity-60'
                          : day.isToday
                            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                            : 'border-[var(--card-border)] bg-[var(--bg-surface)]'
                      }`}
                      style={
                        hasAny && fillOpacity > 0
                          ? {
                              backgroundColor: 'var(--accent)',
                              opacity: fillOpacity,
                            }
                          : undefined
                      }
                    >
                      <span
                        className={`text-[11px] font-mono font-semibold ${
                          hasAny && fillOpacity >= 0.55
                            ? 'text-white'
                            : 'text-[var(--text-main)]'
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-[var(--text-muted)]">
                      {day.scheduledCount}r
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4-Week Mini Heatmap */}
          <section className="bento rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words">
                  Mapa de Calor (4 Semanas)
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 whitespace-normal break-words">
                  Intensidade diária combinando rotinas e hábitos
                </p>
              </div>
              <span
                className="font-mono text-xs font-semibold shrink-0"
                style={{ color: 'var(--lime)' }}
              >
                {weeklyAnalytics.weeklyConsistencyPct}%
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-mono text-[var(--text-muted)]">
                {WEEKDAYS_SUN_FIRST.map((wd) => (
                  <span key={wd.id}>{wd.letter}</span>
                ))}
              </div>
              {weeklyAnalytics.matrixWeeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                  {week.map((cell) => {
                    const isUnscheduledOrFuture = !cell.hasScheduled || cell.isFuture;
                    return (
                      <div
                        key={cell.dateKey}
                        title={`${cell.dateKey}${
                          !cell.hasScheduled ? ' • Sem rotinas programadas' : ''
                        }`}
                        className={`aspect-square rounded-lg border ${
                          isUnscheduledOrFuture && cell.intensity === 0
                            ? 'hatch-cell border-[var(--card-border)] opacity-55'
                            : 'border-[var(--card-border)] bg-[var(--bg-surface)]'
                        } ${cell.isToday ? 'ring-1 ring-[var(--text-main)]' : ''}`}
                        style={
                          cell.intensity > 0
                            ? {
                                backgroundColor: 'var(--accent)',
                                opacity: Math.max(0.28, cell.intensity),
                              }
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--card-border)] text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded hatch-cell border border-[var(--card-border)]" />
                <span>Sem rotina</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span>Menos</span>
                {[0.25, 0.55, 0.8, 1].map((op) => (
                  <span
                    key={op}
                    className="h-3 w-3 rounded"
                    style={{ backgroundColor: 'var(--accent)', opacity: op }}
                  />
                ))}
                <span>Mais</span>
              </span>
            </div>
          </section>

          {/* Habits Quick Link Card */}
          <section className="bento rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0"
                style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent)' }}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words">
                  Hábitos &amp; Streaks
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words">
                  {state.habits.length} hábitos ativos monitorados
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('habits')}
              className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
            >
              Abrir Painel de Hábitos
            </button>
          </section>
        </aside>
      </div>

      {/* Create / Edit Routine Modal with Weekday Selector */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingFlow ? 'Editar Rotina' : 'Nova Rotina'}
        subtitle="Configure período, dias da semana e passos sequenciais"
        maxWidthClass="md:max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="routine-flow-form"
              className="flex-1 sm:flex-none rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90 transition-opacity shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {editingFlow ? 'Salvar Alterações' : 'Criar Rotina'}
            </button>
          </>
        }
      >
        <form id="routine-flow-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="routine-title">Nome da Rotina</FieldLabel>
            <TactileInput
              id="routine-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Protocolo Matinal, Treino de Força, Fechamento do Dia"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="routine-period">Período</FieldLabel>
              <select
                id="routine-period"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as RoutineTimeOfDay)}
                className="w-full h-10 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-main)] focus:outline-none focus:ring-2"
              >
                {PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="routine-pillar">Pilar de Vida</FieldLabel>
              <select
                id="routine-pillar"
                value={pillarId}
                onChange={(e) => setPillarId(e.target.value as PillarId)}
                className="w-full h-10 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-main)] focus:outline-none focus:ring-2"
              >
                {PILLAR_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Days of Week Selector + Quick Presets */}
          <div className="space-y-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel>Dias da Semana</FieldLabel>
              <span className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                {formatDaysOfWeekBullets(daysOfWeek)}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS_SUN_FIRST.map((wd) => {
                const selected = daysOfWeek.includes(wd.id);
                return (
                  <button
                    key={wd.id}
                    type="button"
                    onClick={() => toggleDaySelection(wd.id)}
                    aria-pressed={selected}
                    title={wd.label}
                    className={`h-9 rounded-xl border text-xs font-mono font-semibold transition-all ${
                      selected
                        ? 'text-white border-transparent shadow-sm'
                        : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                    style={selected ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    {wd.letter}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setDaysOfWeek([0, 1, 2, 3, 4, 5, 6])}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  daysOfWeek.length === 7
                    ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                Todos os dias
              </button>
              <button
                type="button"
                onClick={() => setDaysOfWeek([1, 2, 3, 4, 5])}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  daysOfWeek.length === 5 && [1, 2, 3, 4, 5].every((d) => daysOfWeek.includes(d))
                    ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                Seg–Sex
              </button>
              <button
                type="button"
                onClick={() => setDaysOfWeek([0, 6])}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  daysOfWeek.length === 2 && daysOfWeek.includes(0) && daysOfWeek.includes(6)
                    ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                Fins de semana
              </button>
            </div>
          </div>

          {/* Steps Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <FieldLabel>Passos Sequenciais</FieldLabel>
              <button
                type="button"
                onClick={() => setStepDrafts((prev) => [...prev, { text: '' }])}
                className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar passo</span>
              </button>
            </div>

            <div className="space-y-2">
              {stepDrafts.map((step, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[var(--text-muted)] w-5 text-right shrink-0">
                    {idx + 1}.
                  </span>
                  <TactileInput
                    value={step.text}
                    onChange={(e) =>
                      setStepDrafts((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                      )
                    }
                    placeholder={`Passo ${idx + 1}...`}
                  />
                  {stepDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setStepDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remover passo"
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:text-[var(--coral)] shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="routine-url">Link externo / Playlist / Guia (opcional)</FieldLabel>
            <div className="relative">
              <Link2 className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <TactileInput
                id="routine-url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                className="pl-9"
              />
            </div>
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
