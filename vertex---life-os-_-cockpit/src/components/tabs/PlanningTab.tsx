import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  ListTodo,
  Lock,
  Moon,
  Play,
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
  formatDateKeyBR,
  formatDaysOfWeekSummary,
  formatDuration,
  formatFullDatePT,
  formatHoursMinutes,
  formatMonthYearPT,
  formatWeekRangePT,
  getEffectiveDailyCapacityMinutes,
  getResolvedPillarMeta,
  getTaskOccurrencesOnDate,
  getTodayDateKey,
  getTodayDayOfWeek,
  getWeekDateKeys,
  isDateInPause,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockExpired,
  parseDateKey,
  parseTimeToMinutes,
  sortTaskOccurrencesByTime,
  toDateKey,
} from '../../types/planner';
import { TodayTab } from './TodayTab';
import { WeekTab } from './WeekTab';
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
import {
  TaskPillarBar,
  TaskPillarTag,
  TaskSubtasksAccordion,
  TaskSubtasksToggleButton,
} from '../TaskRowDecorators';

const VIEW_OPTIONS: {
  id: PlanningView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Foco', shortLabel: 'Foco', icon: Target },
  { id: 'day', label: 'Dia (24h)', shortLabel: 'Dia 24h', icon: CalendarClock },
  { id: 'week', label: 'Semana (Grade)', shortLabel: 'Semana', icon: CalendarDays },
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

const PRIORITY_DOT_COLOR: Record<'high' | 'medium' | 'low', string> = {
  high: 'var(--coral)',
  medium: '#F59E0B',
  low: 'var(--lime)',
};

export const PlanningTab: React.FC = () => {
  const {
    state,
    planningView,
    setPlanningView,
    addTask,
    toggleTaskCompleted,
    openFocusMode,
    addTimeBlock,
    updateTimeBlock,
    duplicateTimeBlock,
    deleteTimeBlock,
    setHolidaysManagerOpen,
    setShutdownOpen,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const weekStartsOn: WeekStartDay = state.settings.weekStartsOn ?? 'monday';

  // Global selectedDate (YYYY-MM-DD local) and filter shared across Dia (24h), Semana (Grade), and Mês
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarFilter, setCalendarFilter] = useState<CalendarItemFilter>('all');
  const [hideEarlyHours, setHideEarlyHours] = useState<boolean>(false);
  const [backlogMode, setBacklogMode] = useState<boolean>(false);

  // Lateral column state: Quick add task + Fixed blocks filter + Subtasks accordion
  const [quickTaskTitle, setQuickTaskTitle] = useState<string>('');
  const [blocksFilter, setBlocksFilter] = useState<'deadline' | 'all'>('deadline');
  const [expandedLateralSubtaskIds, setExpandedLateralSubtaskIds] = useState<Record<string, boolean>>({});
  const toggleLateralSubtask = (taskId: string) => {
    setExpandedLateralSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  // Interactive mini-calendar popover state
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => parseDateKey(todayKey).getFullYear());
  const [pickerMonth, setPickerMonth] = useState<number>(() => parseDateKey(todayKey).getMonth());
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Shared Task Modal for Day 24h, Week Grid, and Month views
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultItemType, setDefaultItemType] = useState<TaskItemType>('task');
  const [defaultDueDate, setDefaultDueDate] = useState<string>('');
  const [defaultStartTime, setDefaultStartTime] = useState<string>('');
  const [defaultPillar, setDefaultPillar] = useState<PillarId>('focus');

  // Shared TimeBlock Modal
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
    if (isDateInPause(todayKey, state.vacation_periods, 'hideBurnoutAlerts')) {
      return {
        isOverloaded: false,
        pendingMinutes: 0,
        capacity,
      };
    }
    const pendingMinutes = state.tasks
      .filter((t) => {
        if (t.archived || t.itemType === 'event' || isTaskCompletedOnDate(t, todayKey)) {
          return false;
        }
        if (isTaskTop3ForDate(t, todayKey)) return true;
        if (doesTaskOccurOnDate(t, todayKey, state.vacation_periods)) return true;
        if (!t.dueDate && t.plannedDay === todayDow) return true;
        return false;
      })
      .reduce((sum, t) => sum + (t.durationMinutes || 0), 0);
    return {
      isOverloaded: pendingMinutes > capacity,
      pendingMinutes,
      capacity,
    };
  }, [state.tasks, state.settings, state.timeBlocks, state.vacation_periods, todayKey, todayDow]);

  // Lateral Card 1: Tasks for selectedDate (or Today)
  const lateralDayTasks = useMemo(() => {
    const raw = getTaskOccurrencesOnDate(state.tasks, selectedDate, state.vacation_periods).filter(
      (o) => o.task.itemType !== 'event'
    );
    const seen = new Set(raw.map((o) => o.task.id));
    const merged = [...raw];
    if (selectedDate === todayKey) {
      for (const t of state.tasks) {
        if (
          !t.archived &&
          t.itemType !== 'event' &&
          !seen.has(t.id) &&
          (isTaskTop3ForDate(t, todayKey) || (!t.dueDate && t.plannedDay === todayDow))
        ) {
          seen.add(t.id);
          merged.push({ task: t, isProjectedRecurrence: false });
        }
      }
    }
    return sortTaskOccurrencesByTime(merged).sort((a, b) => {
      const aDone = isTaskCompletedOnDate(a.task, selectedDate) ? 1 : 0;
      const bDone = isTaskCompletedOnDate(b.task, selectedDate) ? 1 : 0;
      return aDone - bDone;
    });
  }, [state.tasks, state.vacation_periods, selectedDate, todayKey, todayDow]);

  const lateralDoneCount = useMemo(
    () =>
      lateralDayTasks.filter(({ task }) => isTaskCompletedOnDate(task, selectedDate)).length,
    [lateralDayTasks, selectedDate]
  );

  // Lateral Card 2: Fixed Blocks with deadlines (or all fixed blocks)
  const fixedBlocksList = useMemo(() => {
    const allFixed = [...state.timeBlocks]
      .filter((b) => b.type === 'fixed')
      .sort((a, b) => {
        const aExp = isTimeBlockExpired(a, todayKey) ? 1 : 0;
        const bExp = isTimeBlockExpired(b, todayKey) ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        if (a.endDate && b.endDate && a.endDate !== b.endDate) {
          return a.endDate.localeCompare(b.endDate);
        }
        if (a.endDate && !b.endDate) return -1;
        if (!a.endDate && b.endDate) return 1;
        return (parseTimeToMinutes(a.startTime) ?? 1440) - (parseTimeToMinutes(b.startTime) ?? 1440);
      });
    const withDeadline = allFixed.filter((b) => Boolean(b.endDate));
    return {
      allFixed,
      withDeadline,
      visible: blocksFilter === 'deadline' && withDeadline.length > 0 ? withDeadline : allFixed,
    };
  }, [state.timeBlocks, blocksFilter, todayKey]);

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTaskTitle.trim();
    if (!trimmed) return;
    addTask({
      title: trimmed,
      pillar: 'focus',
      itemType: 'task',
      durationMinutes: 30,
      dueDate: selectedDate,
      plannedDay: parseDateKey(selectedDate).getDay(),
    });
    setQuickTaskTitle('');
  };

  // Dynamic header date title depending on active mode
  const headerDateTitle = useMemo(() => {
    if (backlogMode) return 'Tarefas & Backlog';
    if (planningView === 'month') return formatMonthYearPT(selectedDate);
    if (planningView === 'week') return formatWeekRangePT(weekSlots);
    return formatFullDatePT(selectedDate);
  }, [backlogMode, planningView, selectedDate, weekSlots]);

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
    setBacklogMode(false);
    if (planningView === 'today' && dateKey !== todayKey) {
      setPlanningView('day');
    }
  };

  const handleOpenDay24h = (dateKey: string) => {
    setSelectedDate(dateKey);
    setBacklogMode(false);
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

  const showEarlyHoursToggle = !backlogMode && (planningView === 'day' || planningView === 'week');
  const isViewingToday = selectedDate === todayKey;
  const showAgendaBentoGrid =
    !backlogMode && (planningView === 'day' || planningView === 'week' || planningView === 'month');

  const isTodayDashboard = !backlogMode && planningView === 'today';

  const agendaNavBar = (
    <div className="bento rounded-2xl px-3.5 py-3 sm:px-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left Zone: Hoje + < > + Clickable Date Title */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={handleJumpToday}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors min-h-[34px] shrink-0 ${
                isViewingToday
                  ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)]'
                  : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)]'
              }`}
            >
              Hoje
            </button>

            <div className="inline-flex items-center rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] p-0.5 shrink-0">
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
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-main)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)] transition-colors"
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
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-main)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Clickable Date Title -> Opens Mini-Calendar */}
            <div ref={pickerRef} className="relative min-w-0">
              <button
                type="button"
                onClick={handleToggleDatePicker}
                aria-expanded={datePickerOpen}
                aria-haspopup="dialog"
                title="Clique para pular para qualquer data do ano"
                className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm sm:text-[15px] font-semibold tracking-tight text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors min-h-[34px] max-w-full text-left"
              >
                <span className="whitespace-normal break-words leading-snug tabular-nums">
                  {headerDateTitle}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                    datePickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {datePickerOpen && (
                <div
                  role="dialog"
                  aria-label="Selecionar data no calendário"
                  className="bento absolute left-0 top-full mt-2 z-50 w-[min(280px,calc(100vw-2rem))] rounded-2xl p-3.5 shadow-2xl space-y-3 animate-fade-in"
                >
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
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-semibold text-[var(--text-main)] tabular-nums">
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
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-0.5 text-center">
                    {miniCalHeaders.map((h) => (
                      <span
                        key={h.id}
                        className="text-[10px] font-mono font-medium text-[var(--text-muted)] py-0.5"
                      >
                        {h.letter}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5">
                    {miniCalCells.map((c) => {
                      const isSel = c.dateKey === selectedDate;
                      const isTod = c.dateKey === todayKey;
                      return (
                        <button
                          key={c.dateKey}
                          type="button"
                          onClick={() => handlePickDate(c.dateKey)}
                          className={`h-8 w-8 mx-auto flex items-center justify-center rounded-lg text-xs font-mono font-medium tabular-nums transition-colors ${
                            isSel
                              ? 'bg-[var(--accent)] text-white font-semibold'
                              : isTod
                                ? 'border border-[var(--accent)] text-[var(--accent)] font-semibold'
                                : c.inMonth
                                  ? 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                                  : 'text-[var(--text-muted)]/35 hover:bg-[var(--bg-surface)]/50'
                          }`}
                        >
                          {c.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--card-border)] flex items-center gap-2">
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) handlePickDate(e.target.value);
                      }}
                      aria-label="Ir para data específica"
                      className="flex-1 h-8 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 text-xs font-mono text-[var(--text-main)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                    />
                    <button
                      type="button"
                      onClick={handleJumpToday}
                      className="h-8 rounded-lg bg-[var(--accent-tint)] px-2.5 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors shrink-0"
                    >
                      Hoje
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Zone: Segmented Pill Switcher + Feriados + New */}
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-between xl:justify-end">
            <div
              role="tablist"
              aria-label="Modo da agenda"
              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] flex-1 sm:flex-initial max-w-full overflow-x-auto touch-scroll-x"
            >
              {VIEW_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = !backlogMode && planningView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setBacklogMode(false);
                      setPlanningView(opt.id);
                    }}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-all duration-150 shrink-0 ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">{opt.label}</span>
                    <span className="sm:hidden">{opt.shortLabel}</span>
                  </button>
                );
              })}

              <button
                type="button"
                role="tab"
                aria-selected={backlogMode}
                onClick={() => setBacklogMode(true)}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-all duration-150 shrink-0 ${
                  backlogMode
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <ListTodo className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Tarefas</span>
                <span className="sm:hidden">Tarefas</span>
              </button>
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[34px] shrink-0 ${
                    hideEarlyHours
                      ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)]'
                      : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {hideEarlyHours ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">24h</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">06h–23h</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setHolidaysManagerOpen(true)}
                title="Gerenciar feriados nacionais e recessos personalizados"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--coral)]/35 bg-[var(--coral)]/[0.08] px-3 py-1.5 text-xs font-medium text-[var(--coral)] hover:bg-[var(--coral)]/15 transition-colors min-h-[34px] shrink-0"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Feriados</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Filter Bar (Tudo | Tarefas | Eventos) */}
        {showAgendaBentoGrid && (
          <div className="pt-2.5 border-t border-[var(--card-border)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0">Exibir:</span>
              <div
                role="tablist"
                aria-label="Filtrar agenda por tipo"
                className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-0.5 border border-[var(--card-border)]"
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
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                        active
                          ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
                {calendarFilter === 'all'
                  ? 'Mostrando tarefas, eventos e blocos fixos'
                  : calendarFilter === 'tasks'
                    ? 'Mostrando apenas tarefas acionáveis'
                    : 'Mostrando apenas eventos e compromissos'}
              </span>

              {planningView === 'day' && (
                <button
                  type="button"
                  onClick={() => setShutdownOpen(true)}
                  aria-label="Encerrar Dia"
                  title="Abrir ritual de encerramento do dia"
                  className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 sm:py-1 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)]/45 hover:bg-[var(--accent-tint)]/55 hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-[30px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/45"
                >
                  <Moon className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
                  <span>Encerrar Dia</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
  );

  return (
    <div className="space-y-5">
      {/* Unified Fusion v3 Agenda Navigation Header (rendered at top for Agenda/Backlog views; below Pulso do Dia on Foco/Hoje) */}
      {!isTodayDashboard && agendaNavBar}

      {/* Contextual Overload Alert ("Dia Cheio") */}
      {!backlogMode && planningView === 'day' && isViewingToday && todayOverloadInfo.isOverloaded && (
        <div
          role="status"
          className="bento rounded-2xl border-warning/35 bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0 self-start mt-0.5" />
            <span className="text-[var(--text-main)] whitespace-normal break-words leading-snug">
              <strong className="text-warning">Dia Cheio:</strong>{' '}
              <strong className="font-mono tabular-nums">
                {formatHoursMinutes(todayOverloadInfo.pendingMinutes)}
              </strong>{' '}
              planejadas hoje para capacidade de{' '}
              <strong className="font-mono tabular-nums">
                {formatHoursMinutes(todayOverloadInfo.capacity)}
              </strong>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPlanningView('today')}
            className="text-xs font-semibold text-warning hover:underline shrink-0"
          >
            Reequilibrar no Foco →
          </button>
        </div>
      )}

      {/* Active View: Dashboard / Foco (Etapa 2 untouched) */}
      {isTodayDashboard && (
        <TodayTab selectedDate={selectedDate} navigationBar={agendaNavBar} />
      )}

      {/* Active View: Tarefas & Backlog */}
      {backlogMode && <WeekTab embedded />}

      {/* Active View: Agenda Bento Grid Layout (Day 24h 8+4 | Week Grid full-width | Month 8+4 with Agenda do Dia in lateral slot) */}
      {showAgendaBentoGrid && (
        <div
          className={
            planningView === 'day'
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
              : 'w-full min-w-0'
          }
        >
          {/* Main Area (8 cols on Day 24h; full width on Week Grid & Month) */}
          <div className={planningView === 'day' ? 'lg:col-span-8 min-w-0' : 'w-full min-w-0'}>
            {planningView === 'day' && (
              <TodayTimeline24h
                selectedDate={selectedDate}
                itemFilter={calendarFilter}
                hideEarlyHours={hideEarlyHours}
                onToggleHideEarlyHours={() => setHideEarlyHours((v) => !v)}
                showInternalEarlyToggle={false}
                compactSingleColumn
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
                onOpenBacklog={() => setBacklogMode(true)}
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
                sidebarCols="4"
                onScheduleOnDate={(dateKey) => openNewTaskAtDateTime(dateKey, '')}
                onEditTask={openEditTask}
                onEditTimeBlock={openEditBlockModal}
              />
            )}
          </div>

          {/* Lateral Bento Column (4 cols) — shown on Dia (24h); hidden on Semana (Grade) & Mês */}
          {planningView === 'day' && (
          <aside className="lg:col-span-4 space-y-5 min-w-0">
            {/* Bento Card 1: Tarefas de Hoje / do Dia */}
            <section className="bento rounded-2xl p-4 sm:p-5 space-y-3.5 w-full max-w-full overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                    {isViewingToday ? 'Foco Diário' : formatDateKeyBR(selectedDate)}
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    {isViewingToday ? 'Tarefas de Hoje' : 'Tarefas do Dia'}
                  </h2>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)] bg-[var(--accent-tint)] rounded-full px-2.5 py-0.5 shrink-0">
                  {lateralDoneCount}/{lateralDayTasks.length}
                </span>
              </div>

              {/* Quick Inline Add Task */}
              <form onSubmit={handleQuickAddTask} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder="Adicionar tarefa rápida..."
                  aria-label="Adicionar tarefa rápida para este dia"
                  className="flex-1 min-w-0 h-9 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent)] transition-colors"
                />
                <button
                  type="submit"
                  disabled={!quickTaskTitle.trim()}
                  aria-label="Adicionar tarefa"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-35 transition-opacity shrink-0"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>

              {/* Unified Hairline-Divided Task List */}
              {lateralDayTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/45 p-4 text-center">
                  <p className="text-xs text-[var(--text-muted)]">
                    Nenhuma tarefa para esta data. Use o campo acima para adicionar rapidamente.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--card-border)]">
                  {lateralDayTasks.map(({ task }) => {
                    const isDone = isTaskCompletedOnDate(task, selectedDate);
                    const isSubsExpanded = Boolean(expandedLateralSubtaskIds[task.id]);
                    const dotColor = PRIORITY_DOT_COLOR[task.impact];

                    return (
                      <div
                        key={`lat_${task.id}_${selectedDate}`}
                        className="group py-2.5 first:pt-1 last:pb-0"
                      >
                        <div className="flex items-stretch gap-2.5">
                          <TaskPillarBar pillar={task.pillar} muted={isDone} />

                          <button
                            type="button"
                            onClick={() => toggleTaskCompleted(task.id, selectedDate)}
                            aria-label={
                              isDone
                                ? `Desmarcar ${task.title}`
                                : `Concluir ${task.title}`
                            }
                            className="mt-0.5 shrink-0 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-full"
                          >
                            <span
                              className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 transition-all duration-150 ${
                                isDone
                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                  : 'border-[var(--text-muted)]/50 hover:border-[var(--accent)]'
                              }`}
                            >
                              {isDone && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                          </button>

                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              className="w-full text-left focus-visible:outline-none"
                            >
                              <p
                                className={`text-xs sm:text-[13px] font-medium whitespace-normal break-words leading-snug ${
                                  isDone
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                                }`}
                              >
                                {task.title}
                              </p>
                            </button>

                            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: dotColor }}
                                aria-hidden="true"
                              />
                              <TaskPillarTag pillar={task.pillar} />
                              {task.startTime && (
                                <>
                                  <span aria-hidden="true">•</span>
                                  <span className="font-mono tabular-nums text-[var(--accent)]">
                                    {task.startTime}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">•</span>
                              <span className="font-mono tabular-nums inline-flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                {formatDuration(task.durationMinutes)}
                              </span>
                              <TaskSubtasksToggleButton
                                task={task}
                                expanded={isSubsExpanded}
                                onToggle={() => toggleLateralSubtask(task.id)}
                              />
                            </div>
                          </div>

                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => openFocusMode(task.id)}
                              title="Iniciar Modo Foco"
                              aria-label={`Focar em ${task.title}`}
                              className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-all shrink-0 self-start"
                            >
                              <Play className="h-3 w-3 fill-current" />
                            </button>
                          )}
                        </div>

                        <TaskSubtasksAccordion task={task} expanded={isSubsExpanded} />
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Bento Card 2: Lembretes / Blocos Fixos com Prazo */}
            <section className="bento rounded-2xl p-4 sm:p-5 space-y-3.5 w-full max-w-full overflow-hidden">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                    Vigência & Rotina Fixa
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    Blocos Fixos & Prazos
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => openNewBlockModal('fixed')}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors shrink-0 self-start"
                >
                  <Plus className="h-3 w-3" />
                  <span>Bloco</span>
                </button>
              </div>

              {fixedBlocksList.withDeadline.length > 0 && (
                <div className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-0.5 border border-[var(--card-border)]">
                  <button
                    type="button"
                    onClick={() => setBlocksFilter('deadline')}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      blocksFilter === 'deadline'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    Com Prazo ({fixedBlocksList.withDeadline.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlocksFilter('all')}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      blocksFilter === 'all'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    Todos ({fixedBlocksList.allFixed.length})
                  </button>
                </div>
              )}

              {fixedBlocksList.visible.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/45 p-4 text-center">
                  <p className="text-xs text-[var(--text-muted)]">
                    Nenhum bloco fixo cadastrado ainda.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--card-border)]">
                  {fixedBlocksList.visible.map((block) => {
                    const expired = isTimeBlockExpired(block, todayKey);
                    const daysLabel = formatDaysOfWeekSummary(block.daysOfWeek);
                    const pillarMeta = getResolvedPillarMeta(
                      block.pillar,
                      state.settings.customPillars
                    );

                    return (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => openEditBlockModal(block)}
                        className={`w-full py-2.5 first:pt-1 last:pb-0 text-left flex items-start gap-2.5 group transition-opacity ${
                          expired ? 'opacity-65' : ''
                        }`}
                      >
                        <span
                          className="mt-1 flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent)] shrink-0 self-start"
                          aria-hidden="true"
                        >
                          <Lock className="h-3 w-3" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs sm:text-[13px] font-medium text-[var(--text-main)] group-hover:text-[var(--accent)] whitespace-normal break-words leading-snug min-w-0 flex-1">
                              {block.title}
                            </span>
                            {block.endDate && (
                              <span
                                className={`text-[10px] font-mono font-semibold rounded-md px-1.5 py-0.5 shrink-0 self-start ${
                                  expired
                                    ? 'bg-[var(--coral)]/15 text-[var(--coral)]'
                                    : 'bg-[var(--accent-tint)] text-[var(--accent)]'
                                }`}
                              >
                                {expired ? 'Encerrado' : `Até ${formatDateKeyBR(block.endDate)}`}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: pillarMeta.hex }}
                              aria-hidden="true"
                            />
                            <span className="font-mono tabular-nums">
                              {block.startTime}–{block.endTime}
                            </span>
                            <span aria-hidden="true">•</span>
                            <span>{daysLabel}</span>
                            {block.skipOnHolidays !== false && (
                              <>
                                <span aria-hidden="true">•</span>
                                <span>Pula feriados</span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </aside>
          )}
        </div>
      )}

      {/* Shared Task / Event Modal */}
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

      {/* Shared TimeBlock Modal */}
      <ResponsiveSheet
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title={editingBlock ? 'Editar Bloco de Tempo' : 'Novo Bloco de Tempo'}
        subtitle="Defina horário, vigência, dias da semana e comportamento em feriados"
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
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="planning-block-form"
              disabled={!blockTitle.trim() || isBlockDateRangeInvalid}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all duration-150 shrink-0 cursor-pointer"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="planning-block-start">Início</FieldLabel>
              <TactileInput
                id="planning-block-start"
                type="time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="planning-block-end">Fim</FieldLabel>
              <TactileInput
                id="planning-block-end"
                type="time"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Tipo do bloco</FieldLabel>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]">
              {(
                [
                  { id: 'fixed', label: 'Bloco Fixo' },
                  { id: 'flexible', label: 'Temático Flexível' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBlockType(t.id)}
                  className={`rounded-lg py-2 text-xs font-medium transition-all duration-150 ${
                    blockType === t.id
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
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
