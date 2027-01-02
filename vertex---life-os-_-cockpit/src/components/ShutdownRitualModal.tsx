import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  MoonStar,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  DayOfWeekIndex,
  addDaysToDateKey,
  doesTaskOccurOnDate,
  formatDateKeyShortPT,
  formatDuration,
  formatHoursMinutes,
  getChallengeSummary,
  getTaskCompletionDates,
  getTodayDateKey,
  getTodayDayOfWeek,
  isHabitScheduledOnDay,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  parseDateKey,
} from '../types/planner';
import { PillarBadge, PillarSideBar } from './PillarBadge';
import { ResponsiveSheet } from './ui/ResponsiveSheet';

export const ShutdownRitualModal: React.FC = () => {
  const {
    state,
    shutdownOpen,
    setShutdownOpen,
    toggleTaskCompleted,
    deferTaskToTomorrow,
    deferTaskToWeek,
    toggleTomorrowTop3Task,
    completeShutdownDay,
    addTask,
    showToast,
  } = usePlanner();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [quickTomorrowTitle, setQuickTomorrowTitle] = useState('');

  useEffect(() => {
    if (shutdownOpen) {
      setStep(1);
      setQuickTomorrowTitle('');
    }
  }, [shutdownOpen]);

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const tomorrowDow = parseDateKey(tomorrowKey).getDay();

  // Step 1: Pending tasks scheduled strictly for today
  const pendingTodayTasks = useMemo(() => {
    return state.tasks
      .filter((t) => {
        if (t.archived || t.itemType === 'event' || isTaskCompletedOnDate(t, todayKey)) {
          return false;
        }
        if (isTaskTop3ForDate(t, todayKey)) return true;
        if (doesTaskOccurOnDate(t, todayKey, state.vacation_periods)) return true;
        if (!t.dueDate && t.plannedDay === todayDow) return true;
        return false;
      })
      .sort(
        (a, b) =>
          Number(isTaskTop3ForDate(b, todayKey)) - Number(isTaskTop3ForDate(a, todayKey))
      );
  }, [state.tasks, state.vacation_periods, todayKey, todayDow]);

  // Step 2: Pre-defined Tomorrow Top 3 + candidates
  const isPickedForTomorrow = (task: (typeof state.tasks)[number]) =>
    isTaskTop3ForDate(task, tomorrowKey) || task.plannedTop3Date === tomorrowKey;

  const tomorrowPickedTasks = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !t.archived &&
          t.itemType !== 'event' &&
          !isTaskCompletedOnDate(t, tomorrowKey) &&
          (isTaskTop3ForDate(t, tomorrowKey) || t.plannedTop3Date === tomorrowKey)
      ),
    [state.tasks, tomorrowKey]
  );

  const tomorrowCandidates = useMemo(() => {
    return state.tasks
      .filter(
        (t) => !t.archived && t.itemType !== 'event' && !isTaskCompletedOnDate(t, tomorrowKey)
      )
      .sort((a, b) => {
        const aPicked =
          isTaskTop3ForDate(a, tomorrowKey) || a.plannedTop3Date === tomorrowKey ? 3 : 0;
        const bPicked =
          isTaskTop3ForDate(b, tomorrowKey) || b.plannedTop3Date === tomorrowKey ? 3 : 0;
        if (aPicked !== bPicked) return bPicked - aPicked;
        const aTomorrow =
          doesTaskOccurOnDate(a, tomorrowKey, state.vacation_periods) || a.plannedDay === tomorrowDow
            ? 2
            : 0;
        const bTomorrow =
          doesTaskOccurOnDate(b, tomorrowKey, state.vacation_periods) || b.plannedDay === tomorrowDow
            ? 2
            : 0;
        if (aTomorrow !== bTomorrow) return bTomorrow - aTomorrow;
        return (b.impact === 'high' ? 1 : 0) - (a.impact === 'high' ? 1 : 0);
      })
      .slice(0, 12);
  }, [state.tasks, state.vacation_periods, tomorrowKey, tomorrowDow]);

  // Step 3: Daily Summary metrics
  const summary = useMemo(() => {
    const completedToday = state.tasks.filter(
      (t) => !t.archived && getTaskCompletionDates(t).includes(todayKey)
    );
    const focusedMinutesToday = state.tasks
      .filter(
        (t) =>
          !t.archived &&
          (getTaskCompletionDates(t).includes(todayKey) ||
            isTaskTop3ForDate(t, todayKey) ||
            doesTaskOccurOnDate(t, todayKey, state.vacation_periods))
      )
      .reduce((sum, t) => sum + (t.focusedMinutes ?? 0), 0);

    const executedEstimatedMinutes = completedToday.reduce(
      (sum, t) => sum + Math.max(t.durationMinutes || 0, t.focusedMinutes || 0),
      0
    );

    const todayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
    const doneHabits = todayHabits.filter((h) => h.completedDates.includes(todayKey)).length;

    const activeChallenge = state.challenges.find((c) => c.status === 'active') ?? null;
    const challengeSummary = activeChallenge
      ? getChallengeSummary(activeChallenge, todayKey, state.vacation_periods)
      : null;

    const todayWorkout =
      state.workoutPlan.find((w) => w.dayOfWeek === (todayDow as DayOfWeekIndex)) ?? null;
    const workoutDone = todayWorkout ? todayWorkout.completedDates.includes(todayKey) : false;

    return {
      completedCount: completedToday.length,
      focusedMinutesToday,
      executedEstimatedMinutes,
      doneHabits,
      totalHabits: todayHabits.length,
      activeChallenge,
      challengeSummary,
      todayWorkout,
      workoutDone,
    };
  }, [
    state.tasks,
    state.habits,
    state.challenges,
    state.workoutPlan,
    state.vacation_periods,
    todayKey,
    todayDow,
  ]);

  const handleQuickAddTomorrowPriority = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTomorrowTitle.trim();
    if (!trimmed) return;
    if (tomorrowPickedTasks.length >= 3) {
      showToast('Você já definiu 3 prioridades para amanhã.', 'warning');
      return;
    }
    const res = addTask({
      title: trimmed,
      pillar: 'focus',
      durationMinutes: 45,
      plannedDay: tomorrowDow,
      dueDate: tomorrowKey,
      impact: 'high',
      effort: 'medium',
      isTodayTop3: true,
      plannedTop3Date: tomorrowKey,
    });
    if (res.ok) {
      setQuickTomorrowTitle('');
    }
  };

  const handleFinishShutdown = () => {
    completeShutdownDay();
    setShutdownOpen(false);
    showToast('Dia encerrado com clareza! Top 3 limpo e amanhã preparado.', 'success');
  };

  const STEP_META = [
    { num: 1 as const, label: 'Pendências' },
    { num: 2 as const, label: 'Top 3 Amanhã' },
    { num: 3 as const, label: 'Resumo' },
  ];

  return (
    <ResponsiveSheet
      open={shutdownOpen}
      onClose={() => setShutdownOpen(false)}
      title="Ritual de Encerramento do Dia"
      subtitle="Descomprima a mente em 3 passos rápidos e prepare o foco de amanhã"
      maxWidthClass="md:max-w-xl"
      headerRight={
        <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-soft)] px-2 py-1 text-[11px] font-semibold text-primary tabular-nums">
          <MoonStar className="h-3.5 w-3.5" />
          {step}/3
        </span>
      }
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
            className="inline-flex items-center justify-center gap-1 min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground disabled:opacity-35 transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Voltar</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <span>{step === 1 ? 'Próximo: Top 3 de Amanhã' : 'Ver Resumo do Dia'}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishShutdown}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-success px-5 py-2 text-xs sm:text-sm font-semibold text-[#050507] shadow-[0_0_20px_-4px_var(--success)] hover:brightness-105 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <span>Encerrar Dia</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {/* 3-Step Indicator */}
        <div className="grid grid-cols-3 gap-1.5">
          {STEP_META.map((s) => {
            const active = step === s.num;
            const passed = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all ${
                  active
                    ? 'border-primary/50 bg-[var(--primary-soft)] text-primary'
                    : passed
                      ? 'border-success/35 bg-success-soft text-success'
                      : 'border-border bg-secondary/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className="tabular-nums font-semibold">{s.num}.</span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* STEP 1: Revisar Pendências de Hoje */}
        {step === 1 && (
          <div className="space-y-3 animate-fade-in">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                1. Revisar Pendências de Hoje
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Decida o destino do que ficou aberto para fechar o dia sem peso mental.
              </p>
            </div>

            {pendingTodayTasks.length === 0 ? (
              <div className="rounded-2xl border border-success/30 bg-success-soft p-6 text-center space-y-1.5">
                <CheckCircle2 className="h-7 w-7 text-success mx-auto" />
                <p className="text-sm font-semibold text-foreground">
                  Zero pendências abertas para hoje!
                </p>
                <p className="text-xs text-muted-foreground">
                  Você já resolveu ou reorganizou tudo. Avance para preparar o Top 3 de amanhã.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {pendingTodayTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-border bg-secondary/55 p-3 space-y-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <PillarSideBar pillar={task.pillar} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs sm:text-sm font-medium text-foreground truncate">
                            {task.title}
                          </p>
                          {isTaskTop3ForDate(task, todayKey) && (
                            <span className="rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary shrink-0">
                              Top 3
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <PillarBadge pillar={task.pillar} compact />
                          <span className="tabular-nums">{formatDuration(task.durationMinutes)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/70">
                      <button
                        type="button"
                        onClick={() => deferTaskToTomorrow(task.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-input bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-primary" />
                        <span>Adiar p/ Amanhã</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deferTaskToWeek(task.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-input bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-accent transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Voltar p/ Semana</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTaskCompleted(task.id, todayKey)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-success-soft border border-success/35 px-2.5 py-1.5 text-[11px] font-semibold text-success hover:bg-success hover:text-[#050507] transition-colors whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        <span>Concluir</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Pré-definir o Top 3 de Amanhã */}
        {step === 2 && (
          <div className="space-y-3.5 animate-fade-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  2. Pré-definir o Top 3 de Amanhã ({formatDateKeyShortPT(tomorrowKey)})
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Escolha até 3 prioridades. Elas entrarão automaticamente no Top 3 amanhã.
                </p>
              </div>
              <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-primary tabular-nums shrink-0">
                {tomorrowPickedTasks.length}/3
              </span>
            </div>

            {/* Quick Add Priority directly for Tomorrow */}
            <form onSubmit={handleQuickAddTomorrowPriority} className="flex items-center gap-2">
              <input
                type="text"
                value={quickTomorrowTitle}
                onChange={(e) => setQuickTomorrowTitle(e.target.value)}
                disabled={tomorrowPickedTasks.length >= 3}
                placeholder={
                  tomorrowPickedTasks.length >= 3
                    ? 'Top 3 de amanhã completo (3/3)'
                    : 'Criar nova prioridade direto para amanhã...'
                }
                className="flex-1 h-10 rounded-xl border border-input bg-secondary/70 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!quickTomorrowTitle.trim() || tomorrowPickedTasks.length >= 3}
                className="flex h-10 items-center gap-1 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-40 transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Criar</span>
              </button>
            </form>

            {tomorrowCandidates.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                Nenhuma tarefa pendente disponível. Crie até 3 prioridades no campo acima.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {tomorrowCandidates.map((task) => {
                  const picked = isPickedForTomorrow(task);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTomorrowTop3Task(task.id)}
                      className={`w-full flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                        picked
                          ? 'border-primary/55 bg-[var(--primary-soft)]/70'
                          : 'border-border bg-secondary/50 hover:bg-accent/60'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border-2 shrink-0 transition-colors ${
                          picked
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-input bg-card'
                        }`}
                      >
                        {picked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium text-foreground truncate">
                          {task.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <PillarBadge pillar={task.pillar} compact />
                          <span className="tabular-nums">{formatDuration(task.durationMinutes)}</span>
                          {task.dueDate === tomorrowKey && (
                            <span className="text-primary font-medium">· Já p/ amanhã</span>
                          )}
                        </div>
                      </div>
                      {picked && (
                        <Target className="h-4 w-4 text-primary shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Resumo do Dia + Lime Green Celebration */}
        {step === 3 && (
          <div className="space-y-4 animate-fade-in">
            <div className="rounded-2xl border border-success/40 bg-success-soft p-5 text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-success text-[#050507] shadow-[0_0_24px_-4px_var(--success)]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Dia fechado com clareza!
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                {tomorrowPickedTasks.length > 0
                  ? `Seu Top ${tomorrowPickedTasks.length} de amanhã já está definido. Hora de desconectar sem culpa.`
                  : 'Suas pendências foram revisadas. Aproveite seu descanso com a mente leve.'}
              </p>
            </div>

            {/* Summary KPI Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border bg-secondary/60 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Tarefas Concluídas</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                </div>
                <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                  {summary.completedCount}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatHoursMinutes(summary.executedEstimatedMinutes)} entregues
                </p>
              </div>

              <div className="rounded-xl border border-border bg-secondary/60 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Tempo em Modo Foco</span>
                  <Clock className="h-3.5 w-3.5 text-primary" />
                </div>
                <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                  {formatHoursMinutes(summary.focusedMinutesToday)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  sessões Pomodoro / Deep Work
                </p>
              </div>

              <div className="rounded-xl border border-border bg-secondary/60 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Hábitos do Dia</span>
                  <Flame className="h-3.5 w-3.5 text-warning" />
                </div>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {summary.doneHabits}/{summary.totalHabits}
                </p>
                <p className="text-[11px] text-muted-foreground">consistência diária</p>
              </div>

              <div className="rounded-xl border border-border bg-secondary/60 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Autocuidado</span>
                  {summary.activeChallenge ? (
                    <Trophy className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Dumbbell className="h-3.5 w-3.5 text-success" />
                  )}
                </div>
                <div className="mt-1.5 space-y-1 text-xs">
                  {summary.challengeSummary && (
                    <p className="flex items-center justify-between gap-1">
                      <span className="text-muted-foreground truncate">Desafio</span>
                      <span
                        className={`font-semibold ${
                          summary.challengeSummary.isTodayCompleted
                            ? 'text-success'
                            : summary.challengeSummary.isPausedToday
                              ? 'text-muted-foreground'
                              : 'text-warning'
                        }`}
                      >
                        {summary.challengeSummary.isTodayCompleted
                          ? 'Feito'
                          : summary.challengeSummary.isPausedToday
                            ? 'Em pausa'
                            : 'Pendente'}
                      </span>
                    </p>
                  )}
                  {summary.todayWorkout && (
                    <p className="flex items-center justify-between gap-1">
                      <span className="text-muted-foreground truncate">
                        {summary.todayWorkout.isRestDay ? 'Descanso' : 'Treino'}
                      </span>
                      <span
                        className={`font-semibold ${
                          summary.workoutDone || summary.todayWorkout.isRestDay
                            ? 'text-success'
                            : 'text-warning'
                        }`}
                      >
                        {summary.workoutDone
                          ? 'Concluído'
                          : summary.todayWorkout.isRestDay
                            ? 'Ativo'
                            : 'Pendente'}
                      </span>
                    </p>
                  )}
                  {!summary.challengeSummary && !summary.todayWorkout && (
                    <p className="text-muted-foreground">Nenhum item ativo</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ResponsiveSheet>
  );
};
