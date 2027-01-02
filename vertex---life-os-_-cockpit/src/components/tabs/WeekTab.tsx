import React, { useMemo, useState } from 'react';
import {
  Plus,
  Check,
  ArrowUpRight,
  ExternalLink,
  AlertCircle,
  Clock,
  SlidersHorizontal,
  LayoutGrid,
  CalendarDays,
  Calendar,
  Repeat,
  Play,
  AlertTriangle,
  CalendarClock,
  Inbox,
  CheckCircle2,
  CircleDot,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  ImpactLevel,
  PillarId,
  Task,
  formatDateKeyShortPT,
  formatDuration,
  formatHoursMinutes,
  formatRecurrenceSummary,
  formatSafeUrl,
  getEffectiveDailyCapacityMinutes,
  getResolvedPillarList,
  getTodayDateKey,
  getTodayDayOfWeek,
  isDateInPause,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
} from '../../types/planner';
import { PillarBadge } from '../PillarBadge';
import { TaskEditModal } from '../TaskEditModal';
import { MonthlyCalendarView } from '../MonthlyCalendarView';
import {
  TaskPillarBar,
  TaskPillarTag,
  TaskSubtasksAccordion,
  TaskSubtasksToggleButton,
} from '../TaskRowDecorators';

type HorizonScope = 'week' | 'month';
type WeekViewMode = 'status' | 'pillars' | 'days' | 'triage';
type TriageQuadrant = 'all' | 'quick_wins' | 'strategic' | 'maintenance';

const PRIORITY_META: Record<ImpactLevel, { label: string; dotColor: string }> = {
  high: { label: 'Alta', dotColor: 'var(--coral)' },
  medium: { label: 'Média', dotColor: '#F59E0B' },
  low: { label: 'Baixa', dotColor: 'var(--lime)' },
};

const SURFACE_CARD =
  'bento rounded-2xl text-[var(--text-main)] transition-colors duration-150';

interface WeekTabProps {
  embedded?: boolean;
}

export const WeekTab: React.FC<WeekTabProps> = ({ embedded = false }) => {
  const {
    state,
    top3Slots,
    toggleTaskCompleted,
    promoteTaskToToday,
    openFocusMode,
    deferTaskToWeek,
    deleteTask,
    addInboxItem,
    convertInboxToTask,
    deleteInboxItem,
    navigateTo,
  } = usePlanner();

  const [scope, setScope] = useState<HorizonScope>('week');
  const activeScope: HorizonScope = embedded ? 'week' : scope;
  const [viewMode, setViewMode] = useState<WeekViewMode>('status');
  const [selectedDay, setSelectedDay] = useState<number | 'all' | 'unscheduled'>('all');
  const [triageFilter, setTriageFilter] = useState<TriageQuadrant>('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Record<string, boolean>>({});
  const [rebalancingDay, setRebalancingDay] = useState<number | null>(null);
  const [openMobileMenuTaskId, setOpenMobileMenuTaskId] = useState<string | null>(null);
  const [quickInboxText, setQuickInboxText] = useState<string>('');

  // Task Modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalDefaultPillar, setModalDefaultPillar] = useState<PillarId>('focus');
  const [modalDefaultDay, setModalDefaultDay] = useState<number | null>(null);
  const [modalDefaultDueDate, setModalDefaultDueDate] = useState<string>('');

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const filledTop3Count = top3Slots.filter(Boolean).length;

  const dailyCapacityMinutes = useMemo(
    () => getEffectiveDailyCapacityMinutes(state.settings, state.timeBlocks),
    [state.settings, state.timeBlocks]
  );

  const isBurnoutAlertsHiddenToday = useMemo(
    () => Boolean(isDateInPause(todayKey, state.vacation_periods, 'hideBurnoutAlerts')),
    [todayKey, state.vacation_periods]
  );

  const isRecurringPausedToday = useMemo(
    () => Boolean(isDateInPause(todayKey, state.vacation_periods, 'pauseRecurringTasks')),
    [todayKey, state.vacation_periods]
  );

  // Compute pending duration per weekday to detect "Dia Cheio" overload
  const overloadedDays = useMemo(() => {
    if (isBurnoutAlertsHiddenToday) return [];
    const minutesByDay = new Map<number, number>();
    for (const task of state.tasks) {
      if (task.archived || task.itemType === 'event' || isTaskCompletedOnDate(task, todayKey)) {
        continue;
      }
      if (isRecurringPausedToday && task.recurrence !== 'none') {
        continue;
      }
      if (typeof task.plannedDay === 'number' && task.plannedDay >= 0 && task.plannedDay <= 6) {
        minutesByDay.set(
          task.plannedDay,
          (minutesByDay.get(task.plannedDay) ?? 0) + (task.durationMinutes || 0)
        );
      }
    }
    return DAYS_OF_WEEK.map((d) => ({
      day: d,
      minutes: minutesByDay.get(d.id) ?? 0,
    })).filter((entry) => entry.minutes > dailyCapacityMinutes);
  }, [
    state.tasks,
    dailyCapacityMinutes,
    todayKey,
    isBurnoutAlertsHiddenToday,
    isRecurringPausedToday,
  ]);

  const toggleSubtaskExpand = (taskId: string) => {
    setExpandedSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const nonArchivedTasks = useMemo(
    () => state.tasks.filter((t) => !t.archived && t.itemType !== 'event'),
    [state.tasks]
  );

  // Bento Status Buckets: Inbox/Backlog, Pendentes, Em Andamento, Concluídas
  const statusBuckets = useMemo(() => {
    const backlogTasks: Task[] = [];
    const inProgressTasks: Task[] = [];
    const pendingTasks: Task[] = [];
    const completedTasks: Task[] = [];

    for (const task of nonArchivedTasks) {
      const done = isTaskCompletedOnDate(task, todayKey);
      if (done) {
        completedTasks.push(task);
        continue;
      }

      const hasStartedSubtask =
        Array.isArray(task.subtasks) && task.subtasks.some((s) => s.done);
      const isInProgress =
        isTaskTop3ForDate(task, todayKey) ||
        (task.focusedMinutes ?? 0) > 0 ||
        hasStartedSubtask;

      if (isInProgress) {
        inProgressTasks.push(task);
      } else if (!task.dueDate && task.plannedDay === null) {
        backlogTasks.push(task);
      } else {
        pendingTasks.push(task);
      }
    }

    return {
      backlogTasks,
      inProgressTasks,
      pendingTasks,
      completedTasks,
    };
  }, [nonArchivedTasks, todayKey]);

  const activeWeekTasks = useMemo(
    () =>
      state.tasks.filter((t) => {
        if (t.archived) return false;
        if (!showCompleted && isTaskCompletedOnDate(t, todayKey)) return false;
        return true;
      }),
    [state.tasks, showCompleted, todayKey]
  );

  // Pillar health radar
  const pillarStats = useMemo(() => {
    return getResolvedPillarList(state.settings.customPillars).map((pillar) => {
      const allForPillar = state.tasks.filter((t) => !t.archived && t.pillar === pillar.id);
      const pending = allForPillar.filter((t) => !isTaskCompletedOnDate(t, todayKey));
      return {
        pillar,
        total: allForPillar.length,
        pendingCount: pending.length,
        tasks: activeWeekTasks.filter((t) => t.pillar === pillar.id),
        neglected: allForPillar.length === 0,
      };
    });
  }, [state.tasks, state.settings.customPillars, activeWeekTasks, todayKey]);

  const neglectedPillars = useMemo(
    () => (isBurnoutAlertsHiddenToday ? [] : pillarStats.filter((p) => p.neglected)),
    [pillarStats, isBurnoutAlertsHiddenToday]
  );

  const dayFilteredTasks = useMemo(() => {
    if (selectedDay === 'all') return activeWeekTasks;
    if (selectedDay === 'unscheduled') {
      return activeWeekTasks.filter((t) => t.plannedDay === null);
    }
    return activeWeekTasks.filter((t) => t.plannedDay === selectedDay);
  }, [activeWeekTasks, selectedDay]);

  const triageFilteredTasks = useMemo(() => {
    const pendingOnly = state.tasks.filter(
      (t) => !t.archived && !isTaskCompletedOnDate(t, todayKey)
    );
    return pendingOnly.filter((t) => {
      if (triageFilter === 'all') return true;
      if (triageFilter === 'quick_wins') return t.impact === 'high' && t.effort === 'low';
      if (triageFilter === 'strategic') return t.impact === 'high' && t.effort !== 'low';
      return t.impact !== 'high';
    });
  }, [state.tasks, triageFilter, todayKey]);

  const openNewTaskModal = (
    defaultPillar: PillarId = 'focus',
    defaultDay: number | null = null,
    defaultDue = ''
  ) => {
    setEditingTask(null);
    setModalDefaultPillar(defaultPillar);
    setModalDefaultDay(defaultDay);
    setModalDefaultDueDate(defaultDue);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setModalDefaultDueDate(task.dueDate ?? '');
    setTaskModalOpen(true);
  };

  const handleQuickInboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInboxText.trim();
    if (!trimmed) return;
    addInboxItem(trimmed, null);
    setQuickInboxText('');
  };

  // Fusion v3 ultra-minimalist hairline-divided task row (ZERO TRUNCATE)
  const renderTaskRow = (task: Task, _showPillarLabel = true) => {
    const safeUrl = formatSafeUrl(task.externalUrl);
    const isDone = isTaskCompletedOnDate(task, todayKey);
    const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
    const dayObj =
      task.plannedDay !== null ? DAYS_OF_WEEK.find((d) => d.id === task.plannedDay) : null;
    const priority = PRIORITY_META[task.impact] ?? PRIORITY_META.medium;
    const isSubsExpanded = Boolean(expandedSubtaskIds[task.id]);
    const isMobileMenuOpen = openMobileMenuTaskId === task.id;
    const isInRebalanceFocus =
      rebalancingDay !== null && viewMode === 'days' && selectedDay === rebalancingDay;

    return (
      <div
        key={task.id}
        className={`group relative py-3 first:pt-1 last:pb-1 transition-colors ${
          isDone ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-stretch gap-3">
          <TaskPillarBar pillar={task.pillar} muted={isDone} />

          {/* Circular Checkbox in var(--accent) */}
          <button
            type="button"
            onClick={() => toggleTaskCompleted(task.id, todayKey)}
            aria-label={`Alternar conclusão de ${task.title}`}
            className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full shrink-0 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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

          {/* Main Task Body — 100% Visible Title + Discreet Metadata Line */}
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => openEditTaskModal(task)}
              className="w-full text-left focus-visible:outline-none"
            >
              <p
                className={`text-sm font-medium whitespace-normal break-words leading-relaxed transition-colors ${
                  isDone
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                }`}
              >
                {task.title}
              </p>
            </button>

            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
              {/* 6px Colored Priority Dot */}
              <span
                className="inline-flex items-center gap-1"
                title={`Prioridade ${priority.label}`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: priority.dotColor }}
                  aria-hidden="true"
                />
                <span>{priority.label}</span>
              </span>

              <TaskPillarTag pillar={task.pillar} />

              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                <Clock className="h-3 w-3" />
                {formatDuration(task.durationMinutes)}
              </span>

              <span aria-hidden="true">•</span>
              <span className="font-mono tabular-nums">
                {task.dueDate
                  ? formatDateKeyShortPT(task.dueDate)
                  : dayObj
                    ? dayObj.short
                    : 'Backlog'}
                {task.startTime ? ` ${task.startTime}` : ''}
              </span>

              {isTaskTop3ForDate(task, todayKey) && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="font-semibold text-[var(--accent)]">Top 3</span>
                </>
              )}

              {(task.focusedMinutes ?? 0) > 0 && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
                    {formatDuration(task.focusedMinutes ?? 0)} foco
                  </span>
                </>
              )}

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
                onToggle={() => toggleSubtaskExpand(task.id)}
              />
            </div>
          </div>

          {/* Desktop / Tablet Secondary Actions (Discreet on Hover) */}
          <div className="hidden sm:flex items-center gap-1 shrink-0 self-start sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
            {isInRebalanceFocus && !isDone && (
              <button
                type="button"
                onClick={() => deferTaskToWeek(task.id)}
                title="Liberar deste dia e voltar para a semana"
                className="rounded-lg border border-warning/40 bg-warning-soft px-2 h-7 text-[11px] font-semibold text-warning hover:border-warning transition-colors shrink-0"
              >
                Soltar dia
              </button>
            )}
            {!isDone && (
              <button
                type="button"
                onClick={() => openFocusMode(task.id)}
                title="Iniciar Modo Foco"
                aria-label={`Iniciar Modo Foco para ${task.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-tint)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
              >
                <Play className="h-3 w-3 fill-current" />
              </button>
            )}
            {!isTaskTop3ForDate(task, todayKey) && !isDone && (
              <button
                type="button"
                onClick={() => promoteTaskToToday(task.id)}
                title={filledTop3Count >= 3 ? 'Top 3 cheio (3/3)' : 'Mover para Top 3 de Hoje'}
                aria-label={`Promover ${task.title} para Hoje`}
                className="flex h-7 items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>Hoje</span>
              </button>
            )}
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir link externo de ${task.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => openEditTaskModal(task)}
              title="Editar tarefa"
              aria-label={`Editar ${task.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteTask(task.id)}
              title="Excluir tarefa"
              aria-label={`Excluir ${task.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--coral)]/10 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Smartphone Compact "⋯" Action Menu */}
          <div className="sm:hidden relative shrink-0 self-start">
            <button
              type="button"
              onClick={() =>
                setOpenMobileMenuTaskId((prev) => (prev === task.id ? null : task.id))
              }
              aria-expanded={isMobileMenuOpen}
              aria-label={`Mais ações para ${task.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {isMobileMenuOpen && (
              <div className="bento absolute right-0 top-8 z-30 w-44 rounded-xl p-1.5 shadow-xl space-y-0.5">
                {!isDone && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMobileMenuTaskId(null);
                      openFocusMode(task.id);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Iniciar Foco</span>
                  </button>
                )}
                {!isTaskTop3ForDate(task, todayKey) && !isDone && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMobileMenuTaskId(null);
                      promoteTaskToToday(task.id);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    <span>Mover para Top 3</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMobileMenuTaskId(null);
                    openEditTaskModal(task);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Editar</span>
                </button>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpenMobileMenuTaskId(null)}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Abrir link</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMobileMenuTaskId(null);
                    deleteTask(task.id);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--coral)] hover:bg-[var(--coral)]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Excluir</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <TaskSubtasksAccordion task={task} expanded={isSubsExpanded} />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar Bento Card */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Execução & Backlog
            </span>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-main)]">
              {activeScope === 'week' ? 'Tarefas & Backlog' : 'Radar Mensal de Datas'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {activeScope === 'week' ? (
                <>
                  Organize capturas, prioridades ativas e entregas. Top 3 atual:{' '}
                  <span className="font-mono font-semibold text-[var(--text-main)] tabular-nums">
                    {filledTop3Count}/3
                  </span>
                  .
                </>
              ) : (
                'Visualize compromissos, recorrências previstas e prazos críticos do ano.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {!embedded && (
              <div className="flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={() => setScope('week')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 shrink-0 ${
                    activeScope === 'week'
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Tarefas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('month')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 shrink-0 ${
                    activeScope === 'month'
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Calendário</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => openNewTaskModal()}
              className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:opacity-90 active:scale-[0.98] transition-all duration-150 min-h-[36px] shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Tarefa</span>
            </button>
          </div>
        </div>

        {/* Sub-controls shown when in Tasks/Week Scope */}
        {activeScope === 'week' && (
          <>
            <div className="mt-4 pt-4 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] w-full sm:w-auto overflow-x-auto">
                {(
                  [
                    { id: 'status', label: 'Por Status', icon: ListChecks },
                    { id: 'pillars', label: 'Pilares', icon: LayoutGrid },
                    { id: 'days', label: 'Por Dia', icon: CalendarDays },
                    { id: 'triage', label: 'Triagem', icon: SlidersHorizontal },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 shrink-0 ${
                        active
                          ? 'bg-[var(--accent)] text-white shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                {viewMode !== 'status' && (
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showCompleted}
                      onChange={(e) => setShowCompleted(e.target.checked)}
                      className="rounded border-[var(--card-border)] accent-[var(--accent)]"
                    />
                    <span>Mostrar concluídas</span>
                  </label>
                )}
                {filledTop3Count === 3 && (
                  <button
                    type="button"
                    onClick={() => navigateTo('planning', 'today')}
                    className="text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
                  >
                    Ver Top 3 →
                  </button>
                )}
              </div>
            </div>

            {/* Balance Radar Strip (5 Pillars) */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
              {pillarStats.map(({ pillar, pendingCount, neglected }) => (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => {
                    setViewMode('pillars');
                    if (neglected) openNewTaskModal(pillar.id);
                  }}
                  className={`rounded-xl border p-2.5 text-left transition-colors duration-150 ${
                    neglected
                      ? 'border-dashed border-warning/60 bg-warning-soft hover:border-warning'
                      : 'border-[var(--card-border)] bg-[var(--bg-surface)]/70 hover:border-[var(--card-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: pillar.hex }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-mono font-semibold text-[var(--text-main)] tabular-nums">
                      {pendingCount}
                    </span>
                  </div>
                  <span className="mt-1 block text-[11px] font-medium text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                    {pillar.shortLabel}
                  </span>
                </button>
              ))}
            </div>

            {neglectedPillars.length > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-warning/35 bg-warning-soft px-3 py-2 text-xs text-warning">
                <AlertCircle className="h-4 w-4 shrink-0 self-start mt-0.5" />
                <span className="whitespace-normal break-words leading-snug">
                  Atenção: pilar sem ações planejadas esta semana —{' '}
                  <strong>{neglectedPillars.map((p) => p.pillar.shortLabel).join(', ')}</strong>.
                </span>
              </div>
            )}

            {/* Overload Protection ("Dia Cheio") Banner */}
            {overloadedDays.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-warning/35 bg-warning-soft px-3.5 py-2.5 text-xs">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0 self-start mt-0.5" />
                  <p className="text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    <strong className="text-warning">Dia Cheio:</strong>{' '}
                    <strong>{overloadedDays[0].day.full}</strong> soma{' '}
                    <strong className="font-mono tabular-nums">
                      {formatHoursMinutes(overloadedDays[0].minutes)}
                    </strong>{' '}
                    de tarefas para uma capacidade de{' '}
                    <strong className="font-mono tabular-nums">
                      {formatHoursMinutes(dailyCapacityMinutes)}
                    </strong>
                    {overloadedDays.length > 1
                      ? ` (+${overloadedDays.length - 1} ${overloadedDays.length === 2 ? 'outro dia' : 'outros dias'})`
                      : ''}
                    .
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const targetDow = overloadedDays[0].day.id;
                    setViewMode('days');
                    setSelectedDay(targetDow);
                    setRebalancingDay(targetDow);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-warning/45 bg-[var(--card)] px-2.5 py-1.5 text-xs font-semibold text-warning hover:border-warning transition-colors shrink-0"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>Reequilibrar</span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* MONTHLY RADAR SCOPE */}
      {activeScope === 'month' && (
        <MonthlyCalendarView
          onScheduleOnDate={(dateKey) => openNewTaskModal('focus', null, dateKey)}
          onEditTask={(task) => openEditTaskModal(task)}
        />
      )}

      {/* ============================================================
          VIEW MODE 1 (DEFAULT): BENTO GRID BY STATUS
          (Inbox / Backlog • Em Andamento • Pendentes • Concluídas)
          ============================================================ */}
      {activeScope === 'week' && viewMode === 'status' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* MODULE 1: Inbox / Backlog */}
          <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent)] shrink-0">
                  <Inbox className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    Inbox / Backlog
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Capturas rápidas e tarefas sem data definida
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--card-border)] rounded-full px-2.5 py-0.5 shrink-0">
                {state.inbox.length + statusBuckets.backlogTasks.length}
              </span>
            </div>

            {/* Quick Capture Input directly into Inbox */}
            <form onSubmit={handleQuickInboxSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={quickInboxText}
                onChange={(e) => setQuickInboxText(e.target.value)}
                placeholder="Capturar ideia ou tarefa no Inbox..."
                aria-label="Capturar item rápido no Inbox"
                className="flex-1 min-w-0 h-9 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
              <button
                type="submit"
                disabled={!quickInboxText.trim()}
                aria-label="Adicionar ao Inbox"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-35 transition-opacity shrink-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            {state.inbox.length === 0 && statusBuckets.backlogTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-5 text-center">
                <p className="text-xs text-[var(--text-muted)]">
                  Inbox e backlog limpos. Capture qualquer pensamento acima.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)]">
                {/* Raw Inbox Captures */}
                {state.inbox.map((item) => (
                  <div
                    key={item.id}
                    className="group py-2.5 first:pt-1 flex items-start gap-2.5"
                  >
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0 self-start"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-relaxed">
                        {item.text}
                      </p>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Captura no Inbox
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 self-start">
                      <button
                        type="button"
                        onClick={() => convertInboxToTask(item.id, { pillar: item.pillar ?? 'focus' })}
                        title="Converter em Tarefa"
                        className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--accent)] hover:border-[var(--accent)]/50 transition-colors"
                      >
                        + Tarefa
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInboxItem(item.id)}
                        aria-label={`Excluir captura ${item.text}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--coral)]/10 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Unscheduled Backlog Tasks */}
                {statusBuckets.backlogTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </section>

          {/* MODULE 2: Em Andamento (Top 3, Foco ou Subtarefas iniciadas) */}
          <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent)] shrink-0">
                  <CircleDot className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    Em Andamento
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Top 3 de hoje, sessões iniciadas ou com subtarefas ativas
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)] bg-[var(--accent-tint)] rounded-full px-2.5 py-0.5 shrink-0">
                {statusBuckets.inProgressTasks.length}
              </span>
            </div>

            {statusBuckets.inProgressTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-5 text-center">
                <p className="text-xs text-[var(--text-muted)]">
                  Nenhuma tarefa em andamento no momento. Promova uma prioridade para o Top 3 ou inicie o Modo Foco.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)]">
                {statusBuckets.inProgressTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </section>

          {/* MODULE 3: Pendentes */}
          <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 shrink-0">
                  <ListChecks className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    Pendentes
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Agendadas na semana ou com prazo definido
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--card-border)] rounded-full px-2.5 py-0.5">
                  {statusBuckets.pendingTasks.length}
                </span>
                <button
                  type="button"
                  onClick={() => openNewTaskModal()}
                  aria-label="Adicionar tarefa pendente"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {statusBuckets.pendingTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-5 text-center">
                <p className="text-xs text-[var(--text-muted)]">
                  Nenhuma tarefa pendente agendada.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)]">
                {statusBuckets.pendingTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </section>

          {/* MODULE 4: Concluídas */}
          <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--lime)] shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-main)]">
                    Concluídas
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Entregas finalizadas recentemente
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--lime)] bg-[var(--success-soft)] rounded-full px-2.5 py-0.5 shrink-0">
                {statusBuckets.completedTasks.length}
              </span>
            </div>

            {statusBuckets.completedTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-5 text-center">
                <p className="text-xs text-[var(--text-muted)]">
                  As tarefas concluídas aparecerão registradas aqui.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)]">
                {statusBuckets.completedTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW MODE 2: PILARES */}
      {activeScope === 'week' && viewMode === 'pillars' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {pillarStats.map(({ pillar, tasks, neglected }) => (
            <section
              key={pillar.id}
              className={`${SURFACE_CARD} p-4 sm:p-5 ${
                neglected ? 'border-dashed border-warning/55' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <PillarBadge pillar={pillar.id} />
                  <span className="text-xs font-mono font-medium text-[var(--text-muted)] tabular-nums">
                    {tasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openNewTaskModal(pillar.id)}
                  className="flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>

              {tasks.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openNewTaskModal(pillar.id)}
                  className="w-full rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-4 text-center hover:border-[var(--accent)]/50 transition-colors"
                >
                  <p className="text-xs font-medium text-[var(--text-main)]">
                    {neglected ? 'Área sem ações esta semana' : 'Todas as tarefas concluídas'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    + Clique para planejar uma ação em {pillar.shortLabel}
                  </p>
                </button>
              ) : (
                <div className="divide-y divide-[var(--card-border)]">
                  {tasks.map((task) => renderTaskRow(task, false))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* VIEW MODE 3: POR DIA */}
      {activeScope === 'week' && viewMode === 'days' && (
        <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium shrink-0 border transition-colors ${
                selectedDay === 'all'
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
              }`}
            >
              Todos
            </button>
            {DAYS_OF_WEEK.map((d) => {
              const isToday = d.id === todayDow;
              const isSelected = selectedDay === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDay(d.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : isToday
                        ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {d.short}
                  {isToday ? ' • Hoje' : ''}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedDay('unscheduled')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium shrink-0 border transition-colors ${
                selectedDay === 'unscheduled'
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
              }`}
            >
              Sem dia fixo
            </button>
          </div>

          {dayFilteredTasks.length === 0 ? (
            <button
              type="button"
              onClick={() =>
                openNewTaskModal('focus', typeof selectedDay === 'number' ? selectedDay : null)
              }
              className="w-full rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 p-6 text-center hover:border-[var(--accent)]/50 transition-colors"
            >
              <p className="text-xs font-medium text-[var(--text-main)]">
                Nenhuma tarefa alocada para este filtro
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                + Clique para planejar uma tarefa aqui
              </p>
            </button>
          ) : (
            <div className="divide-y divide-[var(--card-border)]">
              {dayFilteredTasks.map((t) => renderTaskRow(t, true))}
            </div>
          )}
        </section>
      )}

      {/* VIEW MODE 4: TRIAGEM */}
      {activeScope === 'week' && viewMode === 'triage' && (
        <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-main)]">
              Matriz Rápida de Triagem (Impacto × Esforço)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Filtre tarefas pendentes para decidir o que merece entrar no foco desta semana
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'all', title: 'Todas pendentes', desc: 'Visão completa' },
                { id: 'quick_wins', title: 'Ganhos Rápidos', desc: 'Alto impacto • Baixo esforço' },
                { id: 'strategic', title: 'Apostas Profundas', desc: 'Alto impacto • Mais esforço' },
                { id: 'maintenance', title: 'Manutenção', desc: 'Médio / Baixo impacto' },
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setTriageFilter(q.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  triageFilter === q.id
                    ? 'border-[var(--accent)]/50 bg-[var(--accent-tint)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)]/60 hover:border-[var(--card-hover)]'
                }`}
              >
                <span
                  className={`block text-xs font-semibold ${
                    triageFilter === q.id ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {q.title}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                  {q.desc}
                </span>
              </button>
            ))}
          </div>

          {triageFilteredTasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--card-border)] p-6 text-center text-xs text-[var(--text-muted)]">
              Nenhuma tarefa pendente neste quadrante.
            </p>
          ) : (
            <div className="divide-y divide-[var(--card-border)]">
              {triageFilteredTasks.map((task) => renderTaskRow(task, true))}
            </div>
          )}
        </section>
      )}

      {/* Shared Create / Edit Task Modal */}
      <TaskEditModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        defaultPillar={modalDefaultPillar}
        defaultDay={modalDefaultDay}
        defaultDueDate={modalDefaultDueDate}
      />
    </div>
  );
};
