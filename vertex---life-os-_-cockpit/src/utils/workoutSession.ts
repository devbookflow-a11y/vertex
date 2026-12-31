import {
  ActiveWorkoutExerciseState,
  ActiveWorkoutSession,
  ActiveWorkoutSetState,
  DayOfWeekIndex,
  WorkoutDay,
  WorkoutExercise,
  generateId,
  getTodayDateKey,
} from '../types/planner';

export const ACTIVE_WORKOUT_SESSION_STORAGE_KEY = 'vertex_active_workout_session_v1';

/**
 * Parses common PT-BR / gym notation like:
 * - "4×10" / "4x12" / "3x8-10"
 * - "4×10 · 60kg" / "3x12 @ 40 kg" / "3x15 (20kg)"
 * - "3 séries de 12"
 * - "20 min" / "30m" (single cardio block -> 1 set)
 */
export function parseExerciseSetsReps(setsReps?: string): {
  setCount: number;
  repsLabel?: string;
  loadLabel?: string;
} {
  const raw = (setsReps ?? '').trim();
  if (!raw) {
    return { setCount: 3 };
  }

  // Extract load (e.g. "60kg", "12,5 kg", "45 lb", "@ 50kg")
  let loadLabel: string | undefined;
  const loadMatch = raw.match(/(\d+(?:[.,]\d+)?\s*(?:kg|kgs|lb|lbs))/i);
  if (loadMatch) {
    loadLabel = loadMatch[1].replace(/\s+/g, '').replace(/kgs/i, 'kg');
  } else {
    const atMatch = raw.match(/[@·|]\s*([^·|()]+)$/);
    if (atMatch && /\d/.test(atMatch[1])) {
      loadLabel = atMatch[1].trim();
    }
  }

  // Pattern 1: "4×10", "3x8-12", "4 x 10-12"
  const xMatch = raw.match(/(\d+)\s*[x×X]\s*([^\s·@|()]+)/);
  if (xMatch) {
    const parsedCount = Number.parseInt(xMatch[1], 10);
    const setCount = Number.isFinite(parsedCount) ? Math.max(1, Math.min(12, parsedCount)) : 3;
    const repsRaw = xMatch[2].trim();
    const repsLabel = /^\d+(?:-\d+)?$/.test(repsRaw) ? `${repsRaw} reps` : repsRaw;
    return { setCount, repsLabel, loadLabel };
  }

  // Pattern 2: "3 séries de 12" / "4 series"
  const seriesMatch = raw.match(/(\d+)\s*s[ée]ries?(?:\s*(?:de|x)?\s*([^\s·@|()]+))?/i);
  if (seriesMatch) {
    const parsedCount = Number.parseInt(seriesMatch[1], 10);
    const setCount = Number.isFinite(parsedCount) ? Math.max(1, Math.min(12, parsedCount)) : 3;
    const repsRaw = seriesMatch[2]?.trim();
    const repsLabel = repsRaw
      ? /^\d+(?:-\d+)?$/.test(repsRaw)
        ? `${repsRaw} reps`
        : repsRaw
      : undefined;
    return { setCount, repsLabel, loadLabel };
  }

  // Pattern 3: Duration/cardio blocks like "20 min", "15m", "3 km"
  if (/(min|seg|km|m\b|h\b)/i.test(raw)) {
    return { setCount: 1, repsLabel: raw, loadLabel };
  }

  return { setCount: 3, repsLabel: raw, loadLabel };
}

export function buildActiveExercisesFromWorkoutDay(
  exercises: WorkoutExercise[]
): ActiveWorkoutExerciseState[] {
  return exercises.map((ex) => {
    const parsed = parseExerciseSetsReps(ex.setsReps);
    const sets: ActiveWorkoutSetState[] = Array.from({ length: parsed.setCount }, (_, idx) => ({
      index: idx + 1,
      done: Boolean(ex.done),
      repsLabel: parsed.repsLabel,
      loadLabel: parsed.loadLabel,
    }));
    return {
      id: ex.id,
      name: ex.name,
      setsReps: ex.setsReps,
      imageUrl: ex.imageUrl,
      sets,
    };
  });
}

export function createFocusedWorkoutSession(
  workoutDay: WorkoutDay,
  dayOfWeek: DayOfWeekIndex
): ActiveWorkoutSession {
  const now = Date.now();
  const activeExercises = buildActiveExercisesFromWorkoutDay(workoutDay.exercises);
  const firstPending = activeExercises.find((ex) => ex.sets.some((s) => !s.done));

  return {
    id: generateId('wsess'),
    dayOfWeek,
    workoutTitle: workoutDay.title.trim() || 'Treino Focado',
    workoutFocus: workoutDay.focus.trim(),
    dateKey: getTodayDateKey(),
    startedAt: now,
    pausedAt: null,
    accumulatedPausedMs: 0,
    exercises: activeExercises,
    activeExerciseId: firstPending?.id ?? activeExercises[0]?.id ?? null,
    restDefaultSeconds: 60,
    restEndsAt: null,
    restDurationSeconds: 60,
  };
}

/**
 * Computes exact elapsed milliseconds using timestamps so locking the phone,
 * switching apps, or reloading the page never drifts the timer.
 */
export function getSessionElapsedMs(session: ActiveWorkoutSession, nowMs: number = Date.now()): number {
  const reference = session.pausedAt !== null ? session.pausedAt : nowMs;
  const elapsed = reference - session.startedAt - session.accumulatedPausedMs;
  return Math.max(0, elapsed);
}

export function formatStopwatch(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatRestCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationSummaryPT(totalSeconds: number): string {
  const clean = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clean / 3600);
  const minutes = Math.floor((clean % 3600) / 60);
  const seconds = clean % 60;

  if (hours > 0) {
    return `${hours} h ${String(minutes).padStart(2, '0')} min ${String(seconds).padStart(2, '0')} s`;
  }
  if (minutes > 0) {
    return `${minutes} min ${String(seconds).padStart(2, '0')} s`;
  }
  return `${seconds} s`;
}

export function getSessionProgress(session: ActiveWorkoutSession) {
  let totalSets = 0;
  let completedSets = 0;
  let completedExercises = 0;
  const totalExercises = session.exercises.length;

  for (const ex of session.exercises) {
    const exTotal = ex.sets.length;
    const exDone = ex.sets.filter((s) => s.done).length;
    totalSets += exTotal;
    completedSets += exDone;
    if (exTotal > 0 && exDone === exTotal) {
      completedExercises += 1;
    }
  }

  const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;
  return {
    totalSets,
    completedSets,
    totalExercises,
    completedExercises,
    pct,
  };
}

export function loadActiveWorkoutSession(): ActiveWorkoutSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_WORKOUT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveWorkoutSession>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.id !== 'string' ||
      typeof parsed.startedAt !== 'number' ||
      !Number.isFinite(parsed.startedAt) ||
      typeof parsed.dayOfWeek !== 'number' ||
      !Array.isArray(parsed.exercises)
    ) {
      return null;
    }

    return {
      id: parsed.id,
      dayOfWeek: Math.max(0, Math.min(6, Math.round(parsed.dayOfWeek))) as DayOfWeekIndex,
      workoutTitle:
        typeof parsed.workoutTitle === 'string' && parsed.workoutTitle.trim()
          ? parsed.workoutTitle.trim()
          : 'Treino Focado',
      workoutFocus: typeof parsed.workoutFocus === 'string' ? parsed.workoutFocus : '',
      dateKey:
        typeof parsed.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dateKey)
          ? parsed.dateKey
          : getTodayDateKey(),
      startedAt: parsed.startedAt,
      pausedAt:
        typeof parsed.pausedAt === 'number' && Number.isFinite(parsed.pausedAt)
          ? parsed.pausedAt
          : null,
      accumulatedPausedMs:
        typeof parsed.accumulatedPausedMs === 'number' &&
        Number.isFinite(parsed.accumulatedPausedMs) &&
        parsed.accumulatedPausedMs >= 0
          ? parsed.accumulatedPausedMs
          : 0,
      exercises: parsed.exercises,
      activeExerciseId: typeof parsed.activeExerciseId === 'string' ? parsed.activeExerciseId : null,
      restDefaultSeconds:
        typeof parsed.restDefaultSeconds === 'number' &&
        Number.isFinite(parsed.restDefaultSeconds) &&
        parsed.restDefaultSeconds >= 15
          ? Math.round(parsed.restDefaultSeconds)
          : 60,
      restEndsAt:
        typeof parsed.restEndsAt === 'number' && Number.isFinite(parsed.restEndsAt)
          ? parsed.restEndsAt
          : null,
      restDurationSeconds:
        typeof parsed.restDurationSeconds === 'number' &&
        Number.isFinite(parsed.restDurationSeconds) &&
        parsed.restDurationSeconds >= 1
          ? Math.round(parsed.restDurationSeconds)
          : 60,
    };
  } catch {
    return null;
  }
}

export function saveActiveWorkoutSession(session: ActiveWorkoutSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(ACTIVE_WORKOUT_SESSION_STORAGE_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_WORKOUT_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function playRestCompleteFeedback(soundEnabled: boolean): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore vibration errors
  }

  if (!soundEnabled) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(784, 0, 0.18);
    playTone(1046.5, 0.19, 0.26);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 650);
  } catch {
    // Ignore Web Audio autoplay restrictions gracefully
  }
}
