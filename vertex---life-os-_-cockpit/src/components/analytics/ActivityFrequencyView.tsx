import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  History,
  MoreHorizontal,
  Plus,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  ACTIVITY_GOAL_PERIOD_LABELS,
  ACTIVITY_PILLAR_META,
  ActivityTracker,
  addDaysToDateKey,
  formatDateKeyShortPT,
  getActivityCounts,
  getActivityLogDateKey,
  getTodayDateKey,
  getWeekBoundsForDateKey,
  parseDateKey,
} from '../../types/planner';
import { getActivityIcon } from './activityIcons';
import { ActivityTrackerModal } from './ActivityTrackerModal';
import { ActivityLogModal } from './ActivityLogModal';

type EvolutionPeriod = 'week' | 'month' | 'year';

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
] as const;

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLogTime(loggedAt: string): string {
  const match = loggedAt.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

interface BarBucket {
  id: string;
  label: string;
  fullLabel: string;
  count: number;
  minutes: number;
  isCurrent: boolean;
}

export const ActivityFrequencyView: React.FC = () => {
  const {
    state,
    addActivityTracker,
    updateActivityTracker,
    toggleArchiveActivityTracker,
    deleteActivityTracker,
    logActivity,
    deleteActivityLog,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const weekStartsOn = state.settings.weekStartsOn ?? 'monday';

  const trackers = state.activity_trackers ?? [];
  const logs = state.activity_logs ?? [];

  const [showArchived, setShowArchived] = useState(false);
  const [trackerModalOpen, setTrackerModalOpen] = useState(false);
  const [editingTracker, setEditingTracker] = useState<ActivityTracker | null>(null);

  const [logModalState, setLogModalState] = useState<{
    open: boolean;
    mode: 'log' | 'history';
    trackerId: string | null;
  }>({ open: false, mode: 'log', trackerId: null });

  // Open dropdown menu ID per card
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pulseTrackerId, setPulseTrackerId] = useState<string | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  // Evolution dashboard state
  const [selectedTrackerId, setSelectedTrackerId] = useState<string>('all');
  const [evolutionPeriod, setEvolutionPeriod] = useState<EvolutionPeriod>('year');
  const [periodOffset, setPeriodOffset] = useState<number>(0);
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-activity-menu]')) {
        setOpenMenuId(null);
        setConfirmDeleteId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  // Reset selectedTrackerId if deleted
  useEffect(() => {
    if (selectedTrackerId !== 'all' && !trackers.some((t) => t.id === selectedTrackerId)) {
      setSelectedTrackerId('all');
    }
  }, [selectedTrackerId, trackers]);

  const activeTrackers = useMemo(() => trackers.filter((t) => !t.archived), [trackers]);
  const archivedTrackers = useMemo(() => trackers.filter((t) => t.archived), [trackers]);
  const visibleTrackers = showArchived ? trackers : activeTrackers;

  const trackerMap = useMemo(() => new Map(trackers.map((t) => [t.id, t])), [trackers]);

  const handleQuickPlusOne = (tracker: ActivityTracker) => {
    logActivity({ trackerId: tracker.id });
    setPulseTrackerId(tracker.id);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulseTrackerId(null);
    }, 750);
  };

  const openCreateModal = () => {
    setEditingTracker(null);
    setTrackerModalOpen(true);
  };

  const openEditModal = (tracker: ActivityTracker) => {
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setEditingTracker(tracker);
    setTrackerModalOpen(true);
  };

  const openLogModal = (trackerId: string, mode: 'log' | 'history') => {
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setLogModalState({ open: true, mode, trackerId });
  };

  // Evolution Panel analytics calculation
  const evolution = useMemo(() => {
    const selectedTracker =
      selectedTrackerId === 'all' ? null : trackerMap.get(selectedTrackerId) ?? null;
    const accentHex = selectedTracker
      ? ACTIVITY_PILLAR_META[selectedTracker.pillar].hex
      : 'var(--accent)';

    const filteredAllLogs = logs.filter((l) => {
      if (selectedTracker) return l.trackerId === selectedTracker.id;
      const t = trackerMap.get(l.trackerId);
      return Boolean(t && (!t.archived || showArchived));
    });

    let rangeStartKey = '';
    let rangeEndKey = '';
    let rangeLabel = '';
    let buckets: BarBucket[] = [];

    if (evolutionPeriod === 'week') {
      const refKey = addDaysToDateKey(todayKey, periodOffset * 7);
      const { startKey, endKey } = getWeekBoundsForDateKey(refKey, weekStartsOn);
      rangeStartKey = startKey;
      rangeEndKey = endKey;
      rangeLabel = `${formatDateKeyShortPT(startKey)} – ${formatDateKeyShortPT(endKey)}`;

      buckets = Array.from({ length: 7 }, (_, i) => {
        const dk = addDaysToDateKey(startKey, i);
        const dt = parseDateKey(dk);
        const dow = dt.getDay();
        const dayLogs = filteredAllLogs.filter((l) => getActivityLogDateKey(l.loggedAt) === dk);
        const minutes = dayLogs.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
        return {
          id: dk,
          label: WEEKDAY_SHORT_PT[dow],
          fullLabel: `${WEEKDAY_SHORT_PT[dow]}, ${formatDateKeyShortPT(dk)}`,
          count: dayLogs.length,
          minutes,
          isCurrent: dk === todayKey,
        };
      });
    } else if (evolutionPeriod === 'month') {
      const refDate = new Date(todayDate.getFullYear(), todayDate.getMonth() + periodOffset, 1, 12);
      const year = refDate.getFullYear();
      const monthIdx = refDate.getMonth();
      const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
      rangeStartKey = `${year}-${pad2(monthIdx + 1)}-01`;
      rangeEndKey = `${year}-${pad2(monthIdx + 1)}-${pad2(daysInMonth)}`;
      rangeLabel = `${MONTH_FULL_PT[monthIdx]} ${year}`;

      buckets = Array.from({ length: daysInMonth }, (_, i) => {
        const dayNum = i + 1;
        const dk = `${year}-${pad2(monthIdx + 1)}-${pad2(dayNum)}`;
        const dayLogs = filteredAllLogs.filter((l) => getActivityLogDateKey(l.loggedAt) === dk);
        const minutes = dayLogs.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
        return {
          id: dk,
          label: String(dayNum),
          fullLabel: `${pad2(dayNum)}/${pad2(monthIdx + 1)}/${year}`,
          count: dayLogs.length,
          minutes,
          isCurrent: dk === todayKey,
        };
      });
    } else {
      const targetYear = todayDate.getFullYear() + periodOffset;
      rangeStartKey = `${targetYear}-01-01`;
      rangeEndKey = `${targetYear}-12-31`;
      rangeLabel = String(targetYear);

      buckets = Array.from({ length: 12 }, (_, mIdx) => {
        const prefix = `${targetYear}-${pad2(mIdx + 1)}`;
        const monthLogs = filteredAllLogs.filter((l) =>
          getActivityLogDateKey(l.loggedAt).startsWith(prefix)
        );
        const minutes = monthLogs.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
        return {
          id: prefix,
          label: MONTH_SHORT_PT[mIdx],
          fullLabel: `${MONTH_FULL_PT[mIdx]} ${targetYear}`,
          count: monthLogs.length,
          minutes,
          isCurrent: todayKey.startsWith(prefix),
        };
      });
    }

    const periodLogs = filteredAllLogs
      .filter((l) => {
        const dk = getActivityLogDateKey(l.loggedAt);
        return dk >= rangeStartKey && dk <= rangeEndKey;
      })
      .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));

    const totalPeriodCount = periodLogs.length;
    const totalPeriodMinutes = periodLogs.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);

    // Average calculation
    let averageValue = '0';
    let averageUnitLabel = '';
    if (evolutionPeriod === 'week') {
      averageValue = (totalPeriodCount / 7).toLocaleString('pt-BR', {
        maximumFractionDigits: 1,
      });
      averageUnitLabel = 'por dia na semana';
    } else if (evolutionPeriod === 'month') {
      const weeksInMonth = Math.max(1, buckets.length / 7);
      averageValue = (totalPeriodCount / weeksInMonth).toLocaleString('pt-BR', {
        maximumFractionDigits: 1,
      });
      averageUnitLabel = 'por semana no mês';
    } else {
      const targetYear = todayDate.getFullYear() + periodOffset;
      const elapsedMonths =
        targetYear === todayDate.getFullYear()
          ? Math.max(1, todayDate.getMonth() + 1)
          : targetYear < todayDate.getFullYear()
            ? 12
            : 1;
      averageValue = (totalPeriodCount / elapsedMonths).toLocaleString('pt-BR', {
        maximumFractionDigits: 1,
      });
      averageUnitLabel =
        targetYear === todayDate.getFullYear()
          ? `por mês (${elapsedMonths} ${elapsedMonths === 1 ? 'mês' : 'meses'} corridos)`
          : 'por mês no ano';
    }

    // Best weekly streak across active history OR peak bucket in period
    const activeWeekStarts = new Set<string>();
    for (const l of filteredAllLogs) {
      const dk = getActivityLogDateKey(l.loggedAt);
      if (dk) {
        activeWeekStarts.add(getWeekBoundsForDateKey(dk, weekStartsOn).startKey);
      }
    }
    const sortedWeeks = Array.from(activeWeekStarts).sort();
    let bestWeekStreak = 0;
    let runStreak = 0;
    let prevWeekStart: string | null = null;
    for (const ws of sortedWeeks) {
      if (prevWeekStart && addDaysToDateKey(prevWeekStart, 7) === ws) {
        runStreak += 1;
      } else {
        runStreak = 1;
      }
      if (runStreak > bestWeekStreak) bestWeekStreak = runStreak;
      prevWeekStart = ws;
    }

    const peakBucket = buckets.reduce<BarBucket | null>(
      (best, b) => (b.count > 0 && (!best || b.count > best.count) ? b : best),
      null
    );

    const maxBarCount = Math.max(2, ...buckets.map((b) => b.count));

    return {
      selectedTracker,
      accentHex,
      rangeLabel,
      buckets,
      periodLogs,
      totalPeriodCount,
      totalPeriodMinutes,
      averageValue,
      averageUnitLabel,
      bestWeekStreak,
      peakBucket,
      maxBarCount,
    };
  }, [
    selectedTrackerId,
    trackerMap,
    logs,
    showArchived,
    evolutionPeriod,
    periodOffset,
    todayKey,
    todayDate,
    weekStartsOn,
  ]);

  const inspectedBucket =
    evolution.buckets.find((b) => b.id === selectedBucketId) ??
    evolution.buckets.find((b) => b.isCurrent) ??
    evolution.buckets[evolution.buckets.length - 1] ??
    null;

  const activeLogModalTracker = logModalState.trackerId
    ? trackerMap.get(logModalState.trackerId) ?? null
    : null;

  // Compute SVG chart dimensions dynamically for crisp layout across Week (7), Year (12), Month (28-31)
  const svgWidth = evolutionPeriod === 'month' ? 680 : 560;
  const svgHeight = 196;
  const plotLeft = 30;
  const plotRight = svgWidth - 10;
  const plotWidth = plotRight - plotLeft;
  const baselineY = 148;
  const maxBarH = 118;

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
            Frequência de Atividades
          </h2>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Contadores rápidos em 1 clique para práticas livres, esportes e hobbies sem horário fixo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {archivedTrackers.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors min-h-[38px] cursor-pointer whitespace-nowrap ${
                showArchived
                  ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-main)]'
                  : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Archive className="h-3.5 w-3.5 shrink-0" />
              <span>Arquivadas ({archivedTrackers.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Nova Atividade</span>
          </button>
        </div>
      </div>

      {/* Activity Cards Grid */}
      {visibleTrackers.length === 0 ? (
        <section className="bento rounded-2xl p-8 sm:p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Nenhuma atividade monitorada ainda
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto whitespace-normal break-words leading-relaxed">
            Crie contadores rápidos para acompanhar quantas vezes você joga futebol, toca violão,
            lê ou pratica qualquer hobby durante a semana, mês e ano.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Criar primeira atividade</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleTrackers.map((tracker) => {
            const pillarMeta = ACTIVITY_PILLAR_META[tracker.pillar];
            const IconComp = getActivityIcon(tracker.icon);
            const counts = getActivityCounts(logs, tracker.id, todayKey, weekStartsOn);
            const isPulsing = pulseTrackerId === tracker.id;
            const isMenuOpen = openMenuId === tracker.id;

            let goalCurrent = 0;
            let goalPct = 0;
            let goalLabel = '';
            if (tracker.goalCount && tracker.goalPeriod) {
              goalCurrent =
                tracker.goalPeriod === 'week'
                  ? counts.weekCount
                  : tracker.goalPeriod === 'month'
                    ? counts.monthCount
                    : counts.yearCount;
              goalPct = Math.min(100, Math.round((goalCurrent / tracker.goalCount) * 100));
              goalLabel = `${goalCurrent} / ${tracker.goalCount} ${ACTIVITY_GOAL_PERIOD_LABELS[tracker.goalPeriod].inPeriod}`;
            }

            return (
              <article
                key={tracker.id}
                className={`bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 w-full max-w-full min-w-0 relative transition-colors ${
                  tracker.archived ? 'opacity-65' : ''
                }`}
              >
                {/* Header: Icon + Pillar + Title + Action Menu */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] shrink-0">
                      <IconComp
                        className="h-4 w-4 shrink-0"
                        style={{ color: pillarMeta.hex }}
                      />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: pillarMeta.hex }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{pillarMeta.label}</span>
                        {tracker.archived && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">Arquivada</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-[15px] font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                        {tracker.title}
                      </h3>
                    </div>
                  </div>

                  {/* Card Overflow Menu */}
                  <div className="relative shrink-0" data-activity-menu>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setOpenMenuId((prev) => (prev === tracker.id ? null : tracker.id));
                      }}
                      aria-label={`Opções de ${tracker.title}`}
                      aria-expanded={isMenuOpen}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:border-[var(--card-border)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-9 z-30 w-52 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1.5 shadow-lg space-y-0.5">
                        <button
                          type="button"
                          onClick={() => openLogModal(tracker.id, 'log')}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          <CalendarPlus className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                          <span>Registrar data / nota</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openLogModal(tracker.id, 'history')}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          <History className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                          <span>Ver histórico</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(tracker)}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                          <span>Editar atividade</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleArchiveActivityTracker(tracker.id);
                            setOpenMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          {tracker.archived ? (
                            <>
                              <ArchiveRestore className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                              <span>Restaurar</span>
                            </>
                          ) : (
                            <>
                              <Archive className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                              <span>Arquivar</span>
                            </>
                          )}
                        </button>

                        <div className="my-1 border-t border-[var(--card-border)]" />

                        {confirmDeleteId === tracker.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteActivityTracker(tracker.id);
                              setOpenMenuId(null);
                              setConfirmDeleteId(null);
                            }}
                            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--coral)] bg-[var(--bg-surface)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Confirmar exclusão</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tracker.id)}
                            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--coral)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Excluir</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Compact Scoreboard + Optional Progress Bar */}
                <div className="space-y-2.5">
                  {/* Mobile (< sm): structured 3-column scoreboard so metrics never wrap with dangling bullets */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--card-border)]/70 bg-[var(--bg-surface)]/50 px-3 py-2 sm:hidden">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-tight">
                        Semana
                      </span>
                      <span className="block mt-0.5 font-mono text-base font-semibold text-[var(--text-main)] tabular-nums leading-tight">
                        {counts.weekCount}
                      </span>
                    </div>
                    <div className="min-w-0 border-l border-[var(--card-border)]/70 pl-2.5">
                      <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-tight">
                        Mês
                      </span>
                      <span className="block mt-0.5 font-mono text-base font-semibold text-[var(--text-main)] tabular-nums leading-tight">
                        {counts.monthCount}
                      </span>
                    </div>
                    <div className="min-w-0 border-l border-[var(--card-border)]/70 pl-2.5">
                      <span className="block text-[11px] text-[var(--text-muted)] opacity-75 leading-tight">
                        Ano
                      </span>
                      <span className="block mt-0.5 font-mono text-base font-semibold text-[var(--text-main)] tabular-nums leading-tight">
                        {counts.yearCount}
                      </span>
                    </div>
                  </div>

                  {/* Desktop (sm+): compact inline scoreboard */}
                  <div className="hidden sm:flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                    <span>
                      <strong className="font-mono text-[var(--text-main)]">
                        {counts.weekCount}
                      </strong>{' '}
                      na semana
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>
                      <strong className="font-mono text-[var(--text-main)]">
                        {counts.monthCount}
                      </strong>{' '}
                      no mês
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>
                      <strong className="font-mono text-[var(--text-main)]">
                        {counts.yearCount}
                      </strong>{' '}
                      no ano
                    </span>
                  </div>

                  {tracker.goalCount && tracker.goalPeriod && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                        <span className="min-w-0 break-words">{goalLabel}</span>
                        <span className="shrink-0 whitespace-nowrap">{goalPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${goalPct}%`,
                            backgroundColor: pillarMeta.hex,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Action Row: Quick +1 CTA + Subtle Details Trigger */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)]">
                  <button
                    type="button"
                    onClick={() => openLogModal(tracker.id, 'log')}
                    className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer truncate"
                  >
                    + Data / nota
                  </button>

                  {!tracker.archived && (
                    <button
                      type="button"
                      onClick={() => handleQuickPlusOne(tracker)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-3.5 py-2 text-xs font-mono font-semibold tabular-nums transition-all min-h-[36px] min-w-[68px] shrink-0 cursor-pointer active:scale-[0.96] ${
                        isPulsing
                          ? 'bg-[var(--lime)] text-[#050507]'
                          : 'bg-[var(--accent)] text-white hover:opacity-90'
                      }`}
                    >
                      {isPulsing ? (
                        <>
                          <Check className="h-3.5 w-3.5 stroke-[2.75] shrink-0" />
                          <span>+1</span>
                        </>
                      ) : (
                        <span>+1</span>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Evolution Panel */}
      <section className="bento rounded-2xl p-4 sm:p-5 space-y-5 w-full max-w-full min-w-0 overflow-hidden">
        {/* Panel Header & Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[var(--card-border)]">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
              Painel de Evolução
            </h3>
            <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
              Compare frequência acumulada por semana, mês ou ano e acompanhe os lançamentos recentes.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto shrink-0">
            {/* Activity Selector */}
            <select
              aria-label="Filtrar atividade no painel de evolução"
              value={selectedTrackerId}
              onChange={(e) => {
                setSelectedTrackerId(e.target.value);
                setSelectedBucketId(null);
              }}
              className="w-full sm:w-auto sm:max-w-[210px] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] min-h-[36px] cursor-pointer"
            >
              <option value="all">Todas as atividades</option>
              {trackers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                  {t.archived ? ' (arquivada)' : ''}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">

            {/* Period Segmented Filter */}
            <div
              role="tablist"
              aria-label="Período do painel de evolução"
              className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-1"
            >
              {(
                [
                  { id: 'week', label: 'Semana' },
                  { id: 'month', label: 'Mês' },
                  { id: 'year', label: 'Ano' },
                ] as { id: EvolutionPeriod; label: string }[]
              ).map((p) => {
                const active = evolutionPeriod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setEvolutionPeriod(p.id);
                      setPeriodOffset(0);
                      setSelectedBucketId(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Period Prev / Next */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-1 py-1">
              <button
                type="button"
                onClick={() => {
                  setPeriodOffset((v) => v - 1);
                  setSelectedBucketId(null);
                }}
                aria-label="Período anterior"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeriodOffset(0);
                  setSelectedBucketId(null);
                }}
                className="px-2 text-[11px] font-mono font-semibold text-[var(--text-main)] tabular-nums whitespace-nowrap cursor-pointer"
                title="Voltar ao período atual"
              >
                {evolution.rangeLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeriodOffset((v) => v + 1);
                  setSelectedBucketId(null);
                }}
                aria-label="Próximo período"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card)] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            </div>
          </div>
        </div>

        {/* 3 Compact KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5 space-y-1 min-w-0">
            <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] opacity-80 leading-snug">
              Total no Período
            </span>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[var(--text-main)] tabular-nums">
              {evolution.totalPeriodCount}
              <span className="text-xs font-sans font-normal text-[var(--text-muted)] ml-1">
                {evolution.totalPeriodCount === 1 ? 'vez' : 'vezes'}
              </span>
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums break-words leading-snug">
              {evolution.totalPeriodMinutes > 0
                ? `${evolution.totalPeriodMinutes} min registrados`
                : evolution.rangeLabel}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5 space-y-1 min-w-0">
            <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] opacity-80 leading-snug">
              Média
            </span>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[var(--text-main)] tabular-nums">
              {evolution.averageValue}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
              {evolution.averageUnitLabel}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5 space-y-1 min-w-0">
            <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] opacity-80 leading-snug">
              {evolution.peakBucket ? 'Pico & Consistência' : 'Maior Sequência'}
            </span>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[var(--text-main)] tabular-nums">
              {evolution.peakBucket
                ? `${evolution.peakBucket.count}x`
                : `${evolution.bestWeekStreak} sem`}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
              {evolution.peakBucket
                ? `${evolution.peakBucket.fullLabel} · recorde ${evolution.bestWeekStreak} sem seguidas`
                : 'Semanas consecutivas ativas'}
            </p>
          </div>
        </div>

        {/* Responsive SVG Bar Chart */}
        <div className="space-y-3">
          <div className="w-full overflow-x-auto touch-scroll-x pb-2">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className={`w-full h-auto overflow-visible ${
                evolutionPeriod === 'month' ? 'min-w-[560px]' : 'min-w-[420px]'
              }`}
              role="img"
              aria-label={`Gráfico de frequência de atividades (${evolution.rangeLabel})`}
            >
              {/* Reference Horizontal Gridlines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = baselineY - ratio * maxBarH;
                const val = Math.round(ratio * evolution.maxBarCount);
                return (
                  <g key={ratio}>
                    <line
                      x1={plotLeft}
                      y1={y}
                      x2={plotRight}
                      y2={y}
                      stroke="var(--card-border)"
                      strokeDasharray={ratio === 0 ? undefined : '3 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={plotLeft - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="var(--font-mono, monospace)"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {evolution.buckets.map((bucket, idx) => {
                const slotW = plotWidth / evolution.buckets.length;
                const cx = plotLeft + slotW * idx + slotW / 2;
                const barW =
                  evolutionPeriod === 'month'
                    ? Math.max(8, Math.min(14, slotW - 5))
                    : evolutionPeriod === 'year'
                      ? Math.min(26, slotW - 12)
                      : Math.min(34, slotW - 18);
                const barH =
                  bucket.count > 0
                    ? Math.max(8, (bucket.count / evolution.maxBarCount) * maxBarH)
                    : 4;
                const isSelected = inspectedBucket?.id === bucket.id;
                const showTickLabel =
                  evolutionPeriod !== 'month' ||
                  idx === 0 ||
                  idx === evolution.buckets.length - 1 ||
                  (idx + 1) % 5 === 0 ||
                  isSelected;

                return (
                  <g
                    key={bucket.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedBucketId(bucket.id)}
                    onClick={() => setSelectedBucketId(bucket.id)}
                  >
                    {isSelected && (
                      <rect
                        x={cx - slotW / 2 + 2}
                        y={20}
                        width={Math.max(12, slotW - 4)}
                        height={134}
                        rx={8}
                        fill="var(--accent-tint)"
                        opacity={0.45}
                      />
                    )}

                    <rect
                      x={cx - barW / 2}
                      y={baselineY - barH}
                      width={barW}
                      height={barH}
                      rx={evolutionPeriod === 'month' ? 3 : 5}
                      fill={bucket.count > 0 ? evolution.accentHex : 'var(--card-border)'}
                      opacity={bucket.count > 0 ? (isSelected ? 1 : 0.85) : 0.45}
                    />

                    {bucket.count > 0 && (evolutionPeriod !== 'month' || isSelected) && (
                      <text
                        x={cx}
                        y={baselineY - barH - 6}
                        textAnchor="middle"
                        fill="var(--text-main)"
                        fontSize="10"
                        fontWeight="600"
                        fontFamily="var(--font-mono, monospace)"
                      >
                        {bucket.count}
                      </text>
                    )}

                    {showTickLabel && (
                      <text
                        x={cx}
                        y={170}
                        textAnchor="middle"
                        fill={
                          bucket.isCurrent || isSelected
                            ? 'var(--text-main)'
                            : 'var(--text-muted)'
                        }
                        fontSize={evolutionPeriod === 'month' ? '9.5' : '10.5'}
                        fontWeight={bucket.isCurrent || isSelected ? '700' : '500'}
                        fontFamily={
                          evolutionPeriod === 'month' ? 'var(--font-mono, monospace)' : undefined
                        }
                      >
                        {bucket.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Bucket Hairline Inspector */}
          {inspectedBucket && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)] text-xs">
              <span className="font-medium text-[var(--text-main)]">
                {inspectedBucket.fullLabel}
              </span>
              <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-main)]">
                  {inspectedBucket.count}{' '}
                  {inspectedBucket.count === 1 ? 'registro' : 'registros'}
                </span>
                {inspectedBucket.minutes > 0 && (
                  <span>· {inspectedBucket.minutes} min</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Recent Logs List */}
        <div className="pt-4 border-t border-[var(--card-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Últimos Registros ({evolution.periodLogs.length})
            </h4>
            {evolution.selectedTracker && (
              <button
                type="button"
                onClick={() => openLogModal(evolution.selectedTracker!.id, 'log')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Lançar com data</span>
              </button>
            )}
          </div>

          {evolution.periodLogs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--card-border)] p-5 text-center text-xs text-[var(--text-muted)]">
              Nenhum registro neste período. Clique em <strong>+1</strong> em qualquer atividade
              acima para registrar agora.
            </p>
          ) : (
            <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
              {evolution.periodLogs.slice(0, 12).map((log) => {
                const tracker = trackerMap.get(log.trackerId);
                if (!tracker) return null;
                const pMeta = ACTIVITY_PILLAR_META[tracker.pillar];
                const IconComp = getActivityIcon(tracker.icon);
                const dk = getActivityLogDateKey(log.loggedAt);
                const time = formatLogTime(log.loggedAt);
                return (
                  <div
                    key={log.id}
                    className="py-2.5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] shrink-0">
                        <IconComp className="h-3.5 w-3.5" style={{ color: pMeta.hex }} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs sm:text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                          {tracker.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: pMeta.hex }}
                              aria-hidden="true"
                            />
                            <span>{pMeta.label}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDateKeyShortPT(dk)}/{dk.slice(0, 4)}
                          </span>
                          {time && <span className="font-mono tabular-nums">· {time}</span>}
                          {log.durationMinutes && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              · <Clock className="h-3 w-3 shrink-0" />
                              {log.durationMinutes} min
                            </span>
                          )}
                        </div>
                        {log.note && (
                          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug pt-0.5">
                            {log.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteActivityLog(log.id)}
                      aria-label={`Remover registro de ${tracker.title}`}
                      title="Remover lançamento"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--bg-surface)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modals */}
      <ActivityTrackerModal
        open={trackerModalOpen}
        onClose={() => {
          setTrackerModalOpen(false);
          setEditingTracker(null);
        }}
        tracker={editingTracker}
        onSave={(payload) => {
          if (editingTracker) {
            updateActivityTracker(editingTracker.id, payload);
          } else {
            addActivityTracker(payload);
          }
        }}
        onDelete={deleteActivityTracker}
      />

      <ActivityLogModal
        open={logModalState.open}
        initialMode={logModalState.mode}
        tracker={activeLogModalTracker}
        logs={logs}
        onClose={() => setLogModalState({ open: false, mode: 'log', trackerId: null })}
        onLogSubmit={(payload) => logActivity(payload)}
        onDeleteLog={deleteActivityLog}
      />
    </div>
  );
};
