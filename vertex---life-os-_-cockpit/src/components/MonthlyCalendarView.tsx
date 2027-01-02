import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Flag,
  Check,
  Clock,
  Repeat,
  ArrowUpRight,
  ExternalLink,
  Calendar,
  CalendarDays,
  CalendarClock,
  Lock,
  PauseCircle,
  Cake,
  Plane,
  Sparkles,
  Wrench,
  Download,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  CalendarItemFilter,
  DAYS_OF_WEEK,
  Goal,
  HOME_AREA_LABELS,
  Holiday,
  HomeMaintenance,
  PILLARS,
  PillarId,
  TRIP_STATUS_LABELS,
  Task,
  TimeBlock,
  Trip,
  VacationPeriod,
  WEEK_DAYS_MON_FIRST,
  WeekStartDay,
  YearMilestone,
  formatDateKeyBR,
  formatDateKeyLongPT,
  formatDateKeyShortPT,
  formatDuration,
  formatRecurrenceSummary,
  formatSafeUrl,
  getHolidaysOnDate,
  getMonthDayFromFlexibleDate,
  getResolvedPillarMeta,
  getTaskOccurrencesOnDate,
  getTodayDateKey,
  isDateInPause,
  isHabitScheduledOnDay,
  isHomeMaintenanceCompleted,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockActiveOnDate,
  isTimeBlockActiveOnDay,
  isTimeBlockSuppressedByHoliday,
  isTimeBlockWithinDateRange,
  parseDateKey,
  parseTimeToMinutes,
  sortTaskOccurrencesByTime,
  toDateKey,
} from '../types/planner';
import { PillarBadge } from './PillarBadge';
import {
  TaskPillarBar,
  TaskPillarTag,
  TaskSubtasksAccordion,
  TaskSubtasksToggleButton,
} from './TaskRowDecorators';

interface MonthlyCalendarViewProps {
  selectedDate?: string;
  itemFilter?: CalendarItemFilter;
  onSelectDate?: (dateKey: string) => void;
  onOpenDay24h?: (dateKey: string) => void;
  hideInternalMonthNav?: boolean;
  compactMode?: boolean;
  sidebarCols?: '4' | '5';
  onScheduleOnDate: (dateKey: string) => void;
  onEditTask: (task: Task) => void;
  onEditTimeBlock?: (block: TimeBlock) => void;
}

const SURFACE_CARD =
  'bento rounded-2xl text-[var(--text-main)] transition-colors duration-150';

interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

function buildMonthGrid(
  year: number,
  monthIndex: number,
  todayKey: string,
  weekStartsOn: WeekStartDay = 'monday'
): CalendarDayCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const rawDow = firstOfMonth.getDay(); // 0 = Dom .. 6 = Sab
  const leadingOffset = weekStartsOn === 'monday' ? (rawDow + 6) % 7 : rawDow;
  const gridStart = new Date(year, monthIndex, 1 - leadingOffset, 12, 0, 0);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = leadingOffset + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
      12,
      0,
      0
    );
    const key = toDateKey(d);
    cells.push({
      dateKey: key,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey,
    });
  }
  return cells;
}

export const MonthlyCalendarView: React.FC<MonthlyCalendarViewProps> = ({
  selectedDate: controlledSelectedDate,
  itemFilter = 'all',
  onSelectDate,
  onOpenDay24h,
  hideInternalMonthNav = false,
  compactMode = false,
  sidebarCols = '5',
  onScheduleOnDate,
  onEditTask,
  onEditTimeBlock,
}) => {
  const {
    state,
    top3Slots,
    toggleTaskCompleted,
    promoteTaskToToday,
    navigateTo,
    setIcsExportOpen,
    setHolidaysManagerOpen,
    openVacationModal,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [localYear, setLocalYear] = useState<number>(todayDate.getFullYear());
  const [localMonth, setLocalMonth] = useState<number>(todayDate.getMonth());
  const [localSelectedDate, setLocalSelectedDate] = useState<string>(todayKey);
  const [suspendedBlocksOpen, setSuspendedBlocksOpen] = useState<boolean>(false);
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Record<string, boolean>>({});
  const toggleSubtaskPanel = (taskId: string) => {
    setExpandedSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const selectedDateKey = controlledSelectedDate || localSelectedDate;
  const parsedSelected = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const viewYear = controlledSelectedDate ? parsedSelected.getFullYear() : localYear;
  const viewMonth = controlledSelectedDate ? parsedSelected.getMonth() : localMonth;

  const updateSelectedDate = (nextKey: string) => {
    if (onSelectDate) {
      onSelectDate(nextKey);
    } else {
      setLocalSelectedDate(nextKey);
      const parsed = parseDateKey(nextKey);
      setLocalYear(parsed.getFullYear());
      setLocalMonth(parsed.getMonth());
    }
  };

  const filledTop3Count = top3Slots.filter(Boolean).length;

  const monthTitle = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth, 1, 12, 0, 0));
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [viewYear, viewMonth]);

  const weekStartsOn: WeekStartDay = state.settings.weekStartsOn ?? 'monday';
  const weekdayHeaders = weekStartsOn === 'monday' ? WEEK_DAYS_MON_FIRST : DAYS_OF_WEEK;

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, todayKey, weekStartsOn),
    [viewYear, viewMonth, todayKey, weekStartsOn]
  );

  const goalsByDate = useMemo(() => {
    const map = new Map<string, Goal[]>();
    for (const g of state.goals) {
      if (!g.targetDate) continue;
      const list = map.get(g.targetDate) ?? [];
      list.push(g);
      map.set(g.targetDate, list);
    }
    return map;
  }, [state.goals]);

  const yearMilestonesByDate = useMemo(() => {
    const map = new Map<string, YearMilestone[]>();
    for (const m of state.yearMilestones) {
      if (!m.date) continue;
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [state.yearMilestones]);

  // Wave 3 Lifestyle events indexed for Monthly Radar
  const peopleEventsByMonthDay = useMemo(() => {
    const map = new Map<
      string,
      { id: string; personName: string; label: string; isBirthday: boolean }[]
    >();
    for (const person of state.people) {
      const bdayMd = getMonthDayFromFlexibleDate(person.birthday);
      if (bdayMd) {
        const list = map.get(bdayMd) ?? [];
        list.push({
          id: `${person.id}_bday`,
          personName: person.name,
          label: 'Aniversário',
          isBirthday: true,
        });
        map.set(bdayMd, list);
      }
      for (const imp of person.importantDates) {
        const impMd = getMonthDayFromFlexibleDate(imp.date);
        if (!impMd) continue;
        const list = map.get(impMd) ?? [];
        list.push({
          id: `${person.id}_${imp.id}`,
          personName: person.name,
          label: imp.label,
          isBirthday: false,
        });
        map.set(impMd, list);
      }
    }
    return map;
  }, [state.people]);

  const maintenancesByDate = useMemo(() => {
    const map = new Map<string, HomeMaintenance[]>();
    for (const m of state.homeMaintenances) {
      if (isHomeMaintenanceCompleted(m) || !m.nextDueDate) continue;
      const list = map.get(m.nextDueDate) ?? [];
      list.push(m);
      map.set(m.nextDueDate, list);
    }
    return map;
  }, [state.homeMaintenances]);

  const activeTrips = useMemo(
    () => state.trips.filter((t) => t.status !== 'completed' && t.startDate && t.endDate),
    [state.trips]
  );

  const cellMetadata = useMemo(() => {
    const map = new Map<
      string,
      {
        holidays: Holiday[];
        vacationPause: VacationPeriod | null;
        occurrences: ReturnType<typeof getTaskOccurrencesOnDate>;
        goals: Goal[];
        milestones: YearMilestone[];
        peopleEvents: { id: string; personName: string; label: string; isBirthday: boolean }[];
        trips: Trip[];
        maintenances: HomeMaintenance[];
        pillarDots: PillarId[];
        totalItems: number;
      }
    >();

    for (const cell of cells) {
      const holidays = getHolidaysOnDate(state.holidays, cell.dateKey);
      const vacationPause = isDateInPause(cell.dateKey, state.vacation_periods);
      const rawOccurrences = getTaskOccurrencesOnDate(
        state.tasks,
        cell.dateKey,
        state.vacation_periods
      );
      const filteredOccurrences = rawOccurrences.filter(({ task }) => {
        if (itemFilter === 'tasks') return task.itemType !== 'event';
        if (itemFilter === 'events') return task.itemType === 'event';
        return true;
      });
      const occurrences = sortTaskOccurrencesByTime(filteredOccurrences);
      const includeContext = itemFilter === 'all';
      const goals = includeContext ? (goalsByDate.get(cell.dateKey) ?? []) : [];
      const milestones = includeContext ? (yearMilestonesByDate.get(cell.dateKey) ?? []) : [];
      const md = cell.dateKey.slice(5);
      const peopleEvents = includeContext ? (peopleEventsByMonthDay.get(md) ?? []) : [];
      const trips = includeContext
        ? activeTrips.filter((t) => cell.dateKey >= t.startDate && cell.dateKey <= t.endDate)
        : [];
      const maintenances = includeContext ? (maintenancesByDate.get(cell.dateKey) ?? []) : [];
      const pillarDots: PillarId[] = [
        ...milestones.map((m) => m.pillarId),
        ...goals.map((g) => g.pillarId),
        ...occurrences.map((o) => o.task.pillar),
      ];
      map.set(cell.dateKey, {
        holidays,
        vacationPause,
        occurrences,
        goals,
        milestones,
        peopleEvents,
        trips,
        maintenances,
        pillarDots,
        totalItems:
          occurrences.length +
          goals.length +
          milestones.length +
          peopleEvents.length +
          trips.length +
          maintenances.length,
      });
    }
    return map;
  }, [
    cells,
    itemFilter,
    state.holidays,
    state.vacation_periods,
    state.tasks,
    goalsByDate,
    yearMilestonesByDate,
    peopleEventsByMonthDay,
    activeTrips,
    maintenancesByDate,
  ]);

  const selectedOccurrences = useMemo(() => {
    const raw = getTaskOccurrencesOnDate(state.tasks, selectedDateKey, state.vacation_periods);
    const filtered =
      itemFilter === 'tasks'
        ? raw.filter((o) => o.task.itemType !== 'event')
        : itemFilter === 'events'
          ? raw.filter((o) => o.task.itemType === 'event')
          : raw;
    return sortTaskOccurrencesByTime(filtered);
  }, [state.tasks, state.vacation_periods, selectedDateKey, itemFilter]);
  const selectedGoals = useMemo(
    () => (itemFilter === 'all' ? (goalsByDate.get(selectedDateKey) ?? []) : []),
    [itemFilter, goalsByDate, selectedDateKey]
  );
  const selectedMilestones = useMemo(
    () => (itemFilter === 'all' ? (yearMilestonesByDate.get(selectedDateKey) ?? []) : []),
    [itemFilter, yearMilestonesByDate, selectedDateKey]
  );
  const selectedPeopleEvents = useMemo(
    () =>
      itemFilter === 'all' ? (peopleEventsByMonthDay.get(selectedDateKey.slice(5)) ?? []) : [],
    [itemFilter, peopleEventsByMonthDay, selectedDateKey]
  );
  const selectedTrips = useMemo(
    () =>
      itemFilter === 'all'
        ? activeTrips.filter((t) => selectedDateKey >= t.startDate && selectedDateKey <= t.endDate)
        : [],
    [itemFilter, activeTrips, selectedDateKey]
  );
  const selectedMaintenances = useMemo(
    () => (itemFilter === 'all' ? (maintenancesByDate.get(selectedDateKey) ?? []) : []),
    [itemFilter, maintenancesByDate, selectedDateKey]
  );
  const selectedLifestyleCount =
    selectedPeopleEvents.length + selectedTrips.length + selectedMaintenances.length;
  const selectedTotalCount =
    selectedOccurrences.length +
    selectedGoals.length +
    selectedMilestones.length +
    selectedLifestyleCount;
  const selectedDow = useMemo(
    () => parseDateKey(selectedDateKey).getDay(),
    [selectedDateKey]
  );
  const selectedDayHabits = useMemo(
    () =>
      itemFilter === 'all'
        ? state.habits.filter((h) => isHabitScheduledOnDay(h, selectedDow))
        : [],
    [itemFilter, state.habits, selectedDow]
  );
  const selectedHolidays = useMemo(
    () => getHolidaysOnDate(state.holidays, selectedDateKey),
    [state.holidays, selectedDateKey]
  );

  const selectedVacationPause = useMemo(
    () => isDateInPause(selectedDateKey, state.vacation_periods),
    [selectedDateKey, state.vacation_periods]
  );

  const fixedBlocks = useMemo(
    () =>
      itemFilter === 'all'
        ? [...state.timeBlocks]
            .filter(
              (b) =>
                b.type === 'fixed' &&
                isTimeBlockActiveOnDate(b, selectedDateKey, state.holidays, state.vacation_periods)
            )
            .sort((a, b) => {
              const aMin = parseTimeToMinutes(a.startTime) ?? 1440;
              const bMin = parseTimeToMinutes(b.startTime) ?? 1440;
              if (aMin !== bMin) return aMin - bMin;
              return a.order - b.order;
            })
        : [],
    [itemFilter, state.timeBlocks, state.holidays, state.vacation_periods, selectedDateKey]
  );

  const holidaySuspendedFixedBlocks = useMemo(
    () =>
      itemFilter === 'all' && selectedHolidays.length > 0
        ? [...state.timeBlocks]
            .filter(
              (b) =>
                b.type === 'fixed' &&
                isTimeBlockActiveOnDay(b, selectedDow) &&
                isTimeBlockWithinDateRange(b, selectedDateKey) &&
                isTimeBlockSuppressedByHoliday(b, selectedDateKey, state.holidays)
            )
            .sort((a, b) => {
              const aMin = parseTimeToMinutes(a.startTime) ?? 1440;
              const bMin = parseTimeToMinutes(b.startTime) ?? 1440;
              if (aMin !== bMin) return aMin - bMin;
              return a.order - b.order;
            })
        : [],
    [itemFilter, selectedHolidays.length, state.timeBlocks, state.holidays, selectedDow, selectedDateKey]
  );

  const isSelectedToday = selectedDateKey === todayKey;

  const goToPrevMonth = () => {
    if (controlledSelectedDate && onSelectDate) {
      const target = new Date(viewYear, viewMonth - 1, 1, 12, 0, 0);
      onSelectDate(toDateKey(target));
      return;
    }
    if (localMonth === 0) {
      setLocalMonth(11);
      setLocalYear((y) => y - 1);
    } else {
      setLocalMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (controlledSelectedDate && onSelectDate) {
      const target = new Date(viewYear, viewMonth + 1, 1, 12, 0, 0);
      onSelectDate(toDateKey(target));
      return;
    }
    if (localMonth === 11) {
      setLocalMonth(0);
      setLocalYear((y) => y + 1);
    } else {
      setLocalMonth((m) => m + 1);
    }
  };

  const goToToday = () => {
    updateSelectedDate(todayKey);
  };

  const handleSelectCell = (cell: CalendarDayCell) => {
    updateSelectedDate(cell.dateKey);
  };

  return (
    <div
      className={
        compactMode
          ? 'space-y-5 w-full min-w-0'
          : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full min-w-0'
      }
    >
      {/* Left/Top: Monthly Calendar Card */}
      <section
        className={`${
          compactMode
            ? 'w-full min-w-0'
            : sidebarCols === '4'
              ? 'lg:col-span-8 w-full min-w-0'
              : 'lg:col-span-7 w-full min-w-0'
        } ${SURFACE_CARD} p-4 sm:p-5 max-w-full overflow-hidden`}
      >
        {/* Month Navigation Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          {hideInternalMonthNav ? (
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
              {monthTitle}
            </h2>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToPrevMonth}
                aria-label="Mês anterior"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[148px] text-center text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
                {monthTitle}
              </h2>
              <button
                type="button"
                onClick={goToNextMonth}
                aria-label="Próximo mês"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIcsExportOpen(true)}
              title="Exportar eventos para Google Calendar (.ics)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[34px]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Exportar .ics</span>
              <span className="sm:hidden">.ics</span>
            </button>
            {!hideInternalMonthNav && (
              <button
                type="button"
                onClick={goToToday}
                className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-tint)] transition-colors min-h-[34px]"
              >
                Hoje
              </button>
            )}
          </div>
        </div>

        <div className="w-full overflow-x-auto touch-scroll-x pb-2">
          <div className="min-w-[320px]">
            {/* 7-Column Weekday Header */}
            <div className="grid grid-cols-7 gap-1 mb-1.5">
          {weekdayHeaders.map((d) => (
            <div
              key={d.id}
              className="py-1 text-center text-[11px] font-medium text-muted-foreground"
            >
              {d.short}
            </div>
          ))}
        </div>

        {/* 7-Column Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {cells.map((cell) => {
            const meta = cellMetadata.get(cell.dateKey);
            const isSelected = selectedDateKey === cell.dateKey;
            const hasGoalFlag =
              (meta?.goals.length ?? 0) > 0 || (meta?.milestones.length ?? 0) > 0;
            const firstFlagTitle = meta?.milestones[0]?.title ?? meta?.goals[0]?.title;
            const hasPeopleEvent = (meta?.peopleEvents.length ?? 0) > 0;
            const hasTrip = (meta?.trips.length ?? 0) > 0;
            const hasMaintenance = (meta?.maintenances.length ?? 0) > 0;
            const dots = meta?.pillarDots ?? [];
            const visibleDots = dots.slice(0, 4);
            const extraCount = Math.max(0, dots.length - 4);

            const allOccurrences = meta?.occurrences ?? [];
            const timedOccurrences = allOccurrences.filter(
              (o) => parseTimeToMinutes(o.task.startTime) !== null
            );
            const untimedOccurrences = allOccurrences.filter(
              (o) => parseTimeToMinutes(o.task.startTime) === null
            );
            const untimedEventOccurrences = untimedOccurrences.filter(
              (o) => o.task.itemType === 'event'
            );
            const untimedTaskOccurrences = untimedOccurrences.filter(
              (o) => o.task.itemType !== 'event'
            );

            const previewItems: {
              id: string;
              title: string;
              startTime?: string;
              dotClass: string;
              isEvent?: boolean;
            }[] = [
              // 1. Timed tasks & events first in strict chronological order
              ...timedOccurrences.map((o) => ({
                id: `${o.task.id}_${cell.dateKey}`,
                title: o.task.title,
                startTime: o.task.startTime,
                dotClass: PILLARS[o.task.pillar].dotClass,
                isEvent: o.task.itemType === 'event',
              })),
              // 2. All-day events (untimed)
              ...untimedEventOccurrences.map((o) => ({
                id: `${o.task.id}_${cell.dateKey}`,
                title: o.task.title,
                dotClass: PILLARS[o.task.pillar].dotClass,
                isEvent: true,
              })),
              // 3. Untimed tasks (sorted by priority & title)
              ...untimedTaskOccurrences.map((o) => ({
                id: `${o.task.id}_${cell.dateKey}`,
                title: o.task.title,
                dotClass: PILLARS[o.task.pillar].dotClass,
                isEvent: false,
              })),
              // 4. Contextual all-day items (milestones, goals, lifestyle)
              ...(meta?.milestones ?? []).map((m) => ({
                id: m.id,
                title: m.title,
                dotClass: PILLARS[m.pillarId].dotClass,
              })),
              ...(meta?.goals ?? []).map((g) => ({
                id: g.id,
                title: g.title,
                dotClass: PILLARS[g.pillarId].dotClass,
              })),
              ...(meta?.peopleEvents ?? []).map((pe) => ({
                id: pe.id,
                title: `${pe.label}: ${pe.personName}`,
                dotClass: 'bg-rose-500',
              })),
              ...(meta?.trips ?? []).map((tr) => ({
                id: `${tr.id}_${cell.dateKey}`,
                title: tr.destination,
                dotClass: 'bg-sky-500',
              })),
              ...(meta?.maintenances ?? []).map((hm) => ({
                id: `${hm.id}_${cell.dateKey}`,
                title: hm.title,
                dotClass: 'bg-orange-500',
              })),
            ];
            const cellHolidays = meta?.holidays ?? [];
            const hasHoliday = cellHolidays.length > 0;
            const cellPause = meta?.vacationPause ?? null;
            const hasPause = Boolean(cellPause);
            const maxPreviews = hasHoliday || hasPause ? 1 : 2;
            const desktopPreviews = previewItems.slice(0, maxPreviews);
            const desktopExtra = Math.max(0, previewItems.length - maxPreviews);

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => handleSelectCell(cell)}
                title={cellPause ? `Modo Pausa: ${cellPause.title}` : undefined}
                className={`relative flex flex-col items-stretch rounded-xl border p-1.5 sm:p-2 min-h-[60px] md:min-h-[88px] h-auto text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent-tint)] ring-1 ring-[var(--accent)]/35'
                    : hasHoliday && cell.inCurrentMonth
                      ? 'border-[var(--coral)]/40 bg-[var(--coral)]/[0.06] hover:bg-[var(--coral)]/[0.11]'
                      : hasPause && cell.inCurrentMonth
                        ? 'border-[var(--card-hover)] bg-[var(--accent-tint)]/30 hover:bg-[var(--accent-tint)]/45'
                        : cell.inCurrentMonth
                          ? 'border-[var(--card-border)] bg-[var(--bg-surface)]/55 hover:border-[var(--card-hover)]'
                          : 'border-transparent bg-transparent opacity-35 hover:opacity-70'
                }`}
              >
                {/* Top row: Day number + optional Goal / Lifestyle / Holiday / Pause markers */}
                <div className="flex items-center justify-between gap-0.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-mono font-semibold tabular-nums shrink-0 ${
                      cell.isToday
                        ? 'bg-[var(--accent)] text-white'
                        : hasHoliday && !isSelected
                          ? 'text-[var(--coral)]'
                          : isSelected
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--text-main)]'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {hasPause && cellPause && (
                      <span
                        title={`Pausa: ${cellPause.title}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-[var(--bg-surface)] border border-[var(--card-border)] text-[var(--text-muted)]"
                      >
                        <PauseCircle className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                    {hasHoliday && (
                      <span
                        title={`Feriado: ${cellHolidays.map((h) => h.name).join(' · ')}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-[var(--coral)]/15 text-[var(--coral)]"
                      >
                        <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                    {hasGoalFlag && firstFlagTitle && (
                      <span
                        title={`Marco anual: ${firstFlagTitle}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      >
                        <Flag className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                    {hasPeopleEvent && (
                      <span
                        title={`${meta?.peopleEvents[0].label}: ${meta?.peopleEvents[0].personName}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      >
                        <Cake className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                    {hasTrip && (
                      <span
                        title={`Viagem: ${meta?.trips[0].destination}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      >
                        <Plane className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                    {hasMaintenance && (
                      <span
                        title={`Manutenção: ${meta?.maintenances[0].title}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400"
                      >
                        <Wrench className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Mobile (< md): Clean pillar dots + coral holiday dot */}
                <div className="mt-auto pt-1.5 flex md:hidden items-center flex-wrap gap-1">
                  {hasHoliday && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
                  )}
                  {visibleDots.map((pillarId, idx) => (
                    <span
                      key={`${cell.dateKey}-dot-${idx}`}
                      className={`h-1.5 w-1.5 rounded-full ${PILLARS[pillarId].dotClass}`}
                    />
                  ))}
                  {extraCount > 0 && (
                    <span className="text-[9px] font-mono font-semibold text-[var(--text-muted)] tabular-nums leading-none">
                      +{extraCount}
                    </span>
                  )}
                </div>

                {/* Desktop (>= md): Holiday / Pause badge + zero-truncate compact preview */}
                <div className="hidden md:flex flex-col gap-1 mt-1.5 min-w-0">
                  {hasPause && cellPause && (
                    <div
                      title={`Modo Pausa: ${cellPause.title}`}
                      className="rounded px-1.5 py-0.5 border border-[var(--card-border)] bg-[var(--bg-surface)]/85 text-[9.5px] font-medium leading-snug text-[var(--text-muted)] truncate"
                    >
                      {cellPause.title}
                    </div>
                  )}
                  {hasHoliday && (
                    <div
                      title={`Feriado: ${cellHolidays.map((h) => h.name).join(' · ')}`}
                      className="rounded px-1 py-0.5 bg-[var(--coral)]/12 text-[9.5px] font-semibold leading-snug text-[var(--coral)] whitespace-normal break-words"
                    >
                      {cellHolidays[0].name}
                    </div>
                  )}
                  {desktopPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-1 min-w-0 text-[10px] leading-snug text-[var(--text-muted)]"
                    >
                      {item.isEvent ? (
                        <Calendar className="h-2.5 w-2.5 text-[var(--accent)] shrink-0 self-start mt-0.5" />
                      ) : (
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 self-start mt-1 ${item.dotClass}`}
                        />
                      )}
                      <span className="font-medium text-[var(--text-main)]/90 whitespace-normal break-words min-w-0 flex-1">
                        {item.startTime ? (
                          <span className="font-mono tabular-nums font-semibold text-[var(--accent)] mr-1">
                            {item.startTime}
                          </span>
                        ) : null}
                        {item.title}
                      </span>
                    </div>
                  ))}
                  {desktopExtra > 0 && (
                    <span className="text-[10px] font-mono font-medium text-[var(--text-muted)] tabular-nums pl-2.5">
                      +{desktopExtra} mais
                    </span>
                  )}
                </div>
              </button>
            );
          })}
            </div>
          </div>
        </div>

        {/* Subtle Legend Footer */}
        <div className="mt-4 pt-3 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[var(--coral)]" />
              Feriados
            </span>
            <span className="inline-flex items-center gap-1">
              <Flag className="h-3 w-3 text-amber-500" />
              Metas
            </span>
            <span className="inline-flex items-center gap-1">
              <Cake className="h-3 w-3 text-rose-500" />
              Datas/Pessoas
            </span>
            <span className="inline-flex items-center gap-1">
              <Plane className="h-3 w-3 text-sky-500" />
              Viagens
            </span>
            <span className="inline-flex items-center gap-1">
              <Wrench className="h-3 w-3 text-orange-500" />
              Casa
            </span>
            <span className="inline-flex items-center gap-1">
              <PauseCircle className="h-3 w-3 text-[var(--text-muted)]" />
              Pausas
            </span>
            <span className="inline-flex items-center gap-1">
              <Repeat className="h-3 w-3 text-[var(--accent)]" />
              Recorrências
            </span>
          </div>
          <span className="tabular-nums">Toque em um dia para detalhar</span>
        </div>
      </section>

      {/* Right/Bottom: Selected Day Details Card */}
      <section
        className={`${
          compactMode
            ? 'w-full min-w-0'
            : sidebarCols === '4'
              ? 'lg:col-span-4 w-full min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto'
              : 'lg:col-span-5 w-full min-w-0'
        } ${SURFACE_CARD} p-4 sm:p-5 space-y-4 max-w-full overflow-hidden`}
      >
        <div className="space-y-3 pb-3 border-b border-[var(--card-border)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Agenda de {formatDateKeyLongPT(selectedDateKey)}
              </h3>
              {isSelectedToday && (
                <span className="rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] shrink-0 whitespace-nowrap">
                  Hoje
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono tabular-nums">
              {DAYS_OF_WEEK[selectedDow].full} • {selectedTotalCount}{' '}
              {itemFilter === 'tasks'
                ? selectedTotalCount === 1
                  ? 'tarefa'
                  : 'tarefas'
                : itemFilter === 'events'
                  ? selectedTotalCount === 1
                    ? 'evento'
                    : 'eventos'
                  : selectedTotalCount === 1
                    ? 'item'
                    : 'itens'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onScheduleOnDate(selectedDateKey)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-medium text-white shadow-xs hover:opacity-90 active:scale-[0.98] transition-all duration-150 min-h-[36px] shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{itemFilter === 'events' ? 'Agendar evento' : 'Agendar tarefa'}</span>
            </button>
            {onOpenDay24h && (
              <button
                type="button"
                onClick={() => onOpenDay24h(selectedDateKey)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-tint)] px-3 py-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors min-h-[36px] shrink-0"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Abrir Timeline 24h</span>
              </button>
            )}
          </div>
        </div>

        {/* 0A. Active Vacation / Pause Period on Selected Date */}
        {selectedVacationPause && (
          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/80 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-2.5">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <PauseCircle className="h-4 w-4 text-[var(--text-muted)] shrink-0 self-start mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                  Modo Pausa: {selectedVacationPause.title}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug whitespace-normal break-words">
                  {formatDateKeyBR(selectedVacationPause.startDate)} a{' '}
                  {formatDateKeyBR(selectedVacationPause.endDate)}
                  {[
                    selectedVacationPause.pauseFixedBlocks ? 'blocos fixos pausados' : null,
                    selectedVacationPause.pauseRecurringTasks ? 'recorrentes pausadas' : null,
                    selectedVacationPause.freezeStreaks ? 'streaks congelados' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                    ? ` · ${[
                        selectedVacationPause.pauseFixedBlocks ? 'blocos fixos pausados' : null,
                        selectedVacationPause.pauseRecurringTasks ? 'recorrentes pausadas' : null,
                        selectedVacationPause.freezeStreaks ? 'streaks congelados' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openVacationModal(selectedVacationPause)}
              className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] underline underline-offset-2 shrink-0 self-start whitespace-nowrap"
            >
              Ajustar
            </button>
          </div>
        )}

        {/* 0. Active Holidays on Selected Date */}
        {selectedHolidays.length > 0 && (
          <div className="rounded-xl border border-[var(--coral)]/35 bg-[var(--coral)]/[0.08] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-2.5">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Sparkles className="h-4 w-4 text-[var(--coral)] shrink-0 self-start mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--coral)] whitespace-normal break-words leading-snug">
                  Feriado: {selectedHolidays.map((h) => h.name).join(' • ')}
                </p>
                {selectedHolidays.some((h) => h.hideFixedBlocks !== false) && (
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug whitespace-normal break-words">
                    Blocos fixos marcados para pular feriados foram suspensos neste dia.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHolidaysManagerOpen(true)}
              className="text-[11px] font-semibold text-[var(--coral)] hover:underline shrink-0 self-start whitespace-nowrap"
            >
              Gerenciar
            </button>
          </div>
        )}

        {/* 1. Strategic Annual Goal Deadlines & Key Year Milestones on this date */}
        {(selectedGoals.length > 0 || selectedMilestones.length > 0) && (
          <div className="space-y-2">
            <span className="block text-xs font-medium text-amber-600 dark:text-amber-400">
              Marcos do Ano & Metas
            </span>
            {selectedMilestones.map((ms) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => navigateTo('year')}
                className="w-full flex items-center gap-3 rounded-lg border border-amber-500/35 bg-amber-500/[0.06] p-3 text-left hover:border-amber-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  <Flag className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground whitespace-normal break-words leading-snug">
                    {ms.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <PillarBadge pillar={ms.pillarId} compact />
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Marco em Seu Ano
                    </span>
                  </div>
                </div>
              </button>
            ))}
            {selectedGoals.map((goal) => (
              <button
                key={goal.id}
                type="button"
                onClick={() => navigateTo('goals')}
                className="w-full flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-500/[0.06] p-3 text-left hover:border-amber-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  <Flag className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground whitespace-normal break-words leading-snug">
                    {goal.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <PillarBadge pillar={goal.pillarId} compact />
                    <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                      {goal.quarter === 'YEAR' ? `Anual ${goal.year}` : `${goal.quarter} ${goal.year}`}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* 1B. Wave 3 Estilo de Vida Events on this date (Pessoas, Viagens, Casa) */}
        {selectedLifestyleCount > 0 && (
          <div className="space-y-2">
            <span className="block text-xs font-medium text-muted-foreground">
              Estilo de Vida nesta data
            </span>

            {selectedPeopleEvents.map((pe) => (
              <button
                key={pe.id}
                type="button"
                onClick={() => navigateTo('people')}
                className="w-full flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/[0.06] p-3 text-left hover:border-rose-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0 self-start">
                  <Cake className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {pe.label} — {pe.personName}
                  </p>
                  <span className="text-[11px] text-[var(--text-muted)]">Abrir em Pessoas</span>
                </div>
              </button>
            ))}

            {selectedTrips.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => navigateTo('trips')}
                className="w-full flex items-start gap-3 rounded-xl border border-sky-500/30 bg-sky-500/[0.06] p-3 text-left hover:border-sky-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 shrink-0 self-start">
                  <Plane className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    Viagem: {tr.destination}
                  </p>
                  <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                    {formatDateKeyShortPT(tr.startDate)} – {formatDateKeyShortPT(tr.endDate)} •{' '}
                    {TRIP_STATUS_LABELS[tr.status]}
                  </span>
                </div>
              </button>
            ))}

            {selectedMaintenances.map((hm) => (
              <button
                key={hm.id}
                type="button"
                onClick={() => navigateTo('home')}
                className="w-full flex items-start gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.06] p-3 text-left hover:border-orange-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 shrink-0 self-start">
                  <Wrench className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {hm.title}
                  </p>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Manutenção de Casa • {HOME_AREA_LABELS[hm.area]}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* 2. Tasks & Projected Recurrences on this date */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-muted-foreground">
            {itemFilter === 'events'
              ? `Eventos (${selectedOccurrences.length})`
              : itemFilter === 'tasks'
                ? `Tarefas (${selectedOccurrences.length})`
                : `Tarefas & Eventos (${selectedOccurrences.length})`}
          </span>

          {selectedOccurrences.length === 0 ? (
            <button
              type="button"
              onClick={() => onScheduleOnDate(selectedDateKey)}
              className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center hover:border-primary/50 transition-colors"
            >
              <CalendarDays className="h-5 w-5 text-muted-foreground mx-auto mb-1.5" />
              <p className="text-xs font-medium text-foreground">
                {itemFilter === 'events'
                  ? 'Nenhum evento marcado para esta data'
                  : itemFilter === 'tasks'
                    ? 'Nenhuma tarefa agendada para esta data'
                    : 'Nenhuma tarefa ou evento para esta data'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">+ Agendar nesta data</p>
            </button>
          ) : (
            <div className="divide-y divide-[var(--card-border)] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/45">
              {selectedOccurrences.map(({ task, isProjectedRecurrence }) => {
                const safeUrl = formatSafeUrl(task.externalUrl);
                const isEvent = task.itemType === 'event';
                const isDone = !isEvent && isTaskCompletedOnDate(task, selectedDateKey);
                const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
                const isSubsExpanded = Boolean(expandedSubtaskIds[task.id]);
                return (
                  <div
                    key={`${task.id}-${selectedDateKey}`}
                    className={`group p-3 transition-colors ${
                      isEvent
                        ? 'border-l-[3px] border-l-[var(--accent)] bg-[var(--accent-tint)]/45'
                        : isDone
                          ? 'opacity-65'
                          : 'hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="flex items-stretch gap-2.5">
                      <TaskPillarBar pillar={task.pillar} muted={isDone} />

                      {isEvent ? (
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          title="Evento agendado"
                          aria-label={`Evento: ${task.title}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-tint)] border border-[var(--accent)]/35 text-[var(--accent)] shrink-0 self-start mt-0.5"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleTaskCompleted(task.id, selectedDateKey)}
                          aria-label={`Alternar conclusão de ${task.title}`}
                          className="flex h-7 w-7 -ml-0.5 items-center justify-center rounded-full shrink-0 self-start mt-0.5"
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all duration-150 ${
                              isDone
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                : 'border-[var(--text-muted)]/50 hover:border-[var(--accent)]'
                            }`}
                          >
                            {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                        </button>
                      )}

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="w-full text-left focus-visible:outline-none"
                        >
                          <p
                            className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                              isDone
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                            }`}
                          >
                            {task.title}
                          </p>
                        </button>

                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          {task.startTime ? (
                            <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[var(--accent)] tabular-nums">
                              <CalendarClock className="h-3 w-3" />
                              {task.startTime}
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium">
                              {isEvent ? 'Dia inteiro' : 'Sem horário'}
                            </span>
                          )}
                          <span aria-hidden="true">•</span>
                          <TaskPillarTag pillar={task.pillar} />
                          <span aria-hidden="true">•</span>
                          <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatDuration(task.durationMinutes)}
                          </span>
                          {recSummary && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="inline-flex items-center gap-0.5 text-[var(--accent)] font-medium">
                                <Repeat className="h-2.5 w-2.5" />
                                {recSummary}
                              </span>
                            </>
                          )}
                          <TaskSubtasksToggleButton
                            task={task}
                            expanded={isSubsExpanded}
                            onToggle={() => toggleSubtaskPanel(task.id)}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 self-start">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir link externo de ${task.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--accent)]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {isSelectedToday &&
                          !isEvent &&
                          !isProjectedRecurrence &&
                          !isTaskTop3ForDate(task, todayKey) &&
                          !isDone && (
                            <button
                              type="button"
                              onClick={() => promoteTaskToToday(task.id)}
                              title={
                                filledTop3Count >= 3
                                  ? 'Top 3 cheio (3/3)'
                                  : 'Promover para Top 3 de Hoje'
                              }
                              className="flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--card)] px-2 h-7 text-[11px] font-medium text-[var(--accent)] hover:border-[var(--accent)]/50 transition-colors shrink-0"
                            >
                              <ArrowUpRight className="h-3 w-3" />
                              <span>Top 3</span>
                            </button>
                          )}
                      </div>
                    </div>

                    <TaskSubtasksAccordion task={task} expanded={isSubsExpanded} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Habits & Fixed Blocks Preview for Selected Day */}
        {(selectedDayHabits.length > 0 ||
          fixedBlocks.length > 0 ||
          holidaySuspendedFixedBlocks.length > 0) && (
          <div className="pt-3 border-t border-[var(--card-border)] space-y-2.5">
            {fixedBlocks.length > 0 && (
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                  <Lock className="h-3 w-3 text-[var(--accent)]" />
                  {isSelectedToday
                    ? 'Blocos Fixos de Hoje'
                    : `Blocos Fixos (${DAYS_OF_WEEK[selectedDow].full})`}
                </span>
                <div className="divide-y divide-[var(--card-border)] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/45 overflow-hidden">
                  {fixedBlocks.map((b) => {
                    const pillarMeta = getResolvedPillarMeta(
                      b.pillar,
                      state.settings.customPillars
                    );
                    const rowContent = (
                      <>
                        <span
                          className="h-2 w-2 rounded-full shrink-0 mt-1"
                          style={{ backgroundColor: pillarMeta.hex }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[var(--text-main)] group-hover:text-[var(--accent)] transition-colors whitespace-normal break-words leading-snug min-w-0 flex-1">
                          {b.title}
                        </span>
                        <span className="text-[11px] font-mono font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0 self-start">
                          {b.startTime}–{b.endTime}
                        </span>
                      </>
                    );

                    if (onEditTimeBlock) {
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onEditTimeBlock(b)}
                          className="group w-full flex items-start justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]/45"
                        >
                          {rowContent}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={b.id}
                        className="flex items-start justify-between gap-2 px-3 py-2 text-xs"
                      >
                        {rowContent}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {holidaySuspendedFixedBlocks.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setSuspendedBlocksOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--coral)] hover:underline"
                >
                  {suspendedBlocksOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Blocos suspensos pelo feriado ({holidaySuspendedFixedBlocks.length})
                  </span>
                </button>
                {suspendedBlocksOpen && (
                  <div className="mt-1.5 divide-y divide-[var(--card-border)] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/30 opacity-80">
                    {holidaySuspendedFixedBlocks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-start justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-[var(--text-muted)] line-through whitespace-normal break-words leading-snug min-w-0 flex-1">
                          {b.title}
                        </span>
                        <span className="text-[11px] font-mono font-medium text-[var(--text-muted)] tabular-nums shrink-0 self-start">
                          {b.startTime}–{b.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selectedDayHabits.length > 0 && (
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1.5">
                  Hábitos previstos ({selectedDayHabits.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDayHabits.map((h) => (
                    <span
                      key={h.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs text-foreground"
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${PILLARS[h.pillarId].dotClass}`} />
                      {h.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
