import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Flag,
  GitCompareArrows,
  ListTodo,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  DEFAULT_WHEEL_OF_LIFE_SCORES,
  DURATION_OPTIONS,
  GoalQuarter,
  PillarId,
  QUARTER_META,
  WHEEL_OF_LIFE_AREAS,
  WHEEL_OF_LIFE_PERIOD_PRESETS,
  WheelOfLifeAreaId,
  WheelOfLifeAreaMeta,
  WheelOfLifeMacroPillar,
  WheelOfLifeScores,
  WheelOfLifeSnapshot,
  getCurrentQuarter,
  getTodayDateKey,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import {
  FieldLabel,
  MODAL_PRIMARY_BTN_CLASS,
  MODAL_SECONDARY_BTN_CLASS,
  PillarSelector,
  TactileInput,
  TactileSelect,
} from './ui/TactileFormControls';

interface WheelOfLifeCardProps {
  selectedYear: number;
}

const MACRO_PILLAR_LEGEND: {
  id: WheelOfLifeMacroPillar;
  label: string;
  color: string;
}[] = [
  { id: 'productivity', label: 'Produtividade', color: '#8057E3' },
  { id: 'vision', label: 'Visão', color: '#EAB308' },
  { id: 'selfcare', label: 'Autocuidado', color: '#22C55E' },
  { id: 'lifestyle', label: 'Estilo de Vida', color: '#38BDF8' },
];

const SVG_WIDTH = 460;
const SVG_HEIGHT = 400;
const CX = 230;
const CY = 200;
const MAX_RADIUS = 120;
const RING_LEVELS = [2, 4, 6, 8, 10] as const;

function polarToCartesian(cx: number, cy: number, radius: number, angleRad: number) {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function getAxisAngle(index: number): number {
  return (index * 2 * Math.PI) / WHEEL_OF_LIFE_AREAS.length - Math.PI / 2;
}

function buildPolygonPoints(scores: WheelOfLifeScores): string {
  return WHEEL_OF_LIFE_AREAS.map((area, idx) => {
    const score = Math.max(0, Math.min(10, scores[area.id] ?? 0));
    const pt = polarToCartesian(CX, CY, (score / 10) * MAX_RADIUS, getAxisAngle(idx));
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');
}

function buildRingPoints(level: number): string {
  return WHEEL_OF_LIFE_AREAS.map((_, idx) => {
    const pt = polarToCartesian(CX, CY, (level / 10) * MAX_RADIUS, getAxisAngle(idx));
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');
}

function buildSectorPath(index: number): string {
  const step = (2 * Math.PI) / WHEEL_OF_LIFE_AREAS.length;
  const centerAngle = getAxisAngle(index);
  const start = polarToCartesian(CX, CY, MAX_RADIUS + 8, centerAngle - step / 2);
  const mid = polarToCartesian(CX, CY, MAX_RADIUS + 8, centerAngle);
  const end = polarToCartesian(CX, CY, MAX_RADIUS + 8, centerAngle + step / 2);
  return `M ${CX} ${CY} L ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)} Z`;
}

function formatScoreDecimalPT(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

function formatShortDatePT(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}

function formatSuggestedSnapshotLabel(year: number): string {
  const now = new Date();
  const monthLabel = now
    .toLocaleDateString('pt-BR', { month: 'short' })
    .replace('.', '');
  const capitalized = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  if (now.getFullYear() === year) {
    return `${now.getDate()} ${capitalized}`;
  }
  return `Revisão ${year}`;
}

export const WheelOfLifeCard: React.FC<WheelOfLifeCardProps> = ({ selectedYear }) => {
  const {
    state,
    upsertWheelOfLifeSnapshot,
    deleteWheelOfLifeSnapshot,
    addGoal,
    addTask,
    navigateTo,
  } = usePlanner();

  const allSnapshots = state.wheelOfLifeSnapshots ?? [];

  // Build ordered timeline of selectable snapshots for the selected year:
  // Presets ("Início do Ano", "Meio do Ano", "Atual / Fim do Ano") + Custom snapshots saved by user
  const yearSnapshots = useMemo(() => {
    const byId = new Map<string, WheelOfLifeSnapshot>();
    const customForYear: WheelOfLifeSnapshot[] = [];

    for (const snap of allSnapshots) {
      if (snap.year !== selectedYear) continue;
      if (snap.periodKey === 'custom') {
        customForYear.push(snap);
      } else {
        byId.set(snap.id, snap);
      }
    }

    customForYear.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const presets: (WheelOfLifeSnapshot & { isPersisted: boolean })[] =
      WHEEL_OF_LIFE_PERIOD_PRESETS.map((preset) => {
        const id = `wol_${selectedYear}_${preset.key}`;
        const existing = byId.get(id);
        if (existing) {
          return { ...existing, isPersisted: true };
        }
        // Fallback scores inherit from closest available persisted snapshot in this year or default
        const fallbackSource =
          byId.get(`wol_${selectedYear}_end`) ??
          byId.get(`wol_${selectedYear}_mid`) ??
          byId.get(`wol_${selectedYear}_start`);
        return {
          id,
          year: selectedYear,
          periodKey: preset.key,
          label: preset.label,
          scores: fallbackSource ? { ...fallbackSource.scores } : { ...DEFAULT_WHEEL_OF_LIFE_SCORES },
          createdAt: '',
          updatedAt: '',
          isPersisted: false,
        };
      });

    const customs = customForYear.map((snap) => ({ ...snap, isPersisted: true }));
    return [...presets, ...customs];
  }, [allSnapshots, selectedYear]);

  const defaultSelectedId = `wol_${selectedYear}_end`;
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>(defaultSelectedId);
  const [comparePrevious, setComparePrevious] = useState<boolean>(true);
  const [activeAreaId, setActiveAreaId] = useState<WheelOfLifeAreaId | null>(null);
  const [pinnedTooltipAreaId, setPinnedTooltipAreaId] = useState<WheelOfLifeAreaId | null>(null);

  // Inline "Salvar snapshot" popover state
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  const [snapshotDraftLabel, setSnapshotDraftLabel] = useState('');
  const savePopoverRef = useRef<HTMLDivElement | null>(null);

  // Action Plan Sheet ("+ Criar meta" / "+ Adicionar tarefa")
  const [actionSheetOpen, setActionSheetOpen] = useState(false);
  const [actionMode, setActionMode] = useState<'goal' | 'task'>('goal');
  const [actionTitle, setActionTitle] = useState('');
  const [actionPillar, setActionPillar] = useState<PillarId>('personal');
  const [actionQuarter, setActionQuarter] = useState<GoalQuarter>(getCurrentQuarter());
  const [actionTargetDate, setActionTargetDate] = useState(getTodayDateKey());
  const [actionDuration, setActionDuration] = useState<number>(30);

  // Keep selected snapshot synced when switching year
  useEffect(() => {
    const existsInYear = yearSnapshots.some((s) => s.id === selectedSnapshotId);
    if (!existsInYear) {
      setSelectedSnapshotId(`wol_${selectedYear}_end`);
    }
    setPinnedTooltipAreaId(null);
    setActiveAreaId(null);
    setSavePopoverOpen(false);
  }, [selectedYear, yearSnapshots, selectedSnapshotId]);

  // Close save popover on outside click
  useEffect(() => {
    if (!savePopoverOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (savePopoverRef.current && !savePopoverRef.current.contains(event.target as Node)) {
        setSavePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [savePopoverOpen]);

  const currentSnapshot = useMemo(() => {
    return (
      yearSnapshots.find((s) => s.id === selectedSnapshotId) ??
      yearSnapshots[yearSnapshots.length - 1]
    );
  }, [yearSnapshots, selectedSnapshotId]);

  // Determine the chronologically previous snapshot for comparison
  const previousSnapshot = useMemo<WheelOfLifeSnapshot | null>(() => {
    if (!currentSnapshot) return null;
    const currentIdx = yearSnapshots.findIndex((s) => s.id === currentSnapshot.id);
    if (currentIdx > 0) {
      // Prefer the closest preceding persisted snapshot, or immediately preceding preset
      for (let i = currentIdx - 1; i >= 0; i--) {
        if (yearSnapshots[i].isPersisted) {
          return yearSnapshots[i];
        }
      }
      return yearSnapshots[currentIdx - 1];
    }

    // If viewing "Início do Ano", fall back to the latest snapshot of the previous year if available
    const prevYearSnaps = allSnapshots
      .filter((s) => s.year === selectedYear - 1)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return prevYearSnaps[0] ?? null;
  }, [currentSnapshot, yearSnapshots, allSnapshots, selectedYear]);

  const currentScores = currentSnapshot?.scores ?? DEFAULT_WHEEL_OF_LIFE_SCORES;
  const showComparison = comparePrevious && Boolean(previousSnapshot);

  // Summary Metrics
  const summary = useMemo(() => {
    const entries = WHEEL_OF_LIFE_AREAS.map((area) => ({
      area,
      score: currentScores[area.id] ?? 0,
    }));

    const total = entries.reduce((sum, item) => sum + item.score, 0);
    const average = total / entries.length;

    let strongest = entries[0];
    let weakest = entries[0];
    for (const item of entries) {
      if (item.score > strongest.score) strongest = item;
      if (item.score < weakest.score) weakest = item;
    }

    let previousAverage: number | null = null;
    if (previousSnapshot) {
      const prevTotal = WHEEL_OF_LIFE_AREAS.reduce(
        (sum, area) => sum + (previousSnapshot.scores[area.id] ?? 0),
        0
      );
      previousAverage = prevTotal / WHEEL_OF_LIFE_AREAS.length;
    }

    return {
      average,
      averageDelta: previousAverage !== null ? average - previousAverage : null,
      strongest,
      weakest,
    };
  }, [currentScores, previousSnapshot]);

  const handleScoreChange = (areaId: WheelOfLifeAreaId, nextValue: number) => {
    if (!currentSnapshot) return;
    const clamped = Math.max(0, Math.min(10, Math.round(nextValue)));
    const nextScores: WheelOfLifeScores = {
      ...currentScores,
      [areaId]: clamped,
    };
    upsertWheelOfLifeSnapshot(
      {
        id: currentSnapshot.id,
        year: selectedYear,
        periodKey: currentSnapshot.periodKey,
        label: currentSnapshot.label,
        scores: nextScores,
      },
      { silent: true }
    );
  };

  const handleOpenSaveSnapshot = () => {
    setSnapshotDraftLabel(formatSuggestedSnapshotLabel(selectedYear));
    setSavePopoverOpen((prev) => !prev);
  };

  const handleConfirmSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const label = snapshotDraftLabel.trim() || formatSuggestedSnapshotLabel(selectedYear);
    const created = upsertWheelOfLifeSnapshot(
      {
        year: selectedYear,
        periodKey: 'custom',
        label,
        scores: { ...currentScores },
      },
      { toastMessage: `Snapshot "${label}" registrado em ${selectedYear}.` }
    );
    setSelectedSnapshotId(created.id);
    setSavePopoverOpen(false);
  };

  const handleOpenActionSheet = (area: WheelOfLifeAreaMeta, mode: 'goal' | 'task' = 'goal') => {
    setActionMode(mode);
    setActionPillar(area.linkedPillarId);
    setActionTitle(`Fortalecer ${area.label}`);
    setActionQuarter(getCurrentQuarter());
    setActionTargetDate(
      selectedYear === new Date().getFullYear() ? getTodayDateKey() : `${selectedYear}-06-30`
    );
    setActionDuration(30);
    setActionSheetOpen(true);
  };

  const handleSubmitAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTitle.trim()) return;

    if (actionMode === 'goal') {
      addGoal({
        title: actionTitle.trim(),
        pillarId: actionPillar,
        year: selectedYear,
        quarter: actionQuarter,
        targetDate: actionTargetDate || undefined,
      });
    } else {
      addTask({
        title: actionTitle.trim(),
        pillar: actionPillar,
        durationMinutes: actionDuration,
        plannedDay: null,
        dueDate: actionTargetDate || getTodayDateKey(),
      });
    }
    setActionSheetOpen(false);
  };

  const focusedAreaId = activeAreaId ?? pinnedTooltipAreaId;
  const focusedArea = useMemo(
    () => (focusedAreaId ? WHEEL_OF_LIFE_AREAS.find((a) => a.id === focusedAreaId) ?? null : null),
    [focusedAreaId]
  );

  const focusedTooltipData = useMemo(() => {
    if (!focusedArea) return null;
    const score = currentScores[focusedArea.id] ?? 0;
    const prevScore = previousSnapshot ? (previousSnapshot.scores[focusedArea.id] ?? 0) : null;
    const delta = prevScore !== null ? score - prevScore : null;
    return {
      area: focusedArea,
      score,
      prevScore,
      delta,
    };
  }, [focusedArea, currentScores, previousSnapshot]);

  const currentPolygonPoints = useMemo(() => buildPolygonPoints(currentScores), [currentScores]);
  const prevPolygonPoints = useMemo(
    () => (previousSnapshot ? buildPolygonPoints(previousSnapshot.scores) : ''),
    [previousSnapshot]
  );

  return (
    <section
      aria-label="Roda da Vida"
      className="bento rounded-2xl p-4 sm:p-5 md:p-6 space-y-5 w-full max-w-full overflow-hidden"
    >
      {/* Cabeçalho do Card */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3 pb-4 border-b border-[var(--card-border)]">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
            Roda da Vida
          </h2>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Equilíbrio e evolução no ciclo · {selectedYear}
          </p>
        </div>

        {/* Controles: Seletor de Período + Comparar Anterior + Salvar Snapshot */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {/* Seletor de Snapshot / Período */}
          <div className="relative flex items-center w-full sm:w-auto">
            <select
              aria-label="Selecionar período ou snapshot da Roda da Vida"
              value={currentSnapshot?.id ?? defaultSelectedId}
              onChange={(e) => setSelectedSnapshotId(e.target.value)}
              className="appearance-none w-full sm:w-auto sm:max-w-[200px] rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] pl-3 pr-8 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] focus-visible:outline-none focus-visible:border-[var(--accent)] transition-colors min-h-[34px] truncate cursor-pointer"
            >
              {yearSnapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.periodKey === 'custom' && snap.createdAt
                    ? `${snap.label} (${formatShortDatePT(snap.createdAt)})`
                    : snap.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>

          {/* Delete custom snapshot (discreet, only when custom selected) */}
          {currentSnapshot?.periodKey === 'custom' && (
            <button
              type="button"
              onClick={() => {
                deleteWheelOfLifeSnapshot(currentSnapshot.id);
                setSelectedSnapshotId(`wol_${selectedYear}_end`);
              }}
              aria-label={`Remover snapshot ${currentSnapshot.label}`}
              title="Remover snapshot personalizado"
              className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Toggle Comparar Anterior */}
          <button
            type="button"
            onClick={() => setComparePrevious((prev) => !prev)}
            aria-pressed={comparePrevious}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors min-h-[34px] whitespace-nowrap shrink-0 ${
              comparePrevious
                ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5 shrink-0" />
            <span>Comparar anterior</span>
          </button>

          {/* Botão Sutil Salvar Snapshot */}
          <button
            type="button"
            onClick={handleOpenSaveSnapshot}
            aria-expanded={savePopoverOpen}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors min-h-[34px] whitespace-nowrap shrink-0 ${
              savePopoverOpen
                ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'border-[var(--card-border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
            }`}
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span>Salvar snapshot</span>
          </button>
        </div>
      </div>

      {/* Barra Inline para Salvar Novo Snapshot (sem risco de overflow no mobile) */}
      {savePopoverOpen && (
        <div ref={savePopoverRef}>
          <form
            onSubmit={handleConfirmSaveSnapshot}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2.5"
          >
            <span className="text-xs font-medium text-[var(--text-muted)] shrink-0">
              Nome do snapshot:
            </span>
            <input
              type="text"
              value={snapshotDraftLabel}
              onChange={(e) => setSnapshotDraftLabel(e.target.value)}
              placeholder="Ex.: Q3, Revisão Outubro..."
              autoFocus
              className="min-w-[160px] flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:border-[var(--accent)]"
            />
            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <button
                type="button"
                onClick={() => setSavePopoverOpen(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                <X className="h-3 w-3" />
                <span>Cancelar</span>
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
              >
                <Check className="h-3 w-3" />
                <span>Confirmar</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Corpo em 2 Colunas no Desktop (7 / 5), 1 no Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* ESQUERDA (lg:col-span-7): Gráfico de Radar / Polar SVG Interativo */}
        <div className="lg:col-span-7 min-w-0 flex flex-col items-center">
          {/* Legenda discreta de camadas + Tooltip dinâmico sem overflow */}
          <div className="w-full flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 min-h-[30px] mb-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-4 rounded-xs border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--accent) 26%, transparent)',
                    borderColor: 'var(--accent)',
                  }}
                  aria-hidden="true"
                />
                <span className="text-[var(--text-main)] font-medium">
                  {currentSnapshot?.label}
                </span>
              </span>

              {showComparison && previousSnapshot ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-4 border-t-[1.5px] border-dashed border-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>{previousSnapshot.label}</span>
                </span>
              ) : comparePrevious && !previousSnapshot ? (
                <span className="text-[11px] opacity-70">
                  Sem snapshot anterior para comparar
                </span>
              ) : null}
            </div>

            {focusedTooltipData ? (
              <div
                role="status"
                aria-live="polite"
                className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] max-w-full"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: focusedTooltipData.area.pillarColorHex }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                  {focusedTooltipData.area.label}
                </span>
                <span className="text-[var(--text-muted)] hidden sm:inline">·</span>
                <span className="text-[var(--text-muted)] hidden sm:inline">
                  {focusedTooltipData.area.macroPillarLabel}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-main)]">
                  {focusedTooltipData.score}/10
                </span>
                {focusedTooltipData.delta !== null && (
                  <span
                    className="font-mono font-semibold tabular-nums"
                    style={{
                      color:
                        focusedTooltipData.delta > 0
                          ? 'var(--success)'
                          : focusedTooltipData.delta < 0
                            ? 'var(--coral)'
                            : 'var(--text-muted)',
                    }}
                  >
                    {focusedTooltipData.delta > 0
                      ? `+${focusedTooltipData.delta}`
                      : focusedTooltipData.delta === 0
                        ? '0'
                        : `${focusedTooltipData.delta}`}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)] opacity-75">
                Passe o mouse ou toque em uma área
              </span>
            )}
          </div>

          {/* Radar SVG Responsivo */}
          <div
            className="relative w-full max-w-[460px] mx-auto"
            onMouseLeave={() => setActiveAreaId(null)}
          >
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="w-full h-auto select-none block"
              role="img"
              aria-label={`Gráfico radar da Roda da Vida — média ${formatScoreDecimalPT(summary.average)} de 10`}
            >
              {/* Anéis concêntricos (2, 4, 6, 8, 10) */}
              {RING_LEVELS.map((level) => (
                <polygon
                  key={level}
                  points={buildRingPoints(level)}
                  fill={level === 10 ? 'var(--bg-surface)' : 'none'}
                  fillOpacity={level === 10 ? 0.35 : 0}
                  stroke="var(--card-border)"
                  strokeWidth={level === 10 ? 1.2 : 1}
                  strokeDasharray={level === 10 ? undefined : '2 3'}
                />
              ))}

              {/* Marcações numéricas sutis nos anéis */}
              {RING_LEVELS.map((level) => {
                const y = CY - (level / 10) * MAX_RADIUS;
                return (
                  <text
                    key={`tick_${level}`}
                    x={CX + 5}
                    y={y - 3}
                    fontSize="9"
                    className="font-mono fill-[var(--text-muted)] opacity-55 pointer-events-none"
                  >
                    {level}
                  </text>
                );
              })}

              {/* Fatias interativas de fundo (destaque ao passar o mouse/tocar) */}
              {WHEEL_OF_LIFE_AREAS.map((area, idx) => {
                const isFocused = focusedAreaId === area.id;
                return (
                  <path
                    key={`sector_${area.id}`}
                    d={buildSectorPath(idx)}
                    fill={isFocused ? area.pillarColorHex : 'transparent'}
                    fillOpacity={isFocused ? 0.09 : 0}
                    className="cursor-pointer transition-opacity duration-150"
                    onMouseEnter={() => setActiveAreaId(area.id)}
                    onClick={() =>
                      setPinnedTooltipAreaId((prev) => (prev === area.id ? null : area.id))
                    }
                  />
                );
              })}

              {/* Eixos radiais */}
              {WHEEL_OF_LIFE_AREAS.map((area, idx) => {
                const outer = polarToCartesian(CX, CY, MAX_RADIUS, getAxisAngle(idx));
                const isFocused = focusedAreaId === area.id;
                return (
                  <line
                    key={`axis_${area.id}`}
                    x1={CX}
                    y1={CY}
                    x2={outer.x}
                    y2={outer.y}
                    stroke={isFocused ? area.pillarColorHex : 'var(--card-border)'}
                    strokeWidth={isFocused ? 1.5 : 1}
                    strokeOpacity={isFocused ? 0.75 : 1}
                    className="pointer-events-none transition-colors duration-150"
                  />
                );
              })}

              {/* Camada Comparativa (Snapshot Anterior — Linha Tracejada Sutil) */}
              {showComparison && previousSnapshot && (
                <g className="pointer-events-none">
                  <polygon
                    points={prevPolygonPoints}
                    fill="var(--text-muted)"
                    fillOpacity={0.07}
                    stroke="var(--text-muted)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    strokeLinejoin="round"
                  />
                  {WHEEL_OF_LIFE_AREAS.map((area, idx) => {
                    const prevScore = Math.max(
                      0,
                      Math.min(10, previousSnapshot.scores[area.id] ?? 0)
                    );
                    const pt = polarToCartesian(
                      CX,
                      CY,
                      (prevScore / 10) * MAX_RADIUS,
                      getAxisAngle(idx)
                    );
                    return (
                      <circle
                        key={`prev_dot_${area.id}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={2.8}
                        fill="var(--card)"
                        stroke="var(--text-muted)"
                        strokeWidth={1.5}
                        strokeOpacity={0.8}
                      />
                    );
                  })}
                </g>
              )}

              {/* Camada Principal (Preenchimento Translúcido + Borda Sólida na Cor do Tema) */}
              <polygon
                points={currentPolygonPoints}
                fill="var(--accent)"
                fillOpacity={0.18}
                stroke="var(--accent)"
                strokeWidth={2.25}
                strokeLinejoin="round"
                className="pointer-events-none transition-all duration-150"
              />

              {/* Vértices Interativos */}
              {WHEEL_OF_LIFE_AREAS.map((area, idx) => {
                const score = Math.max(0, Math.min(10, currentScores[area.id] ?? 0));
                const pt = polarToCartesian(CX, CY, (score / 10) * MAX_RADIUS, getAxisAngle(idx));
                const isFocused = focusedAreaId === area.id;

                return (
                  <g
                    key={`vertex_${area.id}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveAreaId(area.id)}
                    onClick={() =>
                      setPinnedTooltipAreaId((prev) => (prev === area.id ? null : area.id))
                    }
                  >
                    {/* Área ampliada de toque/hover */}
                    <circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
                    {/* Halo suave ao focar */}
                    {isFocused && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={10}
                        fill="var(--accent)"
                        fillOpacity={0.18}
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 5.5 : 4}
                      fill="var(--card)"
                      stroke="var(--accent)"
                      strokeWidth={isFocused ? 2.6 : 2.2}
                    />
                  </g>
                );
              })}

              {/* Rótulos dos 8 Eixos com Dot Discreto do Pilar */}
              {WHEEL_OF_LIFE_AREAS.map((area, idx) => {
                const angle = getAxisAngle(idx);
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);
                const isFocused = focusedAreaId === area.id;

                // Posicionamento inteligente por quadrante para evitar clipping
                const labelRadius = MAX_RADIUS + (Math.abs(sin) > 0.85 ? 24 : 20);
                const rawPt = polarToCartesian(CX, CY, labelRadius, angle);

                let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                let xOffset = 0;
                let yOffset = 0;

                if (cos > 0.25) {
                  textAnchor = 'start';
                  xOffset = 6;
                } else if (cos < -0.25) {
                  textAnchor = 'end';
                  xOffset = -6;
                }

                if (sin < -0.85) {
                  yOffset = area.radarLines.length > 1 ? -10 : -2;
                } else if (sin > 0.85) {
                  yOffset = 8;
                } else {
                  yOffset = area.radarLines.length > 1 ? -3 : 3;
                }

                const lx = rawPt.x + xOffset;
                const ly = rawPt.y + yOffset;

                // Posição do ponto de cor do pilar ao lado do eixo
                const dotPt = polarToCartesian(CX, CY, MAX_RADIUS + 9, angle);

                return (
                  <g
                    key={`label_${area.id}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveAreaId(area.id)}
                    onClick={() =>
                      setPinnedTooltipAreaId((prev) => (prev === area.id ? null : area.id))
                    }
                  >
                    <circle
                      cx={dotPt.x}
                      cy={dotPt.y}
                      r={isFocused ? 3.8 : 2.8}
                      fill={area.pillarColorHex}
                      opacity={isFocused ? 1 : 0.85}
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor={textAnchor}
                      fontSize="11"
                      fontWeight={isFocused ? 600 : 500}
                      className={`transition-colors ${
                        isFocused
                          ? 'fill-[var(--text-main)]'
                          : 'fill-[var(--text-muted)]'
                      }`}
                    >
                      {area.radarLines.map((line, lineIdx) => (
                        <tspan key={line} x={lx} dy={lineIdx === 0 ? 0 : 13}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* DIREITA (lg:col-span-5): Lista Compacta de Avaliação das 8 Áreas */}
        <div className="lg:col-span-5 min-w-0 space-y-3">
          {/* Legenda minimalista dos 4 pilares do Vertex */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
            {MACRO_PILLAR_LEGEND.map((pillar) => (
              <span key={pillar.id} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: pillar.color }}
                  aria-hidden="true"
                />
                <span>{pillar.label}</span>
              </span>
            ))}
          </div>

          {/* 8 Linhas de Avaliação em Tempo Real */}
          <div className="divide-y divide-[var(--card-border)]/75">
            {WHEEL_OF_LIFE_AREAS.map((area) => {
              const score = currentScores[area.id] ?? 0;
              const prevScore =
                showComparison && previousSnapshot
                  ? (previousSnapshot.scores[area.id] ?? 0)
                  : null;
              const delta = prevScore !== null ? score - prevScore : null;
              const isFocused = focusedAreaId === area.id;
              const fillPct = (score / 10) * 100;

              return (
                <div
                  key={area.id}
                  onMouseEnter={() => setActiveAreaId(area.id)}
                  onMouseLeave={() => setActiveAreaId(null)}
                  className={`py-2.5 first:pt-1 last:pb-1 px-1 sm:px-2 sm:-mx-2 rounded-lg transition-colors ${
                    isFocused ? 'bg-[var(--bg-surface)]/80' : ''
                  }`}
                >
                  <div className="grid grid-cols-[1fr_auto] sm:flex sm:items-center gap-x-2 gap-y-1.5 sm:gap-2.5">
                    {/* Dot do pilar + Nome da área */}
                    <div className="flex items-center gap-2 min-w-0 sm:flex-1">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: area.pillarColorHex }}
                        title={area.macroPillarLabel}
                        aria-hidden="true"
                      />
                      <label
                        htmlFor={`wol-slider-${area.id}`}
                        className="text-xs sm:text-[13px] font-medium text-[var(--text-main)] whitespace-normal break-words sm:truncate leading-snug cursor-pointer"
                      >
                        {area.label}
                      </label>
                    </div>

                    {/* Nota numérica alinhada à direita + delta opcional (na linha 1 no mobile, à direita no desktop) */}
                    <div className="flex items-center justify-end gap-1 sm:w-12 shrink-0 font-mono tabular-nums sm:order-3">
                      {delta !== null && delta !== 0 && (
                        <span
                          className="text-[10px] font-semibold whitespace-nowrap"
                          style={{
                            color: delta > 0 ? 'var(--success)' : 'var(--coral)',
                          }}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-[var(--text-main)] w-5 text-right">
                        {score}
                      </span>
                    </div>

                    {/* Slider 0-10 (largura total abaixo do nome no mobile; inline compacto no desktop) */}
                    <div className="col-span-2 sm:col-span-1 flex items-center w-full sm:w-28 shrink-0 sm:order-2">
                      <input
                        id={`wol-slider-${area.id}`}
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        value={score}
                        aria-label={`${area.label} (${area.macroPillarLabel})`}
                        onFocus={() => setActiveAreaId(area.id)}
                        onBlur={() => setActiveAreaId(null)}
                        onChange={(e) => handleScoreChange(area.id, Number(e.target.value))}
                        style={{
                          background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${fillPct}%, var(--card-border) ${fillPct}%, var(--card-border) 100%)`,
                        }}
                        className="wol-slider w-full cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Rodapé Discreto: Indicadores & Plano de Ação */}
      <footer className="pt-4 border-t border-[var(--card-border)] grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4 items-start md:items-center">
        {/* 1. Média geral do ciclo */}
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium text-[var(--text-muted)] opacity-75 leading-snug">
            Média geral do ciclo
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[var(--text-main)]">
              {formatScoreDecimalPT(summary.average)}
              <span className="text-xs font-normal text-[var(--text-muted)]"> / 10</span>
            </span>
            {showComparison && summary.averageDelta !== null && (
              <span
                className="font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap"
                style={{
                  color:
                    summary.averageDelta > 0.05
                      ? 'var(--success)'
                      : summary.averageDelta < -0.05
                        ? 'var(--coral)'
                        : 'var(--text-muted)',
                }}
              >
                {summary.averageDelta > 0.05
                  ? `+${formatScoreDecimalPT(summary.averageDelta)}`
                  : summary.averageDelta < -0.05
                    ? formatScoreDecimalPT(summary.averageDelta)
                    : 'estável'}
              </span>
            )}
          </div>
        </div>

        {/* 2. Área mais forte */}
        <div className="min-w-0 space-y-0.5 border-l border-[var(--card-border)] pl-3 md:pl-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)] opacity-75 leading-snug">
            Área mais forte
          </p>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: summary.strongest.area.pillarColorHex }}
              aria-hidden="true"
            />
            <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
              {summary.strongest.area.label}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)] shrink-0 whitespace-nowrap">
              {summary.strongest.score}/10
            </span>
          </div>
        </div>

        {/* 3. Ponto de atenção + Ação pré-vinculada ao pilar */}
        <div className="col-span-2 md:col-span-1 min-w-0 pt-3 border-t border-[var(--card-border)] md:pt-0 md:border-t-0 md:border-l md:pl-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-medium text-[var(--text-muted)] opacity-75 leading-snug">
              Ponto de atenção
            </p>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: summary.weakest.area.pillarColorHex }}
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                {summary.weakest.area.shortLabel}
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)] shrink-0 whitespace-nowrap">
                {summary.weakest.score}/10
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenActionSheet(summary.weakest.area, 'goal')}
            className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors min-h-[34px] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Criar meta</span>
          </button>
        </div>
      </footer>

      {/* Sheet de Plano de Ação (Criar Meta ou Adicionar Tarefa pré-vinculada ao pilar) */}
      <ResponsiveSheet
        open={actionSheetOpen}
        onClose={() => setActionSheetOpen(false)}
        title={`Plano de ação · ${summary.weakest.area.label}`}
        subtitle={`Pilar ${summary.weakest.area.macroPillarLabel} · Nota atual ${summary.weakest.score}/10`}
        maxWidthClass="md:max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setActionSheetOpen(false);
                navigateTo(actionMode === 'goal' ? 'goals' : 'planning');
              }}
              className="mr-auto text-xs font-medium text-muted-foreground hover:text-primary transition-colors whitespace-nowrap cursor-pointer"
            >
              {actionMode === 'goal' ? 'Ver Metas →' : 'Ver Planejamento →'}
            </button>
            <button
              type="button"
              onClick={() => setActionSheetOpen(false)}
              className={`shrink-0 ${MODAL_SECONDARY_BTN_CLASS}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="wol-action-form"
              disabled={!actionTitle.trim()}
              className={`shrink-0 ${MODAL_PRIMARY_BTN_CLASS}`}
            >
              {actionMode === 'goal' ? 'Criar Meta' : 'Adicionar Tarefa'}
            </button>
          </>
        }
      >
        <form id="wol-action-form" onSubmit={handleSubmitAction} className="space-y-4">
          {/* Alternância Meta / Tarefa */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
            <button
              type="button"
              onClick={() => setActionMode('goal')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 min-h-[38px] text-xs font-medium transition-colors cursor-pointer ${
                actionMode === 'goal'
                  ? 'bg-card text-foreground border border-[var(--card-border)] font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              }`}
            >
              <Flag className="h-3.5 w-3.5 text-primary" />
              <span>Criar Meta</span>
            </button>
            <button
              type="button"
              onClick={() => setActionMode('task')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 min-h-[38px] text-xs font-medium transition-colors cursor-pointer ${
                actionMode === 'task'
                  ? 'bg-card text-foreground border border-[var(--card-border)] font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              }`}
            >
              <ListTodo className="h-3.5 w-3.5 text-primary" />
              <span>Adicionar Tarefa</span>
            </button>
          </div>

          <div>
            <FieldLabel htmlFor="wol-action-title" required>
              {actionMode === 'goal' ? 'Título da meta' : 'Título da tarefa'}
            </FieldLabel>
            <TactileInput
              id="wol-action-title"
              type="text"
              required
              value={actionTitle}
              onChange={(e) => setActionTitle(e.target.value)}
              placeholder={
                actionMode === 'goal'
                  ? `Ex.: Elevar ${summary.weakest.area.label} para 8/10`
                  : `Ex.: Próximo passo em ${summary.weakest.area.label}`
              }
            />
          </div>

          <div>
            <FieldLabel>Pilar vinculado</FieldLabel>
            <PillarSelector
              value={actionPillar}
              onChange={(p) => {
                if (p) setActionPillar(p);
              }}
            />
          </div>

          {actionMode === 'goal' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="wol-action-quarter">Trimestre</FieldLabel>
                <TactileSelect
                  id="wol-action-quarter"
                  value={actionQuarter}
                  onChange={(e) => setActionQuarter(e.target.value as GoalQuarter)}
                >
                  {QUARTER_META.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.shortLabel} ({q.monthsLabel})
                    </option>
                  ))}
                </TactileSelect>
              </div>
              <div>
                <FieldLabel htmlFor="wol-action-date">Prazo (opcional)</FieldLabel>
                <TactileInput
                  id="wol-action-date"
                  type="date"
                  value={actionTargetDate}
                  onChange={(e) => setActionTargetDate(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="wol-task-date">Data</FieldLabel>
                <TactileInput
                  id="wol-task-date"
                  type="date"
                  value={actionTargetDate}
                  onChange={(e) => setActionTargetDate(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div>
                <FieldLabel htmlFor="wol-task-duration">Duração</FieldLabel>
                <TactileSelect
                  id="wol-task-duration"
                  value={actionDuration}
                  onChange={(e) => setActionDuration(Number(e.target.value))}
                  className="font-mono tabular-nums"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </TactileSelect>
              </div>
            </div>
          )}
        </form>
      </ResponsiveSheet>
    </section>
  );
};
