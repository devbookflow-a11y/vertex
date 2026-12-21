import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  ExternalLink,
  Sparkles,
  Clock,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  RotateCcw,
  Lock,
  Layers,
  ChevronDown,
  ChevronUp,
  Flame,
  ListChecks,
  ArrowRight,
  Trophy,
  Dumbbell,
  Utensils,
  HeartPulse,
  Coffee,
  Cake,
  Plane,
  Wrench,
  BellRing,
  Play,
  MoonStar,
  AlertTriangle,
  Calendar,
  CalendarClock,
  Pencil,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  ALL_DAYS_OF_WEEK,
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  PILLARS,
  PillarId,
  ROUTINE_TIME_LABELS,
  TabId,
  Task,
  TaskItemType,
  TimeBlock,
  TimeBlockType,
  diffDaysBetweenKeys,
  doesTaskOccurOnDate,
  formatDateKeyBR,
  formatDaysOfWeekSummary,
  formatDuration,
  formatHoursMinutes,
  formatMinutesToTime,
  formatRecurrenceSummary,
  formatSafeUrl,
  getChallengeSummary,
  getEffectiveDailyCapacityMinutes,
  getHabitCurrentStreak,
  getHolidaysOnDate,
  getHomeMaintenanceUrgency,
  getNextAnnualOccurrence,
  getTodayDateKey,
  getTodayDayOfWeek,
  isHabitScheduledOnDay,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockActiveOnDate,
  isTimeBlockActiveOnDay,
  isTimeBlockExpired,
  isTimeBlockSuppressedByHoliday,
  isTimeBlockWithinDateRange,
  parseTimeToMinutes,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  DuplicateActionButton,
  DurationSelector,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TimeBlockDaysSelector,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { TimeBlockValiditySection } from '../ui/TimeBlockValiditySection';
import { TaskEditModal } from '../TaskEditModal';
import { ObsidianKpiCard } from '../ui/ObsidianKpiCard';
import { TaskSubtasksBadge, TaskSubtasksExpandedList } from '../TaskSubtasksInline';
import {
  LightboxMealPhoto,
  MealPhotoLightbox,
  MealThumbnail,
} from '../MealImageLightbox';

type TimeWindowKey = 15 | 30 | 60;

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

interface TodayTabProps {
  selectedDate?: string;
}

export const TodayTab: React.FC<TodayTabProps> = ({ selectedDate }) => {
  const {
    state,
    top3Slots,
    toggleTaskCompleted,
    removeTaskFromToday,
    promoteTaskToToday,
    promoteProjectNextActionToToday,
    addTask,
    addTimeBlock,
    updateTimeBlock,
    duplicateTimeBlock,
    deleteTimeBlock,
    moveTimeBlock,
    toggleTimeBlockToday,
    toggleHabitDate,
    toggleRoutineStep,
    toggleChallengeDate,
    toggleWorkoutDayCompleted,
    logHomeMaintenanceToday,
    openFocusMode,
    setShutdownOpen,
    setHolidaysManagerOpen,
    deferTaskToTomorrow,
    deferTaskToWeek,
    navigateTo,
  } = usePlanner();

  // Slot picker sheet state
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [quickNewTitle, setQuickNewTitle] = useState('');
  const [quickNewPillar, setQuickNewPillar] = useState<PillarId>('focus');
  const [quickNewDuration, setQuickNewDuration] = useState<number>(30);
  const [quickNewUrl, setQuickNewUrl] = useState('');

  // Click-to-edit task/event modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskModalDefaultType, setTaskModalDefaultType] = useState<TaskItemType>('task');
  const [taskModalDefaultDueDate, setTaskModalDefaultDueDate] = useState<string>('');
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Record<string, boolean>>({});
  const [rebalanceOpen, setRebalanceOpen] = useState(false);
  const [mealLightboxPhoto, setMealLightboxPhoto] = useState<LightboxMealPhoto | null>(null);

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setTaskModalDefaultType(task.itemType === 'event' ? 'event' : 'task');
    setTaskModalDefaultDueDate(task.dueDate ?? '');
    setTaskModalOpen(true);
  };

  const toggleSubtaskExpand = (taskId: string) => {
    setExpandedSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  // "What to do now?" assistant state (open by default on desktop via CSS, toggleable on mobile)
  const [mobileAssistantOpen, setMobileAssistantOpen] = useState(false);
  const [selectedWindow, setSelectedWindow] = useState<TimeWindowKey>(30);

  // Time block modal state
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);
  const [blockStart, setBlockStart] = useState('14:00');
  const [blockEnd, setBlockEnd] = useState('15:30');
  const [blockTitle, setBlockTitle] = useState('');
  const [blockType, setBlockType] = useState<TimeBlockType>('flexible');
  const [blockPillar, setBlockPillar] = useState<PillarId>('focus');
  const [blockDaysOfWeek, setBlockDaysOfWeek] = useState<number[]>(ALL_DAYS_OF_WEEK);
  const [blockStartDate, setBlockStartDate] = useState<string>('');
  const [blockEndDate, setBlockEndDate] = useState<string>('');
  const [blockSkipOnHolidays, setBlockSkipOnHolidays] = useState<boolean>(true);
  const [holidaySuspendedOpen, setHolidaySuspendedOpen] = useState<boolean>(false);
  const [expiredBlocksOpen, setExpiredBlocksOpen] = useState<boolean>(false);
  const isBlockDateRangeInvalid = Boolean(
    blockStartDate && blockEndDate && blockEndDate < blockStartDate
  );

  const todayKey = getTodayDateKey();
  const activeEventDateKey = selectedDate || todayKey;
  const todayDow = getTodayDayOfWeek();

  const openNewEventModal = () => {
    setEditingTask(null);
    setTaskModalDefaultType('event');
    setTaskModalDefaultDueDate(activeEventDateKey);
    setTaskModalOpen(true);
  };

  // Events strictly for activeEventDateKey (including recurring events; chronologically ordered by startTime)
  const todayEvents = useMemo(() => {
    return state.tasks
      .filter(
        (t) =>
          !t.archived &&
          t.itemType === 'event' &&
          doesTaskOccurOnDate(t, activeEventDateKey)
      )
      .sort((a, b) => {
        const aMin = parseTimeToMinutes(a.startTime);
        const bMin = parseTimeToMinutes(b.startTime);
        if (aMin !== null && bMin !== null) return aMin - bMin;
        if (aMin !== null) return -1;
        if (bMin !== null) return 1;
        return a.title.localeCompare(b.title);
      });
  }, [state.tasks, activeEventDateKey]);

  const isEvening = useMemo(() => {
    const shutdown = state.settings.shutdownTime ?? '18:00';
    const [sh, sm] = shutdown.split(':').map(Number);
    const targetMins =
      Number.isFinite(sh) && Number.isFinite(sm) ? sh * 60 + sm : 18 * 60;
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() >= targetMins;
  }, [state.settings.shutdownTime]);

  // Overload protection ("Dia Cheio") — flexible tasks only (excludes rigid events)
  const dailyCapacityMinutes = useMemo(
    () => getEffectiveDailyCapacityMinutes(state.settings, state.timeBlocks),
    [state.settings, state.timeBlocks]
  );

  const todayScheduledPendingTasks = useMemo(
    () =>
      state.tasks
        .filter((t) => {
          if (t.archived || t.itemType === 'event' || isTaskCompletedOnDate(t, todayKey)) {
            return false;
          }
          if (isTaskTop3ForDate(t, todayKey)) return true;
          if (doesTaskOccurOnDate(t, todayKey)) return true;
          if (!t.dueDate && t.plannedDay === todayDow) return true;
          return false;
        })
        .sort((a, b) => (b.durationMinutes || 0) - (a.durationMinutes || 0)),
    [state.tasks, todayKey, todayDow]
  );

  const todayScheduledMinutes = useMemo(
    () => todayScheduledPendingTasks.reduce((sum, t) => sum + (t.durationMinutes || 0), 0),
    [todayScheduledPendingTasks]
  );
  const isDayOverloaded = todayScheduledMinutes > dailyCapacityMinutes;

  // Available candidates for empty Top 3 slots (tasks only — never events)
  const weeklyCandidates = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !t.archived &&
          !isTaskCompletedOnDate(t, todayKey) &&
          t.itemType !== 'event' &&
          !isTaskTop3ForDate(t, todayKey)
      ),
    [state.tasks, todayKey]
  );

  const activeFocusProjects = useMemo(
    () => state.projects.filter((p) => p.status === 'focus' && p.nextAction.trim().length > 0),
    [state.projects]
  );

  // Active holidays on todayKey
  const todayHolidays = useMemo(
    () => getHolidaysOnDate(state.holidays, todayKey),
    [state.holidays, todayKey]
  );

  // Sorted time blocks active today (weekday + validity range + not suppressed by holiday)
  const sortedBlocks = useMemo(
    () =>
      [...state.timeBlocks]
        .filter((b) => isTimeBlockActiveOnDate(b, todayKey, state.holidays))
        .sort((a, b) => a.order - b.order),
    [state.timeBlocks, todayKey, state.holidays]
  );
  const holidaySuspendedBlocks = useMemo(
    () =>
      [...state.timeBlocks]
        .filter(
          (b) =>
            isTimeBlockActiveOnDay(b, todayDow) &&
            isTimeBlockWithinDateRange(b, todayKey) &&
            isTimeBlockSuppressedByHoliday(b, todayKey, state.holidays)
        )
        .sort((a, b) => a.order - b.order),
    [state.timeBlocks, todayDow, todayKey, state.holidays]
  );
  const expiredBlocks = useMemo(
    () =>
      [...state.timeBlocks]
        .filter((b) => isTimeBlockExpired(b, todayKey))
        .sort((a, b) => a.order - b.order),
    [state.timeBlocks, todayKey]
  );
  const fixedBlocks = useMemo(() => sortedBlocks.filter((b) => b.type === 'fixed'), [sortedBlocks]);
  const flexibleBlocks = useMemo(
    () => sortedBlocks.filter((b) => b.type === 'flexible'),
    [sortedBlocks]
  );
  const completedBlocksTodayCount = useMemo(
    () => sortedBlocks.filter((b) => (b.completedDates ?? []).includes(todayKey)).length,
    [sortedBlocks, todayKey]
  );

  // Today's scheduled habits (synced in real time with Hábitos module)
  const todayHabits = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow)),
    [state.habits, todayDow]
  );
  const completedHabitsCount = useMemo(
    () => todayHabits.filter((h) => h.completedDates.includes(todayKey)).length,
    [todayHabits, todayKey]
  );

  // Active routine flows preview (synced in real time with Rotinas module)
  const [expandedTodayFlowId, setExpandedTodayFlowId] = useState<string | null>(null);

  // Wave 2: Radar de Autocuidado (Hoje) — synced with Desafios, Treinos & Refeições
  const activeChallengeData = useMemo(() => {
    const active = state.challenges.find((c) => c.status === 'active');
    if (!active) return null;
    return {
      challenge: active,
      summary: getChallengeSummary(active, todayKey),
    };
  }, [state.challenges, todayKey]);

  const todayWorkout = useMemo(
    () => state.workoutPlan.find((w) => w.dayOfWeek === (todayDow as DayOfWeekIndex)) ?? null,
    [state.workoutPlan, todayDow]
  );

  const todayWorkoutCompleted = useMemo(
    () =>
      Boolean(todayWorkout?.completedDates.includes(todayKey)) ||
      state.workoutLogs.some((l) => l.date === todayKey),
    [todayWorkout, todayKey, state.workoutLogs]
  );

  const todayMeal = useMemo(
    () => state.mealPlan.find((m) => m.dayOfWeek === (todayDow as DayOfWeekIndex)) ?? null,
    [state.mealPlan, todayDow]
  );

  const todayDayLabel = useMemo(
    () => DAYS_OF_WEEK.find((d) => d.id === (todayDow as DayOfWeekIndex))?.full ?? 'Hoje',
    [todayDow]
  );

  const hasTodayMeal = Boolean(
    todayMeal &&
      (todayMeal.lunch.trim() ||
        todayMeal.dinner.trim() ||
        todayMeal.lunchImage ||
        todayMeal.dinnerImage)
  );
  const showSelfcareRadar = Boolean(activeChallengeData || todayWorkout || hasTodayMeal);

  // Wave 3: Contextual Lifestyle Alerts (ONLY when a critical event occurs today or within next 3 days)
  const lifestyleAlerts = useMemo(() => {
    const alerts: {
      id: string;
      kind: 'home' | 'people' | 'trips';
      title: string;
      subtitle: string;
      badge: string;
      urgent: boolean;
      targetTab: TabId;
      maintenanceId?: string;
      sortWeight: number;
    }[] = [];

    // 1. Overdue or due-within-3-days Home Maintenances (skip completed & no-deadline one-time)
    for (const m of state.homeMaintenances) {
      const u = getHomeMaintenanceUrgency(m, todayKey);
      if ((u.status === 'overdue' || u.status === 'due_soon') && u.daysDiff <= 3) {
        const isOverdue = u.daysDiff < 0;
        const badge = isOverdue
          ? `${Math.abs(u.daysDiff)}d atraso`
          : u.daysDiff === 0
            ? 'Hoje'
            : `Em ${u.daysDiff}d`;
        alerts.push({
          id: `home_${m.id}`,
          kind: 'home',
          title: m.title,
          subtitle: isOverdue
            ? 'Manutenção atrasada — registre ao executar'
            : 'Manutenção preventiva de Casa',
          badge,
          urgent: isOverdue || u.daysDiff === 0,
          targetTab: 'home',
          maintenanceId: m.id,
          sortWeight: u.daysDiff,
        });
      }
    }

    // 2. Birthdays & Important Dates within next 3 days
    for (const person of state.people) {
      const bday = getNextAnnualOccurrence(person.birthday, todayKey);
      if (bday && bday.daysUntil <= 3) {
        alerts.push({
          id: `bday_${person.id}`,
          kind: 'people',
          title: `Aniversário de ${person.name}`,
          subtitle:
            person.giftIdeas.length > 0
              ? `Ideia: ${person.giftIdeas[0]}`
              : 'Lembre-se de enviar uma mensagem especial',
          badge:
            bday.daysUntil === 0
              ? 'Hoje'
              : bday.daysUntil === 1
                ? 'Amanhã'
                : `Em ${bday.daysUntil}d`,
          urgent: bday.daysUntil === 0,
          targetTab: 'people',
          sortWeight: bday.daysUntil + 0.2,
        });
      }
      for (const imp of person.importantDates) {
        const occ = getNextAnnualOccurrence(imp.date, todayKey);
        if (occ && occ.daysUntil <= 3) {
          alerts.push({
            id: `imp_${person.id}_${imp.id}`,
            kind: 'people',
            title: `${imp.label} — ${person.name}`,
            subtitle: 'Data importante em Pessoas',
            badge:
              occ.daysUntil === 0
                ? 'Hoje'
                : occ.daysUntil === 1
                  ? 'Amanhã'
                  : `Em ${occ.daysUntil}d`,
            urgent: occ.daysUntil === 0,
            targetTab: 'people',
            sortWeight: occ.daysUntil + 0.3,
          });
        }
      }
    }

    // 3. Trips starting within next 3 days or currently active
    for (const trip of state.trips) {
      if (trip.status === 'completed' || !trip.startDate || !trip.endDate) continue;
      const daysToStart = diffDaysBetweenKeys(todayKey, trip.startDate);
      const daysToEnd = diffDaysBetweenKeys(todayKey, trip.endDate);
      if (daysToStart <= 3 && daysToEnd >= 0) {
        const isOngoing = daysToStart < 0;
        const unpackedCount = trip.packingList.filter((i) => !i.packed).length;
        alerts.push({
          id: `trip_${trip.id}`,
          kind: 'trips',
          title: `Viagem: ${trip.destination}`,
          subtitle: isOngoing
            ? 'Viagem em andamento — acesse seu roteiro e reservas'
            : unpackedCount > 0
              ? `${unpackedCount} ${unpackedCount === 1 ? 'item pendente' : 'itens pendentes'} na bagagem`
              : 'Bagagem pronta — confira roteiro e reservas',
          badge: isOngoing
            ? 'Em curso'
            : daysToStart === 0
              ? 'Embarque hoje'
              : daysToStart === 1
                ? 'Amanhã'
                : `Em ${daysToStart}d`,
          urgent: daysToStart <= 0,
          targetTab: 'trips',
          sortWeight: Math.max(-1, daysToStart) + 0.1,
        });
      }
    }

    return alerts.sort((a, b) => a.sortWeight - b.sortWeight);
  }, [state.homeMaintenances, state.people, state.trips, todayKey]);

  // "O que fazer agora?" deterministic smart recommendation
  const recommendations = useMemo(() => {
    const pendingTasks = state.tasks.filter(
      (t) => !t.archived && t.itemType !== 'event' && !isTaskCompletedOnDate(t, todayKey)
    );
    const fitsWindow = (task: Task) => {
      if (selectedWindow === 15) return task.durationMinutes <= 20;
      if (selectedWindow === 30) return task.durationMinutes <= 45;
      return true;
    };

    const scoreTask = (task: Task): number => {
      let score = 0;
      if (isTaskTop3ForDate(task, todayKey)) score += 100;
      if (task.plannedDay === todayDow) score += 30;
      if (task.impact === 'high') score += 25;
      else if (task.impact === 'medium') score += 12;

      if (selectedWindow === 15 || selectedWindow === 30) {
        if (task.effort === 'low') score += 20;
        if (task.durationMinutes <= selectedWindow) score += 15;
      } else if (task.durationMinutes >= 45) {
        score += 25;
      }
      return score;
    };

    return pendingTasks
      .filter(fitsWindow)
      .sort((a, b) => scoreTask(b) - scoreTask(a))
      .slice(0, 3);
  }, [state.tasks, selectedWindow, todayDow, todayKey]);

  const filledTop3Count = top3Slots.filter(Boolean).length;
  const doneTop3Count = top3Slots.filter((t) => Boolean(t && isTaskCompletedOnDate(t, todayKey))).length;
  const firstEmptySlotIdx = top3Slots.findIndex((s) => !s);
  const focusAvgProgress = useMemo(() => {
    const focusList = state.projects.filter((p) => p.status === 'focus');
    if (focusList.length === 0) return 0;
    return Math.round(
      focusList.reduce((sum, p) => sum + p.progress, 0) / focusList.length
    );
  }, [state.projects]);
  const todayHabitsPct =
    todayHabits.length > 0 ? Math.round((completedHabitsCount / todayHabits.length) * 100) : 0;

  const openNewBlockModal = (defaultType: TimeBlockType = 'flexible') => {
    setEditingBlock(null);
    setBlockStart('15:00');
    setBlockEnd('16:30');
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

  const handleCreateDirectPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNewTitle.trim() || pickerSlot === null) return;
    const res = addTask({
      title: quickNewTitle.trim(),
      pillar: quickNewPillar,
      durationMinutes: quickNewDuration,
      plannedDay: todayDow,
      impact: 'high',
      effort: 'medium',
      externalUrl: quickNewUrl.trim() || undefined,
      isTodayTop3: true,
      preferredSlot: pickerSlot,
    });
    if (res.ok) {
      setQuickNewTitle('');
      setQuickNewUrl('');
      setPickerSlot(null);
    }
  };

  const renderBlockRow = (block: TimeBlock, globalIdx: number, totalCount: number) => {
    const isDoneToday = (block.completedDates ?? []).includes(todayKey);
    const expired = isTimeBlockExpired(block, todayKey);
    return (
      <div
        key={block.id}
        className={`group flex items-center gap-2.5 rounded-xl border border-border p-3 transition-colors duration-150 ${
          expired
            ? 'bg-secondary/30 opacity-70 hover:opacity-95'
            : isDoneToday
              ? 'bg-secondary/40 opacity-65'
              : 'bg-secondary/60 hover:bg-accent/70'
        }`}
      >
        <PillarSideBar pillar={block.pillar} />
        <button
          type="button"
          onClick={() => toggleTimeBlockToday(block.id)}
          aria-label={
            isDoneToday
              ? `Desmarcar execução do bloco ${block.title}`
              : `Marcar bloco ${block.title} como executado hoje`
          }
          title={isDoneToday ? 'Executado hoje' : 'Marcar como executado hoje'}
          className="flex h-9 w-9 -ml-1 items-center justify-center rounded-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all duration-150 ${
              isDoneToday
                ? 'bg-success border-success text-[#050507] scale-105'
                : 'border-input bg-transparent hover:border-primary'
            }`}
          >
            {isDoneToday && <Check className="h-3 w-3 stroke-[3]" />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => openEditBlockModal(block)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs font-medium text-foreground tabular-nums">
              {block.startTime} – {block.endTime}
            </span>
            <PillarBadge pillar={block.pillar} compact />
            {block.daysOfWeek && block.daysOfWeek.length > 0 && block.daysOfWeek.length < 7 && (
              <span className="text-[10px] font-medium text-muted-foreground">
                · {formatDaysOfWeekSummary(block.daysOfWeek)}
              </span>
            )}
            {expired ? (
              <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                Encerrado{block.endDate ? ` · ${formatDateKeyBR(block.endDate)}` : ''}
              </span>
            ) : block.endDate ? (
              <span className="inline-flex items-center rounded-md border border-[#8057E3]/30 bg-[#8057E3]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#A78BFA] tabular-nums">
                Até {formatDateKeyBR(block.endDate)}
              </span>
            ) : null}
          </div>
          <p
            className={`mt-1 text-sm font-medium truncate transition-colors ${
              isDoneToday || expired
                ? 'line-through text-muted-foreground'
                : 'text-foreground group-hover:text-primary'
            }`}
          >
            {block.title}
          </p>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => moveTimeBlock(block.id, 'up')}
            disabled={globalIdx === 0}
            aria-label="Mover bloco para cima"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25 transition-colors"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => moveTimeBlock(block.id, 'down')}
            disabled={globalIdx === totalCount - 1}
            aria-label="Mover bloco para baixo"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25 transition-colors"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Obsidian Top Executive KPI Bento Strip */}
      <section aria-label="Resumo executivo do dia" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ObsidianKpiCard
          label="Top 3 de Hoje"
          value={`${doneTop3Count}/3`}
          trendText={
            doneTop3Count === 3
              ? 'Dia vencido · 100%'
              : filledTop3Count < 3
                ? `${3 - filledTop3Count} slot${3 - filledTop3Count > 1 ? 's' : ''} livre${3 - filledTop3Count > 1 ? 's' : ''}`
                : `${3 - doneTop3Count} restante${3 - doneTop3Count > 1 ? 's' : ''}`
          }
          trendTone={doneTop3Count > 0 ? 'positive' : 'warning'}
          onAction={
            firstEmptySlotIdx !== -1
              ? () => setPickerSlot(firstEmptySlotIdx)
              : () => navigateTo('planning', 'week')
          }
          actionLabel="Gerenciar Top 3"
        />

        <ObsidianKpiCard
          label="Hábitos de Hoje"
          value={`${completedHabitsCount}/${todayHabits.length}`}
          trendText={
            todayHabits.length > 0 ? `${todayHabitsPct}% concluídos` : 'Sem hábitos hoje'
          }
          trendTone={todayHabitsPct >= 50 || todayHabits.length === 0 ? 'positive' : 'warning'}
          onAction={() => navigateTo('habits')}
          actionLabel="Abrir Hábitos"
        />

        <ObsidianKpiCard
          label="Projetos em Foco"
          value={`${state.projects.filter((p) => p.status === 'focus').length}/3`}
          trendText={`Avanço médio ${focusAvgProgress}%`}
          trendTone={focusAvgProgress >= 40 ? 'positive' : 'warning'}
          onAction={() => navigateTo('projects')}
          actionLabel="Abrir Projetos"
        />

        <ObsidianKpiCard
          label="Caixa de Entrada"
          value={state.inbox.length}
          trendText={state.inbox.length === 0 ? 'Inbox zerada' : 'Itens aguardando triagem'}
          trendTone={state.inbox.length === 0 ? 'positive' : 'warning'}
          onAction={() => navigateTo('notes')}
          actionLabel="Abrir Anotações e Inbox"
        />
      </section>

      {/* Overload Protection ("Dia Cheio") Solar Yellow Alert */}
      {isDayOverloaded && (
        <section
          aria-label="Alerta de sobrecarga do dia"
          className="rounded-2xl border border-warning/35 bg-warning-soft p-3.5 sm:p-4 space-y-3 animate-fade-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-snug">
                <strong className="text-warning">Atenção (Dia Cheio):</strong> Você planejou{' '}
                <strong className="tabular-nums">{formatHoursMinutes(todayScheduledMinutes)}</strong>{' '}
                de tarefas para uma janela de{' '}
                <strong className="tabular-nums">{formatHoursMinutes(dailyCapacityMinutes)}</strong>{' '}
                livres.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRebalanceOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-warning/45 bg-card px-3 py-1.5 text-xs font-semibold text-warning hover:border-warning transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>{rebalanceOpen ? 'Fechar ajuste' : 'Reequilibrar'}</span>
            </button>
          </div>

          {rebalanceOpen && (
            <div className="pt-2.5 border-t border-warning/25 space-y-1.5 animate-fade-in">
              <p className="text-[11px] text-muted-foreground">
                Adie tarefas menos críticas de hoje para liberar sua capacidade:
              </p>
              {todayScheduledPendingTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-foreground truncate">{t.title}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                      <span className="tabular-nums font-medium text-warning">
                        {formatDuration(t.durationMinutes)}
                      </span>
                      {isTaskTop3ForDate(t, todayKey) && <span>· Top 3</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => deferTaskToTomorrow(t.id)}
                      className="rounded-lg border border-input bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors"
                    >
                      Amanhã
                    </button>
                    <button
                      type="button"
                      onClick={() => deferTaskToWeek(t.id)}
                      className="rounded-lg border border-input bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Semana
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* PRIMARY COLUMN (lg:col-span-7): Eventos de Hoje + Top 3 Inadiáveis + Rotinas do Dia */}
      <div className="lg:col-span-7 space-y-5">
        {/* Mini-Card: Eventos de Hoje (Obsidian Dark · isolated from Top 3) */}
        <section
          aria-labelledby="today-events-heading"
          className="rounded-2xl border border-border dark:border-white/10 bg-card dark:bg-[#111116] text-card-foreground transition-colors duration-150"
        >
          {todayEvents.length === 0 ? (
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Calendar className="h-4 w-4 text-[#F9D354] shrink-0" />
                <span
                  id="today-events-heading"
                  className="text-xs text-muted-foreground truncate"
                >
                  Nenhum compromisso marcado para hoje.
                </span>
              </div>
              <button
                type="button"
                onClick={openNewEventModal}
                className="inline-flex items-center gap-1 rounded-lg border border-border dark:border-white/10 bg-secondary/70 px-2.5 py-1 text-xs font-medium text-foreground hover:border-[#F9D354]/50 hover:text-[#F9D354] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Evento</span>
              </button>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F9D354]/14 text-[#F9D354] shrink-0">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <h2
                    id="today-events-heading"
                    className="text-sm font-semibold tracking-tight text-foreground truncate"
                  >
                    Eventos de Hoje
                  </h2>
                  <span className="rounded-md bg-[#F9D354]/14 px-2 py-0.5 text-[11px] font-semibold text-[#F9D354] tabular-nums">
                    {todayEvents.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={openNewEventModal}
                  className="inline-flex items-center gap-1 rounded-lg border border-border dark:border-white/10 bg-secondary/70 px-2.5 py-1 text-xs font-medium text-foreground hover:border-[#F9D354]/50 hover:text-[#F9D354] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Evento</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {todayEvents.map((ev) => {
                  const startMin = parseTimeToMinutes(ev.startTime);
                  const timeLabel =
                    startMin !== null
                      ? `${formatMinutesToTime(startMin)} – ${formatMinutesToTime(
                          Math.min(1440, startMin + (ev.durationMinutes > 0 ? ev.durationMinutes : 60))
                        )}`
                      : 'Dia inteiro';
                  const recSummary = formatRecurrenceSummary(ev.recurrence, ev.recurrenceRule);

                  return (
                    <div
                      key={ev.id}
                      onClick={() => openEditTaskModal(ev)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditTaskModal(ev);
                        }
                      }}
                      className="group flex items-center justify-between gap-2.5 rounded-xl border border-border dark:border-white/10 border-l-[3px] border-l-[#F9D354] bg-secondary/45 dark:bg-white/[0.03] px-3 py-2.5 cursor-pointer hover:bg-accent/55 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2.5 gap-y-1 min-w-0 flex-1">
                        <span
                          className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                            startMin !== null ? 'text-[#F9D354]' : 'text-muted-foreground'
                          }`}
                        >
                          {timeLabel}
                        </span>
                        <span className="text-sm font-medium text-foreground truncate">
                          {ev.title}
                        </span>
                        {recSummary && (
                          <span className="inline-flex items-center rounded-md bg-[#8057E3]/14 px-1.5 py-0.5 text-[10px] font-medium text-[#8057E3] dark:text-[#C4B0F7] whitespace-nowrap shrink-0">
                            ↻ {recSummary}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <PillarBadge pillar={ev.pillar} compact />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditTaskModal(ev);
                          }}
                          aria-label={`Editar evento ${ev.title}`}
                          title="Editar evento"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Card 1: Top 3 Inadiáveis do Dia */}
        <section aria-labelledby="top3-heading" className={`${SURFACE_CARD} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1
                  id="top3-heading"
                  className="text-base sm:text-lg font-semibold tracking-tight text-foreground"
                >
                  Top 3 Inadiáveis do Dia
                </h1>
                <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                  {doneTop3Count}/3
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Toque no card para editar ou acione o Modo Foco. Resolva estes 3 itens primeiro.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShutdownOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[34px] ${
                isEvening
                  ? 'border-primary/50 bg-[var(--primary-soft)] text-primary shadow-[0_0_16px_-6px_var(--primary)] hover:bg-primary hover:text-primary-foreground'
                  : 'border-input bg-secondary text-foreground hover:border-primary/40 hover:text-primary'
              }`}
            >
              <MoonStar className="h-3.5 w-3.5" />
              <span>Encerrar Dia</span>
            </button>
          </div>

          {/* Subtle Evening Highlight Banner after 18:00 */}
          {isEvening && (
            <button
              type="button"
              onClick={() => setShutdownOpen(true)}
              className="mb-3.5 w-full flex items-center justify-between gap-3 rounded-xl border border-primary/35 bg-[var(--primary-soft)]/60 px-3.5 py-2.5 text-left hover:border-primary/60 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MoonStar className="h-4 w-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">
                    Hora do Ritual de Encerramento
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Revise pendências de hoje e pré-defina seu Top 3 de amanhã em 2 minutos
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-primary shrink-0" />
            </button>
          )}

          {/* 3 Mandatory Large Slots */}
          <div className="space-y-2.5">
            {top3Slots.map((task, slotIndex) => {
              if (!task) {
                return (
                  <button
                    key={`empty-slot-${slotIndex}`}
                    type="button"
                    onClick={() => setPickerSlot(slotIndex)}
                    className="group w-full min-h-[68px] flex items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3.5 text-left transition-all duration-150 hover:border-primary/50 hover:bg-[var(--primary-soft)]/40"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground group-hover:border-primary group-hover:text-primary transition-colors">
                        <Plus className="h-4 w-4" />
                      </span>
                      <div>
                        <span className="block text-sm font-medium text-foreground tabular-nums">
                          + Definir Prioridade #{slotIndex + 1}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Puxar da semana, próximo passo de projeto ou criar agora
                        </span>
                      </div>
                    </div>
                  </button>
                );
              }

              const safeUrl = formatSafeUrl(task.externalUrl);
              const isSubsExpanded = Boolean(expandedSubtaskIds[task.id]);
              const isDone = isTaskCompletedOnDate(task, todayKey);
              const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);

              return (
                <div
                  key={task.id}
                  className={`group rounded-xl border border-border p-3.5 transition-colors duration-150 ${
                    isDone
                      ? 'bg-muted/40 opacity-65'
                      : 'bg-background hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <PillarSideBar pillar={task.pillar} />

                    {/* Large Tactile Checkbox (44x44px hit target) */}
                    <button
                      type="button"
                      onClick={() => toggleTaskCompleted(task.id, todayKey)}
                      aria-label={
                        isDone
                          ? `Desmarcar prioridade ${task.title}`
                          : `Concluir prioridade ${task.title}`
                      }
                      className="flex h-11 w-11 -ml-1.5 items-center justify-center rounded-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-all duration-150 ${
                          isDone
                            ? 'bg-primary border-primary text-primary-foreground scale-105'
                            : 'border-input bg-transparent hover:border-primary'
                        }`}
                      >
                        {isDone && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>

                    {/* Clickable Body -> Opens Full Edit Modal */}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openEditTaskModal(task)}
                        className="w-full text-left focus-visible:outline-none"
                      >
                        <p
                          className={`text-sm sm:text-[15px] font-medium leading-snug transition-colors ${
                            isDone
                              ? 'line-through decoration-muted-foreground/70 text-muted-foreground'
                              : 'text-foreground group-hover:text-primary'
                          }`}
                        >
                          {task.title}
                        </p>
                      </button>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <PillarBadge pillar={task.pillar} compact />
                        {task.startTime && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary tabular-nums">
                            <CalendarClock className="h-3 w-3" />
                            {task.startTime}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <Clock className="h-3 w-3" />
                          {formatDuration(task.durationMinutes)}
                        </span>
                        {recSummary && (
                          <span className="inline-flex items-center rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-medium text-primary">
                            ↻ {recSummary}
                          </span>
                        )}
                        {(task.focusedMinutes ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary tabular-nums">
                            {formatDuration(task.focusedMinutes ?? 0)} foco
                          </span>
                        )}
                        <TaskSubtasksBadge
                          task={task}
                          expanded={isSubsExpanded}
                          onToggleExpand={() => toggleSubtaskExpand(task.id)}
                        />
                      </div>
                    </div>

                    {/* Focus Mode, External Deep Link & Return to Week */}
                    <div className="flex items-center gap-1 shrink-0">
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => openFocusMode(task.id)}
                          title="Iniciar Modo Foco (Pomodoro)"
                          aria-label={`Iniciar Modo Foco para ${task.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-[var(--primary-soft)] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </button>
                      )}
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir aplicativo externo"
                          aria-label={`Abrir link externo para ${task.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => removeTaskFromToday(task.id)}
                        title="Devolver para a lista da semana"
                        aria-label={`Remover ${task.title} do Top 3`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isSubsExpanded && <TaskSubtasksExpandedList task={task} />}
                </div>
              );
            })}
          </div>
        </section>

        {/* Card 2: Hábitos & Rotinas de Hoje (Synced with Habits & RoutineFlows modules) */}
        <section aria-labelledby="routines-heading" className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="routines-heading"
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  Hábitos & Rotinas de Hoje
                </h2>
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                  {completedHabitsCount}/{todayHabits.length}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Sincronizado em tempo real com os módulos Hábitos e Rotinas
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('habits')}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-[var(--primary-soft)] transition-colors whitespace-nowrap"
            >
              <span>Ver tudo</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Today's Scheduled Habits */}
          {todayHabits.length === 0 ? (
            <button
              type="button"
              onClick={() => navigateTo('habits')}
              className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center hover:border-primary/50 transition-colors"
            >
              <p className="text-xs font-medium text-foreground">
                Nenhum hábito agendado para hoje
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Clique para criar hábitos recorrentes com acompanhamento de streak →
              </p>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {todayHabits.map((habit) => {
                const isDone = habit.completedDates.includes(todayKey);
                const streak = getHabitCurrentStreak(habit, todayKey);
                const safeUrl = formatSafeUrl(habit.externalUrl);
                return (
                  <div
                    key={habit.id}
                    className={`flex items-center gap-2.5 rounded-xl border border-border p-3 transition-colors duration-150 ${
                      isDone ? 'bg-secondary/40 opacity-75' : 'bg-secondary/60 hover:bg-accent/70'
                    }`}
                  >
                    <PillarSideBar pillar={habit.pillarId} />
                    <button
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, todayKey)}
                      className="flex flex-1 items-center gap-2.5 text-left min-h-[40px] min-w-0"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border-2 shrink-0 transition-all duration-150 ${
                          isDone
                            ? 'bg-success border-success text-[#050507] scale-105'
                            : 'border-input hover:border-primary'
                        }`}
                      >
                        {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-medium truncate transition-colors ${
                            isDone ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {habit.title}
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                          <span>{PILLARS[habit.pillarId].shortLabel}</span>
                          {streak > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 font-medium text-warning tabular-nums">
                                <Flame className="h-3 w-3" />
                                {streak}d
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir app do hábito ${habit.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-primary hover:bg-accent shrink-0 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Routine Flows Sync Strip */}
          {state.routineFlows.length > 0 && (
            <div className="pt-3.5 border-t border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ListChecks className="h-3.5 w-3.5 text-primary" />
                  Fluxos de Rotina
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('routines')}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Gerenciar rotinas
                </button>
              </div>

              <div className="space-y-2">
                {state.routineFlows.slice(0, 3).map((flow) => {
                  const doneSteps = flow.steps.filter((s) => s.done).length;
                  const totalSteps = flow.steps.length;
                  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
                  const isExpanded = expandedTodayFlowId === flow.id;

                  return (
                    <div
                      key={flow.id}
                      className="rounded-xl border border-border bg-secondary/50 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedTodayFlowId(isExpanded ? null : flow.id)}
                        aria-expanded={isExpanded}
                        className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <PillarSideBar pillar={flow.pillarId} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs sm:text-sm font-medium text-foreground truncate">
                                {flow.title}
                              </span>
                              <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                · {ROUTINE_TIME_LABELS[flow.timeOfDay]}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="h-1.5 flex-1 max-w-[140px] overflow-hidden rounded-full bg-background/80 dark:bg-white/10">
                                <div
                                  className="h-full rounded-full obsidian-progress-fill transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                                {doneSteps}/{totalSteps}
                              </span>
                            </div>
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                      </button>

                      {isExpanded && flow.steps.length > 0 && (
                        <div className="px-3 pb-3 pt-2 border-t border-border bg-card/60 space-y-1.5">
                          {flow.steps.map((step) => (
                            <button
                              key={step.id}
                              type="button"
                              onClick={() => toggleRoutineStep(flow.id, step.id)}
                              className="w-full flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-accent/60 transition-colors"
                            >
                              <span
                                className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
                                  step.done
                                    ? 'bg-success border-success text-[#050507]'
                                    : 'border-input bg-secondary'
                                }`}
                              >
                                {step.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                              </span>
                              <span
                                className={`text-xs ${
                                  step.done
                                    ? 'line-through text-muted-foreground'
                                    : 'text-foreground'
                                }`}
                              >
                                {step.text}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Card 3 (Wave 2): Radar de Autocuidado (Hoje) */}
        {showSelfcareRadar && (
          <section
            aria-labelledby="selfcare-radar-heading"
            className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
                  <HeartPulse className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2
                    id="selfcare-radar-heading"
                    className="text-sm sm:text-base font-semibold tracking-tight text-foreground"
                  >
                    Radar de Autocuidado (Hoje)
                  </h2>
                </div>
              </div>
              <span className="text-[11px] text-muted-foreground">Toque para abrir módulo</span>
            </div>

            <div className="divide-y divide-border rounded-xl border border-border bg-secondary/50 overflow-hidden">
              {/* Row 1: Desafio Ativo */}
              {activeChallengeData && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-accent/50 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigateTo('challenges')}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    <Trophy className="h-4 w-4 text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-medium text-foreground truncate hover:text-primary transition-colors">
                        {activeChallengeData.challenge.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Dia {activeChallengeData.summary.currentDayNumber}/
                        {activeChallengeData.summary.totalDays} ·{' '}
                        {activeChallengeData.summary.completedCount}/
                        {activeChallengeData.summary.totalDays} cumpridos (
                        {activeChallengeData.summary.percent}%)
                      </p>
                    </div>
                  </button>

                  {activeChallengeData.summary.isInCycle && (
                    <button
                      type="button"
                      onClick={() =>
                        toggleChallengeDate(activeChallengeData.challenge.id, todayKey)
                      }
                      aria-label={
                        activeChallengeData.summary.isTodayCompleted
                          ? 'Desmarcar check-in de hoje do desafio'
                          : 'Marcar check-in de hoje do desafio'
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all shrink-0 ${
                        activeChallengeData.summary.isTodayCompleted
                          ? 'bg-success-soft text-success border border-success/30'
                          : 'bg-primary text-primary-foreground hover:bg-primary-hover'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[2.5]" />
                      <span>
                        {activeChallengeData.summary.isTodayCompleted ? 'Feito' : 'Check-in'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Row 2: Treino de Hoje */}
              {todayWorkout && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-accent/50 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigateTo('workouts')}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    {todayWorkout.isRestDay ? (
                      <Coffee className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <Dumbbell className="h-4 w-4 text-primary shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs sm:text-sm font-medium truncate transition-colors ${
                          todayWorkoutCompleted
                            ? 'line-through text-muted-foreground'
                            : 'text-foreground hover:text-primary'
                        }`}
                      >
                        {todayWorkout.isRestDay ? 'Dia de Descanso' : todayWorkout.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {todayWorkout.focus ||
                          (todayWorkout.isRestDay
                            ? 'Recuperação ativa'
                            : formatDuration(todayWorkout.durationMinutes))}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      toggleWorkoutDayCompleted(todayDow as DayOfWeekIndex, todayKey)
                    }
                    aria-label={
                      todayWorkoutCompleted
                        ? 'Desmarcar treino de hoje'
                        : 'Concluir treino de hoje'
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all duration-150 ${
                        todayWorkoutCompleted
                          ? 'bg-success border-success text-[#050507] scale-105'
                          : 'border-input bg-transparent hover:border-primary'
                      }`}
                    >
                      {todayWorkoutCompleted && (
                        <Check className="h-3 w-3 stroke-[3]" />
                      )}
                    </span>
                  </button>
                </div>
              )}

              {/* Row 3: Cardápio de Hoje */}
              {hasTodayMeal && todayMeal && (
                <div className="w-full flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-accent/50 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigateTo('meals')}
                    aria-label="Abrir módulo de Refeições"
                    className="mt-0.5 text-primary shrink-0 focus-visible:outline-none"
                  >
                    <Utensils className="h-4 w-4" />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => navigateTo('meals')}
                      className="block text-left text-xs font-medium text-foreground hover:text-primary transition-colors focus-visible:outline-none"
                    >
                      Cardápio de Hoje
                    </button>

                    <div className="space-y-1.5">
                      {(todayMeal.lunch.trim() || todayMeal.lunchImage) && (
                        <div className="flex items-center gap-2 min-w-0">
                          {todayMeal.lunchImage && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMealLightboxPhoto({
                                  src: todayMeal.lunchImage!,
                                  mealLabel: 'Almoço',
                                  dishTitle: todayMeal.lunch,
                                  dayLabel: todayDayLabel,
                                });
                              }}
                              aria-label={`Ampliar foto do Almoço${
                                todayMeal.lunch.trim() ? `: ${todayMeal.lunch.trim()}` : ''
                              }`}
                              className="group/thumb relative shrink-0 overflow-hidden rounded-lg border border-border dark:border-white/10 hover:border-primary/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <MealThumbnail
                                src={todayMeal.lunchImage}
                                alt={`Almoço: ${todayMeal.lunch.trim() || 'Refeição de hoje'}`}
                                className="w-10 h-10 object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigateTo('meals')}
                            className="min-w-0 flex-1 text-left text-[11px] text-muted-foreground hover:text-foreground transition-colors truncate focus-visible:outline-none"
                          >
                            <span className="font-medium text-foreground/80">Almoço:</span>{' '}
                            {todayMeal.lunch.trim() || 'Foto salva'}
                          </button>
                        </div>
                      )}

                      {(todayMeal.dinner.trim() || todayMeal.dinnerImage) && (
                        <div className="flex items-center gap-2 min-w-0">
                          {todayMeal.dinnerImage && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMealLightboxPhoto({
                                  src: todayMeal.dinnerImage!,
                                  mealLabel: 'Jantar',
                                  dishTitle: todayMeal.dinner,
                                  dayLabel: todayDayLabel,
                                });
                              }}
                              aria-label={`Ampliar foto do Jantar${
                                todayMeal.dinner.trim() ? `: ${todayMeal.dinner.trim()}` : ''
                              }`}
                              className="group/thumb relative shrink-0 overflow-hidden rounded-lg border border-border dark:border-white/10 hover:border-primary/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <MealThumbnail
                                src={todayMeal.dinnerImage}
                                alt={`Jantar: ${todayMeal.dinner.trim() || 'Refeição de hoje'}`}
                                className="w-10 h-10 object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigateTo('meals')}
                            className="min-w-0 flex-1 text-left text-[11px] text-muted-foreground hover:text-foreground transition-colors truncate focus-visible:outline-none"
                          >
                            <span className="font-medium text-foreground/80">Jantar:</span>{' '}
                            {todayMeal.dinner.trim() || 'Foto salva'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateTo('meals')}
                    aria-label="Ir para Refeições"
                    className="mt-1 text-muted-foreground hover:text-primary transition-colors shrink-0 focus-visible:outline-none"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Card 4 (Wave 3): Lembretes de Estilo de Vida — only shown when critical events are within 3 days */}
        {lifestyleAlerts.length > 0 && (
          <section
            aria-labelledby="lifestyle-alerts-heading"
            className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-warning-soft text-warning shrink-0">
                  <BellRing className="h-3.5 w-3.5" />
                </span>
                <h2
                  id="lifestyle-alerts-heading"
                  className="text-sm sm:text-base font-semibold tracking-tight text-foreground"
                >
                  Lembretes de Estilo de Vida
                </h2>
                <span className="rounded-md bg-secondary border border-border px-1.5 py-0.5 text-[11px] font-semibold text-warning tabular-nums">
                  {lifestyleAlerts.length}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">Próximos 3 dias</span>
            </div>

            <div className="divide-y divide-border rounded-xl border border-border bg-secondary/50 overflow-hidden">
              {lifestyleAlerts.map((alert) => {
                const Icon =
                  alert.kind === 'people'
                    ? Cake
                    : alert.kind === 'trips'
                      ? Plane
                      : Wrench;
                const iconTone =
                  alert.kind === 'people'
                    ? 'text-rose-400'
                    : alert.kind === 'trips'
                      ? 'text-primary'
                      : 'text-warning';

                return (
                  <div
                    key={alert.id}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-accent/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => navigateTo(alert.targetTab)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus-visible:outline-none"
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${iconTone}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-xs sm:text-sm font-medium text-foreground truncate hover:text-primary transition-colors">
                            {alert.title}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums shrink-0 bg-secondary border border-border ${
                              alert.urgent ? 'text-destructive' : 'text-warning'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                alert.urgent ? 'bg-destructive' : 'bg-warning'
                              }`}
                            />
                            {alert.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {alert.subtitle}
                        </p>
                      </div>
                    </button>

                    {alert.maintenanceId ? (
                      <button
                        type="button"
                        onClick={() => logHomeMaintenanceToday(alert.maintenanceId!)}
                        title="Registrar manutenção executada hoje"
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors shrink-0 whitespace-nowrap"
                      >
                        <Check className="h-3 w-3" />
                        <span>Feito hoje</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTo(alert.targetTab)}
                        aria-label={`Abrir ${alert.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-primary shrink-0"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* SECONDARY COLUMN (lg:col-span-5): Widget "O que fazer agora?" + Linha do Tempo em Blocos */}
      <div className="lg:col-span-5 space-y-5">
        {/* Card 3: Assistente Rápido "O que fazer agora?" */}
        <section aria-labelledby="assistant-heading" className={`${SURFACE_CARD} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="assistant-heading"
                  className="text-sm font-semibold tracking-tight text-foreground"
                >
                  O que fazer agora?
                </h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  Sugestão imediata para sua janela livre
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileAssistantOpen((v) => !v)}
              aria-expanded={mobileAssistantOpen}
              className="lg:hidden flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 min-h-[34px]"
            >
              <span>{mobileAssistantOpen ? 'Ocultar' : 'Filtrar'}</span>
              {mobileAssistantOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className={`${mobileAssistantOpen ? 'block' : 'hidden'} lg:block mt-4 space-y-3`}>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {([
                { key: 15, label: '15 min' },
                { key: 30, label: '30 min' },
                { key: 60, label: '1h+' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedWindow(opt.key)}
                  className={`rounded-md py-1.5 text-xs font-medium tabular-nums transition-all duration-150 ${
                    selectedWindow === opt.key
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {recommendations.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground text-center">
                Nenhuma tarefa pendente cabe nessa janela. Aproveite para descansar ou revisar a
                Inbox.
              </p>
            ) : (
              <div className="space-y-2">
                {recommendations.map((task, idx) => {
                  const safeUrl = formatSafeUrl(task.externalUrl);
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center gap-2.5 rounded-lg border p-3 transition-colors duration-150 ${
                        idx === 0
                          ? 'border-primary/30 bg-[var(--primary-soft)]/50'
                          : 'border-border bg-background hover:bg-accent/50'
                      }`}
                    >
                      <PillarSideBar pillar={task.pillar} />
                      <button
                        type="button"
                        onClick={() => openEditTaskModal(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="font-semibold text-primary">
                            {idx === 0 ? 'Melhor escolha' : 'Alternativa'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatDuration(task.durationMinutes)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-foreground truncate mt-0.5">
                          {task.title}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openFocusMode(task.id)}
                          title="Iniciar Modo Foco"
                          aria-label={`Iniciar Modo Foco para ${task.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/35 bg-[var(--primary-soft)] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </button>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir app externo para ${task.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-primary transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {!isTaskTop3ForDate(task, todayKey) && filledTop3Count < 3 && (
                          <button
                            type="button"
                            onClick={() => promoteTaskToToday(task.id)}
                            className="rounded-md border border-border bg-card px-2 py-1.5 text-[11px] font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
                          >
                            + Top 3
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleTaskCompleted(task.id)}
                          aria-label={`Concluir ${task.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Card 4: Linha do Tempo em Blocos (Time-Blocking) */}
        <section aria-labelledby="timeblocks-heading" className={`${SURFACE_CARD} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="timeblocks-heading"
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  Blocos de Tempo
                </h2>
                {sortedBlocks.length > 0 && (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                    {completedBlocksTodayCount}/{sortedBlocks.length}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Marque os blocos executados hoje ou toque para editar
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewBlockModal('flexible')}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors min-h-[36px] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Bloco</span>
            </button>
          </div>

          {todayHolidays.length > 0 && (
            <div className="mb-4 rounded-xl border border-[#F9D354]/30 bg-[#F9D354]/[0.08] px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="h-3.5 w-3.5 text-[#F9D354] shrink-0" />
                  <span className="text-xs font-semibold text-[#F9D354] truncate">
                    Feriado: {todayHolidays.map((h) => h.name).join(' · ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHolidaysManagerOpen(true)}
                  className="text-[11px] font-medium text-[#F9D354]/85 hover:text-[#F9D354] hover:underline shrink-0"
                >
                  Gerenciar
                </button>
              </div>
              {holidaySuspendedBlocks.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setHolidaySuspendedOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {holidaySuspendedOpen ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                    <span>
                      Blocos suspensos pelo feriado ({holidaySuspendedBlocks.length})
                    </span>
                  </button>
                  {holidaySuspendedOpen && (
                    <div className="mt-2 space-y-1.5">
                      {holidaySuspendedBlocks.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => openEditBlockModal(b)}
                          className="w-full flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card/70 px-2.5 py-1.5 text-left hover:border-[#F9D354]/40 transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                              {b.startTime} – {b.endTime}
                            </span>
                            <p className="text-xs font-medium text-foreground/80 truncate line-through">
                              {b.title}
                            </p>
                          </div>
                          <PillarBadge pillar={b.pillar} compact />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            {/* Fixed Blocks */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  Blocos Fixos
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fixedBlocks.length}
                </span>
              </div>
              <div className="space-y-2">
                {fixedBlocks.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openNewBlockModal('fixed')}
                    className="w-full rounded-lg border border-dashed border-border p-3.5 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                  >
                    + Adicionar compromisso fixo (ex.: Aulas)
                  </button>
                ) : (
                  fixedBlocks.map((b) =>
                    renderBlockRow(
                      b,
                      sortedBlocks.findIndex((x) => x.id === b.id),
                      sortedBlocks.length
                    )
                  )
                )}
              </div>
            </div>

            {/* Flexible Thematic Blocks */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Layers className="h-3 w-3" />
                  Blocos Temáticos Flexíveis
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {flexibleBlocks.length}
                </span>
              </div>
              <div className="space-y-2">
                {flexibleBlocks.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openNewBlockModal('flexible')}
                    className="w-full rounded-lg border border-dashed border-border p-3.5 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                  >
                    + Adicionar bloco temático (ex.: Sprint Dev)
                  </button>
                ) : (
                  flexibleBlocks.map((b) =>
                    renderBlockRow(
                      b,
                      sortedBlocks.findIndex((x) => x.id === b.id),
                      sortedBlocks.length
                    )
                  )
                )}
              </div>
            </div>

            {/* Expired Blocks (still editable / reactivatable) */}
            {expiredBlocks.length > 0 && (
              <div className="pt-2 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => setExpiredBlocksOpen((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {expiredBlocksOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    <span>Blocos encerrados ({expiredBlocks.length})</span>
                  </span>
                  <span className="text-[10px]">Toque para editar/reativar</span>
                </button>
                {expiredBlocksOpen && (
                  <div className="mt-2 space-y-2">
                    {expiredBlocks.map((b) => renderBlockRow(b, 0, 1))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
      </div>

      {/* Hybrid Sheet/Modal: Seletor Rápido para Definir Prioridade #X */}
      <ResponsiveSheet
        open={pickerSlot !== null}
        onClose={() => setPickerSlot(null)}
        title={pickerSlot !== null ? `Definir Prioridade #${pickerSlot + 1}` : 'Definir Prioridade'}
        subtitle="Puxe da semana, de um projeto em foco ou crie diretamente"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPickerSlot(null)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="today-direct-priority-form"
              disabled={!quickNewTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              Definir no Slot #{(pickerSlot ?? 0) + 1}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Direct Quick Add */}
          <form
            id="today-direct-priority-form"
            onSubmit={handleCreateDirectPriority}
            className="rounded-xl border border-border bg-muted/30 p-4 space-y-3.5"
          >
            <div>
              <FieldLabel htmlFor="direct-priority-input">Criar prioridade direta</FieldLabel>
              <TactileInput
                id="direct-priority-input"
                type="text"
                value={quickNewTitle}
                onChange={(e) => setQuickNewTitle(e.target.value)}
                placeholder="Ex.: Finalizar slides da aula de amanhã"
              />
            </div>

            <div>
              <FieldLabel>Pilar</FieldLabel>
              <PillarSelector
                value={quickNewPillar}
                onChange={(p) => {
                  if (p) setQuickNewPillar(p);
                }}
              />
            </div>

            <div>
              <FieldLabel>Duração</FieldLabel>
              <DurationSelector value={quickNewDuration} onChange={setQuickNewDuration} />
            </div>

            <div>
              <FieldLabel>Link Externo (Opcional)</FieldLabel>
              <DeepLinkInput value={quickNewUrl} onChange={setQuickNewUrl} />
            </div>
          </form>

          {/* From Focus Projects Next Actions */}
          {activeFocusProjects.length > 0 && (
            <div>
              <FieldLabel>Próximos Passos dos Projetos em Foco</FieldLabel>
              <div className="space-y-2">
                {activeFocusProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      if (pickerSlot === null) return;
                      const res = promoteProjectNextActionToToday(proj.id, pickerSlot);
                      if (res.ok) setPickerSlot(null);
                    }}
                    className="w-full flex items-center gap-3 rounded-lg border border-border bg-background p-3 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
                  >
                    <PillarSideBar pillar={proj.pillar} />
                    <div className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium text-muted-foreground truncate">
                        {proj.title}
                      </span>
                      <span className="block text-sm font-medium text-foreground truncate">
                        {proj.nextAction}
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-primary shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* From Weekly Tasks */}
          <div>
            <FieldLabel>Planejadas na Semana ({weeklyCandidates.length})</FieldLabel>
            {weeklyCandidates.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma tarefa pendente na semana.</p>
            ) : (
              <div className="space-y-2">
                {weeklyCandidates.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      if (pickerSlot === null) return;
                      const res = promoteTaskToToday(task.id, pickerSlot);
                      if (res.ok) setPickerSlot(null);
                    }}
                    className="w-full flex items-center gap-3 rounded-lg border border-border bg-background p-3 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
                  >
                    <PillarSideBar pillar={task.pillar} />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground truncate">
                        {task.title}
                      </span>
                      <div className="mt-1 flex items-center gap-2">
                        <PillarBadge pillar={task.pillar} compact />
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatDuration(task.durationMinutes)}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </ResponsiveSheet>

      {/* Shared Task / Event Edit Modal */}
      <TaskEditModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
          setTaskModalDefaultType('task');
          setTaskModalDefaultDueDate('');
        }}
        task={editingTask}
        defaultItemType={taskModalDefaultType}
        defaultDueDate={taskModalDefaultDueDate}
      />

      {/* Hybrid Sheet/Modal: Adicionar / Editar Bloco de Tempo */}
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
              form="today-block-form"
              disabled={!blockTitle.trim() || isBlockDateRangeInvalid}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.99] disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingBlock ? 'Salvar Alterações' : 'Adicionar Bloco'}
            </button>
          </>
        }
      >
        <form id="today-block-form" onSubmit={handleSaveBlock} className="space-y-4">
          <div>
            <FieldLabel htmlFor="block-title-input" required>
              Título do bloco
            </FieldLabel>
            <TactileInput
              id="block-title-input"
              type="text"
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Ex.: Sprint Dev, Aulas, Família..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="block-start-input">Início</FieldLabel>
              <TactileInput
                id="block-start-input"
                type="time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="block-end-input">Fim</FieldLabel>
              <TactileInput
                id="block-end-input"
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
            idPrefix="today-block"
            startDate={blockStartDate}
            endDate={blockEndDate}
            skipOnHolidays={blockSkipOnHolidays}
            onStartDateChange={setBlockStartDate}
            onEndDateChange={setBlockEndDate}
            onSkipOnHolidaysChange={setBlockSkipOnHolidays}
          />
        </form>
      </ResponsiveSheet>

      {/* Meal Photo Lightbox (from Radar de Autocuidado) */}
      <MealPhotoLightbox
        photo={mealLightboxPhoto}
        onClose={() => setMealLightboxPhoto(null)}
      />
    </div>
  );
};
