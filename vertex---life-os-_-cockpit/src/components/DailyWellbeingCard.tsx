import React, { useId, useMemo, useState } from 'react';
import {
  BatteryLow,
  Check,
  Droplets,
  Flame,
  Meh,
  Moon,
  Settings2,
  Smile,
  SmilePlus,
  Star,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  DEFAULT_WATER_GOAL_ML,
  DEFAULT_WATER_STEP_ML,
  WellbeingMood,
  calculateSleepDurationMinutes,
  formatSleepDuration,
} from '../types/planner';

interface DailyWellbeingCardProps {
  dateKey: string;
}

const WATER_STEP_PRESETS = [200, 250, 300, 500] as const;
const SLEEP_GOAL_MINUTES = 8 * 60;

const SLEEP_QUALITY_LABELS: Record<number, string> = {
  1: 'Ruim',
  2: 'Regular',
  3: 'Boa',
  4: 'Ótima',
  5: 'Revigorante',
};

interface MoodConfig {
  id: WellbeingMood;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  primary: string;
  secondary: string;
  lightText: string;
  tint: string;
  border: string;
  glow: string;
}

const MOOD_OPTIONS: MoodConfig[] = [
  {
    id: 'great',
    label: 'Ótimo',
    icon: SmilePlus,
    primary: '#8FD84A',
    secondary: '#34D399',
    lightText: '#3F7D18',
    tint: 'rgba(143, 216, 74, 0.14)',
    border: 'rgba(143, 216, 74, 0.45)',
    glow: 'rgba(143, 216, 74, 0.35)',
  },
  {
    id: 'good',
    label: 'Bem',
    icon: Smile,
    primary: 'var(--accent)',
    secondary: '#6366F1',
    lightText: 'var(--accent)',
    tint: 'var(--accent-tint)',
    border: 'rgba(128, 87, 227, 0.45)',
    glow: 'var(--accent-glow)',
  },
  {
    id: 'neutral',
    label: 'Neutro',
    icon: Meh,
    primary: '#94A3B8',
    secondary: '#64748B',
    lightText: '#475569',
    tint: 'rgba(148, 163, 184, 0.16)',
    border: 'rgba(148, 163, 184, 0.45)',
    glow: 'rgba(148, 163, 184, 0.28)',
  },
  {
    id: 'tired',
    label: 'Cansado',
    icon: BatteryLow,
    primary: '#F59E0B',
    secondary: '#D97706',
    lightText: '#B45309',
    tint: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
    glow: 'rgba(245, 158, 11, 0.32)',
  },
  {
    id: 'stressed',
    label: 'Estressado',
    icon: Flame,
    primary: '#F97316',
    secondary: '#E11D48',
    lightText: '#C2410C',
    tint: 'rgba(249, 115, 22, 0.14)',
    border: 'rgba(249, 115, 22, 0.45)',
    glow: 'rgba(249, 115, 22, 0.34)',
  },
];

const GLASS_TICKS = [
  { pct: 100, y: 15, x1: 44.5, x2: 50 },
  { pct: 75, y: 31.5, x1: 44, x2: 49 },
  { pct: 50, y: 48, x1: 43, x2: 48 },
  { pct: 25, y: 64.5, x1: 42, x2: 46.5 },
] as const;

const WATER_BUBBLES = [
  { cx: 24, cy: 74, r: 1.5, dur: '3.4s', delay: '0s' },
  { cx: 33, cy: 77, r: 1.1, dur: '4.2s', delay: '1.1s' },
  { cx: 39, cy: 72, r: 1.7, dur: '3.9s', delay: '2.0s' },
  { cx: 28, cy: 76, r: 1.0, dur: '4.7s', delay: '0.6s' },
] as const;

// Proportional stars inside the larger 180x118 Sleep Arc viewBox
const SLEEP_STARS = [
  { x: 52, y: 54, size: 5.2, dur: '3.1s', delay: '0s' },
  { x: 128, y: 50, size: 4.4, dur: '4.0s', delay: '1.2s' },
  { x: 115, y: 77, size: 3.6, dur: '3.6s', delay: '0.5s' },
] as const;

function formatMl(ml: number): string {
  return ml.toLocaleString('pt-BR');
}

/* ============================================================
   VERTEX PRISM MASCOT — Animated Monolithic Crystal Mascot
   ============================================================ */
interface VertexPrismMascotProps {
  mood?: WellbeingMood;
  uid: string;
}

const VertexPrismMascot: React.FC<VertexPrismMascotProps> = ({ mood, uid }) => {
  const palette = useMemo(() => {
    switch (mood) {
      case 'great':
        return {
          left: '#8FD84A',
          right: '#34D399',
          top: '#D9F99D',
          glow: 'rgba(143, 216, 74, 0.36)',
          stroke: 'rgba(217, 249, 157, 0.65)',
          motionClass: 'animate-mascot-jump',
        };
      case 'good':
        return {
          left: 'var(--accent)',
          right: '#6366F1',
          top: '#C4B5FD',
          glow: 'var(--accent-glow)',
          stroke: 'rgba(196, 181, 253, 0.6)',
          motionClass: 'animate-mascot-float',
        };
      case 'neutral':
        return {
          left: '#94A3B8',
          right: '#64748B',
          top: '#CBD5E1',
          glow: 'rgba(148, 163, 184, 0.25)',
          stroke: 'rgba(226, 232, 240, 0.5)',
          motionClass: '',
        };
      case 'tired':
        return {
          left: '#F59E0B',
          right: '#B45309',
          top: '#FDE68A',
          glow: 'rgba(245, 158, 11, 0.30)',
          stroke: 'rgba(253, 230, 138, 0.55)',
          motionClass: 'animate-mascot-breathe',
        };
      case 'stressed':
        return {
          left: '#F97316',
          right: '#E11D48',
          top: '#FDBA74',
          glow: 'rgba(249, 115, 22, 0.36)',
          stroke: 'rgba(253, 186, 116, 0.6)',
          motionClass: 'animate-mascot-jitter',
        };
      default:
        return {
          left: 'var(--accent)',
          right: '#64748B',
          top: '#CBD5E1',
          glow: 'rgba(148, 163, 184, 0.20)',
          stroke: 'rgba(203, 213, 225, 0.42)',
          motionClass: 'animate-mascot-float',
        };
    }
  }, [mood]);

  const leftGradId = `prism-l-${uid}`;
  const rightGradId = `prism-r-${uid}`;
  const isUnselected = !mood;

  return (
    <div className="relative flex items-center justify-center mx-auto select-none">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-20 w-20 rounded-full blur-xl transition-colors duration-500"
        style={{ backgroundColor: palette.glow }}
      />

      <svg
        viewBox="0 0 110 98"
        className="relative w-[112px] h-[112px] mx-auto overflow-visible"
        role="img"
        aria-label={mood ? `Mascote Vertex expressando humor ${mood}` : 'Mascote Vertex'}
      >
        <defs>
          <linearGradient id={leftGradId} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor={palette.top} stopOpacity={isUnselected ? 0.55 : 0.95} />
            <stop offset="42%" stopColor={palette.left} stopOpacity={isUnselected ? 0.55 : 0.96} />
            <stop offset="100%" stopColor={palette.right} stopOpacity={isUnselected ? 0.5 : 0.92} />
          </linearGradient>
          <linearGradient id={rightGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.left} stopOpacity={isUnselected ? 0.45 : 0.85} />
            <stop offset="100%" stopColor={palette.right} stopOpacity={isUnselected ? 0.45 : 0.98} />
          </linearGradient>
        </defs>

        {/* Ground Shadow Ellipse */}
        <ellipse
          cx="55"
          cy="89"
          rx={mood === 'great' ? '16' : '20'}
          ry="3.4"
          fill="currentColor"
          className="text-black/15 dark:text-black/45 transition-all duration-300"
        />

        {/* GREAT: 2 Rising Sparkles */}
        {mood === 'great' && (
          <g aria-hidden="true">
            <path
              d="M24 28 Q24 32.5 28.5 32.5 Q24 32.5 24 37 Q24 32.5 19.5 32.5 Q24 32.5 24 28 Z"
              fill="#D9F99D"
              className="animate-sparkle-rise"
              style={
                {
                  '--sparkle-dur': '1.9s',
                  '--sparkle-delay': '0s',
                } as React.CSSProperties
              }
            />
            <path
              d="M86 22 Q86 26 90 26 Q86 26 86 30 Q86 26 82 26 Q86 26 86 22 Z"
              fill="#8FD84A"
              className="animate-sparkle-rise"
              style={
                {
                  '--sparkle-dur': '2.3s',
                  '--sparkle-delay': '0.8s',
                } as React.CSSProperties
              }
            />
          </g>
        )}

        {/* TIRED: Rising zZz */}
        {mood === 'tired' && (
          <g aria-hidden="true">
            <text
              x="75"
              y="26"
              fill="#F59E0B"
              fontSize="11"
              fontWeight="700"
              fontFamily="var(--font-mono, monospace)"
              className="animate-zzz-float"
              style={{ '--zzz-delay': '0s' } as React.CSSProperties}
            >
              z
            </text>
            <text
              x="83"
              y="20"
              fill="#FBBF24"
              fontSize="13"
              fontWeight="700"
              fontFamily="var(--font-mono, monospace)"
              className="animate-zzz-float"
              style={{ '--zzz-delay': '0.9s' } as React.CSSProperties}
            >
              Z
            </text>
            <text
              x="92"
              y="14"
              fill="#FDE68A"
              fontSize="10"
              fontWeight="700"
              fontFamily="var(--font-mono, monospace)"
              className="animate-zzz-float"
              style={{ '--zzz-delay': '1.7s' } as React.CSSProperties}
            >
              z
            </text>
          </g>
        )}

        {/* STRESSED: Small Tension Lines */}
        {mood === 'stressed' && (
          <g aria-hidden="true" stroke="#FB923C" strokeWidth="1.8" strokeLinecap="round">
            <path d="M21 25 L27 29.5" />
            <path d="M18 34 L25 35.5" />
            <path d="M89 25 L83 29.5" />
            <path d="M92 34 L85 35.5" />
          </g>
        )}

        {/* Animated Monolithic Prism Body (generous crystal scale) */}
        <g className={palette.motionClass}>
          <polygon points="55,10 27,48 55,83" fill={`url(#${leftGradId})`} />
          <polygon points="55,10 83,48 55,83" fill={`url(#${rightGradId})`} />
          <polygon points="55,10 37,40 55,33 73,40" fill="#FFFFFF" fillOpacity="0.16" />
          <line
            x1="55"
            y1="10"
            x2="55"
            y2="83"
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="1.1"
          />
          <polygon
            points="55,10 83,48 55,83 27,48"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {mood === 'great' && (
            <g
              stroke="#0B0B10"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <path d="M42.5 47.5 Q46 42.8 49.5 47.5" />
              <path d="M60.5 47.5 Q64 42.8 67.5 47.5" />
              <path d="M48.5 55 Q55 61 61.5 55" />
            </g>
          )}

          {(mood === 'good' || !mood) && (
            <g>
              <g className="animate-mascot-blink">
                <circle cx="46.5" cy="47" r="2.5" fill="#0B0B10" />
                <circle cx="63.5" cy="47" r="2.5" fill="#0B0B10" />
                <circle cx="47.3" cy="46.1" r="0.75" fill="#FFFFFF" />
                <circle cx="64.3" cy="46.1" r="0.75" fill="#FFFFFF" />
              </g>
              <path
                d="M49.5 55.5 Q55 59.5 60.5 55.5"
                fill="none"
                stroke="#0B0B10"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </g>
          )}

          {mood === 'neutral' && (
            <g>
              <g className="animate-mascot-blink">
                <circle cx="46.5" cy="47" r="2.4" fill="#0B0B10" />
                <circle cx="63.5" cy="47" r="2.4" fill="#0B0B10" />
              </g>
              <line
                x1="49.5"
                y1="56"
                x2="60.5"
                y2="56"
                stroke="#0B0B10"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </g>
          )}

          {mood === 'tired' && (
            <g stroke="#0B0B10" strokeWidth="2.2" strokeLinecap="round" fill="none">
              <path d="M42.5 47 Q46.5 49.8 50.5 47" />
              <path d="M59.5 47 Q63.5 49.8 67.5 47" />
              <ellipse cx="55" cy="57" rx="2.6" ry="1.9" fill="#0B0B10" stroke="none" />
            </g>
          )}

          {mood === 'stressed' && (
            <g stroke="#0B0B10" strokeLinecap="round" fill="none">
              <path d="M42.5 43 L50 45.8" strokeWidth="2.1" />
              <path d="M67.5 43 L60 45.8" strokeWidth="2.1" />
              <circle cx="46.8" cy="48.5" r="2.1" fill="#0B0B10" stroke="none" />
              <circle cx="63.2" cy="48.5" r="2.1" fill="#0B0B10" stroke="none" />
              <path d="M48 57.5 Q50.5 54.8 53 57.5 T57.5 57.5 T62 57.5" strokeWidth="1.9" />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};

/* ============================================================
   DAILY WELLBEING CARD ("Pulso do Dia")
   ============================================================ */
export const DailyWellbeingCard: React.FC<DailyWellbeingCardProps> = ({ dateKey }) => {
  const { state, updateDailyWellbeing } = usePlanner();
  const uid = useId().replace(/:/g, '');
  const isDark = state.settings.theme === 'dark';

  const entry = useMemo(() => {
    const existing = state.dailyWellbeing?.[dateKey];
    const allEntries = Object.values(state.dailyWellbeing ?? {});
    const inheritedGoal =
      existing?.waterGoalMl ??
      allEntries.find((e) => e.waterGoalMl > 0)?.waterGoalMl ??
      DEFAULT_WATER_GOAL_ML;
    const inheritedStep =
      existing?.waterStepMl ??
      allEntries.find((e) => (e.waterStepMl ?? 0) > 0)?.waterStepMl ??
      DEFAULT_WATER_STEP_ML;
    return {
      waterMl: existing?.waterMl ?? 0,
      waterGoalMl: inheritedGoal,
      waterStepMl: inheritedStep,
      waterHistory: existing?.waterHistory ?? [],
      sleepBedtime: existing?.sleepBedtime ?? '',
      sleepWakeTime: existing?.sleepWakeTime ?? '',
      sleepQuality: existing?.sleepQuality ?? 0,
      mood: existing?.mood,
      note: existing?.note ?? '',
    };
  }, [state.dailyWellbeing, dateKey]);

  const [waterConfigOpen, setWaterConfigOpen] = useState(false);
  const [stepDraft, setStepDraft] = useState(String(entry.waterStepMl));
  const [goalDraft, setGoalDraft] = useState(String(entry.waterGoalMl));

  const waterRatio = useMemo(
    () => Math.min(1, Math.max(0, entry.waterMl / Math.max(1, entry.waterGoalMl))),
    [entry.waterMl, entry.waterGoalMl]
  );
  const waterPct = Math.round(waterRatio * 100);
  const waterGoalReached = entry.waterMl >= entry.waterGoalMl && entry.waterGoalMl > 0;
  const waveTranslateY = (1 - waterRatio) * 69;

  // Sleep progress math (8h target) for the generous 180x118 semicircle (r = 68)
  const sleepMinutes = useMemo(
    () => calculateSleepDurationMinutes(entry.sleepBedtime, entry.sleepWakeTime),
    [entry.sleepBedtime, entry.sleepWakeTime]
  );
  const sleepRatio = useMemo(
    () => (sleepMinutes !== null ? Math.min(1, Math.max(0, sleepMinutes / SLEEP_GOAL_MINUTES)) : 0),
    [sleepMinutes]
  );
  const sleepPct = Math.round(sleepRatio * 100);
  const sleepArcRadius = 68;
  const sleepArcLen = Math.PI * sleepArcRadius;
  const sleepDashOffset = sleepArcLen * (1 - sleepRatio);

  const activeMood = useMemo(
    () => MOOD_OPTIONS.find((m) => m.id === entry.mood) ?? null,
    [entry.mood]
  );

  const handleStepWater = (direction: 1 | -1) => {
    const step = entry.waterStepMl;
    const nextMl = Math.max(0, entry.waterMl + direction * step);
    const nextHistory =
      direction === 1
        ? [...entry.waterHistory, step].slice(-40)
        : entry.waterHistory.slice(0, -1);
    updateDailyWellbeing(dateKey, {
      waterMl: nextMl,
      waterGoalMl: entry.waterGoalMl,
      waterStepMl: step,
      waterHistory: nextHistory,
    });
  };

  const openWaterConfig = () => {
    setStepDraft(String(entry.waterStepMl));
    setGoalDraft(String(entry.waterGoalMl));
    setWaterConfigOpen((prev) => !prev);
  };

  const handleSaveWaterConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStep = Number(stepDraft.replace(/\D/g, ''));
    const parsedGoal = Number(goalDraft.replace(/\D/g, ''));
    updateDailyWellbeing(dateKey, {
      waterStepMl:
        Number.isFinite(parsedStep) && parsedStep >= 50 && parsedStep <= 2000
          ? Math.round(parsedStep)
          : entry.waterStepMl,
      waterGoalMl:
        Number.isFinite(parsedGoal) && parsedGoal >= 250 && parsedGoal <= 10000
          ? Math.round(parsedGoal)
          : entry.waterGoalMl,
    });
    setWaterConfigOpen(false);
  };

  const glassClipId = `glass-clip-${uid}`;
  const waveGradFrontId = `wave-front-${uid}`;
  const waveGradBackId = `wave-back-${uid}`;
  const glassSheenId = `glass-sheen-${uid}`;
  const sleepGradId = `sleep-arc-${uid}`;

  return (
    <section
      aria-label="Pulso do Dia — Água, Sono e Humor"
      className="bento rounded-2xl p-4"
    >
      {/* Compact Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-[var(--card-border)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-1.5 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: waterGoalReached ? 'var(--lime)' : 'var(--accent)' }}
            aria-hidden="true"
          />
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Pulso do Dia
          </span>
        </div>

        <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
          {waterGoalReached ? 'Meta de água atingida' : `${waterPct}% água`}
          {sleepMinutes !== null ? ` • ${formatSleepDuration(sleepMinutes)}` : ''}
          {activeMood ? ` • ${activeMood.label}` : ''}
        </span>
      </div>

      {/* 3-Column Compact & Hero-Proportioned Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-0 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-[var(--card-border)]">
        {/* ============================================================
            1. ÁGUA — COPO PROTAGONISTA 96x118 + BOTÕES PÍLULA COMPACTOS
           ============================================================ */}
        <div className="flex flex-col items-center justify-start gap-2.5 h-full min-w-0 w-full px-3 py-2 overflow-hidden text-center">
          {/* Fixed-Height Header (h-6) */}
          <div className="h-6 w-full flex items-center justify-between gap-2 text-xs min-w-0">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)]">
              <Droplets className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>Água</span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="font-mono text-[11px] font-semibold tabular-nums"
                style={{ color: waterGoalReached ? 'var(--lime)' : 'var(--text-muted)' }}
              >
                {waterGoalReached ? 'Meta!' : `${waterPct}%`}
              </span>
              <button
                type="button"
                onClick={openWaterConfig}
                aria-expanded={waterConfigOpen}
                aria-label="Configurar porção e meta diária de água"
                title="Configurar porção e meta de água"
                className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                  waterConfigOpen
                    ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                }`}
              >
                {waterConfigOpen ? (
                  <X className="h-3 w-3" />
                ) : (
                  <Settings2 className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>

          {/* Uniform Hero Animation Wrapper (h-[128px]) */}
          <div className="flex items-center justify-center h-[128px] w-full shrink-0">
            {waterConfigOpen ? (
              <form
                onSubmit={handleSaveWaterConfig}
                className="w-full max-w-[216px] mx-auto rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-2.5 space-y-2 text-left animate-fade-in"
              >
                <div className="grid grid-cols-4 gap-1">
                  {WATER_STEP_PRESETS.map((preset) => {
                    const selected = Number(stepDraft) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setStepDraft(String(preset))}
                        className={`rounded-md py-0.5 text-[10px] font-mono font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                            : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                      Porção (ml)
                    </span>
                    <input
                      type="number"
                      min={50}
                      max={2000}
                      step={50}
                      value={stepDraft}
                      onChange={(e) => setStepDraft(e.target.value)}
                      className="w-full min-w-0 rounded-md border border-[var(--card-border)] bg-[var(--card)] px-1.5 py-1 text-[11px] font-mono tabular-nums text-[var(--text-main)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                      Meta (ml)
                    </span>
                    <input
                      type="number"
                      min={250}
                      max={10000}
                      step={100}
                      value={goalDraft}
                      onChange={(e) => setGoalDraft(e.target.value)}
                      className="w-full min-w-0 rounded-md border border-[var(--card-border)] bg-[var(--card)] px-1.5 py-1 text-[11px] font-mono tabular-nums text-[var(--text-main)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-[var(--accent)] py-1 text-[11px] font-semibold text-white hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  <span>Salvar</span>
                </button>
              </form>
            ) : (
              <div className="relative flex items-center justify-center mx-auto">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-3 rounded-full blur-xl transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(143, 216, 74, 0.34) 0%, rgba(143, 216, 74, 0) 70%)',
                    opacity: waterGoalReached ? 1 : 0,
                  }}
                />

                <svg
                  viewBox="0 0 64 88"
                  className="relative w-[96px] h-[118px] mx-auto overflow-visible"
                  role="img"
                  aria-label={`Copo de água em ${waterPct}% da meta diária`}
                >
                  <defs>
                    <clipPath id={glassClipId}>
                      <path d="M11 10 L53 10 L47.5 76 Q47 81 42 81 L22 81 Q17 81 16.5 76 Z" />
                    </clipPath>

                    <linearGradient id={waveGradFrontId} x1="0" y1="0" x2="0.3" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
                      <stop offset="52%" stopColor="#0EA5E9" stopOpacity="0.94" />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity="0.96" />
                    </linearGradient>

                    <linearGradient id={waveGradBackId} x1="0" y1="0" x2="0.2" y2="1">
                      <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.55" />
                      <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.48" />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity="0.55" />
                    </linearGradient>

                    <linearGradient id={glassSheenId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
                      <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  <path
                    d="M11 10 L53 10 L47.5 76 Q47 81 42 81 L22 81 Q17 81 16.5 76 Z"
                    fill="var(--bg-surface)"
                    fillOpacity={isDark ? 0.85 : 0.72}
                  />

                  <g clipPath={`url(#${glassClipId})`}>
                    <g
                      style={{
                        transform: `translateY(${waveTranslateY.toFixed(2)}px)`,
                        transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: 'transform',
                      }}
                    >
                      <g className="animate-wave-back">
                        <path
                          d="M0 16 Q30 10.5 60 16 T120 16 T180 16 T240 16 L240 102 L0 102 Z"
                          fill={`url(#${waveGradBackId})`}
                        />
                      </g>

                      <g className="animate-wave-front">
                        <path
                          d="M0 17 Q30 22.5 60 17 T120 17 T180 17 T240 17 L240 102 L0 102 Z"
                          fill={`url(#${waveGradFrontId})`}
                        />
                        <path
                          d="M0 17 Q30 22.5 60 17 T120 17 T180 17 T240 17"
                          fill="none"
                          stroke="#BAE6FD"
                          strokeOpacity="0.65"
                          strokeWidth="1.2"
                        />
                      </g>

                      {entry.waterMl > 0 &&
                        WATER_BUBBLES.map((b, i) => (
                          <circle
                            key={i}
                            cx={b.cx}
                            cy={b.cy}
                            r={b.r}
                            fill="#E0F2FE"
                            className="animate-bubble"
                            style={
                              {
                                '--bubble-dur': b.dur,
                                '--bubble-delay': b.delay,
                              } as React.CSSProperties
                            }
                          />
                        ))}
                    </g>
                  </g>

                  {GLASS_TICKS.map((tick) => {
                    const reached = waterPct >= tick.pct;
                    return (
                      <line
                        key={tick.pct}
                        x1={tick.x1}
                        y1={tick.y}
                        x2={tick.x2}
                        y2={tick.y}
                        stroke={
                          reached
                            ? waterGoalReached
                              ? '#8FD84A'
                              : '#38BDF8'
                            : isDark
                              ? 'rgba(255,255,255,0.20)'
                              : 'rgba(28,25,23,0.22)'
                        }
                        strokeWidth={tick.pct === 100 ? '1.3' : '1'}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  <path
                    d="M16.5 16 L20.2 73"
                    stroke={`url(#${glassSheenId})`}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />

                  <ellipse
                    cx="32"
                    cy="10"
                    rx="21"
                    ry="2.2"
                    fill="none"
                    stroke={
                      waterGoalReached
                        ? 'var(--lime)'
                        : isDark
                          ? 'rgba(255,255,255,0.24)'
                          : 'rgba(28,25,23,0.20)'
                    }
                    strokeWidth="1.1"
                  />

                  <path
                    d="M11 10 L53 10 L47.5 76 Q47 81 42 81 L22 81 Q17 81 16.5 76 Z"
                    fill="none"
                    stroke={
                      waterGoalReached
                        ? 'var(--lime)'
                        : isDark
                          ? 'rgba(255,255,255,0.22)'
                          : 'rgba(28,25,23,0.22)'
                    }
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            )}
          </div>

          {/* Compact Readout + 2 Centered Pill Buttons */}
          <div className="mt-1 w-full flex flex-col items-center gap-2">
            <p className="text-xs font-mono text-[var(--text-muted)] tabular-nums text-center">
              <span className="font-semibold text-[var(--text-main)]">
                {formatMl(entry.waterMl)}
              </span>{' '}
              / {formatMl(entry.waterGoalMl)} ml
            </p>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleStepWater(-1)}
                disabled={entry.waterMl <= 0}
                aria-label={`Remover ${entry.waterStepMl} ml de água`}
                className="h-7 px-3 rounded-full text-[11px] font-mono font-medium border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--card-hover)] active:scale-95 disabled:opacity-35 transition-all tabular-nums cursor-pointer"
              >
                -{entry.waterStepMl}ml
              </button>
              <button
                type="button"
                onClick={() => handleStepWater(1)}
                aria-label={`Adicionar ${entry.waterStepMl} ml de água`}
                className="h-7 px-3 rounded-full text-[11px] font-mono font-medium bg-[var(--accent)] text-white hover:opacity-90 active:scale-95 transition-all tabular-nums cursor-pointer"
              >
                +{entry.waterStepMl}ml
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================
            2. SONO — ARCO SEMICIRCULAR 180x118 + HORÁRIOS & 5 ESTRELAS
           ============================================================ */}
        <div className="pt-4 lg:pt-2 flex flex-col items-center justify-start gap-2.5 h-full min-w-0 w-full px-3 py-2 overflow-hidden text-center">
          {/* Fixed-Height Header (h-6) */}
          <div className="h-6 w-full flex items-center justify-between gap-2 text-xs min-w-0">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)]">
              <Moon className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span>Sono</span>
            </span>

            <span className="font-mono text-sm font-semibold tracking-tight text-[var(--text-main)] tabular-nums leading-none">
              {sleepMinutes !== null ? formatSleepDuration(sleepMinutes) : '—'}
            </span>
          </div>

          {/* Uniform Hero Animation Wrapper (h-[128px]) */}
          <div className="flex items-center justify-center h-[128px] w-full shrink-0">
            <svg
              viewBox="0 0 180 116"
              className="w-full max-w-[180px] h-[118px] mx-auto overflow-visible"
              role="img"
              aria-label={
                sleepMinutes !== null
                  ? `Sono de ${formatSleepDuration(sleepMinutes)}, ${sleepPct}% da meta de 8 horas`
                  : 'Ciclo de sono não registrado'
              }
            >
              <defs>
                <linearGradient id={sleepGradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="#818CF8" />
                </linearGradient>
              </defs>

              {/* Base Semicircular Track (center 90, 92; radius 68) */}
              <path
                d="M 22 92 A 68 68 0 0 1 158 92"
                fill="none"
                stroke="var(--card-border)"
                strokeWidth="9.5"
                strokeLinecap="round"
              />

              {/* Filled Sleep Arc */}
              {sleepRatio > 0 && (
                <path
                  d="M 22 92 A 68 68 0 0 1 158 92"
                  fill="none"
                  stroke={`url(#${sleepGradId})`}
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  strokeDasharray={sleepArcLen}
                  strokeDashoffset={sleepDashOffset}
                  style={{
                    transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              )}

              {/* 3 Twinkling Stars */}
              {SLEEP_STARS.map((st, idx) => (
                <path
                  key={idx}
                  d={`M ${st.x} ${st.y - st.size} Q ${st.x} ${st.y} ${st.x + st.size} ${st.y} Q ${st.x} ${st.y} ${st.x} ${st.y + st.size} Q ${st.x} ${st.y} ${st.x - st.size} ${st.y} Q ${st.x} ${st.y} ${st.x} ${st.y - st.size} Z`}
                  fill="#A5B4FC"
                  className="animate-twinkle"
                  style={
                    {
                      '--twinkle-dur': st.dur,
                      '--twinkle-delay': st.delay,
                    } as React.CSSProperties
                  }
                />
              ))}

              {/* Prominent Crescent Moon with Soft Halo */}
              <g
                transform="translate(74, 48) scale(1.65)"
                style={{ filter: 'drop-shadow(0 0 7px var(--accent-glow))' }}
              >
                <path
                  d="M15.2 10.6A7.6 7.6 0 0 1 6.4 1.8a7.8 7.8 0 1 0 9.6 9.6c-.25-.28-.53-.54-.8-.8Z"
                  fill="var(--accent)"
                />
              </g>

              <text
                x="90"
                y="108"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="11"
                fontFamily="var(--font-mono, monospace)"
              >
                {sleepMinutes !== null ? `${sleepPct}% · meta 8h` : 'meta 8h'}
              </text>
            </svg>
          </div>

          {/* Compact Dormi / Acordei Inputs + 5 Centered Stars */}
          <div className="w-full flex flex-col items-center gap-1.5">
            <div className="grid grid-cols-2 gap-2 w-full max-w-[200px] mx-auto">
              <label className="flex flex-col items-center gap-0.5 min-w-0">
                <span className="text-[9px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Dormi
                </span>
                <input
                  type="time"
                  value={entry.sleepBedtime}
                  onChange={(e) =>
                    updateDailyWellbeing(dateKey, {
                      sleepBedtime: e.target.value || undefined,
                    })
                  }
                  aria-label="Horário em que dormiu"
                  className="w-full min-w-0 text-xs font-mono tabular-nums text-center px-1.5 py-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                />
              </label>

              <label className="flex flex-col items-center gap-0.5 min-w-0">
                <span className="text-[9px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Acordei
                </span>
                <input
                  type="time"
                  value={entry.sleepWakeTime}
                  onChange={(e) =>
                    updateDailyWellbeing(dateKey, {
                      sleepWakeTime: e.target.value || undefined,
                    })
                  }
                  aria-label="Horário em que acordou"
                  className="w-full min-w-0 text-xs font-mono tabular-nums text-center px-1.5 py-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                />
              </label>
            </div>

            <div
              className="mt-1 flex items-center justify-center gap-1.5"
              role="group"
              aria-label="Qualidade do sono"
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (entry.sleepQuality ?? 0) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() =>
                      updateDailyWellbeing(dateKey, {
                        sleepQuality: entry.sleepQuality === star ? undefined : star,
                      })
                    }
                    title={`${star}/5 — ${SLEEP_QUALITY_LABELS[star]}`}
                    aria-label={`${star} de 5 estrelas — ${SLEEP_QUALITY_LABELS[star]}`}
                    aria-pressed={active}
                    className="p-0.5 transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none cursor-pointer"
                  >
                    <Star
                      className={`h-3.5 w-3.5 transition-all duration-200 ${
                        active
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[var(--text-muted)]/35 hover:text-amber-400/75'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================
            3. HUMOR — MASCOTE PRISMA 112x112 + 5 BOTÕES & NOTA COMPACTA
           ============================================================ */}
        <div className="pt-4 lg:pt-2 flex flex-col items-center justify-start gap-2.5 h-full min-w-0 w-full px-3 py-2 overflow-hidden text-center">
          {/* Fixed-Height Header (h-6) */}
          <div className="h-6 w-full flex items-center justify-between gap-2 text-xs min-w-0">
            <span className="font-medium text-[var(--text-muted)]">Humor</span>
            <span
              className="font-semibold transition-colors"
              style={{
                color: activeMood
                  ? isDark
                    ? activeMood.primary
                    : activeMood.lightText
                  : 'var(--text-muted)',
              }}
            >
              {activeMood ? activeMood.label : '—'}
            </span>
          </div>

          {/* Uniform Hero Animation Wrapper (h-[128px]) */}
          <div className="flex items-center justify-center h-[128px] w-full shrink-0">
            <VertexPrismMascot mood={entry.mood} uid={uid} />
          </div>

          {/* Compact 5 Mood Buttons + Discreet Note Input */}
          <div className="w-full max-w-[210px] mx-auto flex flex-col items-center gap-2">
            <div
              className="w-full flex items-center justify-between gap-1"
              role="group"
              aria-label="Registrar humor do dia"
            >
              {MOOD_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = entry.mood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateDailyWellbeing(dateKey, {
                        mood: isSelected ? undefined : opt.id,
                      })
                    }
                    aria-pressed={isSelected}
                    aria-label={opt.label}
                    title={opt.label}
                    className="flex-1 min-w-0 h-8 flex items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 cursor-pointer"
                    style={
                      isSelected
                        ? {
                            backgroundColor: opt.tint,
                            borderColor: opt.border,
                            color: isDark ? opt.primary : opt.lightText,
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: 'var(--card-border)',
                            color: 'var(--text-muted)',
                          }
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={entry.note}
              maxLength={240}
              onChange={(e) => updateDailyWellbeing(dateKey, { note: e.target.value })}
              placeholder="Nota rápida do dia..."
              aria-label="Nota rápida de bem-estar do dia"
              className="w-full min-w-0 bg-transparent border-0 border-b border-[var(--card-border)] focus:border-[var(--accent)] pb-1 pt-0.5 text-xs text-center text-[var(--text-main)] placeholder:text-[var(--text-muted)]/65 focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
