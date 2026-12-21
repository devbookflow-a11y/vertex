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
  Trip,
  WEEK_DAYS_MON_FIRST,
  WeekStartDay,
  YearMilestone,
  formatDateKeyLongPT,
  formatDateKeyShortPT,
  formatDuration,
  formatRecurrenceSummary,
  formatSafeUrl,
  getHolidaysOnDate,
  getMonthDayFromFlexibleDate,
  getTaskOccurrencesOnDate,
  getTodayDateKey,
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
import { PillarBadge, PillarSideBar } from './PillarBadge';

interface MonthlyCalendarViewProps {
  selectedDate?: string;
  itemFilter?: CalendarItemFilter;
  onSelectDate?: (dateKey: string) => void;
  onOpenDay24h?: (dateKey: string) => void;
  hideInternalMonthNav?: boolean;
  onScheduleOnDate: (dateKey: string) => void;
  onEditTask: (task: Task) => void;
}

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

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
  onScheduleOnDate,
  onEditTask,
}) => {
  const {
    state,
    top3Slots,
    toggleTaskCompleted,
    promoteTaskToToday,
    navigateTo,
    setIcsExportOpen,
    setHolidaysManagerOpen,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [localYear, setLocalYear] = useState<number>(todayDate.getFullYear());
  const [localMonth, setLocalMonth] = useState<number>(todayDate.getMonth());
  const [localSelectedDate, setLocalSelectedDate] = useState<string>(todayKey);
  const [suspendedBlocksOpen, setSuspendedBlocksOpen] = useState<boolean>(false);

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
      const rawOccurrences = getTaskOccurrencesOnDate(state.tasks, cell.dateKey);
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
    state.tasks,
    goalsByDate,
    yearMilestonesByDate,
    peopleEventsByMonthDay,
    activeTrips,
    maintenancesByDate,
  ]);

  const selectedOccurrences = useMemo(() => {
    const raw = getTaskOccurrencesOnDate(state.tasks, selectedDateKey);
    const filtered =
      itemFilter === 'tasks'
        ? raw.filter((o) => o.task.itemType !== 'event')
        : itemFilter === 'events'
          ? raw.filter((o) => o.task.itemType === 'event')
          : raw;
    return sortTaskOccurrencesByTime(filtered);
  }, [state.tasks, selectedDateKey, itemFilter]);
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

  const fixedBlocks = useMemo(
    () =>
      itemFilter === 'all'
        ? [...state.timeBlocks]
            .filter(
              (b) =>
                b.type === 'fixed' &&
                isTimeBlockActiveOnDate(b, selectedDateKey, state.holidays)
            )
            .sort((a, b) => {
              const aMin = parseTimeToMinutes(a.startTime) ?? 1440;
              const bMin = parseTimeToMinutes(b.startTime) ?? 1440;
              if (aMin !== bMin) return aMin - bMin;
              return a.order - b.order;
            })
        : [],
    [itemFilter, state.timeBlocks, state.holidays, selectedDateKey]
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left/Top: Monthly Calendar Card */}
      <section className={`lg:col-span-7 ${SURFACE_CARD} p-4 sm:p-5`}>
        {/* Month Navigation Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          {hideInternalMonthNav ? (
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground tabular-nums">
              {monthTitle}
            </h2>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToPrevMonth}
                aria-label="Mês anterior"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-accent/60 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[148px] text-center text-sm sm:text-base font-semibold tracking-tight text-foreground tabular-nums">
                {monthTitle}
              </h2>
              <button
                type="button"
                onClick={goToNextMonth}
                aria-label="Próximo mês"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-accent/60 transition-colors"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors min-h-[34px]"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Exportar .ics</span>
              <span className="sm:hidden">.ics</span>
            </button>
            {!hideInternalMonthNav && (
              <button
                type="button"
                onClick={goToToday}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary hover:bg-[var(--primary-soft)] hover:border-primary/40 transition-colors min-h-[34px]"
              >
                Hoje
              </button>
            )}
          </div>
        </div>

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
            const desktopPreviews = previewItems.slice(0, hasHoliday ? 1 : 2);
            const desktopExtra = Math.max(0, previewItems.length - (hasHoliday ? 1 : 2));

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => handleSelectCell(cell)}
                className={`relative flex flex-col items-stretch rounded-lg border p-1.5 sm:p-2 min-h-[58px] md:min-h-[86px] text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  isSelected
                    ? 'border-primary bg-[var(--primary-soft)] ring-1 ring-primary/30'
                    : hasHoliday && cell.inCurrentMonth
                      ? 'border-[#F9D354]/45 bg-[#F9D354]/[0.06] hover:bg-[#F9D354]/[0.11]'
                      : cell.inCurrentMonth
                        ? 'border-border bg-background hover:bg-accent/50'
                        : 'border-transparent bg-transparent opacity-40 hover:opacity-75'
                }`}
              >
                {/* Top row: Day number + optional Goal / Lifestyle / Holiday markers */}
                <div className="flex items-center justify-between gap-0.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums shrink-0 ${
                      cell.isToday
                        ? 'bg-primary text-primary-foreground'
                        : hasHoliday && !isSelected
                          ? 'text-[#D9A600] dark:text-[#F9D354]'
                          : isSelected
                            ? 'text-primary'
                            : 'text-foreground'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {hasHoliday && (
                      <span
                        title={`Feriado: ${cellHolidays.map((h) => h.name).join(' · ')}`}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-[#F9D354]/18 text-[#D9A600] dark:text-[#F9D354]"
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

                {/* Mobile (< md): Clean pillar dots + holiday dot */}
                <div className="mt-auto pt-1.5 flex md:hidden items-center flex-wrap gap-1">
                  {hasHoliday && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F9D354]" />
                  )}
                  {visibleDots.map((pillarId, idx) => (
                    <span
                      key={`${cell.dateKey}-dot-${idx}`}
                      className={`h-1.5 w-1.5 rounded-full ${PILLARS[pillarId].dotClass}`}
                    />
                  ))}
                  {extraCount > 0 && (
                    <span className="text-[9px] font-semibold text-muted-foreground tabular-nums leading-none">
                      +{extraCount}
                    </span>
                  )}
                </div>

                {/* Desktop (>= md): Holiday badge + compact preview */}
                <div className="hidden md:flex flex-col gap-0.5 mt-1.5 min-w-0">
                  {hasHoliday && (
                    <div
                      title={`Feriado: ${cellHolidays.map((h) => h.name).join(' · ')}`}
                      className="rounded px-1 py-0.5 bg-[#F9D354]/15 text-[9.5px] font-semibold leading-tight text-[#D9A600] dark:text-[#F9D354] truncate"
                    >
                      {cellHolidays[0].name}
                    </div>
                  )}
                  {desktopPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-1 min-w-0 text-[10px] leading-tight text-muted-foreground"
                    >
                      {item.isEvent ? (
                        <Calendar className="h-2.5 w-2.5 text-primary shrink-0" />
                      ) : (
                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.dotClass}`} />
                      )}
                      {item.startTime && (
                        <span className="tabular-nums font-semibold text-primary/90 shrink-0">
                          {item.startTime}
                        </span>
                      )}
                      <span className="truncate font-medium text-foreground/85">{item.title}</span>
                    </div>
                  ))}
                  {desktopExtra > 0 && (
                    <span className="text-[10px] font-medium text-muted-foreground tabular-nums pl-2.5">
                      +{desktopExtra} mais
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Subtle Legend Footer */}
        <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[#F9D354]" />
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
              <Repeat className="h-3 w-3 text-primary" />
              Recorrências
            </span>
          </div>
          <span className="tabular-nums">Toque em um dia para detalhar</span>
        </div>
      </section>

      {/* Right/Bottom: Selected Day Details Card */}
      <section className={`lg:col-span-5 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="space-y-3 pb-3 border-b border-border">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Agenda de {formatDateKeyLongPT(selectedDateKey)}
              </h3>
              {isSelectedToday && (
                <span className="rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  Hoje
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {DAYS_OF_WEEK[selectedDow].full} · {selectedTotalCount}{' '}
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
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#8057E3] px-3 py-2 text-xs font-medium text-white shadow-xs hover:opacity-90 active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{itemFilter === 'events' ? 'Agendar evento' : 'Agendar tarefa'}</span>
            </button>
            {onOpenDay24h && (
              <button
                type="button"
                onClick={() => onOpenDay24h(selectedDateKey)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8057E3]/45 bg-[#8057E3]/12 px-3 py-2 text-xs font-medium text-[#8057E3] dark:text-[#C4B0F7] hover:bg-[#8057E3] hover:text-white transition-colors min-h-[36px] whitespace-nowrap"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Abrir Timeline 24h deste dia</span>
              </button>
            )}
          </div>
        </div>

        {/* 0. Active Holidays on Selected Date */}
        {selectedHolidays.length > 0 && (
          <div className="rounded-xl border border-[#F9D354]/35 bg-[#F9D354]/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-[#F9D354] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#D9A600] dark:text-[#F9D354] truncate">
                  Feriado: {selectedHolidays.map((h) => h.name).join(' · ')}
                </p>
                {selectedHolidays.some((h) => h.hideFixedBlocks !== false) && (
                  <p className="text-[10px] text-muted-foreground">
                    Blocos fixos marcados para pular feriados foram suspensos neste dia.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHolidaysManagerOpen(true)}
              className="text-[11px] font-semibold text-[#D9A600] dark:text-[#F9D354] hover:underline shrink-0"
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
                  <p className="text-sm font-medium text-foreground leading-snug">{ms.title}</p>
                  <div className="mt-1 flex items-center gap-2">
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
                className="w-full flex items-center gap-3 rounded-lg border border-amber-500/35 bg-amber-500/[0.06] p-3 text-left hover:border-amber-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  <Flag className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground leading-snug">{goal.title}</p>
                  <div className="mt-1 flex items-center gap-2">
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
                className="w-full flex items-center gap-3 rounded-lg border border-rose-500/30 bg-rose-500/[0.06] p-3 text-left hover:border-rose-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                  <Cake className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground leading-snug truncate">
                    {pe.label} — {pe.personName}
                  </p>
                  <span className="text-[11px] text-muted-foreground">Abrir em Pessoas</span>
                </div>
              </button>
            ))}

            {selectedTrips.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => navigateTo('trips')}
                className="w-full flex items-center gap-3 rounded-lg border border-sky-500/30 bg-sky-500/[0.06] p-3 text-left hover:border-sky-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 shrink-0">
                  <Plane className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground leading-snug truncate">
                    Viagem: {tr.destination}
                  </p>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatDateKeyShortPT(tr.startDate)} – {formatDateKeyShortPT(tr.endDate)} ·{' '}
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
                className="w-full flex items-center gap-3 rounded-lg border border-orange-500/30 bg-orange-500/[0.06] p-3 text-left hover:border-orange-500 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 shrink-0">
                  <Wrench className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground leading-snug truncate">
                    {hm.title}
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    Manutenção de Casa · {HOME_AREA_LABELS[hm.area]}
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
            <div className="space-y-2">
              {selectedOccurrences.map(({ task, isProjectedRecurrence }) => {
                const safeUrl = formatSafeUrl(task.externalUrl);
                const isEvent = task.itemType === 'event';
                const isDone = !isEvent && isTaskCompletedOnDate(task, selectedDateKey);
                const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
                return (
                  <div
                    key={`${task.id}-${selectedDateKey}`}
                    className={`group flex items-center gap-2.5 rounded-lg border p-3 transition-colors ${
                      isEvent
                        ? 'border-primary/40 border-l-[3px] border-l-primary bg-[var(--primary-soft)]/35 hover:bg-[var(--primary-soft)]/55'
                        : isDone
                          ? 'border-border bg-muted/40 opacity-65'
                          : 'border-border bg-background hover:bg-accent/50'
                    }`}
                  >
                    <PillarSideBar pillar={task.pillar} />

                    {isEvent ? (
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        title="Evento agendado"
                        aria-label={`Evento: ${task.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md bg-[#8057E3]/18 border border-[#8057E3]/40 text-[#8057E3] dark:text-[#C4B0F7] shrink-0"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleTaskCompleted(task.id, selectedDateKey)}
                        aria-label={`Alternar conclusão de ${task.title}`}
                        className="flex h-9 w-9 -ml-1 items-center justify-center rounded-lg shrink-0"
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all duration-150 ${
                            isDone
                              ? 'bg-primary border-primary text-primary-foreground'
                              : 'border-input hover:border-primary'
                          }`}
                        >
                          {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          isDone
                            ? 'line-through text-muted-foreground'
                            : 'text-foreground group-hover:text-primary'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {task.startTime ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-primary tabular-nums">
                            <CalendarClock className="h-3 w-3" />
                            {task.startTime}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-muted-foreground/80">
                            {isEvent ? 'Dia inteiro' : 'Sem horário'}
                          </span>
                        )}
                        {isEvent && (
                          <span className="font-semibold text-primary">Evento</span>
                        )}
                        <PillarBadge pillar={task.pillar} compact />
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {formatDuration(task.durationMinutes)}
                        </span>
                        {recSummary && (
                          <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                            <Repeat className="h-2.5 w-2.5" />
                            {recSummary}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Abrir link externo de ${task.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-primary"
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
                            className="flex items-center gap-1 rounded-md border border-border bg-card px-2 h-8 text-[11px] font-medium text-primary hover:border-primary/50 transition-colors whitespace-nowrap"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            <span>Top 3</span>
                          </button>
                        )}
                    </div>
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
          <div className="pt-3 border-t border-border space-y-2.5">
            {fixedBlocks.length > 0 && (
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground mb-1.5">
                  <Lock className="h-3 w-3" />
                  {isSelectedToday
                    ? 'Blocos Fixos de Hoje'
                    : `Blocos Fixos (${DAYS_OF_WEEK[selectedDow].full})`}
                </span>
                <div className="space-y-1.5">
                  {fixedBlocks.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs border border-border"
                    >
                      <span className="font-medium text-foreground truncate">{b.title}</span>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0">
                        {b.startTime}–{b.endTime}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {holidaySuspendedFixedBlocks.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setSuspendedBlocksOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9A600] dark:text-[#F9D354] hover:underline"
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
                  <div className="mt-1.5 space-y-1.5">
                    {holidaySuspendedFixedBlocks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-muted/25 px-3 py-1.5 text-xs border border-border/60 opacity-75"
                      >
                        <span className="font-medium text-muted-foreground line-through truncate">
                          {b.title}
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0">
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
