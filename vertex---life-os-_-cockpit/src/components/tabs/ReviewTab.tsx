import React, { useMemo, useState } from 'react';
import {
  Inbox as InboxIcon,
  CalendarPlus,
  FolderPlus,
  Trash2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Download,
  Archive,
  ArrowUpRight,
  Sliders,
  Flame,
  ListChecks,
  Target,
  Compass,
  Check,
  FileText,
  Calendar,
  Settings,
  User,
  Sparkles,
  Plus,
  TrendingUp,
  TrendingDown,
  Minus,
  BarChart3,
  HeartPulse,
  PauseCircle,
  Activity,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PillarId,
  addDaysToDateKey,
  formatDateKeyShortPT,
  formatHoursMinutes,
  getGoalComputedProgress,
  getHabitCurrentStreak,
  getResolvedPillarList,
  getResolvedPillarMeta,
  getTaskCompletionDates,
  getTaskEffectiveDateKey,
  getTimeBlockDurationMinutes,
  getTodayDateKey,
  isDateInPause,
  isHabitScheduledOnDay,
  isRecurringTask,
  parseDateKey,
} from '../../types/planner';
import {
  FieldLabel,
  PillarSelector,
  TactileInput,
} from '../ui/TactileFormControls';
import { ReportExportModal } from '../ReportExportModal';
import { TaskEditModal } from '../TaskEditModal';
import { WellbeingAnalyticsView } from '../analytics/WellbeingAnalyticsView';
import { ActivityFrequencyView } from '../analytics/ActivityFrequencyView';

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

function isInRange(dateKey: string | null | undefined, startKey: string, endKey: string): boolean {
  if (!dateKey) return false;
  return dateKey >= startKey && dateKey <= endKey;
}

function computeDelta(current: number, previous: number): {
  label: string;
  direction: 'up' | 'down' | 'flat';
} {
  if (current === previous) return { label: '0%', direction: 'flat' };
  if (previous === 0) return { label: `+${current}`, direction: 'up' };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct > 0) return { label: `+${pct}%`, direction: 'up' };
  if (pct < 0) return { label: `${pct}%`, direction: 'down' };
  return { label: '0%', direction: 'flat' };
}

export const ReviewTab: React.FC = () => {
  const {
    state,
    reviewSection,
    setReviewSection,
    navigateTo,
    convertInboxToTask,
    convertInboxToProject,
    convertInboxToNote,
    deleteInboxItem,
    archiveTask,
    promoteTaskToToday,
    updateProject,
    addTask,
    toggleHabitDate,
    updateWeeklyReview,
    resetWeeklyReview,
    exportBackupJson,
    setQuickCaptureOpen,
    setIcsExportOpen,
    showToast,
  } = usePlanner();

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [prioritizePillar, setPrioritizePillar] = useState<PillarId | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  // Wizard step state (1..4)
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [nextWeekTitle, setNextWeekTitle] = useState('');
  const [nextWeekPillar, setNextWeekPillar] = useState<PillarId>('focus');

  const todayKey = getTodayDateKey();
  const todayDow = new Date().getDay();

  // Rolling 7-day window (current 7d vs previous 7d) for comparative KPIs & SVG Analytics
  const analytics = useMemo(() => {
    const curStart = addDaysToDateKey(todayKey, -6);
    const curEnd = todayKey;
    const prevStart = addDaysToDateKey(todayKey, -13);
    const prevEnd = addDaysToDateKey(todayKey, -7);

    const activeTasks = state.tasks.filter((t) => !t.archived);

    const countCompletedTasksInRange = (start: string, end: string) =>
      activeTasks.reduce(
        (sum, t) => sum + getTaskCompletionDates(t).filter((d) => isInRange(d, start, end)).length,
        0
      );

    const computeExecutedMinutesInRange = (start: string, end: string) => {
      let mins = 0;
      for (const t of activeTasks) {
        const doneCount = getTaskCompletionDates(t).filter((d) => isInRange(d, start, end)).length;
        if (doneCount > 0) {
          const base = isRecurringTask(t)
            ? doneCount * (t.durationMinutes || 0)
            : t.durationMinutes || 0;
          mins += Math.max(base, t.focusedMinutes || 0);
        } else if ((t.focusedMinutes ?? 0) > 0 && isInRange(getTaskEffectiveDateKey(t), start, end)) {
          mins += t.focusedMinutes || 0;
        }
      }
      for (const block of state.timeBlocks) {
        const dur = getTimeBlockDurationMinutes(block.startTime, block.endTime);
        const hits = (block.completedDates ?? []).filter((d) => isInRange(d, start, end)).length;
        mins += dur * hits;
      }
      for (const log of state.workoutLogs) {
        if (isInRange(log.date, start, end) && typeof log.durationMinutes === 'number' && log.durationMinutes > 0) {
          mins += log.durationMinutes;
        }
      }
      for (const session of state.focusSessions ?? []) {
        // Sessions linked to a task already accumulate into task.focusedMinutes
        if (!session.taskId && isInRange(session.date, start, end) && session.durationMinutes > 0) {
          mins += session.durationMinutes;
        }
      }
      return mins;
    };

    const activeBurnoutPause = isDateInPause(
      todayKey,
      state.vacation_periods,
      'hideBurnoutAlerts'
    );
    const activeFreezePause = isDateInPause(todayKey, state.vacation_periods, 'freezeStreaks');

    const computeHabitsInRange = (start: string, end: string) => {
      let done = 0;
      let scheduled = 0;
      for (let i = 0; i < 7; i++) {
        const dk = addDaysToDateKey(start, i);
        if (dk > end) break;
        const dow = parseDateKey(dk).getDay();
        const isDayFrozen = Boolean(isDateInPause(dk, state.vacation_periods, 'freezeStreaks'));
        for (const h of state.habits) {
          if (isHabitScheduledOnDay(h, dow)) {
            const isDone = h.completedDates.includes(dk);
            if (isDone) {
              scheduled += 1;
              done += 1;
            } else if (!isDayFrozen) {
              scheduled += 1;
            }
          }
        }
      }
      return {
        done,
        scheduled,
        pct: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0,
      };
    };

    const curTasksDone = countCompletedTasksInRange(curStart, curEnd);
    const prevTasksDone = countCompletedTasksInRange(prevStart, prevEnd);
    const curHabits = computeHabitsInRange(curStart, curEnd);
    const prevHabits = computeHabitsInRange(prevStart, prevEnd);
    const curMinutes = computeExecutedMinutesInRange(curStart, curEnd);
    const prevMinutes = computeExecutedMinutesInRange(prevStart, prevEnd);

    // 7-day SVG series (oldest -> today)
    const days7 = Array.from({ length: 7 }, (_, i) => {
      const dk = addDaysToDateKey(curStart, i);
      const dObj = parseDateKey(dk);
      const dow = dObj.getDay();
      const dayPause = isDateInPause(dk, state.vacation_periods);
      const isDayFrozen = Boolean(isDateInPause(dk, state.vacation_periods, 'freezeStreaks'));
      const tasksDone = activeTasks.filter((t) => getTaskCompletionDates(t).includes(dk)).length;
      const scheduledHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, dow));
      const habitsDone = scheduledHabits.filter((h) => h.completedDates.includes(dk)).length;
      const workoutsDone = state.workoutLogs.filter((w) => w.date === dk).length;
      const totalActivity = tasksDone + habitsDone;
      return {
        key: dk,
        short: WEEKDAY_SHORT[dow],
        dateLabel: formatDateKeyShortPT(dk),
        tasksDone,
        habitsDone,
        scheduledHabits: isDayFrozen ? habitsDone : scheduledHabits.length,
        workoutsDone,
        totalActivity,
        isToday: dk === todayKey,
        isPaused: Boolean(dayPause),
        pauseTitle: dayPause?.title ?? null,
      };
    });

    const pausedDaysCount = days7.filter((d) => d.isPaused).length;
    const nonPausedDaysCount = Math.max(0, 7 - pausedDaysCount);

    const maxDayValue = Math.max(
      4,
      ...days7.map((d) => Math.max(d.tasksDone, d.habitsDone, d.totalActivity))
    );

    // Status distribution for current 7d tasks (exclude uncompleted recurring tasks on paused days)
    const tasksInCur7d = activeTasks.filter((t) => {
      const doneInCur = getTaskCompletionDates(t).some((d) => isInRange(d, curStart, curEnd));
      if (doneInCur) return true;
      const eff = t.completed
        ? (t.completedAt ?? getTaskEffectiveDateKey(t) ?? t.createdAt.slice(0, 10))
        : getTaskEffectiveDateKey(t);
      if (!isInRange(eff, curStart, curEnd)) return false;
      if (
        !t.completed &&
        isRecurringTask(t) &&
        eff &&
        isDateInPause(eff, state.vacation_periods, 'pauseRecurringTasks')
      ) {
        return false;
      }
      return true;
    });

    const statusCompleted = tasksInCur7d.filter((t) =>
      getTaskCompletionDates(t).some((d) => isInRange(d, curStart, curEnd))
    ).length;
    const statusFocus = tasksInCur7d.filter(
      (t) =>
        !getTaskCompletionDates(t).some((d) => isInRange(d, curStart, curEnd)) && t.isTodayTop3
    ).length;
    const statusPending = Math.max(0, tasksInCur7d.length - statusCompleted - statusFocus);
    const statusTotal = statusCompleted + statusFocus + statusPending;

    // Pillar breakdown for current 7d
    const blockMinutesByPillar: Record<PillarId, number> = {
      focus: 0,
      school: 0,
      dev: 0,
      academic: 0,
      personal: 0,
    };
    for (const block of state.timeBlocks) {
      const dur = getTimeBlockDurationMinutes(block.startTime, block.endTime);
      const hits = (block.completedDates ?? []).filter((d) => isInRange(d, curStart, curEnd)).length;
      blockMinutesByPillar[block.pillar] += dur * hits;
    }

    const rawPillars = getResolvedPillarList(state.settings.customPillars).map((pillar) => {
      const pillarDoneTasks = activeTasks.filter((t) => t.pillar === pillar.id);
      const completedCount = pillarDoneTasks.reduce(
        (sum, t) =>
          sum + getTaskCompletionDates(t).filter((d) => isInRange(d, curStart, curEnd)).length,
        0
      );
      const taskMinutes = pillarDoneTasks.reduce((sum, t) => {
        const hits = getTaskCompletionDates(t).filter((d) => isInRange(d, curStart, curEnd)).length;
        if (hits === 0) return sum;
        const base = isRecurringTask(t)
          ? hits * (t.durationMinutes || 0)
          : t.durationMinutes || 0;
        return sum + Math.max(base, t.focusedMinutes || 0);
      }, 0);
      const investedMinutes = taskMinutes + blockMinutesByPillar[pillar.id];
      return { pillar, completedCount, investedMinutes };
    });

    const totalPillarMinutes = rawPillars.reduce((s, r) => s + r.investedMinutes, 0);
    const totalPillarCount = rawPillars.reduce((s, r) => s + r.completedCount, 0);

    const pillarRows = rawPillars.map((row) => {
      const sharePct =
        totalPillarMinutes > 0
          ? Math.round((row.investedMinutes / totalPillarMinutes) * 100)
          : totalPillarCount > 0
            ? Math.round((row.completedCount / totalPillarCount) * 100)
            : 0;
      return { ...row, sharePct };
    });

    const hasPillarActivity = totalPillarMinutes > 0 || totalPillarCount > 0;
    const strongestPillar = hasPillarActivity
      ? [...pillarRows].sort(
          (a, b) => b.investedMinutes - a.investedMinutes || b.completedCount - a.completedCount
        )[0]
      : null;
    const blindSpotPillars = hasPillarActivity
      ? pillarRows.filter((r) => r.completedCount === 0 && r.investedMinutes === 0)
      : [];

    // Top habit streak
    const bestHabit = state.habits.reduce<{ title: string; streak: number } | null>((best, h) => {
      const st = getHabitCurrentStreak(h, todayKey, state.vacation_periods);
      if (!best || st > best.streak) return { title: h.title, streak: st };
      return best;
    }, null);

    return {
      curTasksDone,
      prevTasksDone,
      tasksDelta: computeDelta(curTasksDone, prevTasksDone),
      curHabits,
      prevHabits,
      habitsDelta: computeDelta(curHabits.done, prevHabits.done),
      curMinutes,
      prevMinutes,
      minutesDelta: computeDelta(curMinutes, prevMinutes),
      days7,
      pausedDaysCount,
      nonPausedDaysCount,
      activeBurnoutPause,
      activeFreezePause,
      maxDayValue,
      activeDaysCount: days7.filter((d) => d.totalActivity > 0 || d.workoutsDone > 0).length,
      statusCompleted,
      statusFocus,
      statusPending,
      statusTotal,
      pillarRows,
      hasPillarActivity,
      strongestPillar,
      blindSpotPillars,
      bestHabit,
    };
  }, [
    state.tasks,
    state.timeBlocks,
    state.habits,
    state.workoutLogs,
    state.focusSessions,
    state.vacation_periods,
    state.settings.customPillars,
    todayKey,
  ]);

  const pendingTasks = useMemo(
    () => state.tasks.filter((t) => !t.archived && !t.completed),
    [state.tasks]
  );

  const focusProjects = useMemo(
    () => state.projects.filter((p) => p.status === 'focus'),
    [state.projects]
  );

  const todayHabits = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow)),
    [state.habits, todayDow]
  );

  const activeGoalsSummary = useMemo(() => {
    const active = state.goals.filter((g) => g.status !== 'achieved');
    if (active.length === 0) return { count: 0, avgProgress: 0 };
    const totalPct = active.reduce(
      (sum, g) => sum + getGoalComputedProgress(g, state.projects).percent,
      0
    );
    return {
      count: active.length,
      avgProgress: Math.round(totalPct / active.length),
    };
  }, [state.goals, state.projects]);

  const completedWizardSteps = useMemo(() => {
    const wr = state.weeklyReview;
    return [
      wr.step1InboxZero,
      wr.step2PendingTasks,
      wr.step3AuditProjects,
      wr.step4NextWeekPlan,
    ].filter(Boolean).length;
  }, [state.weeklyReview]);

  const handleAddNextWeekPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextWeekTitle.trim()) return;
    addTask({
      title: nextWeekTitle.trim(),
      pillar: nextWeekPillar,
      durationMinutes: 45,
      plannedDay: null,
      impact: 'high',
      effort: 'medium',
      isTodayTop3: false,
    });
    setNextWeekTitle('');
  };

  const WIZARD_STEPS = [
    {
      num: 1,
      key: 'step1InboxZero' as const,
      title: 'Zerar a Inbox',
      subtitle: 'Processe cada captura rápida para liberar sua mente',
    },
    {
      num: 2,
      key: 'step2PendingTasks' as const,
      title: 'Revisar pendências',
      subtitle: 'Reagende, promova para hoje ou arquive o que perdeu prioridade',
    },
    {
      num: 3,
      key: 'step3AuditProjects' as const,
      title: 'Auditar Projetos',
      subtitle: 'Atualize o progresso e confirme o Próximo Passo Concreto',
    },
    {
      num: 4,
      key: 'step4NextWeekPlan' as const,
      title: 'Próxima semana',
      subtitle: 'Registre os compromissos-chave da próxima semana',
    },
  ];

  const currentStepMeta = WIZARD_STEPS[wizardStep - 1];
  const inspectedDay =
    analytics.days7.find((d) => d.key === selectedDayKey) ??
    analytics.days7[analytics.days7.length - 1];

  // SVG Donut geometry
  const donutRadius = 48;
  const donutCirc = 2 * Math.PI * donutRadius;
  const safeTotal = Math.max(analytics.statusTotal, 1);
  const completedArc = (analytics.statusCompleted / safeTotal) * donutCirc;
  const focusArc = (analytics.statusFocus / safeTotal) * donutCirc;
  const pendingArc = (analytics.statusPending / safeTotal) * donutCirc;

  const primaryBlindSpot = analytics.blindSpotPillars[0]?.pillar ?? null;

  const renderDeltaBadge = (delta: { label: string; direction: 'up' | 'down' | 'flat' }) => {
    const color =
      delta.direction === 'up'
        ? 'var(--lime)'
        : delta.direction === 'down'
          ? analytics.activeBurnoutPause
            ? 'var(--text-muted)'
            : 'var(--coral)'
          : 'var(--text-muted)';
    const Icon =
      delta.direction === 'up'
        ? TrendingUp
        : delta.direction === 'down'
          ? TrendingDown
          : Minus;
    return (
      <span
        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums shrink-0"
        style={{ color }}
      >
        <Icon className="h-3 w-3 shrink-0" />
        <span>{delta.label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="no-print flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            REVISÃO & ANALYTICS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-tight">
            Revisão & Analytics
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Comparativo dos últimos 7 dias vs semana anterior, equilíbrio de pilares e ritual semanal.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReportModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span>Exportar Relatório</span>
        </button>
      </header>

      {/* Sub-navigation: Produtividade & Revisão | Saúde & Pulso */}
      <nav
        aria-label="Seções de Revisão e Analytics"
        className="no-print flex items-center gap-2 overflow-x-auto pb-0.5"
      >
        <div
          role="tablist"
          aria-label="Alternar entre Produtividade e Saúde & Pulso"
          className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={reviewSection === 'productivity'}
            onClick={() => setReviewSection('productivity')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              reviewSection === 'productivity'
                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>Produtividade & Revisão</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reviewSection === 'wellbeing'}
            onClick={() => setReviewSection('wellbeing')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              reviewSection === 'wellbeing'
                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5 shrink-0" />
            <span>Saúde & Pulso</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reviewSection === 'frequency'}
            onClick={() => setReviewSection('frequency')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              reviewSection === 'frequency'
                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>Frequência de Atividades</span>
          </button>
        </div>
      </nav>

      {reviewSection === 'wellbeing' ? (
        <WellbeingAnalyticsView />
      ) : reviewSection === 'frequency' ? (
        <ActivityFrequencyView />
      ) : (
        <>
          {/* Row 1: Comparative KPIs Bento Strip (7d vs previous 7d) */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] leading-snug">
              Entregas (7d)
            </span>
            <div className="shrink-0">{renderDeltaBadge(analytics.tasksDelta)}</div>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {analytics.curTasksDone}
          </p>
          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums break-words">
            ant.: {analytics.prevTasksDone} tarefas
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] leading-snug">
              Hábitos (7d)
            </span>
            <div className="shrink-0">{renderDeltaBadge(analytics.habitsDelta)}</div>
          </div>
          <p
            className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
            style={{
              color: analytics.curHabits.pct >= 70 ? 'var(--lime)' : 'var(--text-main)',
            }}
          >
            {analytics.curHabits.pct}%
          </p>
          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums break-words">
            {analytics.curHabits.done}/{analytics.curHabits.scheduled} (ant.:{' '}
            {analytics.prevHabits.done})
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] leading-snug">
              Foco Executado
            </span>
            <div className="shrink-0">{renderDeltaBadge(analytics.minutesDelta)}</div>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {formatHoursMinutes(analytics.curMinutes)}
          </p>
          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums break-words">
            ant.: {formatHoursMinutes(analytics.prevMinutes)}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] leading-snug">
              Metas Ativas
            </span>
            <span
              className="font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0"
              style={{
                color: state.inbox.length === 0 ? 'var(--lime)' : 'var(--coral)',
              }}
            >
              Inbox {state.inbox.length}
            </span>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {activeGoalsSummary.avgProgress}%
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${activeGoalsSummary.avgProgress}%`,
                backgroundColor:
                  activeGoalsSummary.avgProgress >= 80 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Row 2: Responsive SVG Charts Bento Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* SVG Chart 1: 7-Day Cadence Grouped Bar Chart with Hatch Pattern */}
        <div className="lg:col-span-7 bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-2.5 sm:gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Ritmo dos Últimos 7 Dias
              </h2>
              <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug mt-0.5">
                Entregas concluídas e hábitos cumpridos por dia (
                {analytics.pausedDaysCount > 0
                  ? `${analytics.activeDaysCount}/${analytics.nonPausedDaysCount > 0 ? analytics.nonPausedDaysCount : 7} dias fora da pausa • ${analytics.pausedDaysCount}d em pausa`
                  : `${analytics.activeDaysCount}/7 dias ativos`}
                )
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>Tarefas</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--lime)' }}
                />
                <span>Hábitos</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-[var(--card-border)] hatch-cell shrink-0" />
                <span>Sem registro</span>
              </span>
            </div>
          </div>

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto touch-scroll-x pb-2">
            <svg
              viewBox="0 0 560 205"
              className="w-full min-w-[420px] sm:min-w-0 h-auto overflow-visible"
              role="img"
              aria-label="Gráfico dos últimos 7 dias comparando tarefas concluídas e hábitos cumpridos"
            >
              <defs>
                <pattern
                  id="vertex-review-hatch"
                  width="8"
                  height="8"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--card-border)"
                    strokeWidth="2"
                  />
                </pattern>
              </defs>

              {/* Subtle horizontal reference gridlines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = 152 - ratio * 124;
                const val = Math.round(ratio * analytics.maxDayValue);
                return (
                  <g key={ratio}>
                    <line
                      x1="28"
                      y1={y}
                      x2="552"
                      y2={y}
                      stroke="var(--card-border)"
                      strokeDasharray={ratio === 0 ? undefined : '3 4'}
                      strokeWidth="1"
                    />
                    <text
                      x="20"
                      y={y + 3}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="var(--font-mono, monospace)"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* 7-Day Bars */}
              {analytics.days7.map((day, idx) => {
                const slotWidth = 524 / 7;
                const cx = 28 + slotWidth * idx + slotWidth / 2;
                const barW = 16;
                const gap = 4;
                const maxH = 124;
                const baselineY = 152;

                const taskH =
                  day.tasksDone > 0
                    ? Math.max(8, (day.tasksDone / analytics.maxDayValue) * maxH)
                    : 0;
                const habitH =
                  day.habitsDone > 0
                    ? Math.max(8, (day.habitsDone / analytics.maxDayValue) * maxH)
                    : 0;
                const isSelected = inspectedDay?.key === day.key;

                return (
                  <g
                    key={day.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedDayKey(day.key)}
                    onClick={() => setSelectedDayKey(day.key)}
                  >
                    {/* Subtle column selection backdrop */}
                    {isSelected && (
                      <rect
                        x={cx - 26}
                        y={18}
                        width={52}
                        height={140}
                        rx={10}
                        fill="var(--accent-tint)"
                        opacity={0.45}
                      />
                    )}

                    {day.totalActivity === 0 ? (
                      day.isPaused ? (
                        <rect
                          x={cx - 18}
                          y={baselineY - 26}
                          width={36}
                          height={26}
                          rx={6}
                          fill="var(--accent-tint)"
                          fillOpacity={0.45}
                          stroke="var(--card-hover)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      ) : (
                        <rect
                          x={cx - 18}
                          y={baselineY - 26}
                          width={36}
                          height={26}
                          rx={6}
                          fill="url(#vertex-review-hatch)"
                          stroke="var(--card-border)"
                          strokeWidth="1"
                        />
                      )
                    ) : (
                      <>
                        {/* Tasks Bar (var(--accent)) */}
                        <rect
                          x={cx - barW - gap / 2}
                          y={day.tasksDone > 0 ? baselineY - taskH : baselineY - 6}
                          width={barW}
                          height={day.tasksDone > 0 ? taskH : 6}
                          rx={5}
                          fill={
                            day.tasksDone > 0 ? 'var(--accent)' : 'url(#vertex-review-hatch)'
                          }
                          stroke={day.tasksDone > 0 ? 'none' : 'var(--card-border)'}
                        />
                        {/* Habits Bar (var(--lime)) */}
                        <rect
                          x={cx + gap / 2}
                          y={day.habitsDone > 0 ? baselineY - habitH : baselineY - 6}
                          width={barW}
                          height={day.habitsDone > 0 ? habitH : 6}
                          rx={5}
                          fill={
                            day.habitsDone > 0 ? 'var(--lime)' : 'url(#vertex-review-hatch)'
                          }
                          stroke={day.habitsDone > 0 ? 'none' : 'var(--card-border)'}
                        />
                        {/* Top total indicator */}
                        <text
                          x={cx}
                          y={baselineY - Math.max(taskH, habitH) - 6}
                          textAnchor="middle"
                          fill="var(--text-main)"
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="var(--font-mono, monospace)"
                        >
                          {day.totalActivity}
                        </text>
                      </>
                    )}

                    {/* Weekday + Date Labels */}
                    <text
                      x={cx}
                      y={173}
                      textAnchor="middle"
                      fill={day.isToday ? 'var(--accent)' : 'var(--text-main)'}
                      fontSize="11"
                      fontWeight={day.isToday ? '700' : '500'}
                    >
                      {day.short}
                    </text>
                    <text
                      x={cx}
                      y={189}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="9.5"
                      fontFamily="var(--font-mono, monospace)"
                    >
                      {day.dateLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Day Hairline Detail Bar */}
          {inspectedDay && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)] text-xs">
              <span className="inline-flex flex-wrap items-center gap-2 font-medium text-[var(--text-main)]">
                <span>
                  {inspectedDay.short} •{' '}
                  <span className="font-mono text-[var(--text-muted)] tabular-nums">
                    {inspectedDay.dateLabel}
                  </span>
                </span>
                {inspectedDay.isPaused && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    <PauseCircle className="h-3 w-3 shrink-0" />
                    <span>{inspectedDay.pauseTitle ? `Pausa: ${inspectedDay.pauseTitle}` : 'Em pausa'}</span>
                  </span>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                <span style={{ color: 'var(--accent)' }}>
                  {inspectedDay.tasksDone} tarefas
                </span>
                <span style={{ color: 'var(--lime)' }}>
                  {inspectedDay.habitsDone}/{inspectedDay.scheduledHabits} hábitos
                </span>
                <span className="text-[var(--text-muted)]">
                  {inspectedDay.workoutsDone}{' '}
                  {inspectedDay.workoutsDone === 1 ? 'treino' : 'treinos'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* SVG Chart 2: Delivery Status Donut + Pillar Distribution */}
        <div className="lg:col-span-5 bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 w-full max-w-full min-w-0 overflow-hidden">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Status & Equilíbrio (7d)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                Distribuição de entregas e alocação por pilar
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums shrink-0 whitespace-nowrap">
              {analytics.statusTotal} itens
            </span>
          </div>

          {/* Responsive SVG Donut + Legend */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 py-1">
            <div className="relative h-[124px] w-[124px] shrink-0 mx-auto sm:mx-0">
              <svg viewBox="0 0 124 124" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="62"
                  cy="62"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--card-border)"
                  strokeWidth="11"
                />
                {analytics.statusTotal > 0 && (
                  <>
                    {analytics.statusCompleted > 0 && (
                      <circle
                        cx="62"
                        cy="62"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--lime)"
                        strokeWidth="11"
                        strokeDasharray={`${Math.max(completedArc - 2, 2)} ${donutCirc}`}
                        strokeDashoffset={0}
                        strokeLinecap="round"
                      />
                    )}
                    {analytics.statusFocus > 0 && (
                      <circle
                        cx="62"
                        cy="62"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="11"
                        strokeDasharray={`${Math.max(focusArc - 2, 2)} ${donutCirc}`}
                        strokeDashoffset={-completedArc}
                        strokeLinecap="round"
                      />
                    )}
                    {analytics.statusPending > 0 && (
                      <circle
                        cx="62"
                        cy="62"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--coral)"
                        strokeWidth="11"
                        strokeDasharray={`${Math.max(pendingArc - 2, 2)} ${donutCirc}`}
                        strokeDashoffset={-(completedArc + focusArc)}
                        strokeLinecap="round"
                      />
                    )}
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-semibold text-[var(--text-main)] tabular-nums leading-none">
                  {analytics.statusTotal > 0
                    ? `${Math.round((analytics.statusCompleted / analytics.statusTotal) * 100)}%`
                    : '0%'}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] mt-1">concluído</span>
              </div>
            </div>

            <div className="flex-1 min-w-[140px] divide-y divide-[var(--card-border)]">
              {[
                { label: 'Concluídas', count: analytics.statusCompleted, color: 'var(--lime)' },
                { label: 'Em Foco', count: analytics.statusFocus, color: 'var(--accent)' },
                { label: 'Pendentes', count: analytics.statusPending, color: 'var(--coral)' },
              ].map((seg) => (
                <div
                  key={seg.label}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span>{seg.label}</span>
                  </span>
                  <span className="font-mono font-semibold text-[var(--text-main)] tabular-nums">
                    {seg.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Pillar Share Bars */}
          <div className="pt-3 border-t border-[var(--card-border)] space-y-2.5">
            {analytics.pillarRows.map(({ pillar, completedCount, investedMinutes, sharePct }) => (
              <div key={pillar.id} className="space-y-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-main)] min-w-0 flex-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: pillar.hex }}
                    />
                    <span className="whitespace-normal break-words leading-snug">
                      {pillar.shortLabel}
                    </span>
                  </span>
                  <span className="font-mono text-[var(--text-muted)] tabular-nums shrink-0 whitespace-nowrap">
                    {completedCount} • {formatHoursMinutes(investedMinutes)} • {sharePct}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${sharePct > 0 ? Math.max(sharePct, 4) : 0}%`,
                      backgroundColor: pillar.id === 'focus' ? 'var(--accent)' : pillar.hex,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Row 3: Weekly Summary & Data-Driven Insights Block */}
      <section className="bento rounded-2xl p-4 sm:p-5 space-y-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--card-border)]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
              Resumo & Insights Semanais
            </h2>
          </div>
          {primaryBlindSpot && !analytics.activeBurnoutPause && (
            <button
              type="button"
              onClick={() => setPrioritizePillar(primaryBlindSpot.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Priorizar {primaryBlindSpot.shortLabel}</span>
            </button>
          )}
          {analytics.activeBurnoutPause && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
              <PauseCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Alertas silenciados na pausa</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    analytics.tasksDelta.direction === 'down'
                      ? analytics.activeBurnoutPause
                        ? 'var(--text-muted)'
                        : 'var(--coral)'
                      : 'var(--lime)',
                }}
              />
              <span>Tendência de Entregas</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-main)] whitespace-normal break-words leading-relaxed">
              Você concluiu{' '}
              <strong className="font-mono">{analytics.curTasksDone}</strong> tarefas e manteve{' '}
              <strong className="font-mono">{analytics.curHabits.pct}%</strong> de aderência nos
              hábitos nos últimos 7 dias ({analytics.tasksDelta.label} vs semana anterior).
              {analytics.pausedDaysCount > 0
                ? ' Dias em pausa foram desconsiderados da média para preservar seu ritmo real.'
                : ''}
            </p>
          </div>

          <div className="space-y-1.5 md:border-l md:border-[var(--card-border)] md:pl-4">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span>Equilíbrio de Pilares</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-main)] whitespace-normal break-words leading-relaxed">
              {analytics.activeBurnoutPause
                ? `Modo Pausa ativo (${analytics.activeBurnoutPause.title}). Alertas de desequilíbrio e cobrança de pilares ficam pausados durante o seu descanso.`
                : (
                  <>
                    {analytics.strongestPillar
                      ? `Maior concentração em ${analytics.strongestPillar.pillar.label} (${analytics.strongestPillar.sharePct}%).`
                      : 'Conclua suas primeiras tarefas ou blocos para medir a distribuição por pilar.'}{' '}
                    {primaryBlindSpot
                      ? `Ponto de atenção: ${primaryBlindSpot.label} ainda está sem registro nesta semana.`
                      : ''}
                  </>
                )}
            </p>
          </div>

          <div className="space-y-1.5 md:border-l md:border-[var(--card-border)] md:pl-4">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    state.inbox.length === 0
                      ? 'var(--lime)'
                      : analytics.activeBurnoutPause
                        ? 'var(--text-muted)'
                        : 'var(--coral)',
                }}
              />
              <span>Foco & Consistência</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-main)] whitespace-normal break-words leading-relaxed">
              {analytics.bestHabit && analytics.bestHabit.streak > 0
                ? `Maior sequência ativa: ${analytics.bestHabit.title} (${analytics.bestHabit.streak}d${analytics.activeFreezePause ? ', congelada na pausa' : ''}). `
                : ''}
              {state.inbox.length === 0
                ? 'Caixa de Entrada zerada e sob controle.'
                : `Você tem ${state.inbox.length} ${state.inbox.length === 1 ? 'item' : 'itens'} aguardando triagem na Inbox.`}
            </p>
          </div>
        </div>
      </section>

      {/* Row 4: Quick Inbox Triage + Guided Weekly Review Wizard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Caixa de Entrada */}
        <section aria-labelledby="inbox-heading" className="lg:col-span-5 bento rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--card-border)]">
            <div className="flex items-center gap-2 min-w-0">
              <InboxIcon className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <h2
                id="inbox-heading"
                className="text-base font-semibold tracking-tight text-[var(--text-main)]"
              >
                Caixa de Entrada
              </h2>
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                ({state.inbox.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('notes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              <span>Anotações</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {state.inbox.length === 0 ? (
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="mt-4 w-full rounded-xl border border-dashed border-[var(--card-border)] p-6 text-center hover:border-[var(--accent)] transition-colors"
            >
              <CheckCircle2
                className="h-6 w-6 mx-auto mb-2"
                style={{ color: 'var(--lime)' }}
              />
              <p className="text-sm font-semibold text-[var(--text-main)]">Inbox zerada!</p>
              <p className="text-xs text-[var(--text-muted)] mt-1 whitespace-normal break-words leading-snug">
                Clique aqui ou pressione N / ⌘K para capturar uma nova ideia.
              </p>
            </button>
          ) : (
            <div className="divide-y divide-[var(--card-border)]">
              {state.inbox.map((item) => {
                const pillar = item.pillar
                  ? getResolvedPillarMeta(item.pillar, state.settings.customPillars)
                  : null;
                return (
                  <div key={item.id} className="py-3.5 space-y-2.5">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                        {item.text}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        {pillar ? (
                          <>
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: pillar.hex }}
                            />
                            <span>{pillar.shortLabel}</span>
                          </>
                        ) : (
                          <span>Sem categoria</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => convertInboxToTask(item.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Tarefa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => convertInboxToProject(item.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                      >
                        <FolderPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Projeto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => convertInboxToNote(item.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Nota</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInboxItem(item.id)}
                        aria-label="Descartar item da inbox"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--coral)] hover:border-[var(--coral)]/40 transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Guided Weekly Review Wizard */}
        <section
          aria-labelledby="wizard-heading"
          className="lg:col-span-7 bento rounded-2xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[var(--card-border)]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2
                  id="wizard-heading"
                  className="text-base font-semibold tracking-tight text-[var(--text-main)]"
                >
                  Revisão Semanal Guiada
                </h2>
                <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                  {completedWizardSteps}/4
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                Ritual de 10 minutos para descomprimir e recalibrar a semana
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetWeeklyReview();
                setWizardStep(1);
                showToast('Checklist da revisão reiniciado.');
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>

          {/* 4-Step Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WIZARD_STEPS.map((s) => {
              const isDone = state.weeklyReview[s.key];
              const isActive = wizardStep === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setWizardStep(s.num)}
                  className="rounded-xl border p-2.5 text-left transition-colors"
                  style={{
                    borderColor: isActive
                      ? 'var(--accent)'
                      : isDone
                        ? 'var(--lime)'
                        : 'var(--card-border)',
                    backgroundColor: isActive ? 'var(--accent-tint)' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-mono text-[11px] font-semibold tabular-nums"
                      style={{
                        color: isActive
                          ? 'var(--accent)'
                          : isDone
                            ? 'var(--lime)'
                            : 'var(--text-main)',
                      }}
                    >
                      0{s.num}
                    </span>
                    {isDone && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--lime)' }}
                      />
                    )}
                  </div>
                  <span className="mt-1 block text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Step Body */}
          <div className="pt-3 border-t border-[var(--card-border)] space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Passo {currentStepMeta.num}: {currentStepMeta.title}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                {currentStepMeta.subtitle}
              </p>
            </div>

            {wizardStep === 1 && (
              <div>
                {state.inbox.length === 0 ? (
                  <p className="text-xs font-medium" style={{ color: 'var(--lime)' }}>
                    Sua Caixa de Entrada está limpa (0 itens pendentes). Pronto para avançar!
                  </p>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-relaxed">
                    Você ainda tem{' '}
                    <strong className="font-mono text-[var(--text-main)] tabular-nums">
                      {state.inbox.length}
                    </strong>{' '}
                    {state.inbox.length === 1 ? 'item' : 'itens'} na Caixa de Entrada ao lado.
                    Converta cada item em Tarefa, Projeto, Nota ou descarte.
                  </p>
                )}
              </div>
            )}

            {wizardStep === 2 && (
              <div className="max-h-60 overflow-y-auto pr-1">
                {pendingTasks.length === 0 ? (
                  <p className="text-xs font-medium" style={{ color: 'var(--lime)' }}>
                    Nenhuma tarefa pendente acumulada.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                    {pendingTasks.map((task) => {
                      const pillar = getResolvedPillarMeta(
                        task.pillar,
                        state.settings.customPillars
                      );
                      return (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-xs sm:text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                              {task.title}
                            </p>
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: pillar.hex }}
                              />
                              <span>{pillar.shortLabel}</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!task.isTodayTop3 && (
                              <button
                                type="button"
                                onClick={() => promoteTaskToToday(task.id)}
                                title="Promover para Top 3 de Hoje"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                              >
                                <ArrowUpRight className="h-3 w-3" />
                                <span>Hoje</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => archiveTask(task.id)}
                              title="Arquivar tarefa"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {wizardStep === 3 && (
              <div>
                {focusProjects.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Nenhum projeto na coluna Em Foco. Ative até 3 na aba Projetos.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                    {focusProjects.map((proj) => (
                      <div key={proj.id} className="py-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug flex-1 min-w-0">
                            {proj.title}
                          </span>
                          <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums shrink-0">
                            {proj.progress}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={proj.progress}
                          onChange={(e) =>
                            updateProject(proj.id, { progress: Number(e.target.value) })
                          }
                          aria-label={`Progresso de ${proj.title}`}
                          className="w-full accent-[var(--accent)] cursor-pointer"
                        />
                        <div>
                          <FieldLabel>Próximo Passo Concreto</FieldLabel>
                          <TactileInput
                            type="text"
                            value={proj.nextAction}
                            onChange={(e) =>
                              updateProject(proj.id, { nextAction: e.target.value })
                            }
                            className="py-2 text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {wizardStep === 4 && (
              <form onSubmit={handleAddNextWeekPriority} className="space-y-3">
                <TactileInput
                  type="text"
                  value={nextWeekTitle}
                  onChange={(e) => setNextWeekTitle(e.target.value)}
                  placeholder="Nova prioridade-chave para a próxima semana..."
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PillarSelector
                    value={nextWeekPillar}
                    onChange={(p) => {
                      if (p) setNextWeekPillar(p);
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!nextWeekTitle.trim()}
                    className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 transition-opacity"
                  >
                    + Adicionar
                  </button>
                </div>
              </form>
            )}

            {/* Wizard Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)]">
              <button
                type="button"
                onClick={() =>
                  updateWeeklyReview({
                    [currentStepMeta.key]: !state.weeklyReview[currentStepMeta.key],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border"
                style={
                  state.weeklyReview[currentStepMeta.key]
                    ? {
                        borderColor: 'var(--lime)',
                        color: 'var(--lime)',
                        backgroundColor: 'transparent',
                      }
                    : {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--accent)',
                        color: '#ffffff',
                      }
                }
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {state.weeklyReview[currentStepMeta.key]
                    ? 'Etapa concluída'
                    : 'Marcar etapa concluída'}
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={wizardStep === 1}
                  onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-main)] hover:border-[var(--card-hover)] disabled:opacity-30 transition-colors"
                  aria-label="Passo anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={wizardStep === 4}
                  onClick={() => setWizardStep((s) => Math.min(4, s + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-main)] hover:border-[var(--card-hover)] disabled:opacity-30 transition-colors"
                  aria-label="Próximo passo"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 5: Life OS Pulse + Portability & System */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pulso do Life OS */}
        <section
          aria-labelledby="lifeos-pulse-heading"
          className="lg:col-span-7 bento rounded-2xl p-5 space-y-4"
        >
          <div>
            <h2
              id="lifeos-pulse-heading"
              className="text-base font-semibold tracking-tight text-[var(--text-main)]"
            >
              Pulso do Life OS
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
              Check-in rápido dos hábitos de hoje e atalhos para o horizonte estratégico
            </p>
          </div>

          {/* 3 Compact Module Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigateTo('habits')}
              className="rounded-xl border border-[var(--card-border)] p-3 text-left hover:border-[var(--accent)] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Hábitos</span>
                <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {todayHabits.filter((h) => h.completedDates.includes(todayKey)).length}/
                {todayHabits.length}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">concluídos hoje</p>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('routines')}
              className="rounded-xl border border-[var(--card-border)] p-3 text-left hover:border-[var(--accent)] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Rotinas</span>
                <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {state.routineFlows.length}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">fluxos ativos</p>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('goals')}
              className="rounded-xl border border-[var(--card-border)] p-3 text-left hover:border-[var(--accent)] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Metas Ativas</span>
                <Target className="h-3.5 w-3.5" style={{ color: 'var(--lime)' }} />
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {activeGoalsSummary.avgProgress}%
              </p>
              <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {activeGoalsSummary.count}{' '}
                {activeGoalsSummary.count === 1 ? 'meta' : 'metas'}
              </p>
            </button>
          </div>

          {/* Today's Habits Quick Check-in (hairline-divided list) */}
          <div className="space-y-2 pt-3 border-t border-[var(--card-border)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Check-in Rápido de Hábitos (Hoje)
              </h3>
              <button
                type="button"
                onClick={() => navigateTo('habits')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <span>Gerenciar</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayHabits.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                Nenhum hábito programado para hoje.
              </p>
            ) : (
              <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                {todayHabits.map((habit) => {
                  const done = habit.completedDates.includes(todayKey);
                  const streak = getHabitCurrentStreak(habit, todayKey, state.vacation_periods);
                  const pillar = getResolvedPillarMeta(
                    habit.pillarId,
                    state.settings.customPillars
                  );
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, todayKey)}
                      className="w-full flex items-center gap-3 py-2.5 text-left hover:opacity-90 transition-opacity"
                    >
                      <span
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                        style={
                          done
                            ? {
                                backgroundColor: 'var(--lime)',
                                borderColor: 'var(--lime)',
                                color: '#050507',
                              }
                            : { borderColor: 'var(--card-hover)' }
                        }
                      >
                        {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-xs sm:text-sm font-medium whitespace-normal break-words leading-snug ${
                          done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                        }`}
                      >
                        {habit.title}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] shrink-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: pillar.hex }}
                        />
                        <span className="hidden sm:inline">{pillar.shortLabel}</span>
                      </span>
                      {streak > 0 && (
                        <span
                          className="font-mono text-[11px] font-semibold tabular-nums shrink-0"
                          style={{ color: 'var(--lime)' }}
                        >
                          {streak}d
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigateTo('year')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Abrir Seu Ano</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('routines')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
            >
              <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Rotinas de Fluxo</span>
            </button>
          </div>
        </section>

        {/* Portabilidade & Sistema */}
        <section
          aria-labelledby="settings-heading"
          className="lg:col-span-5 bento rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <h2
              id="settings-heading"
              className="text-base font-semibold tracking-tight text-[var(--text-main)]"
            >
              Portabilidade & Sistema
            </h2>
          </div>

          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-relaxed">
            Exporte um backup rápido ao concluir sua revisão semanal ou acesse as páginas dedicadas
            de Perfil e Configurações.
          </p>

          <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
            <button
              type="button"
              onClick={exportBackupJson}
              className="w-full flex items-center justify-between gap-2 py-3 text-left text-xs font-semibold text-[var(--text-main)] hover:text-[var(--accent)] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Download className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <span className="whitespace-normal break-words leading-snug">
                  Exportar Backup (.json)
                </span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setIcsExportOpen(true)}
              className="w-full flex items-center justify-between gap-2 py-3 text-left text-xs font-semibold text-[var(--accent)] hover:opacity-85 transition-opacity"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Calendar className="h-4 w-4 shrink-0" />
                <span className="whitespace-normal break-words leading-snug">
                  Exportar para Google Calendar (.ics)
                </span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('settings')}
              className="w-full flex items-center justify-between gap-3 py-3 text-left hover:opacity-90 transition-opacity"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <Settings className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Abrir Configurações
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                    Tema, pilares, capacidade, notificações, nuvem e reset
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="w-full flex items-center justify-between gap-3 py-3 text-left hover:opacity-90 transition-opacity"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <User className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-main)]">Meu Perfil</p>
                  <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                    Identidade, avatar, mantra e estatísticas acumuladas
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            </button>
          </div>
        </section>
      </div>
        </>
      )}

      {/* Modals */}
      <ReportExportModal open={reportModalOpen} onClose={() => setReportModalOpen(false)} />
      <TaskEditModal
        open={prioritizePillar !== null}
        onClose={() => setPrioritizePillar(null)}
        task={null}
        defaultPillar={prioritizePillar ?? 'focus'}
      />
    </div>
  );
};
