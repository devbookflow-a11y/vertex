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
  LayoutList,
  Layers,
  Lock,
  Plane,
  Play,
  Repeat,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  CalendarItemFilter,
  Task,
  TimeBlock,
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
  hideEarlyHours: boolean;
  onToggleHideEarlyHours: () => void;
  onQuickCreateAtDateTime: (dateKey: string, startTime: string) => void;
  onEditTaskFull: (task: Task) => void;
  onEditTimeBlock: (block: TimeBlock) => void;
  onCreateTimeBlock: () => void;
}

const WEEK_HOUR_HEIGHT = 64; // px per hour for 7-column density
const WEEK_HALF_HEIGHT = WEEK_HOUR_HEIGHT / 2;

interface AllDayChip {
  id: string;
  kind: 'holiday' | 'task' | 'milestone' | 'goal' | 'people' | 'trip' | 'home';
  label: string;
  dotColor?: string;
  task?: Task;
  isProjected?: boolean;
  onClick: () => void;
}

export const WeekTimeline24h: React.FC<WeekTimeline24hProps> = ({
  selectedDate,
  itemFilter = 'all',
  onSelectDate,
  onOpenDay24h,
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
    navigateTo,
    showToast,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const isDark = state.settings.theme === 'dark';
  const weekStartsOn: WeekStartDay = state.settings.weekStartsOn ?? 'monday';

  // Optional toggle to also view the classic weekly pillar backlog triage board
  const [subMode, setSubMode] = useState<'grid24h' | 'backlog'>('grid24h');
  const [showBlocksAllWeek, setShowBlocksAllWeek] = useState(true);
  const [expandAllDayRow, setExpandAllDayRow] = useState(false);

  // Drag & drop state across both columns (days) and rows (hours)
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

  const weekContainsToday = useMemo(
    () => weekDays.some((d) => d.isToday),
    [weekDays]
  );

  // Auto-scroll smoothly near current hour (or 08:00 for other weeks)
  useEffect(() => {
    if (subMode !== 'grid24h') return;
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

  // Index Life OS events + tasks for each of the 7 week columns
  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        allDayChips: AllDayChip[];
        layered: LayeredTimelineLayout;
        scheduledCount: number;
        unscheduledCount: number;
        totalEvents: number;
      }
    >();

    for (const day of weekDays) {
      const occurrences = getTaskOccurrencesOnDate(state.tasks, day.dateKey);
      // Include active Top 3 tasks strictly for today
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

      // 0. Active Holidays (always visible at top of day column)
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
        // 1. Milestones & Goal deadlines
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

        // 2. Birthdays & Important Dates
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

        // 3. Trips spanning this day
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

        // 4. Home Maintenances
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

      // 5. Tasks & Events split into Unscheduled (All-Day strip) vs Scheduled (24h grid)
      const events: TimelineEvent[] = [];
      let scheduledCount = 0;
      let unscheduledCount = 0;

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

      // 6. TimeBlocks filtered by weekday, validity range (startDate/endDate) and active holidays
      const blocksToShow =
        itemFilter === 'all'
          ? (day.isToday
              ? state.timeBlocks
              : showBlocksAllWeek
                ? state.timeBlocks.filter((b) => b.type === 'fixed')
                : []
            ).filter((b) => isTimeBlockActiveOnDate(b, day.dateKey, state.holidays))
          : [];

      for (const block of blocksToShow) {
        const s = parseTimeToMinutes(block.startTime);
        const e = parseTimeToMinutes(block.endTime);
        if (s === null) continue;
        const endMin = e !== null && e > s ? Math.min(1440, e) : Math.min(1440, s + 60);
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

      map.set(day.dateKey, {
        allDayChips,
        layered: computeLayeredTimelineLayout(events),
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
    dayDataMap.forEach((v) => {
      scheduled += v.scheduledCount;
      unscheduled += v.unscheduledCount;
      conflicts += v.layered.conflictCount;
    });
    return { scheduled, unscheduled, conflicts };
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-2.5">
          <span className="text-xs text-muted-foreground">
            Visualizando calibragem semanal por pilares e backlog
          </span>
          <button
            type="button"
            onClick={() => setSubMode('grid24h')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8057E3] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>Voltar para Grade 7×24h</span>
          </button>
        </div>
        <WeekTab embedded />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* MOBILE (< 768px): 7-Day Selector Bar + Full Day 24h Timeline with Swipe */}
      <div
        className="md:hidden space-y-3"
        onTouchStart={handleMobileTouchStart}
        onTouchEnd={handleMobileTouchEnd}
      >
        <div className="rounded-2xl border border-border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateKey(selectedDate, -1))}
              aria-label="Dia anterior"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-secondary text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-muted-foreground">
              Deslize ou toque para trocar o dia
            </span>
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateKey(selectedDate, 1))}
              aria-label="Próximo dia"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-secondary text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((day) => {
              const isSelected = day.dateKey === selectedDate;
              const info = dayDataMap.get(day.dateKey);
              const hasItems = (info?.totalEvents ?? 0) > 0;

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={`flex flex-col items-center justify-center rounded-xl py-2 px-1 transition-all duration-150 ${
                    isSelected
                      ? 'bg-[#8057E3] text-white shadow-xs'
                      : day.isToday
                        ? 'border border-[#8057E3]/60 bg-[#8057E3]/10 text-foreground'
                        : 'bg-secondary/50 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="text-[10px] font-medium leading-none">{day.short}</span>
                  <span className="mt-1 text-sm font-semibold tabular-nums leading-none">
                    {day.dayNumber}
                  </span>
                  <span
                    className={`mt-1.5 h-1 w-1 rounded-full ${
                      hasItems
                        ? isSelected
                          ? 'bg-white'
                          : 'bg-[#8057E3]'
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
          onQuickCreateAtDateTime={onQuickCreateAtDateTime}
          onEditTaskFull={onEditTaskFull}
          onEditTimeBlock={onEditTimeBlock}
          onCreateTimeBlock={onCreateTimeBlock}
        />
      </div>

      {/* DESKTOP (>= 768px): Full 7-Column × 24-Hour Google Calendar Grid */}
      <section
        aria-label="Grade semanal de 7 dias por 24 horas"
        className="hidden md:flex flex-col rounded-2xl border border-border bg-card overflow-hidden"
      >
        {/* Subtle Week Utility Bar */}
        <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">
              {weekSummary.scheduled}{' '}
              {itemFilter === 'events'
                ? weekSummary.scheduled === 1
                  ? 'evento na grade'
                  : 'eventos na grade'
                : weekSummary.scheduled === 1
                  ? 'agendado'
                  : 'agendados'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {weekSummary.unscheduled}{' '}
              {itemFilter === 'events' ? 'dia inteiro' : 'sem horário'}
            </span>
            {weekSummary.conflicts > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#B88900] dark:text-[#F9D354] tabular-nums">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>{weekSummary.conflicts} em sobreposição</span>
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-[11px]">
              Arraste itens entre dias/horas ou clique em uma célula para criar
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {itemFilter === 'all' && (
              <button
                type="button"
                onClick={() => setShowBlocksAllWeek((v) => !v)}
                aria-pressed={showBlocksAllWeek}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  showBlocksAllWeek
                    ? 'border-[#8057E3]/50 bg-[#8057E3]/15 text-[#8057E3] dark:text-[#C4B0F7]'
                    : 'border-input bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                <Lock className="h-3 w-3" />
                <span>Blocos fixos na semana</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSubMode('backlog')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors whitespace-nowrap"
            >
              <LayoutList className="h-3 w-3" />
              <span>Backlog & Pilares</span>
            </button>
          </div>
        </div>

        {/* Sticky 7-Column Weekday Headers */}
        <div className="flex border-b border-border bg-card shrink-0">
          <div className="w-14 shrink-0 border-r border-border/70 dark:border-white/[0.06] flex items-center justify-center">
            <span className="text-[10px] font-medium text-muted-foreground tabular-nums">24h</span>
          </div>
          <div className="grid grid-cols-7 flex-1 divide-x divide-border/60 dark:divide-white/[0.05]">
            {weekDays.map((day) => {
              const isSelected = day.dateKey === selectedDate;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onOpenDay24h(day.dateKey)}
                  title={`Abrir Timeline 24h de ${day.full}, ${day.dayNumber} ${day.monthShort}`}
                  className={`group flex flex-col items-center justify-center py-2.5 px-1 transition-colors focus-visible:outline-none focus-visible:bg-accent/60 ${
                    day.isToday
                      ? 'border-t-2 border-t-[#8057E3] bg-[#8057E3]/[0.06]'
                      : isSelected
                        ? 'border-t-2 border-t-transparent bg-accent/40'
                        : 'border-t-2 border-t-transparent hover:bg-accent/35'
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium uppercase tracking-wider ${
                      day.isToday ? 'text-[#8057E3] dark:text-[#C4B0F7]' : 'text-muted-foreground'
                    }`}
                  >
                    {day.short}
                  </span>
                  <span
                    className={`mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors ${
                      day.isToday
                        ? 'bg-[#8057E3] text-white shadow-xs'
                        : isSelected
                          ? 'bg-foreground/10 text-foreground'
                          : 'text-foreground group-hover:bg-accent'
                    }`}
                  >
                    {day.dayNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* All-Day / Unscheduled Strip ("Dia inteiro / Sem horário") */}
        <div className="flex border-b border-border bg-muted/25 dark:bg-[#0E0E14] shrink-0">
          <div className="w-14 shrink-0 border-r border-border/70 dark:border-white/[0.06] px-1 py-2 flex flex-col items-center justify-start gap-1">
            <span className="text-[10px] font-medium text-muted-foreground text-center leading-tight">
              Sem hora
            </span>
            {maxAllDayCount > 3 && (
              <button
                type="button"
                onClick={() => setExpandAllDayRow((v) => !v)}
                className="text-[10px] font-semibold text-primary hover:underline"
              >
                {expandAllDayRow ? 'Menos' : 'Todos'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-7 flex-1 divide-x divide-border/60 dark:divide-white/[0.05]">
            {weekDays.map((day) => {
              const chips = dayDataMap.get(day.dateKey)?.allDayChips ?? [];
              const visibleChips = expandAllDayRow ? chips : chips.slice(0, 3);
              const hiddenCount = Math.max(0, chips.length - visibleChips.length);

              return (
                <div
                  key={`allday_${day.dateKey}`}
                  className={`p-1.5 space-y-1 min-h-[42px] ${
                    day.isToday ? 'bg-[#8057E3]/[0.03]' : ''
                  }`}
                >
                  {visibleChips.map((chip) => {
                    if (chip.kind === 'task' && chip.task) {
                      const task = chip.task;
                      const isEvent = task.itemType === 'event';
                      const isDone = !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                      const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          draggable={!isDone && !chip.isProjected}
                          onDragStart={(e) => handleTaskDragStart(e, task.id)}
                          onDragEnd={handleTaskDragEnd}
                          onClick={chip.onClick}
                          title={`${isEvent ? 'Evento: ' : ''}${task.title}${recSummary ? ` · ↻ ${recSummary}` : ''} — arraste para agendar horário ou clique para editar`}
                          className={`w-full flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-left text-[11px] transition-colors hover:border-[#8057E3]/60 ${
                            isEvent
                              ? 'border-[#8057E3]/45 bg-[#8057E3]/[0.10] text-foreground'
                              : 'border-border/80 bg-card text-foreground'
                          } ${isDone ? 'opacity-55 line-through text-muted-foreground' : ''} ${
                            !isDone && !chip.isProjected ? 'cursor-grab active:cursor-grabbing' : ''
                          }`}
                        >
                          {isEvent ? (
                            <Calendar
                              className="h-2.5 w-2.5 shrink-0"
                              style={{ color: chip.dotColor ?? '#8057E3' }}
                              aria-hidden="true"
                            />
                          ) : (
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: chip.dotColor ?? '#8057E3' }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate font-medium flex-1">{chip.label}</span>
                          {recSummary && (
                            <Repeat
                              className="h-2.5 w-2.5 text-primary shrink-0"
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
                        ? 'border-[#F9D354]/45 bg-[#F9D354]/14 text-[#D9A600] dark:text-[#F9D354] font-semibold'
                        : chip.kind === 'milestone' || chip.kind === 'goal'
                          ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                          : chip.kind === 'people'
                            ? 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            : chip.kind === 'trip'
                              ? 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                              : 'border-orange-500/35 bg-orange-500/12 text-orange-700 dark:text-orange-300';

                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={chip.onClick}
                        title={chip.label}
                        className={`w-full flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[10px] font-medium hover:opacity-85 transition-opacity ${tone}`}
                      >
                        <Icon className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{chip.label}</span>
                      </button>
                    );
                  })}

                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandAllDayRow(true)}
                      className="w-full text-left px-1 text-[10px] font-semibold text-primary hover:underline tabular-nums"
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
          className="relative overflow-y-auto max-h-[calc(100vh-300px)] min-h-[500px] bg-background/60 dark:bg-[#09090D]"
        >
          <div className="relative flex select-none" style={{ height: `${totalGridHeight}px` }}>
            {/* Fixed Left Time Ruler */}
            <div className="w-14 shrink-0 border-r border-border/70 dark:border-white/[0.06] relative bg-card/40 dark:bg-[#0D0D12]">
              {hours.map((hour, idx) => (
                <div
                  key={hour}
                  className="absolute left-0 right-0 pr-2 text-right"
                  style={{ top: `${idx * WEEK_HOUR_HEIGHT}px`, height: `${WEEK_HOUR_HEIGHT}px` }}
                >
                  <span
                    className={`inline-block text-[10px] font-medium tabular-nums text-muted-foreground ${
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
                  <span className="inline-block rounded bg-[#8057E3] px-1 py-0.5 text-[9px] font-semibold text-white tabular-nums">
                    {nowFormatted}
                  </span>
                </div>
              )}
            </div>

            {/* 7 Day Columns */}
            <div className="grid grid-cols-7 flex-1 divide-x divide-border/60 dark:divide-white/[0.05]">
              {weekDays.map((day) => {
                const layered = dayDataMap.get(day.dateKey)?.layered ?? {
                  blocks: [],
                  tasks: [],
                  conflictCount: 0,
                };

                return (
                  <div
                    key={`col_${day.dateKey}`}
                    className={`relative min-w-0 ${day.isToday ? 'bg-[#8057E3]/[0.025]' : ''}`}
                    style={{ height: `${totalGridHeight}px` }}
                  >
                    {/* Interactive Hour & Half-Hour Cells */}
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
                          className="absolute left-0 right-0 border-t border-border/70 dark:border-white/[0.06]"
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
                            className={`block w-full text-left transition-colors relative focus-visible:outline-none focus-visible:bg-[#8057E3]/10 ${
                              isOverFull
                                ? 'bg-[#8057E3]/22 ring-1 ring-inset ring-[#8057E3]'
                                : 'hover:bg-accent/30 dark:hover:bg-white/[0.03]'
                            }`}
                            style={{ height: `${WEEK_HALF_HEIGHT}px` }}
                          >
                            {isOverFull && (
                              <span className="absolute left-1.5 top-1 text-[10px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] tabular-nums">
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
                            className={`block w-full text-left border-t border-border/25 dark:border-white/[0.025] transition-colors relative focus-visible:outline-none focus-visible:bg-[#8057E3]/10 ${
                              isOverHalf
                                ? 'bg-[#8057E3]/22 ring-1 ring-inset ring-[#8057E3]'
                                : 'hover:bg-accent/30 dark:hover:bg-white/[0.03]'
                            }`}
                            style={{ height: `${WEEK_HALF_HEIGHT}px` }}
                          >
                            {isOverHalf && (
                              <span className="absolute left-1.5 top-1 text-[10px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] tabular-nums">
                                {halfStr}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}

                    {/* LAYER 1 (z-10): Background Anchor Layer — Fixed & Thematic TimeBlocks */}
                    <div className="absolute inset-0 z-10 pointer-events-none px-0.5">
                      {layered.blocks.map(
                        ({ event, colIndex, totalCols, hasOverlappingForeground }) => {
                          const clampedStart = Math.max(event.startMin, visibleStartMin);
                          const clampedEnd = Math.min(event.endMin, 24 * 60);
                          const topPx = ((clampedStart - visibleStartMin) / 60) * WEEK_HOUR_HEIGHT;
                          const rawHeight = ((clampedEnd - clampedStart) / 60) * WEEK_HOUR_HEIGHT;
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
                              className={`absolute rounded-lg border border-dashed border-l-[3px] px-1.5 py-1 text-left overflow-hidden transition-opacity ${
                                hasOverlappingForeground
                                  ? 'pointer-events-none'
                                  : 'pointer-events-auto hover:opacity-100'
                              }`}
                              style={{
                                top: `${topPx + 1}px`,
                                height: `${heightPx}px`,
                                left: `calc(${leftPct}% + 1px)`,
                                width: `calc(${widthPct}% - 2px)`,
                                backgroundColor: isDark
                                  ? isFixed
                                    ? 'rgba(22, 22, 32, 0.56)'
                                    : 'rgba(20, 20, 30, 0.42)'
                                  : isFixed
                                    ? 'rgba(241, 243, 249, 0.72)'
                                    : 'rgba(248, 249, 252, 0.64)',
                                borderColor: isDark
                                  ? 'rgba(255, 255, 255, 0.12)'
                                  : 'rgba(15, 23, 42, 0.14)',
                                borderLeftColor: hexToRgba(pillarMeta.hex, isFixed ? 0.8 : 0.55),
                                borderLeftStyle: 'solid',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onEditTimeBlock(block)}
                                title={`${block.title} (${block.startTime} – ${block.endTime}) · ${isFixed ? 'Bloco Fixo' : 'Temático'}`}
                                className="pointer-events-auto max-w-full text-left focus-visible:outline-none"
                              >
                                <div className="flex items-center gap-1 min-w-0">
                                  {isFixed ? (
                                    <Lock className="h-2.5 w-2.5 text-muted-foreground/80 shrink-0" />
                                  ) : (
                                    <Layers className="h-2.5 w-2.5 text-muted-foreground/80 shrink-0" />
                                  )}
                                  <span className="text-[10px] font-semibold text-foreground/75 truncate">
                                    {block.title}
                                  </span>
                                </div>
                                {!isTiny && !hasOverlappingForeground && (
                                  <span className="block text-[9px] text-muted-foreground/85 tabular-nums truncate mt-0.5">
                                    {block.startTime}–{block.endTime}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        }
                      )}
                    </div>

                    {/* LAYER 2 (z-20): Interactive Foreground Layer — Solid Tasks & Events */}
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

                          // Same-pillar nesting: preserve the block title at top when task begins near block start
                          const isNestedSamePillar =
                            alignedBlock !== null && !overlapsDifferentPillarBlock;
                          const blockClampedStart = alignedBlock
                            ? Math.max(alignedBlock.startMin, visibleStartMin)
                            : -999;
                          const headerReservePx =
                            isNestedSamePillar && clampedStart - blockClampedStart < 20 ? 18 : 0;

                          const topPx = rawTopPx + headerReservePx;
                          const heightPx = Math.max(24, rawHeight - headerReservePx - 2);
                          const isTiny = heightPx < 44;

                          // Horizontal layout:
                          // - Same-pillar nested: symmetrical 8px inner inset (5px when split into multiple columns)
                          // - Divergent-pillar overlap: 8% right indent so the conflicting block rail stays legible
                          // - Standalone: standard column split
                          let leftStyle: string;
                          let widthStyle: string;
                          if (isNestedSamePillar) {
                            const pad = totalCols === 1 ? 8 : 5;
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
                          const isDone = !isEvent && isTaskCompletedOnDate(task, day.dateKey);
                          const recSummary = formatRecurrenceSummary(
                            task.recurrence,
                            task.recurrenceRule
                          );
                          const pillarMeta = getResolvedPillarMeta(
                            task.pillar,
                            state.settings.customPillars
                          );

                          // 100% opaque solid background so underlying TimeBlock text never bleeds through
                          const solidBg = isDark
                            ? isDone
                              ? '#15151D'
                              : blendHexOnSolid(pillarMeta.hex, '#181822', isEvent ? 0.25 : 0.17)
                            : isDone
                              ? '#F3F4F8'
                              : blendHexOnSolid(pillarMeta.hex, '#FFFFFF', isEvent ? 0.19 : 0.12);

                          const cardBorderColor = hasAnyConflict
                            ? 'rgba(249, 211, 84, 0.72)'
                            : hexToRgba(pillarMeta.hex, isEvent ? 0.75 : isDark ? 0.56 : 0.45);

                          const accentLeftColor = hasAnyConflict
                            ? '#F9D354'
                            : isEvent
                              ? pillarMeta.hex
                              : undefined;

                          return (
                            <div
                              key={event.id}
                              draggable={!isDone && !isProjected}
                              onDragStart={(e) => handleTaskDragStart(e, task.id)}
                              onDragEnd={handleTaskDragEnd}
                              className={`pointer-events-auto group/wcard absolute rounded-lg border overflow-hidden transition-all duration-150 shadow-sm dark:shadow-[0_3px_10px_rgba(0,0,0,0.55)] ${
                                accentLeftColor ? 'border-l-[3px]' : ''
                              } ${isDone ? 'opacity-75' : ''} ${
                                draggingTaskId === task.id
                                  ? 'opacity-40 ring-2 ring-[#8057E3]'
                                  : ''
                              } ${
                                !isDone && !isProjected ? 'cursor-grab active:cursor-grabbing' : ''
                              }`}
                              style={{
                                top: `${topPx + 1}px`,
                                height: `${heightPx}px`,
                                left: leftStyle,
                                width: widthStyle,
                                backgroundColor: solidBg,
                                borderColor: cardBorderColor,
                                ...(accentLeftColor ? { borderLeftColor: accentLeftColor } : {}),
                              }}
                            >
                              <div className="h-full flex items-start gap-1 px-1.5 py-1">
                                {isEvent ? (
                                  <Calendar
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                    style={{ color: isDark ? '#FFFFFF' : pillarMeta.hex }}
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleTaskCompleted(task.id, day.dateKey);
                                    }}
                                    aria-label={
                                      isDone
                                        ? `Desmarcar ${task.title}`
                                        : `Concluir ${task.title}`
                                    }
                                    className="mt-0.5 flex h-3.5 w-3.5 items-center justify-center rounded border shrink-0 transition-colors"
                                    style={{
                                      backgroundColor: isDone ? '#8FD84A' : 'transparent',
                                      borderColor: isDone
                                        ? '#8FD84A'
                                        : isDark
                                          ? 'rgba(255,255,255,0.4)'
                                          : 'rgba(15,23,42,0.35)',
                                    }}
                                  >
                                    {isDone && (
                                      <Check className="h-2.5 w-2.5 text-[#050507] stroke-[3]" />
                                    )}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => onEditTaskFull(task)}
                                  title={
                                    conflictSummary
                                      ? `${task.title} · ${conflictSummary}`
                                      : recSummary
                                        ? `${task.title} · ↻ ${recSummary}`
                                        : task.title
                                  }
                                  className="min-w-0 flex-1 text-left focus-visible:outline-none"
                                >
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span
                                      className={`text-[11px] font-semibold leading-tight truncate ${
                                        isDone
                                          ? 'line-through text-muted-foreground'
                                          : 'text-foreground dark:text-white'
                                      }`}
                                    >
                                      {task.title}
                                    </span>
                                    {hasAnyConflict && (
                                      <span
                                        title={conflictSummary ?? 'Conflito de horário detectado'}
                                        aria-label={
                                          conflictSummary ?? 'Conflito de horário detectado'
                                        }
                                        className="inline-flex items-center shrink-0"
                                      >
                                        <AlertTriangle className="h-2.5 w-2.5 text-[#B88900] dark:text-[#F9D354]" />
                                      </span>
                                    )}
                                  </div>
                                  {!isTiny && (
                                    <span className="block text-[10px] text-foreground/70 dark:text-white/70 tabular-nums truncate">
                                      {task.startTime}
                                      {isEvent ? ' · Evento' : ''}
                                      {recSummary ? ` · ↻ ${recSummary}` : ''}
                                    </span>
                                  )}
                                </button>

                                {!isTiny && !isEvent && !isDone && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openFocusMode(task.id);
                                    }}
                                    title="Iniciar Modo Foco"
                                    aria-label={`Iniciar Modo Foco para ${task.title}`}
                                    className="opacity-0 group-hover/wcard:opacity-100 flex h-5 w-5 items-center justify-center rounded bg-[#8057E3] text-white shrink-0 transition-opacity"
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

                    {/* Live "Now" Electric Purple Line (z-30, strictly inside Today's column) */}
                    {day.isToday && nowIndicatorVisible && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 right-0 z-30 flex items-center"
                        style={{ top: `${nowTopPx}px`, transform: 'translateY(-50%)' }}
                      >
                        <span
                          className="h-2 w-2 -ml-[4px] rounded-full bg-[#8057E3] shrink-0"
                          style={{ boxShadow: '0 0 8px #8057E3' }}
                        />
                        <div className="h-[1.5px] flex-1 bg-[#8057E3]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
