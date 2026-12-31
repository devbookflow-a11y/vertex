import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Cake,
  Check,
  ChevronDown,
  Dumbbell,
  Home,
  Plane,
  Play,
  RotateCcw,
  Trophy,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  DayOfWeekIndex,
  HOME_AREA_LABELS,
  TabId,
  TRIP_STATUS_LABELS,
  diffDaysBetweenKeys,
  formatDateKeyShortPT,
  formatDuration,
  getChallengeSummary,
  getMonthDayFromFlexibleDate,
  isHomeMaintenanceCompleted,
  parseDateKey,
} from '../types/planner';

interface TodaySelfCareLifestyleRowProps {
  dateKey: string;
}

interface SelfCareCheckableItem {
  id: string;
  kind: 'challenge' | 'workout';
  title: string;
  meta: string;
  done: boolean;
  targetTab: TabId;
  onToggle: () => void;
}

interface TodayMealSlot {
  id: string;
  label: string;
  text: string;
}

interface LifestyleReminderItem {
  id: string;
  kind: 'person' | 'home' | 'trip';
  title: string;
  context: string;
  isOverdue: boolean;
  sortDate: string;
  targetTab: TabId;
  actionLabel: string;
  onComplete: () => void;
  onDismiss: () => void;
}

const DISMISSED_STORAGE_PREFIX = 'vertex_lifestyle_dismissed_v1:';
const VISIBLE_REMINDERS_LIMIT = 4;

function loadDismissedForDate(dateKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${DISMISSED_STORAGE_PREFIX}${dateKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveDismissedForDate(dateKey: string, ids: string[]): void {
  try {
    if (ids.length === 0) {
      localStorage.removeItem(`${DISMISSED_STORAGE_PREFIX}${dateKey}`);
    } else {
      localStorage.setItem(`${DISMISSED_STORAGE_PREFIX}${dateKey}`, JSON.stringify(ids));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const TodaySelfCareLifestyleRow: React.FC<TodaySelfCareLifestyleRowProps> = ({
  dateKey,
}) => {
  const {
    state,
    toggleChallengeDate,
    toggleWorkoutDayCompleted,
    activeWorkoutSession,
    startFocusedWorkout,
    logHomeMaintenanceToday,
    markPersonContactToday,
    updateTrip,
    navigateTo,
    showToast,
  } = usePlanner();

  const activeDow = useMemo(
    () => parseDateKey(dateKey).getDay() as DayOfWeekIndex,
    [dateKey]
  );

  // Per-day dismissed reminder IDs (lightweight UI state, zero duplicated domain models)
  const [dismissedByDate, setDismissedByDate] = useState<Record<string, string[]>>(() => ({
    [dateKey]: loadDismissedForDate(dateKey),
  }));
  const [showAllReminders, setShowAllReminders] = useState(false);

  const dismissedIds = useMemo(() => {
    const existing = dismissedByDate[dateKey];
    return existing ?? loadDismissedForDate(dateKey);
  }, [dismissedByDate, dateKey]);

  const dismissReminder = (id: string, toastText?: string) => {
    setDismissedByDate((prev) => {
      const current = prev[dateKey] ?? loadDismissedForDate(dateKey);
      if (current.includes(id)) return prev;
      const next = [...current, id];
      saveDismissedForDate(dateKey, next);
      return { ...prev, [dateKey]: next };
    });
    if (toastText) {
      showToast(toastText, 'success');
    }
  };

  const restoreDismissedReminders = () => {
    saveDismissedForDate(dateKey, []);
    setDismissedByDate((prev) => ({ ...prev, [dateKey]: [] }));
    showToast('Lembretes de hoje restaurados.', 'default');
  };

  // =========================================================================
  // 1. RADAR DE AUTOCUIDADO — ESTRITAMENTE DO DIA ATUAL
  //    Apenas 3 categorias: (1) Desafios ativos no ciclo hoje,
  //    (2) Treino do dia atual, (3) Refeições do dia atual.
  // =========================================================================
  const selfCareCheckables = useMemo<SelfCareCheckableItem[]>(() => {
    const items: SelfCareCheckableItem[] = [];

    // 1a. Desafios ativos e estritamente dentro do ciclo na data atual
    for (const challenge of state.challenges) {
      if (challenge.status !== 'active') continue;
      const summary = getChallengeSummary(challenge, dateKey);
      if (!summary.isInCycle) continue;

      items.push({
        id: `challenge_${challenge.id}`,
        kind: 'challenge',
        title: challenge.title,
        meta: `Desafio · Dia ${summary.currentDayNumber}/${summary.totalDays}`,
        done: summary.isTodayCompleted,
        targetTab: 'challenges',
        onToggle: () => toggleChallengeDate(challenge.id, dateKey),
      });
    }

    // 1b. Treino agendado para o dia atual (omite dias de descanso ou vazios)
    const todayWorkout = state.workoutPlan.find((w) => w.dayOfWeek === activeDow);
    if (todayWorkout && !todayWorkout.isRestDay && todayWorkout.title.trim().length > 0) {
      const hasLogToday = state.workoutLogs.some((l) => l.date === dateKey);
      const isDone = todayWorkout.completedDates.includes(dateKey) || hasLogToday;
      const totalEx = todayWorkout.exercises.length;
      const doneEx = todayWorkout.exercises.filter((ex) => ex.done).length;
      const metaParts = [
        'Treino',
        todayWorkout.durationMinutes > 0 ? formatDuration(todayWorkout.durationMinutes) : null,
        totalEx > 0 ? `${doneEx}/${totalEx} exerc.` : null,
      ].filter(Boolean);

      items.push({
        id: `workout_${activeDow}`,
        kind: 'workout',
        title: todayWorkout.title,
        meta: metaParts.join(' · '),
        done: isDone,
        targetTab: 'workouts',
        onToggle: () => toggleWorkoutDayCompleted(activeDow, dateKey),
      });
    }

    return items;
  }, [
    state.challenges,
    state.workoutPlan,
    state.workoutLogs,
    activeDow,
    dateKey,
    toggleChallengeDate,
    toggleWorkoutDayCompleted,
  ]);

  // 1c. Refeições estritamente do dia atual (apenas preenchidas)
  const todayMeals = useMemo<TodayMealSlot[]>(() => {
    const meal = state.mealPlan.find((m) => m.dayOfWeek === activeDow);
    if (!meal) return [];
    const slots: TodayMealSlot[] = [];
    if (meal.breakfast.trim()) {
      slots.push({ id: 'breakfast', label: 'Café', text: meal.breakfast.trim() });
    }
    if (meal.lunch.trim()) {
      slots.push({ id: 'lunch', label: 'Almoço', text: meal.lunch.trim() });
    }
    if (meal.dinner.trim()) {
      slots.push({ id: 'dinner', label: 'Jantar', text: meal.dinner.trim() });
    }
    return slots;
  }, [state.mealPlan, activeDow]);

  const selfCareTotal = selfCareCheckables.length;
  const selfCareDone = useMemo(
    () => selfCareCheckables.filter((item) => item.done).length,
    [selfCareCheckables]
  );
  const selfCarePct = useMemo(
    () => (selfCareTotal > 0 ? Math.round((selfCareDone / selfCareTotal) * 100) : 0),
    [selfCareDone, selfCareTotal]
  );
  const hasAnySelfCareToday = selfCareCheckables.length > 0 || todayMeals.length > 0;

  // =========================================================================
  // 2. LEMBRETES DE ESTILO DE VIDA — HOJE + PENDÊNCIAS ATRASADAS
  //    Atrasados primeiro (ordem cronológica), seguidos dos itens de hoje.
  // =========================================================================
  const allLifestyleRemindersToday = useMemo<LifestyleReminderItem[]>(() => {
    const list: LifestyleReminderItem[] = [];
    const todayMd = dateKey.slice(5); // MM-DD

    // 2a. Pessoas: aniversários e datas importantes exatamente hoje
    for (const person of state.people) {
      if (getMonthDayFromFlexibleDate(person.birthday) === todayMd) {
        const id = `person_bday_${person.id}`;
        list.push({
          id,
          kind: 'person',
          title: `Aniversário de ${person.name}`,
          context: 'Hoje · Pessoas',
          isOverdue: false,
          sortDate: dateKey,
          targetTab: 'people',
          actionLabel: 'Registrar contato e concluir',
          onComplete: () => {
            markPersonContactToday(person.id);
            dismissReminder(id);
          },
          onDismiss: () => dismissReminder(id, 'Lembrete dispensado por hoje.'),
        });
      }

      for (const imp of person.importantDates ?? []) {
        if (getMonthDayFromFlexibleDate(imp.date) === todayMd) {
          const id = `person_imp_${person.id}_${imp.id}`;
          list.push({
            id,
            kind: 'person',
            title: `${imp.label} — ${person.name}`,
            context: 'Hoje · Pessoas',
            isOverdue: false,
            sortDate: dateKey,
            targetTab: 'people',
            actionLabel: 'Registrar contato e concluir',
            onComplete: () => {
              markPersonContactToday(person.id);
              dismissReminder(id);
            },
            onDismiss: () => dismissReminder(id, 'Lembrete dispensado por hoje.'),
          });
        }
      }
    }

    // 2b. Casa: manutenções pendentes vencendo hoje ou atrasadas (nextDueDate <= dateKey)
    for (const hm of state.homeMaintenances) {
      if (isHomeMaintenanceCompleted(hm)) continue;
      if (!hm.nextDueDate || !/^\d{4}-\d{2}-\d{2}$/.test(hm.nextDueDate)) continue;
      if (hm.nextDueDate > dateKey) continue;

      const isOverdue = hm.nextDueDate < dateKey;
      const daysLate = isOverdue ? diffDaysBetweenKeys(hm.nextDueDate, dateKey) : 0;
      const id = `home_${hm.id}`;
      list.push({
        id,
        kind: 'home',
        title: hm.title,
        context: isOverdue
          ? `${formatDateKeyShortPT(hm.nextDueDate)} (${daysLate}d) · ${HOME_AREA_LABELS[hm.area]}`
          : `Hoje · ${HOME_AREA_LABELS[hm.area]}`,
        isOverdue,
        sortDate: hm.nextDueDate,
        targetTab: 'home',
        actionLabel: 'Marcar manutenção como feita hoje',
        onComplete: () => logHomeMaintenanceToday(hm.id),
        onDismiss: () => dismissReminder(id, 'Lembrete dispensado por hoje.'),
      });
    }

    // 2c. Viagens: em andamento hoje ou encerradas sem marcar como realizadas (endDate < dateKey)
    for (const trip of state.trips) {
      if (trip.status === 'completed') continue;
      if (!trip.startDate || !trip.endDate) continue;
      if (trip.startDate > dateKey) continue;

      const isOverdue = trip.endDate < dateKey;
      const id = `trip_${trip.id}`;
      list.push({
        id,
        kind: 'trip',
        title: trip.destination,
        context: isOverdue
          ? `${formatDateKeyShortPT(trip.startDate)} – ${formatDateKeyShortPT(trip.endDate)} · ${TRIP_STATUS_LABELS[trip.status]}`
          : `Hoje · ${formatDateKeyShortPT(trip.startDate)} – ${formatDateKeyShortPT(trip.endDate)} · ${TRIP_STATUS_LABELS[trip.status]}`,
        isOverdue,
        sortDate: isOverdue ? trip.endDate : dateKey,
        targetTab: 'trips',
        actionLabel: isOverdue
          ? 'Marcar viagem como realizada'
          : 'Concluir lembrete de hoje',
        onComplete: () => {
          if (isOverdue) {
            updateTrip(trip.id, { status: 'completed' });
            showToast('Viagem marcada como realizada.', 'success');
          } else {
            dismissReminder(id, 'Lembrete concluído por hoje.');
          }
        },
        onDismiss: () => dismissReminder(id, 'Lembrete dispensado por hoje.'),
      });
    }

    // Ordenação: atrasados primeiro (ordem cronológica), depois itens de hoje
    list.sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (a.sortDate !== b.sortDate) return a.sortDate.localeCompare(b.sortDate);
      return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
    });

    return list;
  }, [
    state.people,
    state.homeMaintenances,
    state.trips,
    dateKey,
    logHomeMaintenanceToday,
    markPersonContactToday,
    updateTrip,
    showToast,
  ]);

  const activeReminders = useMemo(
    () => allLifestyleRemindersToday.filter((item) => !dismissedIds.includes(item.id)),
    [allLifestyleRemindersToday, dismissedIds]
  );

  const dismissedCountToday = allLifestyleRemindersToday.length - activeReminders.length;
  const visibleReminders = showAllReminders
    ? activeReminders
    : activeReminders.slice(0, VISIBLE_REMINDERS_LIMIT);
  const hiddenRemindersCount = Math.max(0, activeReminders.length - VISIBLE_REMINDERS_LIMIT);

  const renderReminderIcon = (kind: LifestyleReminderItem['kind']) => {
    const cls = 'h-3.5 w-3.5 shrink-0 text-[var(--accent)]';
    if (kind === 'person') return <Cake className={cls} />;
    if (kind === 'home') return <Wrench className={cls} />;
    return <Plane className={cls} />;
  };

  return (
    <section
      aria-label="Radar de Autocuidado e Lembretes de Estilo de Vida"
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      {/* =========================================================
          COLUNA ESQUERDA: RADAR DE AUTOCUIDADO (DO DIA)
         ========================================================= */}
      <div className="bento rounded-2xl p-5 flex flex-col justify-between gap-3.5 min-w-0 w-full">
        {/* Header + Discreet Progress Bar */}
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)] leading-tight">
                Radar de Autocuidado
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                Desafios, treino e refeições de hoje
              </p>
            </div>

            {selfCareTotal > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                  {selfCareDone}/{selfCareTotal}
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {selfCarePct}%
                </span>
              </div>
            )}
          </div>

          {selfCareTotal > 0 && (
            <div
              className="h-1 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden"
              role="progressbar"
              aria-valuenow={selfCarePct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso do Radar de Autocuidado hoje"
            >
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${selfCarePct}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          )}
        </div>

        {/* Body: Desafios + Treino + Refeições de Hoje */}
        <div className="flex-1 min-w-0 space-y-3">
          {!hasAnySelfCareToday ? (
            <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/45 px-4 py-6 text-center space-y-2.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Nada programado para hoje
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigateTo('challenges')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <span>Desafios</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('workouts')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <span>Treinos</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('meals')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <span>Refeições</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Desafios ativos hoje + Treino de hoje */}
              {selfCareCheckables.length > 0 && (
                <div className="divide-y divide-[var(--card-border)]">
                  {selfCareCheckables.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-center gap-2.5 py-2 first:pt-0.5 last:pb-0.5"
                    >
                      <button
                        type="button"
                        onClick={item.onToggle}
                        aria-pressed={item.done}
                        aria-label={
                          item.done
                            ? `Desmarcar ${item.title}`
                            : `Marcar ${item.title} como concluído`
                        }
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50 active:scale-95"
                        style={{
                          borderColor: item.done ? 'var(--accent)' : 'var(--card-hover)',
                          backgroundColor: item.done ? 'var(--accent)' : 'transparent',
                        }}
                      >
                        {item.done && <Check className="h-3 w-3 text-white stroke-[3]" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateTo(item.targetTab)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {item.kind === 'challenge' ? (
                            <Trophy
                              className={`h-3.5 w-3.5 shrink-0 text-[var(--accent)] transition-opacity ${
                                item.done ? 'opacity-45' : 'opacity-85'
                              }`}
                            />
                          ) : (
                            <Dumbbell
                              className={`h-3.5 w-3.5 shrink-0 text-[var(--accent)] transition-opacity ${
                                item.done ? 'opacity-45' : 'opacity-85'
                              }`}
                            />
                          )}
                          <span
                            className={`text-xs sm:text-[13px] font-medium leading-snug truncate transition-colors ${
                              item.done
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-main)] group-hover:text-[var(--accent)]'
                            }`}
                          >
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] truncate pl-5 leading-snug">
                          {item.meta}
                        </p>
                      </button>

                      {item.kind === 'workout' && !item.done ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startFocusedWorkout(activeDow);
                          }}
                          aria-label={
                            activeWorkoutSession?.dayOfWeek === activeDow
                              ? `Retomar ${item.title} no Modo Treino Focado`
                              : `Iniciar ${item.title} no Modo Treino Focado`
                          }
                          title={
                            activeWorkoutSession?.dayOfWeek === activeDow
                              ? 'Retomar treino em andamento'
                              : 'Iniciar Modo Treino Focado'
                          }
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent)]/12 px-2 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors active:scale-95 whitespace-nowrap"
                        >
                          <Play className="h-3 w-3 fill-current shrink-0" />
                          <span>
                            {activeWorkoutSession?.dayOfWeek === activeDow ? 'Retomar' : 'Iniciar'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigateTo(item.targetTab)}
                          aria-label={`Abrir ${item.title}`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-all"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Refeições do dia atual */}
              {todayMeals.length > 0 && (
                <div
                  className={
                    selfCareCheckables.length > 0
                      ? 'pt-2.5 border-t border-[var(--card-border)] space-y-1.5'
                      : 'space-y-1.5'
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                      <Utensils className="h-3 w-3 text-[var(--accent)] shrink-0" />
                      <span>Refeições de hoje</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateTo('meals')}
                      className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                    >
                      <span>Cardápio</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {todayMeals.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => navigateTo('meals')}
                        className="w-full flex items-baseline gap-2 rounded-lg px-2 py-1 text-left hover:bg-[var(--bg-surface)]/75 transition-colors"
                      >
                        <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0 w-12">
                          {slot.label}
                        </span>
                        <span className="min-w-0 flex-1 text-xs text-[var(--text-main)] truncate">
                          {slot.text}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* =========================================================
          COLUNA DIREITA: LEMBRETES DE ESTILO DE VIDA (DO DIA)
         ========================================================= */}
      <div className="bento rounded-2xl p-5 flex flex-col justify-between gap-3.5 min-w-0 w-full">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)] leading-tight">
              Lembretes de Estilo de Vida
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
              Hoje e pendências atrasadas
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {dismissedCountToday > 0 && (
              <button
                type="button"
                onClick={restoreDismissedReminders}
                title="Restaurar lembretes dispensados hoje"
                aria-label="Restaurar lembretes dispensados hoje"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
            {activeReminders.length > 0 && (
              <span className="rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                {activeReminders.length}
              </span>
            )}
          </div>
        </div>

        {/* Body: Reminders (overdue first, then today) */}
        <div className="flex-1 min-w-0">
          {activeReminders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/45 px-4 py-6 text-center space-y-2.5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {dismissedCountToday > 0
                  ? 'Todos os lembretes de hoje foram concluídos'
                  : 'Nada programado para hoje'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {dismissedCountToday > 0 && (
                  <button
                    type="button"
                    onClick={restoreDismissedReminders}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                  >
                    <RotateCcw className="h-3 w-3 opacity-70" />
                    <span>Restaurar ({dismissedCountToday})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigateTo('people')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <span>Pessoas</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <Home className="h-3 w-3 opacity-70" />
                  <span>Casa</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('trips')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                >
                  <span>Viagens</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`divide-y divide-[var(--card-border)] ${
                showAllReminders && activeReminders.length > VISIBLE_REMINDERS_LIMIT
                  ? 'max-h-[260px] overflow-y-auto pr-1'
                  : ''
              }`}
            >
              {visibleReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="group flex items-center gap-2.5 py-2 first:pt-0.5 last:pb-0.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)]"
                    aria-hidden="true"
                  >
                    {renderReminderIcon(rem.kind)}
                  </span>

                  <button
                    type="button"
                    onClick={() => navigateTo(rem.targetTab)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-xs sm:text-[13px] font-medium text-[var(--text-main)] leading-snug truncate group-hover:text-[var(--accent)] transition-colors">
                        {rem.title}
                      </p>
                      {rem.isOverdue && (
                        <span className="inline-flex items-center rounded-full border border-[var(--coral)]/30 bg-[var(--coral)]/10 px-1.5 py-0.5 text-[10px] font-medium leading-none text-[var(--coral)] shrink-0">
                          Atrasado
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] leading-snug truncate mt-0.5 ${
                        rem.isOverdue
                          ? 'text-[var(--coral)]/85'
                          : 'text-[var(--text-main)] opacity-60'
                      }`}
                    >
                      {rem.context}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rem.onComplete();
                      }}
                      title={rem.actionLabel}
                      aria-label={`${rem.actionLabel}: ${rem.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)]/45 hover:bg-[var(--accent-tint)]/55 hover:text-[var(--accent)] transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rem.onDismiss();
                      }}
                      title="Dispensar por hoje"
                      aria-label={`Dispensar lembrete ${rem.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] opacity-65 hover:opacity-100 hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer: Show All toggle (> 4 items) */}
        {hiddenRemindersCount > 0 && (
          <div className="pt-2 border-t border-[var(--card-border)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowAllReminders((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline transition-colors"
            >
              <span>
                {showAllReminders
                  ? 'Mostrar menos'
                  : `Ver todos (+${hiddenRemindersCount})`}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  showAllReminders ? 'rotate-180' : ''
                }`}
              />
            </button>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              {activeReminders.length} lembretes
            </span>
          </div>
        )}
      </div>
    </section>
  );
};
