import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  Flame,
  Link2,
  PauseCircle,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  Habit,
  HabitFrequency,
  PILLAR_LIST,
  PillarId,
  VacationPeriod,
  WEEK_DAYS_MON_FIRST,
  formatSafeUrl,
  getHabitCurrentStreak,
  getTodayDateKey,
  isDateInPause,
  isHabitScheduledOnDay,
  parseDateKey,
  toDateKey,
} from '../../types/planner';
import { ConsistencyHeatmap } from '../ConsistencyHeatmap';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  MODAL_PRIMARY_BTN_CLASS,
  MODAL_SECONDARY_BTN_CLASS,
  PillarSelector,
  TactileInput,
  TactileSelect,
} from '../ui/TactileFormControls';

const WEEKDAYS_SUN_FIRST = [
  { id: 0, letter: 'D', short: 'Dom' },
  { id: 1, letter: 'S', short: 'Seg' },
  { id: 2, letter: 'T', short: 'Ter' },
  { id: 3, letter: 'Q', short: 'Qua' },
  { id: 4, letter: 'Q', short: 'Qui' },
  { id: 5, letter: 'S', short: 'Sex' },
  { id: 6, letter: 'S', short: 'Sáb' },
];

const FREQUENCY_OPTIONS: { value: HabitFrequency; label: string }[] = [
  { value: 'daily', label: 'Todos os dias' },
  { value: 'weekdays', label: 'Seg – Sex' },
  { value: 'custom_days', label: 'Dias específicos' },
];

function computeHabitRate30d(
  habit: Habit,
  todayDate: Date,
  vacationPeriods?: VacationPeriod[]
): number {
  let scheduled = 0;
  let completed = 0;
  const doneSet = new Set(habit.completedDates);
  for (let i = 0; i < 30; i++) {
    const d = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate() - i,
      12,
      0,
      0
    );
    const dateKey = toDateKey(d);
    if (isHabitScheduledOnDay(habit, d.getDay())) {
      const isFrozen = Boolean(isDateInPause(dateKey, vacationPeriods, 'freezeStreaks'));
      if (doneSet.has(dateKey)) {
        scheduled += 1;
        completed += 1;
      } else if (!isFrozen) {
        scheduled += 1;
      }
    }
  }
  return scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
}

function formatHabitFrequency(habit: Habit): string {
  if (habit.frequency === 'daily') return 'Todos os dias';
  if (habit.frequency === 'weekdays') return 'Seg – Sex';
  if (habit.customDays && habit.customDays.length > 0) {
    const names = WEEK_DAYS_MON_FIRST.filter((d) => habit.customDays?.includes(d.id)).map(
      (d) => d.short
    );
    return names.join(' • ');
  }
  return 'Personalizado';
}

export const HabitsTab: React.FC = () => {
  const { state, toggleHabitDate, addHabit, updateHabit, deleteHabit, navigateTo, showToast } =
    usePlanner();

  const todayKey = getTodayDateKey();
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const todayDow = todayDate.getDay();

  const [pillarFilter, setPillarFilter] = useState<PillarId | 'all'>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [pillarId, setPillarId] = useState<PillarId>('personal');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [targetStreak, setTargetStreak] = useState(21);
  const [externalUrl, setExternalUrl] = useState('');

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth(),
        todayDate.getDate() - (6 - i),
        12,
        0,
        0
      );
      const key = toDateKey(d);
      const dow = d.getDay();
      return {
        dateKey: key,
        dow,
        letter: WEEKDAYS_SUN_FIRST[dow].letter,
        short: WEEKDAYS_SUN_FIRST[dow].short,
        dayNum: d.getDate(),
        isToday: key === todayKey,
      };
    });
  }, [todayDate, todayKey]);

  const filteredHabits = useMemo(() => {
    if (pillarFilter === 'all') return state.habits;
    return state.habits.filter((h) => h.pillarId === pillarFilter);
  }, [state.habits, pillarFilter]);

  const activeFreezePause = useMemo(
    () => isDateInPause(todayKey, state.vacation_periods, 'freezeStreaks'),
    [todayKey, state.vacation_periods]
  );

  const kpis = useMemo(() => {
    const scheduledToday = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
    const doneToday = scheduledToday.filter((h) => h.completedDates.includes(todayKey)).length;
    const todayPct =
      scheduledToday.length > 0 ? Math.round((doneToday / scheduledToday.length) * 100) : 0;
    const bestStreak = state.habits.reduce(
      (max, h) => Math.max(max, getHabitCurrentStreak(h, todayKey, state.vacation_periods)),
      0
    );
    const avgRate =
      state.habits.length > 0
        ? Math.round(
            state.habits.reduce(
              (sum, h) => sum + computeHabitRate30d(h, todayDate, state.vacation_periods),
              0
            ) / state.habits.length
          )
        : 0;
    return {
      scheduledCount: scheduledToday.length,
      doneToday,
      todayPct,
      bestStreak,
      avgRate,
    };
  }, [state.habits, state.vacation_periods, todayDate, todayDow, todayKey]);

  const openNewModal = () => {
    setEditingHabit(null);
    setTitle('');
    setPillarId('personal');
    setFrequency('daily');
    setCustomDays([1, 3, 5]);
    setTargetStreak(21);
    setExternalUrl('');
    setSheetOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setPillarId(habit.pillarId);
    setFrequency(habit.frequency);
    setCustomDays(habit.customDays && habit.customDays.length > 0 ? habit.customDays : [1, 3, 5]);
    setTargetStreak(habit.targetStreak || 21);
    setExternalUrl(habit.externalUrl ?? '');
    setSheetOpen(true);
  };

  const toggleCustomDay = (dow: number) => {
    setCustomDays((prev) => {
      if (prev.includes(dow)) {
        const next = prev.filter((d) => d !== dow);
        return next.length === 0 ? [dow] : next;
      }
      return [...prev, dow].sort((a, b) => a - b);
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;

    if (editingHabit) {
      updateHabit(editingHabit.id, {
        title: cleaned,
        pillarId,
        frequency,
        customDays: frequency === 'custom_days' ? customDays : [],
        targetStreak: Math.max(1, targetStreak || 21),
        externalUrl: externalUrl.trim() || undefined,
      });
      showToast('Hábito atualizado.', 'success');
    } else {
      addHabit({
        title: cleaned,
        pillarId,
        frequency,
        customDays: frequency === 'custom_days' ? customDays : undefined,
        targetStreak: Math.max(1, targetStreak || 21),
        externalUrl: externalUrl.trim() || undefined,
      });
    }
    setSheetOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)] font-mono">
            CONSISTÊNCIA &amp; HÁBITOS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] mt-1 whitespace-normal break-words">
            Rastreador de Hábitos
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 whitespace-normal break-words leading-snug">
            Acompanhe sequências diárias, frequência por dia da semana e consistência acumulada
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('routines')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3.5 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Ir para Rotinas</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            <span>Novo Hábito</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bento rounded-2xl p-4 space-y-1.5 min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Hoje
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {kpis.doneToday}/{kpis.scheduledCount}
            </span>
            <span
              className="text-xs font-mono font-semibold"
              style={{ color: kpis.todayPct === 100 ? 'var(--lime)' : 'var(--accent)' }}
            >
              {kpis.todayPct}%
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">Hábitos ativos hoje</p>
        </div>

        <div className="bento rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Melhor Streak
            </span>
            {activeFreezePause ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] shrink-0">
                <PauseCircle className="h-3 w-3 shrink-0" />
                <span>Congelado</span>
              </span>
            ) : (
              <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {kpis.bestStreak}d
            </span>
            <span className="text-xs text-[var(--text-muted)]">seguidos</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {activeFreezePause ? 'Protegido durante a pausa' : 'Maior sequência atual'}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Média 30 Dias
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className="text-2xl font-mono font-semibold tabular-nums"
              style={{ color: 'var(--lime)' }}
            >
              {kpis.avgRate}%
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">Taxa média de execução</p>
        </div>

        <div className="bento rounded-2xl p-4 space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Total Ativos
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {state.habits.length}
            </span>
            <span className="text-xs text-[var(--text-muted)]">hábitos</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">Distribuídos nos pilares</p>
        </div>
      </div>

      {/* Pillar Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPillarFilter('all')}
          className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
            pillarFilter === 'all'
              ? 'text-white border-transparent'
              : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
          style={pillarFilter === 'all' ? { backgroundColor: 'var(--accent)' } : undefined}
        >
          Todos ({state.habits.length})
        </button>
        {PILLAR_LIST.map((p) => {
          const count = state.habits.filter((h) => h.pillarId === p.id).length;
          if (count === 0) return null;
          const active = pillarFilter === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPillarFilter(p.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'text-white border-transparent'
                  : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              style={active ? { backgroundColor: 'var(--accent)' } : undefined}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: active ? '#ffffff' : p.hex }}
              />
              <span>{p.label}</span>
              <span className="font-mono text-[10px] opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Main Bento Habits List */}
      <section className="bento rounded-2xl p-4 sm:p-5 min-w-0">
        {filteredHabits.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              Nenhum hábito encontrado neste filtro.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Criar primeiro hábito</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--card-border)]">
            {filteredHabits.map((habit) => {
              const isDoneToday = habit.completedDates.includes(todayKey);
              const streak = getHabitCurrentStreak(habit, todayKey, state.vacation_periods);
              const rate30 = computeHabitRate30d(habit, todayDate, state.vacation_periods);
              const pillarObj = PILLAR_LIST.find((p) => p.id === habit.pillarId);
              const safeUrl = formatSafeUrl(habit.externalUrl);

              return (
                <div
                  key={habit.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  {/* Left: Checkbox + Full Title + Metadata */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, todayKey)}
                      aria-label={isDoneToday ? `Desmarcar ${habit.title}` : `Concluir ${habit.title}`}
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all"
                      style={
                        isDoneToday
                          ? {
                              backgroundColor: 'var(--accent)',
                              borderColor: 'var(--accent)',
                              color: '#ffffff',
                            }
                          : {
                              borderColor: 'var(--card-hover)',
                              backgroundColor: 'transparent',
                            }
                      }
                    >
                      {isDoneToday && <Check className="h-3 w-3 stroke-[2.75]" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        className={`text-sm font-semibold whitespace-normal break-words leading-snug ${
                          isDoneToday
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-main)]'
                        }`}
                      >
                        {habit.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                        <span>{formatHabitFrequency(habit)}</span>
                        {pillarObj && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: pillarObj.hex }}
                              />
                              {pillarObj.label}
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="font-mono tabular-nums" style={{ color: 'var(--lime)' }}>
                          {rate30}% (30d)
                        </span>
                        {streak > 0 && (
                          <>
                            <span>•</span>
                            <span
                              className={`inline-flex items-center gap-0.5 font-mono ${
                                activeFreezePause ? 'text-[var(--text-muted)]' : 'text-amber-400'
                              }`}
                              title={activeFreezePause ? 'Streak congelado durante a pausa' : undefined}
                            >
                              {activeFreezePause ? (
                                <PauseCircle className="h-3 w-3 shrink-0" />
                              ) : (
                                <Flame className="h-3 w-3 shrink-0" />
                              )}
                              {streak}d
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Interactive Last 7 Days Matrix + Actions */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0 self-start lg:self-center min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto touch-scroll-x max-w-full pb-0.5">
                      {last7Days.map((day) => {
                        const checked = habit.completedDates.includes(day.dateKey);
                        const scheduled = isHabitScheduledOnDay(habit, day.dow);
                        const frozenPause = isDateInPause(
                          day.dateKey,
                          state.vacation_periods,
                          'freezeStreaks'
                        );
                        return (
                          <button
                            key={day.dateKey}
                            type="button"
                            onClick={() => toggleHabitDate(habit.id, day.dateKey)}
                            title={`${day.short} ${day.dayNum} • ${
                              checked
                                ? 'Concluído'
                                : frozenPause
                                  ? `Em pausa (${frozenPause.title}) — streak congelado`
                                  : 'Pendente'
                            }`}
                            className={`flex flex-col items-center justify-center h-9 w-8 rounded-lg border text-[10px] font-mono transition-all ${
                              checked
                                ? 'text-white border-transparent'
                                : !scheduled
                                  ? 'hatch-cell border-[var(--card-border)] text-[var(--text-muted)] opacity-60'
                                  : frozenPause
                                    ? 'border-dashed border-[var(--card-hover)] bg-[var(--accent-tint)]/30 text-[var(--text-muted)]'
                                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--card-hover)]'
                            } ${day.isToday ? 'ring-1 ring-[var(--accent)]' : ''}`}
                            style={checked ? { backgroundColor: 'var(--accent)' } : undefined}
                          >
                            <span className="text-[9px] leading-none">{day.letter}</span>
                            <span className="text-[10px] font-semibold leading-none mt-0.5">
                              {checked ? '✓' : day.dayNum}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-0.5">
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Abrir link do hábito"
                          className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(habit)}
                        aria-label="Editar hábito"
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit.id)}
                        aria-label="Excluir hábito"
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--bg-surface)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Consistency Heatmap (6 months) */}
      <ConsistencyHeatmap compact />

      {/* Create / Edit Habit Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingHabit ? 'Editar Hábito' : 'Novo Hábito'}
        subtitle="Defina frequência, dias ativos e pilar vinculado"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className={`flex-1 sm:flex-none shrink-0 ${MODAL_SECONDARY_BTN_CLASS}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="habit-form"
              className={`flex-1 sm:flex-none shrink-0 ${MODAL_PRIMARY_BTN_CLASS}`}
            >
              {editingHabit ? 'Salvar' : 'Criar Hábito'}
            </button>
          </>
        }
      >
        <form id="habit-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="habit-title" required>Nome do Hábito</FieldLabel>
            <TactileInput
              id="habit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Ler 20 páginas, Meditar 10 min, Treinar"
              required
            />
          </div>

          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={pillarId}
              onChange={(p) => {
                if (p) setPillarId(p);
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="habit-freq">Frequência</FieldLabel>
              <TactileSelect
                id="habit-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </TactileSelect>
            </div>
            <div>
              <FieldLabel htmlFor="habit-target-streak">Meta de Sequência (dias)</FieldLabel>
              <TactileInput
                id="habit-target-streak"
                type="number"
                min={1}
                max={365}
                value={targetStreak}
                onChange={(e) =>
                  setTargetStreak(Math.min(365, Math.max(1, Number(e.target.value) || 21)))
                }
                className="tabular-nums"
              />
            </div>
          </div>

          {frequency === 'custom_days' && (
            <div className="space-y-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5">
              <FieldLabel>Dias da Semana</FieldLabel>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS_SUN_FIRST.map((wd) => {
                  const selected = customDays.includes(wd.id);
                  return (
                    <button
                      key={wd.id}
                      type="button"
                      onClick={() => toggleCustomDay(wd.id)}
                      className={`h-10 rounded-xl border text-xs font-mono font-semibold transition-all cursor-pointer ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                          : 'border-[var(--card-border)] bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {wd.letter}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="habit-url">Link externo (opcional)</FieldLabel>
            <div className="relative">
              <Link2 className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <TactileInput
                id="habit-url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                className="pl-9"
              />
            </div>
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
