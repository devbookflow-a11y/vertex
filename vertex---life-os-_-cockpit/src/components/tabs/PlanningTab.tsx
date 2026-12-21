import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Target,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  ALL_DAYS_OF_WEEK,
  CalendarItemFilter,
  DAYS_OF_WEEK,
  PillarId,
  PlanningView,
  Task,
  TaskItemType,
  TimeBlock,
  TimeBlockType,
  WEEK_DAYS_MON_FIRST,
  WeekStartDay,
  addDaysToDateKey,
  addMonthsToDateKey,
  doesTaskOccurOnDate,
  formatFullDatePT,
  formatHoursMinutes,
  formatMonthYearPT,
  formatWeekRangePT,
  getEffectiveDailyCapacityMinutes,
  getTodayDateKey,
  getTodayDayOfWeek,
  getWeekDateKeys,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  parseDateKey,
  toDateKey,
} from '../../types/planner';
import { TodayTab } from './TodayTab';
import { TodayTimeline24h } from '../TodayTimeline24h';
import { WeekTimeline24h } from '../WeekTimeline24h';
import { MonthlyCalendarView } from '../MonthlyCalendarView';
import { TaskEditModal } from '../TaskEditModal';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DuplicateActionButton,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TimeBlockDaysSelector,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { TimeBlockValiditySection } from '../ui/TimeBlockValiditySection';

const VIEW_OPTIONS: {
  id: PlanningView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Foco (Top 3)', shortLabel: 'Foco', icon: Target },
  { id: 'day', label: 'Dia (24h)', shortLabel: 'Dia 24h', icon: CalendarClock },
  { id: 'week', label: 'Semana (24h)', shortLabel: 'Semana', icon: CalendarDays },
  { id: 'month', label: 'Mês', shortLabel: 'Mês', icon: Calendar },
];

function buildMiniCalendarCells(
  year: number,
  monthIndex: number,
  weekStartsOn: WeekStartDay
): { dateKey: string; day: number; inMonth: boolean }[] {
  const first = new Date(year, monthIndex, 1, 12, 0, 0);
  const rawDow = first.getDay();
  const offset = weekStartsOn === 'monday' ? (rawDow + 6) % 7 : rawDow;
  const start = new Date(year, monthIndex, 1 - offset, 12, 0, 0);
  const cells: { dateKey: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0);
    cells.push({
      dateKey: toDateKey(d),
      day: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
    });
  }
  return cells;
}

export const PlanningTab: React.FC = () => {
  const {
    state,
    planningView,
    setPlanningView,
    addTimeBlock,
    updateTimeBlock,
    duplicateTimeBlock,
    deleteTimeBlock,
    setHolidaysManagerOpen,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const weekStartsOn: WeekStartDay = state.settings.weekStartsOn ?? 'monday';

  // Global selectedDate (YYYY-MM-DD local) and filter shared across Dia (24h), Semana (24h), and Mês
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarFilter, setCalendarFilter] = useState<CalendarItemFilter>('all');
  const [hideEarlyHours, setHideEarlyHours] = useState<boolean>(false);

  // Interactive mini-calendar popover state for jumping to any date of the year
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => parseDateKey(todayKey).getFullYear());
  const [pickerMonth, setPickerMonth] = useState<number>(() => parseDateKey(todayKey).getMonth());
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Shared Task Modal for Day 24h, Week 24h, and Month views
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultItemType, setDefaultItemType] = useState<TaskItemType>('task');
  const [defaultDueDate, setDefaultDueDate] = useState<string>('');
  const [defaultStartTime, setDefaultStartTime] = useState<string>('');
  const [defaultPillar, setDefaultPillar] = useState<PillarId>('focus');

  // Shared TimeBlock Modal for Day 24h and Week 24h views
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);
  const [blockStart, setBlockStart] = useState('14:00');
  const [blockEnd, setBlockEnd] = useState('15:30');
  const [blockTitle, setBlockTitle] = useState('');
  const [blockType, setBlockType] = useState<TimeBlockType>('fixed');
  const [blockPillar, setBlockPillar] = useState<PillarId>('focus');
  const [blockDaysOfWeek, setBlockDaysOfWeek] = useState<number[]>(ALL_DAYS_OF_WEEK);
  const [blockStartDate, setBlockStartDate] = useState<string>('');
  const [blockEndDate, setBlockEndDate] = useState<string>('');
  const [blockSkipOnHolidays, setBlockSkipOnHolidays] = useState<boolean>(true);
  const isBlockDateRangeInvalid = Boolean(
    blockStartDate && blockEndDate && blockEndDate < blockStartDate
  );

  // Close mini-calendar popover on outside click or Escape
  useEffect(() => {
    if (!datePickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDatePickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDatePickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [datePickerOpen]);

  const weekSlots = useMemo(
    () => getWeekDateKeys(selectedDate, weekStartsOn),
    [selectedDate, weekStartsOn]
  );

  // Contextual overload check when viewing Today inside Dia (24h)
  const todayOverloadInfo = useMemo(() => {
    const capacity = getEffectiveDailyCapacityMinutes(state.settings, state.timeBlocks);
    const pendingMinutes = state.tasks
      .filter((t) => {
        if (t.archived || t.itemType === 'event' || isTaskCompletedOnDate(t, todayKey)) {
          return false;
        }
        if (isTaskTop3ForDate(t, todayKey)) return true;
        if (doesTaskOccurOnDate(t, todayKey)) return true;
        if (!t.dueDate && t.plannedDay === todayDow) return true;
        return false;
      })
      .reduce((sum, t) => sum + (t.durationMinutes || 0), 0);
    return {
      isOverloaded: pendingMinutes > capacity,
      pendingMinutes,
      capacity,
    };
  }, [state.tasks, state.settings, state.timeBlocks, todayKey, todayDow]);

  // Dynamic header date title depending on active mode
  const headerDateTitle = useMemo(() => {
    if (planningView === 'month') return formatMonthYearPT(selectedDate);
    if (planningView === 'week') return formatWeekRangePT(weekSlots);
    return formatFullDatePT(selectedDate);
  }, [planningView, selectedDate, weekSlots]);

  const handleStepDate = (direction: -1 | 1) => {
    if (planningView === 'month') {
      setSelectedDate((prev) => addMonthsToDateKey(prev, direction));
    } else if (planningView === 'week') {
      setSelectedDate((prev) => addDaysToDateKey(prev, direction * 7));
    } else {
      setSelectedDate((prev) => addDaysToDateKey(prev, direction));
    }
  };

  const handleJumpToday = () => {
    const nowKey = getTodayDateKey();
    setSelectedDate(nowKey);
    const d = parseDateKey(nowKey);
    setPickerYear(d.getFullYear());
    setPickerMonth(d.getMonth());
    setDatePickerOpen(false);
  };

  const handleToggleDatePicker = () => {
    if (!datePickerOpen) {
      const parsed = parseDateKey(selectedDate);
      setPickerYear(parsed.getFullYear());
      setPickerMonth(parsed.getMonth());
    }
    setDatePickerOpen((v) => !v);
  };

  const handlePickDate = (dateKey: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
    setSelectedDate(dateKey);
    setDatePickerOpen(false);
    // If currently in Foco (Top 3) and user picked another date, smoothly open Dia (24h) for that date
    if (planningView === 'today' && dateKey !== todayKey) {
      setPlanningView('day');
    }
  };

  const handleOpenDay24h = (dateKey: string) => {
    setSelectedDate(dateKey);
    setPlanningView('day');
  };

  // Task / Event modal helpers
  const openNewTaskAtDateTime = (
    dateKey: string,
    startTime = '',
    itemTypeOverride?: TaskItemType
  ) => {
    setEditingTask(null);
    setDefaultItemType(
      itemTypeOverride ?? (calendarFilter === 'events' ? 'event' : 'task')
    );
    setDefaultPillar('focus');
    setDefaultDueDate(dateKey);
    setDefaultStartTime(startTime);
    setTaskModalOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setDefaultItemType(task.itemType === 'event' ? 'event' : 'task');
    setDefaultDueDate(task.dueDate ?? '');
    setDefaultStartTime(task.startTime ?? '');
    setTaskModalOpen(true);
  };

  // TimeBlock modal helpers
  const openNewBlockModal = (defaultType: TimeBlockType = 'fixed') => {
    setEditingBlock(null);
    setBlockStart('14:00');
    setBlockEnd('15:30');
    setBlockTitle('');
    setBlockType(defaultType);
    setBlockPillar('focus');
    setBlockDaysOfWeek(ALL_DAYS_OF_WEEK);
    setBlockStartDate('');
    setBlockEndDate('');
    setBlockSkipOnHolidays(true);
    setBlockModalOpen(true);
  };

  const openEditBlockModal = (block: TimeBlock) => {
    setEditingBlock(block);
    setBlockStart(block.startTime);
    setBlockEnd(block.endTime);
    setBlockTitle(block.title);
    setBlockType(block.type);
    setBlockPillar(block.pillar);
    setBlockDaysOfWeek(
      block.daysOfWeek && block.daysOfWeek.length > 0 ? [...block.daysOfWeek] : ALL_DAYS_OF_WEEK
    );
    setBlockStartDate(block.startDate ?? '');
    setBlockEndDate(block.endDate ?? '');
    setBlockSkipOnHolidays(block.skipOnHolidays !== false);
    setBlockModalOpen(true);
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim() || isBlockDateRangeInvalid) return;
    const normalizedDays =
      blockDaysOfWeek.length > 0 && blockDaysOfWeek.length < 7
        ? [...blockDaysOfWeek].sort((a, b) => a - b)
        : undefined;
    const cleanStartDate = blockStartDate.trim() || undefined;
    const cleanEndDate = blockEndDate.trim() || undefined;
    if (editingBlock) {
      updateTimeBlock(editingBlock.id, {
        startTime: blockStart,
        endTime: blockEnd,
        title: blockTitle.trim(),
        type: blockType,
        pillar: blockPillar,
        daysOfWeek: normalizedDays,
        startDate: cleanStartDate,
        endDate: cleanEndDate,
        skipOnHolidays: blockSkipOnHolidays,
      });
    } else {
      addTimeBlock({
        startTime: blockStart,
        endTime: blockEnd,
        title: blockTitle.trim(),
        type: blockType,
        pillar: blockPillar,
        daysOfWeek: normalizedDays,
        startDate: cleanStartDate,
        endDate: cleanEndDate,
        skipOnHolidays: blockSkipOnHolidays,
      });
    }
    setBlockModalOpen(false);
  };

  const miniCalHeaders = weekStartsOn === 'monday' ? WEEK_DAYS_MON_FIRST : DAYS_OF_WEEK;
  const miniCalCells = useMemo(
    () => buildMiniCalendarCells(pickerYear, pickerMonth, weekStartsOn),
    [pickerYear, pickerMonth, weekStartsOn]
  );
  const miniCalMonthLabel = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
      new Date(pickerYear, pickerMonth, 1, 12, 0, 0)
    );
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [pickerYear, pickerMonth]);

  const showEarlyHoursToggle = planningView === 'day' || planningView === 'week';
  const isViewingToday = selectedDate === todayKey;

  return (
    <div className="space-y-5">
      {/* Unified Google Calendar Temporal Navigation Header */}
      <div className="rounded-2xl border border-border bg-card px-3.5 py-3 sm:px-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left Zone: Hoje + < > + Clickable Date Title (Mini-Calendar Popover) */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={handleJumpToday}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors min-h-[34px] whitespace-nowrap shrink-0 ${
                isViewingToday
                  ? 'border-[#8057E3]/45 bg-[#8057E3]/14 text-[#8057E3] dark:text-[#C4B0F7]'
                  : 'border-input bg-secondary text-foreground hover:border-[#8057E3]/50 hover:text-[#8057E3]'
              }`}
            >
              Hoje
            </button>

            <div className="inline-flex items-center rounded-lg border border-border bg-secondary/60 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => handleStepDate(-1)}
                aria-label={
                  planningView === 'month'
                    ? 'Mês anterior'
                    : planningView === 'week'
                      ? 'Semana anterior'
                      : 'Dia anterior'
                }
                className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-accent transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepDate(1)}
                aria-label={
                  planningView === 'month'
                    ? 'Próximo mês'
                    : planningView === 'week'
                      ? 'Próxima semana'
                      : 'Próximo dia'
                }
                className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-accent transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Clickable Date Title -> Opens Mini-Calendar & Direct Date Jump */}
            <div ref={pickerRef} className="relative min-w-0">
              <button
                type="button"
                onClick={handleToggleDatePicker}
                aria-expanded={datePickerOpen}
                aria-haspopup="dialog"
                title="Clique para pular para qualquer data do ano"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm sm:text-[15px] font-semibold tracking-tight text-foreground hover:bg-accent/70 transition-colors min-h-[34px] max-w-full"
              >
                <span className="truncate tabular-nums">{headerDateTitle}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform duration-150 ${
                    datePickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {datePickerOpen && (
                <div
                  role="dialog"
                  aria-label="Selecionar data no calendário"
                  className="absolute left-0 top-full mt-2 z-50 w-[280px] rounded-2xl border border-border bg-card p-3.5 shadow-2xl space-y-3 animate-fade-in"
                >
                  {/* Mini-calendar month stepper */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (pickerMonth === 0) {
                          setPickerMonth(11);
                          setPickerYear((y) => y - 1);
                        } else {
                          setPickerMonth((m) => m - 1);
                        }
                      }}
                      aria-label="Mês anterior no seletor"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-secondary text-foreground hover:bg-accent"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {miniCalMonthLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (pickerMonth === 11) {
                          setPickerMonth(0);
                          setPickerYear((y) => y + 1);
                        } else {
                          setPickerMonth((m) => m + 1);
                        }
                      }}
                      aria-label="Próximo mês no seletor"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-secondary text-foreground hover:bg-accent"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Weekday labels */}
                  <div className="grid grid-cols-7 gap-0.5 text-center">
                    {miniCalHeaders.map((h) => (
                      <span
                        key={h.id}
                        className="text-[10px] font-medium text-muted-foreground py-0.5"
                      >
                        {h.letter}
                      </span>
                    ))}
                  </div>

                  {/* Day grid */}
                  <div className="grid grid-cols-7 gap-0.5">
                    {miniCalCells.map((c) => {
                      const isSel = c.dateKey === selectedDate;
                      const isTod = c.dateKey === todayKey;
                      return (
                        <button
                          key={c.dateKey}
                          type="button"
                          onClick={() => handlePickDate(c.dateKey)}
                          className={`h-8 w-8 mx-auto flex items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors ${
                            isSel
                              ? 'bg-[#8057E3] text-white font-semibold'
                              : isTod
                                ? 'border border-[#8057E3] text-[#8057E3] dark:text-[#C4B0F7] font-semibold'
                                : c.inMonth
                                  ? 'text-foreground hover:bg-accent'
                                  : 'text-muted-foreground/40 hover:bg-accent/50'
                          }`}
                        >
                          {c.day}
                        </button>
                      );
                    })}
                  </div>

                  {/* Direct native YYYY-MM-DD input for jumping across years instantly */}
                  <div className="pt-2.5 border-t border-border flex items-center gap-2">
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) handlePickDate(e.target.value);
                      }}
                      aria-label="Ir para data específica"
                      className="flex-1 h-8 rounded-lg border border-input bg-secondary px-2 text-xs text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8057E3]/40"
                    />
                    <button
                      type="button"
                      onClick={handleJumpToday}
                      className="h-8 rounded-lg bg-[#8057E3]/15 px-2.5 text-[11px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] hover:bg-[#8057E3] hover:text-white transition-colors whitespace-nowrap"
                    >
                      Hoje
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Zone: Segmented Mode Switcher + Early Hours Toggle + New Task */}
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-between xl:justify-end">
            <div
              role="tablist"
              aria-label="Modo do calendário"
              className="inline-flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 flex-1 sm:flex-initial"
            >
              {VIEW_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = planningView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPlanningView(opt.id)}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                      active
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-[#8057E3] dark:text-[#A78BFA]' : ''
                      }`}
                    />
                    <span className="hidden sm:inline">{opt.label}</span>
                    <span className="sm:hidden">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {showEarlyHoursToggle && (
                <button
                  type="button"
                  onClick={() => setHideEarlyHours((v) => !v)}
                  aria-pressed={hideEarlyHours}
                  title={
                    hideEarlyHours
                      ? 'Mostrar todas as 24 horas (00h–23h)'
                      : 'Ocultar madrugada (00h–05h)'
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[34px] whitespace-nowrap ${
                    hideEarlyHours
                      ? 'border-[#8057E3]/50 bg-[#8057E3]/15 text-[#8057E3] dark:text-[#C4B0F7]'
                      : 'border-input bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {hideEarlyHours ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">Mostrar 24h</span>
                      <span className="md:hidden">24h</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">Ocultar 00h–05h</span>
                      <span className="md:hidden">06h–23h</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setHolidaysManagerOpen(true)}
                title="Gerenciar feriados nacionais e recessos personalizados"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F9D354]/30 bg-[#F9D354]/[0.08] px-2.5 py-1.5 text-xs font-medium text-[#F9D354] hover:bg-[#F9D354]/15 transition-colors min-h-[34px] whitespace-nowrap"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Feriados</span>
              </button>

              {planningView !== 'today' && (
                <button
                  type="button"
                  onClick={() => openNewTaskAtDateTime(selectedDate, '')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#8057E3] px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:opacity-90 transition-opacity min-h-[34px] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {calendarFilter === 'events' ? 'Novo Evento' : 'Nova Tarefa'}
                  </span>
                  <span className="sm:hidden">Novo</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Filter Bar (Tudo | Tarefas | Eventos) persisted across Dia, Semana & Mês */}
        {planningView !== 'today' && (
          <div className="pt-2.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">Exibir:</span>
              <div
                role="tablist"
                aria-label="Filtrar agenda por tipo"
                className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5 border border-border/60"
              >
                {(
                  [
                    { id: 'all', label: 'Tudo' },
                    { id: 'tasks', label: 'Tarefas' },
                    { id: 'events', label: 'Eventos' },
                  ] as const
                ).map((opt) => {
                  const active = calendarFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCalendarFilter(opt.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                        active
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="text-[11px] text-muted-foreground hidden sm:inline">
              {calendarFilter === 'all'
                ? 'Mostrando tarefas, eventos e blocos fixos'
                : calendarFilter === 'tasks'
                  ? 'Mostrando apenas tarefas acionáveis'
                  : 'Mostrando apenas eventos e compromissos'}
            </span>
          </div>
        )}
      </div>

      {/* Contextual Overload Alert ("Dia Cheio") when scheduling Today in Dia (24h) */}
      {planningView === 'day' && isViewingToday && todayOverloadInfo.isOverloaded && (
        <div
          role="status"
          className="rounded-2xl border border-warning/35 bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            <span className="text-foreground">
              <strong className="text-warning">Dia Cheio:</strong>{' '}
              <strong className="tabular-nums">
                {formatHoursMinutes(todayOverloadInfo.pendingMinutes)}
              </strong>{' '}
              planejadas hoje para capacidade de{' '}
              <strong className="tabular-nums">
                {formatHoursMinutes(todayOverloadInfo.capacity)}
              </strong>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPlanningView('today')}
            className="text-xs font-semibold text-warning hover:underline whitespace-nowrap"
          >
            Reequilibrar no Foco →
          </button>
        </div>
      )}

      {/* Active View Content */}
      {planningView === 'today' && <TodayTab selectedDate={selectedDate} />}

      {planningView === 'day' && (
        <TodayTimeline24h
          selectedDate={selectedDate}
          itemFilter={calendarFilter}
          hideEarlyHours={hideEarlyHours}
          onToggleHideEarlyHours={() => setHideEarlyHours((v) => !v)}
          showInternalEarlyToggle={false}
          onQuickCreateAtDateTime={openNewTaskAtDateTime}
          onEditTaskFull={openEditTask}
          onEditTimeBlock={openEditBlockModal}
          onCreateTimeBlock={() => openNewBlockModal('fixed')}
        />
      )}

      {planningView === 'week' && (
        <WeekTimeline24h
          selectedDate={selectedDate}
          itemFilter={calendarFilter}
          onSelectDate={setSelectedDate}
          onOpenDay24h={handleOpenDay24h}
          hideEarlyHours={hideEarlyHours}
          onToggleHideEarlyHours={() => setHideEarlyHours((v) => !v)}
          onQuickCreateAtDateTime={openNewTaskAtDateTime}
          onEditTaskFull={openEditTask}
          onEditTimeBlock={openEditBlockModal}
          onCreateTimeBlock={() => openNewBlockModal('fixed')}
        />
      )}

      {planningView === 'month' && (
        <MonthlyCalendarView
          selectedDate={selectedDate}
          itemFilter={calendarFilter}
          onSelectDate={setSelectedDate}
          onOpenDay24h={handleOpenDay24h}
          hideInternalMonthNav
          onScheduleOnDate={(dateKey) => openNewTaskAtDateTime(dateKey, '')}
          onEditTask={openEditTask}
        />
      )}

      {/* Shared Task / Event Modal for Dia (24h), Semana (24h), and Mês */}
      <TaskEditModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        defaultItemType={defaultItemType}
        defaultPillar={defaultPillar}
        defaultDay={null}
        defaultDueDate={defaultDueDate}
        defaultStartTime={defaultStartTime}
      />

      {/* Shared TimeBlock Modal for Dia (24h) and Semana (24h) */}
      <ResponsiveSheet
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title={editingBlock ? 'Editar Bloco de Tempo' : 'Novo Bloco de Tempo'}
        subtitle="Defina horário, natureza do bloco e pilar correspondente"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingBlock && (
              <div className="flex items-center gap-1.5 mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteTimeBlock(editingBlock.id);
                    setBlockModalOpen(false);
                  }}
                />
                <DuplicateActionButton
                  onClick={() => {
                    duplicateTimeBlock(editingBlock.id);
                    setBlockModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setBlockModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="planning-block-form"
              disabled={!blockTitle.trim() || isBlockDateRangeInvalid}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.99] disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingBlock ? 'Salvar Alterações' : 'Adicionar Bloco'}
            </button>
          </>
        }
      >
        <form id="planning-block-form" onSubmit={handleSaveBlock} className="space-y-4">
          <div>
            <FieldLabel htmlFor="planning-block-title" required>
              Título do bloco
            </FieldLabel>
            <TactileInput
              id="planning-block-title"
              type="text"
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Ex.: Sprint Dev, Aulas, Família..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="planning-block-start">Início</FieldLabel>
              <TactileInput
                id="planning-block-start"
                type="time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="planning-block-end">Fim</FieldLabel>
              <TactileInput
                id="planning-block-end"
                type="time"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Tipo do bloco</FieldLabel>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {([
                { id: 'fixed', label: 'Bloco Fixo' },
                { id: 'flexible', label: 'Temático Flexível' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBlockType(t.id)}
                  className={`rounded-md py-2 text-xs font-medium transition-all duration-150 ${
                    blockType === t.id
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>Dias da semana</FieldLabel>
            <TimeBlockDaysSelector
              value={blockDaysOfWeek}
              onChange={setBlockDaysOfWeek}
            />
          </div>

          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={blockPillar}
              onChange={(p) => {
                if (p) setBlockPillar(p);
              }}
            />
          </div>

          <TimeBlockValiditySection
            idPrefix="planning-block"
            startDate={blockStartDate}
            endDate={blockEndDate}
            skipOnHolidays={blockSkipOnHolidays}
            onStartDateChange={setBlockStartDate}
            onEndDateChange={setBlockEndDate}
            onSkipOnHolidaysChange={setBlockSkipOnHolidays}
          />
        </form>
      </ResponsiveSheet>
    </div>
  );
};
