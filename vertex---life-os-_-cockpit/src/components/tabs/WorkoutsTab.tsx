import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Dumbbell,
  Edit3,
  Flame,
  History,
  ImagePlus,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
  CalendarDays,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  WEEK_DAYS_MON_FIRST,
  WorkoutDay,
  WorkoutExercise,
  addDaysToDateKey,
  formatDuration,
  generateId,
  getCurrentWeekMonSunKeys,
  getTodayDateKey,
  getTodayDayOfWeek,
  parseDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DurationSelector,
  FieldLabel,
  TactileInput,
} from '../ui/TactileFormControls';
import {
  ExerciseImageModal,
  ExerciseImageTarget,
  ExercisePhotoLightbox,
  ExerciseThumbnail,
  LightboxExercisePhoto,
} from '../workouts/ExerciseImageTools';
import { WorkoutHistoryView } from '../workouts/WorkoutHistoryView';
import { WorkoutAnnualReport } from '../workouts/WorkoutAnnualReport';

type WorkoutSubTab = 'execution' | 'history' | 'analytics';

export const WorkoutsTab: React.FC = () => {
  const {
    state,
    updateWorkoutDay,
    toggleWorkoutExercise,
    updateWorkoutExerciseImage,
    toggleWorkoutDayCompleted,
    addWorkoutLog,
    activeWorkoutSession,
    startFocusedWorkout,
    showToast,
  } = usePlanner();

  const [activeSubTab, setActiveSubTab] = useState<WorkoutSubTab>('execution');

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek() as DayOfWeekIndex;
  const weekDaysKeys = useMemo(() => getCurrentWeekMonSunKeys(todayKey), [todayKey]);

  // Edit Sheet state
  const [editingDow, setEditingDow] = useState<DayOfWeekIndex | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formFocus, setFormFocus] = useState('');
  const [formDuration, setFormDuration] = useState<number>(45);
  const [formIsRestDay, setFormIsRestDay] = useState(false);
  const [formExercises, setFormExercises] = useState<WorkoutExercise[]>([]);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState('');

  // Inline edit state inside Edit Day modal
  const [editingFormExId, setEditingFormExId] = useState<string | null>(null);
  const [editFormExName, setEditFormExName] = useState('');
  const [editFormExSets, setEditFormExSets] = useState('');

  // Inline edit state directly inside "Treino de Hoje" card
  const [editingTodayExId, setEditingTodayExId] = useState<string | null>(null);
  const [editTodayExName, setEditTodayExName] = useState('');
  const [editTodayExSets, setEditTodayExSets] = useState('');

  // Exercise image modal & lightbox state
  const [imageModalCtx, setImageModalCtx] = useState<
    | { scope: 'today'; target: ExerciseImageTarget }
    | { scope: 'form'; target: ExerciseImageTarget }
    | null
  >(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxExercisePhoto | null>(null);

  // Duplicate workout confirmation modal (when today already has a logged session)
  const [duplicateConfirmOpen, setDuplicateConfirmOpen] = useState(false);

  const workoutByDow = useMemo(() => {
    const map = new Map<DayOfWeekIndex, WorkoutDay>();
    for (const w of state.workoutPlan) map.set(w.dayOfWeek, w);
    return map;
  }, [state.workoutPlan]);

  const todayWorkout = workoutByDow.get(todayDow);
  const todayMeta = DAYS_OF_WEEK.find((d) => d.id === todayDow);
  const todayLogs = useMemo(
    () => state.workoutLogs.filter((l) => l.date === todayKey),
    [state.workoutLogs, todayKey]
  );
  const isTodayCompleted =
    (todayWorkout ? todayWorkout.completedDates.includes(todayKey) : false) ||
    todayLogs.length > 0;

  // Weekly KPIs + Routine-Aware Streak (compatible with Ter/Qui/Sáb or any custom active days)
  const weekSummary = useMemo(() => {
    const completedDateSet = new Set<string>();
    for (const w of state.workoutPlan) {
      for (const d of w.completedDates ?? []) completedDateSet.add(d);
    }
    for (const log of state.workoutLogs) {
      if (log.date) completedDateSet.add(log.date);
    }

    let plannedWorkouts = 0;
    let completedThisWeek = 0;
    const activeDayLabels: string[] = [];

    for (const wd of weekDaysKeys) {
      const plan = workoutByDow.get(wd.dow as DayOfWeekIndex);
      if (!plan) continue;
      if (!plan.isRestDay) {
        plannedWorkouts += 1;
        activeDayLabels.push(wd.short);
      }
      if (plan.completedDates.includes(wd.dateKey) || completedDateSet.has(wd.dateKey)) {
        completedThisWeek += 1;
      }
    }

    // Calculate current streak respecting rest days (e.g., Ter/Qui/Sáb routine)
    let streak = 0;
    let cursor = todayKey;
    if (!completedDateSet.has(cursor)) {
      cursor = addDaysToDateKey(cursor, -1);
    }
    for (let i = 0; i < 365; i++) {
      const dow = parseDateKey(cursor).getDay() as DayOfWeekIndex;
      const plan = workoutByDow.get(dow);
      const isScheduledTrainingDay = plan ? !plan.isRestDay : true;
      if (completedDateSet.has(cursor)) {
        streak += 1;
      } else if (isScheduledTrainingDay) {
        break;
      }
      cursor = addDaysToDateKey(cursor, -1);
    }

    const totalSessionsLogged = Math.max(completedDateSet.size, state.workoutLogs.length);

    return {
      plannedWorkouts,
      completedThisWeek,
      activeDayLabels,
      streak,
      totalSessionsLogged,
    };
  }, [weekDaysKeys, workoutByDow, state.workoutPlan, state.workoutLogs, todayKey]);

  const openEditDay = (dow: DayOfWeekIndex) => {
    const day = workoutByDow.get(dow);
    setEditingDow(dow);
    setFormTitle(day?.title ?? '');
    setFormFocus(day?.focus ?? '');
    setFormDuration(day?.durationMinutes ?? 45);
    setFormIsRestDay(day?.isRestDay ?? false);
    setFormExercises(day?.exercises ? day.exercises.map((ex) => ({ ...ex })) : []);
    setNewExName('');
    setNewExSets('');
    setEditingFormExId(null);
    setEditFormExName('');
    setEditFormExSets('');
  };

  const handleAddExerciseToForm = () => {
    if (!newExName.trim()) return;
    setFormExercises((prev) => [
      ...prev,
      {
        id: generateId('ex'),
        name: newExName.trim(),
        setsReps: newExSets.trim() || undefined,
        done: false,
      },
    ]);
    setNewExName('');
    setNewExSets('');
  };

  const handleRemoveExerciseFromForm = (id: string) => {
    if (editingFormExId === id) {
      setEditingFormExId(null);
      setEditFormExName('');
      setEditFormExSets('');
    }
    setFormExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const startEditFormExercise = (ex: WorkoutExercise) => {
    setEditingFormExId(ex.id);
    setEditFormExName(ex.name);
    setEditFormExSets(ex.setsReps ?? '');
  };

  const cancelEditFormExercise = () => {
    setEditingFormExId(null);
    setEditFormExName('');
    setEditFormExSets('');
  };

  const saveEditFormExercise = () => {
    if (!editingFormExId) return;
    const cleanName = editFormExName.trim();
    if (!cleanName) return;
    const cleanSets = editFormExSets.trim() || undefined;
    setFormExercises((prev) =>
      prev.map((ex) =>
        ex.id === editingFormExId ? { ...ex, name: cleanName, setsReps: cleanSets } : ex
      )
    );
    cancelEditFormExercise();
  };

  const startEditTodayExercise = (ex: WorkoutExercise) => {
    setEditingTodayExId(ex.id);
    setEditTodayExName(ex.name);
    setEditTodayExSets(ex.setsReps ?? '');
  };

  const cancelEditTodayExercise = () => {
    setEditingTodayExId(null);
    setEditTodayExName('');
    setEditTodayExSets('');
  };

  const saveEditTodayExercise = () => {
    if (!editingTodayExId || !todayWorkout) return;
    const cleanName = editTodayExName.trim();
    if (!cleanName) return;
    const cleanSets = editTodayExSets.trim() || undefined;
    const nextExercises = todayWorkout.exercises.map((ex) =>
      ex.id === editingTodayExId ? { ...ex, name: cleanName, setsReps: cleanSets } : ex
    );
    updateWorkoutDay(todayDow, { exercises: nextExercises });
    showToast('Exercício atualizado.', 'success');
    cancelEditTodayExercise();
  };

  const handleDeleteTodayExercise = (exId: string) => {
    if (!todayWorkout) return;
    if (editingTodayExId === exId) cancelEditTodayExercise();
    updateWorkoutDay(todayDow, {
      exercises: todayWorkout.exercises.filter((ex) => ex.id !== exId),
    });
    showToast('Exercício removido do treino.');
  };

  const handleSaveDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingDow === null) return;
    const cleanTitle =
      formTitle.trim() || (formIsRestDay ? 'Dia de Descanso' : 'Treino do Dia');

    const finalExercises =
      editingFormExId && editFormExName.trim()
        ? formExercises.map((ex) =>
            ex.id === editingFormExId
              ? {
                  ...ex,
                  name: editFormExName.trim(),
                  setsReps: editFormExSets.trim() || undefined,
                }
              : ex
          )
        : formExercises;

    updateWorkoutDay(editingDow, {
      title: cleanTitle,
      focus: formFocus.trim(),
      durationMinutes: formDuration,
      isRestDay: formIsRestDay,
      exercises: formIsRestDay ? [] : finalExercises,
    });
    showToast('Planejamento de treino atualizado.', 'success');
    cancelEditFormExercise();
    setEditingDow(null);
  };

  const handleSaveExerciseImage = (imageUrl: string) => {
    if (!imageModalCtx) return;
    if (imageModalCtx.scope === 'today') {
      updateWorkoutExerciseImage(todayDow, imageModalCtx.target.exerciseId, imageUrl);
      showToast('Imagem do exercício salva!', 'success');
    } else {
      setFormExercises((prev) =>
        prev.map((ex) =>
          ex.id === imageModalCtx.target.exerciseId ? { ...ex, imageUrl } : ex
        )
      );
      showToast('Imagem anexada ao exercício.', 'success');
    }
  };

  const handleRemoveExerciseImage = () => {
    if (!imageModalCtx) return;
    if (imageModalCtx.scope === 'today') {
      updateWorkoutExerciseImage(todayDow, imageModalCtx.target.exerciseId, undefined);
      showToast('Imagem do exercício removida.');
    } else {
      setFormExercises((prev) =>
        prev.map((ex) =>
          ex.id === imageModalCtx.target.exerciseId ? { ...ex, imageUrl: undefined } : ex
        )
      );
      showToast('Imagem removida do exercício.');
    }
  };

  const handleCompleteTodayClick = () => {
    if (!todayWorkout) return;
    if (isTodayCompleted) {
      setDuplicateConfirmOpen(true);
      return;
    }
    toggleWorkoutDayCompleted(todayDow, todayKey);
  };

  const handleConfirmDuplicateTodayLog = () => {
    if (!todayWorkout) return;
    const totalExercises = todayWorkout.exercises.length;
    const checkedCount = todayWorkout.exercises.filter((ex) => ex.done).length;
    const completedExercises =
      totalExercises === 0 ? 0 : checkedCount > 0 ? checkedCount : totalExercises;

    addWorkoutLog({
      date: todayKey,
      workoutDayId: String(todayDow),
      workoutName:
        todayWorkout.title.trim() ||
        (todayWorkout.isRestDay ? 'Descanso Ativo' : 'Treino de Hoje'),
      completedExercises,
      totalExercises,
      durationMinutes: todayWorkout.durationMinutes,
    });
    setDuplicateConfirmOpen(false);
    showToast('Nova sessão de treino registrada hoje!', 'success');
  };

  const editingDayLabel =
    editingDow !== null ? DAYS_OF_WEEK.find((d) => d.id === editingDow)?.full : '';

  const doneExercisesCount = todayWorkout
    ? todayWorkout.exercises.filter((ex) => ex.done).length
    : 0;

  const weeklyTarget = weekSummary.plannedWorkouts > 0 ? weekSummary.plannedWorkouts : 1;
  const weeklyPercent = Math.min(
    100,
    Math.round((weekSummary.completedThisWeek / weeklyTarget) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Header Row + 3-Tab Segmented Switcher */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            TREINOS & CONDICIONAMENTO
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Treinos
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Fichas semanais, execução diária e acompanhamento de consistência física.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções de Treinos"
          className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'execution'}
            onClick={() => setActiveSubTab('execution')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeSubTab === 'execution'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Dumbbell className="h-3.5 w-3.5 shrink-0" />
            <span>Fichas</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'history'}
            onClick={() => setActiveSubTab('history')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeSubTab === 'history'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span>Histórico</span>
            {state.workoutLogs.length > 0 && (
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                {state.workoutLogs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'analytics'}
            onClick={() => setActiveSubTab('analytics')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeSubTab === 'analytics'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>Relatório</span>
          </button>
        </div>
      </header>

      {activeSubTab === 'history' && <WorkoutHistoryView />}

      {activeSubTab === 'analytics' && <WorkoutAnnualReport />}

      {activeSubTab === 'execution' && (
        <>
          {/* Weekly KPIs Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Treinos na Semana
                </span>
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: weeklyPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
                  }}
                  aria-hidden="true"
                />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
                {weekSummary.completedThisWeek}
                <span className="text-base text-[var(--text-muted)] font-normal">
                  /{weekSummary.plannedWorkouts}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${weeklyPercent}%`,
                    backgroundColor: weeklyPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>

            <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Sequência (Streak)
                </span>
                <Flame className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
                {weekSummary.streak}
                <span className="text-base text-[var(--text-muted)] font-normal ml-1">
                  {weekSummary.streak === 1 ? 'treino' : 'treinos'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                {weekSummary.totalSessionsLogged} sessões registradas
              </p>
            </div>

            <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Dias Ativos
                </span>
                <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
                {weekSummary.plannedWorkouts}
                <span className="text-base text-[var(--text-muted)] font-normal">/7</span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                {weekSummary.activeDayLabels.length > 0
                  ? weekSummary.activeDayLabels.join(' • ')
                  : 'Todos em descanso'}
              </p>
            </div>
          </section>

          {/* Main Bento Row: Treino de Hoje + Ritmo da Semana */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Highlight Card: Treino de Hoje */}
            <section
              aria-labelledby="today-workout-heading"
              className="lg:col-span-7 bento rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[var(--card-border)]">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: isTodayCompleted ? 'var(--lime)' : 'var(--accent)',
                        }}
                        aria-hidden="true"
                      />
                      Hoje • {todayMeta?.full}
                    </span>
                    {todayWorkout && !todayWorkout.isRestDay && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3 w-3 shrink-0" />
                          {formatDuration(todayWorkout.durationMinutes)}
                        </span>
                      </>
                    )}
                    {todayWorkout && !todayWorkout.isRestDay && todayWorkout.exercises.length > 0 && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span className="font-mono tabular-nums">
                          {doneExercisesCount}/{todayWorkout.exercises.length} feitos
                        </span>
                      </>
                    )}
                  </div>

                  <h2
                    id="today-workout-heading"
                    className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug"
                  >
                    {todayWorkout?.title || 'Treino de Hoje'}
                  </h2>

                  {todayWorkout?.focus && (
                    <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                      {todayWorkout.focus}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openEditDay(todayDow)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[34px] shrink-0"
                >
                  <Edit3 className="h-3.5 w-3.5 shrink-0" />
                  <span>Editar ficha</span>
                </button>
              </div>

              {/* Exercise Checklist for Today (Hairline Dividers) */}
              {todayWorkout && !todayWorkout.isRestDay && (
                <div className="space-y-2">
                  {todayWorkout.exercises.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => openEditDay(todayDow)}
                      className="w-full rounded-xl border border-dashed border-[var(--card-border)] p-5 text-xs text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)] transition-colors"
                    >
                      + Adicionar exercícios ou séries para o treino de hoje
                    </button>
                  ) : (
                    <div className="divide-y divide-[var(--card-border)]">
                      {todayWorkout.exercises.map((ex) => {
                        const isEditing = editingTodayExId === ex.id;
                        if (isEditing) {
                          return (
                            <div key={ex.id} className="py-3 space-y-2">
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editTodayExName}
                                  onChange={(e) => setEditTodayExName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      saveEditTodayExercise();
                                    } else if (e.key === 'Escape') {
                                      e.preventDefault();
                                      cancelEditTodayExercise();
                                    }
                                  }}
                                  placeholder="Nome do exercício"
                                  aria-label="Nome do exercício"
                                  className="flex-1 h-9 rounded-xl border border-[var(--accent)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-main)] focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editTodayExSets}
                                    onChange={(e) => setEditTodayExSets(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        saveEditTodayExercise();
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        cancelEditTodayExercise();
                                      }
                                    }}
                                    placeholder="4×10"
                                    aria-label="Séries ou repetições"
                                    className="w-28 sm:w-32 h-9 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 text-xs font-mono text-[var(--text-main)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setImageModalCtx({
                                        scope: 'today',
                                        target: {
                                          exerciseId: ex.id,
                                          exerciseName: editTodayExName.trim() || ex.name,
                                          currentImage: ex.imageUrl,
                                        },
                                      })
                                    }
                                    aria-label={
                                      ex.imageUrl
                                        ? 'Alterar imagem do exercício'
                                        : 'Adicionar imagem do exercício'
                                    }
                                    title={
                                      ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'
                                    }
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors shrink-0 ${
                                      ex.imageUrl
                                        ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--accent)]'
                                        : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                    }`}
                                  >
                                    <ImagePlus className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={saveEditTodayExercise}
                                    disabled={!editTodayExName.trim()}
                                    aria-label="Salvar exercício"
                                    title="Salvar (Enter)"
                                    style={{ backgroundColor: 'var(--lime)', color: '#050507' }}
                                    className="flex h-9 w-9 items-center justify-center rounded-xl hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
                                  >
                                    <Check className="h-4 w-4 stroke-[2.5]" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEditTodayExercise}
                                    aria-label="Cancelar edição"
                                    title="Cancelar (Esc)"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={ex.id}
                            className="group flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => toggleWorkoutExercise(todayDow, ex.id)}
                                aria-label={
                                  ex.done
                                    ? `Desmarcar ${ex.name}`
                                    : `Marcar ${ex.name} como concluído`
                                }
                                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors"
                                style={
                                  ex.done
                                    ? {
                                        backgroundColor: 'var(--lime)',
                                        borderColor: 'var(--lime)',
                                        color: '#050507',
                                      }
                                    : { borderColor: 'var(--card-hover)' }
                                }
                              >
                                {ex.done && <Check className="h-3 w-3 stroke-[3]" />}
                              </button>

                              {ex.imageUrl && (
                                <ExerciseThumbnail
                                  src={ex.imageUrl}
                                  alt={ex.name}
                                  onClick={() =>
                                    setLightboxPhoto({
                                      src: ex.imageUrl!,
                                      exerciseName: ex.name,
                                      setsReps: ex.setsReps,
                                      workoutTitle: todayWorkout.title,
                                    })
                                  }
                                />
                              )}

                              <button
                                type="button"
                                onClick={() => toggleWorkoutExercise(todayDow, ex.id)}
                                className="min-w-0 flex-1 text-left focus-visible:outline-none space-y-0.5"
                              >
                                <span
                                  className={`block text-sm font-medium whitespace-normal break-words leading-snug ${
                                    ex.done
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-[var(--text-main)]'
                                  }`}
                                >
                                  {ex.name}
                                </span>
                                {ex.setsReps && (
                                  <span className="sm:hidden inline-block font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                    {ex.setsReps}
                                  </span>
                                )}
                              </button>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {ex.setsReps && (
                                <span className="hidden sm:inline-block rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-main)] tabular-nums mr-1">
                                  {ex.setsReps}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setImageModalCtx({
                                    scope: 'today',
                                    target: {
                                      exerciseId: ex.id,
                                      exerciseName: ex.name,
                                      currentImage: ex.imageUrl,
                                    },
                                  })
                                }
                                aria-label={
                                  ex.imageUrl
                                    ? `Alterar imagem de ${ex.name}`
                                    : `Adicionar imagem para ${ex.name}`
                                }
                                title={
                                  ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'
                                }
                                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                  ex.imageUrl
                                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40'
                                }`}
                              >
                                <ImagePlus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditTodayExercise(ex)}
                                aria-label={`Editar ${ex.name}`}
                                title="Editar exercício"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTodayExercise(ex.id)}
                                aria-label={`Remover ${ex.name}`}
                                title="Remover exercício"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-destructive hover:bg-destructive/10 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {todayWorkout?.isRestDay && (
                <div className="rounded-xl border border-[var(--card-border)] hatch-cell p-4 space-y-1">
                  <p className="text-sm font-medium text-[var(--text-main)]">
                    Dia de Descanso Planejado
                  </p>
                  <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                    Priorize sono, hidratação e recuperação muscular para voltar inteiro na próxima
                    sessão.
                  </p>
                </div>
              )}

              {/* Primary Start Focused Workout + Complete Today CTA */}
              <div className="pt-3.5 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial">
                  {todayWorkout && !todayWorkout.isRestDay && (
                    <button
                      type="button"
                      onClick={() => startFocusedWorkout(todayDow)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[40px] whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                      <span>
                        {activeWorkoutSession?.dayOfWeek === todayDow
                          ? 'Retomar Treino'
                          : 'Iniciar Treino'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCompleteTodayClick}
                    style={
                      isTodayCompleted
                        ? {
                            backgroundColor: 'color-mix(in srgb, var(--lime) 14%, transparent)',
                            borderColor: 'color-mix(in srgb, var(--lime) 45%, transparent)',
                            color: 'var(--lime)',
                          }
                        : undefined
                    }
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold border transition-all min-h-[40px] ${
                      isTodayCompleted
                        ? ''
                        : todayWorkout && !todayWorkout.isRestDay
                          ? 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)]'
                          : 'border-[var(--accent)] bg-[var(--accent)] text-white hover:opacity-90 active:scale-[0.98]'
                    }`}
                  >
                    {isTodayCompleted ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          Treino de Hoje Concluído
                          {todayLogs.length > 1 ? ` (${todayLogs.length}×)` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 stroke-[2.5] shrink-0" />
                        <span>
                          {todayWorkout?.isRestDay
                            ? 'Registrar Descanso Ativo'
                            : 'Concluir Treino de Hoje'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {isTodayCompleted && (
                  <button
                    type="button"
                    onClick={() => toggleWorkoutDayCompleted(todayDow, todayKey)}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Desfazer</span>
                  </button>
                )}
              </div>
            </section>

            {/* Weekly Consistency Card */}
            <section className="lg:col-span-5 bento rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--card-border)]">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]">
                    Ritmo da Semana
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Segunda a Domingo • toque para marcar
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums shrink-0">
                  {weekSummary.completedThisWeek}/{weekSummary.plannedWorkouts}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {weekDaysKeys.map((wd) => {
                  const plan = workoutByDow.get(wd.dow as DayOfWeekIndex);
                  const done = plan ? plan.completedDates.includes(wd.dateKey) : false;
                  const isRest = plan?.isRestDay ?? false;
                  return (
                    <button
                      key={wd.dateKey}
                      type="button"
                      disabled={wd.isFuture}
                      onClick={() => toggleWorkoutDayCompleted(wd.dow as DayOfWeekIndex, wd.dateKey)}
                      title={`${wd.short}: ${plan?.title ?? 'Treino'}`}
                      className={`flex flex-col items-center gap-2 rounded-xl border py-2.5 px-1 transition-colors ${
                        wd.isToday
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                          : isRest && !done
                            ? 'hatch-cell border-[var(--card-border)]'
                            : 'border-[var(--card-border)] bg-[var(--bg-surface)] hover:border-[var(--card-hover)]'
                      } ${wd.isFuture ? 'opacity-45 cursor-not-allowed' : ''}`}
                    >
                      <span
                        className={`text-[10px] font-semibold ${
                          wd.isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {wd.short}
                      </span>
                      <span
                        style={
                          done
                            ? {
                                backgroundColor: 'var(--lime)',
                                borderColor: 'var(--lime)',
                                color: '#050507',
                              }
                            : undefined
                        }
                        className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] transition-colors ${
                          done
                            ? ''
                            : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)]'
                        }`}
                      >
                        {done ? (
                          <Check className="h-3 w-3 stroke-[3]" />
                        ) : isRest ? (
                          <Coffee className="h-3 w-3 opacity-70" />
                        ) : (
                          <Dumbbell className="h-3 w-3 opacity-70" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Dias marcados como descanso aparecem hachurados e não quebram sua sequência de
                treinos (ideal para rotinas como Ter/Qui/Sáb).
              </p>
            </section>
          </div>

          {/* 7-Day Weekly Plan Grid (Seg a Dom) */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]">
                  Fichas da Semana (Seg – Dom)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Personalize exercícios, séries/repetições, duração ou marque dias de descanso
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
              {WEEK_DAYS_MON_FIRST.map((dayMeta) => {
                const dow = dayMeta.id as DayOfWeekIndex;
                const plan = workoutByDow.get(dow);
                const isToday = dow === todayDow;
                const weekCell = weekDaysKeys.find((k) => k.dow === dow);
                const doneThisWeek =
                  weekCell && plan ? plan.completedDates.includes(weekCell.dateKey) : false;

                return (
                  <article
                    key={dow}
                    className={`bento rounded-2xl p-5 flex flex-col justify-between gap-4 h-auto ${
                      isToday ? 'ring-1 ring-[var(--accent)]/50' : ''
                    }`}
                  >
                    <div className="space-y-3 min-w-0">
                      {/* Card Header */}
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--card-border)]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: doneThisWeek
                                ? 'var(--lime)'
                                : isToday
                                  ? 'var(--accent)'
                                  : plan?.isRestDay
                                    ? 'var(--text-muted)'
                                    : 'var(--accent)',
                            }}
                            aria-hidden="true"
                          />
                          <span
                            className={`text-xs font-semibold ${
                              isToday ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
                            }`}
                          >
                            {dayMeta.full}
                          </span>
                          {isToday && (
                            <span className="text-[10px] font-medium text-[var(--accent)]">
                              • Hoje
                            </span>
                          )}
                        </div>

                        {doneThisWeek ? (
                          <span
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold shrink-0"
                            style={{ color: 'var(--lime)' }}
                          >
                            <Check className="h-3 w-3" />
                            Feito
                          </span>
                        ) : plan?.isRestDay ? (
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            Descanso
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                            {formatDuration(plan?.durationMinutes ?? 45)}
                          </span>
                        )}
                      </div>

                      {/* Title & Focus */}
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                          {plan?.title || 'Sem treino definido'}
                        </h3>
                        {plan?.focus && (
                          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                            {plan.focus}
                          </p>
                        )}
                      </div>

                      {/* Exercises with Thin Hairlines & font-mono Sets/Reps */}
                      {!plan?.isRestDay && plan && plan.exercises.length > 0 && (
                        <ul className="divide-y divide-[var(--card-border)] pt-1 text-xs">
                          {plan.exercises.map((ex) => (
                            <li
                              key={ex.id}
                              className="py-1.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2"
                            >
                              <span className="text-[var(--text-main)]/85 whitespace-normal break-words leading-snug flex-1 min-w-0">
                                {ex.name}
                              </span>
                              {ex.setsReps && (
                                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                                  {ex.setsReps}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Footer Controls */}
                    <div className="flex items-center gap-1.5 pt-3 border-t border-[var(--card-border)]">
                      {!plan?.isRestDay && (
                        <button
                          type="button"
                          onClick={() => startFocusedWorkout(dow)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-1.5 px-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap min-h-[34px]"
                        >
                          <Play className="h-3 w-3 fill-current shrink-0" />
                          <span>
                            {activeWorkoutSession?.dayOfWeek === dow ? 'Retomar' : 'Iniciar Treino'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditDay(dow)}
                        className={`${
                          plan?.isRestDay ? 'flex-1' : ''
                        } inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] py-1.5 px-2.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap min-h-[34px]`}
                      >
                        <Edit3 className="h-3.5 w-3.5 shrink-0" />
                        <span>{plan?.isRestDay ? 'Editar dia' : 'Editar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateWorkoutDay(dow, {
                            isRestDay: !plan?.isRestDay,
                            title: !plan?.isRestDay
                              ? 'Descanso Ativo'
                              : plan?.title === 'Descanso Ativo'
                                ? 'Treino Livre'
                                : plan?.title || 'Treino Livre',
                          })
                        }
                        title={
                          plan?.isRestDay ? 'Mudar para dia de treino' : 'Marcar como descanso'
                        }
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0"
                      >
                        {plan?.isRestDay ? (
                          <Dumbbell className="h-3.5 w-3.5" />
                        ) : (
                          <Coffee className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Edit Workout Day ResponsiveSheet */}
      <ResponsiveSheet
        open={editingDow !== null}
        onClose={() => setEditingDow(null)}
        title={`Editar Treino — ${editingDayLabel}`}
        subtitle="Configure o tipo de sessão, duração e lista enxuta de exercícios"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingDow(null)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="workout-day-form"
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              Salvar Planejamento
            </button>
          </>
        }
      >
        <form id="workout-day-form" onSubmit={handleSaveDay} className="space-y-4">
          {/* Rest Day Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-main)]">Dia de Descanso</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Ative se este dia for reservado para recuperação
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formIsRestDay}
              onClick={() => setFormIsRestDay((v) => !v)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                formIsRestDay ? 'bg-[var(--accent)]' : 'bg-[var(--card-border)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  formIsRestDay ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div>
            <FieldLabel htmlFor="workout-title-input" required>
              Título da sessão
            </FieldLabel>
            <TactileInput
              id="workout-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={
                formIsRestDay
                  ? 'Ex.: Descanso Ativo / Caminhada'
                  : 'Ex.: Treino A — Superiores'
              }
            />
          </div>

          <div>
            <FieldLabel htmlFor="workout-focus-input">Foco / Observação</FieldLabel>
            <TactileInput
              id="workout-focus-input"
              type="text"
              value={formFocus}
              onChange={(e) => setFormFocus(e.target.value)}
              placeholder="Ex.: Peito, Ombro e Tríceps ou Mobilidade"
            />
          </div>

          <div>
            <FieldLabel>Duração estimada</FieldLabel>
            <DurationSelector value={formDuration} onChange={setFormDuration} />
          </div>

          {/* Lean Exercise List Builder */}
          {!formIsRestDay && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--card-border)]">
              <FieldLabel>Exercícios / Etapas (Opcional)</FieldLabel>

              <div className="flex flex-col sm:flex-row gap-2">
                <TactileInput
                  type="text"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddExerciseToForm();
                    }
                  }}
                  placeholder="Nome do exercício..."
                  className="flex-1"
                />
                <div className="flex gap-2">
                  <TactileInput
                    type="text"
                    value={newExSets}
                    onChange={(e) => setNewExSets(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddExerciseToForm();
                      }
                    }}
                    placeholder="4×10"
                    className="w-24 font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddExerciseToForm}
                    disabled={!newExName.trim()}
                    className="flex h-10 items-center justify-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] disabled:opacity-40 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {formExercises.length > 0 && (
                <div className="divide-y divide-[var(--card-border)] max-h-56 overflow-y-auto pr-1">
                  {formExercises.map((ex, idx) => {
                    const isEditing = editingFormExId === ex.id;
                    if (isEditing) {
                      return (
                        <div key={ex.id} className="py-2.5 space-y-2">
                          <div className="flex flex-col sm:flex-row gap-1.5">
                            <input
                              type="text"
                              value={editFormExName}
                              onChange={(e) => setEditFormExName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  saveEditFormExercise();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  cancelEditFormExercise();
                                }
                              }}
                              placeholder="Nome do exercício..."
                              aria-label="Editar nome do exercício"
                              className="flex-1 h-8 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-main)] focus:outline-none"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editFormExSets}
                                onChange={(e) => setEditFormExSets(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    saveEditFormExercise();
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    cancelEditFormExercise();
                                  }
                                }}
                                placeholder="4×10"
                                aria-label="Editar séries ou repetições"
                                className="w-24 h-8 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 text-xs font-mono text-[var(--text-main)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setImageModalCtx({
                                    scope: 'form',
                                    target: {
                                      exerciseId: ex.id,
                                      exerciseName: editFormExName.trim() || ex.name,
                                      currentImage: ex.imageUrl,
                                    },
                                  })
                                }
                                aria-label={
                                  ex.imageUrl
                                    ? 'Alterar imagem do exercício'
                                    : 'Adicionar imagem do exercício'
                                }
                                title={
                                  ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'
                                }
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                                  ex.imageUrl
                                    ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--accent)]'
                                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                }`}
                              >
                                <ImagePlus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={saveEditFormExercise}
                                disabled={!editFormExName.trim()}
                                aria-label="Salvar exercício"
                                title="Salvar (Enter)"
                                style={{ backgroundColor: 'var(--lime)', color: '#050507' }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-90 disabled:opacity-40 shrink-0"
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditFormExercise}
                                aria-label="Cancelar edição"
                                title="Cancelar (Esc)"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {ex.imageUrl && (
                            <ExerciseThumbnail
                              src={ex.imageUrl}
                              alt={ex.name}
                              sizeClass="w-10 h-10"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: ex.imageUrl!,
                                  exerciseName: ex.name,
                                  setsReps: ex.setsReps,
                                  workoutTitle: formTitle.trim() || editingDayLabel,
                                })
                              }
                            />
                          )}
                          <span className="font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug flex-1 min-w-0">
                            <span className="font-mono text-[var(--text-muted)] mr-1">
                              {idx + 1}.
                            </span>
                            {ex.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {ex.setsReps && (
                            <span className="rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums mr-0.5">
                              {ex.setsReps}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setImageModalCtx({
                                scope: 'form',
                                target: {
                                  exerciseId: ex.id,
                                  exerciseName: ex.name,
                                  currentImage: ex.imageUrl,
                                },
                              })
                            }
                            aria-label={
                              ex.imageUrl
                                ? `Alterar imagem de ${ex.name}`
                                : `Adicionar imagem para ${ex.name}`
                            }
                            title={
                              ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'
                            }
                            className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                              ex.imageUrl
                                ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditFormExercise(ex)}
                            aria-label={`Editar ${ex.name}`}
                            title="Editar exercício"
                            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseFromForm(ex.id)}
                            aria-label={`Remover ${ex.name}`}
                            title="Remover exercício"
                            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-destructive transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </form>
      </ResponsiveSheet>

      {/* Duplicate Workout Session Confirmation Sheet */}
      <ResponsiveSheet
        open={duplicateConfirmOpen}
        onClose={() => setDuplicateConfirmOpen(false)}
        title="Treino já registrado hoje"
        subtitle="Evite registros duplicados sem querer — ou confirme se fez uma segunda sessão hoje"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDuplicateConfirmOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDuplicateTodayLog}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              Registrar Nova Sessão
            </button>
          </>
        }
      >
        <div className="space-y-2.5 text-sm text-[var(--text-muted)] leading-relaxed">
          <p>
            Já existe{' '}
            <span className="font-mono font-semibold text-[var(--text-main)]">
              {todayLogs.length}{' '}
              {todayLogs.length === 1 ? 'registro de treino' : 'registros de treino'}
            </span>{' '}
            salvo na data de hoje ({todayMeta?.full}).
          </p>
          <p className="text-xs">
            Se você realizou uma segunda sessão hoje, confirme abaixo para adicionar outro registro
            ao Histórico e ao Relatório Anual.
          </p>
        </div>
      </ResponsiveSheet>

      {/* Exercise Image Upload / URL Modal */}
      <ExerciseImageModal
        target={imageModalCtx?.target ?? null}
        onClose={() => setImageModalCtx(null)}
        onSave={handleSaveExerciseImage}
        onRemove={handleRemoveExerciseImage}
      />

      {/* Exercise Photo Fullscreen Lightbox */}
      <ExercisePhotoLightbox
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
      />
    </div>
  );
};
