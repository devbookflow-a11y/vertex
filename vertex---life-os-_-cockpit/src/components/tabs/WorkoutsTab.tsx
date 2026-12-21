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
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  WEEK_DAYS_MON_FIRST,
  WorkoutDay,
  WorkoutExercise,
  formatDuration,
  generateId,
  getCurrentWeekMonSunKeys,
  getTodayDateKey,
  getTodayDayOfWeek,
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

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

export const WorkoutsTab: React.FC = () => {
  const {
    state,
    updateWorkoutDay,
    toggleWorkoutExercise,
    updateWorkoutExerciseImage,
    toggleWorkoutDayCompleted,
    addWorkoutLog,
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

  const weekSummary = useMemo(() => {
    let plannedWorkouts = 0;
    let completedThisWeek = 0;

    for (const wd of weekDaysKeys) {
      const plan = workoutByDow.get(wd.dow as DayOfWeekIndex);
      if (!plan) continue;
      if (!plan.isRestDay) plannedWorkouts += 1;
      if (plan.completedDates.includes(wd.dateKey)) completedThisWeek += 1;
    }

    return { plannedWorkouts, completedThisWeek };
  }, [weekDaysKeys, workoutByDow]);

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

    // Auto-commit any active inline edit before saving the day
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

  return (
    <div className="space-y-5">
      {/* 3-Tab Segmented Navigation */}
      <div
        role="tablist"
        aria-label="Seções de Treinos"
        className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-border bg-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'execution'}
          onClick={() => setActiveSubTab('execution')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
            activeSubTab === 'execution'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Dumbbell className="h-3.5 w-3.5" />
          <span>Fichas & Execução</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'history'}
          onClick={() => setActiveSubTab('history')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
            activeSubTab === 'history'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          <span>Histórico</span>
          {state.workoutLogs.length > 0 && (
            <span className="rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary tabular-nums">
              {state.workoutLogs.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'analytics'}
          onClick={() => setActiveSubTab('analytics')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
            activeSubTab === 'analytics'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Relatório Anual</span>
        </button>
      </div>

      {activeSubTab === 'history' && <WorkoutHistoryView />}

      {activeSubTab === 'analytics' && <WorkoutAnnualReport />}

      {activeSubTab === 'execution' && (
        <>
          {/* Top Row: Treino de Hoje (Destaque) + Resumo Semanal */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Highlight Card: Treino de Hoje */}
        <section
          aria-labelledby="today-workout-heading"
          className={`lg:col-span-7 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                  isTodayCompleted
                    ? 'bg-success-soft text-success'
                    : 'bg-[var(--primary-soft)] text-primary'
                }`}
              >
                {todayWorkout?.isRestDay ? (
                  <Coffee className="h-5 w-5" />
                ) : (
                  <Dumbbell className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Hoje · {todayMeta?.full}
                  </span>
                  {todayWorkout && !todayWorkout.isRestDay && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(todayWorkout.durationMinutes)}
                    </span>
                  )}
                </div>
                <h1
                  id="today-workout-heading"
                  className="mt-1.5 text-lg font-semibold tracking-tight text-foreground"
                >
                  {todayWorkout?.title || 'Treino de Hoje'}
                </h1>
                {todayWorkout?.focus && (
                  <p className="text-xs text-muted-foreground mt-0.5">{todayWorkout.focus}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openEditDay(todayDow)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors min-h-[34px] shrink-0"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>
          </div>

          {/* Exercise Checklist for Today */}
          {todayWorkout && !todayWorkout.isRestDay && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium">Checklist de Exercícios</span>
                {todayWorkout.exercises.length > 0 && (
                  <span className="tabular-nums">
                    {doneExercisesCount}/{todayWorkout.exercises.length} marcados
                  </span>
                )}
              </div>

              {todayWorkout.exercises.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openEditDay(todayDow)}
                  className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                >
                  + Adicionar exercícios ou etapas para o treino de hoje (opcional)
                </button>
              ) : (
                <div className="space-y-1.5">
                  {todayWorkout.exercises.map((ex) => {
                    const isEditing = editingTodayExId === ex.id;
                    if (isEditing) {
                      return (
                        <div
                          key={ex.id}
                          className="rounded-xl border border-primary/50 bg-secondary/80 p-2.5 space-y-2"
                        >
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
                              className="flex-1 h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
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
                                placeholder="Séries / Reps"
                                aria-label="Séries ou repetições"
                                className="w-28 sm:w-32 h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring/50"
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
                                    ex.imageUrl ? 'Alterar imagem do exercício' : 'Adicionar imagem do exercício'
                                  }
                                  title={ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'}
                                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                                    ex.imageUrl
                                      ? 'border-primary/40 bg-[var(--primary-soft)] text-primary'
                                      : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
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
                                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-success text-[#050507] hover:brightness-105 disabled:opacity-40 transition-all shrink-0"
                                >
                                  <Check className="h-4 w-4 stroke-[2.5]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelEditTodayExercise}
                                  aria-label="Cancelar edição"
                                  title="Cancelar (Esc)"
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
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
                        className={`group flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                          ex.done
                            ? 'border-border/70 bg-secondary/40'
                            : 'border-border bg-secondary/60 hover:bg-accent/45'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => toggleWorkoutExercise(todayDow, ex.id)}
                            aria-label={
                              ex.done ? `Desmarcar ${ex.name}` : `Marcar ${ex.name} como concluído`
                            }
                            className="flex h-6 w-6 shrink-0 items-center justify-center focus-visible:outline-none"
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all ${
                                ex.done
                                  ? 'bg-success border-success text-[#050507]'
                                  : 'border-input bg-transparent'
                              }`}
                            >
                              {ex.done && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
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
                            className="min-w-0 flex-1 py-0.5 text-left focus-visible:outline-none"
                          >
                            <span
                              className={`block text-sm font-medium truncate ${
                                ex.done ? 'line-through text-muted-foreground' : 'text-foreground'
                              }`}
                            >
                              {ex.name}
                            </span>
                            {ex.setsReps && (
                              <span className="sm:hidden inline-block mt-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                                {ex.setsReps}
                              </span>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {ex.setsReps && (
                            <span className="hidden sm:inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums mr-0.5">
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
                            title={ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'}
                            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                              ex.imageUrl
                                ? 'bg-[var(--primary-soft)] text-primary hover:bg-primary/25'
                                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditTodayExercise(ex)}
                            aria-label={`Editar ${ex.name}`}
                            title="Editar exercício"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTodayExercise(ex.id)}
                            aria-label={`Remover ${ex.name}`}
                            title="Remover exercício"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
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
            <div className="rounded-lg border border-border bg-muted/35 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Dia de Descanso Planejado</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Priorize sono, hidratação e recuperação muscular para voltar inteiro amanhã.
                </p>
              </div>
            </div>
          )}

          {/* Primary Complete Today CTA */}
          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleCompleteTodayClick}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium transition-all duration-150 min-h-[40px] ${
                isTodayCompleted
                  ? 'bg-success-soft text-success border border-success/35 hover:bg-success/20'
                  : 'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98]'
              }`}
            >
              {isTodayCompleted ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Treino de Hoje Concluído
                    {todayLogs.length > 1 ? ` (${todayLogs.length}×)` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  <span>
                    {todayWorkout?.isRestDay
                      ? 'Registrar Descanso Ativo'
                      : 'Concluir Treino de Hoje'}
                  </span>
                </>
              )}
            </button>

            {isTodayCompleted && (
              <button
                type="button"
                onClick={() => toggleWorkoutDayCompleted(todayDow, todayKey)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Desfazer</span>
              </button>
            )}
          </div>
        </section>

        {/* Weekly Consistency Card */}
        <section className={`lg:col-span-5 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Ritmo da Semana
              </h2>
              <p className="text-xs text-muted-foreground">
                Consistência de treinos de Segunda a Domingo
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
              <Flame className="h-3.5 w-3.5" />
              {weekSummary.completedThisWeek}/{weekSummary.plannedWorkouts || 5}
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
                  className={`flex flex-col items-center gap-1.5 rounded-lg border py-2.5 px-1 transition-all ${
                    wd.isToday
                      ? 'border-primary/50 bg-[var(--primary-soft)]/50'
                      : 'border-border bg-background hover:bg-accent/50'
                  } ${wd.isFuture ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span
                    className={`text-[10px] font-semibold ${
                      wd.isToday ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {wd.short}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] transition-colors ${
                      done
                        ? 'bg-success border-success text-[#050507]'
                        : isRest
                          ? 'bg-muted border-border text-muted-foreground'
                          : 'bg-card border-border text-muted-foreground'
                    }`}
                  >
                    {done ? (
                      <Check className="h-3 w-3 stroke-[3]" />
                    ) : isRest ? (
                      <Coffee className="h-3 w-3" />
                    ) : (
                      <Dumbbell className="h-3 w-3 opacity-60" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Toque em qualquer dia concluído (ou hoje) na barra acima para registrar rapidamente, ou
            edite sua grade semanal fixa abaixo.
          </p>
        </section>
      </div>

      {/* 7-Day Weekly Plan Grid (Seg a Dom) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Grade Semanal (Seg – Dom)
            </h2>
            <p className="text-xs text-muted-foreground">
              Clique em qualquer dia para personalizar exercícios, duração ou marcar descanso
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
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
                className={`${SURFACE_CARD} p-4 flex flex-col justify-between gap-3 ${
                  isToday ? 'border-primary/45 ring-1 ring-primary/20' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-semibold ${
                          isToday ? 'text-primary' : 'text-foreground'
                        }`}
                      >
                        {dayMeta.full}
                      </span>
                      {isToday && (
                        <span className="rounded-sm bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          Hoje
                        </span>
                      )}
                    </div>

                    {doneThisWeek ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-success-soft border border-success/30 px-2 py-0.5 text-[10px] font-semibold text-success">
                        <Check className="h-3 w-3" />
                        Feito
                      </span>
                    ) : plan?.isRestDay ? (
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Descanso
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {formatDuration(plan?.durationMinutes ?? 45)}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-foreground leading-snug">
                      {plan?.title || 'Sem treino definido'}
                    </h3>
                    {plan?.focus && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {plan.focus}
                      </p>
                    )}
                  </div>

                  {!plan?.isRestDay && plan && plan.exercises.length > 0 && (
                    <ul className="pt-1 space-y-1 text-[11px] text-muted-foreground">
                      {plan.exercises.slice(0, 3).map((ex) => (
                        <li key={ex.id} className="flex items-center justify-between gap-2 truncate">
                          <span className="truncate">· {ex.name}</span>
                          {ex.setsReps && (
                            <span className="tabular-nums opacity-80 shrink-0">{ex.setsReps}</span>
                          )}
                        </li>
                      ))}
                      {plan.exercises.length > 3 && (
                        <li className="text-[10px] text-muted-foreground/75">
                          +{plan.exercises.length - 3} exercícios
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-2.5 border-t border-border">
                  <button
                    type="button"
                    onClick={() => openEditDay(dow)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-1.5 px-2.5 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Editar dia</span>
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
                    title={plan?.isRestDay ? 'Mudar para dia de treino' : 'Marcar como descanso'}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors shrink-0"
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
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="workout-day-form"
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-all duration-150 shrink-0"
            >
              Salvar Planejamento
            </button>
          </>
        }
      >
        <form id="workout-day-form" onSubmit={handleSaveDay} className="space-y-4">
          {/* Rest Day Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3">
            <div>
              <p className="text-xs font-semibold text-foreground">Dia de Descanso</p>
              <p className="text-[11px] text-muted-foreground">
                Ative se este dia for reservado para recuperação
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formIsRestDay}
              onClick={() => setFormIsRestDay((v) => !v)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                formIsRestDay ? 'bg-primary' : 'bg-muted-foreground/30'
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
            <div className="space-y-2.5 pt-2 border-t border-border">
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
                    className="w-24 tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddExerciseToForm}
                    disabled={!newExName.trim()}
                    className="flex h-10 items-center justify-center gap-1 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {formExercises.length > 0 && (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {formExercises.map((ex, idx) => {
                    const isEditing = editingFormExId === ex.id;
                    if (isEditing) {
                      return (
                        <div
                          key={ex.id}
                          className="rounded-lg border border-primary/50 bg-secondary/75 p-2 space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row gap-1.5">
                            <input
                              type="text"
                              autoFocus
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
                              className="flex-1 h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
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
                                className="w-24 h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring/50"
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
                                title={ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'}
                                className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors shrink-0 ${
                                  ex.imageUrl
                                    ? 'border-primary/40 bg-[var(--primary-soft)] text-primary'
                                    : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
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
                                className="flex h-8 w-8 items-center justify-center rounded-md bg-success text-[#050507] hover:brightness-105 disabled:opacity-40 transition-all shrink-0"
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditFormExercise}
                                aria-label="Cancelar edição"
                                title="Cancelar (Esc)"
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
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
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs"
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
                          <span className="font-medium text-foreground truncate">
                            {idx + 1}. {ex.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {ex.setsReps && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground tabular-nums mr-0.5">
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
                            title={ex.imageUrl ? 'Alterar ou remover imagem' : 'Adicionar imagem'}
                            className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                              ex.imageUrl
                                ? 'bg-[var(--primary-soft)] text-primary hover:bg-primary/25'
                                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditFormExercise(ex)}
                            aria-label={`Editar ${ex.name}`}
                            title="Editar exercício"
                            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseFromForm(ex.id)}
                            aria-label={`Remover ${ex.name}`}
                            title="Remover exercício"
                            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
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
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDuplicateTodayLog}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors shrink-0"
            >
              Registrar Nova Sessão
            </button>
          </>
        }
      >
        <div className="space-y-2.5 text-sm text-muted-foreground leading-relaxed">
          <p>
            Já existe{' '}
            <span className="font-semibold text-foreground">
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
