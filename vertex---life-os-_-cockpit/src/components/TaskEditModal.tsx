import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  ListChecks,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  CustomRecurrenceMode,
  CustomRecurrenceRule,
  DAYS_OF_WEEK,
  EffortLevel,
  ImpactLevel,
  MonthlyNthWeek,
  PillarId,
  RECURRENCE_LABELS,
  RecurrenceType,
  Task,
  TaskItemType,
  TaskSubtask,
  addDaysToDateKey,
  detectScheduleConflicts,
  findAlignedTimeBlocks,
  findNextFreeTimeSlot,
  formatDateKeyShortPT,
  formatDuration,
  formatMonthlyOrdinalExample,
  formatRecurrenceSummary,
  generateId,
  getTodayDateKey,
  isTaskTop3ForDate,
  parseDateKey,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import {
  DaySelector,
  DeepLinkInput,
  DuplicateActionButton,
  DurationSelector,
  FieldLabel,
  ImpactEffortSelector,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from './ui/TactileFormControls';

interface TaskEditModalProps {
  open: boolean;
  onClose: () => void;
  task: Task | null; // null = create mode
  defaultItemType?: TaskItemType;
  defaultPillar?: PillarId;
  defaultDay?: number | null;
  defaultDueDate?: string;
  defaultStartTime?: string;
  defaultIsTop3?: boolean;
  preferredSlot?: number;
}

const RECURRENCE_OPTIONS: RecurrenceType[] = ['none', 'daily', 'weekly', 'monthly', 'custom'];

const CUSTOM_MODE_OPTIONS: { id: CustomRecurrenceMode; label: string }[] = [
  { id: 'interval_days', label: 'A cada X dias' },
  { id: 'weekdays', label: 'Dias da semana' },
  { id: 'monthly_nth_weekday', label: 'No mês (Ordinal)' },
];

const INTERVAL_PRESETS: { value: number; label: string }[] = [
  { value: 2, label: 'Dias alternados (2)' },
  { value: 3, label: 'A cada 3 dias' },
  { value: 10, label: 'A cada 10 dias' },
  { value: 15, label: 'Quinzenal (15)' },
];

const WEEKDAY_PRESETS: { label: string; days: number[] }[] = [
  { label: 'Seg–Sex', days: [1, 2, 3, 4, 5] },
  { label: 'Seg / Qua / Sex', days: [1, 3, 5] },
  { label: 'Ter / Qui', days: [2, 4] },
  { label: 'Fim de semana', days: [0, 6] },
];

const NTH_WEEK_OPTIONS: { value: MonthlyNthWeek; label: string }[] = [
  { value: 1, label: 'Primeira (1ª)' },
  { value: 2, label: 'Segunda (2ª)' },
  { value: 3, label: 'Terceira (3ª)' },
  { value: 4, label: 'Quarta (4ª)' },
  { value: -1, label: 'Última' },
];

const WEEKDAY_SELECT_LABELS: { id: number; label: string }[] = [
  { id: 0, label: 'Domingo' },
  { id: 1, label: 'Segunda-feira' },
  { id: 2, label: 'Terça-feira' },
  { id: 3, label: 'Quarta-feira' },
  { id: 4, label: 'Quinta-feira' },
  { id: 5, label: 'Sexta-feira' },
  { id: 6, label: 'Sábado' },
];

function isSameDayList(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((v, idx) => v === sb[idx]);
}

export const TaskEditModal: React.FC<TaskEditModalProps> = ({
  open,
  onClose,
  task,
  defaultItemType = 'task',
  defaultPillar = 'focus',
  defaultDay = null,
  defaultDueDate = '',
  defaultStartTime = '',
  defaultIsTop3 = false,
  preferredSlot,
}) => {
  const { state, addTask, updateTask, duplicateTask, deleteTask, top3Slots, showToast } =
    usePlanner();

  const [itemType, setItemType] = useState<TaskItemType>(defaultItemType);
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState<PillarId>(defaultPillar);
  const [duration, setDuration] = useState<number>(30);
  const [plannedDay, setPlannedDay] = useState<number | null>(defaultDay);
  const [dueDate, setDueDate] = useState<string>(defaultDueDate);
  const [startTime, setStartTime] = useState<string>(defaultStartTime);
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [customMode, setCustomMode] = useState<CustomRecurrenceMode>('interval_days');
  const [customInterval, setCustomInterval] = useState<number>(2);
  const [customWeekdays, setCustomWeekdays] = useState<number[]>([1, 3, 5]);
  const [customNthWeek, setCustomNthWeek] = useState<MonthlyNthWeek>(1);
  const [customMonthlyWeekday, setCustomMonthlyWeekday] = useState<number>(5);
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [impact, setImpact] = useState<ImpactLevel>('high');
  const [effort, setEffort] = useState<EffortLevel>('low');
  const [externalUrl, setExternalUrl] = useState('');
  const [sendToTop3, setSendToTop3] = useState<boolean>(defaultIsTop3);
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');

  useEffect(() => {
    if (!open) return;
    const currentTodayKey = getTodayDateKey();
    if (task) {
      setItemType(task.itemType === 'event' ? 'event' : 'task');
      setTitle(task.title);
      setPillar(task.pillar);
      setDuration(task.durationMinutes);
      setPlannedDay(task.plannedDay);
      setDueDate(task.dueDate ?? '');
      setStartTime(task.startTime ?? '');
      setRecurrence(task.recurrence ?? 'none');
      const existingRule = task.recurrenceRule;
      const anchorDow =
        task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
          ? parseDateKey(task.dueDate).getDay()
          : parseDateKey(currentTodayKey).getDay();
      setCustomMode(existingRule?.mode ?? 'interval_days');
      setCustomInterval(
        existingRule?.interval && existingRule.interval >= 1 ? existingRule.interval : 2
      );
      setCustomWeekdays(
        existingRule?.daysOfWeek && existingRule.daysOfWeek.length > 0
          ? [...existingRule.daysOfWeek].sort((a, b) => a - b)
          : [1, 3, 5]
      );
      setCustomNthWeek(existingRule?.nthWeek ?? 1);
      setCustomMonthlyWeekday(
        typeof existingRule?.weekday === 'number' ? existingRule.weekday : anchorDow
      );
      setCustomEndDate(existingRule?.endDate ?? '');
      setImpact(task.impact);
      setEffort(task.effort);
      setExternalUrl(task.externalUrl ?? '');
      setSendToTop3(isTaskTop3ForDate(task, currentTodayKey));
      setSubtasks(task.subtasks ? task.subtasks.map((s) => ({ ...s })) : []);
      setNewSubtaskText('');
    } else {
      const initialDue = defaultDueDate ?? '';
      const initialType = defaultItemType ?? 'task';
      const anchorDow =
        initialDue && /^\d{4}-\d{2}-\d{2}$/.test(initialDue)
          ? parseDateKey(initialDue).getDay()
          : parseDateKey(currentTodayKey).getDay();
      setItemType(initialType);
      setTitle('');
      setPillar(defaultPillar);
      setDuration(defaultStartTime || initialType === 'event' ? 60 : 30);
      setDueDate(initialDue);
      setStartTime(defaultStartTime ?? '');
      setPlannedDay(
        initialDue && /^\d{4}-\d{2}-\d{2}$/.test(initialDue)
          ? parseDateKey(initialDue).getDay()
          : defaultDay
      );
      setRecurrence('none');
      setCustomMode('interval_days');
      setCustomInterval(2);
      setCustomWeekdays([1, 3, 5]);
      setCustomNthWeek(1);
      setCustomMonthlyWeekday(anchorDow);
      setCustomEndDate('');
      setImpact('high');
      setEffort('low');
      setExternalUrl('');
      setSendToTop3(initialType === 'event' ? false : defaultIsTop3);
      setSubtasks([]);
      setNewSubtaskText('');
    }
  }, [
    open,
    task,
    defaultItemType,
    defaultPillar,
    defaultDay,
    defaultDueDate,
    defaultStartTime,
    defaultIsTop3,
  ]);

  const handleAddSubtask = () => {
    const trimmed = newSubtaskText.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { id: generateId('sub'), title: trimmed, done: false }]);
    setNewSubtaskText('');
  };

  const handleToggleSubtaskDraft = (subId: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, done: !s.done } : s))
    );
  };

  const handleRenameSubtaskDraft = (subId: string, nextTitle: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, title: nextTitle } : s))
    );
  };

  const handleRemoveSubtaskDraft = (subId: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== subId));
  };

  const todayKey = getTodayDateKey();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const filledTop3 = top3Slots.filter(Boolean).length;
  const top3Full = filledTop3 >= 3 && !(task ? isTaskTop3ForDate(task, todayKey) : false);
  const isEvent = itemType === 'event';

  const handleDueDateChange = (nextDate: string) => {
    setDueDate(nextDate);
    if (nextDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      setPlannedDay(parseDateKey(nextDate).getDay());
    }
  };

  const effectiveConflictDateKey =
    dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : '';

  const scheduleConflicts = useMemo(() => {
    if (!effectiveConflictDateKey || !startTime.trim()) return [];
    return detectScheduleConflicts({
      dateKey: effectiveConflictDateKey,
      startTime,
      durationMinutes: duration,
      pillar,
      tasks: state.tasks,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
      excludeTaskId: task?.id,
    });
  }, [
    effectiveConflictDateKey,
    startTime,
    duration,
    pillar,
    state.tasks,
    state.timeBlocks,
    state.holidays,
    task?.id,
  ]);

  const alignedBlocks = useMemo(() => {
    if (!effectiveConflictDateKey || !startTime.trim()) return [];
    return findAlignedTimeBlocks({
      dateKey: effectiveConflictDateKey,
      startTime,
      durationMinutes: duration,
      pillar,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
    });
  }, [effectiveConflictDateKey, startTime, duration, pillar, state.timeBlocks, state.holidays]);

  const handleMoveToNextFreeSlot = () => {
    const targetDate = effectiveConflictDateKey || todayKey;
    const suggestion = findNextFreeTimeSlot({
      dateKey: targetDate,
      durationMinutes: duration,
      preferredStartTime: startTime || '08:00',
      pillar,
      tasks: state.tasks,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
      excludeTaskId: task?.id,
    });

    if (!suggestion) {
      showToast('Não há faixa livre suficiente neste dia ou no próximo.', 'warning');
      return;
    }

    setStartTime(suggestion.startTime);
    if (suggestion.dateKey !== dueDate) {
      handleDueDateChange(suggestion.dateKey);
    }

    showToast(
      suggestion.wrappedToNextDay
        ? `Movido para ${formatDateKeyShortPT(suggestion.dateKey)} às ${suggestion.startTime}–${suggestion.endTime}.`
        : `Horário ajustado para ${suggestion.startTime}–${suggestion.endTime}.`,
      'success'
    );
  };

  const handleRecurrenceChange = (next: RecurrenceType) => {
    setRecurrence(next);
    if (next !== 'none' && !dueDate) {
      handleDueDateChange(todayKey);
    }
  };

  const toggleCustomWeekday = (dayId: number) => {
    setCustomWeekdays((prev) => {
      if (prev.includes(dayId)) {
        if (prev.length === 1) return prev; // Keep at least 1 active weekday
        return prev.filter((d) => d !== dayId);
      }
      return [...prev, dayId].sort((a, b) => a - b);
    });
  };

  const buildCurrentCustomRule = (): CustomRecurrenceRule | undefined => {
    if (recurrence !== 'custom') return undefined;
    const cleanEnd =
      customEndDate.trim() && /^\d{4}-\d{2}-\d{2}$/.test(customEndDate.trim())
        ? customEndDate.trim()
        : undefined;

    if (customMode === 'interval_days') {
      return {
        mode: 'interval_days',
        interval: Math.max(1, Math.min(365, Math.round(customInterval || 1))),
        ...(cleanEnd ? { endDate: cleanEnd } : {}),
      };
    }
    if (customMode === 'weekdays') {
      const safeDays = customWeekdays.length > 0 ? [...customWeekdays].sort((a, b) => a - b) : [1];
      return {
        mode: 'weekdays',
        daysOfWeek: safeDays,
        ...(cleanEnd ? { endDate: cleanEnd } : {}),
      };
    }
    return {
      mode: 'monthly_nth_weekday',
      nthWeek: customNthWeek,
      weekday: customMonthlyWeekday,
      ...(cleanEnd ? { endDate: cleanEnd } : {}),
    };
  };

  const currentRulePreview = buildCurrentCustomRule();
  const recurrenceSummaryPreview = formatRecurrenceSummary(recurrence, currentRulePreview);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanSubtasks = subtasks
      .map((s) => ({ ...s, title: s.title.trim() }))
      .filter((s) => s.title.length > 0);

    const recurrenceRule = buildCurrentCustomRule();
    const resolvedDueDate =
      dueDate.trim() || (recurrence !== 'none' ? todayKey : undefined);

    if (task) {
      updateTask(task.id, {
        itemType,
        title: title.trim(),
        pillar,
        durationMinutes: duration,
        plannedDay,
        dueDate: resolvedDueDate,
        startTime: startTime.trim() || undefined,
        recurrence,
        recurrenceRule,
        impact,
        effort,
        externalUrl: externalUrl.trim() || undefined,
        subtasks: cleanSubtasks.length > 0 ? cleanSubtasks : undefined,
      });
      onClose();
    } else {
      const res = addTask({
        itemType,
        title: title.trim(),
        pillar,
        durationMinutes: duration,
        plannedDay,
        dueDate: resolvedDueDate,
        startTime: startTime.trim() || undefined,
        recurrence,
        recurrenceRule,
        impact,
        effort,
        externalUrl: externalUrl.trim() || undefined,
        subtasks: cleanSubtasks.length > 0 ? cleanSubtasks : undefined,
        isTodayTop3: isEvent ? false : sendToTop3,
        preferredSlot: isEvent ? undefined : preferredSlot,
      });
      if (res.ok) onClose();
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={
        task
          ? isEvent
            ? 'Editar Evento'
            : 'Editar Tarefa'
          : isEvent
            ? 'Novo Evento'
            : 'Nova Tarefa'
      }
      subtitle={
        task
          ? 'Ajuste tipo, data, horário, recorrência ou atalho externo'
          : isEvent
            ? 'Compromisso, reunião ou marco com horário no seu calendário'
            : 'Configure os detalhes, data no calendário e destino imediato'
      }
      footer={
        <>
          {task && (
            <div className="flex items-center gap-1.5 mr-auto">
              <TwoStepDeleteButton
                onConfirmDelete={() => {
                  deleteTask(task.id);
                  onClose();
                }}
              />
              <DuplicateActionButton
                onClick={() => {
                  duplicateTask(task.id);
                  onClose();
                }}
              />
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="task-edit-form"
            disabled={!title.trim()}
            className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.99] disabled:opacity-40 transition-all duration-150 shrink-0"
          >
            {task ? 'Salvar Alterações' : isEvent ? 'Criar Evento' : 'Criar Tarefa'}
          </button>
        </>
      }
    >
      <form id="task-edit-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Tipo: Tarefa vs Evento */}
        <div>
          <FieldLabel>Tipo de item</FieldLabel>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 border border-border/60">
            {([
              { id: 'task' as const, label: 'Tarefa', icon: CheckSquare },
              { id: 'event' as const, label: 'Evento', icon: Calendar },
            ]).map((opt) => {
              const Icon = opt.icon;
              const active = itemType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setItemType(opt.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-primary' : ''}`} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="task-title-input" required>
            {isEvent ? 'Título do evento' : 'Título da tarefa'}
          </FieldLabel>
          <TactileInput
            id="task-title-input"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isEvent
                ? 'Ex.: Reunião com orientador, Consulta, Conselho de Classe...'
                : 'Ex.: Finalizar banco de questões do 9º ano'
            }
          />
        </div>

        <div>
          <FieldLabel>Pilar</FieldLabel>
          <PillarSelector
            value={pillar}
            onChange={(p) => {
              if (p) setPillar(p);
            }}
          />
        </div>

        <div>
          <FieldLabel>Duração estimada</FieldLabel>
          <DurationSelector value={duration} onChange={setDuration} />
        </div>

        {/* Real YYYY-MM-DD Date Picker + Optional Start Time (Timeline 24h) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel
              htmlFor="task-duedate-input"
              rightSlot={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDueDateChange(todayKey)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      dueDate === todayKey
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDueDateChange(tomorrowKey)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      dueDate === tomorrowKey
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Amanhã
                  </button>
                  {dueDate && (
                    <button
                      type="button"
                      onClick={() => handleDueDateChange('')}
                      className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-destructive"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              }
            >
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Data
              </span>
            </FieldLabel>
            <TactileInput
              id="task-duedate-input"
              type="date"
              value={dueDate}
              onChange={(e) => handleDueDateChange(e.target.value)}
              className="tabular-nums"
            />
          </div>

          <div>
            <FieldLabel
              htmlFor="task-starttime-input"
              rightSlot={
                startTime ? (
                  <button
                    type="button"
                    onClick={() => setStartTime('')}
                    className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-destructive"
                  >
                    Remover horário
                  </button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">Opcional</span>
                )
              }
            >
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Horário (Timeline 24h)
              </span>
            </FieldLabel>
            <TactileInput
              id="task-starttime-input"
              type="time"
              value={startTime}
              onChange={(e) => {
                const next = e.target.value;
                setStartTime(next);
                if (next && !dueDate) {
                  handleDueDateChange(todayKey);
                }
              }}
              className="tabular-nums"
            />
          </div>
        </div>

        {/* Live Schedule Conflict Banner (Solar Yellow) with 1-click Free Slot Suggestion */}
        {scheduleConflicts.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border px-3.5 py-3 space-y-2.5 animate-fade-in"
            style={{
              backgroundColor: 'rgba(249, 211, 84, 0.12)',
              borderColor: 'rgba(249, 211, 84, 0.35)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#B88900] dark:text-[#F9D354] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold text-[#7A5900] dark:text-[#F9D354] leading-snug">
                  Conflito com:{' '}
                  <span className="font-bold">{scheduleConflicts[0].title}</span>{' '}
                  <span className="tabular-nums font-medium">
                    ({scheduleConflicts[0].startTime} – {scheduleConflicts[0].endTime})
                  </span>
                  {scheduleConflicts.length > 1 && (
                    <span className="font-medium">
                      {' '}
                      e +{scheduleConflicts.length - 1}
                    </span>
                  )}
                  .
                </p>
                {scheduleConflicts.length > 1 && (
                  <p className="text-[11px] text-[#7A5900]/80 dark:text-[#F9D354]/80 leading-snug">
                    Também sobrepõe:{' '}
                    {scheduleConflicts
                      .slice(1, 3)
                      .map((c) => `${c.title} (${c.startTime}–${c.endTime})`)
                      .join(', ')}
                    {scheduleConflicts.length > 3 ? ` e +${scheduleConflicts.length - 3}` : ''}.
                  </p>
                )}
                <p className="text-[11px] text-[#7A5900]/75 dark:text-white/65">
                  Você pode salvar mesmo assim se a sobreposição for intencional.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={handleMoveToNextFreeSlot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F9D354]/50 bg-[#F9D354]/20 hover:bg-[#F9D354]/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#664A00] dark:text-[#F9D354] transition-colors"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>Mover para próximo horário livre</span>
              </button>
            </div>
          </div>
        )}

        {/* Positive Same-Pillar Alignment Micro-Feedback (Lime Green #8FD84A) */}
        {scheduleConflicts.length === 0 && alignedBlocks.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border px-3 py-2 flex items-center gap-2 animate-fade-in"
            style={{
              backgroundColor: 'rgba(143, 216, 74, 0.11)',
              borderColor: 'rgba(143, 216, 74, 0.34)',
            }}
          >
            <CheckCircle2 className="h-4 w-4 text-[#4C8A12] dark:text-[#8FD84A] shrink-0" />
            <p className="text-xs font-medium text-[#37680A] dark:text-[#8FD84A] leading-snug">
              Alinhado ao bloco temático:{' '}
              <span className="font-semibold">{alignedBlocks[0].block.title}</span>{' '}
              <span className="tabular-nums opacity-80">
                ({alignedBlocks[0].startTime} – {alignedBlocks[0].endTime})
              </span>
            </p>
          </div>
        )}

        {/* Recurrence Segmented Control + Custom Recurrence Builder */}
        <div className="space-y-2.5">
          <FieldLabel
            rightSlot={
              recurrenceSummaryPreview ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#8057E3]/15 px-2 py-0.5 text-[10px] font-semibold text-[#8057E3] dark:text-[#C4B0F7]">
                  ↻ {recurrenceSummaryPreview}
                </span>
              ) : undefined
            }
          >
            <span className="inline-flex items-center gap-1">
              <Repeat className="h-3 w-3" />
              Recorrência
            </span>
          </FieldLabel>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 rounded-lg bg-muted p-1 border border-border/60">
            {RECURRENCE_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleRecurrenceChange(opt)}
                className={`rounded-md py-1.5 px-1.5 text-xs font-medium transition-all duration-150 truncate ${
                  recurrence === opt
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {RECURRENCE_LABELS[opt]}
              </button>
            ))}
          </div>

          {recurrence === 'custom' && (
            <div className="rounded-xl border border-border dark:border-white/10 bg-secondary/45 dark:bg-[#16161F] p-3.5 space-y-3.5 animate-fade-in">
              {/* 3 Compact Custom Recurrence Mode Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted/80 dark:bg-black/35 p-1 border border-border/50 dark:border-white/[0.07]">
                {CUSTOM_MODE_OPTIONS.map((opt) => {
                  const active = customMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCustomMode(opt.id)}
                      className={`rounded-md py-1.5 px-1.5 text-[11px] font-semibold transition-all duration-150 leading-tight ${
                        active
                          ? 'bg-[#8057E3] text-white shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Mode 1: A cada X dias */}
              {customMode === 'interval_days' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-foreground">
                    <span className="text-muted-foreground">Repetir a cada</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={customInterval}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setCustomInterval(
                          Number.isFinite(parsed) && parsed >= 1 ? Math.min(365, parsed) : 1
                        );
                      }}
                      aria-label="Intervalo em dias"
                      className="w-16 h-9 rounded-lg border border-input dark:border-white/15 bg-card dark:bg-[#111116] px-2.5 text-center text-sm font-semibold text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8057E3]/45"
                    />
                    <span className="text-muted-foreground">
                      {customInterval === 1 ? 'dia' : 'dias'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {INTERVAL_PRESETS.map((preset) => {
                      const active = customInterval === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setCustomInterval(preset.value)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#8057E3] bg-[#8057E3]/20 text-[#8057E3] dark:text-[#C4B0F7]'
                              : 'border-border dark:border-white/10 bg-card/70 dark:bg-white/[0.03] text-muted-foreground hover:text-foreground hover:border-[#8057E3]/45'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode 2: Dias da semana */}
              {customMode === 'weekdays' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-1.5">
                    {DAYS_OF_WEEK.map((d) => {
                      const active = customWeekdays.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleCustomWeekday(d.id)}
                          aria-pressed={active}
                          aria-label={d.full}
                          title={d.full}
                          className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border text-xs font-semibold transition-all duration-150 ${
                            active
                              ? 'border-[#8057E3] bg-[#8057E3] text-white shadow-xs scale-[1.03]'
                              : 'border-border dark:border-white/15 bg-card dark:bg-[#111116] text-muted-foreground hover:border-[#8057E3]/50 hover:text-foreground'
                          }`}
                        >
                          {d.letter}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_PRESETS.map((preset) => {
                      const active = isSameDayList(customWeekdays, preset.days);
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setCustomWeekdays([...preset.days])}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#8057E3] bg-[#8057E3]/20 text-[#8057E3] dark:text-[#C4B0F7]'
                              : 'border-border dark:border-white/10 bg-card/70 dark:bg-white/[0.03] text-muted-foreground hover:text-foreground hover:border-[#8057E3]/45'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode 3: No mês (Ordinal) */}
              {customMode === 'monthly_nth_weekday' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="custom-nth-week-select"
                        className="block text-[11px] font-medium text-muted-foreground mb-1"
                      >
                        Posição no mês
                      </label>
                      <select
                        id="custom-nth-week-select"
                        value={customNthWeek}
                        onChange={(e) =>
                          setCustomNthWeek(Number(e.target.value) as MonthlyNthWeek)
                        }
                        className="w-full h-9 rounded-lg border border-input dark:border-white/15 bg-card dark:bg-[#111116] px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#8057E3]/45"
                      >
                        {NTH_WEEK_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="custom-monthly-weekday-select"
                        className="block text-[11px] font-medium text-muted-foreground mb-1"
                      >
                        Dia da semana
                      </label>
                      <select
                        id="custom-monthly-weekday-select"
                        value={customMonthlyWeekday}
                        onChange={(e) => setCustomMonthlyWeekday(Number(e.target.value))}
                        className="w-full h-9 rounded-lg border border-input dark:border-white/15 bg-card dark:bg-[#111116] px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#8057E3]/45"
                      >
                        {WEEKDAY_SELECT_LABELS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#8057E3] dark:text-[#C4B0F7] font-medium">
                    Ex.: {formatMonthlyOrdinalExample(customNthWeek, customMonthlyWeekday)}
                  </p>
                </div>
              )}

              {/* Optional End Date */}
              <div className="pt-2.5 border-t border-border/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="custom-recurrence-end-date"
                  className="text-[11px] font-medium text-muted-foreground"
                >
                  Encerrar em (opcional)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="custom-recurrence-end-date"
                    type="date"
                    min={dueDate || undefined}
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="h-8 rounded-lg border border-input dark:border-white/15 bg-card dark:bg-[#111116] px-2 text-xs text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8057E3]/45"
                  />
                  {customEndDate && (
                    <button
                      type="button"
                      onClick={() => setCustomEndDate('')}
                      className="rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-destructive transition-colors"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>

              {customEndDate && /^\d{4}-\d{2}-\d{2}$/.test(customEndDate) && (
                <p className="text-[11px] text-muted-foreground">
                  Resumo: <span className="text-foreground font-medium">↻ {recurrenceSummaryPreview}</span>{' '}
                  até <span className="tabular-nums font-medium text-foreground">{formatDateKeyShortPT(customEndDate)}</span>
                </p>
              )}
            </div>
          )}
        </div>

        {!task && !isEvent && (
          <div>
            <FieldLabel>Destino imediato</FieldLabel>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              <button
                type="button"
                onClick={() => setSendToTop3(false)}
                className={`rounded-md py-1.5 px-3 text-xs font-medium transition-all duration-150 ${
                  !sendToTop3
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Agendar na Semana / Mês
              </button>
              <button
                type="button"
                disabled={top3Full}
                onClick={() => setSendToTop3(true)}
                className={`rounded-md py-1.5 px-3 text-xs font-medium transition-all duration-150 disabled:opacity-45 ${
                  sendToTop3
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Top 3 de Hoje ({filledTop3}/3)
              </button>
            </div>
          </div>
        )}

        {!dueDate && (
          <div>
            <FieldLabel>Dia planejado na semana</FieldLabel>
            <DaySelector value={plannedDay} onChange={setPlannedDay} />
          </div>
        )}

        <ImpactEffortSelector
          impact={impact}
          effort={effort}
          onImpactChange={setImpact}
          onEffortChange={setEffort}
        />

        {/* Subtarefas (Checklist Interno) */}
        <div className="space-y-2">
          <FieldLabel
            rightSlot={
              subtasks.length > 0 ? (
                <span className="text-[11px] font-medium text-primary tabular-nums">
                  {subtasks.filter((s) => s.done).length}/{subtasks.length}
                </span>
              ) : undefined
            }
          >
            <span className="inline-flex items-center gap-1">
              <ListChecks className="h-3 w-3 text-primary" />
              Subtarefas (Checklist)
            </span>
          </FieldLabel>

          {subtasks.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border bg-secondary/40 p-2.5">
              {subtasks.map((sub) => (
                <div key={sub.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleSubtaskDraft(sub.id)}
                    aria-label={sub.done ? 'Desmarcar subtarefa' : 'Concluir subtarefa'}
                    className={`flex h-5 w-5 items-center justify-center rounded border shrink-0 transition-colors ${
                      sub.done
                        ? 'bg-success border-success text-[#050507]'
                        : 'border-input bg-card hover:border-primary'
                    }`}
                  >
                    {sub.done && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>
                  <input
                    type="text"
                    value={sub.title}
                    onChange={(e) => handleRenameSubtaskDraft(sub.id, e.target.value)}
                    className={`flex-1 bg-transparent text-xs focus:outline-none border-b border-transparent focus:border-primary/50 py-1 ${
                      sub.done ? 'line-through text-muted-foreground' : 'text-foreground'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtaskDraft(sub.id)}
                    aria-label="Remover subtarefa"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-accent transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <TactileInput
              type="text"
              value={newSubtaskText}
              onChange={(e) => setNewSubtaskText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Adicionar subtarefa (pressione Enter)..."
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              disabled={!newSubtaskText.trim()}
              className="flex h-10 items-center gap-1 rounded-xl border border-input bg-secondary px-3 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {task && (task.focusedMinutes ?? 0) > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-[var(--primary-soft)]/50 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Tempo registrado no Modo Foco
            </span>
            <span className="font-semibold text-primary tabular-nums">
              {formatDuration(task.focusedMinutes ?? 0)}
            </span>
          </div>
        )}

        <div>
          <FieldLabel>Link Externo (Deep Link)</FieldLabel>
          <DeepLinkInput value={externalUrl} onChange={setExternalUrl} />
        </div>
      </form>
    </ResponsiveSheet>
  );
};
