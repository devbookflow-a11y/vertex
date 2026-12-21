import React, { useMemo, useState } from 'react';
import {
  Check,
  Flame,
  Plus,
  ExternalLink,
  Pencil,
  CalendarCheck2,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  HABIT_FREQUENCY_LABELS,
  Habit,
  HabitFrequency,
  PillarId,
  formatSafeUrl,
  getCurrentWeekMonSunKeys,
  getHabitCurrentStreak,
  getTodayDateKey,
  getTodayDayOfWeek,
  isHabitScheduledOnDay,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { ConsistencyHeatmap } from '../ConsistencyHeatmap';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

export const HabitsTab: React.FC = () => {
  const { state, addHabit, updateHabit, deleteHabit, toggleHabitDate } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const weekDays = useMemo(() => getCurrentWeekMonSunKeys(todayKey), [todayKey]);

  const [pillarFilter, setPillarFilter] = useState<PillarId | 'all'>('all');

  // Create / Edit Habit Sheet
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formPillar, setFormPillar] = useState<PillarId>('focus');
  const [formFrequency, setFormFrequency] = useState<HabitFrequency>('daily');
  const [formCustomDays, setFormCustomDays] = useState<number[]>([1, 3, 5]);
  const [formTargetStreak, setFormTargetStreak] = useState<number>(14);
  const [formUrl, setFormUrl] = useState('');

  const filteredHabits = useMemo(
    () =>
      pillarFilter === 'all'
        ? state.habits
        : state.habits.filter((h) => h.pillarId === pillarFilter),
    [state.habits, pillarFilter]
  );

  const summary = useMemo(() => {
    const todayScheduled = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
    const todayDone = todayScheduled.filter((h) => h.completedDates.includes(todayKey)).length;

    let bestStreak = 0;
    let weekScheduledTotal = 0;
    let weekDoneTotal = 0;

    for (const h of state.habits) {
      const s = getHabitCurrentStreak(h, todayKey);
      if (s > bestStreak) bestStreak = s;
      for (const d of weekDays) {
        if (!d.isFuture && isHabitScheduledOnDay(h, d.dow)) {
          weekScheduledTotal += 1;
          if (h.completedDates.includes(d.dateKey)) {
            weekDoneTotal += 1;
          }
        }
      }
    }

    const weekConsistency =
      weekScheduledTotal > 0 ? Math.round((weekDoneTotal / weekScheduledTotal) * 100) : 0;

    return {
      todayDone,
      todayTotal: todayScheduled.length,
      bestStreak,
      weekConsistency,
    };
  }, [state.habits, todayDow, todayKey, weekDays]);

  const openCreateModal = () => {
    setEditingHabit(null);
    setFormTitle('');
    setFormPillar('focus');
    setFormFrequency('daily');
    setFormCustomDays([1, 3, 5]);
    setFormTargetStreak(21);
    setFormUrl('');
    setModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setFormTitle(habit.title);
    setFormPillar(habit.pillarId);
    setFormFrequency(habit.frequency);
    setFormCustomDays(habit.customDays.length > 0 ? habit.customDays : [1, 3, 5]);
    setFormTargetStreak(habit.targetStreak || 14);
    setFormUrl(habit.externalUrl ?? '');
    setModalOpen(true);
  };

  const toggleCustomDay = (dow: number) => {
    setFormCustomDays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort()
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const resolvedDays =
      formFrequency === 'daily'
        ? [0, 1, 2, 3, 4, 5, 6]
        : formFrequency === 'weekdays'
          ? [1, 2, 3, 4, 5]
          : formCustomDays.length > 0
            ? formCustomDays
            : [1, 3, 5];

    if (editingHabit) {
      updateHabit(editingHabit.id, {
        title: formTitle.trim(),
        pillarId: formPillar,
        frequency: formFrequency,
        customDays: resolvedDays,
        targetStreak: Math.max(1, formTargetStreak),
        externalUrl: formUrl.trim() || undefined,
      });
    } else {
      addHabit({
        title: formTitle.trim(),
        pillarId: formPillar,
        frequency: formFrequency,
        customDays: resolvedDays,
        targetStreak: Math.max(1, formTargetStreak),
        externalUrl: formUrl.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
              Hábitos & Consistência
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Construa disciplina com check-ins sincronizados em tempo real com a tela Hoje
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Hábito</span>
          </button>
        </div>

        {/* 3 Compact KPIs */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Hoje</span>
              <CalendarCheck2 className="h-3.5 w-3.5 text-primary hidden sm:block" />
            </div>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-foreground tabular-nums">
              {summary.todayDone}/{summary.todayTotal}
            </p>
            <p className="text-[11px] text-muted-foreground">concluídos</p>
          </div>

          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Melhor Streak</span>
              <Trophy className="h-3.5 w-3.5 text-warning hidden sm:block" />
            </div>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-foreground tabular-nums">
              {summary.bestStreak} {summary.bestStreak === 1 ? 'dia' : 'dias'}
            </p>
            <p className="text-[11px] text-muted-foreground">sequência ativa</p>
          </div>

          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Semana</span>
              <TrendingUp className="h-3.5 w-3.5 text-success hidden sm:block" />
            </div>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-foreground tabular-nums">
              {summary.weekConsistency}%
            </p>
            <p className="text-[11px] text-muted-foreground">aderência</p>
          </div>
        </div>

        {/* Pillar Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setPillarFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              pillarFilter === 'all'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
            }`}
          >
            Todos ({state.habits.length})
          </button>
          {(['focus', 'school', 'dev', 'academic', 'personal'] as PillarId[]).map((pid) => {
            const count = state.habits.filter((h) => h.pillarId === pid).length;
            if (count === 0 && pillarFilter !== pid) return null;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => setPillarFilter(pid)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  pillarFilter === pid
                    ? 'bg-[var(--primary-soft)] text-primary border-primary/35'
                    : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                }`}
              >
                <PillarBadge pillar={pid} compact />
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Consistency Heatmap */}
      <ConsistencyHeatmap compact />

      {/* Habits Grid */}
      {filteredHabits.length === 0 ? (
        <button
          type="button"
          onClick={openCreateModal}
          className="w-full rounded-2xl border border-dashed border-border bg-card p-8 text-center hover:border-primary/50 transition-colors"
        >
          <Flame className="h-7 w-7 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">Nenhum hábito cadastrado ainda</p>
          <p className="text-xs text-muted-foreground mt-1">
            Crie seu primeiro hábito diário ou recorrente para acompanhar sequências.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredHabits.map((habit) => {
            const streak = getHabitCurrentStreak(habit, todayKey);
            const doneToday = habit.completedDates.includes(todayKey);
            const scheduledToday = isHabitScheduledOnDay(habit, todayDow);
            const targetPct = Math.min(100, Math.round((streak / (habit.targetStreak || 14)) * 100));
            const safeUrl = formatSafeUrl(habit.externalUrl);

            return (
              <article
                key={habit.id}
                className={`${SURFACE_CARD} p-4 sm:p-5 flex flex-col gap-4 hover:bg-accent/20`}
              >
                {/* Top Header */}
                <div className="flex items-start gap-3">
                  <PillarSideBar pillar={habit.pillarId} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PillarBadge pillar={habit.pillarId} compact />
                      <span className="text-[11px] text-muted-foreground">
                        · {HABIT_FREQUENCY_LABELS[habit.frequency]}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-sm sm:text-[15px] font-semibold text-foreground leading-snug">
                      {habit.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir app externo de ${habit.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-primary transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(habit)}
                      aria-label={`Editar hábito ${habit.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Streak & Target Progress */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/65 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-warning tabular-nums">
                      <span aria-hidden="true">🔥</span>
                      {streak} {streak === 1 ? 'dia' : 'dias'}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      / meta {habit.targetStreak}d
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          targetPct >= 100 ? 'bg-success' : 'obsidian-progress-fill'
                        }`}
                        style={{ width: `${targetPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                      {targetPct}%
                    </span>
                  </div>
                </div>

                {/* Clickable 7-Day Grid (Seg a Dom) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Semana atual (Seg – Dom)
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Toque no dia para marcar
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {weekDays.map((day) => {
                      const isChecked = habit.completedDates.includes(day.dateKey);
                      const isScheduled = isHabitScheduledOnDay(habit, day.dow);

                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onClick={() => toggleHabitDate(habit.id, day.dateKey)}
                          title={`${day.short} (${day.dayNumber})`}
                          className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1 transition-all duration-150 min-h-[54px] ${
                            isChecked
                              ? 'border-success/45 bg-success-soft text-success'
                              : day.isToday
                                ? 'border-primary/50 bg-[var(--primary-soft)] text-primary'
                                : isScheduled
                                  ? 'border-border bg-secondary/50 text-foreground hover:bg-accent/60'
                                  : 'border-dashed border-border/70 bg-muted/25 text-muted-foreground/60 hover:bg-accent/40'
                          }`}
                        >
                          <span className="text-[10px] font-semibold leading-none">
                            {day.short}
                          </span>
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border text-[10px] font-semibold tabular-nums transition-colors ${
                              isChecked
                                ? 'bg-success border-success text-[#050507]'
                                : 'border-input bg-card text-muted-foreground'
                            }`}
                          >
                            {isChecked ? <Check className="h-3 w-3 stroke-[3]" /> : day.dayNumber}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Real-time Today Check-in CTA */}
                <button
                  type="button"
                  onClick={() => toggleHabitDate(habit.id, todayKey)}
                  className={`w-full flex items-center justify-center gap-2 rounded-xl py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[38px] border ${
                    doneToday
                      ? 'bg-success-soft text-success border-success/35 hover:bg-success/20'
                      : 'bg-primary text-primary-foreground border-primary shadow-sm hover:bg-primary-hover'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {doneToday
                      ? 'Check-in de hoje concluído'
                      : scheduledToday
                        ? 'Fazer check-in de hoje'
                        : 'Registrar check-in extra hoje'}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Habit Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Editar Hábito' : 'Novo Hábito'}
        subtitle="Defina frequência, pilar e meta de sequência para acompanhar diariamente"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingHabit && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteHabit(editingHabit.id);
                    setModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="habit-edit-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingHabit ? 'Salvar Alterações' : 'Criar Hábito'}
            </button>
          </>
        }
      >
        <form id="habit-edit-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="habit-title-input" required>
              Nome do hábito
            </FieldLabel>
            <TactileInput
              id="habit-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Leitura 20 min, Prática de Guitarra..."
            />
          </div>

          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={formPillar}
              onChange={(p) => {
                if (p) setFormPillar(p);
              }}
            />
          </div>

          <div>
            <FieldLabel>Frequência</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {(['daily', 'weekdays', 'custom_days'] as HabitFrequency[]).map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => setFormFrequency(freq)}
                  className={`rounded-md py-1.5 px-2 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                    formFrequency === freq
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {freq === 'daily' ? 'Diário' : freq === 'weekdays' ? 'Seg–Sex' : 'Personalizado'}
                </button>
              ))}
            </div>
          </div>

          {formFrequency === 'custom_days' && (
            <div>
              <FieldLabel>Dias da semana</FieldLabel>
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS_OF_WEEK.map((d) => {
                  const selected = formCustomDays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleCustomDay(d.id)}
                      className={`h-9 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                          : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {d.letter}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="habit-streak-input">Meta de sequência (dias)</FieldLabel>
            <TactileInput
              id="habit-streak-input"
              type="number"
              min={1}
              max={365}
              value={formTargetStreak}
              onChange={(e) => setFormTargetStreak(Number(e.target.value) || 14)}
              className="tabular-nums"
            />
          </div>

          <div>
            <FieldLabel>Link Externo / App Dedicado (Opcional)</FieldLabel>
            <DeepLinkInput value={formUrl} onChange={setFormUrl} />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
