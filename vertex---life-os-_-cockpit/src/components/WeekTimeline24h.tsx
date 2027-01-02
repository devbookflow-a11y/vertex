import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  LayoutList,
  Layers,
  Lock,
  PauseCircle,
  Plane,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  CalendarItemFilter,
  Holiday,
  Task,
  TimeBlock,
  VacationPeriod,
  WeekStartDay,
  addDaysToDateKey,
  blendHexOnSolid,
  formatDateKeyShortPT,
  formatMinutesToTime,
  formatRecurrenceSummary,
  getHolidaysOnDate,
  getMonthDayFromFlexibleDate,
  getResolvedPillarMeta,
  getTaskOccurrencesOnDate,
  getTodayDateKey,
  getWeekDateKeys,
  isDateInPause,
  isHomeMaintenanceCompleted,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockActiveOnDate,
  parseTimeToMinutes,
} from '../types/planner';
import {
  LayeredTimelineLayout,
  TimelineEvent,
  TodayTimeline24h,
  computeLayeredTimelineLayout,
  hexToRgba,
} from './TodayTimeline24h';
import { WeekTab } from './tabs/WeekTab';

interface WeekTimeline24hProps {
  selectedDate: string;
  itemFilter?: CalendarItemFilter;
  onSelectDate: (dateKey: string) => void;
  onOpenDay24h: (dateKey: string) => void;
  onOpenBacklog?: () => void;
  hideEarlyHours: boolean;
  onToggleHideEarlyHours: () => void;
  onQuickCreateAtDateTime: (dateKey: string, startTime: string) => void;
  onEditTaskFull: (task: Task) => void;
  onEditTimeBlock: (block: TimeBlock) => void;
  onCreateTimeBlock: () => void;
}

const WEEK_HOUR_HEIGHT = 64;
const WEEK_HALF_HEIGHT = WEEK_HOUR_HEIGHT / 2;

type PeriodId = 'morning' | 'afternoon' | 'evening';

const PERIODS: {
  id: PeriodId;
  label: string;
  rangeLabel: string;
  startMin: number;
  endMin: number;
  defaultTime: string;
}[] = [
  {
    id: 'morning',
    label: 'Manhã',
    rangeLabel: '06h–12h',
    startMin: 0,
    endMin: 12 * 60,
    defaultTime: '09:00',
  },
  {
    id: 'afternoon',
    label: 'Tarde',
    rangeLabel: '12h–18h',
    startMin: 12 * 60,
    endMin: 18 * 60,
    defaultTime: '14:00',
  },
  {
    id: 'evening',
    label: 'Noite',
    rangeLabel: '18h–24h',
    startMin: 18 * 60,
    endMin: 24 * 60,
    defaultTime: '19:00',
  },
];

interface AllDayChip {
  id: string;
  kind: 'holiday' | 'task' | 'milestone' | 'goal' | 'people' | 'trip' | 'home';
  label: string;
  dotColor?: string;
  task?: Task;
  isProjected?: boolean;
  onClick: () => void;
}

interface PeriodGridEntry {
  kind: 'block' | 'task';
  id: string;
  startMin: number;
  timeLabel: string;
  block?: TimeBlock;
  task?: Task;
  isProjected?: boolean;
}

export const WeekTimeline24h: React.FC<WeekTimeline24hProps> = ({
  selectedDate,
  itemFilter = 'all',
  onSelectDate,
  onOpenDay24h,
  onOpenBacklog,
  hideEarlyHours,
  onToggleHideEarlyHours,
  onQuickCreateAtDateTime,
  onEditTaskFull,
  onEditTimeBlock,
  onCreateTimeBlock,
}) => {
  const {
    state,
    toggleTaskCompleted,
    updateTask,
    openFocusMode,
    setHolidaysManagerOpen,
    openVacationModal,
    navigateTo,
    showToast,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const isDark = state.settings.theme === 'dark';
  const weekStartsOn: WeekStartDay = state.settings.weekStartsOn ?? 'monday';

  // Fusion v3 default: Bento Weekly Grid ('bentoGrid'), with instant toggle to 24h vertical ruler ('ruler24h') or backlog
  const [subMode, setSubMode] = useState<'bentoGrid' | 'ruler24h' | 'backlog'>('bentoGrid');
  const [showWeekend, setShowWeekend] = useState<boolean>(false);
  const [showBlocksAllWeek, setShowBlocksAllWeek] = useState(true);
  const [expandAllDayRow, setExpandAllDayRow] = useState(false);

  // Drag & drop state across columns (days) and rows (hours)
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<{ dateKey: string; time: string } | null>(null);

  // Mobile swipe gesture tracking
  const touchStartXRef = useRef<number | null>(null);

  // Live current time indicator
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const interval = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  const weekDays = useMemo(
    () => getWeekDateKeys(selectedDate, weekStartsOn),
    [selectedDate, weekStartsOn]
  );

  const visibleStartHour = hideEarlyHours ? 6 : 0;
  const visibleStartMin = visibleStartHour * 60;
  const hours = useMemo(
    () => Array.from({ length: 24 - visibleStartHour }, (_, idx) => visibleStartHour + idx),
    [visibleStartHour]
  );
  const totalGridHeight = hours.length * WEEK_HOUR_HEIGHT;

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const weekContainsToday = useMemo(() => weekDays.some((d) => d.isToday), [weekDays]);

  // Auto-scroll near current hour when switching into 24h ruler mode
  useEffect(() => {
    if (subMode !== 'ruler24h') return;
    const timer = window.setTimeout(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const anchorMins = weekContainsToday ? Math.max(visibleStartMin, nowMinutes) : 8 * 60;
      const px = ((anchorMins - visibleStartMin) / 60) * WEEK_HOUR_HEIGHT;
      container.scrollTo({
        top: Math.max(0, px - container.clientHeight * 0.3),
        behavior: 'smooth',
      });
    }, 80);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekDays[0]?.dateKey, subMode]);

  // Index Life OS events + tasks + fixed blocks + holidays for each day of the week
  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        holidays: Holiday[];
        vacationPause: VacationPeriod | null;
        fixedBlocksPaused: boolean;
        allDayChips: AllDayChip[];
        layered: LayeredTimelineLayout;
        periodItems: Record<PeriodId, PeriodGridEntry[]>;
        scheduledCount: number;
        unscheduledCount: number;
        totalEvents: number;
      }
    >();

    for (const day of weekDays) {
      const vacationPause = isDateInPause(day.dateKey, state.vacation_periods);
      const fixedBlocksPaused = Boolean(
        isDateInPause(day.dateKey, state.vacation_periods, 'pauseFixedBlocks')
      );
      const occurrences = getTaskOccurrencesOnDate(
        state.tasks,
        day.dateKey,
        state.vacation_periods
      );
      const mergedOccurrences = day.isToday
        ? (() => {
            const seen = new Set(occurrences.map((o) => o.task.id));
            const extraTop3 = state.tasks
              .filter((t) => isTaskTop3ForDate(t, todayKey) && !seen.has(t.id))
              .map((task) => ({ task, isProjectedRecurrence: false }));
            return [...extraTop3, ...occurrences];
          })()
        : occurrences;

      const filteredOccurrences = mergedOccurrences.filter(({ task }) => {
        if (itemFilter === 'tasks') return task.itemType !== 'event';
        if (itemFilter === 'events') return task.itemType === 'event';
        return true;
      });

      const allDayChips: AllDayChip[] = [];
      const dayHolidays = getHolidaysOnDate(state.holidays, day.dateKey);
      for (const hol of dayHolidays) {
        allDayChips.push({
          id: `hol_${hol.id}_${day.dateKey}`,
          kind: 'holiday',
          label: `Feriado: ${hol.name}`,
          onClick: () => setHolidaysManagerOpen(true),
        });
      }

      if (itemFilter === 'all') {
        for (const ms of state.yearMilestones) {
          if (ms.date === day.dateKey) {
            allDayChips.push({
              id: `ms_${ms.id}`,
              kind: 'milestone',
              label: ms.title,
              onClick: () => navigateTo('year'),
            });
          }
        }
        for (const g of state.goals) {
          if (g.targetDate === day.dateKey) {
            allDayChips.push({
              id: `goal_${g.id}`,
              kind: 'goal',
              label: g.title,
              onClick: () => navigateTo('goals'),
            });
          }
        }

        const md = day.dateKey.slice(5);
        for (const person of state.people) {
          if (getMonthDayFromFlexibleDate(person.birthday) === md) {
            allDayChips.push({
              id: `bday_${person.id}`,
              kind: 'people',
              label: `Aniv. ${person.name}`,
              onClick: () => navigateTo('people'),
            });
          }
          for (const imp of person.importantDates) {
            if (getMonthDayFromFlexibleDate(imp.date) === md) {
              allDayChips.push({
                id: `imp_${person.id}_${imp.id}`,
                kind: 'people',
                label: `${imp.label}: ${person.name}`,
                onClick: () => navigateTo('people'),
              });
            }
          }
        }

        for (const tr of state.trips) {
          if (
            tr.status !== 'completed' &&
            tr.startDate &&
            tr.endDate &&
            day.dateKey >= tr.startDate &&
            day.dateKey <= tr.endDate
          ) {
            allDayChips.push({
              id: `trip_${tr.id}_${day.dateKey}`,
              kind: 'trip',
              label: tr.destination,
              onClick: () => navigateTo('trips'),
            });
          }
        }

        for (const hm of state.homeMaintenances) {
          if (!isHomeMaintenanceCompleted(hm) && hm.nextDueDate === day.dateKey) {
            allDayChips.push({
              id: `hm_${hm.id}`,
              kind: 'home',
              label: hm.title,
              onClick: () => navigateTo('home'),
            });
          }
        }
      }

      const events: TimelineEvent[] = [];
      const periodItems: Record<PeriodId, PeriodGridEntry[]> = {
        morning: [],
        afternoon: [],
        evening: [],
      };
      let scheduledCount = 0;
      let unscheduledCount = 0;

      const assignPeriod = (mins: number): PeriodId => {
        if (mins < 12 * 60) return 'morning';
        if (mins < 18 * 60) return 'afternoon';
        return 'evening';
      };

      for (const { task, isProjectedRecurrence } of filteredOccurrences) {
        const startMin = parseTimeToMinutes(task.startTime);
        if (startMin === null) {
          unscheduledCount += 1;
          const pillarMeta = getResolvedPillarMeta(task.pillar, state.settings.customPillars);
          allDayChips.push({
            id: `unsched_${task.id}_${day.dateKey}`,
            kind: 'task',
            label: task.title,
            dotColor: pillarMeta.hex,
            task,
            isProjected: isProjectedRecurrence,
            onClick: () => onEditTaskFull(task),
          });
        } else {
          scheduledCount += 1;
          const safeDur = task.durationMinutes > 0 ? task.durationMinutes : 60;
          const endMin = Math.min(1440, startMin + safeDur);
          periodItems[assignPeriod(startMin)].push({
            kind: 'task',
            id: `grid_task_${task.id}_${day.dateKey}`,
            startMin,
            timeLabel: task.startTime ?? formatMinutesToTime(startMin),
            task,
            isProjected: isProjectedRecurrence,
          });
          if (endMin > visibleStartMin) {
            events.push({
              kind: 'task',
              id: `task_${task.id}_${day.dateKey}`,
              task,
              isProjectedRecurrence,
              startMin,
              endMin: Math.max(startMin + 15, endMin),
              durationMin: safeDur,
            });
          }
        }
      }

      const blocksToShow =
        itemFilter === 'all'
          ? (day.isToday
              ? state.timeBlocks
              : showBlocksAllWeek
                ? state.timeBlocks.filter((b) => b.type === 'fixed')
                : []
            ).filter((b) =>
              isTimeBlockActiveOnDate(b, day.dateKey, state.holidays, state.vacation_periods)
            )
          : [];

      for (const block of blocksToShow) {
        const s = parseTimeToMinutes(block.startTime);
        const e = parseTimeToMinutes(block.endTime);
        if (s === null) continue;
        const endMin = e !== null && e > s ? Math.min(1440, e) : Math.min(1440, s + 60);
        periodItems[assignPeriod(s)].push({
          kind: 'block',
          id: `grid_block_${block.id}_${day.dateKey}`,
          startMin: s,
          timeLabel: `${block.startTime}–${block.endTime}`,
          block,
        });
        if (endMin > visibleStartMin) {
          events.push({
            kind: 'block',
            id: `block_${block.id}_${day.dateKey}`,
            block,
            startMin: s,
            endMin,
            durationMin: Math.max(15, endMin - s),
          });
        }
      }

      for (const pid of ['morning', 'afternoon', 'evening'] as PeriodId[]) {
        periodItems[pid].sort((a, b) => a.startMin - b.startMin);
      }

      map.set(day.dateKey, {
        holidays: dayHolidays,
        vacationPause,
        fixedBlocksPaused,
        allDayChips,
        layered: computeLayeredTimelineLayout(events),
        periodItems,
        scheduledCount,
        unscheduledCount,
        totalEvents: allDayChips.length + scheduledCount,
      });
    }

    return map;
  }, [
    weekDays,
    itemFilter,
    todayKey,
    state.tasks,
    state.vacation_periods,
    state.yearMilestones,
    state.goals,
    state.people,
    state.trips,
    state.homeMaintenances,
    state.timeBlocks,
    state.holidays,
    state.settings.customPillars,
    showBlocksAllWeek,
    visibleStartMin,
    setHolidaysManagerOpen,
    navigateTo,
    onEditTaskFull,
  ]);

  // Visible columns in Bento Weekly Grid: Mon–Fri by default, or all 7 days when toggled (or if Sat/Sun is selected/today)
  const visibleBentoDays = useMemo(() => {
    if (showWeekend) return weekDays;
    const isWeekendActive = weekDays.some(
      (d) => (d.dow === 0 || d.dow === 6) && (d.isToday || d.dateKey === selectedDate)
    );
    if (isWeekendActive) return weekDays;
    return weekDays.filter((d) => d.dow >= 1 && d.dow <= 5);
  }, [weekDays, showWeekend, selectedDate]);

  const isShowingFullWeek = visibleBentoDays.length === 7;

  const maxAllDayCount = useMemo(() => {
    let max = 0;
    dayDataMap.forEach((v) => {
      if (v.allDayChips.length > max) max = v.allDayChips.length;
    });
    return max;
  }, [dayDataMap]);

  const weekSummary = useMemo(() => {
    let scheduled = 0;
    let unscheduled = 0;
    let conflicts = 0;
    let pausedFixedDays = 0;
    let firstPause: VacationPeriod | null = null;
    dayDataMap.forEach((v) => {
      scheduled += v.scheduledCount;
      unscheduled += v.unscheduledCount;
      conflicts += v.layered.conflictCount;
      if (v.fixedBlocksPaused) pausedFixedDays += 1;
      if (!firstPause && v.vacationPause) firstPause = v.vacationPause;
    });
    return { scheduled, unscheduled, conflicts, pausedFixedDays, firstPause };
  }, [dayDataMap]);

  // Drag & Drop handlers
  const handleTaskDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggingTaskId(taskId);
    e.dataTransfer.setData('text/nexus-task-id', taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTaskDragEnd = () => {
    setDraggingTaskId(null);
    setDragTarget(null);
  };

  const handleCellDragOver = (e: React.DragEvent, dateKey: string, time: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragTarget || dragTarget.dateKey !== dateKey || dragTarget.time !== time) {
      setDragTarget({ dateKey, time });
    }
  };

  const handleCellDrop = (e: React.DragEvent, dateKey: string, dow: number, time: string) => {
    e.preventDefault();
    const taskId =
      e.dataTransfer.getData('text/nexus-task-id') ||
      e.dataTransfer.getData('text/plain') ||
      draggingTaskId;
    setDraggingTaskId(null);
    setDragTarget(null);
    if (!taskId) return;

    updateTask(taskId, {
      dueDate: dateKey,
      plannedDay: dow,
      startTime: time,
    });
    showToast(`Agendada para ${formatDateKeyShortPT(dateKey)} às ${time}.`, 'success');
  };

  // Mobile swipe handlers
  const handleMobileTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleMobileTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 52) return;
    if (delta < 0) {
      onSelectDate(addDaysToDateKey(selectedDate, 1));
    } else {
      onSelectDate(addDaysToDateKey(selectedDate, -1));
    }
  };

  const nowIndicatorVisible = nowMinutes >= visibleStartMin;
  const nowTopPx = ((nowMinutes - visibleStartMin) / 60) * WEEK_HOUR_HEIGHT;
  const nowFormatted = formatMinutesToTime(nowMinutes);

  if (subMode === 'backlog') {
    return (
      <div className="space-y-4">
        <div className="bento rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--text-muted)]">
            Visualizando Tarefas & Backlog da semana
          </span>
          <button
            type="button"
            onClick={() => setSubMode('bentoGrid')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity shrink-0"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Voltar para Grade Semanal</span>
          </button>
        </div>
        <WeekTab embedded />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* MOBILE (< 768px): 7-Day Selector Bar + Compact Single-Column 24h Timeline with Swipe */}
      <div
        className="md:hidden space-y-3"
        onTouchStart={handleMobileTouchStart}
        onTouchEnd={handleMobileTouchEnd}
      >
        <div className="bento rounded-2xl p-3.5 sm:p-4 space-y-2.5 w-full max-w-full overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateKey(selectedDate, -1))}
              aria-label="Dia anterior"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-0 flex-1 text-center text-xs font-medium text-[var(--text-muted)] leading-snug break-words">
              Deslize ou toque para trocar o dia
            </span>
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateKey(selectedDate, 1))}
              aria-label="Próximo dia"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((day) => {
              const isSelected = day.dateKey === selectedDate;
              const info = dayDataMap.get(day.dateKey);
              const hasItems = (info?.totalEvents ?? 0) > 0;
              const hasHol = (info?.holidays.length ?? 0) > 0;

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={`flex flex-col items-center justify-center rounded-xl py-2 px-1 transition-all duration-150 ${
                    isSelected
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : day.isToday
                        ? 'border border-[var(--accent)]/60 bg-[var(--accent-tint)] text-[var(--text-main)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-[10px] font-medium leading-none uppercase">
                    {day.short}
                  </span>
                  <span className="mt-1 text-sm font-semibold font-mono tabular-nums leading-none">
                    {day.dayNumber}
                  </span>
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                      hasHol
                        ? isSelected
                          ? 'bg-white'
                          : 'bg-[var(--coral)]'
                        : hasItems
                          ? isSelected
                            ? 'bg-white'
                            : 'bg-[var(--accent)]'
                          : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <TodayTimeline24h
          selectedDate={selectedDate}
          itemFilter={itemFilter}
          hideEarlyHours={hideEarlyHours}
          onToggleHideEarlyHours={onToggleHideEarlyHours}
          showInternalEarlyToggle={false}
          compactSingleColumn
          onQuickCreateAtDateTime={onQuickCreateAtDateTime}
          onEditTaskFull={onEditTaskFull}
          onEditTimeBlock={onEditTimeBlock}
          onCreateTimeBlock={onCreateTimeBlock}
        />
      </div>

      {/* DESKTOP (>= 768px): Fusion v3 Bento Weekly Grid + Optional 24h Ruler Toggle */}
      <section
        aria-label="Planejamento semanal"
        className="hidden md:flex flex-col bento rounded-2xl overflow-hidden"
      >
        {/* Utility Header Bar */}
        <div className="px-4 py-3 border-b border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-main)] font-mono tabular-nums">
              {weekSummary.scheduled}{' '}
              {itemFilter === 'events'
                ? weekSummary.scheduled === 1
                  ? 'evento'
                  : 'eventos'
                : weekSummary.scheduled === 1
                  ? 'agendado'
                  : 'agendados'}
            </span>
            <span aria-hidden="true">•</span>
            <span className="font-mono tabular-nums">
              {weekSummary.unscheduled}{' '}
              {itemFilter === 'events' ? 'dia inteiro' : 'sem horário'}
            </span>
            {weekSummary.conflicts > 0 && (
              <>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#B88900] dark:text-[#F9D354] font-mono tabular-nums">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>{weekSummary.conflicts} sobreposições</span>
                </span>
              </>
            )}
            {weekSummary.pausedFixedDays > 0 && weekSummary.firstPause && (
              <>
                <span aria-hidden="true">•</span>
                <button
                  type="button"
                  onClick={() => openVacationModal(weekSummary.firstPause)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                >
                  <PauseCircle className="h-3 w-3 shrink-0" />
                  <span>Blocos fixos pausados</span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Grade vs Régua 24h Pill Switcher */}
            <div className="inline-flex items-center gap-0.5 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setSubMode('bentoGrid')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  subMode === 'bentoGrid'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                <span>Grade</span>
              </button>
              <button
                type="button"
                onClick={() => setSubMode('ruler24h')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  subMode === 'ruler24h'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <CalendarClock className="h-3 w-3" />
                <span>Régua 24h</span>
              </button>
            </div>

            {subMode === 'bentoGrid' && (
              <button
                type="button"
                onClick={() => setShowWeekend((v) => !v)}
                aria-pressed={isShowingFullWeek}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isShowingFullWeek
                    ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>{isShowingFullWeek ? '7 Dias' : 'Seg–Sex'}</span>
              </button>
            )}

            {itemFilter === 'all' && (
              <button
                type="button"
                onClick={() => setShowBlocksAllWeek((v) => !v)}
                aria-pressed={showBlocksAllWeek}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  showBlocksAllWeek
                    ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Lock className="h-3 w-3" />
                <span>Blocos</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onOpenBacklog) {
                  onOpenBacklog();
                } else {
                  setSubMode('backlog');
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
            >
              <LayoutList className="h-3 w-3" />
              <span>Backlog</span>
            </button>
          </div>
        </div>

        {/* ============================================================
            MODE A: FUSION V3 BENTO WEEKLY GRID (DEFAULT)
            ============================================================ */}
        {subMode === 'bentoGrid' ? (
          <div className="p-3 sm:p-4 space-y-3 overflow-x-auto touch-scroll-x">
            <div
              className={
                isShowingFullWeek
                  ? 'min-w-[1140px] lg:min-w-[740px] space-y-3'
                  : 'min-w-[840px] lg:min-w-[580px] space-y-3'
              }
            >
              {/* Column Headers: SEG .. SEX (+ SÁB / DOM) */}
              <div
                className="grid gap-2.5 items-stretch"
                style={{
                  gridTemplateColumns: `76px repeat(${visibleBentoDays.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="flex items-center justify-center text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                  Período
                </div>
                {visibleBentoDays.map((day) => {
                  const info = dayDataMap.get(day.dateKey);
                  const holidays = info?.holidays ?? [];
                  const dayPause = info?.vacationPause ?? null;
                  const isSelected = day.dateKey === selectedDate;
                  return (
                    <button
                      key={`hdr_${day.dateKey}`}
                      type="button"
                      onClick={() => onOpenDay24h(day.dateKey)}
                      title={`Abrir Timeline 24h de ${day.full}, ${day.dayNumber} ${day.monthShort}${dayPause ? ` · Pausa: ${dayPause.title}` : ''}`}
                      className={`group rounded-xl border p-2.5 text-left transition-all duration-150 flex flex-col gap-1 ${
                        day.isToday
                          ? 'border-[var(--accent)]/50 bg-[var(--accent-tint)]'
                          : isSelected
                            ? 'border-[var(--card-hover)] bg-[var(--bg-surface)]'
                            : dayPause
                              ? 'border-[var(--card-border)] bg-[var(--bg-surface)]/85 hover:border-[var(--card-hover)]'
                              : 'border-[var(--card-border)] bg-[var(--bg-surface)]/50 hover:border-[var(--card-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-mono font-semibold uppercase tracking-widest ${
                            day.isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {day.short}
                        </span>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-mono font-semibold tabular-nums shrink-0 ${
                            day.isToday
                              ? 'bg-[var(--accent)] text-white'
                              : 'text-[var(--text-main)] group-hover:bg-[var(--accent-tint)]'
                          }`}
                        >
                          {day.dayNumber}
                        </span>
                      </div>

                      {dayPause && (
                        <div
                          title={`Modo Pausa: ${dayPause.title}`}
                          className="flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)] min-w-0"
                        >
                          <PauseCircle className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate min-w-0 flex-1">
                            {info?.fixedBlocksPaused ? 'Pausa · Blocos off' : dayPause.title}
                          </span>
                        </div>
                      )}

                      {holidays.length > 0 && (
                        <div className="flex items-start gap-1 text-[10px] font-medium text-[var(--coral)]">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[var(--coral)] shrink-0 self-start mt-1"
                            aria-hidden="true"
                          />
                          <span className="whitespace-normal break-words leading-snug min-w-0 flex-1">
                            {holidays.map((h) => h.name).join(' • ')}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Optional All-Day / Unscheduled Strip if any visible day has untimed items */}
              {visibleBentoDays.some(
                (d) =>
                  (dayDataMap.get(d.dateKey)?.allDayChips.filter((c) => c.kind !== 'holiday')
                    .length ?? 0) > 0
              ) && (
                <div
                  className="grid gap-2.5 items-stretch"
                  style={{
                    gridTemplateColumns: `76px repeat(${visibleBentoDays.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="flex flex-col justify-center pr-1 text-right">
                    <span className="text-[11px] font-medium text-[var(--text-main)]">
                      Sem hora
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      Dia todo
                    </span>
                  </div>

                  {visibleBentoDays.map((day) => {
                    const chips = (dayDataMap.get(day.dateKey)?.allDayChips ?? []).filter(
                      (c) => c.kind !== 'holiday'
                    );
                    return (
                      <div
                        key={`bento_allday_${day.dateKey}`}
                        className={`rounded-xl border border-[var(--card-border)] p-2 h-auto space-y-1.5 ${
                          chips.length === 0 ? 'hatch-cell opacity-60' : 'bg-[var(--bg-surface)]/60'
                        }`}
                      >
                        {chips.map((chip) => {
                          if (chip.kind === 'task' && chip.task) {
                            const task = chip.task;
                            const isEvent = task.itemType === 'event';
                            const isDone = !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                            return (
                              <div
                                key={chip.id}
                                className={`flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                                  isDone
                                    ? 'border-[var(--lime)]/30 bg-[var(--success-soft)]'
                                    : 'border-[var(--card-border)] bg-[var(--card)] hover:border-[var(--card-hover)]'
                                }`}
                              >
                                {!isEvent ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleTaskCompleted(task.id, day.dateKey)}
                                    aria-label={`Alternar conclusão de ${task.title}`}
                                    className="mt-0.5 shrink-0 self-start"
                                  >
                                    <span
                                      className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                                        isDone
                                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                          : 'border-[var(--text-muted)]/60 hover:border-[var(--accent)]'
                                      }`}
                                    >
                                      {isDone && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                    </span>
                                  </button>
                                ) : (
                                  <Calendar className="h-3 w-3 text-[var(--accent)] shrink-0 self-start mt-0.5" />
                                )}
                                <button
                                  type="button"
                                  onClick={chip.onClick}
                                  className={`text-left whitespace-normal break-words leading-snug min-w-0 flex-1 ${
                                    isDone
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-[var(--text-main)] font-medium'
                                  }`}
                                >
                                  {chip.label}
                                </button>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={chip.onClick}
                              className="w-full flex items-start gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2 py-1 text-left text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0 self-start mt-1"
                                aria-hidden="true"
                              />
                              <span className="whitespace-normal break-words leading-snug min-w-0 flex-1">
                                {chip.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Period Rows: Manhã, Tarde, Noite */}
              {PERIODS.map((period) => (
                <div
                  key={period.id}
                  className="grid gap-2.5 items-stretch"
                  style={{
                    gridTemplateColumns: `76px repeat(${visibleBentoDays.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="flex flex-col justify-start pt-2 pr-1 text-right">
                    <span className="text-xs font-medium text-[var(--text-main)]">
                      {period.label}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                      {period.rangeLabel}
                    </span>
                  </div>

                  {visibleBentoDays.map((day) => {
                    const entries = dayDataMap.get(day.dateKey)?.periodItems[period.id] ?? [];
                    const isEmpty = entries.length === 0;

                    return (
                      <div
                        key={`cell_${period.id}_${day.dateKey}`}
                        className={`group/cell relative rounded-xl border border-[var(--card-border)] p-2.5 min-h-[112px] h-auto flex flex-col gap-1.5 transition-colors ${
                          isEmpty
                            ? 'hatch-cell hover:border-[var(--card-hover)]'
                            : day.isToday
                              ? 'bg-[var(--accent-tint)]/35 border-[var(--accent)]/25'
                              : 'bg-[var(--bg-surface)]/55'
                        }`}
                      >
                        {isEmpty ? (
                          <button
                            type="button"
                            onClick={() =>
                              onQuickCreateAtDateTime(day.dateKey, period.defaultTime)
                            }
                            aria-label={`Adicionar tarefa em ${day.full} (${period.label})`}
                            className="flex-1 flex flex-col items-center justify-center gap-1 rounded-lg text-[11px] text-[var(--text-muted)]/60 opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 transition-opacity"
                          >
                            <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                            <span>Livre</span>
                          </button>
                        ) : (
                          <>
                            {entries.map((entry) => {
                              if (entry.kind === 'block' && entry.block) {
                                const block = entry.block;
                                const isFixed = block.type === 'fixed';
                                const pillarMeta = getResolvedPillarMeta(
                                  block.pillar,
                                  state.settings.customPillars
                                );
                                return (
                                  <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => onEditTimeBlock(block)}
                                    className="w-full rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-tint)] px-2.5 py-2 text-left hover:border-[var(--accent)]/55 transition-colors flex flex-col gap-1"
                                  >
                                    {/* Mobile Row 1: Icon + Pillar Dot + Compact Time */}
                                    <div className="flex md:hidden items-center gap-1.5 min-w-0">
                                      {isFixed ? (
                                        <Lock className="h-3 w-3 text-[var(--accent)] shrink-0" />
                                      ) : (
                                        <Layers className="h-3 w-3 text-[var(--accent)] shrink-0" />
                                      )}
                                      <span
                                        className="h-1.5 w-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: pillarMeta.hex }}
                                        aria-hidden="true"
                                      />
                                      <span className="text-[11px] font-mono font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                                        {entry.timeLabel}
                                      </span>
                                    </div>

                                    {/* Mobile Row 2 (100% width title) / Desktop inline layout */}
                                    <div className="flex items-start gap-1.5 min-w-0 w-full">
                                      <span className="hidden md:inline-flex shrink-0 self-start mt-0.5">
                                        {isFixed ? (
                                          <Lock className="h-3 w-3 text-[var(--accent)]" />
                                        ) : (
                                          <Layers className="h-3 w-3 text-[var(--accent)]" />
                                        )}
                                      </span>
                                      <span className="block w-full md:w-auto text-xs md:text-[11px] font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug min-w-0 flex-1">
                                        {block.title}
                                      </span>
                                    </div>

                                    <span className="hidden md:block text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                                      {entry.timeLabel}
                                    </span>
                                  </button>
                                );
                              }

                              if (entry.kind === 'task' && entry.task) {
                                const task = entry.task;
                                const isEvent = task.itemType === 'event';
                                const isDone =
                                  !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                                const pillarMeta = getResolvedPillarMeta(
                                  task.pillar,
                                  state.settings.customPillars
                                );

                                return (
                                  <div
                                    key={entry.id}
                                    className={`rounded-lg border px-2.5 py-2 transition-colors ${
                                      isDone
                                        ? 'border-[var(--lime)]/35 bg-[var(--success-soft)]'
                                        : 'border-[var(--card-border)] bg-[var(--card)] hover:border-[var(--card-hover)]'
                                    }`}
                                  >
                                    <div className="flex flex-col gap-1.5 md:flex-row md:items-start md:gap-1.5">
                                      {/* Mobile Row 1: Checkbox/Event + Pillar Dot + Compact Time (unwrapped on md+) */}
                                      <div className="flex items-center gap-1.5 min-w-0 md:contents">
                                        {isEvent ? (
                                          <Calendar className="h-3 w-3 text-[var(--accent)] shrink-0 md:self-start md:mt-0.5" />
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => toggleTaskCompleted(task.id, day.dateKey)}
                                            aria-label={`Alternar conclusão de ${task.title}`}
                                            className="md:mt-0.5 shrink-0 md:self-start"
                                          >
                                            <span
                                              className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                                                isDone
                                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                                  : 'border-[var(--text-muted)]/60 hover:border-[var(--accent)]'
                                              }`}
                                            >
                                              {isDone && (
                                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                                              )}
                                            </span>
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => onEditTaskFull(task)}
                                          className="md:hidden flex items-center gap-1.5 min-w-0 flex-1 text-left focus-visible:outline-none"
                                        >
                                          <span
                                            className="h-1.5 w-1.5 rounded-full shrink-0"
                                            style={{ backgroundColor: pillarMeta.hex }}
                                            aria-hidden="true"
                                          />
                                          <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                                            {entry.timeLabel}
                                          </span>
                                        </button>
                                      </div>

                                      {/* Mobile Row 2 (100% width title) / Desktop inline column */}
                                      <button
                                        type="button"
                                        onClick={() => onEditTaskFull(task)}
                                        className="w-full md:w-auto text-left min-w-0 md:flex-1 focus-visible:outline-none"
                                      >
                                        <p
                                          className={`w-full text-xs md:text-[11.5px] font-medium whitespace-normal break-words leading-snug ${
                                            isDone
                                              ? 'line-through text-[var(--text-muted)]'
                                              : 'text-[var(--text-main)]'
                                          }`}
                                        >
                                          {task.title}
                                        </p>
                                        <div className="hidden md:flex mt-1 flex-wrap items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                          <span
                                            className="h-1.5 w-1.5 rounded-full shrink-0"
                                            style={{ backgroundColor: pillarMeta.hex }}
                                            aria-hidden="true"
                                          />
                                          <span className="font-mono tabular-nums whitespace-nowrap">
                                            {entry.timeLabel}
                                          </span>
                                        </div>
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              return null;
                            })}

                            <button
                              type="button"
                              onClick={() =>
                                onQuickCreateAtDateTime(day.dateKey, period.defaultTime)
                              }
                              aria-label={`Adicionar em ${day.full} (${period.label})`}
                              className="mt-auto inline-flex items-center justify-center gap-1 rounded-md py-1 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 transition-opacity"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Adicionar</span>
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* ============================================================
             MODE B: CLASSIC 7×24H VERTICAL TIME RULER
             ============================================================ */
          <div className="w-full overflow-x-auto touch-scroll-x">
            <div className="min-w-[1120px] lg:min-w-[780px]">
            {/* Sticky 7-Column Weekday Headers */}
            <div className="flex border-b border-[var(--card-border)] bg-[var(--card)] shrink-0">
              <div className="w-14 shrink-0 border-r border-[var(--card-border)] flex items-center justify-center">
                <span className="text-[10px] font-mono font-medium text-[var(--text-muted)] tabular-nums">
                  24h
                </span>
              </div>
              <div className="grid grid-cols-7 flex-1 divide-x divide-[var(--card-border)]">
                {weekDays.map((day) => {
                  const isSelected = day.dateKey === selectedDate;
                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => onOpenDay24h(day.dateKey)}
                      title={`Abrir Timeline 24h de ${day.full}, ${day.dayNumber} ${day.monthShort}`}
                      className={`group flex flex-col items-center justify-center py-2.5 px-1 transition-colors focus-visible:outline-none ${
                        day.isToday
                          ? 'border-t-2 border-t-[var(--accent)] bg-[var(--accent-tint)]'
                          : isSelected
                            ? 'border-t-2 border-t-transparent bg-[var(--bg-surface)]'
                            : 'border-t-2 border-t-transparent hover:bg-[var(--bg-surface)]/70'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-mono font-medium uppercase tracking-wider ${
                          day.isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {day.short}
                      </span>
                      <span
                        className={`mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-mono font-semibold tabular-nums transition-colors ${
                          day.isToday
                            ? 'bg-[var(--accent)] text-white shadow-xs'
                            : isSelected
                              ? 'bg-[var(--card-border)] text-[var(--text-main)]'
                              : 'text-[var(--text-main)] group-hover:bg-[var(--accent-tint)]'
                        }`}
                      >
                        {day.dayNumber}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* All-Day / Unscheduled Strip */}
            <div className="flex border-b border-[var(--card-border)] bg-[var(--bg-surface)]/75 shrink-0">
              <div className="w-14 shrink-0 border-r border-[var(--card-border)] px-1 py-2 flex flex-col items-center justify-start gap-1">
                <span className="text-[10px] font-medium text-[var(--text-muted)] text-center leading-tight">
                  Sem hora
                </span>
                {maxAllDayCount > 3 && (
                  <button
                    type="button"
                    onClick={() => setExpandAllDayRow((v) => !v)}
                    className="text-[10px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    {expandAllDayRow ? 'Menos' : 'Todos'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-7 flex-1 divide-x divide-[var(--card-border)]">
                {weekDays.map((day) => {
                  const chips = dayDataMap.get(day.dateKey)?.allDayChips ?? [];
                  const visibleChips = expandAllDayRow ? chips : chips.slice(0, 3);
                  const hiddenCount = Math.max(0, chips.length - visibleChips.length);

                  return (
                    <div
                      key={`allday_${day.dateKey}`}
                      className={`p-1.5 space-y-1 min-h-[42px] ${
                        day.isToday ? 'bg-[var(--accent-tint)]/30' : ''
                      }`}
                    >
                      {visibleChips.map((chip) => {
                        if (chip.kind === 'task' && chip.task) {
                          const task = chip.task;
                          const isEvent = task.itemType === 'event';
                          const isDone = !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                          const recSummary = formatRecurrenceSummary(
                            task.recurrence,
                            task.recurrenceRule
                          );
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              draggable={!isDone && !chip.isProjected}
                              onDragStart={(e) => handleTaskDragStart(e, task.id)}
                              onDragEnd={handleTaskDragEnd}
                              onClick={chip.onClick}
                              title={`${isEvent ? 'Evento: ' : ''}${task.title}${recSummary ? ` · ↻ ${recSummary}` : ''}`}
                              className={`w-full flex items-start gap-1.5 rounded-md border px-1.5 py-1 text-left text-[11px] transition-colors hover:border-[var(--accent)]/60 ${
                                isEvent
                                  ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--text-main)]'
                                  : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-main)]'
                              } ${isDone ? 'opacity-55 line-through text-[var(--text-muted)]' : ''} ${
                                !isDone && !chip.isProjected
                                  ? 'cursor-grab active:cursor-grabbing'
                                  : ''
                              }`}
                            >
                              {isEvent ? (
                                <Calendar
                                  className="h-2.5 w-2.5 shrink-0 self-start mt-0.5"
                                  style={{ color: chip.dotColor ?? 'var(--accent)' }}
                                  aria-hidden="true"
                                />
                              ) : (
                                <span
                                  className="h-1.5 w-1.5 rounded-full shrink-0 self-start mt-1"
                                  style={{ backgroundColor: chip.dotColor ?? 'var(--accent)' }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-medium whitespace-normal break-words leading-snug min-w-0 flex-1">
                                {chip.label}
                              </span>
                              {recSummary && (
                                <Repeat
                                  className="h-2.5 w-2.5 text-[var(--accent)] shrink-0 self-start mt-0.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        }

                        const Icon =
                          chip.kind === 'holiday'
                            ? Sparkles
                            : chip.kind === 'milestone' || chip.kind === 'goal'
                              ? Flag
                              : chip.kind === 'people'
                                ? Cake
                                : chip.kind === 'trip'
                                  ? Plane
                                  : Wrench;
                        const tone =
                          chip.kind === 'holiday'
                            ? 'border-[var(--coral)]/40 bg-[var(--coral)]/12 text-[var(--coral)] font-semibold'
                            : chip.kind === 'milestone' || chip.kind === 'goal'
                              ? 'border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300'
                              : chip.kind === 'people'
                                ? 'border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300'
                                : chip.kind === 'trip'
                                  ? 'border-sky-500/35 bg-sky-500/12 text-sky-600 dark:text-sky-300'
                                  : 'border-orange-500/35 bg-orange-500/12 text-orange-600 dark:text-orange-300';

                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={chip.onClick}
                            title={chip.label}
                            className={`w-full flex items-start gap-1 rounded-md border px-1.5 py-0.5 text-left text-[10px] font-medium hover:opacity-85 transition-opacity ${tone}`}
                          >
                            <Icon className="h-2.5 w-2.5 shrink-0 self-start mt-0.5" />
                            <span className="whitespace-normal break-words leading-snug min-w-0 flex-1">
                              {chip.label}
                            </span>
                          </button>
                        );
                      })}

                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandAllDayRow(true)}
                          className="w-full text-left px-1 text-[10px] font-semibold text-[var(--accent)] hover:underline font-mono tabular-nums"
                        >
                          +{hiddenCount} mais
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Scrollable 7×24h Vertical Time Grid */}
            <div
              ref={scrollContainerRef}
              className="relative overflow-y-auto max-h-[calc(100vh-300px)] min-h-[500px] bg-[var(--bg-surface)]/45"
            >
              <div
                className="relative flex select-none"
                style={{ height: `${totalGridHeight}px` }}
              >
                {/* Fixed Left Time Ruler */}
                <div className="w-14 shrink-0 border-r border-[var(--card-border)] relative bg-[var(--bg-surface)]/75">
                  {hours.map((hour, idx) => (
                    <div
                      key={hour}
                      className="absolute left-0 right-0 pr-2 text-right"
                      style={{
                        top: `${idx * WEEK_HOUR_HEIGHT}px`,
                        height: `${WEEK_HOUR_HEIGHT}px`,
                      }}
                    >
                      <span
                        className={`inline-block text-[10px] font-mono font-medium tabular-nums text-[var(--text-muted)] ${
                          idx === 0 ? 'mt-1' : '-translate-y-2'
                        }`}
                      >
                        {String(hour).padStart(2, '0')}:00
                      </span>
                    </div>
                  ))}

                  {weekContainsToday && nowIndicatorVisible && (
                    <div
                      className="absolute right-0.5 z-30 -translate-y-1/2 pointer-events-none"
                      style={{ top: `${nowTopPx}px` }}
                    >
                      <span className="inline-block rounded bg-[var(--accent)] px-1 py-0.5 text-[9px] font-mono font-semibold text-white tabular-nums">
                        {nowFormatted}
                      </span>
                    </div>
                  )}
                </div>

                {/* 7 Day Columns */}
                <div className="grid grid-cols-7 flex-1 divide-x divide-[var(--card-border)]">
                  {weekDays.map((day) => {
                    const layered = dayDataMap.get(day.dateKey)?.layered ?? {
                      blocks: [],
                      tasks: [],
                      conflictCount: 0,
                    };

                    return (
                      <div
                        key={`col_${day.dateKey}`}
                        className={`relative min-w-0 ${
                          day.isToday ? 'bg-[var(--accent-tint)]/25' : ''
                        }`}
                        style={{ height: `${totalGridHeight}px` }}
                      >
                        {hours.map((hour, idx) => {
                          const fullStr = `${String(hour).padStart(2, '0')}:00`;
                          const halfStr = `${String(hour).padStart(2, '0')}:30`;
                          const isOverFull =
                            dragTarget?.dateKey === day.dateKey && dragTarget?.time === fullStr;
                          const isOverHalf =
                            dragTarget?.dateKey === day.dateKey && dragTarget?.time === halfStr;

                          return (
                            <div
                              key={hour}
                              className="absolute left-0 right-0 border-t border-[var(--card-border)]"
                              style={{
                                top: `${idx * WEEK_HOUR_HEIGHT}px`,
                                height: `${WEEK_HOUR_HEIGHT}px`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onQuickCreateAtDateTime(day.dateKey, fullStr)}
                                onDragOver={(e) => handleCellDragOver(e, day.dateKey, fullStr)}
                                onDragLeave={() => {
                                  if (isOverFull) setDragTarget(null);
                                }}
                                onDrop={(e) => handleCellDrop(e, day.dateKey, day.dow, fullStr)}
                                aria-label={`Nova tarefa em ${day.short} ${day.dayNumber} às ${fullStr}`}
                                className={`block w-full text-left transition-colors relative focus-visible:outline-none ${
                                  isOverFull
                                    ? 'bg-[var(--accent-tint)] ring-1 ring-inset ring-[var(--accent)]'
                                    : 'hover:bg-[var(--accent-tint)]/35'
                                }`}
                                style={{ height: `${WEEK_HALF_HEIGHT}px` }}
                              >
                                {isOverFull && (
                                  <span className="absolute left-1.5 top-1 text-[10px] font-mono font-semibold text-[var(--accent)] tabular-nums">
                                    {fullStr}
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => onQuickCreateAtDateTime(day.dateKey, halfStr)}
                                onDragOver={(e) => handleCellDragOver(e, day.dateKey, halfStr)}
                                onDragLeave={() => {
                                  if (isOverHalf) setDragTarget(null);
                                }}
                                onDrop={(e) => handleCellDrop(e, day.dateKey, day.dow, halfStr)}
                                aria-label={`Nova tarefa em ${day.short} ${day.dayNumber} às ${halfStr}`}
                                className={`block w-full text-left border-t border-dashed border-[var(--card-border)]/50 transition-colors relative focus-visible:outline-none ${
                                  isOverHalf
                                    ? 'bg-[var(--accent-tint)] ring-1 ring-inset ring-[var(--accent)]'
                                    : 'hover:bg-[var(--accent-tint)]/35'
                                }`}
                                style={{ height: `${WEEK_HALF_HEIGHT}px` }}
                              >
                                {isOverHalf && (
                                  <span className="absolute left-1.5 top-1 text-[10px] font-mono font-semibold text-[var(--accent)] tabular-nums">
                                    {halfStr}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })}

                        {/* LAYER 1: Background TimeBlocks */}
                        <div className="absolute inset-0 z-10 pointer-events-none px-0.5">
                          {layered.blocks.map(
                            ({ event, colIndex, totalCols, hasOverlappingForeground }) => {
                              const clampedStart = Math.max(event.startMin, visibleStartMin);
                              const clampedEnd = Math.min(event.endMin, 24 * 60);
                              const topPx =
                                ((clampedStart - visibleStartMin) / 60) * WEEK_HOUR_HEIGHT;
                              const rawHeight =
                                ((clampedEnd - clampedStart) / 60) * WEEK_HOUR_HEIGHT;
                              const heightPx = Math.max(26, rawHeight - 2);
                              const isTiny = heightPx < 44;
                              const widthPct = 100 / totalCols;
                              const leftPct = colIndex * widthPct;

                              const block = event.block;
                              const isFixed = block.type === 'fixed';
                              const pillarMeta = getResolvedPillarMeta(
                                block.pillar,
                                state.settings.customPillars
                              );

                              return (
                                <div
                                  key={event.id}
                                  className={`absolute h-auto rounded-lg border border-dashed border-l-[3px] px-1.5 py-1 text-left transition-opacity ${
                                    hasOverlappingForeground
                                      ? 'pointer-events-none'
                                      : 'pointer-events-auto hover:opacity-100'
                                  }`}
                                  style={{
                                    top: `${topPx + 1}px`,
                                    minHeight: `${heightPx}px`,
                                    left: `calc(${leftPct}% + 1px)`,
                                    width: `calc(${widthPct}% - 2px)`,
                                    backgroundColor: 'var(--accent-tint)',
                                    borderColor: 'var(--card-border)',
                                    borderLeftColor: hexToRgba(
                                      pillarMeta.hex,
                                      isFixed ? 0.85 : 0.6
                                    ),
                                    borderLeftStyle: 'solid',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => onEditTimeBlock(block)}
                                    title={`${block.title} (${block.startTime} – ${block.endTime})`}
                                    className="pointer-events-auto w-full text-left focus-visible:outline-none flex flex-col gap-0.5"
                                  >
                                    {/* Mobile Row 1: Icon + Pillar Dot + Compact Time */}
                                    <div className="flex md:hidden items-center gap-1 min-w-0">
                                      {isFixed ? (
                                        <Lock className="h-2.5 w-2.5 text-[var(--accent)] shrink-0" />
                                      ) : (
                                        <Layers className="h-2.5 w-2.5 text-[var(--accent)] shrink-0" />
                                      )}
                                      <span
                                        className="h-1.5 w-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: pillarMeta.hex }}
                                        aria-hidden="true"
                                      />
                                      <span className="text-[10px] font-mono font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                                        {block.startTime}–{block.endTime}
                                      </span>
                                    </div>

                                    {/* Mobile Row 2 (100% width title) / Desktop inline layout */}
                                    <div className="flex items-start gap-1 min-w-0 w-full">
                                      <span className="hidden md:inline-flex shrink-0 self-start mt-0.5">
                                        {isFixed ? (
                                          <Lock className="h-2.5 w-2.5 text-[var(--accent)]" />
                                        ) : (
                                          <Layers className="h-2.5 w-2.5 text-[var(--accent)]" />
                                        )}
                                      </span>
                                      <span className="block w-full md:w-auto text-[11px] md:text-[10px] font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug min-w-0 flex-1">
                                        {block.title}
                                      </span>
                                    </div>
                                    {!isTiny && !hasOverlappingForeground && (
                                      <span className="hidden md:block text-[9px] font-mono text-[var(--text-muted)] tabular-nums">
                                        {block.startTime}–{block.endTime}
                                      </span>
                                    )}
                                  </button>
                                </div>
                              );
                            }
                          )}
                        </div>

                        {/* LAYER 2: Foreground Tasks & Events */}
                        <div className="absolute inset-0 z-20 pointer-events-none px-0.5">
                          {layered.tasks.map(
                            ({
                              event,
                              colIndex,
                              totalCols,
                              alignedBlock,
                              overlapsDifferentPillarBlock,
                              hasAnyConflict,
                              conflictSummary,
                            }) => {
                              const clampedStart = Math.max(event.startMin, visibleStartMin);
                              const clampedEnd = Math.min(event.endMin, 24 * 60);
                              const rawTopPx =
                                ((clampedStart - visibleStartMin) / 60) * WEEK_HOUR_HEIGHT;
                              const rawHeight =
                                ((clampedEnd - clampedStart) / 60) * WEEK_HOUR_HEIGHT;

                              const isNestedSamePillar =
                                alignedBlock !== null && !overlapsDifferentPillarBlock;
                              const blockClampedStart = alignedBlock
                                ? Math.max(alignedBlock.startMin, visibleStartMin)
                                : -999;
                              const headerReservePx =
                                isNestedSamePillar && clampedStart - blockClampedStart < 20
                                  ? 18
                                  : 0;

                              const topPx = rawTopPx + headerReservePx;
                              const heightPx = Math.max(24, rawHeight - headerReservePx - 2);

                              let leftStyle: string;
                              let widthStyle: string;
                              if (isNestedSamePillar) {
                                const pad = totalCols === 1 ? 6 : 4;
                                if (totalCols === 1) {
                                  leftStyle = `${pad}px`;
                                  widthStyle = `calc(100% - ${pad * 2}px)`;
                                } else {
                                  const leftGap = colIndex > 0 ? 1 : 0;
                                  const rightGap = colIndex < totalCols - 1 ? 1 : 0;
                                  leftStyle = `calc(${pad}px + (100% - ${pad * 2}px) * ${colIndex / totalCols} + ${leftGap}px)`;
                                  widthStyle = `calc((100% - ${pad * 2}px) / ${totalCols} - ${leftGap + rightGap}px)`;
                                }
                              } else {
                                const insetPct = overlapsDifferentPillarBlock ? 8 : 0;
                                const usablePct = 100 - insetPct;
                                const widthPct = usablePct / totalCols;
                                const leftPct = insetPct + colIndex * widthPct;
                                leftStyle = `calc(${leftPct}% + 1px)`;
                                widthStyle = `calc(${widthPct}% - 2px)`;
                              }

                              const task = event.task;
                              const isProjected = Boolean(event.isProjectedRecurrence);
                              const isEvent = task.itemType === 'event';
                              const isDone =
                                !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                              const pillarMeta = getResolvedPillarMeta(
                                task.pillar,
                                state.settings.customPillars
                              );

                              const solidBg = isDark
                                ? isDone
                                  ? '#15151D'
                                  : blendHexOnSolid(
                                      pillarMeta.hex,
                                      '#181822',
                                      isEvent ? 0.25 : 0.17
                                    )
                                : isDone
                                  ? '#F3F4F8'
                                  : blendHexOnSolid(
                                      pillarMeta.hex,
                                      '#FFFFFF',
                                      isEvent ? 0.19 : 0.12
                                    );

                              const cardBorderColor = hasAnyConflict
                                ? 'rgba(249, 211, 84, 0.72)'
                                : hexToRgba(
                                    pillarMeta.hex,
                                    isEvent ? 0.75 : isDark ? 0.56 : 0.45
                                  );

                              return (
                                <div
                                  key={event.id}
                                  draggable={!isDone && !isProjected}
                                  onDragStart={(e) => handleTaskDragStart(e, task.id)}
                                  onDragEnd={handleTaskDragEnd}
                                  className={`pointer-events-auto group/card absolute h-auto rounded-lg border px-1.5 py-1 hover:z-30 shadow-xs transition-all duration-150 ${
                                    isDone ? 'opacity-75' : ''
                                  } ${
                                    draggingTaskId === task.id
                                      ? 'opacity-45 ring-2 ring-[var(--accent)]'
                                      : ''
                                  }`}
                                  style={{
                                    top: `${topPx + 1}px`,
                                    minHeight: `${heightPx}px`,
                                    left: leftStyle,
                                    width: widthStyle,
                                    backgroundColor: solidBg,
                                    borderColor: cardBorderColor,
                                  }}
                                >
                                  <div className="flex flex-col gap-1 md:flex-row md:items-start md:gap-1">
                                    {/* Mobile Row 1: Checkbox/Event + Pillar Dot + Compact Time (unwrapped on md+) */}
                                    <div className="flex items-center gap-1 min-w-0 md:contents">
                                      {!isEvent ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleTaskCompleted(task.id, day.dateKey);
                                          }}
                                          aria-label={`Alternar conclusão de ${task.title}`}
                                          className="md:mt-0.5 shrink-0 md:self-start"
                                        >
                                          <span
                                            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                                              isDone
                                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                                : 'border-[var(--text-muted)]/60 hover:border-[var(--accent)]'
                                            }`}
                                          >
                                            {isDone && (
                                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                                            )}
                                          </span>
                                        </button>
                                      ) : (
                                        <Calendar className="md:hidden h-3 w-3 text-[var(--accent)] shrink-0" />
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => onEditTaskFull(task)}
                                        className="md:hidden flex items-center gap-1 min-w-0 flex-1 text-left focus-visible:outline-none"
                                      >
                                        <span
                                          className="h-1.5 w-1.5 rounded-full shrink-0"
                                          style={{ backgroundColor: pillarMeta.hex }}
                                          aria-hidden="true"
                                        />
                                        <span className="text-[10.5px] font-mono font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                                          {task.startTime}
                                        </span>
                                      </button>
                                    </div>

                                    {/* Mobile Row 2 (100% width title) / Desktop inline column */}
                                    <button
                                      type="button"
                                      onClick={() => onEditTaskFull(task)}
                                      title={
                                        conflictSummary
                                          ? `${task.title} · ${conflictSummary}`
                                          : task.title
                                      }
                                      className="w-full md:w-auto text-left min-w-0 md:flex-1 focus-visible:outline-none"
                                    >
                                      <p
                                        className={`w-full text-[11px] md:text-[10.5px] font-semibold whitespace-normal break-words leading-snug ${
                                          isDone
                                            ? 'line-through text-[var(--text-muted)]'
                                            : 'text-[var(--text-main)]'
                                        }`}
                                      >
                                        {task.title}
                                      </p>
                                      <span className="hidden md:block text-[9.5px] font-mono tabular-nums text-[var(--text-muted)]">
                                        {task.startTime}
                                      </span>
                                    </button>

                                    {!isEvent && !isDone && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openFocusMode(task.id);
                                        }}
                                        title="Focar"
                                        aria-label={`Iniciar Modo Foco para ${task.title}`}
                                        className="hidden md:group-hover/card:flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-white shrink-0 self-start"
                                      >
                                        <Play className="h-2.5 w-2.5 fill-current" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            }
                          )}
                        </div>

                        {/* Live Now Line inside Today's column */}
                        {day.isToday && nowIndicatorVisible && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 right-0 z-30 flex items-center"
                            style={{ top: `${nowTopPx}px`, transform: 'translateY(-50%)' }}
                          >
                            <span
                              className="h-2 w-2 -ml-1 rounded-full bg-[var(--accent)] shrink-0"
                              style={{ boxShadow: '0 0 8px var(--accent)' }}
                            />
                            <div className="h-[1.5px] flex-1 bg-[var(--accent)]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
