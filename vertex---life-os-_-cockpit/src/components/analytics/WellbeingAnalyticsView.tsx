import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Moon,
  Smile,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DEFAULT_WATER_GOAL_ML,
  DailyWellbeing,
  WellbeingMood,
  addDaysToDateKey,
  calculateSleepDurationMinutes,
  formatSleepDuration,
  getTodayDateKey,
  parseDateKey,
} from '../../types/planner';

type WellbeingPeriod = '7d' | '30d' | 'month' | 'year';

const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

const MONTH_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const SLEEP_MIN_IDEAL = 7 * 60; // 420 min (7h)
const SLEEP_MAX_IDEAL = 9 * 60; // 540 min (9h)

interface MoodMeta {
  id: WellbeingMood;
  label: string;
  color: string;
}

const MOOD_LIST: MoodMeta[] = [
  { id: 'great', label: 'Ótimo', color: '#8FD84A' },
  { id: 'good', label: 'Bem', color: '#8057E3' },
  { id: 'neutral', label: 'Neutro', color: '#94A3B8' },
  { id: 'tired', label: 'Cansado', color: '#F59E0B' },
  { id: 'stressed', label: 'Estressado', color: '#F97316' },
];

const MOOD_MAP: Record<WellbeingMood, MoodMeta> = {
  great: MOOD_LIST[0],
  good: MOOD_LIST[1],
  neutral: MOOD_LIST[2],
  tired: MOOD_LIST[3],
  stressed: MOOD_LIST[4],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function formatMl(ml: number): string {
  return Math.round(ml).toLocaleString('pt-BR');
}

function formatLitersShort(ml: number): string {
  const liters = ml / 1000;
  return `${liters.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}L`;
}

function formatDateFullPT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const formatted = date.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatDateShortPT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

interface WaterBucket {
  id: string;
  label: string;
  fullLabel: string;
  avgMl: number;
  goalMl: number;
  loggedDays: number;
  goalHitDays: number;
  hitGoal: boolean;
}

interface SleepBucket {
  id: string;
  label: string;
  fullLabel: string;
  avgMinutes: number;
  loggedDays: number;
  inIdealDays: number;
  bedtime?: string;
  wakeTime?: string;
  avgQuality?: number;
}

export const WellbeingAnalyticsView: React.FC = () => {
  const { state, navigateTo } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const currentYear = todayDate.getFullYear();
  const currentMonth = todayDate.getMonth();

  const [period, setPeriod] = useState<WellbeingPeriod>('year');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);

  const [hoveredWaterId, setHoveredWaterId] = useState<string | null>(null);
  const [hoveredSleepId, setHoveredSleepId] = useState<string | null>(null);
  const [inspectedMoodDate, setInspectedMoodDate] = useState<string | null>(null);

  const wellbeingMap = state.dailyWellbeing ?? {};

  // Available years: union of years with records + current year + adjacent years
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear - 1, currentYear, currentYear + 1]);
    for (const dk of Object.keys(wellbeingMap)) {
      const yr = Number(dk.slice(0, 4));
      if (Number.isInteger(yr) && yr >= 2020 && yr <= 2100) {
        yearSet.add(yr);
      }
    }
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [wellbeingMap, currentYear]);

  // Latest configured daily water goal across records (fallback to DEFAULT_WATER_GOAL_ML)
  const configuredWaterGoal = useMemo(() => {
    const keys = Object.keys(wellbeingMap).sort().reverse();
    for (const k of keys) {
      const goal = wellbeingMap[k]?.waterGoalMl;
      if (typeof goal === 'number' && Number.isFinite(goal) && goal >= 500) {
        return Math.round(goal);
      }
    }
    return DEFAULT_WATER_GOAL_ML;
  }, [wellbeingMap]);

  // All date keys in the active period
  const periodDates = useMemo<string[]>(() => {
    if (period === 'year') {
      const list: string[] = [];
      for (let m = 0; m < 12; m++) {
        const dim = getDaysInMonth(selectedYear, m);
        for (let d = 1; d <= dim; d++) {
          list.push(makeDateKey(selectedYear, m, d));
        }
      }
      return list;
    }

    if (period === 'month') {
      const dim = getDaysInMonth(selectedYear, selectedMonth);
      return Array.from({ length: dim }, (_, i) =>
        makeDateKey(selectedYear, selectedMonth, i + 1)
      );
    }

    const daysCount = period === '7d' ? 7 : 30;
    const anchorKey =
      selectedYear === currentYear ? todayKey : makeDateKey(selectedYear, 11, 31);
    const startKey = addDaysToDateKey(anchorKey, -(daysCount - 1));
    return Array.from({ length: daysCount }, (_, i) => addDaysToDateKey(startKey, i));
  }, [period, selectedYear, selectedMonth, currentYear, todayKey]);

  const periodSubtitle = useMemo(() => {
    if (period === 'year') return `Jan – Dez ${selectedYear}`;
    if (period === 'month') return `${MONTH_FULL[selectedMonth]} ${selectedYear}`;
    const first = periodDates[0];
    const last = periodDates[periodDates.length - 1];
    if (!first || !last) return '';
    return `${formatDateShortPT(first)} – ${formatDateShortPT(last)}`;
  }, [period, selectedYear, selectedMonth, periodDates]);

  // =========================================================================
  // 1. HYDRATION ANALYTICS
  // =========================================================================
  const waterStats = useMemo(() => {
    let totalMl = 0;
    let loggedDays = 0;
    let goalHitDays = 0;
    let bestStreak = 0;
    let runningStreak = 0;

    for (const dk of periodDates) {
      const entry = wellbeingMap[dk];
      const ml = entry && typeof entry.waterMl === 'number' ? entry.waterMl : 0;
      const goal =
        entry && typeof entry.waterGoalMl === 'number' && entry.waterGoalMl >= 500
          ? entry.waterGoalMl
          : configuredWaterGoal;
      if (ml > 0) {
        totalMl += ml;
        loggedDays += 1;
        if (ml >= goal) {
          goalHitDays += 1;
          runningStreak += 1;
          if (runningStreak > bestStreak) bestStreak = runningStreak;
        } else {
          runningStreak = 0;
        }
      } else {
        runningStreak = 0;
      }
    }

    const avgMl = loggedDays > 0 ? Math.round(totalMl / loggedDays) : 0;
    const goalHitPct = loggedDays > 0 ? Math.round((goalHitDays / loggedDays) * 100) : 0;

    let buckets: WaterBucket[];
    if (period === 'year') {
      buckets = MONTH_SHORT.map((mLabel, mIdx) => {
        const dim = getDaysInMonth(selectedYear, mIdx);
        let mTotal = 0;
        let mLogged = 0;
        let mHits = 0;
        for (let d = 1; d <= dim; d++) {
          const dk = makeDateKey(selectedYear, mIdx, d);
          const entry = wellbeingMap[dk];
          const ml = entry?.waterMl ?? 0;
          const goal = entry?.waterGoalMl ?? configuredWaterGoal;
          if (ml > 0) {
            mTotal += ml;
            mLogged += 1;
            if (ml >= goal) mHits += 1;
          }
        }
        const mAvg = mLogged > 0 ? Math.round(mTotal / mLogged) : 0;
        return {
          id: `${selectedYear}-${pad2(mIdx + 1)}`,
          label: mLabel,
          fullLabel: `${MONTH_FULL[mIdx]} ${selectedYear}`,
          avgMl: mAvg,
          goalMl: configuredWaterGoal,
          loggedDays: mLogged,
          goalHitDays: mHits,
          hitGoal: mLogged > 0 && mAvg >= configuredWaterGoal,
        };
      });
    } else {
      buckets = periodDates.map((dk) => {
        const entry = wellbeingMap[dk];
        const ml = entry?.waterMl ?? 0;
        const goal = entry?.waterGoalMl ?? configuredWaterGoal;
        const dNum = Number(dk.slice(8, 10));
        return {
          id: dk,
          label: period === '7d' ? formatDateShortPT(dk) : String(dNum),
          fullLabel: formatDateFullPT(dk),
          avgMl: ml,
          goalMl: goal,
          loggedDays: ml > 0 ? 1 : 0,
          goalHitDays: ml >= goal ? 1 : 0,
          hitGoal: ml > 0 && ml >= goal,
        };
      });
    }

    const maxObserved = buckets.reduce((m, b) => Math.max(m, b.avgMl), 0);
    const yMax = Math.max(Math.ceil((configuredWaterGoal * 1.25) / 500) * 500, Math.ceil((maxObserved * 1.15) / 500) * 500);

    return {
      loggedDays,
      avgMl,
      goalHitDays,
      goalHitPct,
      bestStreak,
      buckets,
      yMax,
    };
  }, [periodDates, wellbeingMap, configuredWaterGoal, period, selectedYear]);

  // =========================================================================
  // 2. SLEEP ANALYTICS
  // =========================================================================
  const sleepStats = useMemo(() => {
    let totalMins = 0;
    let loggedDays = 0;
    let inIdealDays = 0;
    let bestDay: { dateKey: string; minutes: number } | null = null;

    for (const dk of periodDates) {
      const entry = wellbeingMap[dk];
      const mins = calculateSleepDurationMinutes(entry?.sleepBedtime, entry?.sleepWakeTime);
      if (mins !== null && mins > 0) {
        totalMins += mins;
        loggedDays += 1;
        const inIdeal = mins >= SLEEP_MIN_IDEAL && mins <= SLEEP_MAX_IDEAL;
        if (inIdeal) inIdealDays += 1;
        if (
          !bestDay ||
          (inIdeal && !(bestDay.minutes >= SLEEP_MIN_IDEAL && bestDay.minutes <= SLEEP_MAX_IDEAL)) ||
          (inIdeal === (bestDay.minutes >= SLEEP_MIN_IDEAL && bestDay.minutes <= SLEEP_MAX_IDEAL) &&
            Math.abs(mins - 480) < Math.abs(bestDay.minutes - 480))
        ) {
          bestDay = { dateKey: dk, minutes: mins };
        }
      }
    }

    const avgMinutes = loggedDays > 0 ? Math.round(totalMins / loggedDays) : 0;
    const inIdealPct = loggedDays > 0 ? Math.round((inIdealDays / loggedDays) * 100) : 0;

    let buckets: SleepBucket[];

    if (period === 'year') {
      buckets = MONTH_SHORT.map((mLabel, mIdx) => {
        const dim = getDaysInMonth(selectedYear, mIdx);
        let mTotal = 0;
        let mLogged = 0;
        let mIdeal = 0;
        let qTotal = 0;
        let qCount = 0;
        for (let d = 1; d <= dim; d++) {
          const dk = makeDateKey(selectedYear, mIdx, d);
          const entry = wellbeingMap[dk];
          const mins = calculateSleepDurationMinutes(entry?.sleepBedtime, entry?.sleepWakeTime);
          if (mins !== null && mins > 0) {
            mTotal += mins;
            mLogged += 1;
            if (mins >= SLEEP_MIN_IDEAL && mins <= SLEEP_MAX_IDEAL) mIdeal += 1;
          }
          if (entry?.sleepQuality && entry.sleepQuality >= 1 && entry.sleepQuality <= 5) {
            qTotal += entry.sleepQuality;
            qCount += 1;
          }
        }
        const mAvg = mLogged > 0 ? Math.round(mTotal / mLogged) : 0;
        return {
          id: `${selectedYear}-${pad2(mIdx + 1)}`,
          label: mLabel,
          fullLabel: `${MONTH_FULL[mIdx]} ${selectedYear}`,
          avgMinutes: mAvg,
          loggedDays: mLogged,
          inIdealDays: mIdeal,
          avgQuality: qCount > 0 ? Number((qTotal / qCount).toFixed(1)) : undefined,
        };
      });
    } else {
      buckets = periodDates.map((dk) => {
        const entry = wellbeingMap[dk];
        const mins = calculateSleepDurationMinutes(entry?.sleepBedtime, entry?.sleepWakeTime) ?? 0;
        const dNum = Number(dk.slice(8, 10));
        return {
          id: dk,
          label: period === '7d' ? formatDateShortPT(dk) : String(dNum),
          fullLabel: formatDateFullPT(dk),
          avgMinutes: mins,
          loggedDays: mins > 0 ? 1 : 0,
          inIdealDays: mins >= SLEEP_MIN_IDEAL && mins <= SLEEP_MAX_IDEAL ? 1 : 0,
          bedtime: entry?.sleepBedtime,
          wakeTime: entry?.sleepWakeTime,
          avgQuality: entry?.sleepQuality,
        };
      });
    }

    let bestMonth: { label: string; minutes: number } | null = null;
    if (period === 'year') {
      for (const b of buckets) {
        if (b.loggedDays === 0) continue;
        const inIdeal = b.avgMinutes >= SLEEP_MIN_IDEAL && b.avgMinutes <= SLEEP_MAX_IDEAL;
        const prevIdeal =
          bestMonth !== null &&
          bestMonth.minutes >= SLEEP_MIN_IDEAL &&
          bestMonth.minutes <= SLEEP_MAX_IDEAL;
        if (
          !bestMonth ||
          (inIdeal && !prevIdeal) ||
          (inIdeal === prevIdeal && Math.abs(b.avgMinutes - 480) < Math.abs(bestMonth.minutes - 480))
        ) {
          bestMonth = { label: b.label, minutes: b.avgMinutes };
        }
      }
    }

    const maxHours = Math.max(
      10,
      Math.ceil(buckets.reduce((m, b) => Math.max(m, b.avgMinutes / 60), 0) + 0.5)
    );

    return {
      loggedDays,
      avgMinutes,
      inIdealDays,
      inIdealPct,
      bestLabel:
        period === 'year'
          ? bestMonth
            ? `${bestMonth.label} · ${formatSleepDuration(bestMonth.minutes)}`
            : '—'
          : bestDay
            ? `${formatDateShortPT(bestDay.dateKey)} · ${formatSleepDuration(bestDay.minutes)}`
            : '—',
      buckets,
      maxHours,
    };
  }, [periodDates, wellbeingMap, period, selectedYear]);

  // =========================================================================
  // 3. MOOD ANALYTICS & ANNUAL HEATMAP
  // =========================================================================
  const moodStats = useMemo(() => {
    const counts: Record<WellbeingMood, number> = {
      great: 0,
      good: 0,
      neutral: 0,
      tired: 0,
      stressed: 0,
    };
    let loggedDays = 0;

    for (const dk of periodDates) {
      const mood = wellbeingMap[dk]?.mood;
      if (mood && mood in counts) {
        counts[mood] += 1;
        loggedDays += 1;
      }
    }

    const distribution = MOOD_LIST.map((m) => ({
      ...m,
      count: counts[m.id],
      pct: loggedDays > 0 ? Math.round((counts[m.id] / loggedDays) * 100) : 0,
    }));

    const dominant =
      loggedDays > 0
        ? [...distribution].sort((a, b) => b.count - a.count)[0]
        : null;

    // Build annual 53-week Monday-first matrix when period === 'year'
    const yearWeeks: { dateKey: string | null; monthIdx: number }[][] = [];
    const monthStartWeekIdx: { monthIdx: number; weekIdx: number }[] = [];

    if (period === 'year') {
      const jan1 = new Date(selectedYear, 0, 1);
      const jan1MonOffset = (jan1.getDay() + 6) % 7; // 0=Mon ... 6=Sun
      const cells: { dateKey: string | null; monthIdx: number }[] = [];
      for (let i = 0; i < jan1MonOffset; i++) {
        cells.push({ dateKey: null, monthIdx: -1 });
      }
      const seenMonths = new Set<number>();
      for (let m = 0; m < 12; m++) {
        const dim = getDaysInMonth(selectedYear, m);
        for (let d = 1; d <= dim; d++) {
          const dk = makeDateKey(selectedYear, m, d);
          const weekIdx = Math.floor(cells.length / 7);
          if (!seenMonths.has(m)) {
            seenMonths.add(m);
            monthStartWeekIdx.push({ monthIdx: m, weekIdx });
          }
          cells.push({ dateKey: dk, monthIdx: m });
        }
      }
      while (cells.length % 7 !== 0) {
        cells.push({ dateKey: null, monthIdx: -1 });
      }
      for (let w = 0; w < cells.length; w += 7) {
        yearWeeks.push(cells.slice(w, w + 7));
      }
    }

    return {
      loggedDays,
      distribution,
      dominant,
      yearWeeks,
      monthStartWeekIdx,
    };
  }, [periodDates, wellbeingMap, period, selectedYear]);

  const totalPeriodLoggedAny = useMemo(() => {
    let count = 0;
    for (const dk of periodDates) {
      const e = wellbeingMap[dk];
      if (!e) continue;
      const hasSleep = calculateSleepDurationMinutes(e.sleepBedtime, e.sleepWakeTime) !== null;
      if ((e.waterMl ?? 0) > 0 || hasSleep || Boolean(e.mood)) {
        count += 1;
      }
    }
    return count;
  }, [periodDates, wellbeingMap]);

  const activeWaterBucket =
    waterStats.buckets.find((b) => b.id === hoveredWaterId) ??
    [...waterStats.buckets].reverse().find((b) => b.loggedDays > 0) ??
    null;

  const activeSleepBucket =
    sleepStats.buckets.find((b) => b.id === hoveredSleepId) ??
    [...sleepStats.buckets].reverse().find((b) => b.loggedDays > 0) ??
    null;

  const inspectedMoodEntry: { dateKey: string; entry?: DailyWellbeing } | null = useMemo(() => {
    if (inspectedMoodDate && periodDates.includes(inspectedMoodDate)) {
      return { dateKey: inspectedMoodDate, entry: wellbeingMap[inspectedMoodDate] };
    }
    // Default to latest day with mood in period
    for (let i = periodDates.length - 1; i >= 0; i--) {
      const dk = periodDates[i];
      if (wellbeingMap[dk]?.mood) {
        return { dateKey: dk, entry: wellbeingMap[dk] };
      }
    }
    return null;
  }, [inspectedMoodDate, periodDates, wellbeingMap]);

  const renderEmptyState = (label: string) => (
    <div className="rounded-xl border border-dashed border-[var(--card-border)] px-4 py-7 text-center space-y-2.5">
      <p className="text-xs sm:text-sm font-medium text-[var(--text-main)]">
        Nenhum registro de {label} em {periodSubtitle}
      </p>
      <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
        Seus registros diários feitos no card Pulso do Dia aparecem automaticamente aqui assim que você salvar a primeira entrada.
      </p>
      <button
        type="button"
        onClick={() => navigateTo('planning', 'today')}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
      >
        <span>Registrar no Pulso do Dia</span>
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  // SVG chart shared geometry
  const chartW = 640;
  const chartH = 210;
  const padL = 42;
  const padR = 14;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const baselineY = padT + plotH;

  return (
    <div className="space-y-5">
      {/* ===================================================================
          TOP CONTROLS: Period Switcher + Month (when active) + Year Selector
         =================================================================== */}
      <section
        aria-label="Filtros de período de Saúde e Pulso"
        className="bento rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 w-full max-w-full overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full sm:w-auto min-w-0">
          {/* Period segmented control */}
          <div className="w-full sm:w-auto overflow-x-auto touch-scroll-x pb-0.5 sm:pb-0">
            <div
              role="tablist"
              aria-label="Período do relatório de bem-estar"
              className="inline-flex items-center gap-0.5 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]"
            >
            {(
              [
                { id: '7d', label: '7 dias' },
                { id: '30d', label: '30 dias' },
                { id: 'month', label: 'Mês' },
                { id: 'year', label: 'Ano (Jan–Dez)' },
              ] as const
            ).map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setPeriod(opt.id);
                    setHoveredWaterId(null);
                    setHoveredSleepId(null);
                  }}
                  className={`rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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

          <div className="flex flex-wrap items-center gap-2">
          {/* Month selector (only when Mês is active) */}
          {period === 'month' && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-1">
              <button
                type="button"
                aria-label="Mês anterior"
                onClick={() => {
                  if (selectedMonth === 0) {
                    setSelectedMonth(11);
                    setSelectedYear((y) => y - 1);
                  } else {
                    setSelectedMonth((m) => m - 1);
                  }
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[76px] text-center text-xs font-medium text-[var(--text-main)] whitespace-nowrap">
                {MONTH_FULL[selectedMonth]}
              </span>
              <button
                type="button"
                aria-label="Próximo mês"
                onClick={() => {
                  if (selectedMonth === 11) {
                    setSelectedMonth(0);
                    setSelectedYear((y) => y + 1);
                  } else {
                    setSelectedMonth((m) => m + 1);
                  }
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Year selector */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-1">
            <button
              type="button"
              aria-label="Ano anterior"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Selecionar ano"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums px-1 focus:outline-none cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr} className="bg-[var(--card)] text-[var(--text-main)]">
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Próximo ano"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          </div>
        </div>

        <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums break-words">
          {periodSubtitle} · {totalPeriodLoggedAny}{' '}
          {totalPeriodLoggedAny === 1 ? 'dia registrado' : 'dias registrados'}
        </div>
      </section>

      {/* ===================================================================
          ROW 1: WATER (HYDRATION) & SLEEP REPORTS (2-COL DESKTOP, 1-COL MOBILE)
         =================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        {/* CARD 1: ÁGUA (HIDRATAÇÃO) */}
        <section
          aria-labelledby="water-report-heading"
          className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 w-full max-w-full min-w-0 overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]"
                style={{ color: '#38BDF8' }}
              >
                <Droplets className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="water-report-heading"
                  className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug"
                >
                  Água & Hidratação
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                  {period === 'year'
                    ? `Média diária por mês · Meta: ${formatMl(configuredWaterGoal)} ml`
                    : `Consumo diário · Meta: ${formatMl(configuredWaterGoal)} ml`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8] shrink-0" />
                <span>Consumo</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-0.5 w-3.5 border-t border-dashed border-[#38BDF8] shrink-0" />
                <span>Meta</span>
              </span>
            </div>
          </div>

          {/* Compact Hydration KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-[var(--card-border)]">
            <div className="min-w-0">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                Média diária
              </span>
              <span className="block mt-0.5 font-mono text-base sm:text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {waterStats.loggedDays > 0 ? `${formatMl(waterStats.avgMl)} ml` : '—'}
              </span>
            </div>
            <div className="min-w-0 border-l border-[var(--card-border)] pl-3">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                Dias na meta
              </span>
              <span className="block mt-0.5 font-mono text-base sm:text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {waterStats.loggedDays > 0
                  ? `${waterStats.goalHitDays}/${waterStats.loggedDays}`
                  : '—'}
                {waterStats.loggedDays > 0 && (
                  <span className="ml-1 text-[11px] font-normal text-[var(--text-muted)]">
                    ({waterStats.goalHitPct}%)
                  </span>
                )}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 min-w-0 border-t sm:border-t-0 sm:border-l border-[var(--card-border)] pt-2.5 sm:pt-0 sm:pl-3">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                Maior sequência
              </span>
              <span
                className="block mt-0.5 font-mono text-base sm:text-lg font-semibold tabular-nums"
                style={{ color: waterStats.bestStreak > 0 ? '#38BDF8' : 'var(--text-main)' }}
              >
                {waterStats.loggedDays > 0
                  ? `${waterStats.bestStreak} ${waterStats.bestStreak === 1 ? 'dia' : 'dias'}`
                  : '—'}
              </span>
            </div>
          </div>

          {waterStats.loggedDays === 0 ? (
            renderEmptyState('água')
          ) : (
            <>
              <div className="w-full overflow-x-auto touch-scroll-x pb-2">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full min-w-[460px] sm:min-w-0 h-auto overflow-visible"
                  role="img"
                  aria-label="Gráfico de hidratação com linha tracejada da meta diária"
                >
                  <defs>
                    <pattern
                      id="wb-water-hatch"
                      width="6"
                      height="6"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke="var(--card-border)"
                        strokeWidth="1.5"
                      />
                    </pattern>
                  </defs>

                  {/* Y-axis gridlines */}
                  {[0, 0.5, 1].map((ratio) => {
                    const y = baselineY - ratio * plotH;
                    const val = Math.round(ratio * waterStats.yMax);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="var(--card-border)"
                          strokeWidth="1"
                          strokeDasharray={ratio === 0 ? undefined : '2 4'}
                        />
                        <text
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="var(--text-muted)"
                          fontSize="9.5"
                          fontFamily="var(--font-mono, monospace)"
                        >
                          {val === 0 ? '0' : formatLitersShort(val)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Dashed daily goal reference line */}
                  {(() => {
                    const goalY =
                      baselineY -
                      Math.min(1, configuredWaterGoal / waterStats.yMax) * plotH;
                    return (
                      <g>
                        <line
                          x1={padL}
                          y1={goalY}
                          x2={chartW - padR}
                          y2={goalY}
                          stroke="#38BDF8"
                          strokeWidth="1.5"
                          strokeDasharray="5 4"
                          opacity={0.85}
                        />
                        <text
                          x={chartW - padR}
                          y={goalY - 5}
                          textAnchor="end"
                          fill="#38BDF8"
                          fontSize="9.5"
                          fontWeight="600"
                          fontFamily="var(--font-mono, monospace)"
                        >
                          Meta {formatLitersShort(configuredWaterGoal)}
                        </text>
                      </g>
                    );
                  })()}

                  {/* Hydration bars */}
                  {waterStats.buckets.map((bucket, idx) => {
                    const count = waterStats.buckets.length;
                    const slotW = plotW / count;
                    const barW = Math.max(6, Math.min(26, slotW * 0.58));
                    const cx = padL + slotW * idx + slotW / 2;
                    const barH =
                      bucket.avgMl > 0
                        ? Math.max(4, Math.min(plotH, (bucket.avgMl / waterStats.yMax) * plotH))
                        : 0;
                    const isSelected = activeWaterBucket?.id === bucket.id;
                    const showLabel =
                      count <= 12 ||
                      idx === 0 ||
                      idx === count - 1 ||
                      idx % Math.ceil(count / 8) === 0;

                    return (
                      <g
                        key={bucket.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredWaterId(bucket.id)}
                        onClick={() => setHoveredWaterId(bucket.id)}
                      >
                        <rect
                          x={padL + slotW * idx}
                          y={padT}
                          width={slotW}
                          height={plotH + 20}
                          fill="transparent"
                        />

                        {isSelected && (
                          <rect
                            x={cx - Math.max(barW / 2 + 5, 10)}
                            y={padT}
                            width={Math.max(barW + 10, 20)}
                            height={plotH}
                            rx={6}
                            fill="var(--accent-tint)"
                            opacity={0.35}
                          />
                        )}

                        {bucket.loggedDays === 0 ? (
                          <rect
                            x={cx - barW / 2}
                            y={baselineY - 8}
                            width={barW}
                            height={8}
                            rx={3}
                            fill="url(#wb-water-hatch)"
                            stroke="var(--card-border)"
                            strokeWidth="0.75"
                          />
                        ) : (
                          <rect
                            x={cx - barW / 2}
                            y={baselineY - barH}
                            width={barW}
                            height={barH}
                            rx={Math.min(5, barW / 2)}
                            fill={bucket.hitGoal ? '#22C55E' : '#38BDF8'}
                            opacity={isSelected ? 1 : bucket.hitGoal ? 0.9 : 0.72}
                          />
                        )}

                        {showLabel && (
                          <text
                            x={cx}
                            y={baselineY + 18}
                            textAnchor="middle"
                            fill={isSelected ? 'var(--text-main)' : 'var(--text-muted)'}
                            fontSize="9.5"
                            fontWeight={isSelected ? '600' : '400'}
                            fontFamily="var(--font-mono, monospace)"
                          >
                            {bucket.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Interactive Tooltip / Detail Bar */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2 pt-3 border-t border-[var(--card-border)] text-xs">
                {activeWaterBucket ? (
                  <>
                    <span className="font-medium text-[var(--text-main)] break-words">
                      {activeWaterBucket.fullLabel}
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] tabular-nums">
                      {activeWaterBucket.loggedDays > 0 ? (
                        <>
                          <span className="font-semibold text-[var(--text-main)]">
                            {formatMl(activeWaterBucket.avgMl)} ml
                            {period === 'year' ? '/dia' : ''}
                          </span>
                          <span
                            style={{
                              color: activeWaterBucket.hitGoal ? '#22C55E' : '#38BDF8',
                            }}
                          >
                            {Math.round(
                              (activeWaterBucket.avgMl / activeWaterBucket.goalMl) * 100
                            )}
                            % da meta
                          </span>
                          {period === 'year' && (
                            <span className="text-[var(--text-muted)]">
                              · {activeWaterBucket.loggedDays}d registrados ({activeWaterBucket.goalHitDays} na meta)
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[var(--text-muted)]">Sem registro</span>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Passe o mouse ou toque em uma barra para ver detalhes.
                  </span>
                )}
              </div>
            </>
          )}
        </section>

        {/* CARD 2: SONO */}
        <section
          aria-labelledby="sleep-report-heading"
          className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 w-full max-w-full min-w-0 overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]"
                style={{ color: 'var(--accent)' }}
              >
                <Moon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="sleep-report-heading"
                  className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug"
                >
                  Sono & Recuperação
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                  {period === 'year'
                    ? 'Média mensal de horas dormidas · Faixa ideal: 7h–9h'
                    : 'Horas dormidas por noite · Faixa ideal: 7h–9h'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>Na meta</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B] shrink-0" />
                <span>&lt; 7h</span>
              </span>
            </div>
          </div>

          {/* Compact Sleep KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-[var(--card-border)]">
            <div className="min-w-0">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                Média de sono
              </span>
              <span className="block mt-0.5 font-mono text-base sm:text-lg font-semibold text-[var(--text-main)] tabular-nums">
                {sleepStats.loggedDays > 0 ? formatSleepDuration(sleepStats.avgMinutes) : '—'}
              </span>
            </div>
            <div className="min-w-0 border-l border-[var(--card-border)] pl-3">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                {period === 'year' ? 'Melhor mês' : 'Melhor noite'}
              </span>
              <span className="block mt-0.5 font-mono text-sm sm:text-base font-semibold text-[var(--text-main)] tabular-nums break-words leading-snug">
                {sleepStats.bestLabel}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 min-w-0 border-t sm:border-t-0 sm:border-l border-[var(--card-border)] pt-2.5 sm:pt-0 sm:pl-3">
              <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-snug">
                Na meta (7h–9h)
              </span>
              <span
                className="block mt-0.5 font-mono text-base sm:text-lg font-semibold tabular-nums"
                style={{
                  color:
                    sleepStats.loggedDays > 0 && sleepStats.inIdealPct >= 60
                      ? 'var(--lime)'
                      : 'var(--text-main)',
                }}
              >
                {sleepStats.loggedDays > 0 ? `${sleepStats.inIdealPct}%` : '—'}
                {sleepStats.loggedDays > 0 && (
                  <span className="ml-1 text-[11px] font-normal text-[var(--text-muted)]">
                    ({sleepStats.inIdealDays}/{sleepStats.loggedDays})
                  </span>
                )}
              </span>
            </div>
          </div>

          {sleepStats.loggedDays === 0 ? (
            renderEmptyState('sono')
          ) : (
            <>
              <div className="w-full overflow-x-auto touch-scroll-x pb-2">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full min-w-[460px] sm:min-w-0 h-auto overflow-visible"
                  role="img"
                  aria-label="Gráfico de horas dormidas com faixa ideal de 7 a 9 horas"
                >
                  <defs>
                    <pattern
                      id="wb-sleep-hatch"
                      width="6"
                      height="6"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke="var(--card-border)"
                        strokeWidth="1.5"
                      />
                    </pattern>
                  </defs>

                  {/* Ideal 7h-9h shaded reference band */}
                  {(() => {
                    const yTop = baselineY - (9 / sleepStats.maxHours) * plotH;
                    const yBot = baselineY - (7 / sleepStats.maxHours) * plotH;
                    return (
                      <g>
                        <rect
                          x={padL}
                          y={yTop}
                          width={plotW}
                          height={Math.max(2, yBot - yTop)}
                          fill="var(--accent)"
                          opacity={0.1}
                        />
                        <line
                          x1={padL}
                          y1={yTop}
                          x2={chartW - padR}
                          y2={yTop}
                          stroke="var(--accent)"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity={0.5}
                        />
                        <line
                          x1={padL}
                          y1={yBot}
                          x2={chartW - padR}
                          y2={yBot}
                          stroke="var(--accent)"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity={0.5}
                        />
                        <text
                          x={chartW - padR}
                          y={yTop - 4}
                          textAnchor="end"
                          fill="var(--accent)"
                          fontSize="9.5"
                          fontWeight="600"
                          fontFamily="var(--font-mono, monospace)"
                        >
                          Ideal 7h–9h
                        </text>
                      </g>
                    );
                  })()}

                  {/* Y-axis ticks (0h, 4h, 7h, 9h) */}
                  {[0, 4, 7, 9].map((hrs) => {
                    const y = baselineY - (hrs / sleepStats.maxHours) * plotH;
                    return (
                      <g key={hrs}>
                        {hrs === 0 || hrs === 4 ? (
                          <line
                            x1={padL}
                            y1={y}
                            x2={chartW - padR}
                            y2={y}
                            stroke="var(--card-border)"
                            strokeWidth="1"
                            strokeDasharray={hrs === 0 ? undefined : '2 4'}
                          />
                        ) : null}
                        <text
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="var(--text-muted)"
                          fontSize="9.5"
                          fontFamily="var(--font-mono, monospace)"
                        >
                          {hrs}h
                        </text>
                      </g>
                    );
                  })}

                  {/* Sleep bars */}
                  {sleepStats.buckets.map((bucket, idx) => {
                    const count = sleepStats.buckets.length;
                    const slotW = plotW / count;
                    const barW = Math.max(6, Math.min(26, slotW * 0.58));
                    const cx = padL + slotW * idx + slotW / 2;
                    const hrs = bucket.avgMinutes / 60;
                    const barH =
                      hrs > 0
                        ? Math.max(4, Math.min(plotH, (hrs / sleepStats.maxHours) * plotH))
                        : 0;
                    const isSelected = activeSleepBucket?.id === bucket.id;
                    const inIdeal =
                      bucket.avgMinutes >= SLEEP_MIN_IDEAL &&
                      bucket.avgMinutes <= SLEEP_MAX_IDEAL;
                    const barColor = inIdeal
                      ? 'var(--accent)'
                      : bucket.avgMinutes < SLEEP_MIN_IDEAL
                        ? '#F59E0B'
                        : '#38BDF8';
                    const showLabel =
                      count <= 12 ||
                      idx === 0 ||
                      idx === count - 1 ||
                      idx % Math.ceil(count / 8) === 0;

                    return (
                      <g
                        key={bucket.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredSleepId(bucket.id)}
                        onClick={() => setHoveredSleepId(bucket.id)}
                      >
                        <rect
                          x={padL + slotW * idx}
                          y={padT}
                          width={slotW}
                          height={plotH + 20}
                          fill="transparent"
                        />

                        {isSelected && (
                          <rect
                            x={cx - Math.max(barW / 2 + 5, 10)}
                            y={padT}
                            width={Math.max(barW + 10, 20)}
                            height={plotH}
                            rx={6}
                            fill="var(--accent-tint)"
                            opacity={0.35}
                          />
                        )}

                        {bucket.loggedDays === 0 ? (
                          <rect
                            x={cx - barW / 2}
                            y={baselineY - 8}
                            width={barW}
                            height={8}
                            rx={3}
                            fill="url(#wb-sleep-hatch)"
                            stroke="var(--card-border)"
                            strokeWidth="0.75"
                          />
                        ) : (
                          <rect
                            x={cx - barW / 2}
                            y={baselineY - barH}
                            width={barW}
                            height={barH}
                            rx={Math.min(5, barW / 2)}
                            fill={barColor}
                            opacity={isSelected ? 1 : 0.82}
                          />
                        )}

                        {showLabel && (
                          <text
                            x={cx}
                            y={baselineY + 18}
                            textAnchor="middle"
                            fill={isSelected ? 'var(--text-main)' : 'var(--text-muted)'}
                            fontSize="9.5"
                            fontWeight={isSelected ? '600' : '400'}
                            fontFamily="var(--font-mono, monospace)"
                          >
                            {bucket.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Interactive Tooltip / Detail Bar */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2 pt-3 border-t border-[var(--card-border)] text-xs">
                {activeSleepBucket ? (
                  <>
                    <span className="font-medium text-[var(--text-main)] break-words">
                      {activeSleepBucket.fullLabel}
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] tabular-nums">
                      {activeSleepBucket.loggedDays > 0 ? (
                        <>
                          <span className="font-semibold text-[var(--text-main)]">
                            {formatSleepDuration(activeSleepBucket.avgMinutes)}
                            {period === 'year' ? '/noite' : ''}
                          </span>
                          {period !== 'year' &&
                            activeSleepBucket.bedtime &&
                            activeSleepBucket.wakeTime && (
                              <span className="text-[var(--text-muted)]">
                                {activeSleepBucket.bedtime} → {activeSleepBucket.wakeTime}
                              </span>
                            )}
                          {period === 'year' && (
                            <span className="text-[var(--text-muted)]">
                              · {activeSleepBucket.loggedDays} noites ({activeSleepBucket.inIdealDays} na meta)
                            </span>
                          )}
                          {activeSleepBucket.avgQuality !== undefined && (
                            <span className="text-[var(--text-muted)]">
                              · Qualidade {activeSleepBucket.avgQuality}/5
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[var(--text-muted)]">Sem registro</span>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Passe o mouse ou toque em uma barra para ver detalhes.
                  </span>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* ===================================================================
          ROW 2: MOOD ANNUAL HEATMAP / CALENDAR + HORIZONTAL DISTRIBUTION
         =================================================================== */}
      <section
        aria-labelledby="mood-report-heading"
        className="bento rounded-2xl p-4 sm:p-5 space-y-5 w-full max-w-full overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]"
              style={{ color: '#8FD84A' }}
            >
              <Smile className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="mood-report-heading"
                className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug"
              >
                Humor & Estado Emocional
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
                {moodStats.loggedDays > 0 && moodStats.dominant
                  ? `${moodStats.loggedDays} ${moodStats.loggedDays === 1 ? 'dia registrado' : 'dias registrados'} · Predominante: ${moodStats.dominant.label} (${moodStats.dominant.pct}%)`
                  : `Mapa de calor e distribuição emocional (${periodSubtitle})`}
              </p>
            </div>
          </div>

          {/* Mood Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
            {MOOD_LIST.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: m.color }}
                />
                <span>{m.label}</span>
              </span>
            ))}
          </div>
        </div>

        {moodStats.loggedDays === 0 ? (
          renderEmptyState('humor')
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left (lg:col-span-8): Heatmap / Period Grid + Interactive Tooltip */}
            <div className="lg:col-span-8 space-y-3 min-w-0">
              {period === 'year' ? (
                <div className="w-full overflow-x-auto touch-scroll-x pb-2">
                  <div className="inline-block min-w-[680px]">
                    {/* Month Headers */}
                    <div className="relative h-4 mb-1 ml-7">
                      {moodStats.monthStartWeekIdx.map(({ monthIdx, weekIdx }) => (
                        <span
                          key={monthIdx}
                          className="absolute top-0 text-[10px] font-mono text-[var(--text-muted)]"
                          style={{ left: `${weekIdx * 13}px` }}
                        >
                          {MONTH_SHORT[monthIdx]}
                        </span>
                      ))}
                    </div>

                    {/* 7 Rows (Mon..Sun) x ~53 Weeks */}
                    <div className="flex items-start gap-1.5">
                      <div className="flex flex-col justify-between h-[88px] py-0.5 text-[9px] font-mono text-[var(--text-muted)] select-none shrink-0 w-5">
                        <span>Seg</span>
                        <span>Qua</span>
                        <span>Sex</span>
                      </div>

                      <div className="flex gap-[2px]">
                        {moodStats.yearWeeks.map((week, wIdx) => (
                          <div key={wIdx} className="flex flex-col gap-[2px]">
                            {week.map((cell, dIdx) => {
                              if (!cell.dateKey) {
                                return <span key={dIdx} className="h-[11px] w-[11px]" />;
                              }
                              const entry = wellbeingMap[cell.dateKey];
                              const moodMeta = entry?.mood ? MOOD_MAP[entry.mood] : null;
                              const isSelected = inspectedMoodEntry?.dateKey === cell.dateKey;
                              return (
                                <button
                                  key={cell.dateKey}
                                  type="button"
                                  onMouseEnter={() => setInspectedMoodDate(cell.dateKey)}
                                  onFocus={() => setInspectedMoodDate(cell.dateKey)}
                                  onClick={() => setInspectedMoodDate(cell.dateKey)}
                                  aria-label={`${formatDateFullPT(cell.dateKey)}: ${moodMeta ? moodMeta.label : 'Sem registro'}`}
                                  style={{
                                    backgroundColor: moodMeta
                                      ? moodMeta.color
                                      : 'var(--bg-surface)',
                                    borderColor: isSelected
                                      ? 'var(--text-main)'
                                      : moodMeta
                                        ? 'transparent'
                                        : 'var(--card-border)',
                                  }}
                                  className={`h-[11px] w-[11px] rounded-[2.5px] border transition-transform ${
                                    isSelected ? 'scale-125 z-10' : 'hover:scale-115'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className={period === '7d' ? 'w-full overflow-x-auto touch-scroll-x pb-2' : ''}>
                  <div
                    className={
                      period === '7d'
                        ? 'grid grid-cols-7 gap-2 min-w-[440px] sm:min-w-0'
                        : 'grid grid-cols-7 sm:grid-cols-10 gap-1.5'
                    }
                  >
                    {periodDates.map((dk) => {
                      const entry = wellbeingMap[dk];
                      const moodMeta = entry?.mood ? MOOD_MAP[entry.mood] : null;
                      const isSelected = inspectedMoodEntry?.dateKey === dk;
                      const dayNum = Number(dk.slice(8, 10));
                      return (
                        <button
                          key={dk}
                          type="button"
                          onMouseEnter={() => setInspectedMoodDate(dk)}
                          onFocus={() => setInspectedMoodDate(dk)}
                          onClick={() => setInspectedMoodDate(dk)}
                          aria-label={`${formatDateFullPT(dk)}: ${moodMeta ? moodMeta.label : 'Sem registro'}`}
                          style={{
                            backgroundColor: moodMeta ? moodMeta.color : 'var(--bg-surface)',
                            borderColor: isSelected
                              ? 'var(--text-main)'
                              : moodMeta
                                ? 'transparent'
                                : 'var(--card-border)',
                          }}
                          className={`flex flex-col items-center justify-center rounded-lg border py-2 px-1 transition-all ${
                            period === '7d' ? 'min-h-[54px]' : 'min-h-[38px]'
                          } ${isSelected ? 'ring-2 ring-[var(--accent)]/60' : ''}`}
                        >
                          <span
                            className={`font-mono text-[11px] font-semibold tabular-nums ${
                              moodMeta ? 'text-white drop-shadow-xs' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {pad2(dayNum)}
                          </span>
                          {period === '7d' && (
                            <span
                              className={`text-[10px] mt-0.5 whitespace-nowrap ${
                                moodMeta ? 'text-white/90' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {moodMeta ? moodMeta.label : '—'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Interactive Tooltip / Selected Day Readout */}
              <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 text-xs">
                {inspectedMoodEntry ? (
                  <>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: inspectedMoodEntry.entry?.mood
                            ? MOOD_MAP[inspectedMoodEntry.entry.mood].color
                            : 'var(--card-border)',
                        }}
                      />
                      <span className="font-medium text-[var(--text-main)]">
                        {formatDateFullPT(inspectedMoodEntry.dateKey)}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-semibold text-[var(--text-main)]">
                        {inspectedMoodEntry.entry?.mood
                          ? MOOD_MAP[inspectedMoodEntry.entry.mood].label
                          : 'Sem registro de humor'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--text-muted)] tabular-nums min-w-0">
                      {(inspectedMoodEntry.entry?.waterMl ?? 0) > 0 && (
                        <span>Água: {formatMl(inspectedMoodEntry.entry!.waterMl)} ml</span>
                      )}
                      {(() => {
                        const mins = calculateSleepDurationMinutes(
                          inspectedMoodEntry.entry?.sleepBedtime,
                          inspectedMoodEntry.entry?.sleepWakeTime
                        );
                        return mins ? <span>Sono: {formatSleepDuration(mins)}</span> : null;
                      })()}
                      {inspectedMoodEntry.entry?.note?.trim() && (
                        <span className="font-sans text-[var(--text-main)] whitespace-normal break-words leading-snug">
                          “{inspectedMoodEntry.entry.note.trim()}”
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Passe o mouse ou toque em um dia para inspecionar humor, água e sono.
                  </span>
                )}
              </div>
            </div>

            {/* Right (lg:col-span-4): Horizontal Distribution Bars */}
            <div className="lg:col-span-4 lg:border-l lg:border-[var(--card-border)] lg:pl-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-main)]">
                  Distribuição no período
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {moodStats.loggedDays} {moodStats.loggedDays === 1 ? 'dia' : 'dias'}
                </span>
              </div>

              <div className="space-y-2.5">
                {moodStats.distribution.map((row) => (
                  <div key={row.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 text-[var(--text-main)]">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span>{row.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        <strong className="font-semibold text-[var(--text-main)]">
                          {row.pct}%
                        </strong>{' '}
                        ({row.count})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.count > 0 ? Math.max(row.pct, 4) : 0}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
