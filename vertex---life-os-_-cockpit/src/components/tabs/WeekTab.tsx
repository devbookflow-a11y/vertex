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
  isTaskCompletedOnDate,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { TaskEditModal } from '../TaskEditModal';
import { MonthlyCalendarView } from '../MonthlyCalendarView';
import { TaskSubtasksBadge, TaskSubtasksExpandedList } from '../TaskSubtasksInline';

type HorizonScope = 'week' | 'month';
type WeekViewMode = 'pillars' | 'days' | 'triage';
type TriageQuadrant = 'all' | 'quick_wins' | 'strategic' | 'maintenance';

const IMPACT_LABELS: Record<ImpactLevel, string> = {
  high: 'Alto impacto',
  medium: 'Médio impacto',
  low: 'Baixo impacto',
};

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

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
    navigateTo,
  } = usePlanner();

  const [scope, setScope] = useState<HorizonScope>('week');
  const activeScope: HorizonScope = embedded ? 'week' : scope;
  const [viewMode, setViewMode] = useState<WeekViewMode>('pillars');
  const [selectedDay, setSelectedDay] = useState<number | 'all' | 'unscheduled'>('all');
  const [triageFilter, setTriageFilter] = useState<TriageQuadrant>('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Record<string, boolean>>({});
  const [rebalancingDay, setRebalancingDay] = useState<number | null>(null);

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

  // Compute pending duration per weekday to detect "Dia Cheio" overload
  const overloadedDays = useMemo(() => {
    const minutesByDay = new Map<number, number>();
    for (const task of state.tasks) {
      if (task.archived || task.itemType === 'event' || isTaskCompletedOnDate(task, todayKey)) {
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
  }, [state.tasks, dailyCapacityMinutes, todayKey]);

  const toggleSubtaskExpand = (taskId: string) => {
    setExpandedSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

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
    () => pillarStats.filter((p) => p.neglected),
    [pillarStats]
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

  const renderTaskRow = (task: Task, showPillarBadge = true) => {
    const safeUrl = formatSafeUrl(task.externalUrl);
    const isDone = isTaskCompletedOnDate(task, todayKey);
    const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
    const dayObj =
      task.plannedDay !== null ? DAYS_OF_WEEK.find((d) => d.id === task.plannedDay) : null;
    const isSubsExpanded = Boolean(expandedSubtaskIds[task.id]);
    const isInRebalanceFocus =
      rebalancingDay !== null && viewMode === 'days' && selectedDay === rebalancingDay;

    return (
      <div
        key={task.id}
        className={`group rounded-xl border border-border p-3 transition-colors duration-150 ${
          isDone ? 'bg-secondary/40 opacity-65' : 'bg-secondary/55 hover:bg-accent/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <PillarSideBar pillar={task.pillar} />

          <button
            type="button"
            onClick={() => toggleTaskCompleted(task.id, todayKey)}
            aria-label={`Alternar conclusão de ${task.title}`}
            className="flex h-10 w-10 -ml-1.5 items-center justify-center rounded-lg shrink-0"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all duration-150 ${
                isDone
                  ? 'bg-success border-success text-[#050507] scale-105'
                  : 'border-input hover:border-primary'
              }`}
            >
              {isDone && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
          </button>

          {/* Click body -> Open Edit Modal */}
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => openEditTaskModal(task)}
              className="w-full text-left focus-visible:outline-none"
            >
              <div className="flex items-center gap-2">
                <p
                  className={`text-sm font-medium leading-snug truncate transition-colors ${
                    isDone
                      ? 'line-through text-muted-foreground'
                      : 'text-foreground group-hover:text-primary'
                  }`}
                >
                  {task.title}
                </p>
                {task.isTodayTop3 && (
                  <span className="text-[10px] font-semibold text-primary bg-[var(--primary-soft)] px-1.5 py-0.5 rounded shrink-0">
                    Top 3
                  </span>
                )}
              </div>
            </button>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
              {showPillarBadge && <PillarBadge pillar={task.pillar} compact />}
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3 w-3" />
                {formatDuration(task.durationMinutes)}
              </span>
              {(task.focusedMinutes ?? 0) > 0 && (
                <span className="inline-flex items-center rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary tabular-nums">
                  {formatDuration(task.focusedMinutes ?? 0)} foco
                </span>
              )}
              <TaskSubtasksBadge
                task={task}
                expanded={isSubsExpanded}
                onToggleExpand={() => toggleSubtaskExpand(task.id)}
              />
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {task.dueDate
                  ? formatDateKeyShortPT(task.dueDate)
                  : dayObj
                    ? dayObj.short
                    : 'Na semana'}
              </span>
              {recSummary && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                    <Repeat className="h-2.5 w-2.5" />
                    {recSummary}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{IMPACT_LABELS[task.impact]}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isInRebalanceFocus && !isDone && (
              <button
                type="button"
                onClick={() => deferTaskToWeek(task.id)}
                title="Liberar deste dia e voltar para a semana"
                className="rounded-lg border border-warning/40 bg-warning-soft px-2 h-8 text-[11px] font-semibold text-warning hover:border-warning transition-colors whitespace-nowrap"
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
                className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/35 bg-[var(--primary-soft)] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
              </button>
            )}
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir link externo de ${task.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-primary hover:bg-accent transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {!task.isTodayTop3 && !isDone && (
              <button
                type="button"
                onClick={() => promoteTaskToToday(task.id)}
                title={filledTop3Count >= 3 ? 'Top 3 cheio (3/3)' : 'Mover para Top 3 de Hoje'}
                className="flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 h-8 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Hoje</span>
              </button>
            )}
          </div>
        </div>

        {isSubsExpanded && <TaskSubtasksExpandedList task={task} />}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar Card with "Visão Semanal | Visão Mensal" Segmented Control */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
              {activeScope === 'week' ? 'Calibragem da Semana' : 'Radar Mensal de Datas'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {activeScope === 'week' ? (
                <>
                  Equilibre os 5 pilares e promova prioridades. Top 3 atual:{' '}
                  <span className="font-semibold text-foreground tabular-nums">
                    {filledTop3Count}/3
                  </span>{' '}
                  ocupados.
                </>
              ) : (
                'Visualize compromissos, recorrências previstas e prazos críticos do ano em um só olhar.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {!embedded && (
              <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60">
                <button
                  type="button"
                  onClick={() => setScope('week')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                    activeScope === 'week'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Visão Semanal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('month')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                    activeScope === 'month'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Visão Mensal</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => openNewTaskModal()}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Tarefa</span>
            </button>
          </div>
        </div>

        {/* Sub-controls shown when in Weekly Scope */}
        {activeScope === 'week' && (
          <>
            <div className="mt-4 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 w-full sm:w-auto">
                {([
                  { id: 'pillars', label: 'Pilares', icon: LayoutGrid },
                  { id: 'days', label: 'Por Dia', icon: CalendarDays },
                  { id: 'triage', label: 'Triagem', icon: SlidersHorizontal },
                ] as const).map((tab) => {
                  const Icon = tab.icon;
                  const active = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                        active
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showCompleted}
                    onChange={(e) => setShowCompleted(e.target.checked)}
                    className="rounded border-input accent-[var(--primary)]"
                  />
                  <span>Mostrar concluídas</span>
                </label>
                {filledTop3Count === 3 && (
                  <button
                    type="button"
                    onClick={() => navigateTo('planning', 'today')}
                    className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
                  >
                    Ver Top 3 →
                  </button>
                )}
              </div>
            </div>

            {/* Balance Radar Strip */}
            <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2.5">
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
                      : 'border-border bg-secondary/70 hover:bg-accent/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: pillar.hex }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      {pendingCount}
                    </span>
                  </div>
                  <span className="mt-1 block text-[11px] font-medium text-muted-foreground truncate">
                    {pillar.shortLabel}
                  </span>
                </button>
              ))}
            </div>

            {neglectedPillars.length > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-warning/35 bg-warning-soft px-3 py-2 text-xs text-warning">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  Atenção: pilar sem ações planejadas esta semana —{' '}
                  <strong>{neglectedPillars.map((p) => p.pillar.shortLabel).join(', ')}</strong>.
                </span>
              </div>
            )}

            {/* Overload Protection ("Dia Cheio") Banner for Weekly Planning */}
            {overloadedDays.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-warning/35 bg-warning-soft px-3.5 py-2.5 text-xs">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                  <p className="text-foreground leading-snug">
                    <strong className="text-warning">Dia Cheio:</strong>{' '}
                    <strong>{overloadedDays[0].day.full}</strong> soma{' '}
                    <strong className="tabular-nums">
                      {formatHoursMinutes(overloadedDays[0].minutes)}
                    </strong>{' '}
                    de tarefas para uma capacidade de{' '}
                    <strong className="tabular-nums">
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
                  className="inline-flex items-center gap-1 rounded-lg border border-warning/45 bg-card px-2.5 py-1.5 text-xs font-semibold text-warning hover:border-warning transition-colors whitespace-nowrap shrink-0"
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

      {/* WEEKLY SCOPE VIEWS */}
      {activeScope === 'week' && viewMode === 'pillars' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pillarStats.map(({ pillar, tasks, neglected }) => (
            <section
              key={pillar.id}
              className={`rounded-2xl border p-4 sm:p-5 bg-card text-card-foreground transition-colors ${
                neglected ? 'border-dashed border-warning/55' : 'border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <PillarBadge pillar={pillar.id} />
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {tasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openNewTaskModal(pillar.id)}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>

              {tasks.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openNewTaskModal(pillar.id)}
                  className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-4 text-center hover:border-primary/50 transition-colors"
                >
                  <p className="text-xs font-medium text-foreground">
                    {neglected ? 'Área sem ações esta semana' : 'Todas as tarefas concluídas'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    + Clique para planejar uma ação em {pillar.shortLabel}
                  </p>
                </button>
              ) : (
                <div className="space-y-2">{tasks.map((task) => renderTaskRow(task, false))}</div>
              )}
            </section>
          ))}
        </div>
      )}

      {activeScope === 'week' && viewMode === 'days' && (
        <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedDay === 'all'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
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
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-primary text-primary-foreground border-primary'
                      : isToday
                        ? 'bg-[var(--primary-soft)] text-primary border-primary/30'
                        : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {d.short}
                  {isToday ? ' · Hoje' : ''}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedDay('unscheduled')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedDay === 'unscheduled'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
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
              className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center hover:border-primary/50 transition-colors"
            >
              <p className="text-xs font-medium text-foreground">
                Nenhuma tarefa alocada para este filtro
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                + Clique para planejar uma tarefa aqui
              </p>
            </button>
          ) : (
            <div className="space-y-2">{dayFilteredTasks.map((t) => renderTaskRow(t, true))}</div>
          )}
        </section>
      )}

      {activeScope === 'week' && viewMode === 'triage' && (
        <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Matriz Rápida de Triagem (Impacto × Esforço)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Filtre tarefas pendentes para decidir o que merece entrar no foco desta semana
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([
              { id: 'all', title: 'Todas pendentes', desc: 'Visão completa' },
              { id: 'quick_wins', title: 'Ganhos Rápidos', desc: 'Alto impacto · Baixo esforço' },
              { id: 'strategic', title: 'Apostas Profundas', desc: 'Alto impacto · Mais esforço' },
              { id: 'maintenance', title: 'Manutenção', desc: 'Médio / Baixo impacto' },
            ] as const).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setTriageFilter(q.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  triageFilter === q.id
                    ? 'border-primary/50 bg-[var(--primary-soft)]'
                    : 'border-border bg-background hover:bg-accent/50'
                }`}
              >
                <span
                  className={`block text-xs font-semibold ${
                    triageFilter === q.id ? 'text-primary' : 'text-foreground'
                  }`}
                >
                  {q.title}
                </span>
                <span className="block text-[11px] text-muted-foreground mt-0.5">{q.desc}</span>
              </button>
            ))}
          </div>

          {triageFilteredTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              Nenhuma tarefa pendente neste quadrante.
            </p>
          ) : (
            <div className="space-y-2">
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
