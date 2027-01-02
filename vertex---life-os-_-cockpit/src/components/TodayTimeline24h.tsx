import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  Flag,
  GripVertical,
  Layers,
  Lock,
  Minus,
  PauseCircle,
  Pencil,
  Plane,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Unlink,
  Wrench,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  CalendarItemFilter,
  DAYS_OF_WEEK,
  ScheduleConflictItem,
  Task,
  TimeBlock,
  blendHexOnSolid,
  detectScheduleConflicts,
  findAlignedTimeBlocks,
  findNextFreeTimeSlot,
  formatConflictTooltip,
  formatDateKeyLongPT,
  formatDateKeyShortPT,
  formatDuration,
  formatMinutesToTime,
  formatRecurrenceSummary,
  formatTimeRange,
  getHolidaysOnDate,
  getMonthDayFromFlexibleDate,
  getResolvedPillarMeta,
  getTaskOccurrencesOnDate,
  getTodayDateKey,
  isDateInPause,
  isHomeMaintenanceCompleted,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockActiveOnDate,
  isTimeBlockActiveOnDay,
  isTimeBlockSuppressedByHoliday,
  isTimeBlockSuppressedByVacation,
  isTimeBlockWithinDateRange,
  parseDateKey,
  parseTimeToMinutes,
} from '../types/planner';
import { PillarBadge } from './PillarBadge';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import { DurationSelector, FieldLabel, TactileInput } from './ui/TactileFormControls';

export interface TodayTimeline24hProps {
  /** Target date in YYYY-MM-DD (defaults to today) */
  selectedDate?: string;
  /** Quick filter for All / Tasks / Events */
  itemFilter?: CalendarItemFilter;
  /** Controlled early-hours visibility (00:00–05:59) */
  hideEarlyHours?: boolean;
  onToggleHideEarlyHours?: () => void;
  /** Show internal Ocultar 00h-05h toggle inside the grid toolbar (defaults to true if uncontrolled) */
  showInternalEarlyToggle?: boolean;
  /** When embedded inside PlanningTab's lg:col-span-8 main bento column, skip internal left triage column */
  compactSingleColumn?: boolean;
  onQuickCreateAtTime?: (startTime: string) => void;
  onQuickCreateAtDateTime?: (dateKey: string, startTime: string) => void;
  onEditTaskFull: (task: Task) => void;
  onEditTimeBlock: (block: TimeBlock) => void;
  onCreateTimeBlock: () => void;
}

const HOUR_HEIGHT = 76; // px per hour (1.267px / min)
const HALF_HOUR_HEIGHT = HOUR_HEIGHT / 2;
const QUICK_TIME_PRESETS = ['08:00', '09:30', '11:00', '14:00', '16:00', '19:00'];

export type TimelineEvent =
  | {
      kind: 'task';
      id: string;
      task: Task;
      isProjectedRecurrence?: boolean;
      startMin: number;
      endMin: number;
      durationMin: number;
    }
  | {
      kind: 'block';
      id: string;
      block: TimeBlock;
      startMin: number;
      endMin: number;
      durationMin: number;
    };

export type TaskTimelineEvent = Extract<TimelineEvent, { kind: 'task' }>;
export type BlockTimelineEvent = Extract<TimelineEvent, { kind: 'block' }>;

export interface PositionedTimelineEvent {
  event: TimelineEvent;
  colIndex: number;
  totalCols: number;
  hasConflict: boolean;
}

export interface PositionedBlockEvent {
  event: BlockTimelineEvent;
  colIndex: number;
  totalCols: number;
  hasOverlappingForeground: boolean;
}

export interface PositionedTaskEvent {
  event: TaskTimelineEvent;
  colIndex: number;
  totalCols: number;
  overlapsBlock: boolean;
  alignedBlock: BlockTimelineEvent | null;
  overlapsDifferentPillarBlock: boolean;
  conflicts: ScheduleConflictItem[];
  hasRigidConflict: boolean;
  hasAnyConflict: boolean;
  conflictSummary: string | null;
}

export interface LayeredTimelineLayout {
  blocks: PositionedBlockEvent[];
  tasks: PositionedTaskEvent[];
  conflictCount: number;
}

function packOverlappingColumns<T extends { startMin: number; endMin: number }>(
  items: T[]
): Array<{ item: T; colIndex: number; totalCols: number }> {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    if (a.startMin !== b.startMin) return a.startMin - b.startMin;
    return b.endMin - b.startMin - (a.endMin - a.startMin);
  });

  const clusters: T[][] = [];
  let currentCluster: T[] = [];
  let clusterMaxEnd = -1;

  for (const item of sorted) {
    if (currentCluster.length === 0) {
      currentCluster.push(item);
      clusterMaxEnd = item.endMin;
    } else if (item.startMin < clusterMaxEnd) {
      currentCluster.push(item);
      clusterMaxEnd = Math.max(clusterMaxEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterMaxEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: Array<{ item: T; colIndex: number; totalCols: number }> = [];

  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assignedCols: number[] = [];

    for (const item of cluster) {
      let chosenCol = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= item.startMin) {
          chosenCol = c;
          break;
        }
      }
      if (chosenCol === -1) {
        chosenCol = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[chosenCol] = item.endMin;
      }
      assignedCols.push(chosenCol);
    }

    const totalCols = Math.max(1, colEnds.length);
    cluster.forEach((item, idx) => {
      positioned.push({
        item,
        colIndex: assignedCols[idx],
        totalCols,
      });
    });
  }

  return positioned;
}

/**
 * Separates Timeline events into two independent visual layers:
 * - Layer 1 (z-10): Background TimeBlocks (split columns only against other TimeBlocks)
 * - Layer 2 (z-20): Interactive Tasks & Events (split columns side-by-side against each other,
 *   and indent slightly to the right when overlapping a background TimeBlock so the anchor bar
 *   and label stay visible).
 */
export function computeLayeredTimelineLayout(events: TimelineEvent[]): LayeredTimelineLayout {
  const blockEvents: BlockTimelineEvent[] = [];
  const taskEvents: TaskTimelineEvent[] = [];

  for (const ev of events) {
    if (ev.kind === 'block') {
      blockEvents.push(ev);
    } else {
      taskEvents.push(ev);
    }
  }

  const packedBlocks = packOverlappingColumns(blockEvents);
  const packedTasks = packOverlappingColumns(taskEvents);

  const blocks: PositionedBlockEvent[] = packedBlocks.map(({ item, colIndex, totalCols }) => {
    const hasOverlappingForeground = taskEvents.some(
      (t) => t.startMin < item.endMin && item.startMin < t.endMin
    );
    return {
      event: item,
      colIndex,
      totalCols,
      hasOverlappingForeground,
    };
  });

  const kindWeight: Record<ScheduleConflictItem['kind'], number> = {
    block: 0,
    event: 1,
    task: 2,
  };

  const tasks: PositionedTaskEvent[] = packedTasks.map(({ item, colIndex, totalCols }) => {
    const overlappingBlocks = blockEvents.filter(
      (b) => b.startMin < item.endMin && item.startMin < b.endMin
    );
    const overlapsBlock = overlappingBlocks.length > 0;
    const itemPillar = item.task.pillar;

    const matchingPillarBlocks = overlappingBlocks
      .filter((b) => Boolean(itemPillar && b.block.pillar && b.block.pillar === itemPillar))
      .sort((a, b) => {
        if (a.block.type !== b.block.type) return a.block.type === 'fixed' ? -1 : 1;
        return a.startMin - b.startMin;
      });
    const alignedBlock = matchingPillarBlocks[0] ?? null;

    const divergentBlocks = overlappingBlocks.filter(
      (b) => !(itemPillar && b.block.pillar && b.block.pillar === itemPillar)
    );
    const overlapsDifferentPillarBlock = divergentBlocks.length > 0;

    const conflicts: ScheduleConflictItem[] = [];

    // Only fixed blocks of a DIFFERENT (or incompatible) pillar count as schedule conflicts.
    for (const b of divergentBlocks) {
      if (b.block.type === 'fixed') {
        conflicts.push({
          id: b.id,
          kind: 'block',
          title: b.block.title,
          startMin: b.startMin,
          endMin: b.endMin,
          startTime: formatMinutesToTime(b.startMin),
          endTime: formatMinutesToTime(b.endMin),
          isRigid: true,
        });
      }
    }

    for (const other of taskEvents) {
      if (other.id === item.id) continue;
      if (other.startMin < item.endMin && item.startMin < other.endMin) {
        const isOtherEvent = other.task.itemType === 'event';
        conflicts.push({
          id: other.id,
          kind: isOtherEvent ? 'event' : 'task',
          title: other.task.title,
          startMin: other.startMin,
          endMin: other.endMin,
          startTime: formatMinutesToTime(other.startMin),
          endTime: formatMinutesToTime(other.endMin),
          isRigid: isOtherEvent,
        });
      }
    }

    conflicts.sort((a, b) => {
      if (a.isRigid !== b.isRigid) return a.isRigid ? -1 : 1;
      if (kindWeight[a.kind] !== kindWeight[b.kind]) {
        return kindWeight[a.kind] - kindWeight[b.kind];
      }
      return a.startMin - b.startMin;
    });

    const hasRigidConflict = conflicts.some((c) => c.isRigid);
    const hasAnyConflict = conflicts.length > 0;

    return {
      event: item,
      colIndex,
      totalCols,
      overlapsBlock,
      alignedBlock,
      overlapsDifferentPillarBlock,
      conflicts,
      hasRigidConflict,
      hasAnyConflict,
      conflictSummary: formatConflictTooltip(conflicts),
    };
  });

  const conflictCount = tasks.filter((t) => t.hasAnyConflict).length;

  return { blocks, tasks, conflictCount };
}

export function computeTimelineLayout(events: TimelineEvent[]): PositionedTimelineEvent[] {
  const layered = computeLayeredTimelineLayout(events);
  return [
    ...layered.blocks.map((b) => ({
      event: b.event as TimelineEvent,
      colIndex: b.colIndex,
      totalCols: b.totalCols,
      hasConflict: b.hasOverlappingForeground,
    })),
    ...layered.tasks.map((t) => ({
      event: t.event as TimelineEvent,
      colIndex: t.colIndex,
      totalCols: t.totalCols,
      hasConflict: t.hasAnyConflict,
    })),
  ];
}

export function getNextHalfHourTime(): string {
  const now = new Date();
  const totalMins = now.getHours() * 60 + now.getMinutes();
  const rounded = Math.ceil((totalMins + 1) / 30) * 30;
  return formatMinutesToTime(Math.min(23 * 60 + 30, rounded));
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return `rgba(128, 87, 227, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return `rgba(128, 87, 227, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const TodayTimeline24h: React.FC<TodayTimeline24hProps> = ({
  selectedDate,
  itemFilter = 'all',
  hideEarlyHours: controlledHideEarly,
  onToggleHideEarlyHours,
  showInternalEarlyToggle,
  compactSingleColumn = false,
  onQuickCreateAtTime,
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
  const activeDateKey = selectedDate || todayKey;
  const isSelectedToday = activeDateKey === todayKey;
  const activeDow = useMemo(() => parseDateKey(activeDateKey).getDay(), [activeDateKey]);
  const isDark = state.settings.theme === 'dark';

  // Controlled vs uncontrolled early-hours filter
  const [localHideEarly, setLocalHideEarly] = useState(false);
  const hideEarlyHours =
    controlledHideEarly !== undefined ? controlledHideEarly : localHideEarly;
  const handleToggleEarly = () => {
    if (onToggleHideEarlyHours) {
      onToggleHideEarlyHours();
    } else {
      setLocalHideEarly((v) => !v);
    }
  };
  const renderInternalEarlyToggle =
    showInternalEarlyToggle !== undefined
      ? showInternalEarlyToggle
      : controlledHideEarly === undefined;

  // Mobile triage bar toggle
  const [mobileUnscheduledOpen, setMobileUnscheduledOpen] = useState(true);
  const [suspendedBlocksOpen, setSuspendedBlocksOpen] = useState(false);

  // Inline quick clock scheduler (for any unscheduled task)
  const [schedulingTaskId, setSchedulingTaskId] = useState<string | null>(null);
  const [inlineTimeValue, setInlineTimeValue] = useState<string>(() =>
    isSelectedToday ? getNextHalfHourTime() : '09:00'
  );

  // Quick reschedule sheet for clicking an already-scheduled task on the ruler
  const [inspectingTaskId, setInspectingTaskId] = useState<string | null>(null);
  const [inspectorStartTime, setInspectorStartTime] = useState<string>('09:00');
  const [inspectorDuration, setInspectorDuration] = useState<number>(60);

  // Drag & drop state
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  // Live current time indicator (updates every 30s)
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const updateNow = () => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    const interval = window.setInterval(updateNow, 30000);
    return () => window.clearInterval(interval);
  }, []);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const visibleStartHour = hideEarlyHours ? 6 : 0;
  const visibleStartMin = visibleStartHour * 60;
  const hours = useMemo(
    () => Array.from({ length: 24 - visibleStartHour }, (_, idx) => visibleStartHour + idx),
    [visibleStartHour]
  );
  const totalGridHeight = hours.length * HOUR_HEIGHT;

  // Tasks belonging to activeDateKey (exact dueDate + Top 3 when today + projected recurrences)
  const dayOccurrences = useMemo(() => {
    const raw = getTaskOccurrencesOnDate(state.tasks, activeDateKey, state.vacation_periods);
    // Ensure all active Top 3 tasks strictly for today are included
    const merged = isSelectedToday
      ? (() => {
          const seen = new Set(raw.map((o) => o.task.id));
          const extraTop3 = state.tasks
            .filter((t) => isTaskTop3ForDate(t, todayKey) && !seen.has(t.id))
            .map((task) => ({ task, isProjectedRecurrence: false }));
          return [...extraTop3, ...raw];
        })()
      : raw;

    if (itemFilter === 'tasks') {
      return merged.filter((o) => o.task.itemType !== 'event');
    }
    if (itemFilter === 'events') {
      return merged.filter((o) => o.task.itemType === 'event');
    }
    return merged;
  }, [state.tasks, state.vacation_periods, activeDateKey, isSelectedToday, todayKey, itemFilter]);

  const unscheduledOccurrences = useMemo(() => {
    return dayOccurrences
      .filter((o) => parseTimeToMinutes(o.task.startTime) === null)
      .sort((a, b) => {
        const aDone = isTaskCompletedOnDate(a.task, activeDateKey);
        const bDone = isTaskCompletedOnDate(b.task, activeDateKey);
        if (aDone !== bDone) return aDone ? 1 : -1;
        if (a.isProjectedRecurrence !== b.isProjectedRecurrence) {
          return a.isProjectedRecurrence ? 1 : -1;
        }
        const aTop3 = isSelectedToday && isTaskTop3ForDate(a.task, todayKey);
        const bTop3 = isSelectedToday && isTaskTop3ForDate(b.task, todayKey);
        if (aTop3 !== bTop3) {
          return aTop3 ? -1 : 1;
        }
        return (a.task.todaySlot ?? 9) - (b.task.todaySlot ?? 9);
      });
  }, [dayOccurrences, activeDateKey, isSelectedToday, todayKey]);

  const unscheduledEvents = useMemo(
    () => unscheduledOccurrences.filter((o) => o.task.itemType === 'event'),
    [unscheduledOccurrences]
  );

  const unscheduledTasks = useMemo(
    () => unscheduledOccurrences.filter((o) => o.task.itemType !== 'event'),
    [unscheduledOccurrences]
  );

  const scheduledOccurrences = useMemo(
    () => dayOccurrences.filter((o) => parseTimeToMinutes(o.task.startTime) !== null),
    [dayOccurrences]
  );

  // All-day contextual Life OS items for activeDateKey (Goals, Milestones, People, Trips, Home)
  const allDayContextItems = useMemo(() => {
    if (itemFilter !== 'all') return [];
    const items: {
      id: string;
      kind: 'milestone' | 'goal' | 'people' | 'trip' | 'home';
      label: string;
      onClick: () => void;
    }[] = [];

    for (const ms of state.yearMilestones) {
      if (ms.date === activeDateKey) {
        items.push({
          id: `ms_${ms.id}`,
          kind: 'milestone',
          label: ms.title,
          onClick: () => navigateTo('year'),
        });
      }
    }
    for (const g of state.goals) {
      if (g.targetDate === activeDateKey) {
        items.push({
          id: `goal_${g.id}`,
          kind: 'goal',
          label: `Meta: ${g.title}`,
          onClick: () => navigateTo('goals'),
        });
      }
    }
    const md = activeDateKey.slice(5);
    for (const person of state.people) {
      if (getMonthDayFromFlexibleDate(person.birthday) === md) {
        items.push({
          id: `bday_${person.id}`,
          kind: 'people',
          label: `Aniversário: ${person.name}`,
          onClick: () => navigateTo('people'),
        });
      }
      for (const imp of person.importantDates) {
        if (getMonthDayFromFlexibleDate(imp.date) === md) {
          items.push({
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
        activeDateKey >= tr.startDate &&
        activeDateKey <= tr.endDate
      ) {
        items.push({
          id: `trip_${tr.id}`,
          kind: 'trip',
          label: `Viagem: ${tr.destination}`,
          onClick: () => navigateTo('trips'),
        });
      }
    }
    for (const hm of state.homeMaintenances) {
      if (!isHomeMaintenanceCompleted(hm) && hm.nextDueDate === activeDateKey) {
        items.push({
          id: `home_${hm.id}`,
          kind: 'home',
          label: `Casa: ${hm.title}`,
          onClick: () => navigateTo('home'),
        });
      }
    }
    return items;
  }, [
    itemFilter,
    state.yearMilestones,
    state.goals,
    state.people,
    state.trips,
    state.homeMaintenances,
    activeDateKey,
    navigateTo,
  ]);

  // Active holidays on activeDateKey
  const activeHolidays = useMemo(
    () => getHolidaysOnDate(state.holidays, activeDateKey),
    [state.holidays, activeDateKey]
  );

  // Blocks that would normally appear on activeDateKey but are suspended by an active holiday
  const holidaySuspendedBlocks = useMemo(() => {
    if (itemFilter !== 'all' || activeHolidays.length === 0) return [];
    const baseBlocks = isSelectedToday
      ? state.timeBlocks
      : state.timeBlocks.filter((b) => b.type === 'fixed');
    return baseBlocks
      .filter(
        (b) =>
          isTimeBlockActiveOnDay(b, activeDow) &&
          isTimeBlockWithinDateRange(b, activeDateKey) &&
          isTimeBlockSuppressedByHoliday(b, activeDateKey, state.holidays)
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [
    itemFilter,
    activeHolidays.length,
    isSelectedToday,
    state.timeBlocks,
    state.holidays,
    activeDow,
    activeDateKey,
  ]);

  // Active vacation / pause period on activeDateKey
  const activeVacationPause = useMemo(
    () => isDateInPause(activeDateKey, state.vacation_periods),
    [activeDateKey, state.vacation_periods]
  );

  const fixedBlocksPausedByVacation = useMemo(
    () => Boolean(isDateInPause(activeDateKey, state.vacation_periods, 'pauseFixedBlocks')),
    [activeDateKey, state.vacation_periods]
  );

  const recurringPausedByVacation = useMemo(
    () => Boolean(isDateInPause(activeDateKey, state.vacation_periods, 'pauseRecurringTasks')),
    [activeDateKey, state.vacation_periods]
  );

  const vacationSuspendedBlocksCount = useMemo(() => {
    if (itemFilter !== 'all' || !fixedBlocksPausedByVacation) return 0;
    const baseBlocks = isSelectedToday
      ? state.timeBlocks
      : state.timeBlocks.filter((b) => b.type === 'fixed');
    return baseBlocks.filter(
      (b) =>
        isTimeBlockActiveOnDay(b, activeDow) &&
        isTimeBlockWithinDateRange(b, activeDateKey) &&
        isTimeBlockSuppressedByVacation(b, activeDateKey, state.vacation_periods)
    ).length;
  }, [
    itemFilter,
    fixedBlocksPausedByVacation,
    isSelectedToday,
    state.timeBlocks,
    state.vacation_periods,
    activeDow,
    activeDateKey,
  ]);

  // Build unified timeline events (Scheduled Tasks + TimeBlocks filtered by weekday, validity, holidays & vacations)
  const allEvents = useMemo<TimelineEvent[]>(() => {
    const list: TimelineEvent[] = [];

    if (itemFilter === 'all') {
      const relevantBlocks = (
        isSelectedToday
          ? state.timeBlocks
          : state.timeBlocks.filter((b) => b.type === 'fixed')
      ).filter((b) =>
        isTimeBlockActiveOnDate(b, activeDateKey, state.holidays, state.vacation_periods)
      );

      for (const block of relevantBlocks) {
        const s = parseTimeToMinutes(block.startTime);
        const e = parseTimeToMinutes(block.endTime);
        if (s === null) continue;
        const endMin = e !== null && e > s ? Math.min(1440, e) : Math.min(1440, s + 60);
        list.push({
          kind: 'block',
          id: `block_${block.id}`,
          block,
          startMin: s,
          endMin,
          durationMin: Math.max(15, endMin - s),
        });
      }
    }

    for (const { task, isProjectedRecurrence } of scheduledOccurrences) {
      const s = parseTimeToMinutes(task.startTime);
      if (s === null) continue;
      const safeDuration = task.durationMinutes > 0 ? task.durationMinutes : 60;
      const endMin = Math.min(1440, s + safeDuration);
      list.push({
        kind: 'task',
        id: `task_${task.id}_${activeDateKey}`,
        task,
        isProjectedRecurrence,
        startMin: s,
        endMin: Math.max(s + 15, endMin),
        durationMin: safeDuration,
      });
    }

    return list;
  }, [
    itemFilter,
    state.timeBlocks,
    state.holidays,
    state.vacation_periods,
    scheduledOccurrences,
    isSelectedToday,
    activeDateKey,
  ]);

  const earlyHoursHiddenCount = useMemo(() => {
    if (!hideEarlyHours) return 0;
    return allEvents.filter((ev) => ev.endMin <= 6 * 60).length;
  }, [allEvents, hideEarlyHours]);

  const visibleEvents = useMemo(
    () => allEvents.filter((ev) => ev.endMin > visibleStartMin),
    [allEvents, visibleStartMin]
  );

  const layeredLayout = useMemo(
    () => computeLayeredTimelineLayout(visibleEvents),
    [visibleEvents]
  );

  const conflictCount = layeredLayout.conflictCount;

  const scrollToAnchor = (behavior: ScrollBehavior = 'smooth') => {
    const container = scrollContainerRef.current;
    if (!container) return;
    let targetMins = 8 * 60;
    if (isSelectedToday) {
      targetMins = Math.max(visibleStartMin, nowMinutes);
    } else if (visibleEvents.length > 0) {
      const earliest = Math.min(...visibleEvents.map((e) => e.startMin));
      targetMins = Math.max(visibleStartMin, Math.min(8 * 60, earliest));
    }
    const targetPx = ((targetMins - visibleStartMin) / 60) * HOUR_HEIGHT;
    const desiredTop = Math.max(0, targetPx - container.clientHeight * 0.32);
    container.scrollTo({ top: desiredTop, behavior });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      scrollToAnchor('smooth');
    }, 80);
    return () => window.clearTimeout(timer);
    // Re-center cleanly whenever switching selected date
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDateKey]);

  const inspectingTask = useMemo(
    () => (inspectingTaskId ? state.tasks.find((t) => t.id === inspectingTaskId) ?? null : null),
    [inspectingTaskId, state.tasks]
  );

  const inspectorConflicts = useMemo(() => {
    if (!inspectingTask || !inspectorStartTime.trim()) return [];
    return detectScheduleConflicts({
      dateKey: activeDateKey,
      startTime: inspectorStartTime,
      durationMinutes: inspectorDuration,
      pillar: inspectingTask.pillar,
      tasks: state.tasks,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
      excludeTaskId: inspectingTask.id,
    });
  }, [
    inspectingTask,
    activeDateKey,
    inspectorStartTime,
    inspectorDuration,
    state.tasks,
    state.timeBlocks,
    state.holidays,
  ]);

  const inspectorAlignedBlocks = useMemo(() => {
    if (!inspectingTask || !inspectorStartTime.trim()) return [];
    return findAlignedTimeBlocks({
      dateKey: activeDateKey,
      startTime: inspectorStartTime,
      durationMinutes: inspectorDuration,
      pillar: inspectingTask.pillar,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
    });
  }, [
    inspectingTask,
    activeDateKey,
    inspectorStartTime,
    inspectorDuration,
    state.timeBlocks,
    state.holidays,
  ]);

  const handleInspectorNextFreeSlot = () => {
    if (!inspectingTask) return;
    const suggestion = findNextFreeTimeSlot({
      dateKey: activeDateKey,
      durationMinutes: inspectorDuration,
      preferredStartTime: inspectorStartTime || '08:00',
      pillar: inspectingTask.pillar,
      tasks: state.tasks,
      timeBlocks: state.timeBlocks,
      holidays: state.holidays,
      excludeTaskId: inspectingTask.id,
    });
    if (!suggestion) {
      showToast('Não há faixa livre suficiente neste dia ou no próximo.', 'warning');
      return;
    }
    setInspectorStartTime(suggestion.startTime);
    if (suggestion.wrappedToNextDay) {
      updateTask(inspectingTask.id, {
        dueDate: suggestion.dateKey,
        plannedDay: parseDateKey(suggestion.dateKey).getDay(),
        startTime: suggestion.startTime,
        durationMinutes: inspectorDuration,
      });
      setInspectingTaskId(null);
      showToast(
        `Movido para ${formatDateKeyShortPT(suggestion.dateKey)} às ${suggestion.startTime}–${suggestion.endTime}.`,
        'success'
      );
      return;
    }
    showToast(
      `Horário sugerido: ${suggestion.startTime}–${suggestion.endTime}. Clique em Salvar para confirmar.`,
      'success'
    );
  };

  const triggerCreateAtSlot = (slotTime: string) => {
    if (onQuickCreateAtDateTime) {
      onQuickCreateAtDateTime(activeDateKey, slotTime);
    } else if (onQuickCreateAtTime) {
      onQuickCreateAtTime(slotTime);
    }
  };

  const openTaskInspector = (task: Task) => {
    setInspectingTaskId(task.id);
    setInspectorStartTime(task.startTime ?? (isSelectedToday ? getNextHalfHourTime() : '09:00'));
    setInspectorDuration(task.durationMinutes > 0 ? task.durationMinutes : 60);
  };

  const assignTaskToTime = (taskId: string, timeStr: string) => {
    const mins = parseTimeToMinutes(timeStr);
    if (mins === null) return;
    const normalized = formatMinutesToTime(mins);
    updateTask(taskId, {
      startTime: normalized,
      dueDate: activeDateKey,
      plannedDay: activeDow,
    });
    setSchedulingTaskId(null);
    showToast(`Tarefa agendada às ${normalized}.`, 'success');
  };

  const handleSaveInspector = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingTask) return;
    const mins = parseTimeToMinutes(inspectorStartTime);
    if (mins === null) return;
    const normalized = formatMinutesToTime(mins);
    updateTask(inspectingTask.id, {
      startTime: normalized,
      durationMinutes: inspectorDuration,
      dueDate: inspectingTask.dueDate || activeDateKey,
      plannedDay: activeDow,
    });
    showToast(`Horário atualizado para ${normalized}.`, 'success');
    setInspectingTaskId(null);
  };

  const handleUnscheduleTask = (task: Task) => {
    updateTask(task.id, { startTime: undefined });
    setInspectingTaskId(null);
    showToast('Horário removido — tarefa voltou para "Sem horário".', 'default');
  };

  const nudgeInspectorTime = (deltaMinutes: number) => {
    const current = parseTimeToMinutes(inspectorStartTime) ?? 9 * 60;
    const next = Math.max(0, Math.min(23 * 60 + 45, current + deltaMinutes));
    setInspectorStartTime(formatMinutesToTime(next));
  };

  const openInlineScheduler = (taskId: string) => {
    if (schedulingTaskId === taskId) {
      setSchedulingTaskId(null);
      return;
    }
    setInlineTimeValue(isSelectedToday ? getNextHalfHourTime() : '09:00');
    setSchedulingTaskId(taskId);
  };

  // Drag & Drop handlers
  const handleTaskDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggingTaskId(taskId);
    e.dataTransfer.setData('text/nexus-task-id', taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTaskDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverSlot(null);
  };

  const handleSlotDragOver = (e: React.DragEvent, slotTime: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSlot !== slotTime) {
      setDragOverSlot(slotTime);
    }
  };

  const handleSlotDrop = (e: React.DragEvent, slotTime: string) => {
    e.preventDefault();
    const droppedId =
      e.dataTransfer.getData('text/nexus-task-id') ||
      e.dataTransfer.getData('text/plain') ||
      draggingTaskId;
    setDraggingTaskId(null);
    setDragOverSlot(null);
    if (!droppedId) return;
    assignTaskToTime(droppedId, slotTime);
  };

  // Live "Now" line strictly shown only when selectedDate === today
  const nowIndicatorVisible = isSelectedToday && nowMinutes >= visibleStartMin;
  const nowTopPx = ((nowMinutes - visibleStartMin) / 60) * HOUR_HEIGHT;
  const nowFormatted = formatMinutesToTime(nowMinutes);
  const defaultNewSlotTime = isSelectedToday ? getNextHalfHourTime() : '09:00';

  const renderUnscheduledItem = (
    task: Task,
    isProjectedRecurrence: boolean,
    compactMobile = false
  ) => {
    const isScheduling = schedulingTaskId === task.id;
    const isEvent = task.itemType === 'event';
    const isDone = !isEvent && isTaskCompletedOnDate(task, activeDateKey);
    const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
    const isTodayPriority = isSelectedToday && isTaskTop3ForDate(task, todayKey);
    const pillarMeta = getResolvedPillarMeta(task.pillar, state.settings.customPillars);
    const nextSlot = isSelectedToday ? getNextHalfHourTime() : '09:00';

    return (
      <div
        key={`${task.id}_${activeDateKey}`}
        draggable={!isDone && !isProjectedRecurrence}
        onDragStart={(e) => handleTaskDragStart(e, task.id)}
        onDragEnd={handleTaskDragEnd}
        className={`group rounded-xl border transition-all duration-150 ${
          isEvent
            ? isDark
              ? 'border-[#8057E3]/45 border-l-[3px] border-l-[#8057E3] bg-[#8057E3]/[0.11]'
              : 'border-[#8057E3]/40 border-l-[3px] border-l-[#8057E3] bg-[#8057E3]/[0.06]'
            : isTodayPriority
              ? isDark
                ? 'border-[#8057E3]/45 bg-[#8057E3]/[0.09]'
                : 'border-[#8057E3]/35 bg-[#8057E3]/[0.06]'
              : 'border-border bg-secondary/45 hover:bg-accent/50'
        } ${isDone ? 'opacity-60' : ''} ${
          draggingTaskId === task.id ? 'opacity-45 ring-2 ring-[#8057E3]' : ''
        } ${compactMobile ? 'p-2.5' : 'p-3'}`}
      >
        <div className="flex items-start gap-2">
          {!isDone && !isProjectedRecurrence && (
            <span
              title="Arraste para um horário na grade"
              className="hidden lg:flex h-6 w-4 items-center justify-center text-muted-foreground/50 group-hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0 mt-0.5"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
          )}

          {isEvent ? (
            <button
              type="button"
              onClick={() => onEditTaskFull(task)}
              title="Evento no calendário"
              aria-label={`Evento: ${task.title}`}
              className="flex h-7 w-7 -ml-0.5 items-center justify-center rounded-md bg-[#8057E3]/18 border border-[#8057E3]/40 text-[#8057E3] dark:text-[#C4B0F7] shrink-0 mt-0.5"
            >
              <Calendar className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => toggleTaskCompleted(task.id, activeDateKey)}
              aria-label={isDone ? `Desmarcar ${task.title}` : `Concluir ${task.title}`}
              className="flex h-7 w-7 -ml-0.5 items-center justify-center rounded-md shrink-0 mt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <span
                className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 transition-all duration-150 ${
                  isDone
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--card-hover)] bg-transparent hover:border-[var(--accent)]'
                }`}
              >
                {isDone && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
            </button>
          )}

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onEditTaskFull(task)}
              className="w-full text-left focus-visible:outline-none"
            >
              <p
                className={`text-xs sm:text-[13px] font-medium leading-snug whitespace-normal break-words ${
                  isDone
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                }`}
              >
                {task.title}
              </p>
            </button>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
              {isEvent && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#8057E3] dark:text-[#C4B0F7]">
                  Evento
                </span>
              )}
              {isTodayPriority && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#A78BFA] dark:text-[#C4B0F7]">
                  <Sparkles className="h-3 w-3 text-[#8057E3]" />
                  Top 3
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: pillarMeta.hex }}
                  aria-hidden="true"
                />
                <span>{pillarMeta.shortLabel}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium">
                {formatDuration(task.durationMinutes || 60)}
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
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isEvent && !isDone && (
              <button
                type="button"
                onClick={() => openFocusMode(task.id)}
                title="Iniciar Modo Foco (Pomodoro)"
                aria-label={`Iniciar Modo Foco para ${task.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-[var(--primary-soft)] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                <Play className="h-3 w-3 fill-current" />
              </button>
            )}
            {!isProjectedRecurrence && (
              <button
                type="button"
                onClick={() => openInlineScheduler(task.id)}
                title="Agendar horário na Timeline"
                aria-label={`Agendar horário para ${task.title}`}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isScheduling
                    ? 'border-[#8057E3] bg-[#8057E3] text-white'
                    : 'border-input bg-card text-foreground hover:border-[#8057E3]/60 hover:text-[#8057E3]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Agendar</span>
              </button>
            )}
          </div>
        </div>

        {isScheduling && !isProjectedRecurrence && (
          <div className="mt-2.5 pt-2.5 border-t border-border/70 space-y-2 animate-fade-in">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => assignTaskToTime(task.id, nextSlot)}
                className="rounded-md border border-[#8057E3]/45 bg-[#8057E3]/15 px-2 py-1 text-[11px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] hover:bg-[#8057E3] hover:text-white transition-colors tabular-nums"
              >
                {isSelectedToday ? `Próx · ${nextSlot}` : `Sugestão · ${nextSlot}`}
              </button>
              {QUICK_TIME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => assignTaskToTime(task.id, preset)}
                  className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground hover:border-[#8057E3]/50 hover:text-foreground transition-colors tabular-nums"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="time"
                value={inlineTimeValue}
                onChange={(e) => setInlineTimeValue(e.target.value)}
                aria-label="Escolher horário personalizado"
                className="flex-1 h-8 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8057E3]/40"
              />
              <button
                type="button"
                onClick={() => assignTaskToTime(task.id, inlineTimeValue)}
                className="h-8 rounded-lg bg-[#8057E3] px-3 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Encaixar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const unscheduledHeading =
    itemFilter === 'events'
      ? 'Eventos (Dia inteiro)'
      : itemFilter === 'tasks'
        ? isSelectedToday
          ? 'Tarefas sem horário hoje'
          : 'Tarefas sem horário'
        : isSelectedToday
          ? 'Sem horário hoje'
          : 'Sem horário neste dia';

  const hasBothUnscheduledGroups =
    unscheduledEvents.length > 0 && unscheduledTasks.length > 0;

  const renderUnscheduledList = (compactMobile: boolean) => {
    if (hasBothUnscheduledGroups) {
      return (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold text-foreground/90">
              <Calendar className="h-3.5 w-3.5 text-[#F9D354] shrink-0" />
              <span>Eventos (Dia inteiro)</span>
              <span className="text-muted-foreground tabular-nums">
                ({unscheduledEvents.length})
              </span>
            </div>
            <div className="space-y-2">
              {unscheduledEvents.map(({ task, isProjectedRecurrence }) =>
                renderUnscheduledItem(task, isProjectedRecurrence, compactMobile)
              )}
            </div>
          </div>

          <div className="space-y-2 pt-2.5 border-t border-border/70">
            <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5 text-[#8057E3] shrink-0" />
              <span>Tarefas sem horário</span>
              <span className="tabular-nums">({unscheduledTasks.length})</span>
            </div>
            <div className="space-y-2">
              {unscheduledTasks.map(({ task, isProjectedRecurrence }) =>
                renderUnscheduledItem(task, isProjectedRecurrence, compactMobile)
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {unscheduledOccurrences.map(({ task, isProjectedRecurrence }) =>
          renderUnscheduledItem(task, isProjectedRecurrence, compactMobile)
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Contextual All-Day Events Strip (Goals, Milestones, People, Trips, Home) */}
      {allDayContextItems.length > 0 && (
        <section
          aria-label="Eventos de dia inteiro nesta data"
          className="bento rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1 shrink-0">
            Dia inteiro:
          </span>
          {allDayContextItems.map((item) => {
            const Icon =
              item.kind === 'milestone' || item.kind === 'goal'
                ? Flag
                : item.kind === 'people'
                  ? Cake
                  : item.kind === 'trip'
                    ? Plane
                    : Wrench;
            const toneClass =
              item.kind === 'milestone' || item.kind === 'goal'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : item.kind === 'people'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  : item.kind === 'trip'
                    ? 'border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                    : 'border-orange-500/35 bg-orange-500/10 text-orange-600 dark:text-orange-300';
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex items-start gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium text-left hover:opacity-85 transition-opacity ${toneClass}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 self-start mt-0.5" />
                <span className="whitespace-normal break-words leading-snug">{item.label}</span>
              </button>
            );
          })}
        </section>
      )}

      {/* MOBILE (< 1024px): Collapsible Unscheduled Triage Strip at top */}
      {!compactSingleColumn && (
        <section
          aria-label="Itens sem horário neste dia"
          className="lg:hidden bento rounded-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              onClick={() => setMobileUnscheduledOpen((v) => !v)}
              aria-expanded={mobileUnscheduledOpen}
              className="flex items-center gap-2 text-left min-w-0 flex-1"
            >
              {itemFilter === 'events' ? (
                <Calendar className="h-4 w-4 text-amber-400 shrink-0" />
              ) : (
                <CalendarClock className="h-4 w-4 text-[var(--accent)] shrink-0" />
              )}
              <span className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                {unscheduledHeading} ({unscheduledOccurrences.length})
              </span>
              {mobileUnscheduledOpen ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => triggerCreateAtSlot(defaultNewSlotTime)}
              style={{ backgroundColor: 'var(--accent)' }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{itemFilter === 'events' ? 'Evento' : 'Tarefa'}</span>
            </button>
          </div>

          {mobileUnscheduledOpen && (
            <div className="px-3.5 pb-3.5 pt-1 border-t border-[var(--card-border)]">
              {unscheduledOccurrences.length === 0 ? (
                <p className="py-2 text-xs text-[var(--text-muted)] leading-relaxed">
                  {itemFilter === 'events'
                    ? `Nenhum evento de dia inteiro em ${formatDateKeyLongPT(activeDateKey)}. Toque em qualquer faixa abaixo para marcar um evento.`
                    : `Nenhuma tarefa sem horário em ${formatDateKeyLongPT(activeDateKey)}. Toque em qualquer faixa abaixo para criar uma nova.`}
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto pr-0.5">
                  {renderUnscheduledList(true)}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* MAIN GRID */}
      <div className={compactSingleColumn ? 'block' : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'}>
        {/* DESKTOP LEFT PANEL (lg:col-span-4): Painel de Triagem (only when standalone) */}
        {!compactSingleColumn && (
        <aside
          aria-labelledby="triage-panel-heading"
          className="hidden lg:flex lg:col-span-4 lg:sticky lg:top-20 flex-col bento rounded-2xl overflow-hidden max-h-[calc(100vh-120px)]"
        >
          <div className="px-4 py-3.5 border-b border-[var(--card-border)] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2
                  id="triage-panel-heading"
                  className="text-sm font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug"
                >
                  {unscheduledHeading}
                </h2>
                <span className="font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums shrink-0">
                  {unscheduledOccurrences.length}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Arraste para a régua ou clique no relógio para encaixar
              </p>
            </div>

            <button
              type="button"
              onClick={() => triggerCreateAtSlot(defaultNewSlotTime)}
              title={
                itemFilter === 'events'
                  ? 'Criar novo evento nesta data'
                  : 'Criar nova tarefa agendada nesta data'
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-secondary text-foreground hover:border-[#8057E3]/60 hover:text-[#8057E3] transition-colors shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">
            {unscheduledOccurrences.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center space-y-2">
                <p className="text-xs font-medium text-foreground">
                  {itemFilter === 'events'
                    ? `Nenhum evento de dia inteiro em ${formatDateKeyLongPT(activeDateKey)}`
                    : isSelectedToday
                      ? 'Dia 100% organizado na régua'
                      : `Sem pendências avulsas em ${formatDateKeyLongPT(activeDateKey)}`}
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {itemFilter === 'events'
                    ? 'Clique em qualquer horário vazio da grade ao lado para criar um evento neste dia.'
                    : 'Clique em qualquer horário vazio da grade ao lado para criar uma tarefa já encaixada neste dia.'}
                </p>
                <button
                  type="button"
                  onClick={() => triggerCreateAtSlot(defaultNewSlotTime)}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#8057E3] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{itemFilter === 'events' ? 'Agendar evento' : 'Agendar tarefa'}</span>
                </button>
              </div>
            ) : (
              renderUnscheduledList(false)
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[var(--card-border)] bg-[var(--bg-surface)]/40 flex items-center justify-between text-[11px] text-[var(--text-muted)] shrink-0">
            <span className="font-mono tabular-nums">
              {scheduledOccurrences.length}{' '}
              {itemFilter === 'events'
                ? scheduledOccurrences.length === 1
                  ? 'evento na grade'
                  : 'eventos na grade'
                : scheduledOccurrences.length === 1
                  ? 'agendado'
                  : 'agendados'}
            </span>
            <button
              type="button"
              onClick={onCreateTimeBlock}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              + Bloco fixo
            </button>
          </div>
        </aside>
        )}

        {/* RIGHT PANEL: Grade de 24 Horas (Bento Fusion v3) */}
        <section
          aria-label={`Grade de 24 horas de ${formatDateKeyLongPT(activeDateKey)}`}
          className={`${compactSingleColumn ? '' : 'lg:col-span-8'} bento rounded-2xl overflow-hidden flex flex-col`}
        >
          {/* Grid Toolbar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--card-border)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 flex-1">
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                {DAYS_OF_WEEK[activeDow].full} · {formatDateKeyLongPT(activeDateKey)}
              </h2>
              {isSelectedToday && (
                <span className="rounded-full bg-[var(--accent-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)] shrink-0 whitespace-nowrap">
                  Hoje
                </span>
              )}
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums shrink-0 whitespace-nowrap">
                {scheduledOccurrences.length}{' '}
                {itemFilter === 'events'
                  ? scheduledOccurrences.length === 1
                    ? 'evento'
                    : 'eventos'
                  : itemFilter === 'tasks'
                    ? scheduledOccurrences.length === 1
                      ? 'tarefa'
                      : 'tarefas'
                    : scheduledOccurrences.length === 1
                      ? 'item'
                      : 'itens'}
              </span>
              {conflictCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D9A600] dark:text-[#F9D354] tabular-nums whitespace-nowrap">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{conflictCount} em sobreposição</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-center">
              {isSelectedToday && (
                <button
                  type="button"
                  onClick={() => scrollToAnchor('smooth')}
                  title={`Ir para o horário atual (${nowFormatted})`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-secondary px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-[#8057E3]/50 hover:text-[#8057E3] transition-colors whitespace-nowrap"
                >
                  <Crosshair className="h-3.5 w-3.5 text-[#8057E3]" />
                  <span className="tabular-nums">{nowFormatted}</span>
                </button>
              )}

              {renderInternalEarlyToggle && (
                <button
                  type="button"
                  onClick={handleToggleEarly}
                  aria-pressed={hideEarlyHours}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    hideEarlyHours
                      ? 'border-[#8057E3]/50 bg-[#8057E3]/15 text-[#8057E3] dark:text-[#C4B0F7]'
                      : 'border-input bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {hideEarlyHours ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Mostrar 24h</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Ocultar 00h–05h</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Subtle Active Vacation / Pause Strip */}
          {activeVacationPause && (
            <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--card-border)] bg-[var(--bg-surface)]/80 shrink-0 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <PauseCircle className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold text-[var(--text-main)] whitespace-normal break-words">
                      {activeVacationPause.title}
                    </span>
                    {fixedBlocksPausedByVacation && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        · Blocos fixos pausados
                        {vacationSuspendedBlocksCount > 0
                          ? ` (${vacationSuspendedBlocksCount})`
                          : ''}
                      </span>
                    )}
                    {recurringPausedByVacation && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        · Recorrentes pausadas
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openVacationModal(activeVacationPause)}
                className="self-start sm:self-center text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] underline underline-offset-2 shrink-0 whitespace-nowrap"
              >
                Ajustar pausa
              </button>
            </div>
          )}

          {/* Compact Holiday Banner + Collapsible Suspended Blocks (ZERO TRUNCATE) */}
          {activeHolidays.length > 0 && (
            <div
              className="px-4 sm:px-5 py-2.5 border-b shrink-0 space-y-2"
              style={{
                borderColor: 'color-mix(in srgb, var(--coral) 25%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--coral) 8%, transparent)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <Sparkles
                    className="h-3.5 w-3.5 shrink-0 self-start mt-0.5"
                    style={{ color: 'var(--coral)' }}
                  />
                  <span
                    className="text-xs font-semibold whitespace-normal break-words leading-snug"
                    style={{ color: 'var(--coral)' }}
                  >
                    Feriado: {activeHolidays.map((h) => h.name).join(' · ')}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 self-start">
                  {holidaySuspendedBlocks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSuspendedBlocksOpen((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                    >
                      {suspendedBlocksOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>Suspensos ({holidaySuspendedBlocks.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHolidaysManagerOpen(true)}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: 'var(--coral)' }}
                  >
                    Feriados
                  </button>
                </div>
              </div>

              {suspendedBlocksOpen && holidaySuspendedBlocks.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {holidaySuspendedBlocks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onEditTimeBlock(b)}
                      title="Clique para editar ou desmarcar 'Ocultar em feriados'"
                      className="inline-flex items-start gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)] transition-colors text-left"
                    >
                      <span className="font-mono tabular-nums font-semibold shrink-0">
                        {b.startTime}–{b.endTime}
                      </span>
                      <span className="line-through whitespace-normal break-words leading-snug">
                        {b.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subtle reminder if early-hour items are hidden */}
          {hideEarlyHours && earlyHoursHiddenCount > 0 && (
            <button
              type="button"
              onClick={handleToggleEarly}
              className="w-full px-4 py-1.5 border-b border-border bg-[#8057E3]/10 text-left text-[11px] font-medium text-[#8057E3] dark:text-[#C4B0F7] hover:bg-[#8057E3]/15 transition-colors flex items-center justify-between"
            >
              <span>
                {earlyHoursHiddenCount}{' '}
                {earlyHoursHiddenCount === 1
                  ? 'compromisso oculto entre 00:00 e 05:59'
                  : 'compromissos ocultos entre 00:00 e 05:59'}
              </span>
              <span className="underline">Mostrar 24h</span>
            </button>
          )}

          {/* Quiet Legend */}
          <div className="px-4 py-2 border-b border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#8057E3]" aria-hidden="true" />
                <span>Tarefa executável</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3 w-3 text-[#F9D354]" aria-hidden="true" />
                <span>Evento</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-3 rounded-xs border border-dashed border-muted-foreground/60 bg-[#191922]/60"
                  aria-hidden="true"
                />
                <span>Bloco fixo / âncora</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-xs border border-[#F9D354] bg-[#F9D354]/25"
                  aria-hidden="true"
                />
                <span>Conflito</span>
              </span>
            </div>
            <span className="hidden sm:inline text-[11px] text-muted-foreground/80">
              Clique em um horário vazio para criar {itemFilter === 'events' ? 'evento' : 'tarefa'}
            </span>
          </div>

          {/* Scrollable 24-Hour Vertical Ruler */}
          <div
            ref={scrollContainerRef}
            className="relative overflow-y-auto max-h-[calc(100vh-260px)] min-h-[520px] bg-background/60 dark:bg-[#09090D]"
          >
            <div
              className="relative flex select-none"
              style={{ height: `${totalGridHeight}px` }}
            >
              {/* Left Time Gutter */}
              <div className="w-12 sm:w-16 shrink-0 border-r border-border/70 dark:border-white/[0.06] relative bg-card/40 dark:bg-[#0D0D12]">
                {hours.map((hour, idx) => (
                  <div
                    key={hour}
                    className="absolute left-0 right-0 pr-1.5 sm:pr-2.5 text-right"
                    style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                  >
                    <span
                      className={`inline-block text-[11px] font-medium tabular-nums text-muted-foreground ${
                        idx === 0 ? 'mt-1' : '-translate-y-2'
                      }`}
                    >
                      {String(hour).padStart(2, '0')}:00
                    </span>
                  </div>
                ))}

                {nowIndicatorVisible && (
                  <div
                    className="absolute right-1 z-30 -translate-y-1/2 pointer-events-none"
                    style={{ top: `${nowTopPx}px` }}
                  >
                    <span className="inline-block rounded bg-[#8057E3] px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums shadow-sm">
                      {nowFormatted}
                    </span>
                  </div>
                )}
              </div>

              {/* Right Interactive Grid Canvas */}
              <div className="relative flex-1 min-w-0">
                {hours.map((hour, idx) => {
                  const fullHourStr = `${String(hour).padStart(2, '0')}:00`;
                  const halfHourStr = `${String(hour).padStart(2, '0')}:30`;
                  const isDragFull = dragOverSlot === fullHourStr;
                  const isDragHalf = dragOverSlot === halfHourStr;

                  return (
                    <div
                      key={hour}
                      className="absolute left-0 right-0 border-t border-border/70 dark:border-white/[0.06]"
                      style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                    >
                      <button
                        type="button"
                        onClick={() => triggerCreateAtSlot(fullHourStr)}
                        onDragOver={(e) => handleSlotDragOver(e, fullHourStr)}
                        onDragLeave={() => {
                          if (dragOverSlot === fullHourStr) setDragOverSlot(null);
                        }}
                        onDrop={(e) => handleSlotDrop(e, fullHourStr)}
                        aria-label={`Agendar tarefa em ${activeDateKey} às ${fullHourStr}`}
                        className={`group/slot block w-full text-left transition-colors relative focus-visible:outline-none focus-visible:bg-[#8057E3]/10 ${
                          isDragFull
                            ? 'bg-[#8057E3]/18 ring-1 ring-inset ring-[#8057E3] border-dashed'
                            : 'hover:bg-accent/35 dark:hover:bg-white/[0.03]'
                        }`}
                        style={{ height: `${HALF_HOUR_HEIGHT}px` }}
                      >
                        {isDragFull ? (
                          <span className="absolute left-3 top-1.5 text-[11px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] tabular-nums">
                            Soltar às {fullHourStr}
                          </span>
                        ) : (
                          <span className="opacity-0 group-hover/slot:opacity-100 transition-opacity absolute left-3 top-1.5 text-[11px] font-medium text-muted-foreground tabular-nums pointer-events-none">
                            + Nova tarefa às {fullHourStr}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => triggerCreateAtSlot(halfHourStr)}
                        onDragOver={(e) => handleSlotDragOver(e, halfHourStr)}
                        onDragLeave={() => {
                          if (dragOverSlot === halfHourStr) setDragOverSlot(null);
                        }}
                        onDrop={(e) => handleSlotDrop(e, halfHourStr)}
                        aria-label={`Agendar tarefa em ${activeDateKey} às ${halfHourStr}`}
                        className={`group/slot block w-full text-left border-t border-border/30 dark:border-white/[0.03] transition-colors relative focus-visible:outline-none focus-visible:bg-[#8057E3]/10 ${
                          isDragHalf
                            ? 'bg-[#8057E3]/18 ring-1 ring-inset ring-[#8057E3] border-dashed'
                            : 'hover:bg-accent/35 dark:hover:bg-white/[0.03]'
                        }`}
                        style={{ height: `${HALF_HOUR_HEIGHT}px` }}
                      >
                        {isDragHalf ? (
                          <span className="absolute left-3 top-1.5 text-[11px] font-semibold text-[#8057E3] dark:text-[#C4B0F7] tabular-nums">
                            Soltar às {halfHourStr}
                          </span>
                        ) : (
                          <span className="opacity-0 group-hover/slot:opacity-100 transition-opacity absolute left-3 top-1.5 text-[11px] font-medium text-muted-foreground tabular-nums pointer-events-none">
                            + Nova tarefa às {halfHourStr}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}

                {/* LAYER 1 (z-10): Background Anchor Layer — Fixed & Thematic TimeBlocks */}
                <div className="absolute inset-0 z-10 pointer-events-none px-1.5 sm:px-2">
                  {layeredLayout.blocks.map(
                    ({ event, colIndex, totalCols, hasOverlappingForeground }) => {
                      const clampedStart = Math.max(event.startMin, visibleStartMin);
                      const clampedEnd = Math.min(event.endMin, 24 * 60);
                      const topPx = ((clampedStart - visibleStartMin) / 60) * HOUR_HEIGHT;
                      const rawHeightPx = ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT;
                      const heightPx = Math.max(36, rawHeightPx - 3);
                      const isCompact = heightPx < 56;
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
                          className={`absolute rounded-xl border border-dashed border-l-[3px] h-auto transition-all duration-150 ${
                            hasOverlappingForeground ? 'pointer-events-none' : 'pointer-events-auto'
                          }`}
                          style={{
                            top: `${topPx + 1}px`,
                            minHeight: `${heightPx}px`,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            backgroundColor: isFixed
                              ? 'var(--accent-tint)'
                              : 'var(--bg-surface)',
                            borderColor: 'var(--card-border)',
                            borderLeftColor: hexToRgba(pillarMeta.hex, isFixed ? 0.85 : 0.6),
                            borderLeftStyle: 'solid',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onEditTimeBlock(block)}
                            title={`${block.title} (${block.startTime} – ${block.endTime}) · ${isFixed ? 'Bloco Fixo' : 'Bloco Temático'}`}
                            className={`pointer-events-auto block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/45 rounded-xl group/blk ${
                              isCompact ? 'px-2.5 py-1.5 md:py-1' : 'px-2.5 py-2 md:py-1.5'
                            }`}
                          >
                            {/* Mobile Row 1: Icon + Pillar Dot + Compact Time */}
                            <div className="flex md:hidden items-center gap-1.5 min-w-0 mb-1">
                              {isFixed ? (
                                <Lock className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                              ) : (
                                <Layers className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                              )}
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: pillarMeta.hex }}
                                aria-hidden="true"
                              />
                              <span className="font-mono text-[11px] font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                                {block.startTime}–{block.endTime}
                              </span>
                            </div>

                            {/* Mobile Row 2 (100% width title) / Desktop flush-left row */}
                            <div className="flex items-start gap-1.5 min-w-0 w-full">
                              <span className="hidden md:inline-flex items-center gap-1 shrink-0 self-start mt-1">
                                {isFixed ? (
                                  <Lock className="h-2.5 w-2.5 text-[var(--text-muted)]" />
                                ) : (
                                  <Layers className="h-2.5 w-2.5 text-[var(--text-muted)]" />
                                )}
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: pillarMeta.hex }}
                                  aria-hidden="true"
                                />
                              </span>
                              <span className="block w-full md:w-auto text-xs md:text-[11px] font-semibold tracking-tight whitespace-normal break-words leading-snug min-w-0 flex-1 text-[var(--text-main)] group-hover/blk:text-[var(--accent)] transition-colors">
                                {block.title}
                              </span>
                              <span className="hidden md:inline-block font-mono text-[10px] text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0 self-start">
                                {block.startTime}–{block.endTime}
                              </span>
                            </div>

                            {!isCompact && !hasOverlappingForeground && (
                              <div className="mt-1 md:mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--text-muted)]">
                                <span>{isFixed ? 'Bloco Fixo' : 'Temático'}</span>
                                <span aria-hidden="true">•</span>
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: pillarMeta.hex }}
                                    aria-hidden="true"
                                  />
                                  <span>{pillarMeta.shortLabel}</span>
                                </span>
                              </div>
                            )}
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>

                {/* LAYER 2 (z-20): Interactive Foreground Layer — Solid Tasks & Events */}
                <div className="absolute inset-0 z-20 pointer-events-none px-1.5 sm:px-2">
                  {layeredLayout.tasks.map(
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
                      const rawTopPx = ((clampedStart - visibleStartMin) / 60) * HOUR_HEIGHT;
                      const rawHeightPx = ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT;

                      // Same-pillar nesting: keep the fixed block's top-left title legible
                      // when the nested task starts at or very close to the block's top edge.
                      const isNestedSamePillar =
                        alignedBlock !== null && !overlapsDifferentPillarBlock;
                      const blockClampedStart = alignedBlock
                        ? Math.max(alignedBlock.startMin, visibleStartMin)
                        : -999;
                      const headerReservePx =
                        isNestedSamePillar && clampedStart - blockClampedStart < 20 ? 22 : 0;

                      const topPx = rawTopPx + headerReservePx;
                      const heightPx = Math.max(34, rawHeightPx - headerReservePx - 3);
                      const isCompact = heightPx < 56;

                      // Horizontal layout:
                      // - Nested inside same-pillar block: symmetrical 8px inner padding (left: 8px, right: 8px)
                      // - Overlapping a DIFFERENT pillar block: 10% right indent so divergent rail & label stay visible
                      // - Standalone: full width split across overlapping task columns
                      let leftStyle: string;
                      let widthStyle: string;
                      if (isNestedSamePillar) {
                        if (totalCols === 1) {
                          leftStyle = '8px';
                          widthStyle = 'calc(100% - 16px)';
                        } else {
                          const leftGap = colIndex > 0 ? 2 : 0;
                          const rightGap = colIndex < totalCols - 1 ? 2 : 0;
                          leftStyle = `calc(8px + (100% - 16px) * ${colIndex / totalCols} + ${leftGap}px)`;
                          widthStyle = `calc((100% - 16px) / ${totalCols} - ${leftGap + rightGap}px)`;
                        }
                      } else {
                        const insetPct = overlapsDifferentPillarBlock ? 10 : 0;
                        const usablePct = 100 - insetPct;
                        const widthPct = usablePct / totalCols;
                        const leftPct = insetPct + colIndex * widthPct;
                        leftStyle = `calc(${leftPct}% + 2px)`;
                        widthStyle = `calc(${widthPct}% - 4px)`;
                      }

                      const task = event.task;
                      const isProjected = Boolean(event.isProjectedRecurrence);
                      const isEvent = task.itemType === 'event';
                      const isDone = !isEvent && isTaskCompletedOnDate(task, activeDateKey);
                      const recSummary = formatRecurrenceSummary(
                        task.recurrence,
                        task.recurrenceRule
                      );
                      const isTodayPriority = isSelectedToday && isTaskTop3ForDate(task, todayKey);
                      const pillarMeta = getResolvedPillarMeta(
                        task.pillar,
                        state.settings.customPillars
                      );
                      const timeRangeLabel = formatTimeRange(
                        task.startTime ?? '09:00',
                        event.durationMin
                      );

                      // 100% opaque solid background so underlying TimeBlock text never bleeds through
                      const solidBg = isDark
                        ? isDone
                          ? '#15151D'
                          : blendHexOnSolid(pillarMeta.hex, '#181822', isEvent ? 0.24 : 0.16)
                        : isDone
                          ? '#F3F4F8'
                          : blendHexOnSolid(pillarMeta.hex, '#FFFFFF', isEvent ? 0.18 : 0.11);

                      const cardBorderColor = hasAnyConflict
                        ? 'rgba(249, 211, 84, 0.72)'
                        : isDone
                          ? isDark
                            ? 'rgba(255, 255, 255, 0.12)'
                            : 'rgba(15, 23, 42, 0.14)'
                          : hexToRgba(pillarMeta.hex, isEvent ? 0.75 : isDark ? 0.55 : 0.45);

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
                          className={`pointer-events-auto group/card absolute h-auto rounded-xl border transition-all duration-150 hover:z-30 shadow-sm dark:shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                            accentLeftColor ? 'border-l-[3px]' : ''
                          } ${isDone ? 'opacity-75' : ''} ${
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
                            ...(accentLeftColor ? { borderLeftColor: accentLeftColor } : {}),
                          }}
                        >
                          <div
                            className={`flex flex-col gap-1.5 md:flex-row md:items-start md:gap-2 ${
                              isCompact ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-2'
                            }`}
                          >
                            {/* Mobile Row 1: Checkbox/Event + Pillar Dot + Compact Time + Quick Actions (unwrapped on md+) */}
                            <div className="flex items-center justify-between gap-1.5 w-full md:contents">
                              <div className="flex items-center gap-1.5 min-w-0 md:contents">
                                {isEvent ? (
                                  <span
                                    title={recSummary ? `Evento · ↻ ${recSummary}` : 'Evento'}
                                    className="flex h-5 w-5 md:h-6 md:w-6 items-center justify-center rounded-md shrink-0 md:self-start md:mt-0.5 md:order-1"
                                    style={{
                                      backgroundColor: hexToRgba(
                                        pillarMeta.hex,
                                        isDark ? 0.28 : 0.18
                                      ),
                                      color: isDark ? '#FFFFFF' : pillarMeta.hex,
                                    }}
                                  >
                                    <Calendar className="h-3 w-3 md:h-3.5 md:w-3.5" />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleTaskCompleted(task.id, activeDateKey);
                                    }}
                                    aria-label={
                                      isDone
                                        ? `Desmarcar tarefa ${task.title}`
                                        : `Concluir tarefa ${task.title}`
                                    }
                                    className="flex h-5 w-5 md:h-6 md:w-6 items-center justify-center rounded-full shrink-0 md:self-start md:mt-0.5 md:order-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                                  >
                                    <span
                                      className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 transition-all duration-150 ${
                                        isDone
                                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                          : 'border-[var(--text-muted)]/50 bg-transparent hover:border-[var(--accent)]'
                                      }`}
                                    >
                                      {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                                    </span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openTaskInspector(task)}
                                  className="md:hidden flex items-center gap-1.5 min-w-0 flex-1 text-left focus-visible:outline-none"
                                >
                                  {!isEvent && (
                                    <span
                                      className="h-1.5 w-1.5 rounded-full shrink-0"
                                      style={{ backgroundColor: pillarMeta.hex }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="font-mono text-[11px] font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                                    {timeRangeLabel}
                                  </span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 md:order-3">
                                {hasAnyConflict && (
                                  <span
                                    title={conflictSummary ?? 'Conflito de horário detectado'}
                                    aria-label={conflictSummary ?? 'Conflito de horário detectado'}
                                    className="md:hidden inline-flex items-center justify-center rounded p-1 text-[#B88900] dark:text-[#F9D354] bg-[#F9D354]/15 shrink-0"
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                  </span>
                                )}
                                {!isEvent && !isDone && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openFocusMode(task.id);
                                    }}
                                    title="Iniciar Modo Foco (Pomodoro)"
                                    aria-label={`Iniciar Modo Foco para ${task.title}`}
                                    className="flex h-6 w-6 md:h-7 md:w-7 items-center justify-center rounded-lg bg-[var(--accent-tint)] border border-[var(--accent)]/35 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors shrink-0 md:self-start"
                                  >
                                    <Play className="h-2.5 w-2.5 md:h-3 md:w-3 fill-current" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Mobile Row 2 (100% width title + metadata) / Desktop middle column */}
                            <button
                              type="button"
                              onClick={() => openTaskInspector(task)}
                              title={
                                conflictSummary
                                  ? `${task.title} · ${conflictSummary}`
                                  : recSummary
                                    ? `${task.title} · ↻ ${recSummary}`
                                    : task.title
                              }
                              className="w-full md:w-auto min-w-0 md:flex-1 md:order-2 text-left focus-visible:outline-none"
                            >
                              <div className="flex items-start gap-1.5 min-w-0">
                                {!isEvent && (
                                  <span
                                    className="hidden md:inline-block h-1.5 w-1.5 rounded-full shrink-0 self-start mt-1.5"
                                    style={{ backgroundColor: pillarMeta.hex }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span
                                  className={`block w-full md:w-auto text-xs sm:text-[13px] font-semibold whitespace-normal break-words leading-snug min-w-0 flex-1 ${
                                    isDone
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-[var(--text-main)]'
                                  }`}
                                >
                                  {task.title}
                                </span>
                                {hasAnyConflict && (
                                  <span
                                    title={conflictSummary ?? 'Conflito de horário detectado'}
                                    aria-label={conflictSummary ?? 'Conflito de horário detectado'}
                                    className="hidden md:inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold text-[#B88900] dark:text-[#F9D354] bg-[#F9D354]/15 shrink-0 self-start"
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                    {!isCompact && totalCols <= 2 && <span>Conflito</span>}
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                <span className="hidden md:inline font-mono tabular-nums font-medium whitespace-nowrap">
                                  {timeRangeLabel}
                                </span>
                                <span className="hidden md:inline" aria-hidden="true">
                                  •
                                </span>
                                <span className="font-mono tabular-nums whitespace-nowrap">
                                  {formatDuration(event.durationMin)}
                                </span>
                                {!isCompact && (
                                  <>
                                    <span aria-hidden="true">•</span>
                                    <span className="whitespace-normal break-words">
                                      {pillarMeta.shortLabel}
                                    </span>
                                  </>
                                )}
                                {isEvent && (
                                  <>
                                    <span aria-hidden="true">•</span>
                                    <span className="font-semibold uppercase tracking-wide text-[10px] text-[var(--text-main)]">
                                      Evento
                                    </span>
                                  </>
                                )}
                                {isTodayPriority && (
                                  <>
                                    <span aria-hidden="true">•</span>
                                    <span className="font-semibold text-[10px] text-[var(--accent)]">
                                      Top 3
                                    </span>
                                  </>
                                )}
                                {recSummary && (
                                  <>
                                    <span aria-hidden="true">•</span>
                                    <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)]">
                                      ↻ {recSummary}
                                    </span>
                                  </>
                                )}
                              </div>
                            </button>
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>

                {/* Live "Now" Dynamic Accent Line (z-30, strictly when selectedDate === today) */}
                {nowIndicatorVisible && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 z-30 flex items-center"
                    style={{ top: `${nowTopPx}px`, transform: 'translateY(-50%)' }}
                  >
                    <span
                      className="h-2.5 w-2.5 -ml-[5px] rounded-full bg-[var(--accent)] shrink-0"
                      style={{ boxShadow: '0 0 10px var(--accent)' }}
                    />
                    <div className="h-[1.5px] flex-1 bg-[var(--accent)]" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Reschedule / Unschedule Sheet */}
      <ResponsiveSheet
        open={inspectingTask !== null}
        onClose={() => setInspectingTaskId(null)}
        title="Ajustar Horário na Timeline"
        subtitle={inspectingTask ? inspectingTask.title : undefined}
        maxWidthClass="md:max-w-md"
        footer={
          inspectingTask ? (
            <>
              <button
                type="button"
                onClick={() => handleUnscheduleTask(inspectingTask)}
                className="mr-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/12 transition-colors shrink-0 cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Remover horário</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectingTaskId(null)}
                className="inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="timeline-reschedule-form"
                className="inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
              >
                Salvar
              </button>
            </>
          ) : undefined
        }
      >
        {inspectingTask && (
          <form id="timeline-reschedule-form" onSubmit={handleSaveInspector} className="space-y-4">
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3 flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                  {inspectingTask.title}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <PillarBadge pillar={inspectingTask.pillar} compact />
                  <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                    {formatTimeRange(inspectorStartTime, inspectorDuration)}
                  </span>
                </div>
              </div>
              {inspectingTask.itemType !== 'event' &&
                !isTaskCompletedOnDate(inspectingTask, activeDateKey) && (
                <button
                  type="button"
                  onClick={() => {
                    const id = inspectingTask.id;
                    setInspectingTaskId(null);
                    openFocusMode(id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity shrink-0 self-start"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>Focar</span>
                </button>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="inspector-start-time">Horário de início</FieldLabel>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => nudgeInspectorTime(-30)}
                  aria-label="Voltar 30 minutos"
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-input bg-secondary px-2.5 text-xs font-medium text-foreground hover:border-primary/50 transition-colors tabular-nums shrink-0"
                >
                  <Minus className="h-3 w-3" />
                  <span>30m</span>
                </button>
                <TactileInput
                  id="inspector-start-time"
                  type="time"
                  required
                  value={inspectorStartTime}
                  onChange={(e) => setInspectorStartTime(e.target.value)}
                  className="tabular-nums text-center"
                />
                <button
                  type="button"
                  onClick={() => nudgeInspectorTime(30)}
                  aria-label="Avançar 30 minutos"
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-input bg-secondary px-2.5 text-xs font-medium text-foreground hover:border-primary/50 transition-colors tabular-nums shrink-0"
                >
                  <Plus className="h-3 w-3" />
                  <span>30m</span>
                </button>
              </div>
            </div>

            <div>
              <FieldLabel>Duração na grade</FieldLabel>
              <DurationSelector value={inspectorDuration} onChange={setInspectorDuration} />
            </div>

            {inspectorConflicts.length > 0 && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border px-3 py-2.5 space-y-2 animate-fade-in"
                style={{
                  backgroundColor: 'rgba(249, 211, 84, 0.12)',
                  borderColor: 'rgba(249, 211, 84, 0.35)',
                }}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#B88900] dark:text-[#F9D354] shrink-0 mt-0.5" />
                  <p className="text-xs font-semibold text-[#7A5900] dark:text-[#F9D354] leading-snug">
                    Conflito com:{' '}
                    <span className="font-bold">{inspectorConflicts[0].title}</span>{' '}
                    <span className="tabular-nums font-medium">
                      ({inspectorConflicts[0].startTime} – {inspectorConflicts[0].endTime})
                    </span>
                    {inspectorConflicts.length > 1 && ` e +${inspectorConflicts.length - 1}`}.
                  </p>
                </div>
                <div className="pl-6">
                  <button
                    type="button"
                    onClick={handleInspectorNextFreeSlot}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#F9D354]/50 bg-[#F9D354]/20 hover:bg-[#F9D354]/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#664A00] dark:text-[#F9D354] transition-colors"
                  >
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>Mover para próximo horário livre</span>
                  </button>
                </div>
              </div>
            )}

            {inspectorConflicts.length === 0 && inspectorAlignedBlocks.length > 0 && (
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
                  <span className="font-semibold">{inspectorAlignedBlocks[0].block.title}</span>{' '}
                  <span className="tabular-nums opacity-80">
                    ({inspectorAlignedBlocks[0].startTime} – {inspectorAlignedBlocks[0].endTime})
                  </span>
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const target = inspectingTask;
                setInspectingTaskId(null);
                onEditTaskFull(target);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 py-2.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Editar título, subtarefas, pilar ou recorrência</span>
            </button>
          </form>
        )}
      </ResponsiveSheet>
    </div>
  );
};
