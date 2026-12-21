import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Dumbbell,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  WorkoutLog,
  formatDateKeyShortPT,
  formatDuration,
  getTodayDateKey,
  parseDateKey,
  toDateKey,
} from '../../types/planner';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const MONTH_SHORT_PT = [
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
];

const MONTH_FULL_PT = [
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
];

interface HeatmapCell {
  dateKey: string;
  inYear: boolean;
  isToday: boolean;
  logs: WorkoutLog[];
}

function getIsoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const WorkoutAnnualReport: React.FC = () => {
  const { state, showToast } = usePlanner();
  const todayKey = getTodayDateKey();
  const currentYear = parseDateKey(todayKey).getFullYear();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const yearPrefix = `${selectedYear}-`;

  const yearLogs = useMemo(
    () =>
      state.workoutLogs
        .filter((log) => log.date.startsWith(yearPrefix))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.workoutLogs, yearPrefix]
  );

  // Analytics & KPIs
  const analytics = useMemo(() => {
    const totalSessions = yearLogs.length;
    const totalMinutes = yearLogs.reduce((acc, l) => acc + (l.durationMinutes ?? 0), 0);

    // Weekly average over elapsed weeks (if currentYear) or 52 weeks (past/future years)
    let weeksDenominator = 52;
    if (selectedYear === currentYear) {
      const startOfYear = new Date(selectedYear, 0, 1, 12, 0, 0);
      const todayDate = parseDateKey(todayKey);
      const elapsedDays = Math.max(
        1,
        Math.floor((todayDate.getTime() - startOfYear.getTime()) / 86400000) + 1
      );
      weeksDenominator = Math.max(1, elapsedDays / 7);
    }
    const weeklyAverage = totalSessions / weeksDenominator;

    // Unique active dates for daily streak & consecutive weeks streak
    const uniqueDates = Array.from(new Set(yearLogs.map((l) => l.date))).sort();
    let bestDayStreak = 0;
    let currentDayRun = 0;
    let prevDateMs: number | null = null;

    for (const dateKey of uniqueDates) {
      const d = parseDateKey(dateKey);
      const utcMs = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
      if (prevDateMs !== null && Math.round((utcMs - prevDateMs) / 86400000) === 1) {
        currentDayRun += 1;
      } else {
        currentDayRun = 1;
      }
      if (currentDayRun > bestDayStreak) bestDayStreak = currentDayRun;
      prevDateMs = utcMs;
    }

    // Consecutive active weeks inside the selected year
    const activeWeekSet = new Set<string>();
    for (const dateKey of uniqueDates) {
      activeWeekSet.add(getIsoWeekKey(parseDateKey(dateKey)));
    }
    let bestWeekStreak = 0;
    let currWeekRun = 0;
    const yearStartDate = new Date(selectedYear, 0, 1, 12, 0, 0);
    const yearEndDate = new Date(selectedYear, 11, 31, 12, 0, 0);
    const seenWeeks = new Set<string>();
    const cursor = new Date(yearStartDate.getTime());
    while (cursor <= yearEndDate) {
      const wk = getIsoWeekKey(cursor);
      if (!seenWeeks.has(wk)) {
        seenWeeks.add(wk);
        if (activeWeekSet.has(wk)) {
          currWeekRun += 1;
          if (currWeekRun > bestWeekStreak) bestWeekStreak = currWeekRun;
        } else {
          currWeekRun = 0;
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    // Most frequent workout name
    const nameCounts = new Map<string, number>();
    for (const log of yearLogs) {
      const key = log.workoutName.trim() || 'Treino Registrado';
      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
    }
    let topWorkoutName = '—';
    let topWorkoutCount = 0;
    for (const [name, count] of nameCounts.entries()) {
      if (count > topWorkoutCount) {
        topWorkoutName = name;
        topWorkoutCount = count;
      }
    }

    // Monthly totals Jan-Dec
    const monthly = Array.from({ length: 12 }, (_, idx) => ({
      monthIdx: idx,
      short: MONTH_SHORT_PT[idx],
      full: MONTH_FULL_PT[idx],
      count: 0,
      minutes: 0,
    }));

    for (const log of yearLogs) {
      const mIdx = Number(log.date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        monthly[mIdx].count += 1;
        monthly[mIdx].minutes += log.durationMinutes ?? 0;
      }
    }

    const maxMonthCount = Math.max(1, ...monthly.map((m) => m.count));

    return {
      totalSessions,
      totalMinutes,
      weeklyAverage,
      bestDayStreak,
      bestWeekStreak,
      topWorkoutName,
      topWorkoutCount,
      monthly,
      maxMonthCount,
      activeDaysCount: uniqueDates.length,
    };
  }, [yearLogs, selectedYear, currentYear, todayKey]);

  // Exclusive Workout Heatmap (Jan–Dec GitHub-style grid)
  const heatmapData = useMemo(() => {
    const logsByDate = new Map<string, WorkoutLog[]>();
    for (const log of yearLogs) {
      const arr = logsByDate.get(log.date) ?? [];
      arr.push(log);
      logsByDate.set(log.date, arr);
    }

    const rangeStart = new Date(selectedYear, 0, 1, 12, 0, 0);
    const rangeEnd = new Date(selectedYear, 11, 31, 12, 0, 0);

    const gridStart = new Date(
      rangeStart.getFullYear(),
      rangeStart.getMonth(),
      rangeStart.getDate() - rangeStart.getDay(),
      12,
      0,
      0
    );
    const gridEnd = new Date(
      rangeEnd.getFullYear(),
      rangeEnd.getMonth(),
      rangeEnd.getDate() + (6 - rangeEnd.getDay()),
      12,
      0,
      0
    );

    const startKey = toDateKey(rangeStart);
    const endKey = toDateKey(rangeEnd);

    const weeks: HeatmapCell[][] = [];
    const monthLabels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;

    const cursor = new Date(gridStart.getTime());
    let weekIdx = 0;

    while (cursor <= gridEnd) {
      const week: HeatmapCell[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const key = toDateKey(cursor);
        const inYear = key >= startKey && key <= endKey;
        const logs = inYear ? logsByDate.get(key) ?? [] : [];

        if (inYear) {
          const m = cursor.getMonth();
          if (m !== lastMonth && (dow === 0 || cursor.getDate() <= 7)) {
            if (
              monthLabels.length === 0 ||
              weekIdx - monthLabels[monthLabels.length - 1].weekIndex >= 2
            ) {
              monthLabels.push({ weekIndex: weekIdx, label: MONTH_SHORT_PT[m] });
            }
            lastMonth = m;
          }
        }

        week.push({
          dateKey: key,
          inYear,
          isToday: key === todayKey,
          logs,
        });

        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
      weekIdx += 1;
    }

    return { weeks, monthLabels };
  }, [yearLogs, selectedYear, todayKey]);

  const weeklyAvgFormatted = analytics.weeklyAverage.toFixed(1).replace('.', ',');

  const handleCopyAnnualSummary = async () => {
    const monthlyLines = analytics.monthly
      .map(
        (m) =>
          `- **${m.full}:** ${m.count} ${m.count === 1 ? 'sessão' : 'sessões'}${
            m.minutes > 0 ? ` (${formatDuration(m.minutes)})` : ''
          }`
      )
      .join('\n');

    const markdown = [
      `# Relatório Anual de Treinos — ${selectedYear}`,
      '',
      `- **Total de Treinos:** ${analytics.totalSessions} ${
        analytics.totalSessions === 1 ? 'sessão' : 'sessões'
      }${analytics.totalMinutes > 0 ? ` (${formatDuration(analytics.totalMinutes)})` : ''}`,
      `- **Média Semanal:** ${weeklyAvgFormatted} treinos/semana`,
      `- **Maior Sequência:** ${analytics.bestDayStreak} ${
        analytics.bestDayStreak === 1 ? 'dia' : 'dias'
      } (${analytics.bestWeekStreak} ${
        analytics.bestWeekStreak === 1 ? 'semana seguida' : 'semanas seguidas'
      })`,
      `- **Treino Mais Frequente:** ${analytics.topWorkoutName}${
        analytics.topWorkoutCount > 0 ? ` (${analytics.topWorkoutCount}×)` : ''
      }`,
      '',
      '## Evolução Mensal (Jan–Dez)',
      monthlyLines,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedSummary(true);
      showToast(`Resumo anual de ${selectedYear} copiado em Markdown!`, 'success');
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      showToast('Não foi possível acessar a área de transferência.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar: Year Selector + Copy Markdown Export */}
      <section
        className={`${SURFACE_CARD} p-4 flex flex-wrap items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-xl border border-border bg-secondary/70 p-1">
            <button
              type="button"
              onClick={() => {
                setSelectedYear((y) => y - 1);
                setHoveredCell(null);
              }}
              aria-label="Ano anterior"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-sm font-bold tracking-tight text-foreground tabular-nums">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedYear((y) => y + 1);
                setHoveredCell(null);
              }}
              aria-label="Próximo ano"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden sm:block">
            <p className="text-xs font-semibold text-foreground">Analytics de Treinos</p>
            <p className="text-[11px] text-muted-foreground">
              Consistência, volume mensal e frequência ao longo de {selectedYear}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyAnnualSummary()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/45 hover:bg-accent/50 transition-colors shrink-0"
        >
          {copiedSummary ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#8FD84A]" />
              <span className="text-[#8FD84A]">Resumo Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Copiar Resumo Anual</span>
            </>
          )}
        </button>
      </section>

      {/* 4 KPI Cards (Obsidian Dark · tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Total de Treinos */}
        <article className={`${SURFACE_CARD} p-4 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Total de Treinos no Ano
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8057E3]/15 text-[#A78BFA]">
              <Dumbbell className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {analytics.totalSessions}{' '}
            <span className="text-xs font-medium text-muted-foreground">
              {analytics.totalSessions === 1 ? 'sessão' : 'sessões'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {analytics.totalMinutes > 0
              ? `${formatDuration(analytics.totalMinutes)} de treino registrados`
              : `${analytics.activeDaysCount} dias ativos em ${selectedYear}`}
          </p>
        </article>

        {/* KPI 2: Média Semanal */}
        <article className={`${SURFACE_CARD} p-4 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Média Semanal</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8FD84A]/15 text-[#8FD84A]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {weeklyAvgFormatted}{' '}
            <span className="text-xs font-medium text-muted-foreground">treinos/semana</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {selectedYear === currentYear
              ? 'Calculada sobre as semanas decorridas'
              : `Média anual nas 52 semanas de ${selectedYear}`}
          </p>
        </article>

        {/* KPI 3: Maior Sequência / Streak */}
        <article className={`${SURFACE_CARD} p-4 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Maior Sequência / Streak
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F9D354]/15 text-[#F9D354]">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {analytics.bestDayStreak}{' '}
            <span className="text-xs font-medium text-muted-foreground">
              {analytics.bestDayStreak === 1 ? 'dia' : 'dias'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {analytics.bestWeekStreak}{' '}
            {analytics.bestWeekStreak === 1 ? 'semana seguida treinando' : 'semanas seguidas treinando'}
          </p>
        </article>

        {/* KPI 4: Treino Mais Frequente */}
        <article className={`${SURFACE_CARD} p-4 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Treino Mais Frequente
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8057E3]/15 text-[#C4B0F7]">
              <Award className="h-4 w-4" />
            </span>
          </div>
          <div
            className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate"
            title={analytics.topWorkoutName}
          >
            {analytics.topWorkoutName}
          </div>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {analytics.topWorkoutCount > 0
              ? `Executado ${analytics.topWorkoutCount} ${
                  analytics.topWorkoutCount === 1 ? 'vez' : 'vezes'
                } em ${selectedYear}`
              : 'Nenhum treino registrado neste ano'}
          </p>
        </article>
      </div>

      {/* Monthly Bar Chart (Jan–Dez) — Roxo Elétrico (#8057E3) Gradient */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8057E3]/15 text-[#A78BFA]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                Treinos por Mês · {selectedYear}
              </h3>
              <p className="text-xs text-muted-foreground">
                Volume mensal de sessões concluídas de Janeiro a Dezembro
              </p>
            </div>
          </div>

          {hoveredMonthIdx !== null ? (
            <div className="rounded-xl border border-white/10 bg-[#0A0A0E] px-3 py-1.5 text-xs text-white tabular-nums shadow-lg">
              <span className="font-semibold text-[#C4B0F7]">
                {analytics.monthly[hoveredMonthIdx].full}:
              </span>{' '}
              <span className="font-bold">
                {analytics.monthly[hoveredMonthIdx].count}{' '}
                {analytics.monthly[hoveredMonthIdx].count === 1 ? 'treino' : 'treinos'}
              </span>
              {analytics.monthly[hoveredMonthIdx].minutes > 0 && (
                <span className="text-white/60">
                  {' '}
                  · {formatDuration(analytics.monthly[hoveredMonthIdx].minutes)}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Passe o mouse ou toque em uma barra para detalhar
            </span>
          )}
        </div>

        <div className="relative pt-4 pb-1">
          {/* Subtle horizontal reference lines */}
          <div className="pointer-events-none absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between">
            <div className="border-t border-dashed border-border/50" />
            <div className="border-t border-dashed border-border/50" />
            <div className="border-t border-border/70" />
          </div>

          <div className="relative grid grid-cols-12 gap-1.5 sm:gap-2.5 items-end h-44 sm:h-48">
            {analytics.monthly.map((m) => {
              const heightPct =
                m.count > 0 ? Math.max(10, Math.round((m.count / analytics.maxMonthCount) * 100)) : 4;
              const isHovered = hoveredMonthIdx === m.monthIdx;

              return (
                <button
                  key={m.monthIdx}
                  type="button"
                  onMouseEnter={() => setHoveredMonthIdx(m.monthIdx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  onFocus={() => setHoveredMonthIdx(m.monthIdx)}
                  onBlur={() => setHoveredMonthIdx(null)}
                  onClick={() =>
                    setHoveredMonthIdx((prev) => (prev === m.monthIdx ? null : m.monthIdx))
                  }
                  aria-label={`${m.full}: ${m.count} treinos`}
                  className="group relative flex h-full flex-col items-center justify-end gap-1.5 focus-visible:outline-none"
                >
                  {/* Floating dark tooltip on hover/tap */}
                  {isHovered && (
                    <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg border border-white/15 bg-[#09090D] px-2.5 py-1 text-[11px] text-white shadow-xl tabular-nums">
                      <span className="font-semibold text-[#C4B0F7]">{m.short}</span> ·{' '}
                      <span className="font-bold">{m.count}</span>
                    </div>
                  )}

                  {/* Count label above bar */}
                  <span
                    className={`text-[10px] font-semibold tabular-nums transition-opacity ${
                      m.count > 0
                        ? isHovered
                          ? 'text-foreground opacity-100'
                          : 'text-muted-foreground opacity-85'
                        : 'opacity-0'
                    }`}
                  >
                    {m.count}
                  </span>

                  {/* Bar track */}
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{
                        height: `${heightPct}%`,
                        background:
                          m.count > 0
                            ? 'linear-gradient(to top, #5B35B5 0%, #8057E3 60%, #A98BFF 100%)'
                            : undefined,
                      }}
                      className={`w-full max-w-[34px] rounded-t-lg transition-all duration-200 ${
                        m.count > 0
                          ? isHovered
                            ? 'brightness-115 shadow-[0_0_16px_rgba(128,87,227,0.45)]'
                            : 'opacity-90 group-hover:opacity-100'
                          : 'bg-muted/70'
                      }`}
                    />
                  </div>

                  {/* Month axis label */}
                  <span
                    className={`text-[10px] sm:text-[11px] font-medium transition-colors ${
                      isHovered ? 'text-foreground font-semibold' : 'text-muted-foreground'
                    }`}
                  >
                    {m.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Exclusive Annual Workout Heatmap (Jan–Dez · Verde Lima #8FD84A) */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8FD84A]/15 text-[#8FD84A]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                Mapa de Calor de Treinos · {selectedYear}
              </h3>
              <p className="text-xs text-muted-foreground">
                Todos os dias com treino registrado destacados em Verde Lima
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>Sem treino</span>
            <span className="h-3 w-3 rounded-[3px] bg-muted border border-border/60" />
            <span className="h-3 w-3 rounded-[3px] bg-[#8FD84A]" />
            <span className="h-3 w-3 rounded-[3px] bg-[#A8F060] ring-1 ring-[#8FD84A]/50" />
            <span>Treinou</span>
          </div>
        </div>

        {/* Active Tooltip Readout Bar */}
        <div className="min-h-[38px] flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 py-2 text-xs">
          {hoveredCell && hoveredCell.inYear ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-white">
              <span className="font-semibold text-[#8FD84A] tabular-nums">
                {formatDateKeyShortPT(hoveredCell.dateKey)} {selectedYear}
              </span>
              <span className="text-white/40">·</span>
              {hoveredCell.logs.length > 0 ? (
                <span className="text-white/95 font-medium">
                  {hoveredCell.logs.map((l) => l.workoutName).join(' + ')}
                </span>
              ) : (
                <span className="text-white/55">Sem treino registrado neste dia</span>
              )}
            </div>
          ) : (
            <span className="text-white/55">
              Passe o mouse ou toque em qualquer quadrado para ver a data e a ficha treinada.
            </span>
          )}
          <span className="text-[11px] text-white/55 tabular-nums shrink-0">
            {analytics.activeDaysCount} {analytics.activeDaysCount === 1 ? 'dia ativo' : 'dias ativos'}
          </span>
        </div>

        {/* Scrollable GitHub-style Grid */}
        <div className="overflow-x-auto pb-1">
          <div className="inline-block min-w-max">
            {/* Month labels row */}
            <div className="flex items-center pl-7 mb-1.5 relative h-4">
              {heatmapData.monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.weekIndex}`}
                  style={{ left: `${28 + m.weekIndex * 14}px` }}
                  className="absolute text-[10px] font-medium text-muted-foreground"
                >
                  {m.label}
                </span>
              ))}
            </div>

            <div className="flex gap-1.5">
              {/* Day-of-week labels (Dom..Sáb, displaying Seg/Qua/Sex) */}
              <div className="grid grid-rows-7 gap-[3px] text-[9px] text-muted-foreground pr-1 pt-[1px] select-none">
                <span className="h-[11px] leading-[11px]" />
                <span className="h-[11px] leading-[11px]">Seg</span>
                <span className="h-[11px] leading-[11px]" />
                <span className="h-[11px] leading-[11px]">Qua</span>
                <span className="h-[11px] leading-[11px]" />
                <span className="h-[11px] leading-[11px]">Sex</span>
                <span className="h-[11px] leading-[11px]" />
              </div>

              {/* Weeks columns */}
              <div className="flex gap-[3px]">
                {heatmapData.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {week.map((cell) => {
                      if (!cell.inYear) {
                        return <span key={cell.dateKey} className="h-[11px] w-[11px]" />;
                      }

                      const count = cell.logs.length;
                      const isSelected = hoveredCell?.dateKey === cell.dateKey;
                      const bgClass =
                        count >= 2
                          ? 'bg-[#A8F060] shadow-[0_0_6px_rgba(143,216,74,0.45)]'
                          : count === 1
                            ? 'bg-[#8FD84A]'
                            : 'bg-muted/80 dark:bg-[#1B1B24]';

                      const titleText =
                        count > 0
                          ? `${formatDateKeyShortPT(cell.dateKey)} ${selectedYear}: ${cell.logs
                              .map((l) => l.workoutName)
                              .join(', ')}`
                          : `${formatDateKeyShortPT(cell.dateKey)} ${selectedYear}: Sem treino`;

                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          title={titleText}
                          aria-label={titleText}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onFocus={() => setHoveredCell(cell)}
                          onClick={() => setHoveredCell(cell)}
                          className={`h-[11px] w-[11px] rounded-[2.5px] transition-transform ${bgClass} ${
                            cell.isToday ? 'ring-1 ring-[#8057E3] ring-offset-1 ring-offset-card' : ''
                          } ${isSelected ? 'scale-125 ring-1 ring-white' : 'hover:scale-125'}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
