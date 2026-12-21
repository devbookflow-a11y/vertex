import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Flame,
  Plus,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  PillarId,
  formatHoursMinutes,
  getResolvedPillarList,
  getTaskCompletionDates,
  getTaskEffectiveDateKey,
  getTimeBlockDurationMinutes,
  getTodayDateKey,
  isHabitScheduledOnDay,
  isRecurringTask,
  parseDateKey,
  toDateKey,
} from '../types/planner';
import { TaskEditModal } from './TaskEditModal';
import { ObsidianKpiCard } from './ui/ObsidianKpiCard';

type MetricsPeriod = 'this_week' | 'last_week' | 'this_month';

const PERIOD_OPTIONS: { id: MetricsPeriod; label: string }[] = [
  { id: 'this_week', label: 'Esta Semana' },
  { id: 'last_week', label: 'Semana Passada' },
  { id: 'this_month', label: 'Este Mês' },
];

const WEEK_MON_SUN = [
  { dow: 1, short: 'Seg' },
  { dow: 2, short: 'Ter' },
  { dow: 3, short: 'Qua' },
  { dow: 4, short: 'Qui' },
  { dow: 5, short: 'Sex' },
  { dow: 6, short: 'Sáb' },
  { dow: 0, short: 'Dom' },
] as const;

function getPeriodRange(period: MetricsPeriod, todayKey: string) {
  const today = parseDateKey(todayKey);
  const mondayOffset = (today.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const currentMonday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - mondayOffset,
    12,
    0,
    0
  );

  if (period === 'this_week') {
    const sunday = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() + 6,
      12,
      0,
      0
    );
    return {
      startKey: toDateKey(currentMonday),
      endKey: toDateKey(sunday),
      heatmapMonday: currentMonday,
      heatmapTitle: 'Ritmo da Semana (Seg–Dom)',
    };
  }

  if (period === 'last_week') {
    const prevMonday = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() - 7,
      12,
      0,
      0
    );
    const prevSunday = new Date(
      prevMonday.getFullYear(),
      prevMonday.getMonth(),
      prevMonday.getDate() + 6,
      12,
      0,
      0
    );
    return {
      startKey: toDateKey(prevMonday),
      endKey: toDateKey(prevSunday),
      heatmapMonday: prevMonday,
      heatmapTitle: 'Ritmo da Semana Passada',
    };
  }

  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0);
  const lastOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12, 0, 0);
  return {
    startKey: toDateKey(firstOfMonth),
    endKey: toDateKey(lastOfMonth),
    heatmapMonday: currentMonday,
    heatmapTitle: 'Ritmo da Semana Atual (Seg–Dom)',
  };
}

function isInRange(dateKey: string | null | undefined, startKey: string, endKey: string): boolean {
  if (!dateKey) return false;
  return dateKey >= startKey && dateKey <= endKey;
}

export const BalanceMetricsPanel: React.FC = () => {
  const { state, navigateTo } = usePlanner();
  const [period, setPeriod] = useState<MetricsPeriod>('this_week');
  const [prioritizePillar, setPrioritizePillar] = useState<PillarId | null>(null);
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
  const [hoveredPillarId, setHoveredPillarId] = useState<PillarId | null>(null);

  const todayKey = getTodayDateKey();

  const metrics = useMemo(() => {
    const { startKey, endKey, heatmapMonday, heatmapTitle } = getPeriodRange(period, todayKey);
    const todayInsidePeriod = isInRange(todayKey, startKey, endKey);

    const activeTasks = state.tasks.filter((t) => !t.archived);
    const getDoneCountInPeriod = (t: (typeof activeTasks)[number]) =>
      getTaskCompletionDates(t).filter((d) => isInRange(d, startKey, endKey)).length;

    const tasksInPeriod = activeTasks.filter((t) => {
      if (getDoneCountInPeriod(t) > 0) return true;
      const effectiveKey = t.completed
        ? (t.completedAt ?? getTaskEffectiveDateKey(t) ?? t.createdAt.slice(0, 10))
        : getTaskEffectiveDateKey(t);
      return isInRange(effectiveKey, startKey, endKey);
    });

    const completedTasksInPeriod = tasksInPeriod.filter((t) => getDoneCountInPeriod(t) > 0);
    const pendingFocusInPeriod = tasksInPeriod.filter(
      (t) => getDoneCountInPeriod(t) === 0 && t.isTodayTop3
    );
    const pendingOtherInPeriod = tasksInPeriod.filter(
      (t) => getDoneCountInPeriod(t) === 0 && !t.isTodayTop3
    );

    // KPI 1: Top 3 completion rate
    const top3InPeriod = tasksInPeriod.filter((t) => t.isTodayTop3);
    const top3DoneCount = top3InPeriod.filter((t) => getDoneCountInPeriod(t) > 0).length;
    const top3TotalCount = top3InPeriod.length;
    const top3Rate =
      top3TotalCount > 0 ? Math.round((top3DoneCount / top3TotalCount) * 100) : null;

    // KPI 2: Executed vs Allocated Hours (integrates real Pomodoro focusedMinutes & recurring executions)
    const getExecutedMinutesForTask = (t: (typeof activeTasks)[number]) => {
      const doneCount = getDoneCountInPeriod(t);
      if (doneCount === 0) return 0;
      const baseMinutes = isRecurringTask(t)
        ? doneCount * (t.durationMinutes || 0)
        : t.durationMinutes || 0;
      return Math.max(baseMinutes, t.focusedMinutes || 0);
    };

    const completedTaskMinutes = completedTasksInPeriod.reduce(
      (sum, t) => sum + getExecutedMinutesForTask(t),
      0
    );
    const inProgressFocusedMinutes = tasksInPeriod
      .filter((t) => getDoneCountInPeriod(t) === 0 && (t.focusedMinutes ?? 0) > 0)
      .reduce((sum, t) => sum + (t.focusedMinutes || 0), 0);
    const totalPomodoroMinutes = tasksInPeriod.reduce(
      (sum, t) => sum + (t.focusedMinutes || 0),
      0
    );
    const allocatedTaskMinutes = tasksInPeriod.reduce(
      (sum, t) => sum + (t.durationMinutes || 0),
      0
    );

    let completedBlockMinutes = 0;
    const completedBlockMinutesByPillar: Record<PillarId, number> = {
      focus: 0,
      school: 0,
      dev: 0,
      academic: 0,
      personal: 0,
    };

    let dailyAllocatedBlockMinutes = 0;
    for (const block of state.timeBlocks) {
      const dur = getTimeBlockDurationMinutes(block.startTime, block.endTime);
      dailyAllocatedBlockMinutes += dur;
      const datesInPeriod = (block.completedDates ?? []).filter((d) =>
        isInRange(d, startKey, endKey)
      );
      if (datesInPeriod.length > 0) {
        const blockTotal = dur * datesInPeriod.length;
        completedBlockMinutes += blockTotal;
        completedBlockMinutesByPillar[block.pillar] += blockTotal;
      }
    }

    const totalExecutedMinutes =
      completedTaskMinutes + inProgressFocusedMinutes + completedBlockMinutes;
    const totalAllocatedMinutes =
      allocatedTaskMinutes + (todayInsidePeriod ? dailyAllocatedBlockMinutes : 0);

    // KPI 3: Inbox Health
    const inboxCount = state.inbox.length;
    const inboxLabel =
      inboxCount === 0 ? 'Limpa' : inboxCount <= 5 ? 'Atenção · triar' : 'Triar agora';

    // Pillar Balance Breakdown (5 Pillars)
    const rawPillars = getResolvedPillarList(state.settings.customPillars).map((pillar) => {
      const doneForPillar = completedTasksInPeriod.filter((t) => t.pillar === pillar.id);
      const completedCount = doneForPillar.reduce(
        (sum, t) => sum + getDoneCountInPeriod(t),
        0
      );
      const taskMinutes = doneForPillar.reduce(
        (sum, t) => sum + getExecutedMinutesForTask(t),
        0
      );
      const activeFocusForPillar = tasksInPeriod
        .filter(
          (t) =>
            getDoneCountInPeriod(t) === 0 &&
            t.pillar === pillar.id &&
            (t.focusedMinutes ?? 0) > 0
        )
        .reduce((sum, t) => sum + (t.focusedMinutes || 0), 0);
      const investedMinutes =
        taskMinutes + activeFocusForPillar + completedBlockMinutesByPillar[pillar.id];
      return {
        pillar,
        completedCount,
        investedMinutes,
      };
    });

    const totalCompletedTasks = rawPillars.reduce((s, p) => s + p.completedCount, 0);
    const totalInvestedMinutes = rawPillars.reduce((s, p) => s + p.investedMinutes, 0);
    const hasActivity = totalCompletedTasks > 0 || totalInvestedMinutes > 0;

    const pillarRows = rawPillars.map((row) => {
      const share =
        totalInvestedMinutes > 0
          ? Math.round((row.investedMinutes / totalInvestedMinutes) * 100)
          : totalCompletedTasks > 0
            ? Math.round((row.completedCount / totalCompletedTasks) * 100)
            : 0;
      return {
        ...row,
        sharePct: share,
      };
    });

    const blindSpotPillars = hasActivity
      ? pillarRows.filter((r) => r.completedCount === 0 && r.investedMinutes === 0)
      : [];

    // 7-Day Vertical Bar Chart & Habit Consistency (Mon -> Sun)
    let weekScheduledTotal = 0;
    let weekDoneTotal = 0;
    let activeDaysCount = 0;

    const routineDays = WEEK_MON_SUN.map((dayInfo, idx) => {
      const d = new Date(
        heatmapMonday.getFullYear(),
        heatmapMonday.getMonth(),
        heatmapMonday.getDate() + idx,
        12,
        0,
        0
      );
      const key = toDateKey(d);
      const scheduled = state.habits.filter((h) => isHabitScheduledOnDay(h, dayInfo.dow));
      const doneHabits = scheduled.filter((h) => h.completedDates.includes(key)).length;
      const totalHabits = scheduled.length;

      const doneTasksOnDay = activeTasks.filter((t) =>
        getTaskCompletionDates(t).includes(key)
      ).length;

      const score = doneHabits + doneTasksOnDay;
      const ratio = totalHabits > 0 ? doneHabits / totalHabits : 0;

      if (key <= todayKey && totalHabits > 0) {
        weekScheduledTotal += totalHabits;
        weekDoneTotal += doneHabits;
        if (doneHabits > 0 || doneTasksOnDay > 0) activeDaysCount += 1;
      }

      return {
        key,
        short: dayInfo.short,
        doneHabits,
        totalHabits,
        doneTasksOnDay,
        score,
        ratio,
        isToday: key === todayKey,
        isFuture: key > todayKey,
      };
    });

    const maxDayScore = Math.max(
      1,
      ...routineDays.map((d) => Math.max(d.score, d.totalHabits))
    );

    const routineAdherencePct =
      weekScheduledTotal > 0 ? Math.round((weekDoneTotal / weekScheduledTotal) * 100) : 0;

    // Donut Ring Distribution (3 signature accents: #8FD84A Concluído, #8057E3 Foco, #F9D354 Pendente)
    const donutTotal = tasksInPeriod.length;
    const donutCompleted = completedTasksInPeriod.length;
    const donutFocus = pendingFocusInPeriod.length;
    const donutPending = pendingOtherInPeriod.length;

    return {
      top3DoneCount,
      top3TotalCount,
      top3Rate,
      totalExecutedMinutes,
      totalAllocatedMinutes,
      totalPomodoroMinutes,
      inboxCount,
      inboxLabel,
      pillarRows,
      hasActivity,
      blindSpotPillars,
      routineDays,
      maxDayScore,
      routineAdherencePct,
      activeDaysCount,
      heatmapTitle,
      donutTotal,
      donutCompleted,
      donutFocus,
      donutPending,
    };
  }, [
    state.tasks,
    state.timeBlocks,
    state.habits,
    state.inbox.length,
    state.settings.customPillars,
    period,
    todayKey,
  ]);

  const primaryBlindSpot = metrics.blindSpotPillars[0]?.pillar ?? null;

  // SVG Donut Geometry (r = 52, circumference ≈ 326.73)
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(metrics.donutTotal, 1);
  const completedArc = (metrics.donutCompleted / safeTotal) * circumference;
  const focusArc = (metrics.donutFocus / safeTotal) * circumference;
  const pendingArc = (metrics.donutPending / safeTotal) * circumference;

  return (
    <section aria-labelledby="balance-metrics-heading" className="space-y-4">
      {/* Header + Dark Pill Period Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
            <Activity className="h-4 w-4" />
          </span>
          <div>
            <h2
              id="balance-metrics-heading"
              className="text-sm sm:text-base font-semibold tracking-tight text-foreground"
            >
              Balanço & Métricas
            </h2>
            <p className="text-xs text-muted-foreground">
              Visão executiva calculada automaticamente das suas entregas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-secondary p-1 border border-input w-full sm:w-auto">
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`flex-1 sm:flex-initial rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-card text-foreground border border-border shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* A. 3 Obsidian KPI Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ObsidianKpiCard
          label="Taxa Top 3"
          value={metrics.top3Rate !== null ? `${metrics.top3Rate}%` : '—'}
          trendText={`${metrics.top3DoneCount}/${metrics.top3TotalCount} prioridades concluídas`}
          trendTone={
            metrics.top3Rate !== null && metrics.top3Rate >= 50 ? 'positive' : 'warning'
          }
          onAction={() => navigateTo('planning', 'today')}
          actionLabel="Ir para Top 3 de Hoje"
        />

        <ObsidianKpiCard
          label="Horas de Foco"
          value={formatHoursMinutes(metrics.totalExecutedMinutes)}
          trendText={
            metrics.totalPomodoroMinutes > 0
              ? `${formatHoursMinutes(metrics.totalPomodoroMinutes)} via Modo Foco`
              : metrics.totalAllocatedMinutes > 0
                ? `de ${formatHoursMinutes(metrics.totalAllocatedMinutes)} alocadas`
                : 'Registre blocos ou entregas'
          }
          trendTone={metrics.totalExecutedMinutes > 0 ? 'positive' : 'warning'}
          onAction={() => navigateTo('planning', 'week')}
          actionLabel="Ver semana de foco"
        />

        <ObsidianKpiCard
          label="Caixa de Entrada"
          value={metrics.inboxCount}
          trendText={
            metrics.inboxCount === 0
              ? 'Inbox limpa · zero pendências'
              : `${metrics.inboxLabel} (${metrics.inboxCount})`
          }
          trendTone={metrics.inboxCount === 0 ? 'positive' : 'warning'}
          onAction={() => navigateTo('notes')}
          actionLabel="Abrir Inbox"
        />
      </div>

      {/* B + C: Obsidian Charts Row (Vertical Gradient Bars + 3-Accent Donut Ring) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* B. Vertical Bar Chart with Electric Purple Gradient & Dark Tooltip */}
        <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Consistência & Ritmo</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">{metrics.heatmapTitle}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-secondary border border-input px-2.5 py-1 text-xs font-semibold text-success tabular-nums shrink-0">
              <Flame className="h-3.5 w-3.5" />
              <span>{metrics.routineAdherencePct}%</span>
            </div>
          </div>

          {/* 7-Day Vertical Gradient Bars */}
          <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-4 pb-1 items-end h-[176px]">
            {metrics.routineDays.map((day) => {
              const barPct = day.isFuture
                ? 0
                : Math.min(100, Math.round((day.score / metrics.maxDayScore) * 100));
              const isHovered = hoveredDayKey === day.key;

              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDayKey(day.key)}
                  onMouseLeave={() => setHoveredDayKey(null)}
                  onClick={() => setHoveredDayKey((prev) => (prev === day.key ? null : day.key))}
                  className="relative flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
                >
                  {/* Floating Obsidian Dark Tooltip */}
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 w-max max-w-[160px] rounded-xl border border-input bg-popover px-2.5 py-2 text-[11px] text-popover-foreground shadow-xl pointer-events-none animate-fade-in">
                      <p className="font-semibold text-foreground">{day.short}</p>
                      <p className="text-muted-foreground tabular-nums mt-0.5">
                        Hábitos: <span className="text-success font-semibold">{day.doneHabits}/{day.totalHabits}</span>
                      </p>
                      <p className="text-muted-foreground tabular-nums">
                        Entregas: <span className="text-primary font-semibold">{day.doneTasksOnDay}</span>
                      </p>
                    </div>
                  )}

                  {/* Vertical Track + Purple Gradient Fill */}
                  <div
                    className={`relative w-full max-w-[36px] flex-1 rounded-t-xl rounded-b-md bg-secondary/80 border overflow-hidden flex items-end transition-colors ${
                      day.isToday
                        ? 'border-primary/50'
                        : isHovered
                          ? 'border-input'
                          : 'border-border/60'
                    }`}
                  >
                    {!day.isFuture && barPct > 0 && (
                      <div
                        className="w-full rounded-t-lg obsidian-bar-vertical transition-all duration-500 ease-out group-hover:brightness-110"
                        style={{ height: `${Math.max(barPct, 12)}%` }}
                      />
                    )}
                    {day.isFuture && (
                      <div className="w-full h-full border border-dashed border-border/50 rounded-t-xl rounded-b-md" />
                    )}
                  </div>

                  {/* Weekday Label */}
                  <div className="flex flex-col items-center leading-tight">
                    <span
                      className={`text-[11px] font-medium ${
                        day.isToday ? 'text-primary font-semibold' : 'text-muted-foreground'
                      }`}
                    >
                      {day.short}
                    </span>
                    <span className="text-[10px] text-muted-foreground/80 tabular-nums mt-0.5">
                      {day.isFuture ? '—' : `${day.doneHabits}/${day.totalHabits}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border text-[11px] text-muted-foreground tabular-nums">
            <span>
              {metrics.activeDaysCount}{' '}
              {metrics.activeDaysCount === 1 ? 'dia ativo' : 'dias ativos'} na semana
            </span>
            <span className="text-muted-foreground/80">Passe o mouse ou toque nas barras</span>
          </div>
        </div>

        {/* C. Circular Progress Ring / Donut combining #8FD84A, #8057E3, #F9D354 */}
        <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Status das Entregas</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Distribuição no período selecionado
              </p>
            </div>
            <span className="rounded-lg bg-secondary border border-input px-2 py-1 text-[11px] font-medium text-muted-foreground tabular-nums">
              {metrics.donutTotal} itens
            </span>
          </div>

          {/* Donut Ring SVG */}
          <div className="flex items-center justify-center py-1">
            <div className="relative flex items-center justify-center h-[144px] w-[144px]">
              <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90" aria-hidden="true">
                {/* Base Ring Track */}
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-secondary"
                  strokeWidth="12"
                />
                {metrics.donutTotal > 0 && (
                  <>
                    {/* Segment 1: Concluído (#8FD84A / var(--success)) */}
                    {metrics.donutCompleted > 0 && (
                      <circle
                        cx="66"
                        cy="66"
                        r={radius}
                        fill="none"
                        stroke="var(--success)"
                        strokeWidth="12"
                        strokeDasharray={`${Math.max(completedArc - 2, 2)} ${circumference}`}
                        strokeDashoffset={0}
                        strokeLinecap="round"
                        className="transition-all duration-500 ease-out"
                      />
                    )}
                    {/* Segment 2: Foco / Top 3 (#8057E3 / var(--primary)) */}
                    {metrics.donutFocus > 0 && (
                      <circle
                        cx="66"
                        cy="66"
                        r={radius}
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="12"
                        strokeDasharray={`${Math.max(focusArc - 2, 2)} ${circumference}`}
                        strokeDashoffset={-completedArc}
                        strokeLinecap="round"
                        className="transition-all duration-500 ease-out"
                      />
                    )}
                    {/* Segment 3: Pendente / Atenção (#F9D354 / var(--warning)) */}
                    {metrics.donutPending > 0 && (
                      <circle
                        cx="66"
                        cy="66"
                        r={radius}
                        fill="none"
                        stroke="var(--warning)"
                        strokeWidth="12"
                        strokeDasharray={`${Math.max(pendingArc - 2, 2)} ${circumference}`}
                        strokeDashoffset={-(completedArc + focusArc)}
                        strokeLinecap="round"
                        className="transition-all duration-500 ease-out"
                      />
                    )}
                  </>
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground tabular-nums leading-none">
                  {metrics.donutTotal}
                </span>
                <span className="text-[11px] text-muted-foreground mt-1">total</span>
              </div>
            </div>
          </div>

          {/* 3-Accent Legend Rows */}
          <div className="space-y-2 pt-2 border-t border-border">
            {[
              {
                label: 'Concluídas',
                count: metrics.donutCompleted,
                dotClass: 'bg-success',
                textClass: 'text-success',
              },
              {
                label: 'Em Foco (Top 3)',
                count: metrics.donutFocus,
                dotClass: 'bg-primary',
                textClass: 'text-primary',
              },
              {
                label: 'Pendentes',
                count: metrics.donutPending,
                dotClass: 'bg-warning',
                textClass: 'text-warning',
              },
            ].map((seg) => {
              const pct =
                metrics.donutTotal > 0 ? Math.round((seg.count / metrics.donutTotal) * 100) : 0;
              return (
                <div
                  key={seg.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${seg.dotClass}`} />
                    <span>{seg.label}</span>
                  </span>
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <span className="font-semibold text-foreground">{seg.count}</span>
                    <span className={`text-[11px] font-medium min-w-[34px] text-right ${seg.textClass}`}>
                      {pct}%
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* D. Equilíbrio por Pilar (Horizontal Bars + Interactive Dark Tooltip + Blind Spot) */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Equilíbrio por Pilar</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Distribuição do tempo e entregas concluídas nas 5 frentes
            </p>
          </div>
          {metrics.hasActivity && (
            <span className="rounded-lg bg-secondary border border-input px-2.5 py-1 text-[11px] font-medium text-foreground tabular-nums">
              {formatHoursMinutes(metrics.totalExecutedMinutes)} no total
            </span>
          )}
        </div>

        {!metrics.hasActivity ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center">
            <p className="text-xs font-medium text-foreground">
              Sem entregas concluídas neste período ainda
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Conclua suas primeiras tarefas ou blocos de tempo para visualizar o equilíbrio entre
              seus pilares.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {metrics.pillarRows.map(({ pillar, completedCount, investedMinutes, sharePct }) => {
              const isZero = completedCount === 0 && investedMinutes === 0;
              const isHovered = hoveredPillarId === pillar.id;
              return (
                <div
                  key={pillar.id}
                  onMouseEnter={() => setHoveredPillarId(pillar.id)}
                  onMouseLeave={() => setHoveredPillarId(null)}
                  className="relative space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${pillar.dotClass} ${
                          isZero ? 'opacity-40' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`font-medium truncate ${
                          isZero ? 'text-muted-foreground' : 'text-foreground'
                        }`}
                      >
                        <span className="sm:hidden">{pillar.shortLabel}</span>
                        <span className="hidden sm:inline">{pillar.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                      <span>
                        {completedCount} {completedCount === 1 ? 'tarefa' : 'tarefas'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatHoursMinutes(investedMinutes)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-foreground min-w-[34px] text-right">
                        {sharePct}%
                      </span>
                    </div>
                  </div>

                  {/* Sleek Horizontal Bar */}
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${
                        pillar.id === 'focus' ? 'obsidian-progress-fill' : ''
                      }`}
                      style={{
                        width: `${sharePct > 0 ? Math.max(sharePct, 3) : 0}%`,
                        ...(pillar.id !== 'focus' ? { backgroundColor: pillar.hex } : {}),
                      }}
                    />
                  </div>

                  {isHovered && !isZero && (
                    <div className="hidden sm:block absolute right-0 -top-1 -translate-y-full z-20 rounded-xl border border-input bg-popover px-2.5 py-1.5 text-[11px] text-popover-foreground shadow-xl pointer-events-none">
                      <span className="font-semibold text-foreground">{pillar.shortLabel}:</span>{' '}
                      <span className="tabular-nums text-muted-foreground">
                        {completedCount} entregas · {formatHoursMinutes(investedMinutes)} ({sharePct}%)
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Smart Blind-Spot Insight Banner */}
        {primaryBlindSpot && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-3">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertCircle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-snug">
                <strong className="text-warning">Ponto de atenção:</strong> O pilar{' '}
                <strong>{primaryBlindSpot.label}</strong>
                {metrics.blindSpotPillars.length > 1
                  ? ` (e +${metrics.blindSpotPillars.length - 1})`
                  : ''}{' '}
                ainda não teve avanços registrados neste período.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrioritizePillar(primaryBlindSpot.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-card border border-warning/40 px-2.5 py-1.5 text-xs font-medium text-warning hover:border-warning transition-colors whitespace-nowrap shrink-0 min-h-[32px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Priorizar agora</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Action Modal triggered by "+ Priorizar agora" on blind-spot pillar */}
      <TaskEditModal
        open={prioritizePillar !== null}
        onClose={() => setPrioritizePillar(null)}
        task={null}
        defaultPillar={prioritizePillar ?? 'focus'}
      />
    </section>
  );
};
