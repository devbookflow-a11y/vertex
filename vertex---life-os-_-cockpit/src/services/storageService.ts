import {
  createEmptyCleanState,
  createSeedChallenges,
  createSeedEcosystemApps,
  createSeedGoals,
  createSeedHabits,
  createSeedHomeMaintenances,
  createSeedLearningItems,
  createSeedMealPlan,
  createSeedNotes,
  createSeedPeople,
  createSeedRoutineFlows,
  createSeedState,
  createSeedTrips,
  createSeedUserProfile,
  createSeedWheelOfLifeSnapshots,
  createSeedWishlist,
  createSeedWorkoutPlan,
  createSeedYearMilestones,
  createSeedYearReflections,
} from '../data/seedData';
import {
  ActivityGoalPeriod,
  ActivityLog,
  ActivityTracker,
  ActivityTrackerPillar,
  AppSettings,
  COLOR_THEMES,
  Challenge,
  ChallengeStatus,
  ColorThemeId,
  CustomRecurrenceRule,
  DailyWellbeing,
  DEFAULT_USER_PROFILE,
  DEFAULT_WATER_GOAL_ML,
  DEFAULT_WHEEL_OF_LIFE_SCORES,
  DayOfWeekIndex,
  EcosystemApp,
  EcosystemCategory,
  FocusDurationDefault,
  FocusSessionLog,
  FocusTimerMode,
  Goal,
  GoalMilestone,
  GoalQuarter,
  GoalStatus,
  Habit,
  HabitFrequency,
  Holiday,
  HolidayType,
  HomeArea,
  HomeMaintenance,
  LearningItem,
  LearningItemType,
  LearningStatus,
  MealDay,
  MonthlyNthWeek,
  NoteItem,
  PersonEntry,
  PersonImportantDate,
  PersonRelationship,
  PillarCustomization,
  PillarId,
  PlannerState,
  Project,
  RecurrenceType,
  Routine,
  RoutineFlow,
  RoutineStep,
  RoutineTimeOfDay,
  WellbeingMood,
  Task,
  TaskItemType,
  TaskSubtask,
  TimeBlock,
  Trip,
  TripItineraryDay,
  TripLink,
  TripPackingItem,
  TripStatus,
  UiDensity,
  UserProfile,
  VacationPeriod,
  VacationPeriodType,
  WHEEL_OF_LIFE_AREAS,
  WeekStartDay,
  WheelOfLifePeriodKey,
  WheelOfLifeScores,
  WheelOfLifeSnapshot,
  WishlistCategory,
  WishlistItem,
  WishlistPriority,
  WorkoutDay,
  WorkoutEffortLevel,
  WorkoutExercise,
  WorkoutLog,
  YearMilestone,
  YearReflection,
  addDaysToDateKey,
  createEmptyMealPlan,
  createEmptyWorkoutPlan,
  createInitialBrazilianHolidays,
  getTodayDateKey,
  normalizeTimeString,
} from '../types/planner';

export const STORAGE_KEY = 'nexusplanner_state_v1';

/**
 * Isolated persistence contract prepared for future Supabase migration.
 * Uses LocalStoragePlannerRepository with instant auto-save
 * and safe backward-compatible migrations for legacy localStorage & .json backups (v1 -> v8).
 */
export interface PlannerRepository {
  load(): PlannerState;
  save(state: PlannerState): void;
  resetToSeed(theme?: 'light' | 'dark', colorTheme?: ColorThemeId): PlannerState;
  clearAllData(theme?: 'light' | 'dark', colorTheme?: ColorThemeId): PlannerState;
  exportJson(state: PlannerState): string;
  parseImportedJson(rawJson: string): PlannerState;
}

const VALID_PILLARS: PillarId[] = ['focus', 'school', 'dev', 'academic', 'personal'];
const VALID_QUARTERS: GoalQuarter[] = ['Q1', 'Q2', 'Q3', 'Q4', 'YEAR'];
const VALID_GOAL_STATUSES: GoalStatus[] = ['active', 'achieved', 'paused'];
const VALID_COLOR_THEMES: ColorThemeId[] = COLOR_THEMES.map((t) => t.id);
const VALID_HABIT_FREQS: HabitFrequency[] = ['daily', 'weekdays', 'custom_days'];
const VALID_ROUTINE_TIMES: RoutineTimeOfDay[] = ['morning', 'afternoon', 'evening', 'weekly'];
const VALID_WISHLIST_CATS: WishlistCategory[] = [
  'setup_tech',
  'books_courses',
  'home',
  'experiences',
  'personal',
];
const VALID_WISHLIST_PRIOS: WishlistPriority[] = ['high', 'medium', 'low'];
const VALID_CHALLENGE_STATUSES: ChallengeStatus[] = ['active', 'completed', 'archived'];
const VALID_LEARNING_TYPES: LearningItemType[] = [
  'course',
  'paper_article',
  'skill_practice',
  'other',
];
const VALID_LEARNING_STATUSES: LearningStatus[] = ['in_progress', 'queue', 'completed'];
const VALID_TRIP_STATUSES: TripStatus[] = ['planning', 'upcoming', 'completed'];
const VALID_HOME_AREAS: HomeArea[] = [
  'general',
  'appliances',
  'energy_utilities',
  'vehicle_yard',
];
const VALID_RELATIONSHIPS: PersonRelationship[] = [
  'family',
  'friends',
  'academic_work',
  'other',
];
const VALID_ECOSYSTEM_CATS: EcosystemCategory[] = ['work', 'finance', 'life', 'other'];

function isValidPlannerStateShape(data: unknown): data is Partial<PlannerState> {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.settings === 'object' &&
    obj.settings !== null &&
    Array.isArray(obj.tasks) &&
    Array.isArray(obj.timeBlocks) &&
    Array.isArray(obj.projects) &&
    Array.isArray(obj.inbox)
  );
}

function sanitizeMilestones(raw: unknown, goalId: string): GoalMilestone[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => ({
      id: typeof m.id === 'string' && m.id ? m.id : `${goalId}_ms_${idx}`,
      title: typeof m.title === 'string' ? m.title : 'Marco',
      done: Boolean(m.done),
    }));
}

function sanitizeTaskSubtasks(raw: unknown, taskId: string): TaskSubtask[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = raw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => ({
      id: typeof s.id === 'string' && s.id ? s.id : `${taskId}_sub_${idx}`,
      title: typeof s.title === 'string' ? s.title.trim() : '',
      done: Boolean(s.done),
    }))
    .filter((s) => s.title.length > 0);
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeCustomRecurrenceRule(raw: unknown): CustomRecurrenceRule | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const mode =
    r.mode === 'interval_days' || r.mode === 'weekdays' || r.mode === 'monthly_nth_weekday'
      ? r.mode
      : null;
  if (!mode) return undefined;

  const endDate =
    typeof r.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.endDate.trim())
      ? r.endDate.trim()
      : undefined;

  if (mode === 'interval_days') {
    const rawInt = Number(r.interval);
    const interval = Number.isFinite(rawInt) && rawInt >= 1 ? Math.min(365, Math.round(rawInt)) : 2;
    return {
      mode,
      interval,
      ...(endDate ? { endDate } : {}),
    };
  }

  if (mode === 'weekdays') {
    const rawDays = Array.isArray(r.daysOfWeek) ? r.daysOfWeek : [];
    const daysOfWeek = Array.from(
      new Set(
        rawDays.filter(
          (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
        )
      )
    ).sort((a, b) => a - b);
    return {
      mode,
      daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [1, 3, 5],
      ...(endDate ? { endDate } : {}),
    };
  }

  const rawNth = Number(r.nthWeek);
  const nthWeek: MonthlyNthWeek =
    rawNth === 1 || rawNth === 2 || rawNth === 3 || rawNth === 4 || rawNth === -1
      ? (rawNth as MonthlyNthWeek)
      : 1;
  const rawWd = Number(r.weekday);
  const weekday =
    Number.isInteger(rawWd) && rawWd >= 0 && rawWd <= 6 ? rawWd : 1;
  return {
    mode,
    nthWeek,
    weekday,
    ...(endDate ? { endDate } : {}),
  };
}

function sanitizeTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return [];
  const todayKey = getTodayDateKey();
  return raw
    .filter((t): t is Task => Boolean(t && typeof t === 'object'))
    .map((t, idx) => {
      const record = t as unknown as Record<string, unknown>;
      const id = typeof t.id === 'string' && t.id ? t.id : `task_migrated_${idx}`;
      const subtasks = sanitizeTaskSubtasks(record.subtasks, id);
      const rawFocused = record.focusedMinutes;
      const focusedMinutes =
        typeof rawFocused === 'number' && Number.isFinite(rawFocused) && rawFocused > 0
          ? Math.round(rawFocused)
          : undefined;
      const rawPlannedTop3 = record.plannedTop3Date;
      const plannedTop3Date =
        typeof rawPlannedTop3 === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawPlannedTop3)
          ? rawPlannedTop3
          : undefined;
      const rawStartTime = record.startTime;
      const startTime =
        typeof rawStartTime === 'string' ? normalizeTimeString(rawStartTime) : undefined;
      const rawItemType = record.itemType;
      const itemType: TaskItemType | undefined =
        rawItemType === 'event' ? 'event' : rawItemType === 'task' ? 'task' : undefined;
      const rawRecurrence = record.recurrence;
      const recurrence: RecurrenceType =
        rawRecurrence === 'daily' ||
        rawRecurrence === 'weekly' ||
        rawRecurrence === 'monthly' ||
        rawRecurrence === 'custom'
          ? rawRecurrence
          : 'none';
      const recurrenceRule =
        recurrence === 'custom' ? sanitizeCustomRecurrenceRule(record.recurrenceRule) : undefined;
      const rawCompletedDates = record.completedDates;
      const completedDates = Array.isArray(rawCompletedDates)
        ? Array.from(
            new Set(
              rawCompletedDates.filter(
                (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
              )
            )
          ).sort()
        : undefined;
      const validDueDate =
        typeof t.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)
          ? t.dueDate
          : undefined;
      // Backward compatibility for legacy Top 3 tasks missing an explicit dueDate:
      // if completed earlier, anchor to completedAt so they stop polluting today's Top 3;
      // otherwise anchor to today so active legacy Top 3 tasks remain visible on upgrade.
      const resolvedDueDate =
        validDueDate ??
        (t.isTodayTop3
          ? t.completed && typeof t.completedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.completedAt)
            ? t.completedAt
            : todayKey
          : undefined);
      return {
        ...t,
        id,
        dueDate: resolvedDueDate,
        startTime,
        recurrence,
        ...(recurrenceRule ? { recurrenceRule } : { recurrenceRule: undefined }),
        ...(completedDates ? { completedDates } : {}),
        ...(itemType ? { itemType } : {}),
        ...(subtasks ? { subtasks } : {}),
        ...(focusedMinutes ? { focusedMinutes } : {}),
        ...(plannedTop3Date ? { plannedTop3Date } : {}),
      };
    });
}

function sanitizeTimeBlocks(raw: unknown): TimeBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b): b is TimeBlock => Boolean(b && typeof b === 'object'))
    .map((b, idx) => {
      const record = b as unknown as Record<string, unknown>;
      const rawDays = record.daysOfWeek;
      let daysOfWeek: number[] | undefined = undefined;
      if (Array.isArray(rawDays)) {
        const cleaned = Array.from(
          new Set(
            rawDays.filter(
              (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
            )
          )
        ).sort((a, c) => a - c);
        if (cleaned.length > 0 && cleaned.length < 7) {
          daysOfWeek = cleaned;
        } else if (cleaned.length === 7) {
          daysOfWeek = cleaned;
        }
      }
      const rawStartDate =
        typeof record.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.startDate)
          ? record.startDate
          : undefined;
      const rawEndDate =
        typeof record.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.endDate)
          ? record.endDate
          : undefined;
      const validEndDate =
        rawStartDate && rawEndDate && rawEndDate < rawStartDate ? undefined : rawEndDate;
      const skipOnHolidays =
        typeof record.skipOnHolidays === 'boolean' ? record.skipOnHolidays : undefined;

      return {
        ...b,
        id: typeof b.id === 'string' && b.id ? b.id : `tb_migrated_${idx}`,
        ...(daysOfWeek ? { daysOfWeek } : { daysOfWeek: undefined }),
        ...(rawStartDate ? { startDate: rawStartDate } : { startDate: undefined }),
        ...(validEndDate ? { endDate: validEndDate } : { endDate: undefined }),
        ...(typeof skipOnHolidays === 'boolean' ? { skipOnHolidays } : {}),
      };
    });
}

const VALID_HOLIDAY_TYPES: HolidayType[] = ['national', 'state', 'municipal', 'optional', 'custom'];

function sanitizeHolidays(raw: unknown): Holiday[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: Holiday[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const h = item as Record<string, unknown>;
    const name = typeof h.name === 'string' ? h.name.trim() : '';
    const date =
      typeof h.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.date) ? h.date : '';
    if (!name || !date) return;
    const rawId = typeof h.id === 'string' && h.id.trim() ? h.id.trim() : `hol_migrated_${idx}`;
    const id = seen.has(rawId) ? `${rawId}_${idx}` : rawId;
    seen.add(id);
    const type: HolidayType = VALID_HOLIDAY_TYPES.includes(h.type as HolidayType)
      ? (h.type as HolidayType)
      : 'custom';
    result.push({
      id,
      name,
      date,
      type,
      isRecurringYearly: Boolean(h.isRecurringYearly),
      enabled: typeof h.enabled === 'boolean' ? h.enabled : true,
      hideFixedBlocks: typeof h.hideFixedBlocks === 'boolean' ? h.hideFixedBlocks : true,
    });
  });
  return result;
}

function sanitizeGoals(rawGoals: unknown): Goal[] {
  if (!Array.isArray(rawGoals)) return [];
  const currentYear = new Date().getFullYear();
  const now = new Date().toISOString();

  return rawGoals
    .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
    .map((g, idx) => {
      const id = typeof g.id === 'string' && g.id ? g.id : `goal_migrated_${idx}`;
      return {
        id,
        title: typeof g.title === 'string' ? g.title : 'Meta sem título',
        pillarId: VALID_PILLARS.includes(g.pillarId as PillarId)
          ? (g.pillarId as PillarId)
          : 'focus',
        year: typeof g.year === 'number' && g.year >= 2000 ? g.year : currentYear,
        quarter: VALID_QUARTERS.includes(g.quarter as GoalQuarter)
          ? (g.quarter as GoalQuarter)
          : 'YEAR',
        targetDate:
          typeof g.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.targetDate)
            ? g.targetDate
            : undefined,
        milestones: sanitizeMilestones(g.milestones, id),
        status: VALID_GOAL_STATUSES.includes(g.status as GoalStatus)
          ? (g.status as GoalStatus)
          : 'active',
        createdAt: typeof g.createdAt === 'string' ? g.createdAt : now,
      };
    });
}

function convertLegacyRoutinesToHabits(routines: Routine[]): Habit[] {
  const now = new Date().toISOString();
  return routines.map((r) => {
    const uniqueDays = Array.from(new Set(r.daysOfWeek)).sort();
    let frequency: HabitFrequency = 'custom_days';
    if (uniqueDays.length === 7) {
      frequency = 'daily';
    } else if (
      uniqueDays.length === 5 &&
      [1, 2, 3, 4, 5].every((d) => uniqueDays.includes(d))
    ) {
      frequency = 'weekdays';
    }
    return {
      id: r.id.startsWith('hab_') ? r.id : `hab_${r.id}`,
      title: r.title,
      pillarId: VALID_PILLARS.includes(r.pillar) ? r.pillar : 'focus',
      frequency,
      customDays: uniqueDays.length > 0 ? uniqueDays : [0, 1, 2, 3, 4, 5, 6],
      completedDates: Array.isArray(r.completedDates) ? r.completedDates : [],
      targetStreak: 14,
      externalUrl: r.externalUrl,
      createdAt: now,
    };
  });
}

function sanitizeVacationPeriods(raw: unknown): VacationPeriod[] {
  if (!Array.isArray(raw)) return [];
  const now = new Date().toISOString();
  const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
  return raw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
    .map((v, idx) => {
      const rawStart =
        typeof v.startDate === 'string' && isoDateRe.test(v.startDate) ? v.startDate : '';
      const rawEnd =
        typeof v.endDate === 'string' && isoDateRe.test(v.endDate) ? v.endDate : rawStart;
      const startDate = rawStart && rawEnd && rawStart > rawEnd ? rawEnd : rawStart;
      const endDate = rawStart && rawEnd && rawStart > rawEnd ? rawStart : rawEnd;
      const type: VacationPeriodType = v.type === 'parcial' ? 'parcial' : 'total';
      return {
        id: typeof v.id === 'string' && v.id ? v.id : `vac_migrated_${idx}`,
        title: typeof v.title === 'string' && v.title.trim() ? v.title.trim() : 'Pausa / Férias',
        startDate,
        endDate,
        type,
        pauseFixedBlocks: typeof v.pauseFixedBlocks === 'boolean' ? v.pauseFixedBlocks : true,
        pauseRecurringTasks:
          typeof v.pauseRecurringTasks === 'boolean' ? v.pauseRecurringTasks : true,
        freezeStreaks: typeof v.freezeStreaks === 'boolean' ? v.freezeStreaks : true,
        hideBurnoutAlerts: typeof v.hideBurnoutAlerts === 'boolean' ? v.hideBurnoutAlerts : true,
        createdAt: typeof v.createdAt === 'string' && v.createdAt ? v.createdAt : now,
        updatedAt: typeof v.updatedAt === 'string' && v.updatedAt ? v.updatedAt : now,
      };
    })
    .filter((v) => v.startDate.length === 10 && v.endDate.length === 10);
}

function sanitizeHabits(raw: unknown): Habit[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h, idx) => ({
      id: typeof h.id === 'string' && h.id ? h.id : `hab_migrated_${idx}`,
      title: typeof h.title === 'string' ? h.title : 'Hábito',
      pillarId: VALID_PILLARS.includes(h.pillarId as PillarId)
        ? (h.pillarId as PillarId)
        : 'focus',
      frequency: VALID_HABIT_FREQS.includes(h.frequency as HabitFrequency)
        ? (h.frequency as HabitFrequency)
        : 'daily',
      customDays: Array.isArray(h.customDays)
        ? h.customDays.filter((n): n is number => typeof n === 'number' && n >= 0 && n <= 6)
        : [0, 1, 2, 3, 4, 5, 6],
      completedDates: Array.isArray(h.completedDates)
        ? h.completedDates.filter((d): d is string => typeof d === 'string')
        : [],
      targetStreak: typeof h.targetStreak === 'number' && h.targetStreak > 0 ? h.targetStreak : 14,
      externalUrl: typeof h.externalUrl === 'string' ? h.externalUrl : undefined,
      createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
    }));
}

function sanitizeRoutineFlows(raw: unknown): RoutineFlow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f, idx) => {
      const id = typeof f.id === 'string' && f.id ? f.id : `flow_migrated_${idx}`;
      const steps: RoutineStep[] = Array.isArray(f.steps)
        ? f.steps
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s, sIdx) => ({
              id: typeof s.id === 'string' && s.id ? s.id : `${id}_st_${sIdx}`,
              text: typeof s.text === 'string' ? s.text : 'Passo',
              done: Boolean(s.done),
            }))
        : [];
      const lastResetDate =
        typeof f.lastResetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.lastResetDate)
          ? f.lastResetDate
          : undefined;
      const daysOfWeek = Array.isArray(f.daysOfWeek)
        ? Array.from(
            new Set(
              f.daysOfWeek.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6
              )
            )
          ).sort((a, b) => a - b)
        : undefined;
      return {
        id,
        title: typeof f.title === 'string' ? f.title : 'Rotina',
        timeOfDay: VALID_ROUTINE_TIMES.includes(f.timeOfDay as RoutineTimeOfDay)
          ? (f.timeOfDay as RoutineTimeOfDay)
          : 'morning',
        pillarId: VALID_PILLARS.includes(f.pillarId as PillarId)
          ? (f.pillarId as PillarId)
          : 'focus',
        steps,
        daysOfWeek: daysOfWeek && daysOfWeek.length > 0 && daysOfWeek.length < 7 ? daysOfWeek : undefined,
        externalUrl: typeof f.externalUrl === 'string' ? f.externalUrl : undefined,
        lastCompletedAt: typeof f.lastCompletedAt === 'string' ? f.lastCompletedAt : undefined,
        lastResetDate,
      };
    });
}

const VALID_WELLBEING_MOODS: WellbeingMood[] = ['tired', 'stressed', 'neutral', 'good', 'great'];

function sanitizeDailyWellbeing(raw: unknown): Record<string, DailyWellbeing> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, DailyWellbeing> = {};
  for (const [dateKey, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const waterMl =
      typeof rec.waterMl === 'number' && Number.isFinite(rec.waterMl) && rec.waterMl >= 0
        ? Math.min(20000, Math.round(rec.waterMl))
        : 0;
    const waterGoalMl =
      typeof rec.waterGoalMl === 'number' && Number.isFinite(rec.waterGoalMl) && rec.waterGoalMl >= 250
        ? Math.min(10000, Math.round(rec.waterGoalMl))
        : DEFAULT_WATER_GOAL_ML;
    const waterHistory = Array.isArray(rec.waterHistory)
      ? rec.waterHistory
          .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
          .slice(-40)
      : undefined;
    const sleepBedtime =
      typeof rec.sleepBedtime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(rec.sleepBedtime)
        ? rec.sleepBedtime
        : undefined;
    const sleepWakeTime =
      typeof rec.sleepWakeTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(rec.sleepWakeTime)
        ? rec.sleepWakeTime
        : undefined;
    const sleepQuality =
      typeof rec.sleepQuality === 'number' && rec.sleepQuality >= 1 && rec.sleepQuality <= 5
        ? Math.round(rec.sleepQuality)
        : undefined;
    const mood = VALID_WELLBEING_MOODS.includes(rec.mood as WellbeingMood)
      ? (rec.mood as WellbeingMood)
      : undefined;
    const note = typeof rec.note === 'string' ? rec.note.slice(0, 280) : undefined;

    result[dateKey] = {
      waterMl,
      waterGoalMl,
      waterHistory,
      sleepBedtime,
      sleepWakeTime,
      sleepQuality,
      mood,
      note,
    };
  }
  return result;
}

function sanitizeNotes(raw: unknown): NoteItem[] {
  if (!Array.isArray(raw)) return [];
  const now = new Date().toISOString();
  return raw
    .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
    .map((n, idx) => ({
      id: typeof n.id === 'string' && n.id ? n.id : `note_migrated_${idx}`,
      title: typeof n.title === 'string' ? n.title : 'Nota sem título',
      content: typeof n.content === 'string' ? n.content : '',
      pillarId: VALID_PILLARS.includes(n.pillarId as PillarId)
        ? (n.pillarId as PillarId)
        : null,
      tags: Array.isArray(n.tags)
        ? n.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : [],
      pinned: Boolean(n.pinned),
      createdAt: typeof n.createdAt === 'string' ? n.createdAt : now,
      updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : now,
    }));
}

function sanitizeYearMilestones(raw: unknown): YearMilestone[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => ({
      id: typeof m.id === 'string' && m.id ? m.id : `ym_migrated_${idx}`,
      title: typeof m.title === 'string' ? m.title : 'Marco',
      date:
        typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date)
          ? m.date
          : new Date().toISOString().slice(0, 10),
      pillarId: VALID_PILLARS.includes(m.pillarId as PillarId)
        ? (m.pillarId as PillarId)
        : 'focus',
      notes: typeof m.notes === 'string' ? m.notes : undefined,
      done: Boolean(m.done),
    }));
}

function sanitizeYearReflections(raw: unknown): Record<number, YearReflection> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<number, YearReflection> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const yearNum = Number(key);
    if (!Number.isFinite(yearNum) || !val || typeof val !== 'object') continue;
    const obj = val as Record<string, unknown>;
    const qn = (obj.quarterNotes && typeof obj.quarterNotes === 'object'
      ? obj.quarterNotes
      : {}) as Record<string, unknown>;
    result[yearNum] = {
      year: yearNum,
      themeWord: typeof obj.themeWord === 'string' ? obj.themeWord : '',
      statement: typeof obj.statement === 'string' ? obj.statement : '',
      quarterNotes: {
        Q1: typeof qn.Q1 === 'string' ? qn.Q1 : '',
        Q2: typeof qn.Q2 === 'string' ? qn.Q2 : '',
        Q3: typeof qn.Q3 === 'string' ? qn.Q3 : '',
        Q4: typeof qn.Q4 === 'string' ? qn.Q4 : '',
      },
    };
  }
  return result;
}

function sanitizeWishlist(raw: unknown): WishlistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
    .map((w, idx) => ({
      id: typeof w.id === 'string' && w.id ? w.id : `wish_migrated_${idx}`,
      title: typeof w.title === 'string' ? w.title : 'Item',
      category: VALID_WISHLIST_CATS.includes(w.category as WishlistCategory)
        ? (w.category as WishlistCategory)
        : 'personal',
      priority: VALID_WISHLIST_PRIOS.includes(w.priority as WishlistPriority)
        ? (w.priority as WishlistPriority)
        : 'medium',
      estimatedPrice:
        typeof w.estimatedPrice === 'number' && Number.isFinite(w.estimatedPrice) && w.estimatedPrice >= 0
          ? w.estimatedPrice
          : undefined,
      url: typeof w.url === 'string' ? w.url : undefined,
      notes: typeof w.notes === 'string' ? w.notes : undefined,
      acquired: Boolean(w.acquired),
      createdAt: typeof w.createdAt === 'string' ? w.createdAt : new Date().toISOString(),
    }));
}

function sanitizeChallenges(raw: unknown): Challenge[] {
  if (!Array.isArray(raw)) return [];
  const todayKey = getTodayDateKey();
  const now = new Date().toISOString();

  return raw
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => ({
      id: typeof c.id === 'string' && c.id ? c.id : `chal_migrated_${idx}`,
      title: typeof c.title === 'string' && c.title.trim() ? c.title : 'Desafio',
      durationDays:
        typeof c.durationDays === 'number' && Number.isFinite(c.durationDays) && c.durationDays >= 1
          ? Math.min(365, Math.round(c.durationDays))
          : 21,
      startDate:
        typeof c.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.startDate)
          ? c.startDate
          : todayKey,
      pillarId: VALID_PILLARS.includes(c.pillarId as PillarId)
        ? (c.pillarId as PillarId)
        : 'personal',
      completedDates: Array.isArray(c.completedDates)
        ? c.completedDates.filter((d): d is string => typeof d === 'string')
        : [],
      status: VALID_CHALLENGE_STATUSES.includes(c.status as ChallengeStatus)
        ? (c.status as ChallengeStatus)
        : 'active',
      createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    }));
}

function sanitizeWorkoutPlan(raw: unknown): WorkoutDay[] {
  const base = createEmptyWorkoutPlan();
  if (!Array.isArray(raw)) return base;

  const byDow = new Map<DayOfWeekIndex, WorkoutDay>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const dow = obj.dayOfWeek;
    if (typeof dow !== 'number' || dow < 0 || dow > 6 || !Number.isInteger(dow)) continue;
    const typedDow = dow as DayOfWeekIndex;
    const exercises: WorkoutExercise[] = Array.isArray(obj.exercises)
      ? obj.exercises
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .map((e, eIdx) => ({
            id: typeof e.id === 'string' && e.id ? e.id : `ex_${typedDow}_${eIdx}`,
            name: typeof e.name === 'string' ? e.name : 'Exercício',
            setsReps: typeof e.setsReps === 'string' ? e.setsReps : undefined,
            done: Boolean(e.done),
            imageUrl: sanitizeMealImage(e.imageUrl),
          }))
      : [];

    byDow.set(typedDow, {
      dayOfWeek: typedDow,
      title: typeof obj.title === 'string' ? obj.title : '',
      focus: typeof obj.focus === 'string' ? obj.focus : '',
      durationMinutes:
        typeof obj.durationMinutes === 'number' && obj.durationMinutes >= 0
          ? Math.round(obj.durationMinutes)
          : 45,
      exercises,
      isRestDay: Boolean(obj.isRestDay),
      completedDates: Array.isArray(obj.completedDates)
        ? obj.completedDates.filter((d): d is string => typeof d === 'string')
        : [],
    });
  }

  return base.map((fallback) => byDow.get(fallback.dayOfWeek) ?? fallback);
}

function sanitizeWorkoutLogs(raw: unknown): WorkoutLog[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx): WorkoutLog | null => {
      const date = typeof item.date === 'string' ? item.date.trim() : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const workoutName =
        typeof item.workoutName === 'string' && item.workoutName.trim()
          ? item.workoutName.trim()
          : 'Treino Registrado';
      const workoutDayId =
        typeof item.workoutDayId === 'string' && item.workoutDayId.trim()
          ? item.workoutDayId.trim()
          : typeof item.workoutDayId === 'number'
            ? String(item.workoutDayId)
            : 'custom';
      const totalExercises =
        typeof item.totalExercises === 'number' && Number.isFinite(item.totalExercises)
          ? Math.max(0, Math.round(item.totalExercises))
          : 0;
      const completedExercises =
        typeof item.completedExercises === 'number' && Number.isFinite(item.completedExercises)
          ? Math.max(0, Math.round(item.completedExercises))
          : 0;
      const durationMinutes =
        typeof item.durationMinutes === 'number' &&
        Number.isFinite(item.durationMinutes) &&
        item.durationMinutes >= 0
          ? Math.round(item.durationMinutes)
          : undefined;
      const durationSeconds =
        typeof item.durationSeconds === 'number' &&
        Number.isFinite(item.durationSeconds) &&
        item.durationSeconds >= 0
          ? Math.round(item.durationSeconds)
          : undefined;
      const completedSets =
        typeof item.completedSets === 'number' &&
        Number.isFinite(item.completedSets) &&
        item.completedSets >= 0
          ? Math.round(item.completedSets)
          : undefined;
      const totalSets =
        typeof item.totalSets === 'number' &&
        Number.isFinite(item.totalSets) &&
        item.totalSets >= 0
          ? Math.round(item.totalSets)
          : undefined;
      const effortLevel: WorkoutEffortLevel | undefined =
        item.effortLevel === 'light' ||
        item.effortLevel === 'ideal' ||
        item.effortLevel === 'intense'
          ? item.effortLevel
          : undefined;
      const notes =
        typeof item.notes === 'string' && item.notes.trim() ? item.notes.trim() : undefined;

      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `wlog_${date}_${idx}`,
        date,
        workoutDayId,
        workoutName,
        completedExercises,
        totalExercises,
        completedSets,
        totalSets,
        durationMinutes,
        durationSeconds,
        effortLevel,
        notes,
      };
    })
    .filter((item): item is WorkoutLog => item !== null)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function sanitizeMealImage(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(webp|jpeg|jpg|png|gif|avif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function sanitizeMealPlan(raw: unknown): MealDay[] {
  const base = createEmptyMealPlan();
  if (!Array.isArray(raw)) return base;

  const byDow = new Map<DayOfWeekIndex, MealDay>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const dow = obj.dayOfWeek;
    if (typeof dow !== 'number' || dow < 0 || dow > 6 || !Number.isInteger(dow)) continue;
    const typedDow = dow as DayOfWeekIndex;
    const breakfastImage = sanitizeMealImage(obj.breakfastImage);
    const lunchImage = sanitizeMealImage(obj.lunchImage);
    const dinnerImage = sanitizeMealImage(obj.dinnerImage);
    byDow.set(typedDow, {
      dayOfWeek: typedDow,
      breakfast: typeof obj.breakfast === 'string' ? obj.breakfast : '',
      lunch: typeof obj.lunch === 'string' ? obj.lunch : '',
      dinner: typeof obj.dinner === 'string' ? obj.dinner : '',
      notes: typeof obj.notes === 'string' ? obj.notes : '',
      ...(breakfastImage ? { breakfastImage } : {}),
      ...(lunchImage ? { lunchImage } : {}),
      ...(dinnerImage ? { dinnerImage } : {}),
    });
  }

  return base.map((fallback) => byDow.get(fallback.dayOfWeek) ?? fallback);
}

function sanitizeLearningItems(raw: unknown): LearningItem[] {
  if (!Array.isArray(raw)) return [];
  const now = new Date().toISOString();
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `learn_migrated_${idx}`,
      title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Estudo',
      type: VALID_LEARNING_TYPES.includes(item.type as LearningItemType)
        ? (item.type as LearningItemType)
        : 'course',
      pillarId: VALID_PILLARS.includes(item.pillarId as PillarId)
        ? (item.pillarId as PillarId)
        : 'academic',
      status: VALID_LEARNING_STATUSES.includes(item.status as LearningStatus)
        ? (item.status as LearningStatus)
        : 'in_progress',
      progressPercent:
        typeof item.progressPercent === 'number' && Number.isFinite(item.progressPercent)
          ? Math.max(0, Math.min(100, Math.round(item.progressPercent)))
          : 0,
      nextAction: typeof item.nextAction === 'string' ? item.nextAction : '',
      externalUrl: typeof item.externalUrl === 'string' ? item.externalUrl : undefined,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : now,
    }));
}

function sanitizeTrips(raw: unknown): Trip[] {
  if (!Array.isArray(raw)) return [];
  const todayKey = getTodayDateKey();
  const now = new Date().toISOString();

  return raw
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t, idx) => {
      const id = typeof t.id === 'string' && t.id ? t.id : `trip_migrated_${idx}`;
      const startDate =
        typeof t.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.startDate)
          ? t.startDate
          : todayKey;
      const endDate =
        typeof t.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.endDate)
          ? t.endDate
          : startDate;

      const itinerary: TripItineraryDay[] = Array.isArray(t.itinerary)
        ? t.itinerary
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .map((d, dIdx) => ({
              id: typeof d.id === 'string' && d.id ? d.id : `${id}_it_${dIdx}`,
              dayLabel: typeof d.dayLabel === 'string' ? d.dayLabel : `Dia ${dIdx + 1}`,
              activities: typeof d.activities === 'string' ? d.activities : '',
            }))
        : [];

      const packingList: TripPackingItem[] = Array.isArray(t.packingList)
        ? t.packingList
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .map((p, pIdx) => ({
              id: typeof p.id === 'string' && p.id ? p.id : `${id}_pk_${pIdx}`,
              category: typeof p.category === 'string' && p.category.trim() ? p.category : 'Geral',
              item: typeof p.item === 'string' ? p.item : 'Item',
              packed: Boolean(p.packed),
            }))
        : [];

      const links: TripLink[] = Array.isArray(t.links)
        ? t.links
            .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
            .map((l, lIdx) => ({
              id: typeof l.id === 'string' && l.id ? l.id : `${id}_lk_${lIdx}`,
              label: typeof l.label === 'string' ? l.label : 'Link',
              url: typeof l.url === 'string' ? l.url : '',
            }))
        : [];

      return {
        id,
        destination:
          typeof t.destination === 'string' && t.destination.trim() ? t.destination : 'Viagem',
        startDate,
        endDate,
        status: VALID_TRIP_STATUSES.includes(t.status as TripStatus)
          ? (t.status as TripStatus)
          : 'planning',
        itinerary,
        packingList,
        links,
        createdAt: typeof t.createdAt === 'string' ? t.createdAt : now,
      };
    });
}

function sanitizeHomeMaintenances(raw: unknown): HomeMaintenance[] {
  if (!Array.isArray(raw)) return [];
  const todayKey = getTodayDateKey();

  return raw
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h, idx) => {
      const type = h.type === 'one_time' ? 'one_time' : 'recurring';
      const cost =
        typeof h.cost === 'number' && Number.isFinite(h.cost) && h.cost >= 0 ? h.cost : undefined;
      const notes =
        typeof h.notes === 'string' && h.notes.trim().length > 0 ? h.notes.trim() : undefined;
      const externalUrl =
        typeof h.externalUrl === 'string' && h.externalUrl.trim().length > 0
          ? h.externalUrl.trim()
          : undefined;
      const base = {
        id: typeof h.id === 'string' && h.id ? h.id : `home_migrated_${idx}`,
        title: typeof h.title === 'string' && h.title.trim() ? h.title : 'Manutenção',
        area: VALID_HOME_AREAS.includes(h.area as HomeArea) ? (h.area as HomeArea) : 'general',
        type,
        cost,
        notes,
        externalUrl,
      } as const;

      if (type === 'one_time') {
        const status = h.status === 'completed' ? 'completed' : 'pending';
        const rawLastDone =
          typeof h.lastDoneDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.lastDoneDate)
            ? h.lastDoneDate
            : undefined;
        const lastDoneDate = status === 'completed' ? rawLastDone ?? todayKey : rawLastDone;
        const nextDueDate =
          typeof h.nextDueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.nextDueDate)
            ? h.nextDueDate
            : undefined;
        return {
          ...base,
          status,
          frequencyDays: undefined,
          lastDoneDate,
          nextDueDate,
        };
      }

      const frequencyDays =
        typeof h.frequencyDays === 'number' && Number.isFinite(h.frequencyDays) && h.frequencyDays >= 1
          ? Math.round(h.frequencyDays)
          : 30;
      const lastDoneDate =
        typeof h.lastDoneDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.lastDoneDate)
          ? h.lastDoneDate
          : todayKey;
      const nextDueDate =
        typeof h.nextDueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.nextDueDate)
          ? h.nextDueDate
          : addDaysToDateKey(lastDoneDate, frequencyDays);

      return {
        ...base,
        frequencyDays,
        lastDoneDate,
        nextDueDate,
      };
    });
}

function sanitizePeople(raw: unknown): PersonEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx) => {
      const id = typeof p.id === 'string' && p.id ? p.id : `person_migrated_${idx}`;
      const importantDates: PersonImportantDate[] = Array.isArray(p.importantDates)
        ? p.importantDates
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .map((d, dIdx) => ({
              id: typeof d.id === 'string' && d.id ? d.id : `${id}_dt_${dIdx}`,
              label: typeof d.label === 'string' ? d.label : 'Data importante',
              date: typeof d.date === 'string' ? d.date : '',
            }))
            .filter((d) => d.date.trim().length > 0)
        : [];

      return {
        id,
        name: typeof p.name === 'string' && p.name.trim() ? p.name : 'Contato',
        relationship: VALID_RELATIONSHIPS.includes(p.relationship as PersonRelationship)
          ? (p.relationship as PersonRelationship)
          : 'friends',
        birthday: typeof p.birthday === 'string' && p.birthday.trim() ? p.birthday.trim() : undefined,
        importantDates,
        giftIdeas: Array.isArray(p.giftIdeas)
          ? p.giftIdeas.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
          : [],
        lastContactDate:
          typeof p.lastContactDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastContactDate)
            ? p.lastContactDate
            : undefined,
        notes: typeof p.notes === 'string' ? p.notes : undefined,
      };
    });
}

function sanitizeEcosystemApps(raw: unknown): EcosystemApp[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
    .map((a, idx) => ({
      id: typeof a.id === 'string' && a.id ? a.id : `eco_migrated_${idx}`,
      name: typeof a.name === 'string' && a.name.trim() ? a.name.trim() : 'Sistema',
      url: typeof a.url === 'string' ? a.url.trim() : '',
      description:
        typeof a.description === 'string' && a.description.trim()
          ? a.description.trim()
          : undefined,
      color:
        typeof a.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(a.color.trim())
          ? a.color.trim()
          : '#8057E3',
      category: VALID_ECOSYSTEM_CATS.includes(a.category as EcosystemCategory)
        ? (a.category as EcosystemCategory)
        : 'other',
    }))
    .filter((a) => a.url.length > 0);
}

function sanitizeUserProfile(raw: unknown, fallbackUserName: string): UserProfile {
  const cleanFallback = fallbackUserName.trim();
  if (!raw || typeof raw !== 'object') {
    return createSeedUserProfile(cleanFallback);
  }
  const obj = raw as Record<string, unknown>;
  const rawAvatar = typeof obj.avatarDataUrl === 'string' ? obj.avatarDataUrl.trim() : '';
  const validAvatar =
    rawAvatar.startsWith('data:image/') && rawAvatar.length <= 450_000 ? rawAvatar : undefined;
  const rawColor = typeof obj.avatarColor === 'string' ? obj.avatarColor.trim() : '';
  const validColor = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawColor) ? rawColor : '#8057E3';

  const displayName =
    typeof obj.displayName === 'string' ? obj.displayName.trim() : cleanFallback;
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : displayName || DEFAULT_USER_PROFILE.name;

  return {
    name,
    displayName,
    role:
      typeof obj.role === 'string' ? obj.role.trim() : DEFAULT_USER_PROFILE.role,
    bio:
      typeof obj.bio === 'string' ? obj.bio.trim() : DEFAULT_USER_PROFILE.bio,
    avatarDataUrl: validAvatar,
    avatarColor: validColor,
    mantra: typeof obj.mantra === 'string' ? obj.mantra.trim() : DEFAULT_USER_PROFILE.mantra,
    location: typeof obj.location === 'string' ? obj.location.trim() : '',
  };
}

function sanitizeCustomPillars(
  raw: unknown
): Partial<Record<PillarId, PillarCustomization>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<PillarId, PillarCustomization>> = {};
  let hasAny = false;

  for (const pid of VALID_PILLARS) {
    const entry = obj[pid];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const label = typeof rec.label === 'string' ? rec.label.trim() : '';
    const shortLabel = typeof rec.shortLabel === 'string' ? rec.shortLabel.trim() : '';
    const hex =
      typeof rec.hex === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rec.hex.trim())
        ? rec.hex.trim()
        : '';
    if (label && shortLabel && hex) {
      out[pid] = { label, shortLabel, hex };
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

const VALID_WOL_PERIOD_KEYS: WheelOfLifePeriodKey[] = ['start', 'mid', 'end', 'custom'];

function sanitizeWheelOfLifeSnapshots(raw: unknown): WheelOfLifeSnapshot[] {
  if (!Array.isArray(raw)) return [];
  const out: WheelOfLifeSnapshot[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const year =
      typeof obj.year === 'number' && Number.isFinite(obj.year) && obj.year >= 2000 && obj.year <= 2100
        ? Math.round(obj.year)
        : new Date().getFullYear();
    const periodKey: WheelOfLifePeriodKey = VALID_WOL_PERIOD_KEYS.includes(
      obj.periodKey as WheelOfLifePeriodKey
    )
      ? (obj.periodKey as WheelOfLifePeriodKey)
      : 'custom';
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `wol_${year}_${periodKey}_${out.length}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim()
        : periodKey === 'start'
          ? 'Início do Ano'
          : periodKey === 'mid'
            ? 'Meio do Ano'
            : periodKey === 'end'
              ? 'Atual / Fim do Ano'
              : 'Snapshot';

    const rawScores = (obj.scores && typeof obj.scores === 'object'
      ? obj.scores
      : {}) as Record<string, unknown>;
    const scores: WheelOfLifeScores = { ...DEFAULT_WHEEL_OF_LIFE_SCORES };
    for (const area of WHEEL_OF_LIFE_AREAS) {
      const val = rawScores[area.id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        scores[area.id] = Math.max(0, Math.min(10, Math.round(val)));
      }
    }

    const nowIso = new Date().toISOString();
    out.push({
      id,
      year,
      periodKey,
      label,
      scores,
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt : nowIso,
      updatedAt:
        typeof obj.updatedAt === 'string' && obj.updatedAt.trim() ? obj.updatedAt : nowIso,
    });
  }

  return out;
}

const VALID_ACTIVITY_PILLARS: ActivityTrackerPillar[] = [
  'Produtividade',
  'Visão',
  'Autocuidado',
  'Estilo de Vida',
];
const VALID_ACTIVITY_GOAL_PERIODS: ActivityGoalPeriod[] = ['week', 'month', 'year'];

function sanitizeActivityTrackers(raw: unknown): ActivityTracker[] {
  if (!Array.isArray(raw)) return [];
  const nowIso = new Date().toISOString();
  const seen = new Set<string>();
  const out: ActivityTracker[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ActivityTracker>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    if (!title) continue;

    const id =
      typeof obj.id === 'string' && obj.id.trim() && !seen.has(obj.id.trim())
        ? obj.id.trim()
        : `act_${i}_${Date.now()}`;
    seen.add(id);

    const pillar: ActivityTrackerPillar = VALID_ACTIVITY_PILLARS.includes(
      obj.pillar as ActivityTrackerPillar
    )
      ? (obj.pillar as ActivityTrackerPillar)
      : 'Estilo de Vida';

    const icon =
      typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim() : 'sparkles';

    const rawGoalCount = obj.goalCount;
    const goalCount =
      typeof rawGoalCount === 'number' && Number.isFinite(rawGoalCount) && rawGoalCount >= 1
        ? Math.min(9999, Math.round(rawGoalCount))
        : null;

    const goalPeriod: ActivityGoalPeriod | null =
      goalCount !== null &&
      VALID_ACTIVITY_GOAL_PERIODS.includes(obj.goalPeriod as ActivityGoalPeriod)
        ? (obj.goalPeriod as ActivityGoalPeriod)
        : null;

    out.push({
      id,
      title,
      pillar,
      icon,
      goalCount: goalPeriod ? goalCount : null,
      goalPeriod,
      archived: Boolean(obj.archived),
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt : nowIso,
    });
  }

  return out;
}

function sanitizeActivityLogs(raw: unknown, validTrackerIds?: Set<string>): ActivityLog[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ActivityLog[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ActivityLog>;
    const trackerId = typeof obj.trackerId === 'string' ? obj.trackerId.trim() : '';
    if (!trackerId) continue;
    if (validTrackerIds && validTrackerIds.size > 0 && !validTrackerIds.has(trackerId)) {
      continue;
    }

    const rawLoggedAt = typeof obj.loggedAt === 'string' ? obj.loggedAt.trim() : '';
    const loggedAt = /^\d{4}-\d{2}-\d{2}/.test(rawLoggedAt)
      ? rawLoggedAt
      : getTodayDateKey();

    const id =
      typeof obj.id === 'string' && obj.id.trim() && !seen.has(obj.id.trim())
        ? obj.id.trim()
        : `actlog_${i}_${Date.now()}`;
    seen.add(id);

    const rawDuration = obj.durationMinutes;
    const durationMinutes =
      typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0
        ? Math.min(1440, Math.round(rawDuration))
        : null;

    const note =
      typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : null;

    out.push({
      id,
      trackerId,
      loggedAt,
      durationMinutes,
      note,
    });
  }

  return out;
}

function sanitizeFocusSessions(raw: unknown): FocusSessionLog[] {
  if (!Array.isArray(raw)) return [];
  const validPillars: PillarId[] = ['focus', 'school', 'dev', 'academic', 'personal'];
  const validModes: FocusTimerMode[] = ['15', '25', '50', 'custom', 'free'];
  const validMacroPillars = ['productivity', 'vision', 'selfcare', 'lifestyle'] as const;
  const out: FocusSessionLog[] = [];
  const nowIso = new Date().toISOString();

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<FocusSessionLog>;
    const date =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)
        ? obj.date
        : getTodayDateKey();
    const mode: FocusTimerMode = validModes.includes(obj.mode as FocusTimerMode)
      ? (obj.mode as FocusTimerMode)
      : '25';
    const durationSeconds =
      typeof obj.durationSeconds === 'number' &&
      Number.isFinite(obj.durationSeconds) &&
      obj.durationSeconds >= 60
        ? Math.round(obj.durationSeconds)
        : typeof obj.durationMinutes === 'number' &&
            Number.isFinite(obj.durationMinutes) &&
            obj.durationMinutes >= 1
          ? Math.round(obj.durationMinutes) * 60
          : 0;
    if (durationSeconds < 60) continue;
    const durationMinutes =
      typeof obj.durationMinutes === 'number' &&
      Number.isFinite(obj.durationMinutes) &&
      obj.durationMinutes >= 1
        ? Math.round(obj.durationMinutes)
        : Math.max(1, Math.round(durationSeconds / 60));
    const pillarId: PillarId = validPillars.includes(obj.pillarId as PillarId)
      ? (obj.pillarId as PillarId)
      : 'focus';
    const taskId =
      typeof obj.taskId === 'string' && obj.taskId.trim() ? obj.taskId.trim() : undefined;
    const taskTitle =
      typeof obj.taskTitle === 'string' && obj.taskTitle.trim() ? obj.taskTitle.trim() : undefined;
    const customTitle =
      typeof obj.customTitle === 'string' && obj.customTitle.trim()
        ? obj.customTitle.trim()
        : undefined;
    const macroPillar = validMacroPillars.includes(
      obj.macroPillar as (typeof validMacroPillars)[number]
    )
      ? obj.macroPillar
      : undefined;

    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `focus_${i}_${Date.now()}`,
      date,
      mode,
      durationSeconds,
      durationMinutes,
      ...(taskId ? { taskId } : {}),
      ...(taskTitle ? { taskTitle } : {}),
      ...(customTitle ? { customTitle } : {}),
      ...(macroPillar ? { macroPillar } : {}),
      pillarId,
      startedAt:
        typeof obj.startedAt === 'string' && obj.startedAt.trim() ? obj.startedAt : nowIso,
      completedAt:
        typeof obj.completedAt === 'string' && obj.completedAt.trim() ? obj.completedAt : nowIso,
    });
  }

  return out;
}

function migrateLegacyState(parsed: Partial<PlannerState>, isLocalLoad: boolean): PlannerState {
  const hasGoalsField = Array.isArray(parsed.goals);
  const hasHabitsField = Array.isArray(parsed.habits);
  const hasRoutineFlowsField = Array.isArray(parsed.routineFlows);
  const hasNotesField = Array.isArray(parsed.notes);
  const hasWishlistField = Array.isArray(parsed.wishlist);
  const hasYearMilestonesField = Array.isArray(parsed.yearMilestones);
  const hasYearReflectionsField = Boolean(
    parsed.yearReflections && typeof parsed.yearReflections === 'object'
  );
  const hasChallengesField = Array.isArray(parsed.challenges);
  const hasWorkoutPlanField = Array.isArray(parsed.workoutPlan);
  const hasWorkoutLogsField = Array.isArray(parsed.workoutLogs);
  const hasMealPlanField = Array.isArray(parsed.mealPlan);
  const hasLearningItemsField = Array.isArray(parsed.learningItems);
  const hasTripsField = Array.isArray(parsed.trips);
  const hasHomeMaintenancesField = Array.isArray(parsed.homeMaintenances);
  const hasPeopleField = Array.isArray(parsed.people);
  const hasEcosystemAppsField = Array.isArray(parsed.ecosystemApps);

  const legacyRoutines: Routine[] = Array.isArray(parsed.routines) ? parsed.routines : [];
  let goals: Goal[] = hasGoalsField ? sanitizeGoals(parsed.goals) : [];
  let projects: Project[] = Array.isArray(parsed.projects) ? [...parsed.projects] : [];

  // Convert legacy routines into habits automatically if habits field did not exist
  let habits: Habit[] = hasHabitsField
    ? sanitizeHabits(parsed.habits)
    : legacyRoutines.length > 0
      ? convertLegacyRoutinesToHabits(legacyRoutines)
      : [];

  let routineFlows: RoutineFlow[] = hasRoutineFlowsField
    ? sanitizeRoutineFlows(parsed.routineFlows)
    : [];
  let notes: NoteItem[] = hasNotesField ? sanitizeNotes(parsed.notes) : [];
  let wishlist: WishlistItem[] = hasWishlistField ? sanitizeWishlist(parsed.wishlist) : [];
  let yearMilestones: YearMilestone[] = hasYearMilestonesField
    ? sanitizeYearMilestones(parsed.yearMilestones)
    : [];
  let yearReflections: Record<number, YearReflection> = hasYearReflectionsField
    ? sanitizeYearReflections(parsed.yearReflections)
    : {};
  let challenges: Challenge[] = hasChallengesField ? sanitizeChallenges(parsed.challenges) : [];
  let workoutPlan: WorkoutDay[] = hasWorkoutPlanField
    ? sanitizeWorkoutPlan(parsed.workoutPlan)
    : createEmptyWorkoutPlan();
  const workoutLogs: WorkoutLog[] = hasWorkoutLogsField
    ? sanitizeWorkoutLogs(parsed.workoutLogs)
    : [];
  let mealPlan: MealDay[] = hasMealPlanField
    ? sanitizeMealPlan(parsed.mealPlan)
    : createEmptyMealPlan();
  let learningItems: LearningItem[] = hasLearningItemsField
    ? sanitizeLearningItems(parsed.learningItems)
    : [];
  let trips: Trip[] = hasTripsField ? sanitizeTrips(parsed.trips) : [];
  let homeMaintenances: HomeMaintenance[] = hasHomeMaintenancesField
    ? sanitizeHomeMaintenances(parsed.homeMaintenances)
    : [];
  let people: PersonEntry[] = hasPeopleField ? sanitizePeople(parsed.people) : [];
  let ecosystemApps: EcosystemApp[] = hasEcosystemAppsField
    ? sanitizeEcosystemApps(parsed.ecosystemApps)
    : [];

  // Smooth one-time upgrade for existing localStorage users on v1-v4 so Wave 1, 2 & 3 modules open ready to explore
  if (isLocalLoad) {
    const hasSeedProjects = projects.some((p) =>
      ['proj_finflow', 'proj_doutorado', 'proj_matematica'].includes(p.id)
    );

    if (!hasGoalsField && hasSeedProjects) {
      goals = createSeedGoals();
      const seedLinkMap: Record<string, string> = {
        proj_finflow: 'goal_saas',
        proj_supabase_sync: 'goal_saas',
        proj_doutorado: 'goal_doutorado',
        proj_matematica: 'goal_letivo',
        proj_mini_curso: 'goal_letivo',
        proj_reforma_escritorio: 'goal_escritorio',
      };
      projects = projects.map((p) =>
        !p.goalId && seedLinkMap[p.id] ? { ...p, goalId: seedLinkMap[p.id] } : p
      );
    } else if (hasGoalsField && (parsed.version ?? 1) < 3) {
      // Populate default milestones on existing v2 seed goals if they have none yet
      const seedGoalsMap = new Map(createSeedGoals().map((g) => [g.id, g.milestones]));
      goals = goals.map((g) =>
        g.milestones.length === 0 && seedGoalsMap.has(g.id)
          ? { ...g, milestones: seedGoalsMap.get(g.id)! }
          : g
      );
    }

    if (!hasHabitsField && habits.length === 0 && hasSeedProjects) {
      habits = createSeedHabits();
    }
    if (!hasRoutineFlowsField) {
      routineFlows = createSeedRoutineFlows();
    }
    if (!hasNotesField) {
      notes = createSeedNotes();
    }
    if (!hasYearMilestonesField) {
      yearMilestones = createSeedYearMilestones();
    }
    if (!hasYearReflectionsField) {
      yearReflections = createSeedYearReflections();
    }
    if (!hasWishlistField) {
      wishlist = createSeedWishlist();
    }
    if (!hasChallengesField) {
      challenges = createSeedChallenges();
    }
    if (!hasWorkoutPlanField) {
      workoutPlan = createSeedWorkoutPlan();
    }
    if (!hasMealPlanField) {
      mealPlan = createSeedMealPlan();
    }
    if (!hasLearningItemsField) {
      learningItems = createSeedLearningItems();
    }
    if (!hasTripsField) {
      trips = createSeedTrips();
    }
    if (!hasHomeMaintenancesField) {
      homeMaintenances = createSeedHomeMaintenances();
    }
    if (!hasPeopleField) {
      people = createSeedPeople();
    }
    if (!hasEcosystemAppsField) {
      ecosystemApps = createSeedEcosystemApps();
    }
  }

  const rawSettings: Partial<AppSettings> =
    parsed.settings ??
    ((parsed as Record<string, unknown>).appSettings as Partial<AppSettings> | undefined) ??
    {};

  const isLegacyLocalUpgrade =
    isLocalLoad && (typeof parsed.version !== 'number' || parsed.version < 6);
  const resolvedTheme: 'light' | 'dark' = isLegacyLocalUpgrade
    ? 'dark'
    : rawSettings.theme === 'light'
      ? 'light'
      : 'dark';
  const resolvedColorTheme: ColorThemeId = isLegacyLocalUpgrade
    ? 'obsidian'
    : VALID_COLOR_THEMES.includes(rawSettings.colorTheme as ColorThemeId)
      ? (rawSettings.colorTheme as ColorThemeId)
      : 'obsidian';
  const resolvedAccent: 'purple' | 'lime' | 'amber' =
    rawSettings.accent === 'lime' || rawSettings.accent === 'amber'
      ? rawSettings.accent
      : 'purple';

  const resolvedDensity: UiDensity =
    rawSettings.density === 'compact' ? 'compact' : 'comfortable';
  const resolvedDefaultFocus: FocusDurationDefault =
    rawSettings.defaultFocusMinutes === 15 ||
    rawSettings.defaultFocusMinutes === 25 ||
    rawSettings.defaultFocusMinutes === 50
      ? rawSettings.defaultFocusMinutes
      : 25;
  const resolvedShutdownTime =
    typeof rawSettings.shutdownTime === 'string' && /^\d{2}:\d{2}$/.test(rawSettings.shutdownTime)
      ? rawSettings.shutdownTime
      : '18:00';
  const resolvedRoutineResetTime =
    typeof rawSettings.routineResetTime === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(rawSettings.routineResetTime)
      ? rawSettings.routineResetTime
      : '03:00';
  const resolvedWeekStart: WeekStartDay =
    rawSettings.weekStartsOn === 'sunday' ? 'sunday' : 'monday';

  const fallbackUserName = typeof rawSettings.userName === 'string' ? rawSettings.userName : '';
  const userProfile = sanitizeUserProfile(parsed.userProfile, fallbackUserName);
  const resolvedUserName = userProfile.displayName || fallbackUserName;

  return {
    version: 8,
    userProfile,
    settings: {
      appName: rawSettings.appName ?? 'NexusPlanner',
      userName: resolvedUserName,
      theme: resolvedTheme,
      colorTheme: resolvedColorTheme,
      accent: resolvedAccent,
      density: resolvedDensity,
      shoppingListUrl:
        typeof rawSettings.shoppingListUrl === 'string' ? rawSettings.shoppingListUrl : '',
      readingAppUrl:
        typeof rawSettings.readingAppUrl === 'string' ? rawSettings.readingAppUrl : '',
      dailyCapacityMinutes:
        typeof rawSettings.dailyCapacityMinutes === 'number' &&
        Number.isFinite(rawSettings.dailyCapacityMinutes) &&
        rawSettings.dailyCapacityMinutes >= 30
          ? Math.round(rawSettings.dailyCapacityMinutes)
          : 240,
      defaultFocusMinutes: resolvedDefaultFocus,
      shutdownTime: resolvedShutdownTime,
      routineResetTime: resolvedRoutineResetTime,
      weekStartsOn: resolvedWeekStart,
      notificationsEnabled: Boolean(rawSettings.notificationsEnabled),
      pomodoroSoundEnabled:
        typeof rawSettings.pomodoroSoundEnabled === 'boolean'
          ? rawSettings.pomodoroSoundEnabled
          : true,
      lastBackupAt:
        typeof rawSettings.lastBackupAt === 'string' && rawSettings.lastBackupAt.trim()
          ? rawSettings.lastBackupAt
          : undefined,
      customPillars: sanitizeCustomPillars(rawSettings.customPillars),
    },
    tasks: sanitizeTasks(parsed.tasks),
    timeBlocks: sanitizeTimeBlocks(parsed.timeBlocks),
    holidays: Array.isArray(parsed.holidays)
      ? sanitizeHolidays(parsed.holidays)
      : createInitialBrazilianHolidays(),
    vacation_periods: sanitizeVacationPeriods(
      parsed.vacation_periods ?? (parsed as Record<string, unknown>).vacationPeriods
    ),
    routines: legacyRoutines,
    habits,
    routineFlows,
    notes,
    projects,
    goals,
    yearMilestones,
    yearReflections,
    wheelOfLifeSnapshots: Array.isArray(parsed.wheelOfLifeSnapshots)
      ? sanitizeWheelOfLifeSnapshots(parsed.wheelOfLifeSnapshots)
      : isLocalLoad
        ? createSeedWheelOfLifeSnapshots()
        : [],
    wishlist,
    challenges,
    workoutPlan,
    workoutLogs,
    mealPlan,
    learningItems,
    trips,
    homeMaintenances,
    people,
    ecosystemApps,
    inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
    weeklyReview: parsed.weeklyReview ?? {
      step1InboxZero: false,
      step2PendingTasks: false,
      step3AuditProjects: false,
      step4NextWeekPlan: false,
    },
    dailyWellbeing: sanitizeDailyWellbeing(parsed.dailyWellbeing),
    focusSessions: sanitizeFocusSessions(parsed.focusSessions),
    ...(() => {
      const trackers = sanitizeActivityTrackers(
        parsed.activity_trackers ?? (parsed as Record<string, unknown>).activityTrackers
      );
      const validIds = new Set(trackers.map((t) => t.id));
      const logs = sanitizeActivityLogs(
        parsed.activity_logs ?? (parsed as Record<string, unknown>).activityLogs,
        trackers.length > 0 ? validIds : undefined
      );
      return {
        activity_trackers: trackers,
        activity_logs: logs,
      };
    })(),
    updatedAt: parsed.updatedAt ?? new Date().toISOString(),
  };
}

export class LocalStoragePlannerRepository implements PlannerRepository {
  load(): PlannerState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState('dark', 'obsidian');
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (isValidPlannerStateShape(parsed)) {
        return migrateLegacyState(parsed, true);
      }
      const fallback = createSeedState('dark', 'obsidian');
      this.save(fallback);
      return fallback;
    } catch {
      const fallback = createSeedState('dark', 'obsidian');
      this.save(fallback);
      return fallback;
    }
  }

  save(state: PlannerState): void {
    try {
      const payload: PlannerState = {
        ...state,
        version: 8,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  resetToSeed(theme?: 'light' | 'dark', colorTheme?: ColorThemeId): PlannerState {
    const seed = createSeedState(theme ?? 'dark', colorTheme ?? 'obsidian');
    this.save(seed);
    return seed;
  }

  clearAllData(theme?: 'light' | 'dark', colorTheme?: ColorThemeId): PlannerState {
    const clean = createEmptyCleanState(theme ?? 'dark', colorTheme ?? 'obsidian');
    this.save(clean);
    return clean;
  }

  exportJson(state: PlannerState): string {
    return JSON.stringify(
      {
        ...state,
        appSettings: state.settings,
        version: 8,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  parseImportedJson(rawJson: string): PlannerState {
    const parsed = JSON.parse(rawJson);
    if (!isValidPlannerStateShape(parsed)) {
      throw new Error('Arquivo JSON inválido ou incompatível com o formato do NexusPlanner.');
    }
    return {
      ...migrateLegacyState(parsed, false),
      updatedAt: new Date().toISOString(),
    };
  }
}

export const plannerRepository: PlannerRepository = new LocalStoragePlannerRepository();
