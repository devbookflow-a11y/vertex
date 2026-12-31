import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Flame,
  ListChecks,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  PillarId,
  Task,
  TaskItemType,
  addDaysToDateKey,
  doesTaskOccurOnDate,
  formatDuration,
  getHolidaysOnDate,
  getResolvedPillarMeta,
  getTodayDateKey,
  getWeekDateKeys,
  isHabitScheduledOnDay,
  isRoutineFlowScheduledOnDay,
  isTaskCompletedOnDate,
  isTaskTop3ForDate,
  isTimeBlockActiveOnDate,
  parseDateKey,
  parseTimeToMinutes,
} from '../../types/planner';
import { DailyWellbeingCard } from '../DailyWellbeingCard';
import { PillarBadge } from '../PillarBadge';
import { TaskEditModal } from '../TaskEditModal';
import { TodaySelfCareLifestyleRow } from '../TodaySelfCareLifestyleRow';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  DurationSelector,
  FieldLabel,
  PillarSelector,
  TactileInput,
} from '../ui/TactileFormControls';

interface TodayTabProps {
  selectedDate?: string;
  navigationBar?: React.ReactNode;
}

type ChartMode = 'bars' | 'area';
type PomodoroPreset = 25 | 50;

const IMPACT_LABELS: Record<Task['impact'], string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

const WEEKDAY_SHORT_MON_FIRST = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;
const WEEKDAY_SINGLE_MON_FIRST = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] as const;
const GAUGE_SEGMENTS = 22;

function getDynamicGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function formatLongDatePT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const formatted = date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortDayLabel(dateKey: string): string {
  const dow = parseDateKey(dateKey).getDay();
  const labels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return labels[dow] ?? '';
}

function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playPomodoroChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.52);
  } catch {
    // Ignore audio context restrictions
  }
}

function buildSmoothSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

function getPillarTagStyle(hex: string, isDark: boolean) {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return {
      hex,
      bg: 'var(--accent-tint)',
      border: 'var(--card-border)',
      text: 'var(--text-main)',
    };
  }
  const { r, g, b } = rgb;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const textRgb = isDark
    ? (() => {
        const lift = luminance < 0.48 ? 0.24 : 0.06;
        return {
          r: Math.round(r + (255 - r) * lift),
          g: Math.round(g + (255 - g) * lift),
          b: Math.round(b + (255 - b) * lift),
        };
      })()
    : (() => {
        const darken = luminance > 0.65 ? 0.48 : luminance > 0.48 ? 0.34 : 0.18;
        return {
          r: Math.round(r * (1 - darken)),
          g: Math.round(g * (1 - darken)),
          b: Math.round(b * (1 - darken)),
        };
      })();

  return {
    hex,
    bg: `rgba(${r}, ${g}, ${b}, ${isDark ? 0.15 : 0.13})`,
    border: `rgba(${r}, ${g}, ${b}, ${isDark ? 0.28 : 0.26})`,
    text: `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`,
  };
}

export const TodayTab: React.FC<TodayTabProps> = ({ selectedDate, navigationBar }) => {
  const {
    state,
    top3Slots,
    toggleTaskCompleted,
    toggleTaskSubtask,
    promoteTaskToToday,
    promoteProjectNextActionToToday,
    addTask,
    openFocusMode,
    setHolidaysManagerOpen,
    navigateTo,
    showToast,
  } = usePlanner();

  const isDarkTheme = state.settings.theme === 'dark';
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Record<string, boolean>>({});
  const toggleSubtaskPanel = (taskId: string) => {
    setExpandedSubtaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const todayKey = getTodayDateKey();
  const activeDateKey = selectedDate || todayKey;
  const activeDateObj = useMemo(() => parseDateKey(activeDateKey), [activeDateKey]);
  const activeDow = activeDateObj.getDay() as DayOfWeekIndex;

  // Interactive Focus Timer (Pomodoro) state
  const initialPreset: PomodoroPreset = state.settings.defaultFocusMinutes === 50 ? 50 : 25;
  const [timerPreset, setTimerPreset] = useState<PomodoroPreset>(initialPreset);
  const [secondsLeft, setSecondsLeft] = useState<number>(initialPreset * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const chimeEnabledRef = useRef<boolean>(state.settings.pomodoroSoundEnabled !== false);
  chimeEnabledRef.current = state.settings.pomodoroSoundEnabled !== false;

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          setTimerFinished(true);
          if (chimeEnabledRef.current) {
            playPomodoroChime();
          }
          showToast('Ciclo de foco concluído!', 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, showToast]);

  const handleSelectPreset = (preset: PomodoroPreset) => {
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerPreset(preset);
    setSecondsLeft(preset * 60);
  };

  const handleToggleTimer = () => {
    if (secondsLeft <= 0) {
      setSecondsLeft(timerPreset * 60);
      setTimerFinished(false);
      setTimerRunning(true);
      return;
    }
    setTimerFinished(false);
    setTimerRunning((r) => !r);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setTimerFinished(false);
    setSecondsLeft(timerPreset * 60);
  };

  const timerStatusLabel = timerFinished
    ? 'Ciclo concluído!'
    : timerRunning
      ? 'Em foco...'
      : secondsLeft < timerPreset * 60
        ? 'Pausado'
        : 'Pomodoro pronto';

  // Chart switcher state
  const [chartMode, setChartMode] = useState<ChartMode>('bars');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);

  // Top 3 Slot Picker Sheet & Task Edit Modal state
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [quickNewTitle, setQuickNewTitle] = useState('');
  const [quickNewPillar, setQuickNewPillar] = useState<PillarId>('focus');
  const [quickNewDuration, setQuickNewDuration] = useState<number>(30);
  const [quickNewUrl, setQuickNewUrl] = useState('');
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskModalDefaultType, setTaskModalDefaultType] = useState<TaskItemType>('task');

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setTaskModalDefaultType(task.itemType === 'event' ? 'event' : 'task');
    setTaskModalOpen(true);
  };

  // --- GREETING & USER NAME ---
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    const rawName = (
      state.userProfile.displayName ||
      state.userProfile.name ||
      state.settings.userName ||
      ''
    ).trim();
    const firstName = rawName ? rawName.split(/\s+/)[0] : '';
    const base = getDynamicGreeting(hour);
    return firstName && firstName.toLowerCase() !== 'usuário' ? `${base}, ${firstName}` : base;
  }, [state.userProfile.displayName, state.userProfile.name, state.settings.userName]);

  const formattedDateLabel = useMemo(() => formatLongDatePT(activeDateKey), [activeDateKey]);

  // --- REAL DATA COMPUTATIONS FOR ACTIVE DATE ---
  const todayHolidays = useMemo(
    () => getHolidaysOnDate(state.holidays, activeDateKey),
    [state.holidays, activeDateKey]
  );

  const todayEvents = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !t.archived &&
          t.itemType === 'event' &&
          doesTaskOccurOnDate(t, activeDateKey)
      ),
    [state.tasks, activeDateKey]
  );

  const activeTimeBlocksToday = useMemo(
    () =>
      state.timeBlocks
        .filter((b) => isTimeBlockActiveOnDate(b, activeDateKey, state.holidays))
        .sort((a, b) => a.order - b.order),
    [state.timeBlocks, activeDateKey, state.holidays]
  );

  const activeFixedBlocksCount = useMemo(
    () => activeTimeBlocksToday.filter((b) => b.type === 'fixed').length,
    [activeTimeBlocksToday]
  );

  // KPI 1: Tasks / Focus Today
  const todayTasksList = useMemo(() => {
    const seen = new Set<string>();
    const list: Task[] = [];
    for (const t of state.tasks) {
      if (t.archived || t.itemType === 'event') continue;
      const isForDay =
        isTaskTop3ForDate(t, activeDateKey) ||
        doesTaskOccurOnDate(t, activeDateKey) ||
        (!t.dueDate && t.plannedDay === activeDow);
      if (isForDay && !seen.has(t.id)) {
        seen.add(t.id);
        list.push(t);
      }
    }
    return list;
  }, [state.tasks, activeDateKey, activeDow]);

  const todayTasksCompletedCount = useMemo(
    () => todayTasksList.filter((t) => isTaskCompletedOnDate(t, activeDateKey)).length,
    [todayTasksList, activeDateKey]
  );

  const todayTasksPct = useMemo(
    () =>
      todayTasksList.length > 0
        ? Math.round((todayTasksCompletedCount / todayTasksList.length) * 100)
        : 0,
    [todayTasksCompletedCount, todayTasksList.length]
  );

  // KPI 2: Active Routines Today (Habits + RoutineFlows respecting daysOfWeek)
  const activeHabitsToday = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDay(h, activeDow)),
    [state.habits, activeDow]
  );

  const activeRoutineFlowsToday = useMemo(
    () =>
      state.routineFlows.filter(
        (f) => f.timeOfDay !== 'weekly' && isRoutineFlowScheduledOnDay(f, activeDow)
      ),
    [state.routineFlows, activeDow]
  );

  const routinesTodayTotal = activeHabitsToday.length + activeRoutineFlowsToday.length;
  const routinesTodayCompleted = useMemo(() => {
    const habitsDone = activeHabitsToday.filter((h) =>
      h.completedDates.includes(activeDateKey)
    ).length;
    const flowsDone = activeRoutineFlowsToday.filter(
      (f) =>
        f.lastCompletedAt === activeDateKey ||
        (f.steps.length > 0 && f.steps.every((s) => s.done))
    ).length;
    return habitsDone + flowsDone;
  }, [activeHabitsToday, activeRoutineFlowsToday, activeDateKey]);

  const routinesTodayPct = useMemo(
    () =>
      routinesTodayTotal > 0
        ? Math.round((routinesTodayCompleted / routinesTodayTotal) * 100)
        : 0,
    [routinesTodayCompleted, routinesTodayTotal]
  );

  // --- CURRENT WEEK (MON..SUN) METRICS: WEEKLY SCORE, HEATMAP & INSIGHT ---
  const currentWeekKeys = useMemo(
    () => getWeekDateKeys(activeDateKey, 'monday').map((slot) => slot.dateKey),
    [activeDateKey]
  );

  const weeklyBreakdown = useMemo(() => {
    let tasksTotal = 0;
    let tasksDone = 0;
    let routinesTotal = 0;
    let routinesDone = 0;
    let blocksTotal = 0;
    let blocksDone = 0;

    const perDayCompleted: { dateKey: string; label: string; count: number }[] = [];

    for (const dKey of currentWeekKeys) {
      const dow = parseDateKey(dKey).getDay() as DayOfWeekIndex;
      const isFutureDay = dKey > todayKey;

      const dayTasks = state.tasks.filter((t) => {
        if (t.archived || t.itemType === 'event') return false;
        return (
          isTaskTop3ForDate(t, dKey) ||
          doesTaskOccurOnDate(t, dKey) ||
          (!t.dueDate && t.plannedDay === dow)
        );
      });
      const dayTasksDone = dayTasks.filter((t) => isTaskCompletedOnDate(t, dKey)).length;

      const dayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, dow));
      const dayHabitsDone = dayHabits.filter((h) => h.completedDates.includes(dKey)).length;

      const dayBlocks = state.timeBlocks.filter((b) =>
        isTimeBlockActiveOnDate(b, dKey, state.holidays)
      );
      const dayBlocksDone = dayBlocks.filter((b) => (b.completedDates ?? []).includes(dKey)).length;

      // Count totals up to today (or include tasks already completed on future days)
      if (!isFutureDay) {
        tasksTotal += dayTasks.length;
        routinesTotal += dayHabits.length;
        blocksTotal += dayBlocks.length;
      } else {
        tasksTotal += dayTasksDone;
        routinesTotal += dayHabitsDone;
        blocksTotal += dayBlocksDone;
      }

      tasksDone += dayTasksDone;
      routinesDone += dayHabitsDone;
      blocksDone += dayBlocksDone;

      perDayCompleted.push({
        dateKey: dKey,
        label: DAYS_OF_WEEK.find((d) => d.id === dow)?.full ?? formatShortDayLabel(dKey),
        count: dayTasksDone + dayHabitsDone + dayBlocksDone,
      });
    }

    const combinedTotal = tasksTotal + routinesTotal + blocksTotal;
    const combinedDone = tasksDone + routinesDone + blocksDone;
    const scorePct =
      combinedTotal > 0 ? Math.min(100, Math.round((combinedDone / combinedTotal) * 100)) : 0;

    const bestDay = perDayCompleted.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      perDayCompleted[0] ?? { dateKey: activeDateKey, label: 'Hoje', count: 0 }
    );

    return {
      tasksTotal,
      tasksDone,
      routinesTotal,
      routinesDone,
      blocksTotal,
      blocksDone,
      combinedTotal,
      combinedDone,
      scorePct,
      bestDay,
    };
  }, [currentWeekKeys, todayKey, state.tasks, state.habits, state.timeBlocks, state.holidays, activeDateKey]);

  // --- ROW 2A: LAST 7 DAYS CHART SERIES (BARRAS MIRRORED & ÁREA) ---
  const last7DaysSeries = useMemo(() => {
    const days: {
      dateKey: string;
      shortLabel: string;
      done: number;
      pending: number;
      rate: number;
      isToday: boolean;
    }[] = [];

    for (let offset = -6; offset <= 0; offset++) {
      const dKey = addDaysToDateKey(activeDateKey, offset);
      const dow = parseDateKey(dKey).getDay() as DayOfWeekIndex;

      const dayTasks = state.tasks.filter((t) => {
        if (t.archived || t.itemType === 'event') return false;
        return (
          isTaskTop3ForDate(t, dKey) ||
          doesTaskOccurOnDate(t, dKey) ||
          (!t.dueDate && t.plannedDay === dow)
        );
      });
      const dayTasksDone = dayTasks.filter((t) => isTaskCompletedOnDate(t, dKey)).length;

      const dayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, dow));
      const dayHabitsDone = dayHabits.filter((h) => h.completedDates.includes(dKey)).length;

      const dayBlocks = state.timeBlocks.filter((b) =>
        isTimeBlockActiveOnDate(b, dKey, state.holidays)
      );
      const dayBlocksDone = dayBlocks.filter((b) => (b.completedDates ?? []).includes(dKey)).length;

      const done = dayTasksDone + dayHabitsDone + dayBlocksDone;
      const total = dayTasks.length + dayHabits.length + dayBlocks.length;
      const pending = Math.max(0, total - done);
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;

      days.push({
        dateKey: dKey,
        shortLabel: formatShortDayLabel(dKey),
        done,
        pending,
        rate,
        isToday: dKey === activeDateKey,
      });
    }

    return days;
  }, [activeDateKey, state.tasks, state.habits, state.timeBlocks, state.holidays]);

  const chartStats = useMemo(() => {
    const maxDone = Math.max(1, ...last7DaysSeries.map((d) => d.done));
    const maxPending = Math.max(1, ...last7DaysSeries.map((d) => d.pending));
    const totalDone7d = last7DaysSeries.reduce((s, d) => s + d.done, 0);
    const avgRate7d = Math.round(
      last7DaysSeries.reduce((s, d) => s + d.rate, 0) / Math.max(1, last7DaysSeries.length)
    );
    return { maxDone, maxPending, totalDone7d, avgRate7d };
  }, [last7DaysSeries]);

  // --- ROW 2B: WEEKLY HEATMAP (Manhã / Tarde / Noite × Seg..Dom) ---
  const weeklyHeatmap = useMemo(() => {
    const periods = [
      { id: 'morning' as const, label: 'Manhã' },
      { id: 'afternoon' as const, label: 'Tarde' },
      { id: 'evening' as const, label: 'Noite' },
    ];

    const matrix: Record<'morning' | 'afternoon' | 'evening', number[]> = {
      morning: [0, 0, 0, 0, 0, 0, 0],
      afternoon: [0, 0, 0, 0, 0, 0, 0],
      evening: [0, 0, 0, 0, 0, 0, 0],
    };

    currentWeekKeys.forEach((dKey, colIdx) => {
      const dow = parseDateKey(dKey).getDay() as DayOfWeekIndex;

      // Time blocks active on dKey
      const blocks = state.timeBlocks.filter((b) =>
        isTimeBlockActiveOnDate(b, dKey, state.holidays)
      );
      for (const b of blocks) {
        const mins = parseTimeToMinutes(b.startTime) ?? 9 * 60;
        const weight = (b.completedDates ?? []).includes(dKey) ? 2 : 1;
        if (mins < 12 * 60) matrix.morning[colIdx] += weight;
        else if (mins < 18 * 60) matrix.afternoon[colIdx] += weight;
        else matrix.evening[colIdx] += weight;
      }

      // Timed tasks/events on dKey
      for (const t of state.tasks) {
        if (t.archived || !t.startTime) continue;
        if (!doesTaskOccurOnDate(t, dKey) && !isTaskTop3ForDate(t, dKey)) continue;
        const mins = parseTimeToMinutes(t.startTime);
        if (mins === null) continue;
        const weight = isTaskCompletedOnDate(t, dKey) ? 2 : 1;
        if (mins < 12 * 60) matrix.morning[colIdx] += weight;
        else if (mins < 18 * 60) matrix.afternoon[colIdx] += weight;
        else matrix.evening[colIdx] += weight;
      }

      // Routine flows scheduled on dow
      for (const f of state.routineFlows) {
        if (f.timeOfDay === 'weekly' || !isRoutineFlowScheduledOnDay(f, dow)) continue;
        const weight = f.lastCompletedAt === dKey ? 2 : 1;
        matrix[f.timeOfDay][colIdx] += weight;
      }
    });

    const morningSum = matrix.morning.reduce((a, b) => a + b, 0);
    const afternoonSum = matrix.afternoon.reduce((a, b) => a + b, 0);
    const eveningSum = matrix.evening.reduce((a, b) => a + b, 0);
    const grandTotal = morningSum + afternoonSum + eveningSum;
    const maxCell = Math.max(
      1,
      ...matrix.morning,
      ...matrix.afternoon,
      ...matrix.evening
    );

    const pcts = {
      morning: grandTotal > 0 ? Math.round((morningSum / grandTotal) * 100) : 0,
      afternoon: grandTotal > 0 ? Math.round((afternoonSum / grandTotal) * 100) : 0,
      evening: grandTotal > 0 ? Math.round((eveningSum / grandTotal) * 100) : 0,
    };

    return { periods, matrix, maxCell, pcts };
  }, [currentWeekKeys, state.timeBlocks, state.holidays, state.tasks, state.routineFlows]);

  // --- ROW 2C: VERTEX INSIGHT (DYNAMIC FROM REAL DATA) ---
  const vertexInsight = useMemo(() => {
    const filledTop3 = top3Slots.filter(Boolean).length;
    const doneTop3 = top3Slots.filter((t) => Boolean(t && isTaskCompletedOnDate(t, activeDateKey))).length;
    const routineRate =
      weeklyBreakdown.routinesTotal > 0
        ? Math.round((weeklyBreakdown.routinesDone / weeklyBreakdown.routinesTotal) * 100)
        : routinesTodayPct;

    if (doneTop3 === 3 && filledTop3 === 3) {
      return {
        headline: 'Top 3 do dia concluído',
        body: `Você finalizou todas as prioridades de hoje. Seu melhor ritmo na semana foi ${weeklyBreakdown.bestDay.label}, mantendo a meta semanal em ${weeklyBreakdown.scorePct}%.`,
      };
    }

    if (weeklyBreakdown.bestDay.count >= 3 && weeklyBreakdown.scorePct >= 60) {
      return {
        headline: `${weeklyBreakdown.bestDay.label} lidera sua semana`,
        body: `Foram ${weeklyBreakdown.bestDay.count} entregas nesse dia e ${routineRate}% de constância nas rotinas. Proteja seu próximo bloco de foco para sustentar o ritmo.`,
      };
    }

    if (routinesTodayTotal > 0 && routinesTodayCompleted < routinesTodayTotal) {
      const remaining = routinesTodayTotal - routinesTodayCompleted;
      return {
        headline: `${remaining} ${remaining === 1 ? 'rotina pendente' : 'rotinas pendentes'} hoje`,
        body: `Suas rotinas estão em ${routinesTodayPct}% hoje. Fechar pequenos hábitos de manhã ou à noite eleva diretamente seu score semanal (${weeklyBreakdown.scorePct}%).`,
      };
    }

    if (filledTop3 < 3) {
      return {
        headline: 'Defina seu Top 3 de hoje',
        body: `Você tem ${3 - filledTop3} ${3 - filledTop3 === 1 ? 'slot livre' : 'slots livres'} de foco. Escolher 3 prioridades claras reduz dispersão e acelera sua entrega semanal.`,
      };
    }

    return {
      headline: 'Ritmo constante em construção',
      body: `Você soma ${weeklyBreakdown.combinedDone} entregas concluídas nesta semana (${weeklyBreakdown.scorePct}%). Use o timer de foco para avançar na próxima tarefa prioritária.`,
    };
  }, [
    top3Slots,
    activeDateKey,
    weeklyBreakdown,
    routinesTodayPct,
    routinesTodayTotal,
    routinesTodayCompleted,
  ]);

  // --- ROW 3A: STATUS MATRIX (REAL PERIOD TASKS & GOAL MILESTONES) ---
  const statusMatrix = useMemo(() => {
    type CellStatus = 'done' | 'in_progress' | 'queued';
    const items: { id: string; label: string; status: CellStatus }[] = [];

    for (const t of state.tasks) {
      if (t.archived || t.itemType === 'event') continue;
      const done = isTaskCompletedOnDate(t, activeDateKey);
      const hasSubProgress = Boolean(t.subtasks && t.subtasks.some((s) => s.done));
      const inProgress =
        !done &&
        (isTaskTop3ForDate(t, activeDateKey) || (t.focusedMinutes ?? 0) > 0 || hasSubProgress);

      items.push({
        id: `t_${t.id}`,
        label: `${t.title} (${done ? 'Feito' : inProgress ? 'Em curso' : 'Fila'})`,
        status: done ? 'done' : inProgress ? 'in_progress' : 'queued',
      });
    }

    for (const g of state.goals) {
      for (const m of g.milestones) {
        items.push({
          id: `gm_${g.id}_${m.id}`,
          label: `Meta · ${m.title} (${m.done ? 'Feito' : 'Fila'})`,
          status: m.done ? 'done' : 'queued',
        });
      }
    }

    // Order done -> in_progress -> queued for a crisp visual progress matrix
    const orderRank: Record<CellStatus, number> = { done: 0, in_progress: 1, queued: 2 };
    items.sort((a, b) => orderRank[a.status] - orderRank[b.status]);

    const doneCount = items.filter((i) => i.status === 'done').length;
    const inProgressCount = items.filter((i) => i.status === 'in_progress').length;
    const queuedCount = items.filter((i) => i.status === 'queued').length;

    const displayed = items.slice(0, 40);
    return {
      items: displayed,
      total: items.length,
      doneCount,
      inProgressCount,
      queuedCount,
    };
  }, [state.tasks, state.goals, activeDateKey]);

  // --- ROW 3B: FOCO DO DIA / TOP 3 ---
  const filledTop3Tasks = useMemo(
    () => top3Slots.filter((t): t is Task => Boolean(t)),
    [top3Slots]
  );
  const doneTop3Count = useMemo(
    () => filledTop3Tasks.filter((t) => isTaskCompletedOnDate(t, activeDateKey)).length,
    [filledTop3Tasks, activeDateKey]
  );
  const firstEmptySlotIdx = useMemo(() => top3Slots.findIndex((s) => !s), [top3Slots]);

  // Show Top 3 tasks first; if fewer than 3, also surface up to (3 - filledTop3) real scheduled tasks for today
  const extraTodayTasks = useMemo(() => {
    const topIds = new Set(filledTop3Tasks.map((t) => t.id));
    return todayTasksList
      .filter((t) => !topIds.has(t.id))
      .slice(0, Math.max(0, 4 - filledTop3Tasks.length));
  }, [todayTasksList, filledTop3Tasks]);

  const weeklyCandidates = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !t.archived &&
          !isTaskCompletedOnDate(t, activeDateKey) &&
          t.itemType !== 'event' &&
          !isTaskTop3ForDate(t, activeDateKey)
      ),
    [state.tasks, activeDateKey]
  );

  const activeFocusProjects = useMemo(
    () => state.projects.filter((p) => p.status === 'focus' && p.nextAction.trim().length > 0),
    [state.projects]
  );

  const handleCreateDirectPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNewTitle.trim() || pickerSlot === null) return;
    const res = addTask({
      title: quickNewTitle.trim(),
      pillar: quickNewPillar,
      durationMinutes: quickNewDuration,
      plannedDay: activeDow,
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

  // --- SVG GEOMETRY FOR AREA CHART ---
  const areaChartPoints = useMemo(() => {
    const width = 420;
    const padX = 28;
    const topY = 18;
    const bottomY = 132;
    const usableW = width - padX * 2;
    const usableH = bottomY - topY;
    return last7DaysSeries.map((d, idx) => {
      const x = padX + (idx / Math.max(1, last7DaysSeries.length - 1)) * usableW;
      const y = bottomY - (d.rate / 100) * usableH;
      return { x, y, ...d };
    });
  }, [last7DaysSeries]);

  const areaLinePath = useMemo(() => buildSmoothSvgPath(areaChartPoints), [areaChartPoints]);
  const areaFillPath = useMemo(() => {
    if (areaChartPoints.length === 0) return '';
    const first = areaChartPoints[0];
    const last = areaChartPoints[areaChartPoints.length - 1];
    return `${areaLinePath} L ${last.x.toFixed(1)} 136 L ${first.x.toFixed(1)} 136 Z`;
  }, [areaChartPoints, areaLinePath]);

  // --- SVG GEOMETRY FOR SEMICIRCULAR 22-DASH GAUGE ---
  const gaugeDashes = useMemo(() => {
    const cx = 110;
    const cy = 108;
    const rInner = 74;
    const rOuter = 92;
    const filledCount = Math.round((weeklyBreakdown.scorePct / 100) * GAUGE_SEGMENTS);

    return Array.from({ length: GAUGE_SEGMENTS }, (_, i) => {
      // Sweep from 180deg (left) to 0deg (right)
      const angleDeg = 180 - (i / (GAUGE_SEGMENTS - 1)) * 180;
      const rad = (angleDeg * Math.PI) / 180;
      const x1 = cx + rInner * Math.cos(rad);
      const y1 = cy - rInner * Math.sin(rad);
      const x2 = cx + rOuter * Math.cos(rad);
      const y2 = cy - rOuter * Math.sin(rad);
      return {
        index: i,
        x1,
        y1,
        x2,
        y2,
        filled: i < filledCount,
      };
    });
  }, [weeklyBreakdown.scorePct]);

  const gaugeCaption =
    weeklyBreakdown.scorePct >= 80
      ? 'Excelente ritmo'
      : weeklyBreakdown.scorePct >= 50
        ? 'Constância ativa'
        : weeklyBreakdown.scorePct > 0
          ? 'Em aquecimento'
          : 'Pronto para iniciar';

  const daySummaryText = useMemo(() => {
    const parts: string[] = [];
    if (todayEvents.length > 0) {
      parts.push(
        `${todayEvents.length} ${todayEvents.length === 1 ? 'compromisso' : 'compromissos'}`
      );
    }
    if (activeTimeBlocksToday.length > 0) {
      parts.push(
        `${activeTimeBlocksToday.length} ${activeTimeBlocksToday.length === 1 ? 'bloco ativo' : 'blocos ativos'}`
      );
    }
    if (parts.length === 0) {
      return 'Agenda livre para foco profundo hoje';
    }
    return `${parts.join(' e ')} hoje`;
  }, [todayEvents.length, activeTimeBlocksToday.length]);

  const activeHoveredDay =
    hoveredChartIdx !== null ? last7DaysSeries[hoveredChartIdx] ?? null : null;

  return (
    <div className="space-y-5">
      {/* =========================================================
          1. GREETING ROW (Cabeçalho da Página)
         ========================================================= */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            VERTEX OS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[var(--text-main)] leading-tight whitespace-normal break-words">
            {greetingText}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[var(--text-muted)]">
            <span>{formattedDateLabel}</span>
            <span aria-hidden="true" className="opacity-50">
              •
            </span>
            <span>{daySummaryText}</span>
            {todayHolidays.length > 0 && (
              <>
                <span aria-hidden="true" className="opacity-50">
                  •
                </span>
                <button
                  type="button"
                  onClick={() => setHolidaysManagerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-500 dark:text-[#F9D354] hover:bg-amber-400/20 transition-colors"
                >
                  <Calendar className="h-3 w-3 shrink-0" />
                  <span>{todayHolidays[0].name}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: .bento pill with pulsing green dot */}
        <button
          type="button"
          onClick={() => navigateTo('planning', 'week')}
          className="bento bento-interactive self-start sm:self-end inline-flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-[var(--text-main)] shrink-0"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span
              className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
              style={{ backgroundColor: 'var(--lime)' }}
            />
            <span
              className="relative inline-flex rounded-full h-2 w-2"
              style={{ backgroundColor: 'var(--lime)' }}
            />
          </span>
          <span className="whitespace-nowrap">
            Meta semanal em{' '}
            <strong className="font-mono font-semibold tabular-nums">
              {weeklyBreakdown.scorePct}%
            </strong>
          </span>
        </button>
      </header>

      {navigationBar}

      {/* =========================================================
          2. ROW 1 — 3 REAL KPIs + INTERACTIVE FOCUS TIMER
         ========================================================= */}
      <section
        aria-label="Indicadores do dia e timer de foco"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* KPI 1: Tarefas / Foco de Hoje */}
        <button
          type="button"
          onClick={() =>
            firstEmptySlotIdx !== -1
              ? setPickerSlot(firstEmptySlotIdx)
              : navigateTo('planning', 'week')
          }
          className="bento bento-interactive rounded-2xl p-5 flex flex-col justify-between gap-3 text-left group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Tarefas / Foco Hoje
            </span>
            <Target className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
              {todayTasksCompletedCount}
              <span className="text-lg font-normal text-[var(--text-muted)]">
                /{todayTasksList.length}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 w-full">
            <span
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--success-soft)',
                color: 'var(--lime)',
              }}
            >
              {todayTasksList.length > 0 ? `${todayTasksPct}% concluído` : 'Dia livre'}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              Top 3: {doneTop3Count}/3
            </span>
          </div>
        </button>

        {/* KPI 2: Rotinas Ativas Hoje */}
        <button
          type="button"
          onClick={() => navigateTo('habits')}
          className="bento bento-interactive rounded-2xl p-5 flex flex-col justify-between gap-3 text-left group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Rotinas Ativas Hoje
            </span>
            <Flame className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
              {routinesTodayCompleted}
              <span className="text-lg font-normal text-[var(--text-muted)]">
                /{routinesTodayTotal}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 w-full">
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-tint)] px-2 py-0.5 text-[11px] font-mono font-semibold text-[var(--accent)] tabular-nums">
              {routinesTodayTotal > 0 ? `${routinesTodayPct}% feito` : 'Nenhuma hoje'}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] group-hover:text-[var(--text-main)] transition-colors">
              <span>Rotinas</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </button>

        {/* KPI 3: Agenda / Blocos Fixos */}
        <button
          type="button"
          onClick={() => navigateTo('planning', 'day')}
          className="bento bento-interactive rounded-2xl p-5 flex flex-col justify-between gap-3 text-left group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Agenda & Blocos Fixos
            </span>
            <CalendarClock className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
              {activeTimeBlocksToday.length + todayEvents.length}
            </span>
            <span className="text-xs text-[var(--text-muted)]">ativos hoje</span>
          </div>

          <div className="flex items-center justify-between gap-2 w-full text-[11px] text-[var(--text-muted)]">
            <span className="font-mono tabular-nums">
              {activeFixedBlocksCount} fixos · {todayEvents.length} eventos
            </span>
            <span className="inline-flex items-center gap-0.5 group-hover:text-[var(--text-main)] transition-colors">
              <span>24h</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </button>

        {/* Card 4: Interactive Focus Timer (Pomodoro) */}
        <div className="bento rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">Timer de Foco</span>
            <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-0.5 border border-[var(--card-border)]">
              {([25, 50] as const).map((preset) => {
                const active = timerPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-mono font-medium transition-colors ${
                      active
                        ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {preset}m
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-2xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
                {formatTimerClock(secondsLeft)}
              </div>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{timerStatusLabel}</p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleResetTimer}
                aria-label="Reiniciar timer de foco"
                title="Reiniciar"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleToggleTimer}
                aria-label={timerRunning ? 'Pausar timer de foco' : 'Iniciar timer de foco'}
                title={timerRunning ? 'Pausar' : 'Iniciar foco'}
                style={{
                  backgroundColor: 'var(--accent)',
                  boxShadow: '0 0 18px var(--accent-glow)',
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:opacity-95 active:scale-95 transition-all"
              >
                {timerRunning ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          3. PULSO DO DIA (Água, Sono & Humor)
         ========================================================= */}
      <DailyWellbeingCard dateKey={activeDateKey} />

      {/* =========================================================
          4. ROW 2 — SWITCHABLE CHART + HEATMAP + VERTEX INSIGHT
         ========================================================= */}
      <section
        aria-label="Produtividade, mapa de calor e insights"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Main Card (lg:col-span-6): Foco & Produtividade (Barras | Área) */}
        <div className="lg:col-span-6 bento rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)]">
                Foco & Produtividade
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {activeHoveredDay
                  ? `${activeHoveredDay.shortLabel}: ${activeHoveredDay.done} concluídos · ${activeHoveredDay.pending} pendentes (${activeHoveredDay.rate}%)`
                  : 'Últimos 7 dias · entregas concluídas vs. planejado'}
              </p>
            </div>

            {/* Pill Switcher: Barras | Área */}
            <div
              role="tablist"
              aria-label="Tipo de gráfico de produtividade"
              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-surface)] p-0.5 border border-[var(--card-border)]"
            >
              {(
                [
                  { id: 'bars', label: 'Barras' },
                  { id: 'area', label: 'Área' },
                ] as const
              ).map((opt) => {
                const active = chartMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setChartMode(opt.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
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

          {/* Pure Responsive SVG Chart */}
          <div className="w-full">
            {chartMode === 'bars' ? (
              <svg
                viewBox="0 0 420 168"
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Gráfico de barras espelhadas de entregas nos últimos 7 dias"
              >
                {/* Subtle guide lines */}
                <line
                  x1="12"
                  y1="24"
                  x2="408"
                  y2="24"
                  stroke="var(--card-border)"
                  strokeDasharray="3 4"
                />
                <line
                  x1="12"
                  y1="88"
                  x2="408"
                  y2="88"
                  stroke="var(--card-hover)"
                  strokeWidth="1"
                />
                <line
                  x1="12"
                  y1="142"
                  x2="408"
                  y2="142"
                  stroke="var(--card-border)"
                  strokeDasharray="3 4"
                />

                {last7DaysSeries.map((d, idx) => {
                  const slotW = 396 / last7DaysSeries.length;
                  const cx = 12 + slotW * idx + slotW / 2;
                  const barW = 20;
                  const upH = d.done > 0 ? Math.max(8, (d.done / chartStats.maxDone) * 64) : 3;
                  const downH =
                    d.pending > 0 ? Math.max(6, (d.pending / chartStats.maxPending) * 46) : 0;
                  const isHovered = hoveredChartIdx === idx;

                  return (
                    <g
                      key={d.dateKey}
                      onMouseEnter={() => setHoveredChartIdx(idx)}
                      onMouseLeave={() => setHoveredChartIdx(null)}
                      className="cursor-pointer"
                    >
                      {/* Invisible full-column hit target */}
                      <rect
                        x={cx - slotW / 2}
                        y={8}
                        width={slotW}
                        height={156}
                        fill="transparent"
                      />

                      {/* Positive bar (Completed — above axis) */}
                      <rect
                        x={cx - barW / 2}
                        y={88 - upH}
                        width={barW}
                        height={upH}
                        rx="5"
                        fill="var(--accent)"
                        fillOpacity={d.done === 0 ? 0.18 : d.isToday || isHovered ? 1 : 0.78}
                        style={{ transition: 'all 220ms ease' }}
                      />

                      {/* Mirrored bar (Pending — below axis) */}
                      {downH > 0 && (
                        <rect
                          x={cx - barW / 2}
                          y={91}
                          width={barW}
                          height={downH}
                          rx="5"
                          fill="var(--text-muted)"
                          fillOpacity={isHovered ? 0.42 : 0.22}
                          style={{ transition: 'all 220ms ease' }}
                        />
                      )}

                      {/* Value above bar on hover or today */}
                      {(isHovered || d.isToday) && d.done > 0 && (
                        <text
                          x={cx}
                          y={Math.max(12, 88 - upH - 6)}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="var(--font-mono)"
                          fill="var(--text-main)"
                          fontWeight="600"
                        >
                          {d.done}
                        </text>
                      )}

                      {/* Day label */}
                      <text
                        x={cx}
                        y={162}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontFamily="var(--font-mono)"
                        fill={d.isToday || isHovered ? 'var(--text-main)' : 'var(--text-muted)'}
                        fontWeight={d.isToday ? '600' : '400'}
                      >
                        {d.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg
                viewBox="0 0 420 168"
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Gráfico de área de taxa de conclusão nos últimos 7 dias"
              >
                <defs>
                  <linearGradient id="vertex-area-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal grid lines */}
                {[24, 78, 136].map((yPos) => (
                  <line
                    key={yPos}
                    x1="18"
                    y1={yPos}
                    x2="402"
                    y2={yPos}
                    stroke="var(--card-border)"
                    strokeDasharray="3 4"
                  />
                ))}

                {/* Smooth Gradient Fill */}
                <path d={areaFillPath} fill="url(#vertex-area-grad)" />

                {/* Smooth Stroke Curve */}
                <path
                  d={areaLinePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Points & Labels */}
                {areaChartPoints.map((pt, idx) => {
                  const isHovered = hoveredChartIdx === idx;
                  return (
                    <g
                      key={pt.dateKey}
                      onMouseEnter={() => setHoveredChartIdx(idx)}
                      onMouseLeave={() => setHoveredChartIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - 24}
                        y={8}
                        width={48}
                        height={156}
                        fill="transparent"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered || pt.isToday ? 4.5 : 3}
                        fill="var(--card)"
                        stroke="var(--accent)"
                        strokeWidth={isHovered || pt.isToday ? 2.5 : 2}
                      />
                      {(isHovered || pt.isToday) && (
                        <text
                          x={pt.x}
                          y={Math.max(12, pt.y - 10)}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="var(--font-mono)"
                          fill="var(--text-main)"
                          fontWeight="600"
                        >
                          {pt.rate}%
                        </text>
                      )}
                      <text
                        x={pt.x}
                        y={162}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontFamily="var(--font-mono)"
                        fill={pt.isToday || isHovered ? 'var(--text-main)' : 'var(--text-muted)'}
                        fontWeight={pt.isToday ? '600' : '400'}
                      >
                        {pt.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)] text-[11px] text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>Concluídas</span>
              </span>
              {chartMode === 'bars' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--text-muted)]/35" />
                  <span>Pendentes</span>
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {chartStats.totalDone7d} entregas · média {chartStats.avgRate7d}%
            </span>
          </div>
        </div>

        {/* Weekly Heatmap (lg:col-span-3) */}
        <div className="lg:col-span-3 bento rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)]">
              Mapa de Calor
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Carga por turno na semana
            </p>
          </div>

          <div className="space-y-2">
            {/* Day headers */}
            <div className="grid grid-cols-[46px_repeat(7,minmax(0,1fr))] gap-1.5 items-center">
              <span />
              {WEEKDAY_SINGLE_MON_FIRST.map((letter, idx) => (
                <span
                  key={`${letter}-${idx}`}
                  title={WEEKDAY_SHORT_MON_FIRST[idx]}
                  className="text-center text-[10px] font-mono text-[var(--text-muted)]"
                >
                  {letter}
                </span>
              ))}
            </div>

            {/* Period rows */}
            {weeklyHeatmap.periods.map((period) => (
              <div
                key={period.id}
                className="grid grid-cols-[46px_repeat(7,minmax(0,1fr))] gap-1.5 items-center"
              >
                <span className="text-[11px] text-[var(--text-muted)]">{period.label}</span>
                {weeklyHeatmap.matrix[period.id].map((val, colIdx) => {
                  const ratio = val / weeklyHeatmap.maxCell;
                  const opacity =
                    val === 0
                      ? 0
                      : ratio <= 0.25
                        ? 0.28
                        : ratio <= 0.5
                          ? 0.52
                          : ratio <= 0.75
                            ? 0.76
                            : 1;
                  return (
                    <div
                      key={`${period.id}-${colIdx}`}
                      title={`${WEEKDAY_SHORT_MON_FIRST[colIdx]} · ${period.label}: ${
                        val === 0 ? 'Descanso / livre' : `${val} pts de atividade`
                      }`}
                      className={`aspect-square w-full rounded-md transition-transform hover:scale-105 ${
                        val === 0 ? 'hatch-cell border border-[var(--card-border)]' : ''
                      }`}
                      style={
                        val > 0
                          ? {
                              backgroundColor: 'var(--accent)',
                              opacity,
                            }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>

          {/* Real distribution footer */}
          <div className="grid grid-cols-3 gap-1 pt-2 border-t border-[var(--card-border)] text-center">
            {(
              [
                { label: 'Manhã', val: weeklyHeatmap.pcts.morning },
                { label: 'Tarde', val: weeklyHeatmap.pcts.afternoon },
                { label: 'Noite', val: weeklyHeatmap.pcts.evening },
              ] as const
            ).map((item) => (
              <div key={item.label}>
                <p className="font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums">
                  {item.val}%
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Vertex Insight Card (lg:col-span-3) */}
        <div className="lg:col-span-3 rounded-2xl p-5 text-white insight-gradient flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/95">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>Vertex Insight</span>
            </span>

            <div className="space-y-1.5">
              <h2 className="text-base font-semibold tracking-tight text-white leading-snug whitespace-normal break-words">
                {vertexInsight.headline}
              </h2>
              <p className="text-xs text-white/78 leading-relaxed whitespace-normal break-words">
                {vertexInsight.body}
              </p>
            </div>
          </div>

          {/* 10-segment horizontal weekly progress bar */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-white/70">Progresso semanal</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {weeklyBreakdown.scorePct}%
              </span>
            </div>
            <div
              className="grid grid-cols-10 gap-1"
              role="progressbar"
              aria-valuenow={weeklyBreakdown.scorePct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso semanal"
            >
              {Array.from({ length: 10 }, (_, idx) => {
                const filled = idx < Math.round(weeklyBreakdown.scorePct / 10);
                return (
                  <span
                    key={idx}
                    className="h-2 rounded-sm transition-colors"
                    style={{
                      backgroundColor: filled ? 'var(--accent)' : 'rgba(255,255,255,0.16)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          5. ROW 3 — STATUS MATRIX + FOCO DO DIA / TOP 3 + SCORE GAUGE
         ========================================================= */}
      <section
        aria-label="Matriz de progresso, foco do dia e score semanal"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Status Matrix (lg:col-span-4) */}
        <div className="lg:col-span-4 bento rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)]">
                Matriz de Status
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Tarefas e marcos de metas ativos
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {statusMatrix.total} itens
            </span>
          </div>

          {statusMatrix.items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
              <CheckCircle2 className="h-6 w-6 text-[var(--text-muted)]/50 mb-1.5" />
              <p className="text-xs text-[var(--text-muted)]">
                Adicione tarefas ou metas para visualizar sua matriz.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-10 gap-1.5" role="list" aria-label="Matriz de status">
              {statusMatrix.items.map((cell) => (
                <div
                  key={cell.id}
                  role="listitem"
                  title={cell.label}
                  className="aspect-square w-full rounded-[4px] transition-transform hover:scale-110"
                  style={{
                    backgroundColor:
                      cell.status === 'done'
                        ? 'var(--accent)'
                        : cell.status === 'in_progress'
                          ? 'var(--accent-soft)'
                          : 'rgba(161, 161, 170, 0.22)',
                  }}
                />
              ))}
            </div>
          )}

          {/* Footer legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)] text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span>
                Feito <strong className="font-mono text-[var(--text-main)]">{statusMatrix.doneCount}</strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              />
              <span>
                Em curso{' '}
                <strong className="font-mono text-[var(--text-main)]">
                  {statusMatrix.inProgressCount}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--text-muted)]/25" />
              <span>
                Fila <strong className="font-mono text-[var(--text-main)]">{statusMatrix.queuedCount}</strong>
              </span>
            </span>
          </div>
        </div>

        {/* Foco do Dia / Top 3 (lg:col-span-4) — ZERO TRUNCATE */}
        <div className="lg:col-span-4 bento rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)]">
                Foco do Dia
              </h2>
              <span className="rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                {doneTop3Count}/3
              </span>
            </div>

            {firstEmptySlotIdx !== -1 && (
              <button
                type="button"
                onClick={() => setPickerSlot(firstEmptySlotIdx)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Prioridade</span>
              </button>
            )}
          </div>

          <div className="flex-1">
            {filledTop3Tasks.length === 0 && extraTodayTasks.length === 0 ? (
              <div className="py-6 text-center space-y-2.5">
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Nenhuma prioridade definida para hoje.
                </p>
                <button
                  type="button"
                  onClick={() => setPickerSlot(0)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Definir Top 3</span>
                </button>
              </div>
            ) : (
              <div>
                {[...filledTop3Tasks, ...extraTodayTasks].map((task) => {
                  const isDone = isTaskCompletedOnDate(task, activeDateKey);
                  const isTop3 = isTaskTop3ForDate(task, activeDateKey);
                  const pillarMeta = getResolvedPillarMeta(
                    task.pillar,
                    state.settings.customPillars
                  );
                  const pillarStyle = getPillarTagStyle(pillarMeta.hex, isDarkTheme);
                  const subtasks = task.subtasks ?? [];
                  const hasSubtasks = subtasks.length > 0;
                  const doneSubtasks = subtasks.filter((s) => s.done).length;
                  const isExpanded = Boolean(expandedSubtaskIds[task.id]);
                  const metaParts = [
                    IMPACT_LABELS[task.impact],
                    task.startTime ? task.startTime : formatDuration(task.durationMinutes),
                  ];

                  return (
                    <div
                      key={task.id}
                      className="group py-2.5 border-b border-[var(--card-border)] last:border-0"
                    >
                      <div className="flex items-stretch gap-3">
                        {/* 1. Thin vertical pillar color bar */}
                        <span
                          aria-hidden="true"
                          className="w-1 rounded-full shrink-0 self-stretch transition-opacity duration-150"
                          style={{
                            backgroundColor: pillarStyle.hex,
                            opacity: isDone ? 0.45 : 1,
                          }}
                        />

                        {/* Circular Checkbox in var(--accent) */}
                        <button
                          type="button"
                          onClick={() => toggleTaskCompleted(task.id, activeDateKey)}
                          aria-label={
                            isDone
                              ? `Desmarcar tarefa ${task.title}`
                              : `Concluir tarefa ${task.title}`
                          }
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50"
                          style={{
                            borderColor: isDone ? 'var(--accent)' : 'var(--card-hover)',
                            backgroundColor: isDone ? 'var(--accent)' : 'transparent',
                          }}
                        >
                          {isDone && <Check className="h-3 w-3 text-white stroke-[3]" />}
                        </button>

                        {/* Title & Inline Metadata — ZERO TRUNCATE */}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openEditTaskModal(task)}
                            className="w-full text-left focus-visible:outline-none"
                          >
                            <p
                              className={`whitespace-normal break-words leading-snug text-sm font-medium transition-colors ${
                                isDone
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                              }`}
                            >
                              {task.title}
                            </p>
                          </button>

                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--text-muted)] leading-snug">
                            {isTop3 && (
                              <span
                                className="font-semibold"
                                style={{ color: 'var(--accent)' }}
                              >
                                Top 3 •
                              </span>
                            )}
                            <span>{metaParts.join(' • ')}</span>

                            {/* 2. Discreet pillar tag */}
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none shrink-0"
                              style={{
                                backgroundColor: pillarStyle.bg,
                                borderColor: pillarStyle.border,
                                color: pillarStyle.text,
                              }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: pillarStyle.hex }}
                                aria-hidden="true"
                              />
                              <span>{pillarMeta.shortLabel}</span>
                            </span>

                            {/* 3. Expandable subtasks toggle */}
                            {hasSubtasks && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSubtaskPanel(task.id);
                                }}
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? 'Recolher' : 'Expandir'} subtarefas (${doneSubtasks} de ${subtasks.length} concluídas)`}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono font-medium text-[var(--text-muted)] hover:border-[var(--card-hover)] hover:text-[var(--text-main)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
                              >
                                <ListChecks
                                  className="h-3 w-3 shrink-0"
                                  style={{
                                    color:
                                      doneSubtasks === subtasks.length
                                        ? pillarStyle.hex
                                        : undefined,
                                  }}
                                />
                                <span className="tabular-nums">
                                  {doneSubtasks}/{subtasks.length}
                                </span>
                                <ChevronDown
                                  className={`h-3 w-3 shrink-0 transition-transform duration-200 ${
                                    isExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Subtle Focus Launch Action */}
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => openFocusMode(task.id)}
                            aria-label={`Iniciar modo foco em ${task.title}`}
                            title="Abrir Modo Foco"
                            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] opacity-70 hover:opacity-100 hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] transition-all self-start"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Expandable subtasks checklist */}
                      {hasSubtasks && (
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                            isExpanded
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                          aria-hidden={!isExpanded}
                        >
                          <div className="overflow-hidden">
                            <div className="mt-2 ml-4 pl-3 border-l border-[var(--card-border)] space-y-1">
                              {subtasks.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  tabIndex={isExpanded ? 0 : -1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleTaskSubtask(task.id, sub.id);
                                  }}
                                  aria-pressed={sub.done}
                                  className="w-full flex items-start gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-[var(--bg-surface)]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
                                >
                                  <span
                                    className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-all duration-150"
                                    style={{
                                      borderColor: sub.done
                                        ? pillarStyle.hex
                                        : 'var(--card-hover)',
                                      backgroundColor: sub.done
                                        ? pillarStyle.hex
                                        : 'transparent',
                                    }}
                                  >
                                    {sub.done && (
                                      <Check className="h-2.5 w-2.5 text-white stroke-[3]" />
                                    )}
                                  </span>
                                  <span
                                    className={`min-w-0 flex-1 text-xs leading-snug whitespace-normal break-words transition-colors ${
                                      sub.done
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-main)]'
                                    }`}
                                  >
                                    {sub.title}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {firstEmptySlotIdx !== -1 && filledTop3Tasks.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerSlot(firstEmptySlotIdx)}
              className="w-full rounded-xl border border-dashed border-[var(--card-border)] py-2 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            >
              + Adicionar prioridade #{firstEmptySlotIdx + 1}
            </button>
          )}
        </div>

        {/* Weekly Score Semicircular Gauge (lg:col-span-4) */}
        <div className="lg:col-span-4 bento rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)]">
                Score Semanal
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Constância consolidada da semana
              </p>
            </div>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {gaugeCaption}
            </span>
          </div>

          {/* Semicircular SVG Gauge with 22 rounded dashes */}
          <div className="relative flex items-center justify-center py-1">
            <svg
              viewBox="0 0 220 124"
              className="w-full max-w-[235px] h-auto"
              role="img"
              aria-label={`Score semanal de ${weeklyBreakdown.scorePct}%`}
            >
              {gaugeDashes.map((dash) => (
                <line
                  key={dash.index}
                  x1={dash.x1.toFixed(2)}
                  y1={dash.y1.toFixed(2)}
                  x2={dash.x2.toFixed(2)}
                  y2={dash.y2.toFixed(2)}
                  stroke={dash.filled ? 'var(--accent)' : 'var(--card-border)'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  style={{ transition: 'stroke 240ms ease' }}
                />
              ))}

              <text
                x="110"
                y="92"
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="30"
                fontWeight="600"
                fill="var(--text-main)"
              >
                {weeklyBreakdown.scorePct}%
              </text>
              <text
                x="110"
                y="112"
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-muted)"
              >
                {weeklyBreakdown.combinedDone} de {weeklyBreakdown.combinedTotal} entregas
              </text>
            </svg>
          </div>

          {/* Breakdown strip */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--card-border)] text-center">
            <div>
              <p className="font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums">
                {weeklyBreakdown.tasksDone}/{weeklyBreakdown.tasksTotal}
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">Tarefas</p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums">
                {weeklyBreakdown.routinesDone}/{weeklyBreakdown.routinesTotal}
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">Rotinas</p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums">
                {weeklyBreakdown.blocksDone}/{weeklyBreakdown.blocksTotal}
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">Blocos</p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          6. ROW 4 — RADAR DE AUTOCUIDADO & LEMBRETES DE ESTILO DE VIDA
         ========================================================= */}
      <TodaySelfCareLifestyleRow dateKey={activeDateKey} />

      {/* =========================================================
          MODALS: Top 3 Priority Picker & Task Edit Modal
         ========================================================= */}
      <ResponsiveSheet
        open={pickerSlot !== null}
        onClose={() => setPickerSlot(null)}
        title={`Definir Prioridade #${(pickerSlot ?? 0) + 1}`}
        subtitle="Escolha da semana, de um projeto em foco ou crie agora"
      >
        <div className="space-y-5">
          {/* Quick Direct Creation */}
          <form onSubmit={handleCreateDirectPriority} className="space-y-3">
            <FieldLabel>Criar prioridade diretamente no Top 3</FieldLabel>
            <TactileInput
              value={quickNewTitle}
              onChange={(e) => setQuickNewTitle(e.target.value)}
              placeholder="Ex.: Revisar entrega principal do dia"
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel>Categoria</FieldLabel>
                <PillarSelector
                  value={quickNewPillar}
                  onChange={(p) => {
                    if (p) setQuickNewPillar(p);
                  }}
                />
              </div>
              <div>
                <FieldLabel>Duração estimada</FieldLabel>
                <DurationSelector value={quickNewDuration} onChange={setQuickNewDuration} />
              </div>
            </div>
            <DeepLinkInput
              value={quickNewUrl}
              onChange={setQuickNewUrl}
              placeholder="Link de apoio (opcional)"
            />
            <button
              type="submit"
              className="w-full rounded-xl py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Adicionar ao Top 3
            </button>
          </form>

          {/* Pull from Weekly Tasks */}
          {weeklyCandidates.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[var(--card-border)]">
              <FieldLabel>Puxar de tarefas pendentes ({weeklyCandidates.length})</FieldLabel>
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {weeklyCandidates.slice(0, 12).map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      if (pickerSlot !== null) {
                        promoteTaskToToday(cand.id, pickerSlot);
                        setPickerSlot(null);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-left hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                        {cand.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <PillarBadge pillar={cand.pillar} compact />
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          {formatDuration(cand.durationMinutes)}
                        </span>
                      </div>
                    </div>
                    <Plus className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pull from Focus Projects */}
          {activeFocusProjects.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[var(--card-border)]">
              <FieldLabel>Próximo passo de projetos em foco</FieldLabel>
              <div className="space-y-1.5">
                {activeFocusProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      if (pickerSlot !== null) {
                        promoteProjectNextActionToToday(proj.id, pickerSlot);
                        setPickerSlot(null);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-left hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[var(--accent)] whitespace-normal break-words">
                        {proj.title}
                      </p>
                      <p className="text-xs text-[var(--text-main)] whitespace-normal break-words leading-snug mt-0.5">
                        {proj.nextAction}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </ResponsiveSheet>

      <TaskEditModal
        open={taskModalOpen}
        task={editingTask}
        defaultItemType={taskModalDefaultType}
        defaultDueDate={activeDateKey}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
      />
    </div>
  );
};
