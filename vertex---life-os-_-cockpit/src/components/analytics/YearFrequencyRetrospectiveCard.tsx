import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Calendar, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  ACTIVITY_PILLAR_META,
  ActivityTracker,
  formatDateKeyShortPT,
  getActivityLogDateKey,
  toDateKey,
} from '../../types/planner';
import { getActivityIcon } from './activityIcons';

interface YearFrequencyRetrospectiveCardProps {
  selectedYear: number;
  onSelectYear?: (year: number) => void;
}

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
] as const;

const MONTH_INITIAL_PT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

const WEEKDAY_LABELS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(128, 87, 227, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface DayCell {
  dateKey: string;
  inYear: boolean;
  count: number;
}

export const YearFrequencyRetrospectiveCard: React.FC<YearFrequencyRetrospectiveCardProps> = ({
  selectedYear,
  onSelectYear,
}) => {
  const { state, openReviewSection } = usePlanner();
  const [localYear, setLocalYear] = useState<number>(selectedYear);
  const [selectedTrackerId, setSelectedTrackerId] = useState<string>('all');
  const [hoveredDay, setHoveredDay] = useState<{ dateKey: string; count: number } | null>(null);

  // Sync with parent year when controlled
  const activeYear = onSelectYear ? selectedYear : localYear;
  const handleYearChange = (nextYear: number) => {
    if (onSelectYear) {
      onSelectYear(nextYear);
    } else {
      setLocalYear(nextYear);
    }
    setHoveredDay(null);
  };

  const currentYear = new Date().getFullYear();

  const availableYears = useMemo(() => {
    const set = new Set<number>([
      currentYear - 1,
      currentYear,
      currentYear + 1,
      activeYear,
    ]);
    for (const log of state.activity_logs) {
      const dk = getActivityLogDateKey(log.loggedAt);
      if (dk.length >= 4) {
        const y = Number(dk.slice(0, 4));
        if (Number.isFinite(y) && y >= 2020 && y <= 2100) {
          set.add(y);
        }
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [state.activity_logs, currentYear, activeYear]);

  const yearPrefix = `${activeYear}-`;

  // Logs belonging to the active year
  const logsInYear = useMemo(() => {
    return state.activity_logs.filter((log) =>
      getActivityLogDateKey(log.loggedAt).startsWith(yearPrefix)
    );
  }, [state.activity_logs, yearPrefix]);

  // Visible trackers: all non-archived trackers, plus any archived tracker that has logs in this year
  const visibleTrackers = useMemo(() => {
    const trackerIdsWithYearLogs = new Set(logsInYear.map((l) => l.trackerId));
    return state.activity_trackers.filter(
      (t) => !t.archived || trackerIdsWithYearLogs.has(t.id)
    );
  }, [state.activity_trackers, logsInYear]);

  // Ensure selectedTrackerId stays valid
  const effectiveTrackerId = useMemo(() => {
    if (selectedTrackerId === 'all') return 'all';
    return visibleTrackers.some((t) => t.id === selectedTrackerId)
      ? selectedTrackerId
      : 'all';
  }, [selectedTrackerId, visibleTrackers]);

  const selectedTracker: ActivityTracker | null = useMemo(() => {
    if (effectiveTrackerId === 'all') return null;
    return visibleTrackers.find((t) => t.id === effectiveTrackerId) ?? null;
  }, [effectiveTrackerId, visibleTrackers]);

  // Per-tracker monthly breakdown for the year
  const trackerRows = useMemo(() => {
    const byTracker = new Map<string, number[]>();
    for (const tracker of visibleTrackers) {
      byTracker.set(tracker.id, new Array(12).fill(0));
    }
    for (const log of logsInYear) {
      const months = byTracker.get(log.trackerId);
      if (!months) continue;
      const dk = getActivityLogDateKey(log.loggedAt);
      const monthIdx = Number(dk.slice(5, 7)) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        months[monthIdx] += 1;
      }
    }

    return visibleTrackers
      .map((tracker) => {
        const monthlyCounts = byTracker.get(tracker.id) ?? new Array(12).fill(0);
        const yearTotal = monthlyCounts.reduce((acc, v) => acc + v, 0);
        const maxMonth = Math.max(1, ...monthlyCounts);
        const activeMonths = monthlyCounts.filter((v) => v > 0).length;
        return {
          tracker,
          monthlyCounts,
          yearTotal,
          maxMonth,
          activeMonths,
        };
      })
      .sort((a, b) => b.yearTotal - a.yearTotal);
  }, [visibleTrackers, logsInYear]);

  // Aggregate summary across all visible trackers in the year
  const yearSummary = useMemo(() => {
    const visibleIds = new Set(visibleTrackers.map((t) => t.id));
    let total = 0;
    const monthsWithActivity = new Set<number>();

    for (const log of logsInYear) {
      if (!visibleIds.has(log.trackerId)) continue;
      total += 1;
      const m = Number(getActivityLogDateKey(log.loggedAt).slice(5, 7)) - 1;
      if (m >= 0 && m < 12) monthsWithActivity.add(m);
    }

    const topRow = trackerRows[0] && trackerRows[0].yearTotal > 0 ? trackerRows[0] : null;
    return {
      total,
      activeMonths: monthsWithActivity.size,
      topRow,
    };
  }, [visibleTrackers, logsInYear, trackerRows]);

  // Detailed single-activity data: monthly counts + 52/53-week daily heatmap grid
  const singleTrackerDetail = useMemo(() => {
    if (!selectedTracker) return null;

    const monthlyCounts = new Array(12).fill(0);
    const dayCounts = new Map<string, number>();
    let total = 0;

    for (const log of logsInYear) {
      if (log.trackerId !== selectedTracker.id) continue;
      const dk = getActivityLogDateKey(log.loggedAt);
      if (!dk) continue;
      total += 1;
      dayCounts.set(dk, (dayCounts.get(dk) ?? 0) + 1);
      const m = Number(dk.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) monthlyCounts[m] += 1;
    }

    const maxMonthCount = Math.max(0, ...monthlyCounts);
    const peakMonthIdx = maxMonthCount > 0 ? monthlyCounts.indexOf(maxMonthCount) : -1;
    const maxDayCount = Math.max(1, ...Array.from(dayCounts.values()));

    // Elapsed months in activeYear for realistic monthly average
    const now = new Date();
    const monthsDenominator =
      activeYear === now.getFullYear()
        ? Math.max(1, now.getMonth() + 1)
        : 12;
    const avgPerMonth = total / monthsDenominator;

    // Build 52/53 weeks grid (Sunday to Saturday rows)
    const jan1 = new Date(activeYear, 0, 1);
    const dec31 = new Date(activeYear, 11, 31);
    const startOffset = jan1.getDay(); // 0 = Sun
    const gridStart = new Date(activeYear, 0, 1 - startOffset);

    const weeks: DayCell[][] = [];
    const monthColMarkers: { col: number; label: string }[] = [];
    const seenMonths = new Set<number>();

    const cursor = new Date(gridStart);
    let colIdx = 0;
    while (cursor <= dec31 || cursor.getDay() !== 0) {
      const week: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const inYear = cursor.getFullYear() === activeYear;
        const dk = toDateKey(cursor);
        if (inYear && !seenMonths.has(cursor.getMonth()) && cursor.getDate() <= 7) {
          seenMonths.add(cursor.getMonth());
          monthColMarkers.push({ col: colIdx, label: MONTH_SHORT_PT[cursor.getMonth()] });
        }
        week.push({
          dateKey: dk,
          inYear,
          count: inYear ? dayCounts.get(dk) ?? 0 : 0,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
      colIdx += 1;
      if (colIdx > 55) break;
    }

    return {
      monthlyCounts,
      total,
      avgPerMonth,
      peakMonthIdx,
      maxMonthCount,
      maxDayCount,
      weeks,
      monthColMarkers,
    };
  }, [selectedTracker, logsInYear, activeYear]);

  const getIntensityAlpha = (count: number, max: number): number => {
    if (count <= 0) return 0;
    const ratio = count / Math.max(1, max);
    if (ratio <= 0.25) return 0.3;
    if (ratio <= 0.55) return 0.55;
    if (ratio <= 0.8) return 0.78;
    return 1;
  };

  return (
    <section
      aria-label="Retrospectiva de Frequência"
      className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 sm:p-5 lg:p-6 shadow-xs space-y-5 w-full max-w-full overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
              Retrospectiva de Frequência
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Total anual e constância mês a mês das suas atividades livres e hobbies.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto shrink-0">
          <div className="flex flex-wrap items-center gap-2">
          {/* Year selector */}
          <div className="inline-flex items-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => handleYearChange(activeYear - 1)}
              aria-label="Ano anterior"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Selecionar ano da retrospectiva"
              value={activeYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="bg-transparent px-1.5 text-xs font-mono font-semibold text-[var(--text-main)] tabular-nums focus:outline-none cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y} className="bg-[var(--card-bg)] text-[var(--text-main)]">
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleYearChange(activeYear + 1)}
              aria-label="Próximo ano"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Discreet shortcut to Revisão & Analytics > Frequência de Atividades */}
          <button
            type="button"
            onClick={() => openReviewSection('frequency')}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-transparent px-3 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Gerenciar atividades</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </button>
          </div>

          {/* Activity selector */}
          {visibleTrackers.length > 0 && (
            <select
              aria-label="Filtrar atividade na retrospectiva"
              value={effectiveTrackerId}
              onChange={(e) => {
                setSelectedTrackerId(e.target.value);
                setHoveredDay(null);
              }}
              className="h-8 w-full sm:w-auto sm:max-w-[200px] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 cursor-pointer"
            >
              <option value="all" className="bg-[var(--card-bg)] text-[var(--text-main)]">
                Todas as atividades
              </option>
              {visibleTrackers.map((t) => (
                <option
                  key={t.id}
                  value={t.id}
                  className="bg-[var(--card-bg)] text-[var(--text-main)]"
                >
                  {t.title}
                  {t.archived ? ' (arquivada)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Empty State */}
      {visibleTrackers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/40 px-5 py-8 text-center space-y-3">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-muted)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <p className="text-sm font-medium text-[var(--text-main)]">
              Nenhuma atividade monitorada ainda
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Crie contadores rápidos para hobbies, esportes ou práticas livres e acompanhe sua
              constância ao longo de {activeYear}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openReviewSection('frequency')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span>Abrir Frequência de Atividades</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : effectiveTrackerId === 'all' ? (
        /* ALL ACTIVITIES OVERVIEW */
        <div className="space-y-4">
          {/* Compact summary strip */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-3 sm:gap-x-5 sm:gap-y-2 border-y border-[var(--card-border)] py-3 text-xs">
            <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)] opacity-75 sm:order-2">
                {yearSummary.total === 1 ? 'registro' : 'registros'} em {activeYear}
              </span>
              <span className="font-mono text-base font-semibold text-[var(--text-main)] tabular-nums sm:order-1">
                {yearSummary.total}
              </span>
            </div>
            <span className="hidden sm:inline text-[var(--card-border)]">•</span>
            <div className="min-w-0 border-l border-[var(--card-border)] pl-3 sm:border-l-0 sm:pl-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)] opacity-75 sm:order-2">
                meses ativos
              </span>
              <span className="font-mono text-base sm:text-sm font-semibold text-[var(--text-main)] tabular-nums sm:order-1">
                {yearSummary.activeMonths}/12
              </span>
            </div>
            {yearSummary.topRow && (
              <>
                <span className="hidden sm:inline text-[var(--card-border)]">•</span>
                <div className="col-span-2 sm:col-span-1 pt-2 border-t border-[var(--card-border)]/70 sm:pt-0 sm:border-t-0 flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-[11px] sm:text-xs text-[var(--text-muted)] shrink-0">
                    Mais frequente:
                  </span>
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: ACTIVITY_PILLAR_META[yearSummary.topRow.tracker.pillar].hex,
                    }}
                  />
                  <span className="font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {yearSummary.topRow.tracker.title}
                  </span>
                  <span className="font-mono text-[var(--text-muted)] tabular-nums shrink-0 whitespace-nowrap">
                    ({yearSummary.topRow.yearTotal}x)
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Compact activity rows with 12-month mini heatmap */}
          <div className="divide-y divide-[var(--card-border)]">
            {trackerRows.map(({ tracker, monthlyCounts, yearTotal, maxMonth }) => {
              const IconComp = getActivityIcon(tracker.icon);
              const pillarMeta = ACTIVITY_PILLAR_META[tracker.pillar];
              const annualGoalLabel =
                tracker.goalCount && tracker.goalPeriod === 'year'
                  ? `/${tracker.goalCount}`
                  : '';

              return (
                <button
                  key={tracker.id}
                  type="button"
                  onClick={() => {
                    setSelectedTrackerId(tracker.id);
                    setHoveredDay(null);
                  }}
                  className="w-full py-3.5 first:pt-1 last:pb-1 text-left flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between group hover:bg-[var(--bg-surface)]/50 px-1 sm:-mx-2 sm:px-2 rounded-xl transition-colors cursor-pointer"
                >
                  {/* Left: Identity + annual total */}
                  <div className="flex items-start sm:items-center justify-between gap-3 w-full lg:w-auto lg:min-w-[230px] lg:max-w-[280px] lg:flex-1">
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] shrink-0">
                        <IconComp
                          className="h-4 w-4"
                          style={{ color: pillarMeta.hex }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: pillarMeta.hex }}
                            aria-hidden="true"
                          />
                          <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug group-hover:text-[var(--accent)] transition-colors">
                            {tracker.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {pillarMeta.label}
                          {tracker.archived ? ' • Arquivada' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 lg:pr-2">
                      <p className="font-mono text-sm font-semibold text-[var(--text-main)] tabular-nums whitespace-nowrap">
                        {yearTotal}
                        <span className="text-xs font-normal text-[var(--text-muted)]">
                          {annualGoalLabel || 'x'}
                        </span>
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">no ano</p>
                    </div>
                  </div>

                  {/* Right: 12-month Jan-Dez mini intensity strip */}
                  <div className="w-full lg:w-auto overflow-x-auto touch-scroll-x pb-2 lg:pb-0">
                    <div className="grid grid-cols-12 gap-1.5 min-w-[320px] sm:min-w-[336px]">
                      {monthlyCounts.map((count, mIdx) => {
                        const alpha = getIntensityAlpha(count, maxMonth);
                        return (
                          <div
                            key={mIdx}
                            title={`${tracker.title} • ${MONTH_SHORT_PT[mIdx]} ${activeYear}: ${count} ${count === 1 ? 'registro' : 'registros'}`}
                            className="flex flex-col items-center gap-1"
                          >
                            <div
                              className="h-6 w-full rounded-md border flex items-center justify-center transition-transform group-hover:scale-[1.02]"
                              style={
                                count > 0
                                  ? {
                                      backgroundColor: hexToRgba(pillarMeta.hex, alpha),
                                      borderColor: hexToRgba(
                                        pillarMeta.hex,
                                        Math.min(1, alpha + 0.15)
                                      ),
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor: 'var(--card-border)',
                                    }
                              }
                            >
                              {count > 0 && (
                                <span
                                  className="font-mono text-[10px] font-semibold tabular-nums"
                                  style={{
                                    color: alpha >= 0.65 ? '#FFFFFF' : 'var(--text-main)',
                                  }}
                                >
                                  {count}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[var(--text-muted)] leading-none">
                              {MONTH_INITIAL_PT[mIdx]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* SINGLE ACTIVITY DETAILED VIEW */
        selectedTracker &&
        singleTrackerDetail && (() => {
          const IconComp = getActivityIcon(selectedTracker.icon);
          const pillarMeta = ACTIVITY_PILLAR_META[selectedTracker.pillar];
          const maxMonth = Math.max(1, singleTrackerDetail.maxMonthCount);

          return (
            <div className="space-y-5">
              {/* Selected activity bar + 3 compact KPIs */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-y border-[var(--card-border)] py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] shrink-0">
                    <IconComp
                      className="h-4 w-4"
                      style={{ color: pillarMeta.hex }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: pillarMeta.hex }}
                      />
                      <h3 className="text-sm sm:text-base font-semibold text-[var(--text-main)] break-words">
                        {selectedTracker.title}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{pillarMeta.label}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-3 sm:gap-x-5 sm:gap-y-2 text-xs w-full sm:w-auto">
                  <div className="min-w-0">
                    <p className="text-[11px] text-[var(--text-muted)] opacity-75">Total em {activeYear}</p>
                    <p className="font-mono text-base font-semibold text-[var(--text-main)] tabular-nums">
                      {singleTrackerDetail.total}x
                    </p>
                  </div>
                  <div className="min-w-0 border-l border-[var(--card-border)] pl-3 sm:border-l-0 sm:pl-0">
                    <p className="text-[11px] text-[var(--text-muted)] opacity-75">Média mensal</p>
                    <p className="font-mono text-base font-semibold text-[var(--text-main)] tabular-nums">
                      {singleTrackerDetail.avgPerMonth.toFixed(1).replace('.', ',')}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 min-w-0 pt-2 border-t border-[var(--card-border)]/70 sm:pt-0 sm:border-t-0">
                    <p className="text-[11px] text-[var(--text-muted)] opacity-75">Mês mais ativo</p>
                    <p className="font-mono text-base font-semibold text-[var(--text-main)] tabular-nums">
                      {singleTrackerDetail.peakMonthIdx >= 0
                        ? `${MONTH_SHORT_PT[singleTrackerDetail.peakMonthIdx]} (${singleTrackerDetail.maxMonthCount}x)`
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 12-Month intensity strip */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Volume mensal ({activeYear})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTrackerId('all')}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Ver todas as atividades
                  </button>
                </div>
                <div className="w-full overflow-x-auto touch-scroll-x pb-2">
                  <div className="grid grid-cols-12 gap-1.5 min-w-[380px]">
                    {singleTrackerDetail.monthlyCounts.map((count, mIdx) => {
                      const alpha = getIntensityAlpha(count, maxMonth);
                      return (
                        <div
                          key={mIdx}
                          className="flex flex-col items-center gap-1"
                          title={`${MONTH_SHORT_PT[mIdx]} ${activeYear}: ${count} ${count === 1 ? 'registro' : 'registros'}`}
                        >
                          <div
                            className="h-9 w-full rounded-lg border flex items-center justify-center"
                            style={
                              count > 0
                                ? {
                                    backgroundColor: hexToRgba(pillarMeta.hex, alpha),
                                    borderColor: hexToRgba(
                                      pillarMeta.hex,
                                      Math.min(1, alpha + 0.15)
                                    ),
                                  }
                                : {
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--card-border)',
                                  }
                            }
                          >
                            <span
                              className="font-mono text-xs font-semibold tabular-nums"
                              style={{
                                color:
                                  count === 0
                                    ? 'var(--text-muted)'
                                    : alpha >= 0.65
                                      ? '#FFFFFF'
                                      : 'var(--text-main)',
                              }}
                            >
                              {count}
                            </span>
                          </div>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {MONTH_SHORT_PT[mIdx]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 52-Week Annual Daily Heatmap */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Mapa de constância diária ({activeYear})
                  </span>
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums min-h-[16px]">
                    {hoveredDay
                      ? `${formatDateKeyShortPT(hoveredDay.dateKey)} • ${hoveredDay.count} ${
                          hoveredDay.count === 1 ? 'registro' : 'registros'
                        }`
                      : 'Passe o cursor sobre um dia para ver detalhes'}
                  </span>
                </div>

                <div className="w-full overflow-x-auto touch-scroll-x pb-2">
                  <div className="inline-flex flex-col gap-1 min-w-max">
                    {/* Month labels aligned to week columns */}
                    <div className="flex items-center gap-[3px] pl-5 h-4 relative">
                      {singleTrackerDetail.weeks.map((_, colIdx) => {
                        const marker = singleTrackerDetail.monthColMarkers.find(
                          (m) => m.col === colIdx
                        );
                        return (
                          <div
                            key={colIdx}
                            className="w-[11px] text-[10px] text-[var(--text-muted)] leading-none overflow-visible whitespace-nowrap"
                          >
                            {marker ? marker.label : ''}
                          </div>
                        );
                      })}
                    </div>

                    {/* Grid rows */}
                    <div className="flex gap-1.5">
                      {/* Weekday labels */}
                      <div className="flex flex-col gap-[3px] w-3.5 shrink-0">
                        {WEEKDAY_LABELS_PT.map((label, idx) => (
                          <span
                            key={idx}
                            className="h-[11px] text-[9px] leading-[11px] text-[var(--text-muted)] text-right"
                          >
                            {idx === 1 || idx === 3 || idx === 5 ? label : ''}
                          </span>
                        ))}
                      </div>

                      {/* Week columns */}
                      <div className="flex gap-[3px]">
                        {singleTrackerDetail.weeks.map((week, wIdx) => (
                          <div key={wIdx} className="flex flex-col gap-[3px]">
                            {week.map((cell) => {
                              if (!cell.inYear) {
                                return (
                                  <div
                                    key={cell.dateKey}
                                    className="h-[11px] w-[11px] rounded-[2.5px] opacity-0"
                                  />
                                );
                              }
                              const alpha = getIntensityAlpha(
                                cell.count,
                                singleTrackerDetail.maxDayCount
                              );
                              return (
                                <button
                                  key={cell.dateKey}
                                  type="button"
                                  onMouseEnter={() =>
                                    setHoveredDay({
                                      dateKey: cell.dateKey,
                                      count: cell.count,
                                    })
                                  }
                                  onFocus={() =>
                                    setHoveredDay({
                                      dateKey: cell.dateKey,
                                      count: cell.count,
                                    })
                                  }
                                  onMouseLeave={() => setHoveredDay(null)}
                                  aria-label={`${formatDateKeyShortPT(cell.dateKey)}: ${cell.count} registros`}
                                  className="h-[11px] w-[11px] rounded-[2.5px] border transition-transform hover:scale-125 focus:outline-none"
                                  style={
                                    cell.count > 0
                                      ? {
                                          backgroundColor: hexToRgba(pillarMeta.hex, alpha),
                                          borderColor: hexToRgba(
                                            pillarMeta.hex,
                                            Math.min(1, alpha + 0.15)
                                          ),
                                        }
                                      : {
                                          backgroundColor: 'var(--bg-surface)',
                                          borderColor: 'var(--card-border)',
                                        }
                                  }
                                />
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Intensity legend */}
                <div className="flex items-center justify-end gap-1.5 text-[10px] text-[var(--text-muted)]">
                  <span>Menos</span>
                  {[0, 0.3, 0.55, 0.78, 1].map((alpha, idx) => (
                    <span
                      key={idx}
                      className="h-2.5 w-2.5 rounded-[2.5px] border"
                      style={
                        alpha === 0
                          ? {
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--card-border)',
                            }
                          : {
                              backgroundColor: hexToRgba(pillarMeta.hex, alpha),
                              borderColor: hexToRgba(pillarMeta.hex, Math.min(1, alpha + 0.15)),
                            }
                      }
                    />
                  ))}
                  <span>Mais</span>
                </div>
              </div>
            </div>
          );
        })()
      )}
    </section>
  );
};
