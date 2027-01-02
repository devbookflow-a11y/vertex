import React, { useMemo, useState } from 'react';
import { Flame, CalendarDays } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  formatDateKeyShortPT,
  getTaskCompletionDates,
  getTodayDateKey,
  isDateInPause,
  parseDateKey,
  toDateKey,
} from '../types/planner';

interface ConsistencyHeatmapProps {
  year?: number;
  compact?: boolean;
  title?: string;
  subtitle?: string;
}

interface DayActivity {
  dateKey: string;
  inRange: boolean;
  isToday: boolean;
  isFuture: boolean;
  tasks: number;
  habits: number;
  challenges: number;
  workouts: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
  pausedTitle?: string;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function computeLevel(total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0) return 0;
  if (total === 1) return 1;
  if (total <= 3) return 2;
  if (total <= 5) return 3;
  return 4;
}

function getLevelStyle(level: 0 | 1 | 2 | 3 | 4, isFuture: boolean): React.CSSProperties | undefined {
  if (isFuture || level === 0) return undefined;
  const opacityMap: Record<1 | 2 | 3 | 4, number> = {
    1: 0.28,
    2: 0.52,
    3: 0.78,
    4: 1,
  };
  return {
    backgroundColor: 'var(--accent)',
    opacity: opacityMap[level],
  };
}

function formatActivityBreakdown(day: DayActivity): string {
  const parts: string[] = [];
  if (day.tasks > 0) parts.push(`${day.tasks} ${day.tasks === 1 ? 'tarefa' : 'tarefas'}`);
  if (day.habits > 0) parts.push(`${day.habits} ${day.habits === 1 ? 'hábito' : 'hábitos'}`);
  if (day.challenges > 0)
    parts.push(`${day.challenges} ${day.challenges === 1 ? 'desafio' : 'desafios'}`);
  if (day.workouts > 0) parts.push(`${day.workouts} ${day.workouts === 1 ? 'treino' : 'treinos'}`);

  if (parts.length === 0) {
    if (day.pausedTitle) {
      return `Modo Pausa (${day.pausedTitle}) • streak preservado`;
    }
    return 'Sem registros neste dia';
  }
  return day.pausedTitle ? `${parts.join(' • ')} • Pausa (${day.pausedTitle})` : parts.join(' • ');
}

export const ConsistencyHeatmap: React.FC<ConsistencyHeatmapProps> = ({
  year,
  compact = false,
  title,
  subtitle,
}) => {
  const { state } = usePlanner();
  const todayKey = getTodayDateKey();
  const resolvedYear = year ?? parseDateKey(todayKey).getFullYear();

  const [selectedDay, setSelectedDay] = useState<DayActivity | null>(null);

  const heatmapData = useMemo(() => {
    const countsByDate = new Map<
      string,
      { tasks: number; habits: number; challenges: number; workouts: number }
    >();

    const bump = (
      dateKey: string | undefined | null,
      field: 'tasks' | 'habits' | 'challenges' | 'workouts'
    ) => {
      if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const entry = countsByDate.get(dateKey) ?? {
        tasks: 0,
        habits: 0,
        challenges: 0,
        workouts: 0,
      };
      entry[field] += 1;
      countsByDate.set(dateKey, entry);
    };

    for (const task of state.tasks) {
      if (task.archived) continue;
      for (const dateKey of getTaskCompletionDates(task)) {
        bump(dateKey, 'tasks');
      }
    }

    for (const habit of state.habits) {
      for (const dateKey of habit.completedDates) {
        bump(dateKey, 'habits');
      }
    }

    for (const challenge of state.challenges) {
      for (const dateKey of challenge.completedDates) {
        bump(dateKey, 'challenges');
      }
    }

    const workoutDateSet = new Set<string>();
    for (const wDay of state.workoutPlan) {
      for (const dateKey of wDay.completedDates) {
        workoutDateSet.add(dateKey);
      }
    }
    for (const log of state.workoutLogs) {
      workoutDateSet.add(log.date);
    }
    for (const dateKey of workoutDateSet) {
      bump(dateKey, 'workouts');
    }

    let rangeStart: Date;
    let rangeEnd: Date;

    if (compact) {
      const todayDate = parseDateKey(todayKey);
      const endOffsetToSat = 6 - todayDate.getDay();
      rangeEnd = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth(),
        todayDate.getDate() + endOffsetToSat,
        12,
        0,
        0
      );
      rangeStart = new Date(
        rangeEnd.getFullYear(),
        rangeEnd.getMonth(),
        rangeEnd.getDate() - 24 * 7 + 1,
        12,
        0,
        0
      );
    } else {
      rangeStart = new Date(resolvedYear, 0, 1, 12, 0, 0);
      rangeEnd = new Date(resolvedYear, 11, 31, 12, 0, 0);
    }

    const gridStart = new Date(
      rangeStart.getFullYear(),
      rangeStart.getMonth(),
      rangeStart.getDate() - rangeStart.getDay(),
      12,
      0,
      0
    );

    const gridEnd = new Date(
      rangeEnd.getFullYear(),
      rangeEnd.getMonth(),
      rangeEnd.getDate() + (6 - rangeEnd.getDay()),
      12,
      0,
      0
    );

    const startKey = toDateKey(rangeStart);
    const endKey = toDateKey(rangeEnd);

    const weeks: DayActivity[][] = [];
    const monthLabels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;

    let totalActions = 0;
    let activeDays = 0;
    let currentStreak = 0;
    let bestStreak = 0;

    const cursor = new Date(gridStart.getTime());
    let weekIdx = 0;

    while (cursor <= gridEnd) {
      const week: DayActivity[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const key = toDateKey(cursor);
        const inRange = key >= startKey && key <= endKey;
        const c = countsByDate.get(key) ?? {
          tasks: 0,
          habits: 0,
          challenges: 0,
          workouts: 0,
        };
        const total = inRange ? c.tasks + c.habits + c.challenges + c.workouts : 0;
        const freezePause = inRange
          ? isDateInPause(key, state.vacation_periods, 'freezeStreaks')
          : null;
        const anyPause = inRange ? (freezePause ?? isDateInPause(key, state.vacation_periods)) : null;

        if (inRange) {
          totalActions += total;
          if (total > 0) {
            activeDays += 1;
            currentStreak += 1;
            if (currentStreak > bestStreak) bestStreak = currentStreak;
          } else if (key <= todayKey && !freezePause) {
            currentStreak = 0;
          }

          const m = cursor.getMonth();
          if (m !== lastMonth && (dow === 0 || cursor.getDate() <= 7)) {
            if (
              monthLabels.length === 0 ||
              weekIdx - monthLabels[monthLabels.length - 1].weekIndex >= 2
            ) {
              monthLabels.push({ weekIndex: weekIdx, label: MONTH_SHORT_PT[m] });
            }
            lastMonth = m;
          }
        }

        week.push({
          dateKey: key,
          inRange,
          isToday: key === todayKey,
          isFuture: key > todayKey,
          tasks: c.tasks,
          habits: c.habits,
          challenges: c.challenges,
          workouts: c.workouts,
          total,
          level: computeLevel(total),
          pausedTitle: anyPause?.title,
        });

        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
      weekIdx += 1;
    }

    return {
      weeks,
      monthLabels,
      totalActions,
      activeDays,
      bestStreak,
    };
  }, [
    state.tasks,
    state.habits,
    state.challenges,
    state.workoutPlan,
    state.workoutLogs,
    state.vacation_periods,
    resolvedYear,
    compact,
    todayKey,
  ]);

  const headingTitle =
    title ?? (compact ? 'Consistência Recente (6 Meses)' : `Mapa de Calor de Consistência • ${resolvedYear}`);
  const headingSubtitle =
    subtitle ?? 'Hábitos, tarefas concluídas, desafios e treinos consolidados por dia';

  return (
    <section className="bento rounded-2xl p-4 sm:p-5 space-y-4 w-full max-w-full min-w-0 overflow-hidden">
      {/* Header + Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-2.5 w-full min-w-0 lg:flex-1">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0"
            style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent)' }}
          >
            <CalendarDays className="h-4 w-4" />
          </span>
          <div className="w-full min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
              {headingTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug mt-0.5">
              {headingSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end text-[11px] font-mono tabular-nums lg:shrink-0">
          <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-main)] font-medium shrink-0 whitespace-nowrap">
            <span className="font-semibold" style={{ color: 'var(--accent)' }}>
              {heatmapData.totalActions}
            </span>
            <span className="text-[var(--text-muted)] font-sans">registros</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-main)] font-medium shrink-0 whitespace-nowrap">
            <span className="font-semibold" style={{ color: 'var(--lime)' }}>
              {heatmapData.activeDays}
            </span>
            <span className="text-[var(--text-muted)] font-sans">dias ativos</span>
          </span>
          {heatmapData.bestStreak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 font-semibold text-amber-600 dark:text-amber-400 shrink-0 whitespace-nowrap">
              <Flame className="h-3 w-3 shrink-0" />
              <span>{heatmapData.bestStreak}d pico</span>
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Scrollable Matrix */}
      <div className="w-full overflow-x-auto touch-scroll-x pb-2">
        <div className="inline-flex flex-col gap-1.5 min-w-max">
          {/* Month Header Row */}
          <div className="flex items-center pl-7 text-[10px] font-medium text-[var(--text-muted)] relative h-4">
            {heatmapData.monthLabels.map((m) => (
              <span
                key={`${m.label}-${m.weekIndex}`}
                className="absolute top-0"
                style={{ left: `${28 + m.weekIndex * 15}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-1.5">
            {/* Weekday Axis */}
            <div className="grid grid-rows-7 gap-[3px] text-[9px] text-[var(--text-muted)] pr-1 pt-[1px] select-none w-6 text-right font-mono">
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Seg</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Qua</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Sex</span>
              <span className="h-[12px] leading-[12px]" />
            </div>

            {/* Week Columns */}
            <div className="flex gap-[3px]">
              {heatmapData.weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.map((day) => {
                    if (!day.inRange) {
                      return <span key={day.dateKey} className="h-[12px] w-[12px]" aria-hidden="true" />;
                    }
                    const isSelected = selectedDay?.dateKey === day.dateKey;
                    const tooltipText = `${formatDateKeyShortPT(day.dateKey)} • ${formatActivityBreakdown(day)}`;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onMouseEnter={() => setSelectedDay(day)}
                        onFocus={() => setSelectedDay(day)}
                        onClick={() => setSelectedDay(day)}
                        title={tooltipText}
                        aria-label={tooltipText}
                        style={getLevelStyle(day.level, day.isFuture)}
                        className={`h-[12px] w-[12px] rounded-[3px] transition-transform duration-100 hover:scale-125 focus:outline-none ${
                          day.isFuture
                            ? 'hatch-cell border border-[var(--card-border)] opacity-50'
                            : day.level === 0
                              ? day.pausedTitle
                                ? 'bg-[var(--accent-tint)]/35 border border-dashed border-[var(--card-hover)]'
                                : 'bg-[var(--bg-surface)] border border-[var(--card-border)]'
                              : ''
                        } ${
                          isSelected
                            ? 'ring-1 ring-[var(--text-main)] ring-offset-1 ring-offset-[var(--card)] scale-125'
                            : day.isToday
                              ? 'ring-1 ring-[var(--accent)]'
                              : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Inspector Strip + Color Scale Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-[var(--card-border)] text-[11px]">
        <div className="w-full sm:w-auto min-w-0 sm:flex-1">
          {selectedDay ? (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-main)] animate-fade-in">
              <span className="font-semibold font-mono tabular-nums whitespace-nowrap">
                {formatDateKeyShortPT(selectedDay.dateKey)}
              </span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">
                •
              </span>
              <span
                className="font-medium whitespace-normal break-words"
                style={{ color: selectedDay.total > 0 ? 'var(--lime)' : 'var(--text-muted)' }}
              >
                {formatActivityBreakdown(selectedDay)}
              </span>
            </div>
          ) : (
            <span className="block text-[var(--text-muted)] whitespace-normal break-words leading-snug">
              Passe o mouse ou toque em qualquer dia para ver o detalhe de entregas
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] shrink-0 whitespace-nowrap">
          <span>Menos</span>
          <span
            className="h-[11px] w-[11px] rounded-[3px] bg-[var(--bg-surface)] border border-[var(--card-border)] shrink-0"
            aria-hidden="true"
          />
          {([1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="h-[11px] w-[11px] rounded-[3px] shrink-0"
              style={getLevelStyle(lvl, false)}
              aria-hidden="true"
            />
          ))}
          <span>Mais</span>
        </div>
      </div>
    </section>
  );
};
