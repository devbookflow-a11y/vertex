import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  ActiveFocusTimerState,
  ActiveWorkoutSession,
  ActivityGoalPeriod,
  ActivityLog,
  ActivityTracker,
  ActivityTrackerPillar,
  COLOR_THEMES,
  Challenge,
  ColorThemeId,
  CustomRecurrenceRule,
  DailyWellbeing,
  DAYS_OF_WEEK,
  DEFAULT_WATER_GOAL_ML,
  DEFAULT_WATER_STEP_ML,
  DayOfWeekIndex,
  EcosystemApp,
  EcosystemCategory,
  EffortLevel,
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
  HomeMaintenanceStatus,
  HomeMaintenanceType,
  ImpactLevel,
  InboxItem,
  LearningItem,
  LearningItemType,
  LearningStatus,
  MealDay,
  NoteItem,
  PersonEntry,
  PersonImportantDate,
  PersonRelationship,
  PILLARS,
  PillarCustomization,
  PillarId,
  PlannerState,
  PlanningView,
  Project,
  ProjectStatus,
  ReviewSectionId,
  Routine,
  RoutineFlow,
  RoutineStep,
  RoutineTimeOfDay,
  TabId,
  Task,
  TaskItemType,
  TaskRecurrence,
  TaskSubtask,
  TimeBlock,
  TimeBlockType,
  Trip,
  TripItineraryDay,
  TripLink,
  TripPackingItem,
  TripStatus,
  UserProfile,
  VacationPeriod,
  VacationPeriodType,
  VertexAccentId,
  WEEK_DAYS_MON_FIRST,
  WeeklyReviewProgress,
  WheelOfLifeMacroPillar,
  WheelOfLifePeriodKey,
  WheelOfLifeScores,
  WheelOfLifeSnapshot,
  WishlistCategory,
  WishlistItem,
  WishlistPriority,
  WorkoutDay,
  WorkoutEffortLevel,
  WorkoutLog,
  YearMilestone,
  YearReflection,
  addDaysToDateKey,
  createBrazilianHolidaysForYear,
  createEmptyMealPlan,
  formatDateKeyShortPT,
  generateId,
  getChallengeDayList,
  getHomeMaintenanceType,
  getHomeMaintenanceUrgency,
  getLocalIsoDateTimeNow,
  getLogicalDayKey,
  getLogicalWeekKey,
  getTodayDateKey,
  getTodayDayOfWeek,
  isRecurringTask,
  isTaskTop3ForDate,
  normalizeRoutineResetTime,
  normalizeTimeString,
  parseDateKey,
} from '../types/planner';
import { plannerRepository } from '../services/storageService';
import { useAuth } from './AuthContext';
import {
  WorkspaceSyncStatus,
  fetchRemoteWorkspace,
  upsertRemoteWorkspace,
} from '../services/workspaceSyncService';
import {
  createFocusedWorkoutSession,
  getSessionElapsedMs,
  getSessionProgress,
  loadActiveWorkoutSession,
  saveActiveWorkoutSession,
} from '../utils/workoutSession';
import {
  createIdleFocusTimerState,
  getMacroPillarMeta,
  isFocusTimerActive,
  loadActiveFocusTimerState,
  saveActiveFocusTimerState,
} from '../utils/focusTimerSession';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'success' | 'warning' | 'error';
}

interface PlannerContextValue {
  state: PlannerState;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  planningView: PlanningView;
  setPlanningView: (view: PlanningView) => void;
  reviewSection: ReviewSectionId;
  setReviewSection: (section: ReviewSectionId) => void;
  openReviewSection: (section: ReviewSectionId) => void;
  mobileHubOpen: boolean;
  setMobileHubOpen: (open: boolean) => void;
  navigateTo: (tab: TabId, subView?: PlanningView) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Settings, Theme, Profile & Pillars
  toggleTheme: () => void;
  setColorTheme: (colorTheme: ColorThemeId) => void;
  setAccent: (accent: VertexAccentId) => void;
  updateSettings: (partial: Partial<PlannerState['settings']>) => void;
  updateUserProfile: (partial: Partial<UserProfile>) => void;
  updateCustomPillar: (pillarId: PillarId, patch: Partial<PillarCustomization>) => void;
  resetCustomPillars: () => void;
  updateDailyWellbeing: (dateKey: string, patch: Partial<DailyWellbeing>) => void;

  // Tasks & Top 3 (WIP Limit = 3)
  top3Slots: (Task | null)[];
  addTask: (input: {
    title: string;
    pillar: PillarId;
    itemType?: TaskItemType;
    durationMinutes: number;
    plannedDay: number | null;
    dueDate?: string;
    startTime?: string;
    recurrence?: TaskRecurrence;
    recurrenceRule?: CustomRecurrenceRule;
    impact?: ImpactLevel;
    effort?: EffortLevel;
    externalUrl?: string;
    projectId?: string;
    subtasks?: TaskSubtask[];
    isTodayTop3?: boolean;
    plannedTop3Date?: string;
    preferredSlot?: number;
  }) => { ok: boolean; reason?: string; task?: Task };
  updateTask: (taskId: string, patch: Partial<Task>) => void;
  duplicateTask: (taskId: string) => void;
  toggleTaskCompleted: (taskId: string, dateKey?: string) => void;
  toggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  addTaskFocusMinutes: (taskId: string, minutes: number) => void;
  addFocusSession: (input: {
    date: string;
    mode: FocusTimerMode;
    durationSeconds: number;
    taskId?: string;
    taskTitle?: string;
    customTitle?: string;
    macroPillar?: WheelOfLifeMacroPillar;
    pillarId: PillarId;
    startedAt: string;
    completedAt: string;
  }) => FocusSessionLog | null;
  deleteFocusSession: (sessionId: string) => void;
  deferTaskToTomorrow: (taskId: string) => void;
  deferTaskToWeek: (taskId: string) => void;
  toggleTomorrowTop3Task: (taskId: string) => { ok: boolean; reason?: string };
  completeShutdownDay: () => void;
  deleteTask: (taskId: string) => void;
  archiveTask: (taskId: string) => void;
  promoteTaskToToday: (taskId: string, preferredSlot?: number) => { ok: boolean; reason?: string };
  removeTaskFromToday: (taskId: string) => void;
  promoteProjectNextActionToToday: (
    projectId: string,
    preferredSlot?: number
  ) => { ok: boolean; reason?: string };

  // Time Blocks
  addTimeBlock: (input: {
    startTime: string;
    endTime: string;
    title: string;
    type: TimeBlockType;
    pillar: PillarId;
    daysOfWeek?: number[];
    startDate?: string;
    endDate?: string;
    skipOnHolidays?: boolean;
  }) => void;
  updateTimeBlock: (id: string, patch: Partial<TimeBlock>) => void;
  toggleTimeBlockToday: (id: string) => void;
  duplicateTimeBlock: (id: string) => void;
  deleteTimeBlock: (id: string) => void;
  moveTimeBlock: (id: string, direction: 'up' | 'down') => void;

  // Holidays & Recesses
  addHoliday: (input: {
    name: string;
    date: string;
    type: HolidayType;
    isRecurringYearly: boolean;
    enabled?: boolean;
    hideFixedBlocks?: boolean;
  }) => void;
  updateHoliday: (id: string, patch: Partial<Holiday>) => void;
  toggleHolidayEnabled: (id: string) => void;
  deleteHoliday: (id: string) => void;
  restoreDefaultHolidays: (year?: number) => void;

  // Vacation & Pause Periods (Modo Pausa)
  addVacationPeriod: (input: {
    title: string;
    startDate: string;
    endDate: string;
    type: VacationPeriodType;
    pauseFixedBlocks?: boolean;
    pauseRecurringTasks?: boolean;
    freezeStreaks?: boolean;
    hideBurnoutAlerts?: boolean;
  }) => void;
  updateVacationPeriod: (id: string, patch: Partial<VacationPeriod>) => void;
  deleteVacationPeriod: (id: string) => void;
  endVacationPeriodToday: (id: string) => void;

  // Activity Frequency Trackers & Quick Logs
  addActivityTracker: (input: {
    title: string;
    pillar: ActivityTrackerPillar;
    icon: string;
    goalCount?: number | null;
    goalPeriod?: ActivityGoalPeriod | null;
  }) => ActivityTracker | null;
  updateActivityTracker: (id: string, patch: Partial<ActivityTracker>) => void;
  toggleArchiveActivityTracker: (id: string) => void;
  deleteActivityTracker: (id: string) => void;
  logActivity: (input: {
    trackerId: string;
    loggedAt?: string;
    durationMinutes?: number | null;
    note?: string | null;
  }) => ActivityLog | null;
  deleteActivityLog: (logId: string) => void;

  // Habits (Consistency & Streaks)
  toggleHabitDate: (habitId: string, dateKey?: string) => void;
  addHabit: (input: {
    title: string;
    pillarId: PillarId;
    frequency: HabitFrequency;
    customDays?: number[];
    targetStreak?: number;
    externalUrl?: string;
  }) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;

  // Routine Flows (Sequential Checklists)
  addRoutineFlow: (input: {
    title: string;
    timeOfDay: RoutineTimeOfDay;
    pillarId: PillarId;
    steps: { text: string }[];
    daysOfWeek?: number[];
    externalUrl?: string;
  }) => void;
  updateRoutineFlow: (id: string, patch: Partial<RoutineFlow>) => void;
  deleteRoutineFlow: (id: string) => void;
  toggleRoutineStep: (flowId: string, stepId: string) => void;
  resetRoutineFlow: (flowId: string) => void;

  // Legacy Routines compatibility helpers
  toggleRoutineToday: (routineId: string) => void;
  addRoutine: (input: {
    title: string;
    pillar: PillarId;
    daysOfWeek: number[];
    externalUrl?: string;
  }) => void;
  updateRoutine: (id: string, patch: Partial<Routine>) => void;
  deleteRoutine: (id: string) => void;

  // Projects (Focus WIP Limit = 3)
  focusProjectsCount: number;
  addProject: (input: {
    title: string;
    pillar: PillarId;
    status: ProjectStatus;
    progress: number;
    nextAction: string;
    nextActionDuration?: number;
    externalUrl?: string;
    goalId?: string;
  }) => { ok: boolean; reason?: string };
  updateProject: (id: string, patch: Partial<Project>) => { ok: boolean; reason?: string };
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;
  moveProjectToInbox: (id: string) => void;
  swapProjectIntoFocus: (incomingId: string, outgoingId: string) => void;

  // Strategic Goals & Milestones
  addGoal: (input: {
    title: string;
    pillarId: PillarId;
    year: number;
    quarter: GoalQuarter;
    targetDate?: string;
    milestones?: GoalMilestone[];
    status?: GoalStatus;
  }) => { ok: boolean; reason?: string; goal?: Goal };
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  duplicateGoal: (id: string) => void;
  deleteGoal: (id: string) => void;
  toggleGoalMilestone: (goalId: string, milestoneId: string) => void;
  addGoalMilestone: (goalId: string, title: string) => void;
  deleteGoalMilestone: (goalId: string, milestoneId: string) => void;

  // Your Year (Key Milestones & Reflections)
  addYearMilestone: (input: {
    title: string;
    date: string;
    pillarId: PillarId;
    notes?: string;
  }) => void;
  updateYearMilestone: (id: string, patch: Partial<YearMilestone>) => void;
  deleteYearMilestone: (id: string) => void;
  updateYearReflection: (year: number, patch: Partial<Omit<YearReflection, 'year'>>) => void;
  upsertWheelOfLifeSnapshot: (
    snapshot: {
      id?: string;
      year: number;
      periodKey: WheelOfLifePeriodKey;
      label: string;
      scores: WheelOfLifeScores;
    },
    options?: { silent?: boolean; toastMessage?: string }
  ) => WheelOfLifeSnapshot;
  deleteWheelOfLifeSnapshot: (id: string) => void;

  // Notes & Structured Notebook
  addNote: (input: {
    title: string;
    content: string;
    pillarId: PillarId | null;
    tags?: string[];
    pinned?: boolean;
  }) => NoteItem;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  toggleNotePin: (id: string) => void;

  // Wishlist
  addWishlistItem: (input: {
    title: string;
    category: WishlistCategory;
    priority: WishlistPriority;
    estimatedPrice?: number;
    url?: string;
    notes?: string;
  }) => void;
  updateWishlistItem: (id: string, patch: Partial<WishlistItem>) => void;
  deleteWishlistItem: (id: string) => void;
  toggleWishlistAcquired: (id: string) => void;

  // Wave 2: Autocuidado — Desafios
  addChallenge: (input: {
    title: string;
    durationDays: number;
    startDate: string;
    pillarId?: PillarId;
  }) => void;
  updateChallenge: (id: string, patch: Partial<Challenge>) => void;
  deleteChallenge: (id: string) => void;
  toggleChallengeDate: (id: string, dateKey?: string) => void;

  // Wave 2: Autocuidado — Treinos
  updateWorkoutDay: (
    dayOfWeek: DayOfWeekIndex,
    patch: Partial<Omit<WorkoutDay, 'dayOfWeek'>>
  ) => void;
  toggleWorkoutExercise: (dayOfWeek: DayOfWeekIndex, exerciseId: string) => void;
  updateWorkoutExerciseImage: (
    dayOfWeek: DayOfWeekIndex,
    exerciseId: string,
    imageUrl?: string
  ) => void;
  toggleWorkoutDayCompleted: (dayOfWeek: DayOfWeekIndex, dateKey?: string) => void;
  addWorkoutLog: (input: Omit<WorkoutLog, 'id'>) => WorkoutLog;
  deleteWorkoutLog: (id: string) => void;
  activeWorkoutSession: ActiveWorkoutSession | null;
  workoutPlayerOpen: boolean;
  startFocusedWorkout: (dayOfWeek: DayOfWeekIndex) => void;
  resumeFocusedWorkout: () => void;
  minimizeFocusedWorkout: () => void;
  updateActiveWorkoutSession: (
    updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession
  ) => void;
  discardFocusedWorkout: () => void;
  completeFocusedWorkout: (summary: {
    effortLevel: WorkoutEffortLevel;
    notes?: string;
  }) => void;

  // Wave 2: Autocuidado — Refeições
  updateMealDay: (
    dayOfWeek: DayOfWeekIndex,
    patch: Partial<Omit<MealDay, 'dayOfWeek'>>
  ) => void;
  copyMealDayTo: (sourceDow: DayOfWeekIndex, targetDows: DayOfWeekIndex[]) => void;
  duplicateMealPlanToNote: () => void;
  clearMealPlan: () => void;

  // Wave 3: Estilo de Vida — Aprendizado
  addLearningItem: (input: {
    title: string;
    type: LearningItemType;
    pillarId: PillarId;
    status: LearningStatus;
    progressPercent: number;
    nextAction: string;
    externalUrl?: string;
  }) => void;
  updateLearningItem: (id: string, patch: Partial<LearningItem>) => void;
  deleteLearningItem: (id: string) => void;
  promoteLearningNextActionToToday: (id: string) => { ok: boolean; reason?: string };

  // Wave 3: Estilo de Vida — Viagens
  addTrip: (input: {
    destination: string;
    startDate: string;
    endDate: string;
    status: TripStatus;
    itinerary?: TripItineraryDay[];
    packingList?: TripPackingItem[];
    links?: TripLink[];
  }) => Trip;
  updateTrip: (id: string, patch: Partial<Trip>) => void;
  deleteTrip: (id: string) => void;
  toggleTripPackingItem: (tripId: string, itemId: string) => void;
  resetTripPackingList: (tripId: string) => void;

  // Wave 3: Estilo de Vida — Casa
  addHomeMaintenance: (input: {
    title: string;
    area: HomeArea;
    type?: HomeMaintenanceType;
    frequencyDays?: number;
    lastDoneDate?: string;
    nextDueDate?: string;
    status?: HomeMaintenanceStatus;
    cost?: number;
    notes?: string;
    externalUrl?: string;
  }) => void;
  updateHomeMaintenance: (id: string, patch: Partial<HomeMaintenance>) => void;
  deleteHomeMaintenance: (id: string) => void;
  logHomeMaintenanceToday: (id: string) => void;

  // Wave 3: Estilo de Vida — Pessoas
  addPerson: (input: {
    name: string;
    relationship: PersonRelationship;
    birthday?: string;
    importantDates?: PersonImportantDate[];
    giftIdeas?: string[];
    lastContactDate?: string;
    notes?: string;
  }) => void;
  updatePerson: (id: string, patch: Partial<PersonEntry>) => void;
  deletePerson: (id: string) => void;
  markPersonContactToday: (id: string) => void;
  addPersonGiftIdea: (id: string, idea: string) => void;
  removePersonGiftIdea: (id: string, ideaIndex: number) => void;
  promoteGiftIdeaToWishlist: (personId: string, idea: string) => void;

  // Phase 2: Ecosystem Dock Apps
  addEcosystemApp: (input: {
    name: string;
    url: string;
    description?: string;
    color: string;
    category: EcosystemCategory;
  }) => void;
  updateEcosystemApp: (id: string, patch: Partial<Omit<EcosystemApp, 'id'>>) => void;
  deleteEcosystemApp: (id: string) => void;

  // Quick Capture, Focus Mode, Command Palette, Shutdown Ritual & Phase 2 Modal states
  quickCaptureOpen: boolean;
  setQuickCaptureOpen: (open: boolean) => void;
  newTaskModalOpen: boolean;
  setNewTaskModalOpen: (open: boolean) => void;
  focusTaskId: string | null;
  focusModalOpen: boolean;
  focusLaunchSource: 'task' | 'launcher';
  activeFocusTimer: ActiveFocusTimerState;
  setActiveFocusTimer: React.Dispatch<React.SetStateAction<ActiveFocusTimerState>>;
  openFocusMode: (taskId?: string, options?: { dateKey?: string }) => void;
  closeFocusMode: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  shutdownOpen: boolean;
  setShutdownOpen: (open: boolean) => void;
  ecosystemManagerOpen: boolean;
  setEcosystemManagerOpen: (open: boolean) => void;
  icsExportOpen: boolean;
  setIcsExportOpen: (open: boolean) => void;
  holidaysManagerOpen: boolean;
  setHolidaysManagerOpen: (open: boolean) => void;
  vacationModalOpen: boolean;
  editingVacationPeriod: VacationPeriod | null;
  openVacationModal: (period?: VacationPeriod | null) => void;
  closeVacationModal: () => void;

  // Opt-in Local Browser Notifications
  toggleNotificationsEnabled: () => Promise<void>;
  sendTestNotification: () => void;

  // Inbox Triage
  addInboxItem: (text: string, pillar: PillarId | null) => void;
  deleteInboxItem: (id: string) => void;
  convertInboxToTask: (
    id: string,
    options?: { pillar?: PillarId; durationMinutes?: number; dueDate?: string }
  ) => void;
  convertInboxToProject: (id: string, targetProjectId?: string) => void;
  convertInboxToNote: (id: string) => void;
  convertInboxToWishlist: (id: string) => void;

  // Weekly Review
  updateWeeklyReview: (patch: Partial<WeeklyReviewProgress>) => void;
  resetWeeklyReview: () => void;

  // Backup / Portability & Cloud Sync Status
  exportBackupJson: () => void;
  importBackupJson: (rawJson: string) => { ok: boolean; error?: string };
  resetWithSeedData: () => void;
  clearAllLocalData: () => void;
  syncStatus: WorkspaceSyncStatus;
  lastSyncedAt: string | null;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export const PlannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, isCloudAuthenticated } = useAuth();
  const [state, setState] = useState<PlannerState>(() => plannerRepository.load());
  const [syncStatus, setSyncStatus] = useState<WorkspaceSyncStatus>(() =>
    isCloudAuthenticated ? 'loading' : 'local'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const hasHydratedRemoteRef = useRef<boolean>(false);
  const skipNextRemoteUpsertRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('planning');
  const [planningView, setPlanningView] = useState<PlanningView>('today');
  const [reviewSection, setReviewSection] = useState<ReviewSectionId>('productivity');
  const [mobileHubOpen, setMobileHubOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState<boolean>(false);
  const [newTaskModalOpen, setNewTaskModalOpen] = useState<boolean>(false);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [focusModalOpen, setFocusModalOpen] = useState<boolean>(false);
  const [focusLaunchSource, setFocusLaunchSource] = useState<'task' | 'launcher'>('task');
  const [activeFocusTimer, setActiveFocusTimer] = useState<ActiveFocusTimerState>(() =>
    loadActiveFocusTimerState('25')
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [shutdownOpen, setShutdownOpen] = useState<boolean>(false);
  const [ecosystemManagerOpen, setEcosystemManagerOpen] = useState<boolean>(false);
  const [icsExportOpen, setIcsExportOpen] = useState<boolean>(false);
  const [holidaysManagerOpen, setHolidaysManagerOpen] = useState<boolean>(false);
  const [vacationModalOpen, setVacationModalOpen] = useState<boolean>(false);
  const [editingVacationPeriod, setEditingVacationPeriod] = useState<VacationPeriod | null>(null);

  const openVacationModal = useCallback((period?: VacationPeriod | null) => {
    setEditingVacationPeriod(period ?? null);
    setVacationModalOpen(true);
  }, []);

  const closeVacationModal = useCallback(() => {
    setVacationModalOpen(false);
    setEditingVacationPeriod(null);
  }, []);
  const [activeWorkoutSession, setActiveWorkoutSession] = useState<ActiveWorkoutSession | null>(
    () => loadActiveWorkoutSession()
  );
  const [workoutPlayerOpen, setWorkoutPlayerOpen] = useState<boolean>(false);

  useEffect(() => {
    saveActiveWorkoutSession(activeWorkoutSession);
  }, [activeWorkoutSession]);

  useEffect(() => {
    saveActiveFocusTimerState(activeFocusTimer);
  }, [activeFocusTimer]);

  const openFocusMode = useCallback(
    (taskId?: string, options?: { dateKey?: string }) => {
      const defaultMins = state.settings.defaultFocusMinutes ?? 25;
      const defaultMode: FocusTimerMode =
        defaultMins === 15 ? '15' : defaultMins === 50 ? '50' : '25';
      const targetDateKey = options?.dateKey || getTodayDateKey();

      if (taskId) {
        const foundTask = state.tasks.find((t) => t.id === taskId);
        setFocusLaunchSource('task');
        setFocusTaskId(taskId);
        setFocusModalOpen(true);
        setActiveFocusTimer((prev) => {
          if (isFocusTimerActive(prev) && prev.linkedTaskId === taskId) {
            return prev;
          }
          return createIdleFocusTimerState({
            mode: defaultMode,
            targetKind: 'task',
            linkedTaskId: taskId,
            linkedPillarId: foundTask?.pillar ?? 'focus',
            dateKey: targetDateKey,
          });
        });
        return;
      }

      setFocusLaunchSource('launcher');
      setFocusTaskId(null);
      setFocusModalOpen(true);
      setActiveFocusTimer((prev) => {
        if (isFocusTimerActive(prev)) {
          return prev;
        }
        return {
          ...prev,
          mode: prev.mode === '15' ? defaultMode : prev.mode,
          dateKey: targetDateKey,
        };
      });
    },
    [state.settings.defaultFocusMinutes, state.tasks]
  );

  const closeFocusMode = useCallback(() => {
    setFocusModalOpen(false);
    setFocusTaskId(null);
  }, []);

  const navigateTo = useCallback((tab: TabId, subView?: PlanningView) => {
    setActiveTab(tab);
    if (tab === 'planning' && subView) {
      setPlanningView(subView);
    }
    setMobileHubOpen(false);
  }, []);

  const openReviewSection = useCallback((section: ReviewSectionId) => {
    setReviewSection(section);
    setActiveTab('review');
    setMobileHubOpen(false);
  }, []);

  // Hydrate workspace from Supabase `user_workspaces` on authenticated sign-in
  useEffect(() => {
    if (!isCloudAuthenticated || !session?.userId) {
      hasHydratedRemoteRef.current = false;
      setSyncStatus('local');
      return;
    }

    let cancelled = false;
    const userId = session.userId;
    setSyncStatus('loading');

    void fetchRemoteWorkspace(userId).then(async (res) => {
      if (cancelled) return;
      if (!res.ok) {
        hasHydratedRemoteRef.current = true;
        setSyncStatus('error');
        return;
      }

      if (res.record) {
        skipNextRemoteUpsertRef.current = true;
        hasHydratedRemoteRef.current = true;
        setState(res.record.state);
        setLastSyncedAt(res.record.updatedAt);
        setSyncStatus('synced');
        window.dispatchEvent(
          new CustomEvent('vertex:cloud-synced', { detail: { updatedAt: res.record.updatedAt } })
        );
      } else {
        // First time signing in on cloud: seed remote with current local workspace
        const currentLocal = plannerRepository.load();
        const seeded = await upsertRemoteWorkspace(userId, currentLocal);
        if (cancelled) return;
        hasHydratedRemoteRef.current = true;
        if (seeded.ok) {
          setLastSyncedAt(seeded.updatedAt ?? new Date().toISOString());
          setSyncStatus('synced');
          window.dispatchEvent(
            new CustomEvent('vertex:cloud-synced', { detail: { updatedAt: seeded.updatedAt } })
          );
        } else {
          setSyncStatus('error');
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isCloudAuthenticated, session?.userId]);

  // Instant Local-First auto-save + debounced (~1.5s) Supabase upsert when cloud authenticated
  useEffect(() => {
    plannerRepository.save(state);

    if (!isCloudAuthenticated || !session?.userId || !hasHydratedRemoteRef.current) {
      return;
    }

    if (skipNextRemoteUpsertRef.current) {
      skipNextRemoteUpsertRef.current = false;
      return;
    }

    const userId = session.userId;
    setSyncStatus('saving');

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      void upsertRemoteWorkspace(userId, state).then((res) => {
        if (res.ok) {
          setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
          setSyncStatus('synced');
        } else {
          setSyncStatus('error');
        }
      });
    }, 1500);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [state, isCloudAuthenticated, session?.userId]);

  // Sync light/dark mode, dynamic palette class, and data-accent attribute with <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    const activePalette: ColorThemeId = state.settings.colorTheme ?? 'obsidian';
    const activeAccent: VertexAccentId = state.settings.accent ?? 'purple';

    root.classList.toggle('dark', isDark);

    for (const palette of COLOR_THEMES) {
      root.classList.remove(palette.className);
    }
    root.classList.add(`theme-${activePalette}`);
    root.setAttribute('data-accent', activeAccent);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#000000' : '#F7F4EF');
    }

    root.classList.toggle('density-compact', state.settings.density === 'compact');
  }, [state.settings.theme, state.settings.colorTheme, state.settings.accent, state.settings.density]);

  useEffect(() => {
    const cleanName = state.settings.appName.trim() || 'NexusPlanner';
    document.title = `${cleanName} — Life OS & Cockpit Executivo`;
  }, [state.settings.appName]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'default') => {
    setToast({ id: generateId('toast'), text, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Reactive local calendar day key (refreshes across midnight / tab refocus)
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayDateKey());

  const routineResetTime = normalizeRoutineResetTime(state.settings.routineResetTime);

  // Daily rollovers:
  // 1) Auto-reset RoutineFlows at configurable local cutover (daily & Monday cutover for weekly)
  // 2) Auto-promote legacy plannedTop3Date === todayKey tasks into free Top 3 slots
  // 3) Keep todayDateKey synced if the tab remains open past midnight
  const runDailyRolloverCheck = useCallback(() => {
    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const todayDow = now.getDay();
    const logicalDay = getLogicalDayKey(now, routineResetTime);
    const logicalWeek = getLogicalWeekKey(now, routineResetTime);

    setTodayDateKey((prev) => (prev === todayKey ? prev : todayKey));

    setState((prev) => {
      let routinesChanged = false;
      const nextRoutineFlows = prev.routineFlows.map((flow) => {
        const targetResetKey = flow.timeOfDay === 'weekly' ? logicalWeek : logicalDay;
        if (flow.lastResetDate === targetResetKey) return flow;
        routinesChanged = true;
        return {
          ...flow,
          steps: flow.steps.map((step) => ({ ...step, done: false })),
          lastResetDate: targetResetKey,
        };
      });

      const candidates = prev.tasks.filter(
        (t) =>
          !t.archived &&
          !t.completed &&
          !isTaskTop3ForDate(t, todayKey) &&
          t.plannedTop3Date === todayKey
      );

      let nextTasks = prev.tasks;
      let tasksChanged = false;

      if (candidates.length > 0) {
        const occupied = new Set<number>();
        prev.tasks
          .filter((t) => isTaskTop3ForDate(t, todayKey))
          .forEach((t, idx) => {
            occupied.add(
              typeof t.todaySlot === 'number' && t.todaySlot >= 0 && t.todaySlot <= 2
                ? t.todaySlot
                : idx
            );
          });

        const freeSlots = [0, 1, 2].filter((s) => !occupied.has(s));
        if (freeSlots.length > 0) {
          const assignedMap = new Map<string, number>();
          candidates.slice(0, freeSlots.length).forEach((task, i) => {
            assignedMap.set(task.id, freeSlots[i]);
          });
          tasksChanged = true;
          nextTasks = prev.tasks.map((t) =>
            assignedMap.has(t.id)
              ? {
                  ...t,
                  isTodayTop3: true,
                  todaySlot: assignedMap.get(t.id),
                  plannedDay: todayDow,
                  dueDate: todayKey,
                  plannedTop3Date: undefined,
                }
              : t
          );
        }
      }

      if (!routinesChanged && !tasksChanged) return prev;
      if (routinesChanged) {
        const resetCount = nextRoutineFlows.filter(
          (flow, idx) => flow.lastResetDate !== prev.routineFlows[idx]?.lastResetDate
        ).length;
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('vertex:routine-reset', {
              detail: { logicalDay, count: resetCount },
            })
          );
        }, 0);
      }
      return {
        ...prev,
        ...(routinesChanged ? { routineFlows: nextRoutineFlows } : {}),
        ...(tasksChanged ? { tasks: nextTasks } : {}),
      };
    });
  }, [routineResetTime]);

  useEffect(() => {
    runDailyRolloverCheck();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runDailyRolloverCheck();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(runDailyRolloverCheck, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [runDailyRolloverCheck]);

  // Compute exact 3 slots strictly for TODAY (dueDate === todayDateKey)
  const top3Slots = useMemo<(Task | null)[]>(() => {
    const slots: (Task | null)[] = [null, null, null];
    const todayTasks = state.tasks.filter((t) => isTaskTop3ForDate(t, todayDateKey));
    const unplaced: Task[] = [];

    for (const task of todayTasks) {
      if (
        typeof task.todaySlot === 'number' &&
        task.todaySlot >= 0 &&
        task.todaySlot <= 2 &&
        slots[task.todaySlot] === null
      ) {
        slots[task.todaySlot] = task;
      } else {
        unplaced.push(task);
      }
    }

    for (const task of unplaced) {
      const freeIdx = slots.findIndex((s) => s === null);
      if (freeIdx !== -1) {
        slots[freeIdx] = task;
      }
    }

    return slots;
  }, [state.tasks, todayDateKey]);

  const focusProjectsCount = useMemo(
    () => state.projects.filter((p) => p.status === 'focus').length,
    [state.projects]
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const setColorTheme = useCallback((colorTheme: ColorThemeId) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        colorTheme,
      },
    }));
  }, []);

  const setAccent = useCallback((accent: VertexAccentId) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        accent,
      },
    }));
  }, []);

  const updateSettings = useCallback((partial: Partial<PlannerState['settings']>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
      userProfile:
        partial.userName !== undefined
          ? { ...prev.userProfile, displayName: partial.userName }
          : prev.userProfile,
    }));
  }, []);

  const updateUserProfile = useCallback(
    (partial: Partial<UserProfile>) => {
      setState((prev) => {
        const nextProfile: UserProfile = {
          ...prev.userProfile,
          ...partial,
        };
        return {
          ...prev,
          userProfile: nextProfile,
          settings:
            partial.displayName !== undefined
              ? { ...prev.settings, userName: partial.displayName }
              : prev.settings,
        };
      });
    },
    []
  );

  const updateCustomPillar = useCallback(
    (pillarId: PillarId, patch: Partial<PillarCustomization>) => {
      setState((prev) => {
        const base = PILLARS[pillarId];
        const existing = prev.settings.customPillars?.[pillarId] ?? {
          label: base.label,
          shortLabel: base.shortLabel,
          hex: base.hex,
        };
        const updated: PillarCustomization = {
          label: patch.label !== undefined ? patch.label : existing.label,
          shortLabel: patch.shortLabel !== undefined ? patch.shortLabel : existing.shortLabel,
          hex: patch.hex !== undefined ? patch.hex : existing.hex,
        };
        return {
          ...prev,
          settings: {
            ...prev.settings,
            customPillars: {
              ...(prev.settings.customPillars ?? {}),
              [pillarId]: updated,
            },
          },
        };
      });
    },
    []
  );

  const resetCustomPillars = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customPillars: undefined,
      },
    }));
    showToast('Pilares restaurados para o padrão.', 'success');
  }, [showToast]);

  const findAvailableSlot = (
    tasks: Task[],
    preferredSlot?: number,
    targetDateKey = getTodayDateKey()
  ): number | null => {
    const occupied = new Set<number>();
    const activeForDate = tasks.filter((t) => isTaskTop3ForDate(t, targetDateKey));
    if (activeForDate.length >= 3) return null;

    activeForDate.forEach((t, idx) => {
      if (typeof t.todaySlot === 'number' && t.todaySlot >= 0 && t.todaySlot <= 2) {
        occupied.add(t.todaySlot);
      } else {
        occupied.add(idx);
      }
    });

    if (
      typeof preferredSlot === 'number' &&
      preferredSlot >= 0 &&
      preferredSlot <= 2 &&
      !occupied.has(preferredSlot)
    ) {
      return preferredSlot;
    }

    for (let i = 0; i < 3; i++) {
      if (!occupied.has(i)) return i;
    }
    return null;
  };

  // --- TASKS ---
  const addTask: PlannerContextValue['addTask'] = useCallback(
    (input) => {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return { ok: false, reason: 'Informe um título para o item.' };

      const todayKey = getTodayDateKey();
      const resolvedRecurrence: TaskRecurrence = input.recurrence ?? 'none';
      const resolvedRecurrenceRule =
        resolvedRecurrence === 'custom' ? input.recurrenceRule : undefined;
      const rawDueDate = input.dueDate?.trim() || undefined;
      // Recurring items need a valid base date anchor (defaults to today if omitted)
      const cleanDueDate =
        rawDueDate ?? (resolvedRecurrence !== 'none' ? todayKey : undefined);
      const cleanStartTime = normalizeTimeString(input.startTime);
      const resolvedItemType: TaskItemType | undefined =
        input.itemType === 'event' ? 'event' : input.itemType === 'task' ? 'task' : undefined;
      const derivedPlannedDay =
        cleanDueDate && /^\d{4}-\d{2}-\d{2}$/.test(cleanDueDate)
          ? parseDateKey(cleanDueDate).getDay()
          : input.plannedDay;

      if (input.isTodayTop3 && resolvedItemType !== 'event') {
        const targetDate = cleanDueDate ?? todayKey;
        const targetDow =
          targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
            ? parseDateKey(targetDate).getDay()
            : getTodayDayOfWeek();
        const freeSlot = findAvailableSlot(state.tasks, input.preferredSlot, targetDate);
        if (freeSlot === null) {
          showToast(
            targetDate === todayKey
              ? 'Top 3 cheio! Conclua ou remova 1 item antes de adicionar outro.'
              : 'Você já definiu 3 prioridades para essa data.',
            'warning'
          );
          return { ok: false, reason: 'Limite de 3 prioridades diárias atingido.' };
        }
        const newTask: Task = {
          id: generateId('task'),
          title: trimmedTitle,
          pillar: input.pillar,
          ...(resolvedItemType ? { itemType: resolvedItemType } : {}),
          durationMinutes: input.durationMinutes,
          completed: false,
          ...(resolvedRecurrence !== 'none' ? { completedDates: [] } : {}),
          isTodayTop3: true,
          todaySlot: freeSlot,
          plannedDay: derivedPlannedDay ?? targetDow,
          dueDate: targetDate,
          ...(input.plannedTop3Date ? { plannedTop3Date: input.plannedTop3Date } : {}),
          ...(cleanStartTime ? { startTime: cleanStartTime } : {}),
          recurrence: resolvedRecurrence,
          ...(resolvedRecurrenceRule ? { recurrenceRule: resolvedRecurrenceRule } : {}),
          impact: input.impact ?? 'high',
          effort: input.effort ?? 'medium',
          externalUrl: input.externalUrl?.trim() || undefined,
          projectId: input.projectId,
          ...(input.subtasks && input.subtasks.length > 0 ? { subtasks: input.subtasks } : {}),
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
        showToast(
          targetDate !== todayKey
            ? `Prioridade #${freeSlot + 1} definida para ${formatDateKeyShortPT(targetDate)}.`
            : cleanStartTime
              ? `Definida como Prioridade #${freeSlot + 1} às ${cleanStartTime}.`
              : `Definida como Prioridade #${freeSlot + 1} de hoje.`,
          'success'
        );
        return { ok: true, task: newTask };
      }

      const newTask: Task = {
        id: generateId('task'),
        title: trimmedTitle,
        pillar: input.pillar,
        ...(resolvedItemType ? { itemType: resolvedItemType } : {}),
        durationMinutes: input.durationMinutes,
        completed: false,
        ...(resolvedRecurrence !== 'none' ? { completedDates: [] } : {}),
        isTodayTop3: false,
        plannedDay: derivedPlannedDay,
        dueDate: cleanDueDate,
        ...(input.plannedTop3Date ? { plannedTop3Date: input.plannedTop3Date } : {}),
        ...(cleanStartTime ? { startTime: cleanStartTime } : {}),
        recurrence: resolvedRecurrence,
        ...(resolvedRecurrenceRule ? { recurrenceRule: resolvedRecurrenceRule } : {}),
        impact: input.impact ?? 'medium',
        effort: input.effort ?? 'medium',
        externalUrl: input.externalUrl?.trim() || undefined,
        projectId: input.projectId,
        ...(input.subtasks && input.subtasks.length > 0 ? { subtasks: input.subtasks } : {}),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      const itemLabel = resolvedItemType === 'event' ? 'Evento' : 'Tarefa';
      showToast(
        cleanStartTime
          ? `${itemLabel} agendado(a) às ${cleanStartTime}.`
          : cleanDueDate
            ? `${itemLabel} agendado(a) na data selecionada.`
            : `${itemLabel} adicionado(a) à semana.`,
        'success'
      );
      return { ok: true, task: newTask };
    },
    [state.tasks, showToast]
  );

  const updateTask = useCallback((taskId: string, patch: Partial<Task>) => {
    const todayKey = getTodayDateKey();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextRecurrence: TaskRecurrence =
          'recurrence' in patch ? (patch.recurrence ?? 'none') : (t.recurrence ?? 'none');
        const nextRecurrenceRule =
          nextRecurrence === 'custom'
            ? 'recurrenceRule' in patch
              ? patch.recurrenceRule
              : t.recurrenceRule
            : undefined;
        const rawNextDueDate =
          'dueDate' in patch ? patch.dueDate?.trim() || undefined : t.dueDate;
        const nextDueDate =
          rawNextDueDate ?? (nextRecurrence !== 'none' ? todayKey : undefined);
        const nextStartTime =
          'startTime' in patch ? normalizeTimeString(patch.startTime) : t.startTime;
        const nextPlannedDay =
          nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)
            ? parseDateKey(nextDueDate).getDay()
            : 'plannedDay' in patch
              ? (patch.plannedDay ?? null)
              : t.plannedDay;
        const movedToDifferentDate =
          'dueDate' in patch && nextDueDate !== t.dueDate && t.isTodayTop3 && !('isTodayTop3' in patch);
        const becameEvent = patch.itemType === 'event';
        return {
          ...t,
          ...patch,
          dueDate: nextDueDate,
          startTime: nextStartTime,
          plannedDay: nextPlannedDay,
          recurrence: nextRecurrence,
          recurrenceRule: nextRecurrenceRule,
          ...(movedToDifferentDate || becameEvent
            ? { isTodayTop3: false, todaySlot: undefined }
            : {}),
        };
      }),
    }));
  }, []);

  const duplicateTask = useCallback(
    (taskId: string) => {
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const copy: Task = {
        ...target,
        id: generateId('task'),
        title: `${target.title} (cópia)`,
        completed: false,
        completedAt: undefined,
        completedDates: isRecurringTask(target) ? [] : undefined,
        isTodayTop3: false,
        todaySlot: undefined,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, tasks: [copy, ...prev.tasks] }));
      showToast('Tarefa duplicada na lista da semana.', 'success');
    },
    [state.tasks, showToast]
  );

  const toggleTaskCompleted = useCallback((taskId: string, dateKey?: string) => {
    const todayKey = getTodayDateKey();
    const targetKey =
      dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : todayKey;

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        if (isRecurringTask(t)) {
          const existingDates = Array.isArray(t.completedDates)
            ? t.completedDates
            : t.completed && (t.completedAt || t.dueDate)
              ? [t.completedAt ?? t.dueDate!]
              : [];
          const alreadyDone = existingDates.includes(targetKey);
          const nextDates = alreadyDone
            ? existingDates.filter((d) => d !== targetKey)
            : Array.from(new Set([...existingDates, targetKey])).sort();
          return {
            ...t,
            completedDates: nextDates,
            completed: nextDates.includes(todayKey),
            completedAt:
              !alreadyDone
                ? targetKey
                : nextDates.length > 0
                  ? nextDates[nextDates.length - 1]
                  : undefined,
          };
        }
        return {
          ...t,
          completed: !t.completed,
          completedAt: !t.completed ? targetKey : undefined,
        };
      }),
    }));
  }, []);

  const toggleTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId || !t.subtasks) return t;
        return {
          ...t,
          subtasks: t.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, done: !s.done } : s
          ),
        };
      }),
    }));
  }, []);

  const addTaskFocusMinutes = useCallback(
    (taskId: string, minutes: number) => {
      const safeMins = Math.max(1, Math.round(minutes));
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, focusedMinutes: (t.focusedMinutes ?? 0) + safeMins }
            : t
        ),
      }));
      showToast(`+${safeMins} min de foco registrados na tarefa.`, 'success');
    },
    [showToast]
  );

  const addFocusSession = useCallback(
    (input: {
      date: string;
      mode: FocusTimerMode;
      durationSeconds: number;
      taskId?: string;
      taskTitle?: string;
      customTitle?: string;
      macroPillar?: WheelOfLifeMacroPillar;
      pillarId: PillarId;
      startedAt: string;
      completedAt: string;
    }): FocusSessionLog | null => {
      const safeSeconds = Math.round(input.durationSeconds);
      if (!Number.isFinite(safeSeconds) || safeSeconds < 60) {
        return null;
      }
      const durationMinutes = Math.max(1, Math.round(safeSeconds / 60));
      const cleanCustomTitle = input.customTitle?.trim() || undefined;
      const newLog: FocusSessionLog = {
        id: generateId('focus'),
        date: input.date,
        mode: input.mode,
        durationSeconds: safeSeconds,
        durationMinutes,
        ...(input.taskId ? { taskId: input.taskId } : {}),
        ...(input.taskTitle ? { taskTitle: input.taskTitle } : {}),
        ...(cleanCustomTitle ? { customTitle: cleanCustomTitle } : {}),
        ...(input.macroPillar ? { macroPillar: input.macroPillar } : {}),
        pillarId: input.pillarId,
        startedAt: input.startedAt,
        completedAt: input.completedAt,
      };

      setState((prev) => ({
        ...prev,
        focusSessions: [newLog, ...(prev.focusSessions ?? [])],
        tasks: input.taskId
          ? prev.tasks.map((t) =>
              t.id === input.taskId
                ? { ...t, focusedMinutes: (t.focusedMinutes ?? 0) + durationMinutes }
                : t
            )
          : prev.tasks,
      }));

      const displayTarget =
        input.taskTitle ||
        cleanCustomTitle ||
        (input.macroPillar ? getMacroPillarMeta(input.macroPillar).label : '');
      const targetLabel = displayTarget ? ` em "${displayTarget}"` : '';
      showToast(`Sessão de ${durationMinutes} min registrada${targetLabel}.`, 'success');
      return newLog;
    },
    [showToast]
  );

  const deleteFocusSession = useCallback(
    (sessionId: string) => {
      setState((prev) => {
        const target = (prev.focusSessions ?? []).find((s) => s.id === sessionId);
        if (!target) return prev;
        return {
          ...prev,
          focusSessions: (prev.focusSessions ?? []).filter((s) => s.id !== sessionId),
          tasks: target.taskId
            ? prev.tasks.map((t) =>
                t.id === target.taskId
                  ? {
                      ...t,
                      focusedMinutes: Math.max(
                        0,
                        (t.focusedMinutes ?? 0) - target.durationMinutes
                      ),
                    }
                  : t
              )
            : prev.tasks,
        };
      });
      showToast('Sessão de foco removida.', 'default');
    },
    [showToast]
  );

  const deferTaskToTomorrow = useCallback(
    (taskId: string) => {
      const tomorrowKey = addDaysToDateKey(getTodayDateKey(), 1);
      const tomorrowDow = parseDateKey(tomorrowKey).getDay();
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                isTodayTop3: false,
                todaySlot: undefined,
                dueDate: tomorrowKey,
                plannedDay: tomorrowDow,
              }
            : t
        ),
      }));
      showToast('Tarefa adiada para amanhã.', 'default');
    },
    [showToast]
  );

  const deferTaskToWeek = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                isTodayTop3: false,
                todaySlot: undefined,
                dueDate: undefined,
                plannedDay: null,
              }
            : t
        ),
      }));
      showToast('Tarefa movida de volta para a semana.', 'default');
    },
    [showToast]
  );

  const toggleTomorrowTop3Task = useCallback(
    (taskId: string): { ok: boolean; reason?: string } => {
      const tomorrowKey = addDaysToDateKey(getTodayDateKey(), 1);
      const tomorrowDow = parseDateKey(tomorrowKey).getDay();
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, reason: 'Tarefa não encontrada.' };

      const alreadyPicked =
        isTaskTop3ForDate(target, tomorrowKey) || target.plannedTop3Date === tomorrowKey;

      if (!alreadyPicked) {
        const freeSlot = findAvailableSlot(state.tasks, undefined, tomorrowKey);
        const plannedCount = state.tasks.filter(
          (t) =>
            !t.archived &&
            !t.completed &&
            (isTaskTop3ForDate(t, tomorrowKey) || t.plannedTop3Date === tomorrowKey)
        ).length;
        if (freeSlot === null || plannedCount >= 3) {
          showToast('Você já pré-definiu 3 prioridades para amanhã.', 'warning');
          return { ok: false, reason: 'Limite de 3 prioridades para amanhã.' };
        }
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  isTodayTop3: true,
                  todaySlot: freeSlot,
                  dueDate: tomorrowKey,
                  plannedDay: tomorrowDow,
                  completed: false,
                  completedAt: undefined,
                  plannedTop3Date: tomorrowKey,
                }
              : t
          ),
        }));
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                isTodayTop3: false,
                todaySlot: undefined,
                plannedTop3Date: undefined,
              }
            : t
        ),
      }));
      return { ok: true };
    },
    [state.tasks, showToast]
  );

  const completeShutdownDay = useCallback(() => {
    const todayKey = getTodayDateKey();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (!t.isTodayTop3) return t;
        // Clear completed Top 3 items of today (or past days) while keeping completed/completedAt history intact
        if (t.completed && (!t.dueDate || t.dueDate <= todayKey)) {
          return {
            ...t,
            isTodayTop3: false,
            todaySlot: undefined,
          };
        }
        return t;
      }),
    }));
  }, []);

  const deleteTask = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      showToast('Tarefa removida.');
    },
    [showToast]
  );

  const archiveTask = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, archived: true, isTodayTop3: false, todaySlot: undefined }
            : t
        ),
      }));
      showToast('Tarefa arquivada.');
    },
    [showToast]
  );

  const promoteTaskToToday = useCallback(
    (taskId: string, preferredSlot?: number): { ok: boolean; reason?: string } => {
      const todayKey = getTodayDateKey();
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, reason: 'Tarefa não encontrada.' };
      if (target.itemType === 'event') {
        showToast('Eventos ficam na agenda e não ocupam o Top 3 de tarefas.', 'warning');
        return { ok: false, reason: 'Eventos não podem ser promovidos ao Top 3.' };
      }
      if (isTaskTop3ForDate(target, todayKey)) {
        showToast('Essa tarefa já está no Top 3 de hoje.');
        return { ok: true };
      }

      const freeSlot = findAvailableSlot(state.tasks, preferredSlot, todayKey);
      if (freeSlot === null) {
        showToast('Top 3 já tem 3/3 prioridades. Libere um slot primeiro.', 'warning');
        return { ok: false, reason: 'Top 3 completo (3/3).' };
      }

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                isTodayTop3: true,
                todaySlot: freeSlot,
                plannedDay: getTodayDayOfWeek(),
                dueDate: todayKey,
                plannedTop3Date: undefined,
                archived: false,
              }
            : t
        ),
      }));
      showToast(`Movida para Prioridade #${freeSlot + 1} de hoje.`, 'success');
      return { ok: true };
    },
    [state.tasks, showToast]
  );

  const removeTaskFromToday = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, isTodayTop3: false, todaySlot: undefined } : t
        ),
      }));
      showToast('Tarefa devolvida à lista da semana.');
    },
    [showToast]
  );

  const promoteProjectNextActionToToday = useCallback(
    (projectId: string, preferredSlot?: number): { ok: boolean; reason?: string } => {
      const todayKey = getTodayDateKey();
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return { ok: false, reason: 'Projeto não encontrado.' };

      const nextTitle = project.nextAction.trim();
      if (!nextTitle) {
        showToast('Defina um "Próximo Passo Concreto" no projeto antes.', 'warning');
        return { ok: false, reason: 'Sem próximo passo definido.' };
      }

      const existingTop3 = state.tasks.find(
        (t) =>
          isTaskTop3ForDate(t, todayKey) &&
          t.projectId === project.id &&
          t.title.toLowerCase() === nextTitle.toLowerCase()
      );
      if (existingTop3) {
        showToast('Esse próximo passo já está no Top 3 de hoje.');
        return { ok: true };
      }

      const freeSlot = findAvailableSlot(state.tasks, preferredSlot, todayKey);
      if (freeSlot === null) {
        showToast('Top 3 cheio (3/3). Libere 1 slot em "Hoje" para promover.', 'warning');
        return { ok: false, reason: 'Top 3 cheio (3/3).' };
      }

      const existingWeekly = state.tasks.find(
        (t) =>
          !t.archived &&
          !t.completed &&
          !isTaskTop3ForDate(t, todayKey) &&
          t.projectId === project.id &&
          t.title.toLowerCase() === nextTitle.toLowerCase()
      );

      if (existingWeekly) {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === existingWeekly.id
              ? {
                  ...t,
                  isTodayTop3: true,
                  todaySlot: freeSlot,
                  plannedDay: getTodayDayOfWeek(),
                  dueDate: todayKey,
                }
              : t
          ),
        }));
      } else {
        const newTask: Task = {
          id: generateId('task'),
          title: nextTitle,
          pillar: project.pillar,
          durationMinutes: project.nextActionDuration ?? 45,
          completed: false,
          isTodayTop3: true,
          todaySlot: freeSlot,
          plannedDay: getTodayDayOfWeek(),
          dueDate: todayKey,
          recurrence: 'none',
          impact: 'high',
          effort: 'medium',
          externalUrl: project.externalUrl,
          projectId: project.id,
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      }

      showToast(`Próximo passo promovido ao Slot #${freeSlot + 1} de Hoje!`, 'success');
      return { ok: true };
    },
    [state.projects, state.tasks, showToast]
  );

  // --- TIME BLOCKS ---
  const addTimeBlock: PlannerContextValue['addTimeBlock'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (!trimmed) return;
      const cleanDays =
        Array.isArray(input.daysOfWeek) && input.daysOfWeek.length > 0
          ? Array.from(new Set(input.daysOfWeek.filter((d) => d >= 0 && d <= 6))).sort(
              (a, b) => a - b
            )
          : undefined;
      const cleanStartDate =
        input.startDate && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? input.startDate : undefined;
      const cleanEndDate =
        input.endDate && /^\d{4}-\d{2}-\d{2}$/.test(input.endDate) ? input.endDate : undefined;
      if (cleanStartDate && cleanEndDate && cleanEndDate < cleanStartDate) {
        showToast('A data limite não pode ser anterior à data de início.', 'error');
        return;
      }
      setState((prev) => {
        const nextOrder = prev.timeBlocks.length;
        const block: TimeBlock = {
          id: generateId('tb'),
          startTime: input.startTime,
          endTime: input.endTime,
          title: trimmed,
          type: input.type,
          pillar: input.pillar,
          order: nextOrder,
          ...(cleanDays ? { daysOfWeek: cleanDays } : {}),
          ...(cleanStartDate ? { startDate: cleanStartDate } : {}),
          ...(cleanEndDate ? { endDate: cleanEndDate } : {}),
          skipOnHolidays: typeof input.skipOnHolidays === 'boolean' ? input.skipOnHolidays : true,
        };
        return { ...prev, timeBlocks: [...prev.timeBlocks, block] };
      });
      showToast('Bloco de tempo adicionado.', 'success');
    },
    [showToast]
  );

  const updateTimeBlock = useCallback((id: string, patch: Partial<TimeBlock>) => {
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const toggleTimeBlockToday = useCallback((id: string) => {
    const todayKey = getTodayDateKey();
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) => {
        if (b.id !== id) return b;
        const dates = b.completedDates ?? [];
        const exists = dates.includes(todayKey);
        return {
          ...b,
          completedDates: exists
            ? dates.filter((d) => d !== todayKey)
            : [...dates, todayKey],
        };
      }),
    }));
  }, []);

  const duplicateTimeBlock = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.timeBlocks.find((b) => b.id === id);
        if (!target) return prev;
        const copy: TimeBlock = {
          ...target,
          id: generateId('tb'),
          title: `${target.title} (cópia)`,
          order: prev.timeBlocks.length,
        };
        return { ...prev, timeBlocks: [...prev.timeBlocks, copy] };
      });
      showToast('Bloco de tempo duplicado.', 'success');
    },
    [showToast]
  );

  const deleteTimeBlock = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        timeBlocks: prev.timeBlocks
          .filter((b) => b.id !== id)
          .map((b, idx) => ({ ...b, order: idx })),
      }));
      showToast('Bloco removido.');
    },
    [showToast]
  );

  const moveTimeBlock = useCallback((id: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const sorted = [...prev.timeBlocks].sort((a, b) => a.order - b.order);
      const index = sorted.findIndex((b) => b.id === id);
      if (index === -1) return prev;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= sorted.length) return prev;
      const next = [...sorted];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return {
        ...prev,
        timeBlocks: next.map((b, idx) => ({ ...b, order: idx })),
      };
    });
  }, []);

  // --- HOLIDAYS & RECESSES ---
  const addHoliday: PlannerContextValue['addHoliday'] = useCallback(
    (input) => {
      const trimmed = input.name.trim();
      if (!trimmed || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return;
      setState((prev) => {
        const holiday: Holiday = {
          id: generateId('hol'),
          name: trimmed,
          date: input.date,
          type: input.type,
          isRecurringYearly: Boolean(input.isRecurringYearly),
          enabled: typeof input.enabled === 'boolean' ? input.enabled : true,
          hideFixedBlocks: typeof input.hideFixedBlocks === 'boolean' ? input.hideFixedBlocks : true,
        };
        return { ...prev, holidays: [...(prev.holidays ?? []), holiday] };
      });
      showToast('Feriado / recesso adicionado.', 'success');
    },
    [showToast]
  );

  const updateHoliday = useCallback((id: string, patch: Partial<Holiday>) => {
    setState((prev) => ({
      ...prev,
      holidays: (prev.holidays ?? []).map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const toggleHolidayEnabled = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      holidays: (prev.holidays ?? []).map((h) =>
        h.id === id ? { ...h, enabled: !h.enabled } : h
      ),
    }));
  }, []);

  const deleteHoliday = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        holidays: (prev.holidays ?? []).filter((h) => h.id !== id),
      }));
      showToast('Feriado removido.');
    },
    [showToast]
  );

  const restoreDefaultHolidays = useCallback(
    (year: number = new Date().getFullYear()) => {
      const defaultsForYear = createBrazilianHolidaysForYear(year);
      setState((prev) => {
        const current = prev.holidays ?? [];
        const defaultIds = new Set(defaultsForYear.map((d) => d.id));
        // Keep all custom/user holidays and holidays for other years; restore/upsert defaults for this year
        const preserved = current.filter((h) => !defaultIds.has(h.id));
        return {
          ...prev,
          holidays: [...preserved, ...defaultsForYear],
        };
      });
      showToast(`Feriados nacionais de ${year} restaurados.`, 'success');
    },
    [showToast]
  );

  // --- VACATION & PAUSE PERIODS (MODO PAUSA) ---
  const addVacationPeriod: PlannerContextValue['addVacationPeriod'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (
        !trimmed ||
        !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)
      ) {
        return;
      }
      const startDate = input.startDate <= input.endDate ? input.startDate : input.endDate;
      const endDate = input.startDate <= input.endDate ? input.endDate : input.startDate;
      const nowIso = new Date().toISOString();
      const newPeriod: VacationPeriod = {
        id: generateId('vac'),
        title: trimmed,
        startDate,
        endDate,
        type: input.type === 'parcial' ? 'parcial' : 'total',
        pauseFixedBlocks: input.pauseFixedBlocks ?? true,
        pauseRecurringTasks: input.pauseRecurringTasks ?? true,
        freezeStreaks: input.freezeStreaks ?? true,
        hideBurnoutAlerts: input.hideBurnoutAlerts ?? true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        vacation_periods: [...(prev.vacation_periods ?? []), newPeriod].sort((a, b) =>
          a.startDate.localeCompare(b.startDate)
        ),
      }));
      showToast('Período de pausa salvo.', 'success');
    },
    [showToast]
  );

  const updateVacationPeriod: PlannerContextValue['updateVacationPeriod'] = useCallback(
    (id, patch) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        vacation_periods: (prev.vacation_periods ?? [])
          .map((p) => {
            if (p.id !== id) return p;
            const rawStart = patch.startDate ?? p.startDate;
            const rawEnd = patch.endDate ?? p.endDate;
            const startDate = rawStart <= rawEnd ? rawStart : rawEnd;
            const endDate = rawStart <= rawEnd ? rawEnd : rawStart;
            return {
              ...p,
              ...patch,
              title: patch.title !== undefined ? patch.title.trim() || p.title : p.title,
              startDate,
              endDate,
              updatedAt: nowIso,
            };
          })
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
      }));
      showToast('Período de pausa atualizado.', 'success');
    },
    [showToast]
  );

  const deleteVacationPeriod = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        vacation_periods: (prev.vacation_periods ?? []).filter((p) => p.id !== id),
      }));
      showToast('Período de pausa removido.');
    },
    [showToast]
  );

  const endVacationPeriodToday = useCallback(
    (id: string) => {
      const todayKey = getTodayDateKey();
      const yesterdayKey = addDaysToDateKey(todayKey, -1);
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const list = prev.vacation_periods ?? [];
        const target = list.find((p) => p.id === id);
        if (!target) return prev;
        // If pause started today or later, remove it so the app immediately returns to normal mode;
        // otherwise close it cleanly on yesterday so today is immediately active again.
        if (target.startDate >= todayKey) {
          return {
            ...prev,
            vacation_periods: list.filter((p) => p.id !== id),
          };
        }
        return {
          ...prev,
          vacation_periods: list.map((p) =>
            p.id === id ? { ...p, endDate: yesterdayKey, updatedAt: nowIso } : p
          ),
        };
      });
      showToast('Modo Pausa encerrado. Bem-vindo de volta!', 'success');
    },
    [showToast]
  );

  // --- ACTIVITY FREQUENCY TRACKERS & QUICK LOGS ---
  const addActivityTracker: PlannerContextValue['addActivityTracker'] = useCallback(
    (input) => {
      const cleanedTitle = input.title.trim();
      if (!cleanedTitle) return null;
      const goalCount =
        typeof input.goalCount === 'number' &&
        Number.isFinite(input.goalCount) &&
        input.goalCount >= 1 &&
        input.goalPeriod
          ? Math.min(9999, Math.round(input.goalCount))
          : null;
      const goalPeriod = goalCount !== null && input.goalPeriod ? input.goalPeriod : null;

      const created: ActivityTracker = {
        id: generateId('act'),
        title: cleanedTitle,
        pillar: input.pillar,
        icon: input.icon || 'sparkles',
        goalCount,
        goalPeriod,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        activity_trackers: [...(prev.activity_trackers ?? []), created],
      }));
      showToast(`Atividade "${cleanedTitle}" criada!`, 'success');
      return created;
    },
    [showToast]
  );

  const updateActivityTracker: PlannerContextValue['updateActivityTracker'] = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        activity_trackers: (prev.activity_trackers ?? []).map((t) =>
          t.id === id ? { ...t, ...patch } : t
        ),
      }));
      showToast('Atividade atualizada.', 'success');
    },
    [showToast]
  );

  const toggleArchiveActivityTracker = useCallback(
    (id: string) => {
      let nextArchived = false;
      setState((prev) => ({
        ...prev,
        activity_trackers: (prev.activity_trackers ?? []).map((t) => {
          if (t.id !== id) return t;
          nextArchived = !t.archived;
          return { ...t, archived: nextArchived };
        }),
      }));
      showToast(nextArchived ? 'Atividade arquivada.' : 'Atividade restaurada.');
    },
    [showToast]
  );

  const deleteActivityTracker = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        activity_trackers: (prev.activity_trackers ?? []).filter((t) => t.id !== id),
        activity_logs: (prev.activity_logs ?? []).filter((l) => l.trackerId !== id),
      }));
      showToast('Atividade e histórico removidos.');
    },
    [showToast]
  );

  const logActivity: PlannerContextValue['logActivity'] = useCallback(
    (input) => {
      const tracker = (state.activity_trackers ?? []).find((t) => t.id === input.trackerId);
      if (!tracker) return null;
      const loggedAt =
        input.loggedAt && /^\d{4}-\d{2}-\d{2}/.test(input.loggedAt.trim())
          ? input.loggedAt.trim()
          : getLocalIsoDateTimeNow();
      const durationMinutes =
        typeof input.durationMinutes === 'number' &&
        Number.isFinite(input.durationMinutes) &&
        input.durationMinutes > 0
          ? Math.min(1440, Math.round(input.durationMinutes))
          : null;
      const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim() : null;

      const entry: ActivityLog = {
        id: generateId('actlog'),
        trackerId: input.trackerId,
        loggedAt,
        durationMinutes,
        note,
      };
      setState((prev) => ({
        ...prev,
        activity_logs: [entry, ...(prev.activity_logs ?? [])],
      }));
      showToast(`+1 registrado em ${tracker.title}`, 'success');
      return entry;
    },
    [state.activity_trackers, showToast]
  );

  const deleteActivityLog = useCallback(
    (logId: string) => {
      setState((prev) => ({
        ...prev,
        activity_logs: (prev.activity_logs ?? []).filter((l) => l.id !== logId),
      }));
      showToast('Registro removido.');
    },
    [showToast]
  );

  // --- HABITS (Wave 1) ---
  const toggleHabitDate = useCallback((habitId: string, dateKey = getTodayDateKey()) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey].sort(),
        };
      }),
    }));
  }, []);

  const addHabit: PlannerContextValue['addHabit'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (!trimmed) return;
      const customDays =
        input.frequency === 'daily'
          ? [0, 1, 2, 3, 4, 5, 6]
          : input.frequency === 'weekdays'
            ? [1, 2, 3, 4, 5]
            : input.customDays && input.customDays.length > 0
              ? [...input.customDays].sort()
              : [1, 3, 5];

      const habit: Habit = {
        id: generateId('hab'),
        title: trimmed,
        pillarId: input.pillarId,
        frequency: input.frequency,
        customDays,
        completedDates: [],
        targetStreak: Math.max(1, input.targetStreak ?? 14),
        externalUrl: input.externalUrl?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, habits: [habit, ...prev.habits] }));
      showToast('Hábito criado.', 'success');
    },
    [showToast]
  );

  const updateHabit = useCallback((id: string, patch: Partial<Habit>) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const deleteHabit = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      }));
      showToast('Hábito excluído.');
    },
    [showToast]
  );

  // --- DAILY WELLBEING (Pulso do Dia: Water, Sleep, Mood) ---
  const updateDailyWellbeing = useCallback(
    (dateKey: string, patch: Partial<DailyWellbeing>) => {
      setState((prev) => {
        const existingMap = prev.dailyWellbeing ?? {};
        const prevEntry = existingMap[dateKey];
        // Inherit latest configured waterGoalMl & waterStepMl if starting a fresh day
        const fallbackGoal =
          prevEntry?.waterGoalMl ??
          Object.values(existingMap).find((e) => e.waterGoalMl > 0)?.waterGoalMl ??
          DEFAULT_WATER_GOAL_ML;
        const fallbackStep =
          prevEntry?.waterStepMl ??
          Object.values(existingMap).find((e) => (e.waterStepMl ?? 0) > 0)?.waterStepMl ??
          DEFAULT_WATER_STEP_ML;
        const baseEntry: DailyWellbeing = prevEntry ?? {
          waterMl: 0,
          waterGoalMl: fallbackGoal,
          waterStepMl: fallbackStep,
        };
        const nextEntry: DailyWellbeing = {
          ...baseEntry,
          ...patch,
        };
        nextEntry.waterMl = Math.max(0, Math.min(20000, Math.round(nextEntry.waterMl)));
        nextEntry.waterGoalMl = Math.max(250, Math.min(10000, Math.round(nextEntry.waterGoalMl)));
        if (nextEntry.waterStepMl !== undefined) {
          nextEntry.waterStepMl = Math.max(50, Math.min(2000, Math.round(nextEntry.waterStepMl)));
        }
        return {
          ...prev,
          dailyWellbeing: {
            ...existingMap,
            [dateKey]: nextEntry,
          },
        };
      });
    },
    []
  );

  // --- ROUTINE FLOWS (Wave 1) ---
  const addRoutineFlow: PlannerContextValue['addRoutineFlow'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (!trimmed) return;
      const steps: RoutineStep[] = input.steps
        .map((s) => s.text.trim())
        .filter(Boolean)
        .map((text) => ({ id: generateId('st'), text, done: false }));

      const cleanDays =
        Array.isArray(input.daysOfWeek) && input.daysOfWeek.length > 0 && input.daysOfWeek.length < 7
          ? Array.from(new Set(input.daysOfWeek.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b)
          : undefined;

      const flow: RoutineFlow = {
        id: generateId('flow'),
        title: trimmed,
        timeOfDay: input.timeOfDay,
        pillarId: input.pillarId,
        steps,
        ...(cleanDays ? { daysOfWeek: cleanDays } : {}),
        externalUrl: input.externalUrl?.trim() || undefined,
        lastResetDate:
          input.timeOfDay === 'weekly'
            ? getLogicalWeekKey(new Date(), routineResetTime)
            : getLogicalDayKey(new Date(), routineResetTime),
      };
      setState((prev) => ({ ...prev, routineFlows: [flow, ...prev.routineFlows] }));
      showToast('Rotina sequencial criada.', 'success');
    },
    [routineResetTime, showToast]
  );

  const updateRoutineFlow = useCallback((id: string, patch: Partial<RoutineFlow>) => {
    setState((prev) => ({
      ...prev,
      routineFlows: prev.routineFlows.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  }, []);

  const deleteRoutineFlow = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        routineFlows: prev.routineFlows.filter((f) => f.id !== id),
      }));
      showToast('Rotina excluída.');
    },
    [showToast]
  );

  const toggleRoutineStep = useCallback((flowId: string, stepId: string) => {
    setState((prev) => ({
      ...prev,
      routineFlows: prev.routineFlows.map((f) => {
        if (f.id !== flowId) return f;
        const nextSteps = f.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done } : st));
        const allDone = nextSteps.length > 0 && nextSteps.every((s) => s.done);
        return {
          ...f,
          steps: nextSteps,
          lastCompletedAt: allDone ? getTodayDateKey() : f.lastCompletedAt,
        };
      }),
    }));
  }, []);

  const resetRoutineFlow = useCallback(
    (flowId: string) => {
      const now = new Date();
      const logicalDay = getLogicalDayKey(now, routineResetTime);
      const logicalWeek = getLogicalWeekKey(now, routineResetTime);
      setState((prev) => ({
        ...prev,
        routineFlows: prev.routineFlows.map((f) =>
          f.id === flowId
            ? {
                ...f,
                steps: f.steps.map((s) => ({ ...s, done: false })),
                lastResetDate: f.timeOfDay === 'weekly' ? logicalWeek : logicalDay,
              }
            : f
        ),
      }));
      showToast('Checklist da rotina reiniciado para o próximo ciclo.');
    },
    [routineResetTime, showToast]
  );

  // --- LEGACY ROUTINES (kept for safe compatibility) ---
  const toggleRoutineToday = useCallback(
    (routineId: string) => {
      toggleHabitDate(routineId, getTodayDateKey());
    },
    [toggleHabitDate]
  );

  const addRoutine: PlannerContextValue['addRoutine'] = useCallback(
    (input) => {
      addHabit({
        title: input.title,
        pillarId: input.pillar,
        frequency: input.daysOfWeek.length === 7 ? 'daily' : 'custom_days',
        customDays: input.daysOfWeek,
        externalUrl: input.externalUrl,
      });
    },
    [addHabit]
  );

  const updateRoutine = useCallback(
    (id: string, patch: Partial<Routine>) => {
      updateHabit(id, {
        title: patch.title,
        pillarId: patch.pillar,
        customDays: patch.daysOfWeek,
        externalUrl: patch.externalUrl,
      });
    },
    [updateHabit]
  );

  const deleteRoutine = useCallback(
    (id: string) => {
      deleteHabit(id);
    },
    [deleteHabit]
  );

  // --- PROJECTS (Hard WIP limit of 3 in Focus) ---
  const addProject: PlannerContextValue['addProject'] = useCallback(
    (input) => {
      const trimmedTitle = input.title.trim();
      const trimmedAction = input.nextAction.trim();
      if (!trimmedTitle) return { ok: false, reason: 'Informe o nome do projeto.' };
      if (!trimmedAction) {
        return { ok: false, reason: 'Defina o Próximo Passo Concreto (obrigatório).' };
      }

      const activeFocusCount = state.projects.filter((p) => p.status === 'focus').length;
      if (input.status === 'focus' && activeFocusCount >= 3) {
        showToast('Limite de foco atingido (3/3). Mova 1 projeto para Espera antes.', 'warning');
        return {
          ok: false,
          reason: 'Você já possui 3 projetos Em Foco. Limite máximo atingido.',
        };
      }

      const newProj: Project = {
        id: generateId('proj'),
        title: trimmedTitle,
        pillar: input.pillar,
        status: input.status,
        progress: Math.max(0, Math.min(100, input.progress)),
        nextAction: trimmedAction,
        nextActionDuration: input.nextActionDuration ?? 45,
        externalUrl: input.externalUrl?.trim() || undefined,
        goalId: input.goalId || undefined,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, projects: [newProj, ...prev.projects] }));
      showToast('Projeto criado.', 'success');
      return { ok: true };
    },
    [state.projects, showToast]
  );

  const updateProject: PlannerContextValue['updateProject'] = useCallback(
    (id, patch) => {
      const existing = state.projects.find((p) => p.id === id);
      if (!existing) return { ok: false, reason: 'Projeto não encontrado.' };

      if (patch.status === 'focus' && existing.status !== 'focus') {
        const activeFocusCount = state.projects.filter((p) => p.status === 'focus').length;
        if (activeFocusCount >= 3) {
          showToast('Limite máximo de 3 projetos Em Foco atingido!', 'warning');
          return {
            ok: false,
            reason: 'Limite de 3 projetos simultâneos Em Foco atingido.',
          };
        }
      }

      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id
            ? {
                ...p,
                ...patch,
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
      return { ok: true };
    },
    [state.projects, showToast]
  );

  const duplicateProject = useCallback(
    (id: string) => {
      const target = state.projects.find((p) => p.id === id);
      if (!target) return;
      const copy: Project = {
        ...target,
        id: generateId('proj'),
        title: `${target.title} (cópia)`,
        status: target.status === 'focus' ? 'waiting' : target.status,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, projects: [copy, ...prev.projects] }));
      showToast(
        target.status === 'focus'
          ? 'Projeto duplicado em "Em Espera" (limite de foco preservado).'
          : 'Projeto duplicado.',
        'success'
      );
    },
    [state.projects, showToast]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
      showToast('Projeto excluído.');
    },
    [showToast]
  );

  const moveProjectToInbox = useCallback(
    (id: string) => {
      const target = state.projects.find((p) => p.id === id);
      if (!target) return;
      const inboxItem: InboxItem = {
        id: generateId('inb'),
        text: target.nextAction ? `${target.title} — ${target.nextAction}` : target.title,
        pillar: target.pillar,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
        inbox: [inboxItem, ...prev.inbox],
      }));
      showToast('Projeto movido para a Caixa de Entrada.', 'success');
    },
    [state.projects, showToast]
  );

  const swapProjectIntoFocus = useCallback(
    (incomingId: string, outgoingId: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id === outgoingId) return { ...p, status: 'waiting', updatedAt: now };
          if (p.id === incomingId) return { ...p, status: 'focus', updatedAt: now };
          return p;
        }),
      }));
      showToast('Projeto promovido para Em Foco (troca concluída).', 'success');
    },
    [showToast]
  );

  // --- STRATEGIC GOALS & MILESTONES ---
  const addGoal: PlannerContextValue['addGoal'] = useCallback(
    (input) => {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return { ok: false, reason: 'Informe o título da meta.' };
      const goal: Goal = {
        id: generateId('goal'),
        title: trimmedTitle,
        pillarId: input.pillarId,
        year: input.year,
        quarter: input.quarter,
        targetDate: input.targetDate?.trim() || undefined,
        milestones: input.milestones ?? [],
        status: input.status ?? 'active',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
      showToast('Meta estratégica criada.', 'success');
      return { ok: true, goal };
    },
    [showToast]
  );

  const updateGoal = useCallback((id: string, patch: Partial<Goal>) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              ...patch,
              targetDate:
                'targetDate' in patch ? patch.targetDate?.trim() || undefined : g.targetDate,
            }
          : g
      ),
    }));
  }, []);

  const duplicateGoal = useCallback(
    (id: string) => {
      const target = state.goals.find((g) => g.id === id);
      if (!target) return;
      const copy: Goal = {
        ...target,
        id: generateId('goal'),
        title: `${target.title} (cópia)`,
        milestones: target.milestones.map((m) => ({
          ...m,
          id: generateId('ms'),
          done: false,
        })),
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, goals: [copy, ...prev.goals] }));
      showToast('Meta duplicada.', 'success');
    },
    [state.goals, showToast]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
        projects: prev.projects.map((p) => (p.goalId === id ? { ...p, goalId: undefined } : p)),
      }));
      showToast('Meta removida.');
    },
    [showToast]
  );

  const toggleGoalMilestone = useCallback((goalId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              milestones: (g.milestones ?? []).map((m) =>
                m.id === milestoneId ? { ...m, done: !m.done } : m
              ),
            }
          : g
      ),
    }));
  }, []);

  const addGoalMilestone = useCallback(
    (goalId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const ms: GoalMilestone = { id: generateId('ms'), title: trimmed, done: false };
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId ? { ...g, milestones: [...(g.milestones ?? []), ms] } : g
        ),
      }));
      showToast('Marco adicionado à meta.', 'success');
    },
    [showToast]
  );

  const deleteGoalMilestone = useCallback((goalId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, milestones: (g.milestones ?? []).filter((m) => m.id !== milestoneId) }
          : g
      ),
    }));
  }, []);

  // --- YOUR YEAR (Milestones & Reflections) ---
  const addYearMilestone: PlannerContextValue['addYearMilestone'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (!trimmed || !input.date) return;
      const milestone: YearMilestone = {
        id: generateId('ym'),
        title: trimmed,
        date: input.date,
        pillarId: input.pillarId,
        notes: input.notes?.trim() || undefined,
        done: false,
      };
      setState((prev) => ({ ...prev, yearMilestones: [...prev.yearMilestones, milestone] }));
      showToast('Marco adicionado ao painel anual e ao calendário.', 'success');
    },
    [showToast]
  );

  const updateYearMilestone = useCallback((id: string, patch: Partial<YearMilestone>) => {
    setState((prev) => ({
      ...prev,
      yearMilestones: prev.yearMilestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const deleteYearMilestone = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        yearMilestones: prev.yearMilestones.filter((m) => m.id !== id),
      }));
      showToast('Marco anual removido.');
    },
    [showToast]
  );

  const updateYearReflection = useCallback(
    (year: number, patch: Partial<Omit<YearReflection, 'year'>>) => {
      setState((prev) => {
        const existing: YearReflection = prev.yearReflections[year] ?? {
          year,
          themeWord: '',
          statement: '',
          quarterNotes: { Q1: '', Q2: '', Q3: '', Q4: '' },
        };
        return {
          ...prev,
          yearReflections: {
            ...prev.yearReflections,
            [year]: {
              ...existing,
              ...patch,
              quarterNotes: {
                ...existing.quarterNotes,
                ...(patch.quarterNotes ?? {}),
              },
            },
          },
        };
      });
    },
    []
  );

  const upsertWheelOfLifeSnapshot: PlannerContextValue['upsertWheelOfLifeSnapshot'] = useCallback(
    (input, options) => {
      const nowIso = new Date().toISOString();
      const targetId =
        input.id ??
        (input.periodKey === 'custom'
          ? generateId('wol')
          : `wol_${input.year}_${input.periodKey}`);

      const cleanScores: WheelOfLifeScores = {
        career: Math.max(0, Math.min(10, Math.round(input.scores.career))),
        finances: Math.max(0, Math.min(10, Math.round(input.scores.finances))),
        learning: Math.max(0, Math.min(10, Math.round(input.scores.learning))),
        purpose: Math.max(0, Math.min(10, Math.round(input.scores.purpose))),
        health: Math.max(0, Math.min(10, Math.round(input.scores.health))),
        mind: Math.max(0, Math.min(10, Math.round(input.scores.mind))),
        family: Math.max(0, Math.min(10, Math.round(input.scores.family))),
        leisure: Math.max(0, Math.min(10, Math.round(input.scores.leisure))),
      };

      const created: WheelOfLifeSnapshot = {
        id: targetId,
        year: input.year,
        periodKey: input.periodKey,
        label: input.label.trim() || 'Snapshot',
        scores: cleanScores,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setState((prev) => {
        const list = prev.wheelOfLifeSnapshots ?? [];
        const existingIndex = list.findIndex((s) => s.id === targetId);
        if (existingIndex >= 0) {
          const updatedList = list.map((s, idx) =>
            idx === existingIndex
              ? {
                  ...s,
                  label: created.label,
                  scores: cleanScores,
                  updatedAt: nowIso,
                }
              : s
          );
          return { ...prev, wheelOfLifeSnapshots: updatedList };
        }
        return {
          ...prev,
          wheelOfLifeSnapshots: [...list, created],
        };
      });

      if (!options?.silent) {
        showToast(options?.toastMessage ?? `Snapshot "${created.label}" salvo.`, 'success');
      }
      return created;
    },
    [showToast]
  );

  const deleteWheelOfLifeSnapshot = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        wheelOfLifeSnapshots: (prev.wheelOfLifeSnapshots ?? []).filter((s) => s.id !== id),
      }));
      showToast('Snapshot removido.');
    },
    [showToast]
  );

  // --- NOTES ---
  const addNote: PlannerContextValue['addNote'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const note: NoteItem = {
        id: generateId('note'),
        title: input.title.trim() || 'Nota rápida',
        content: input.content,
        pillarId: input.pillarId,
        tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
        pinned: Boolean(input.pinned),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
      showToast('Nota salva no caderno.', 'success');
      return note;
    },
    [showToast]
  );

  const updateNote = useCallback((id: string, patch: Partial<NoteItem>) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const deleteNote = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast('Nota excluída.');
    },
    [showToast]
  );

  const toggleNotePin = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  }, []);

  // --- WISHLIST ---
  const addWishlistItem: PlannerContextValue['addWishlistItem'] = useCallback(
    (input) => {
      const trimmed = input.title.trim();
      if (!trimmed) return;
      const item: WishlistItem = {
        id: generateId('wish'),
        title: trimmed,
        category: input.category,
        priority: input.priority,
        estimatedPrice:
          typeof input.estimatedPrice === 'number' && !Number.isNaN(input.estimatedPrice)
            ? input.estimatedPrice
            : undefined,
        url: input.url?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        acquired: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, wishlist: [item, ...prev.wishlist] }));
      showToast('Item adicionado à Lista de Desejos.', 'success');
    },
    [showToast]
  );

  const updateWishlistItem = useCallback((id: string, patch: Partial<WishlistItem>) => {
    setState((prev) => ({
      ...prev,
      wishlist: prev.wishlist.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  }, []);

  const deleteWishlistItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.filter((w) => w.id !== id),
      }));
      showToast('Item removido da Lista de Desejos.');
    },
    [showToast]
  );

  const toggleWishlistAcquired = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.map((w) => (w.id === id ? { ...w, acquired: !w.acquired } : w)),
      }));
      showToast('Status do desejo atualizado.');
    },
    [showToast]
  );

  // --- INBOX TRIAGE ---
  const addInboxItem = useCallback(
    (text: string, pillar: PillarId | null) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const item: InboxItem = {
        id: generateId('inb'),
        text: trimmed,
        pillar,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, inbox: [item, ...prev.inbox] }));
      showToast('Capturado na Caixa de Entrada.', 'success');
    },
    [showToast]
  );

  const deleteInboxItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        inbox: prev.inbox.filter((i) => i.id !== id),
      }));
      showToast('Item descartado da Inbox.');
    },
    [showToast]
  );

  const convertInboxToTask: PlannerContextValue['convertInboxToTask'] = useCallback(
    (id, options) => {
      const item = state.inbox.find((i) => i.id === id);
      if (!item) return;

      const cleanDue = options?.dueDate?.trim() || undefined;
      const plannedDay =
        cleanDue && /^\d{4}-\d{2}-\d{2}$/.test(cleanDue)
          ? parseDateKey(cleanDue).getDay()
          : null;

      const newTask: Task = {
        id: generateId('task'),
        title: item.text,
        pillar: options?.pillar ?? item.pillar ?? 'focus',
        durationMinutes: options?.durationMinutes ?? 30,
        completed: false,
        isTodayTop3: false,
        plannedDay,
        dueDate: cleanDue,
        recurrence: 'none',
        impact: 'medium',
        effort: 'low',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        inbox: prev.inbox.filter((i) => i.id !== id),
      }));
      showToast(
        cleanDue ? 'Convertido em tarefa datada no Planejamento.' : 'Convertido em tarefa da semana.',
        'success'
      );
    },
    [state.inbox, showToast]
  );

  const convertInboxToProject = useCallback(
    (id: string, targetProjectId?: string) => {
      const item = state.inbox.find((i) => i.id === id);
      if (!item) return;

      if (targetProjectId) {
        setState((prev) => ({
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === targetProjectId
              ? { ...p, nextAction: item.text, updatedAt: new Date().toISOString() }
              : p
          ),
          inbox: prev.inbox.filter((i) => i.id !== id),
        }));
        showToast('Definido como próximo passo do projeto.', 'success');
      } else {
        const newProj: Project = {
          id: generateId('proj'),
          title: item.text.length > 52 ? `${item.text.slice(0, 49)}...` : item.text,
          pillar: item.pillar ?? 'focus',
          status: 'incubator',
          progress: 0,
          nextAction: item.text,
          nextActionDuration: 30,
          updatedAt: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          projects: [newProj, ...prev.projects],
          inbox: prev.inbox.filter((i) => i.id !== id),
        }));
        showToast('Movido para Projetos (Incubadora).', 'success');
      }
    },
    [state.inbox, showToast]
  );

  const convertInboxToNote = useCallback(
    (id: string) => {
      const item = state.inbox.find((i) => i.id === id);
      if (!item) return;
      const now = new Date().toISOString();
      const title = item.text.length > 56 ? `${item.text.slice(0, 53)}...` : item.text;
      const note: NoteItem = {
        id: generateId('note'),
        title,
        content: item.text,
        pillarId: item.pillar,
        tags: ['triagem'],
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        notes: [note, ...prev.notes],
        inbox: prev.inbox.filter((i) => i.id !== id),
      }));
      showToast('Convertido em Nota Permanente.', 'success');
    },
    [state.inbox, showToast]
  );

  const convertInboxToWishlist = useCallback(
    (id: string) => {
      const item = state.inbox.find((i) => i.id === id);
      if (!item) return;
      const wish: WishlistItem = {
        id: generateId('wish'),
        title: item.text,
        category:
          item.pillar === 'dev'
            ? 'setup_tech'
            : item.pillar === 'academic' || item.pillar === 'school'
              ? 'books_courses'
              : 'personal',
        priority: 'medium',
        acquired: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        wishlist: [wish, ...prev.wishlist],
        inbox: prev.inbox.filter((i) => i.id !== id),
      }));
      showToast('Adicionado à Lista de Desejos.', 'success');
    },
    [state.inbox, showToast]
  );

  // --- WEEKLY REVIEW ---
  const updateWeeklyReview = useCallback((patch: Partial<WeeklyReviewProgress>) => {
    setState((prev) => ({
      ...prev,
      weeklyReview: {
        ...prev.weeklyReview,
        ...patch,
      },
    }));
  }, []);

  const resetWeeklyReview = useCallback(() => {
    setState((prev) => ({
      ...prev,
      weeklyReview: {
        step1InboxZero: false,
        step2PendingTasks: false,
        step3AuditProjects: false,
        step4NextWeekPlan: false,
      },
    }));
  }, []);

  // --- WAVE 2: AUTOCUIDADO (DESAFIOS, TREINOS, REFEIÇÕES) ---
  const addChallenge: PlannerContextValue['addChallenge'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const newChallenge: Challenge = {
        id: generateId('chal'),
        title: input.title.trim(),
        durationDays: Math.max(1, Math.min(365, Math.round(input.durationDays || 21))),
        startDate: input.startDate || getTodayDateKey(),
        pillarId: input.pillarId ?? 'personal',
        completedDates: [],
        status: 'active',
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        challenges: [newChallenge, ...prev.challenges],
      }));
      showToast(`Desafio "${newChallenge.title}" iniciado!`, 'success');
    },
    [showToast]
  );

  const updateChallenge: PlannerContextValue['updateChallenge'] = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        challenges: prev.challenges.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
      showToast('Desafio atualizado.', 'success');
    },
    [showToast]
  );

  const deleteChallenge = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        challenges: prev.challenges.filter((c) => c.id !== id),
      }));
      showToast('Desafio removido.');
    },
    [showToast]
  );

  const toggleChallengeDate = useCallback(
    (id: string, dateKey?: string) => {
      const targetKey = dateKey ?? getTodayDateKey();
      let completedCycleTitle: string | null = null;

      setState((prev) => ({
        ...prev,
        challenges: prev.challenges.map((c) => {
          if (c.id !== id) return c;
          const exists = c.completedDates.includes(targetKey);
          const nextDates = exists
            ? c.completedDates.filter((d) => d !== targetKey)
            : [...c.completedDates, targetKey].sort();

          const updated: Challenge = { ...c, completedDates: nextDates };
          const dayList = getChallengeDayList(updated);
          const allDone = dayList.length > 0 && dayList.every((d) => d.isCompleted);

          if (allDone && c.status === 'active') {
            completedCycleTitle = c.title;
            return { ...updated, status: 'completed' };
          }
          if (!allDone && c.status === 'completed') {
            return { ...updated, status: 'active' };
          }
          return updated;
        }),
      }));

      if (completedCycleTitle) {
        showToast(`Parabéns! Desafio "${completedCycleTitle}" concluído 100%!`, 'success');
      }
    },
    [showToast]
  );

  const updateWorkoutDay: PlannerContextValue['updateWorkoutDay'] = useCallback(
    (dayOfWeek, patch) => {
      setState((prev) => ({
        ...prev,
        workoutPlan: prev.workoutPlan.map((w) =>
          w.dayOfWeek === dayOfWeek ? { ...w, ...patch } : w
        ),
      }));
    },
    []
  );

  const toggleWorkoutExercise = useCallback((dayOfWeek: DayOfWeekIndex, exerciseId: string) => {
    setState((prev) => ({
      ...prev,
      workoutPlan: prev.workoutPlan.map((w) =>
        w.dayOfWeek === dayOfWeek
          ? {
              ...w,
              exercises: w.exercises.map((ex) =>
                ex.id === exerciseId ? { ...ex, done: !ex.done } : ex
              ),
            }
          : w
      ),
    }));
  }, []);

  const updateWorkoutExerciseImage = useCallback(
    (dayOfWeek: DayOfWeekIndex, exerciseId: string, imageUrl?: string) => {
      setState((prev) => ({
        ...prev,
        workoutPlan: prev.workoutPlan.map((w) =>
          w.dayOfWeek === dayOfWeek
            ? {
                ...w,
                exercises: w.exercises.map((ex) =>
                  ex.id === exerciseId ? { ...ex, imageUrl } : ex
                ),
              }
            : w
        ),
      }));
    },
    []
  );

  const toggleWorkoutDayCompleted = useCallback(
    (dayOfWeek: DayOfWeekIndex, dateKey?: string) => {
      const targetKey = dateKey ?? getTodayDateKey();
      const dayId = String(dayOfWeek);
      let markedDone = false;

      setState((prev) => {
        const targetDay = prev.workoutPlan.find((w) => w.dayOfWeek === dayOfWeek);
        const alreadyDone = targetDay ? targetDay.completedDates.includes(targetKey) : false;

        let nextWorkoutLogs = prev.workoutLogs;
        const nextWorkoutPlan = prev.workoutPlan.map((w) => {
          if (w.dayOfWeek !== dayOfWeek) return w;
          if (alreadyDone) {
            return {
              ...w,
              completedDates: w.completedDates.filter((d) => d !== targetKey),
            };
          }
          markedDone = true;
          return {
            ...w,
            completedDates: [...w.completedDates, targetKey].sort(),
            // Reset internal exercise checkboxes cleanly for next week's cycle
            exercises: w.exercises.map((ex) => ({ ...ex, done: false })),
          };
        });

        if (alreadyDone) {
          nextWorkoutLogs = prev.workoutLogs.filter(
            (log) => !(log.date === targetKey && log.workoutDayId === dayId)
          );
        } else if (targetDay) {
          const existsSameDayLog = prev.workoutLogs.some(
            (log) => log.date === targetKey && log.workoutDayId === dayId
          );
          if (!existsSameDayLog) {
            const totalExercises = targetDay.exercises.length;
            const checkedCount = targetDay.exercises.filter((ex) => ex.done).length;
            const completedExercises =
              totalExercises === 0 ? 0 : checkedCount > 0 ? checkedCount : totalExercises;

            const newLog: WorkoutLog = {
              id: generateId('wlog'),
              date: targetKey,
              workoutDayId: dayId,
              workoutName:
                targetDay.title.trim() ||
                (targetDay.isRestDay ? 'Descanso Ativo' : 'Treino do Dia'),
              completedExercises,
              totalExercises,
              durationMinutes: targetDay.durationMinutes,
            };
            nextWorkoutLogs = [newLog, ...prev.workoutLogs].sort((a, b) =>
              b.date.localeCompare(a.date)
            );
          }
        }

        return {
          ...prev,
          workoutPlan: nextWorkoutPlan,
          workoutLogs: nextWorkoutLogs,
        };
      });

      if (markedDone) {
        showToast('Treino concluído e registrado no histórico!', 'success');
      } else {
        showToast('Registro do treino desmarcado.');
      }
    },
    [showToast]
  );

  const addWorkoutLog: PlannerContextValue['addWorkoutLog'] = useCallback(
    (input) => {
      const newLog: WorkoutLog = {
        id: generateId('wlog'),
        date: input.date,
        workoutDayId: input.workoutDayId,
        workoutName: input.workoutName.trim() || 'Treino Registrado',
        completedExercises: Math.max(0, Math.round(input.completedExercises)),
        totalExercises: Math.max(0, Math.round(input.totalExercises)),
        completedSets:
          typeof input.completedSets === 'number' && Number.isFinite(input.completedSets)
            ? Math.max(0, Math.round(input.completedSets))
            : undefined,
        totalSets:
          typeof input.totalSets === 'number' && Number.isFinite(input.totalSets)
            ? Math.max(0, Math.round(input.totalSets))
            : undefined,
        durationMinutes:
          typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)
            ? Math.max(0, Math.round(input.durationMinutes))
            : undefined,
        durationSeconds:
          typeof input.durationSeconds === 'number' && Number.isFinite(input.durationSeconds)
            ? Math.max(0, Math.round(input.durationSeconds))
            : undefined,
        effortLevel: input.effortLevel,
        notes: input.notes?.trim() ? input.notes.trim() : undefined,
      };

      const parsedDow = Number(input.workoutDayId);
      const hasMatchingDow =
        /^[0-6]$/.test(input.workoutDayId) && Number.isInteger(parsedDow);

      setState((prev) => ({
        ...prev,
        workoutLogs: [newLog, ...prev.workoutLogs].sort((a, b) =>
          b.date.localeCompare(a.date)
        ),
        workoutPlan: hasMatchingDow
          ? prev.workoutPlan.map((w) => {
              if (w.dayOfWeek !== parsedDow) return w;
              const nextCompletedDates = w.completedDates.includes(newLog.date)
                ? w.completedDates
                : [...w.completedDates, newLog.date].sort();
              const isToday = newLog.date === getTodayDateKey();
              return {
                ...w,
                completedDates: nextCompletedDates,
                exercises: isToday ? w.exercises.map((ex) => ({ ...ex, done: false })) : w.exercises,
              };
            })
          : prev.workoutPlan,
      }));

      return newLog;
    },
    []
  );

  const startFocusedWorkout = useCallback(
    (dayOfWeek: DayOfWeekIndex) => {
      // If there's already an active session for this same workout day, simply resume it
      if (activeWorkoutSession && activeWorkoutSession.dayOfWeek === dayOfWeek) {
        setWorkoutPlayerOpen(true);
        return;
      }

      const plan = state.workoutPlan.find((w) => w.dayOfWeek === dayOfWeek);
      if (!plan) return;

      const session = createFocusedWorkoutSession(plan, dayOfWeek);
      setActiveWorkoutSession(session);
      setWorkoutPlayerOpen(true);
    },
    [activeWorkoutSession, state.workoutPlan]
  );

  const resumeFocusedWorkout = useCallback(() => {
    if (activeWorkoutSession) {
      setWorkoutPlayerOpen(true);
    }
  }, [activeWorkoutSession]);

  const minimizeFocusedWorkout = useCallback(() => {
    setWorkoutPlayerOpen(false);
  }, []);

  const updateActiveWorkoutSession = useCallback(
    (updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => {
      setActiveWorkoutSession((prev) => (prev ? updater(prev) : null));
    },
    []
  );

  const discardFocusedWorkout = useCallback(() => {
    setWorkoutPlayerOpen(false);
    setActiveWorkoutSession(null);
    showToast('Sessão de treino descartada.');
  }, [showToast]);

  const completeFocusedWorkout = useCallback(
    (summary: { effortLevel: WorkoutEffortLevel; notes?: string }) => {
      if (!activeWorkoutSession) return;
      const elapsedMs = getSessionElapsedMs(activeWorkoutSession, Date.now());
      const elapsedSeconds = Math.max(1, Math.round(elapsedMs / 1000));
      const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
      const progress = getSessionProgress(activeWorkoutSession);

      addWorkoutLog({
        date: getTodayDateKey(),
        workoutDayId: String(activeWorkoutSession.dayOfWeek),
        workoutName: activeWorkoutSession.workoutTitle,
        completedExercises: progress.completedExercises,
        totalExercises: progress.totalExercises,
        completedSets: progress.completedSets,
        totalSets: progress.totalSets,
        durationMinutes,
        durationSeconds: elapsedSeconds,
        effortLevel: summary.effortLevel,
        notes: summary.notes?.trim() || undefined,
      });

      setWorkoutPlayerOpen(false);
      setActiveWorkoutSession(null);
      showToast('Treino concluído e salvo no histórico!', 'success');
    },
    [activeWorkoutSession, addWorkoutLog, showToast]
  );

  const deleteWorkoutLog = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.workoutLogs.find((l) => l.id === id);
        const remainingLogs = prev.workoutLogs.filter((l) => l.id !== id);
        if (!target) return prev;

        const parsedDow = Number(target.workoutDayId);
        const hasMatchingDow =
          /^[0-6]$/.test(target.workoutDayId) && Number.isInteger(parsedDow);
        const stillHasSameDayLog = remainingLogs.some(
          (l) => l.date === target.date && l.workoutDayId === target.workoutDayId
        );

        return {
          ...prev,
          workoutLogs: remainingLogs,
          workoutPlan:
            hasMatchingDow && !stillHasSameDayLog
              ? prev.workoutPlan.map((w) =>
                  w.dayOfWeek === parsedDow
                    ? {
                        ...w,
                        completedDates: w.completedDates.filter((d) => d !== target.date),
                      }
                    : w
                )
              : prev.workoutPlan,
        };
      });
      showToast('Registro de treino removido do histórico.');
    },
    [showToast]
  );

  const updateMealDay: PlannerContextValue['updateMealDay'] = useCallback((dayOfWeek, patch) => {
    setState((prev) => ({
      ...prev,
      mealPlan: prev.mealPlan.map((m) => (m.dayOfWeek === dayOfWeek ? { ...m, ...patch } : m)),
    }));
  }, []);

  const copyMealDayTo = useCallback(
    (sourceDow: DayOfWeekIndex, targetDows: DayOfWeekIndex[]) => {
      const targetSet = new Set(targetDows);
      setState((prev) => {
        const source = prev.mealPlan.find((m) => m.dayOfWeek === sourceDow);
        if (!source) return prev;
        return {
          ...prev,
          mealPlan: prev.mealPlan.map((m) =>
            targetSet.has(m.dayOfWeek)
              ? {
                  ...m,
                  breakfast: source.breakfast,
                  lunch: source.lunch,
                  dinner: source.dinner,
                  notes: source.notes,
                  breakfastImage: source.breakfastImage,
                  lunchImage: source.lunchImage,
                  dinnerImage: source.dinnerImage,
                }
              : m
          ),
        };
      });
      const dayLabel = DAYS_OF_WEEK.find((d) => d.id === sourceDow)?.full ?? 'Dia';
      showToast(`Cardápio de ${dayLabel} replicado com sucesso.`, 'success');
    },
    [showToast]
  );

  const duplicateMealPlanToNote = useCallback(() => {
    const now = new Date().toISOString();
    const todayShort = formatDateKeyShortPT(getTodayDateKey());
    const lines: string[] = [];

    const formatMealWithMedia = (label: string, text: string, image?: string) => {
      const cleanText = text.trim();
      if (!cleanText && !image) return null;
      const base = cleanText ? `${label}: ${cleanText}` : `${label}: (com foto)`;
      if (!image) return base;
      if (/^https?:\/\//i.test(image)) return `${base} (${image})`;
      return `${base} [foto salva]`;
    };

    for (const d of WEEK_DAYS_MON_FIRST) {
      const meal = state.mealPlan.find((m) => m.dayOfWeek === d.id);
      if (!meal) continue;
      const parts: string[] = [];
      const b = formatMealWithMedia('Café', meal.breakfast, meal.breakfastImage);
      const l = formatMealWithMedia('Almoço', meal.lunch, meal.lunchImage);
      const dn = formatMealWithMedia('Jantar', meal.dinner, meal.dinnerImage);
      if (b) parts.push(b);
      if (l) parts.push(l);
      if (dn) parts.push(dn);
      if (meal.notes.trim()) parts.push(`Obs.: ${meal.notes.trim()}`);
      if (parts.length > 0) {
        lines.push(`${d.full}: ${parts.join(' · ')}`);
      }
    }

    const note: NoteItem = {
      id: generateId('note'),
      title: `Cardápio Semanal (${todayShort})`,
      content:
        lines.length > 0
          ? `${lines.join('\n')}\n\n- [ ] Conferir despensa\n- [ ] Atualizar lista de compras`
          : 'Cardápio semanal em aberto.',
      pillarId: 'personal',
      tags: ['cardápio', 'autocuidado'],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };

    setState((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
    }));
    showToast('Cópia do cardápio semanal salva em Anotações!', 'success');
  }, [state.mealPlan, showToast]);

  const clearMealPlan = useCallback(() => {
    setState((prev) => ({
      ...prev,
      mealPlan: createEmptyMealPlan(),
    }));
    showToast('Cardápio semanal e fotos limpos.');
  }, [showToast]);

  // --- WAVE 3: ESTILO DE VIDA (APRENDIZADO, VIAGENS, CASA, PESSOAS) ---
  const addLearningItem: PlannerContextValue['addLearningItem'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const progress = Math.max(0, Math.min(100, Math.round(input.progressPercent)));
      const item: LearningItem = {
        id: generateId('learn'),
        title: input.title.trim(),
        type: input.type,
        pillarId: input.pillarId,
        status: progress === 100 ? 'completed' : input.status,
        progressPercent: progress,
        nextAction: input.nextAction.trim(),
        externalUrl: input.externalUrl?.trim() || undefined,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        learningItems: [item, ...prev.learningItems],
      }));
      showToast('Item de aprendizado adicionado.', 'success');
    },
    [showToast]
  );

  const updateLearningItem: PlannerContextValue['updateLearningItem'] = useCallback(
    (id, patch) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        learningItems: prev.learningItems.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...patch, updatedAt: now };
          if (typeof patch.progressPercent === 'number') {
            next.progressPercent = Math.max(0, Math.min(100, Math.round(patch.progressPercent)));
            if (next.progressPercent === 100 && !patch.status) {
              next.status = 'completed';
            } else if (next.progressPercent > 0 && next.status === 'queue' && !patch.status) {
              next.status = 'in_progress';
            } else if (next.progressPercent < 100 && next.status === 'completed' && !patch.status) {
              next.status = 'in_progress';
            }
          }
          return next;
        }),
      }));
    },
    []
  );

  const deleteLearningItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        learningItems: prev.learningItems.filter((item) => item.id !== id),
      }));
      showToast('Item de aprendizado removido.');
    },
    [showToast]
  );

  const promoteLearningNextActionToToday: PlannerContextValue['promoteLearningNextActionToToday'] =
    useCallback(
      (id) => {
        const item = state.learningItems.find((l) => l.id === id);
        if (!item) return { ok: false, reason: 'Item não encontrado.' };
        const actionTitle = item.nextAction.trim() || item.title;
        return addTask({
          title: actionTitle,
          pillar: item.pillarId,
          durationMinutes: 45,
          plannedDay: getTodayDayOfWeek(),
          dueDate: getTodayDateKey(),
          impact: 'high',
          effort: 'medium',
          externalUrl: item.externalUrl,
          isTodayTop3: true,
        });
      },
      [state.learningItems, addTask]
    );

  const addTrip: PlannerContextValue['addTrip'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const newTrip: Trip = {
        id: generateId('trip'),
        destination: input.destination.trim(),
        startDate: input.startDate || getTodayDateKey(),
        endDate: input.endDate || input.startDate || getTodayDateKey(),
        status: input.status,
        itinerary: input.itinerary ?? [],
        packingList: input.packingList ?? [],
        links: input.links ?? [],
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        trips: [newTrip, ...prev.trips],
      }));
      showToast(`Viagem "${newTrip.destination}" criada!`, 'success');
      return newTrip;
    },
    [showToast]
  );

  const updateTrip: PlannerContextValue['updateTrip'] = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTrip = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.filter((t) => t.id !== id),
      }));
      showToast('Viagem removida.');
    },
    [showToast]
  );

  const toggleTripPackingItem = useCallback((tripId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId
          ? {
              ...t,
              packingList: t.packingList.map((pk) =>
                pk.id === itemId ? { ...pk, packed: !pk.packed } : pk
              ),
            }
          : t
      ),
    }));
  }, []);

  const resetTripPackingList = useCallback(
    (tripId: string) => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === tripId
            ? {
                ...t,
                packingList: t.packingList.map((pk) => ({ ...pk, packed: false })),
              }
            : t
        ),
      }));
      showToast('Checklist de bagagem reiniciado para reutilização.', 'success');
    },
    [showToast]
  );

  const addHomeMaintenance: PlannerContextValue['addHomeMaintenance'] = useCallback(
    (input) => {
      const type: HomeMaintenanceType = input.type === 'one_time' ? 'one_time' : 'recurring';
      const cost =
        typeof input.cost === 'number' && Number.isFinite(input.cost) && input.cost >= 0
          ? input.cost
          : undefined;
      const notes = input.notes?.trim() || undefined;
      const externalUrl = input.externalUrl?.trim() || undefined;

      let item: HomeMaintenance;
      if (type === 'one_time') {
        const status: HomeMaintenanceStatus =
          input.status === 'completed' ? 'completed' : 'pending';
        const lastDoneDate =
          status === 'completed'
            ? input.lastDoneDate || getTodayDateKey()
            : input.lastDoneDate || undefined;
        const nextDueDate = status === 'completed' ? undefined : input.nextDueDate || undefined;

        item = {
          id: generateId('home'),
          title: input.title.trim(),
          area: input.area,
          type: 'one_time',
          status,
          frequencyDays: undefined,
          lastDoneDate,
          nextDueDate,
          cost,
          notes,
          externalUrl,
        };
      } else {
        const freq = Math.max(1, Math.round(input.frequencyDays || 30));
        const lastDone = input.lastDoneDate || getTodayDateKey();
        const nextDue = input.nextDueDate || addDaysToDateKey(lastDone, freq);
        item = {
          id: generateId('home'),
          title: input.title.trim(),
          area: input.area,
          type: 'recurring',
          frequencyDays: freq,
          lastDoneDate: lastDone,
          nextDueDate: nextDue,
          cost,
          notes,
          externalUrl,
        };
      }

      setState((prev) => ({
        ...prev,
        homeMaintenances: [item, ...prev.homeMaintenances],
      }));
      showToast(
        type === 'one_time' && item.status === 'completed'
          ? 'Manutenção avulsa registrada no histórico.'
          : 'Manutenção cadastrada.',
        'success'
      );
    },
    [showToast]
  );

  const updateHomeMaintenance: PlannerContextValue['updateHomeMaintenance'] = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        homeMaintenances: prev.homeMaintenances.map((m) => {
          if (m.id !== id) return m;
          const nextType: HomeMaintenanceType =
            patch.type !== undefined ? patch.type : getHomeMaintenanceType(m);

          if (nextType === 'one_time') {
            const nextStatus: HomeMaintenanceStatus =
              patch.status !== undefined
                ? patch.status
                : m.status === 'completed'
                  ? 'completed'
                  : 'pending';
            const rawLastDone =
              'lastDoneDate' in patch ? patch.lastDoneDate : m.lastDoneDate;
            const nextLastDone =
              nextStatus === 'completed' ? rawLastDone || getTodayDateKey() : rawLastDone;
            const nextDueDate =
              nextStatus === 'completed'
                ? undefined
                : 'nextDueDate' in patch
                  ? patch.nextDueDate
                  : m.nextDueDate;

            return {
              ...m,
              ...patch,
              type: 'one_time',
              status: nextStatus,
              frequencyDays: undefined,
              lastDoneDate: nextLastDone,
              nextDueDate,
            };
          }

          const nextFreq =
            typeof patch.frequencyDays === 'number' && Number.isFinite(patch.frequencyDays)
              ? Math.max(1, Math.round(patch.frequencyDays))
              : m.frequencyDays ?? 30;
          const nextLastDone =
            ('lastDoneDate' in patch ? patch.lastDoneDate : m.lastDoneDate) || getTodayDateKey();
          const nextDueDate =
            'nextDueDate' in patch && patch.nextDueDate
              ? patch.nextDueDate
              : patch.frequencyDays !== undefined ||
                  patch.lastDoneDate !== undefined ||
                  patch.type === 'recurring' ||
                  !m.nextDueDate
                ? addDaysToDateKey(nextLastDone, nextFreq)
                : m.nextDueDate;

          return {
            ...m,
            ...patch,
            type: 'recurring',
            status: undefined,
            frequencyDays: nextFreq,
            lastDoneDate: nextLastDone,
            nextDueDate,
          };
        }),
      }));
      showToast('Manutenção atualizada.', 'success');
    },
    [showToast]
  );

  const deleteHomeMaintenance = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        homeMaintenances: prev.homeMaintenances.filter((m) => m.id !== id),
      }));
      showToast('Manutenção removida.');
    },
    [showToast]
  );

  const logHomeMaintenanceToday = useCallback(
    (id: string) => {
      const todayKey = getTodayDateKey();
      let nextDateFormatted = '';
      let wasOneTime = false;
      setState((prev) => ({
        ...prev,
        homeMaintenances: prev.homeMaintenances.map((m) => {
          if (m.id !== id) return m;
          if (getHomeMaintenanceType(m) === 'one_time') {
            wasOneTime = true;
            return {
              ...m,
              status: 'completed',
              lastDoneDate: todayKey,
              nextDueDate: undefined,
            };
          }
          const freq = m.frequencyDays && m.frequencyDays >= 1 ? m.frequencyDays : 30;
          const nextDue = addDaysToDateKey(todayKey, freq);
          nextDateFormatted = formatDateKeyShortPT(nextDue);
          return {
            ...m,
            lastDoneDate: todayKey,
            nextDueDate: nextDue,
          };
        }),
      }));
      showToast(
        wasOneTime
          ? 'Manutenção concluída e salva no histórico!'
          : nextDateFormatted
            ? `Execução registrada! Próximo ciclo em ${nextDateFormatted}.`
            : 'Execução registrada hoje!',
        'success'
      );
    },
    [showToast]
  );

  const addPerson: PlannerContextValue['addPerson'] = useCallback(
    (input) => {
      const person: PersonEntry = {
        id: generateId('person'),
        name: input.name.trim(),
        relationship: input.relationship,
        birthday: input.birthday?.trim() || undefined,
        importantDates: input.importantDates ?? [],
        giftIdeas: input.giftIdeas ?? [],
        lastContactDate: input.lastContactDate || undefined,
        notes: input.notes?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        people: [person, ...prev.people],
      }));
      showToast(`${person.name} adicionado(a) em Pessoas.`, 'success');
    },
    [showToast]
  );

  const updatePerson: PlannerContextValue['updatePerson'] = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        people: prev.people.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      showToast('Contato atualizado.', 'success');
    },
    [showToast]
  );

  const deletePerson = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        people: prev.people.filter((p) => p.id !== id),
      }));
      showToast('Contato removido.');
    },
    [showToast]
  );

  const markPersonContactToday = useCallback(
    (id: string) => {
      const todayKey = getTodayDateKey();
      setState((prev) => ({
        ...prev,
        people: prev.people.map((p) =>
          p.id === id ? { ...p, lastContactDate: todayKey } : p
        ),
      }));
      showToast('Contato registrado para hoje!', 'success');
    },
    [showToast]
  );

  const addPersonGiftIdea = useCallback(
    (id: string, idea: string) => {
      const trimmed = idea.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        people: prev.people.map((p) =>
          p.id === id ? { ...p, giftIdeas: [...p.giftIdeas, trimmed] } : p
        ),
      }));
      showToast('Ideia de presente anotada.', 'success');
    },
    [showToast]
  );

  const removePersonGiftIdea = useCallback((id: string, ideaIndex: number) => {
    setState((prev) => ({
      ...prev,
      people: prev.people.map((p) =>
        p.id === id
          ? { ...p, giftIdeas: p.giftIdeas.filter((_, idx) => idx !== ideaIndex) }
          : p
      ),
    }));
  }, []);

  const promoteGiftIdeaToWishlist = useCallback(
    (personId: string, idea: string) => {
      const person = state.people.find((p) => p.id === personId);
      const trimmed = idea.trim();
      if (!trimmed) return;
      addWishlistItem({
        title: trimmed,
        category: 'personal',
        priority: 'medium',
        notes: person ? `Ideia de presente para ${person.name}` : 'Ideia de presente',
      });
    },
    [state.people, addWishlistItem]
  );

  // --- PORTABILITY ---
  const exportBackupJson = useCallback(() => {
    const exportedAt = new Date().toISOString();
    const stateWithTimestamp: PlannerState = {
      ...state,
      settings: {
        ...state.settings,
        lastBackupAt: exportedAt,
      },
    };
    const json = plannerRepository.exportJson(stateWithTimestamp);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateSlug = getTodayDateKey();
    const safeAppSlug = (state.settings.appName || 'nexusplanner')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `${safeAppSlug}-backup-${dateSlug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupAt: exportedAt,
      },
    }));
    showToast('Backup JSON exportado com sucesso.', 'success');
    window.dispatchEvent(
      new CustomEvent('vertex:backup-completed', { detail: { action: 'export' } })
    );
  }, [state, showToast]);

  const importBackupJson = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const restored = plannerRepository.parseImportedJson(rawJson);
        setState(restored);
        showToast('Backup restaurado com sucesso!', 'success');
        window.dispatchEvent(
          new CustomEvent('vertex:backup-completed', { detail: { action: 'import' } })
        );
        return { ok: true };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Falha ao ler arquivo JSON de backup.';
        showToast(message, 'error');
        return { ok: false, error: message };
      }
    },
    [showToast]
  );

  const resetWithSeedData = useCallback(() => {
    const fresh = plannerRepository.resetToSeed(
      state.settings.theme,
      state.settings.colorTheme ?? 'obsidian'
    );
    setState(fresh);
    showToast('Dados de exemplo carregados.', 'success');
  }, [state.settings.theme, state.settings.colorTheme, showToast]);

  const clearAllLocalData = useCallback(() => {
    const clean = plannerRepository.clearAllData(
      state.settings.theme,
      state.settings.colorTheme ?? 'obsidian'
    );
    setState(clean);
    showToast('Todos os dados locais foram limpos com sucesso.', 'warning');
  }, [state.settings.theme, state.settings.colorTheme, showToast]);

  // Opt-in Local Browser Notifications (requests permission ONLY when toggled on by user)
  const toggleNotificationsEnabled = useCallback(async () => {
    if (state.settings.notificationsEnabled) {
      updateSettings({ notificationsEnabled: false });
      showToast('Notificações locais desativadas.');
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Seu navegador não suporta notificações locais.', 'warning');
      return;
    }

    if (Notification.permission === 'denied') {
      showToast('Permissão bloqueada no navegador. Libere nas configurações do site.', 'warning');
      return;
    }

    let permission: NotificationPermission = Notification.permission;
    if (permission !== 'granted') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = 'denied';
      }
    }

    if (permission === 'granted') {
      updateSettings({ notificationsEnabled: true });
      showToast('Notificações locais ativadas!', 'success');
    } else {
      updateSettings({ notificationsEnabled: false });
      showToast('Permissão de notificação não concedida.', 'warning');
    }
  }, [state.settings.notificationsEnabled, updateSettings, showToast]);

  const sendTestNotification = useCallback(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Notificações não disponíveis neste navegador.', 'warning');
      return;
    }
    if (Notification.permission !== 'granted') {
      showToast('Ative as notificações locais primeiro.', 'warning');
      return;
    }
    const todayKey = getTodayDateKey();
    const pendingTop3 = top3Slots.filter((t) => t && !t.completed).length;
    const overdueHome = state.homeMaintenances.filter((m) => {
      const u = getHomeMaintenanceUrgency(m, todayKey);
      return u.status === 'overdue' || (u.status === 'due_soon' && u.daysDiff <= 0);
    }).length;

    const appName = state.settings.appName.trim() || 'NexusPlanner';
    const parts: string[] = [];
    if (pendingTop3 > 0) {
      parts.push(`${pendingTop3} ${pendingTop3 === 1 ? 'prioridade pendente' : 'prioridades pendentes'} no Top 3`);
    } else {
      parts.push('Top 3 de hoje em dia');
    }
    if (overdueHome > 0) {
      parts.push(`${overdueHome} ${overdueHome === 1 ? 'manutenção de Casa vencida' : 'manutenções de Casa vencidas'}`);
    }

    try {
      new Notification(`${appName} · Radar do Dia`, {
        body: `${parts.join(' · ')}.`,
        icon: '/pwa-192x192.png',
      });
      showToast('Lembrete local enviado!', 'success');
    } catch {
      showToast('Não foi possível disparar a notificação neste contexto.', 'warning');
    }
  }, [top3Slots, state.homeMaintenances, state.settings.appName, showToast]);

  // --- PHASE 2: ECOSYSTEM DOCK APPS ---
  const addEcosystemApp: PlannerContextValue['addEcosystemApp'] = useCallback(
    (input) => {
      const name = input.name.trim();
      const url = input.url.trim();
      if (!name || !url) return;
      const app: EcosystemApp = {
        id: generateId('eco'),
        name,
        url,
        description: input.description?.trim() || undefined,
        color: input.color || '#8057E3',
        category: input.category,
      };
      setState((prev) => ({
        ...prev,
        ecosystemApps: [...prev.ecosystemApps, app],
      }));
      showToast(`"${name}" adicionado ao Dock do Ecossistema.`, 'success');
    },
    [showToast]
  );

  const updateEcosystemApp: PlannerContextValue['updateEcosystemApp'] = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        ecosystemApps: prev.ecosystemApps.map((app) =>
          app.id === id
            ? {
                ...app,
                ...patch,
                name: patch.name !== undefined ? patch.name.trim() || app.name : app.name,
                url: patch.url !== undefined ? patch.url.trim() || app.url : app.url,
                description:
                  patch.description !== undefined
                    ? patch.description.trim() || undefined
                    : app.description,
              }
            : app
        ),
      }));
      showToast('Atalho atualizado.', 'success');
    },
    [showToast]
  );

  const deleteEcosystemApp = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        ecosystemApps: prev.ecosystemApps.filter((app) => app.id !== id),
      }));
      showToast('Atalho removido do Ecossistema.');
    },
    [showToast]
  );

  const value: PlannerContextValue = {
    state,
    activeTab,
    setActiveTab,
    planningView,
    setPlanningView,
    reviewSection,
    setReviewSection,
    openReviewSection,
    mobileHubOpen,
    setMobileHubOpen,
    navigateTo,
    toast,
    showToast,
    dismissToast,
    toggleTheme,
    setColorTheme,
    setAccent,
    updateSettings,
    updateUserProfile,
    updateCustomPillar,
    resetCustomPillars,
    top3Slots,
    addTask,
    updateTask,
    duplicateTask,
    toggleTaskCompleted,
    toggleTaskSubtask,
    addTaskFocusMinutes,
    addFocusSession,
    deleteFocusSession,
    deferTaskToTomorrow,
    deferTaskToWeek,
    toggleTomorrowTop3Task,
    completeShutdownDay,
    deleteTask,
    archiveTask,
    promoteTaskToToday,
    removeTaskFromToday,
    promoteProjectNextActionToToday,
    addTimeBlock,
    updateTimeBlock,
    toggleTimeBlockToday,
    duplicateTimeBlock,
    deleteTimeBlock,
    moveTimeBlock,
    addHoliday,
    updateHoliday,
    toggleHolidayEnabled,
    deleteHoliday,
    restoreDefaultHolidays,
    addVacationPeriod,
    updateVacationPeriod,
    deleteVacationPeriod,
    endVacationPeriodToday,
    addActivityTracker,
    updateActivityTracker,
    toggleArchiveActivityTracker,
    deleteActivityTracker,
    logActivity,
    deleteActivityLog,
    toggleHabitDate,
    addHabit,
    updateHabit,
    deleteHabit,
    updateDailyWellbeing,
    addRoutineFlow,
    updateRoutineFlow,
    deleteRoutineFlow,
    toggleRoutineStep,
    resetRoutineFlow,
    toggleRoutineToday,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    focusProjectsCount,
    addProject,
    updateProject,
    duplicateProject,
    deleteProject,
    moveProjectToInbox,
    swapProjectIntoFocus,
    addGoal,
    updateGoal,
    duplicateGoal,
    deleteGoal,
    toggleGoalMilestone,
    addGoalMilestone,
    deleteGoalMilestone,
    addYearMilestone,
    updateYearMilestone,
    deleteYearMilestone,
    updateYearReflection,
    upsertWheelOfLifeSnapshot,
    deleteWheelOfLifeSnapshot,
    addNote,
    updateNote,
    deleteNote,
    toggleNotePin,
    addWishlistItem,
    updateWishlistItem,
    deleteWishlistItem,
    toggleWishlistAcquired,
    addChallenge,
    updateChallenge,
    deleteChallenge,
    toggleChallengeDate,
    updateWorkoutDay,
    toggleWorkoutExercise,
    updateWorkoutExerciseImage,
    toggleWorkoutDayCompleted,
    addWorkoutLog,
    deleteWorkoutLog,
    activeWorkoutSession,
    workoutPlayerOpen,
    startFocusedWorkout,
    resumeFocusedWorkout,
    minimizeFocusedWorkout,
    updateActiveWorkoutSession,
    discardFocusedWorkout,
    completeFocusedWorkout,
    updateMealDay,
    copyMealDayTo,
    duplicateMealPlanToNote,
    clearMealPlan,
    addLearningItem,
    updateLearningItem,
    deleteLearningItem,
    promoteLearningNextActionToToday,
    addTrip,
    updateTrip,
    deleteTrip,
    toggleTripPackingItem,
    resetTripPackingList,
    addHomeMaintenance,
    updateHomeMaintenance,
    deleteHomeMaintenance,
    logHomeMaintenanceToday,
    addPerson,
    updatePerson,
    deletePerson,
    markPersonContactToday,
    addPersonGiftIdea,
    removePersonGiftIdea,
    promoteGiftIdeaToWishlist,
    addEcosystemApp,
    updateEcosystemApp,
    deleteEcosystemApp,
    quickCaptureOpen,
    setQuickCaptureOpen,
    newTaskModalOpen,
    setNewTaskModalOpen,
    focusTaskId,
    focusModalOpen,
    focusLaunchSource,
    activeFocusTimer,
    setActiveFocusTimer,
    openFocusMode,
    closeFocusMode,
    commandPaletteOpen,
    setCommandPaletteOpen,
    shutdownOpen,
    setShutdownOpen,
    ecosystemManagerOpen,
    setEcosystemManagerOpen,
    icsExportOpen,
    setIcsExportOpen,
    holidaysManagerOpen,
    setHolidaysManagerOpen,
    vacationModalOpen,
    editingVacationPeriod,
    openVacationModal,
    closeVacationModal,
    toggleNotificationsEnabled,
    sendTestNotification,
    addInboxItem,
    deleteInboxItem,
    convertInboxToTask,
    convertInboxToProject,
    convertInboxToNote,
    convertInboxToWishlist,
    updateWeeklyReview,
    resetWeeklyReview,
    exportBackupJson,
    importBackupJson,
    resetWithSeedData,
    clearAllLocalData,
    syncStatus,
    lastSyncedAt,
  };

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
};

export function usePlanner() {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used inside PlannerProvider');
  return ctx;
}
