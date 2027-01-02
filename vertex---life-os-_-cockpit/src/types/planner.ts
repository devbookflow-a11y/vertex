export type PillarId = 'focus' | 'school' | 'dev' | 'academic' | 'personal';

export type ProjectStatus = 'focus' | 'waiting' | 'incubator';

export type TimeBlockType = 'fixed' | 'flexible';

export type ImpactLevel = 'high' | 'medium' | 'low';

export type EffortLevel = 'low' | 'medium' | 'high';

export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
export type TaskRecurrence = RecurrenceType;

export type CustomRecurrenceMode = 'interval_days' | 'weekdays' | 'monthly_nth_weekday';
export type MonthlyNthWeek = 1 | 2 | 3 | 4 | -1;

export interface CustomRecurrenceRule {
  mode: CustomRecurrenceMode;
  /** Usado quando mode === 'interval_days' (ex.: 2 para dias alternados, 3 para a cada 3 dias, etc.) */
  interval?: number;
  /** Usado quando mode === 'weekdays' (0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb) */
  daysOfWeek?: number[];
  /** Usado quando mode === 'monthly_nth_weekday' (1=1ª, 2=2ª, 3=3ª, 4=4ª, -1=Última) */
  nthWeek?: MonthlyNthWeek;
  /** 0=Dom ... 6=Sáb */
  weekday?: number;
  /** Opcional: data limite (YYYY-MM-DD) para encerrar a recorrência */
  endDate?: string;
}

export type TaskItemType = 'task' | 'event';
export type CalendarItemFilter = 'all' | 'tasks' | 'events';

export type GoalQuarter = 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'YEAR';

export type GoalStatus = 'active' | 'achieved' | 'paused';

export type PlanningView = 'today' | 'day' | 'week' | 'month';

export type TabId =
  | 'planning'
  | 'habits'
  | 'routines'
  | 'projects'
  | 'notes'
  | 'year'
  | 'goals'
  | 'wishlist'
  | 'challenges'
  | 'workouts'
  | 'meals'
  | 'learning'
  | 'trips'
  | 'home'
  | 'people'
  | 'review'
  | 'profile'
  | 'settings';

export type ColorThemeId =
  | 'obsidian'
  | 'ocean'
  | 'indigo'
  | 'sunset'
  | 'forest'
  | 'ruby'
  | 'royal'
  | 'corporate';

export type VertexAccentId = 'purple' | 'lime' | 'amber';

export interface ColorThemeMeta {
  id: ColorThemeId;
  className: string;
  label: string;
  lightHex: string;
  darkHex: string;
}

export const COLOR_THEMES: ColorThemeMeta[] = [
  {
    id: 'obsidian',
    className: 'theme-obsidian',
    label: 'Obsidian',
    lightHex: '#6d42d8',
    darkHex: '#8057e3',
  },
  { id: 'ocean', className: 'theme-ocean', label: 'Ocean', lightHex: '#0891b2', darkHex: '#06b6d4' },
  {
    id: 'indigo',
    className: 'theme-indigo',
    label: 'Indigo',
    lightHex: '#4f46e5',
    darkHex: '#6366f1',
  },
  {
    id: 'sunset',
    className: 'theme-sunset',
    label: 'Sunset',
    lightHex: '#ea580c',
    darkHex: '#f97316',
  },
  {
    id: 'forest',
    className: 'theme-forest',
    label: 'Forest',
    lightHex: '#059669',
    darkHex: '#10b981',
  },
  { id: 'ruby', className: 'theme-ruby', label: 'Ruby', lightHex: '#e11d48', darkHex: '#f43f5e' },
  { id: 'royal', className: 'theme-royal', label: 'Royal', lightHex: '#7c3aed', darkHex: '#8b5cf6' },
  {
    id: 'corporate',
    className: 'theme-corporate',
    label: 'Corporate',
    lightHex: '#334155',
    darkHex: '#94a3b8',
  },
];

export interface PillarMeta {
  id: PillarId;
  label: string;
  shortLabel: string;
  hex: string;
  barClass: string;
  badgeClass: string;
  dotClass: string;
  ringClass: string;
}

export const PILLARS: Record<PillarId, PillarMeta> = {
  focus: {
    id: 'focus',
    label: 'Ação Principal / Foco',
    shortLabel: 'Foco',
    hex: '#8057E3',
    barClass: 'bg-[#8057E3]',
    badgeClass: 'bg-secondary border border-border text-foreground/90',
    dotClass: 'bg-[#8057E3]',
    ringClass: 'ring-[#8057E3]',
  },
  school: {
    id: 'school',
    label: 'Escola / Docência',
    shortLabel: 'Escola',
    hex: '#8FD84A',
    barClass: 'bg-[#8FD84A]',
    badgeClass: 'bg-secondary border border-border text-foreground/90',
    dotClass: 'bg-[#8FD84A]',
    ringClass: 'ring-[#8FD84A]',
  },
  dev: {
    id: 'dev',
    label: 'Dev / Projetos SaaS',
    shortLabel: 'Dev',
    hex: '#A78BFA',
    barClass: 'bg-[#A78BFA]',
    badgeClass: 'bg-secondary border border-border text-foreground/90',
    dotClass: 'bg-[#A78BFA]',
    ringClass: 'ring-[#A78BFA]',
  },
  academic: {
    id: 'academic',
    label: 'Acadêmico / Doutorado',
    shortLabel: 'Acadêmico',
    hex: '#F9D354',
    barClass: 'bg-[#F9D354]',
    badgeClass: 'bg-secondary border border-border text-foreground/90',
    dotClass: 'bg-[#F9D354]',
    ringClass: 'ring-[#F9D354]',
  },
  personal: {
    id: 'personal',
    label: 'Casa / Família / Pessoal',
    shortLabel: 'Pessoal',
    hex: '#FB7185',
    barClass: 'bg-[#FB7185]',
    badgeClass: 'bg-secondary border border-border text-foreground/90',
    dotClass: 'bg-[#FB7185]',
    ringClass: 'ring-[#FB7185]',
  },
};

export const PILLAR_LIST: PillarMeta[] = [
  PILLARS.focus,
  PILLARS.school,
  PILLARS.dev,
  PILLARS.academic,
  PILLARS.personal,
];

export const DAYS_OF_WEEK = [
  { id: 0, short: 'Dom', letter: 'D', full: 'Domingo' },
  { id: 1, short: 'Seg', letter: 'S', full: 'Segunda' },
  { id: 2, short: 'Ter', letter: 'T', full: 'Terça' },
  { id: 3, short: 'Qua', letter: 'Q', full: 'Quarta' },
  { id: 4, short: 'Qui', letter: 'Q', full: 'Quinta' },
  { id: 5, short: 'Sex', letter: 'S', full: 'Sexta' },
  { id: 6, short: 'Sáb', letter: 'S', full: 'Sábado' },
] as const;

export const WEEK_DAYS_MON_FIRST = [
  { id: 1, short: 'Seg', letter: 'S', full: 'Segunda' },
  { id: 2, short: 'Ter', letter: 'T', full: 'Terça' },
  { id: 3, short: 'Qua', letter: 'Q', full: 'Quarta' },
  { id: 4, short: 'Qui', letter: 'Q', full: 'Quinta' },
  { id: 5, short: 'Sex', letter: 'S', full: 'Sexta' },
  { id: 6, short: 'Sáb', letter: 'S', full: 'Sábado' },
  { id: 0, short: 'Dom', letter: 'D', full: 'Domingo' },
] as const;

export const DURATION_OPTIONS = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 60, label: '1h' },
  { value: 90, label: '1h30' },
  { value: 120, label: '2h' },
] as const;

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'Única',
  daily: 'Diária',
  weekly: 'Semanal',
  monthly: 'Mensal',
  custom: 'Personalizada',
};

export const QUARTER_META: {
  id: GoalQuarter;
  title: string;
  shortLabel: string;
  monthsLabel: string;
}[] = [
  { id: 'YEAR', title: 'Metas Anuais Contínuas', shortLabel: 'Anual', monthsLabel: 'Ano inteiro' },
  { id: 'Q1', title: 'Q1 · Jan–Mar', shortLabel: 'Q1', monthsLabel: 'Jan – Mar' },
  { id: 'Q2', title: 'Q2 · Abr–Jun', shortLabel: 'Q2', monthsLabel: 'Abr – Jun' },
  { id: 'Q3', title: 'Q3 · Jul–Set', shortLabel: 'Q3', monthsLabel: 'Jul – Set' },
  { id: 'Q4', title: 'Q4 · Out–Dez', shortLabel: 'Q4', monthsLabel: 'Out – Dez' },
];

// --- Wave 1 Life OS Entities ---

export type HabitFrequency = 'daily' | 'weekdays' | 'custom_days';

export interface Habit {
  id: string;
  title: string;
  pillarId: PillarId;
  frequency: HabitFrequency;
  customDays: number[]; // 0-6 (Sun..Sat)
  completedDates: string[]; // "YYYY-MM-DD"[]
  targetStreak: number;
  externalUrl?: string;
  createdAt?: string;
}

export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'Todos os dias',
  weekdays: 'Seg a Sex',
  custom_days: 'Dias escolhidos',
};

export type RoutineTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'weekly';

export interface RoutineStep {
  id: string;
  text: string;
  done: boolean;
}

export interface RoutineFlow {
  id: string;
  title: string;
  timeOfDay: RoutineTimeOfDay;
  pillarId: PillarId;
  steps: RoutineStep[];
  daysOfWeek?: number[]; // 0-6 (Sun..Sat); empty/undefined => daily
  externalUrl?: string;
  lastCompletedAt?: string;
  lastResetDate?: string; // "YYYY-MM-DD" (logical day or logical week Monday key)
}

export function isRoutineFlowScheduledOnDay(flow: RoutineFlow, dayOfWeek: number): boolean {
  if (!Array.isArray(flow.daysOfWeek) || flow.daysOfWeek.length === 0 || flow.daysOfWeek.length >= 7) {
    return true;
  }
  return flow.daysOfWeek.includes(dayOfWeek);
}

export type WellbeingMood = 'tired' | 'stressed' | 'neutral' | 'good' | 'great';

export const DEFAULT_WATER_GOAL_ML = 2500;
export const DEFAULT_WATER_STEP_ML = 200;

export interface DailyWellbeing {
  waterMl: number;
  waterGoalMl: number;
  waterStepMl?: number;
  waterHistory?: number[];
  sleepBedtime?: string; // "HH:MM"
  sleepWakeTime?: string; // "HH:MM"
  sleepQuality?: number; // 1..5
  mood?: WellbeingMood;
  note?: string;
}

export function calculateSleepDurationMinutes(
  bedtime?: string,
  wakeTime?: string
): number | null {
  if (
    !bedtime ||
    !wakeTime ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(bedtime) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(wakeTime)
  ) {
    return null;
  }
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  const bedMins = bh * 60 + bm;
  const wakeMins = wh * 60 + wm;
  let diff = wakeMins - bedMins;
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function formatSleepDuration(minutes: number | null): string {
  if (minutes === null || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export const ROUTINE_TIME_LABELS: Record<RoutineTimeOfDay, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
  weekly: 'Semanal',
};

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  pillarId: PillarId | null;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  pillarId: PillarId;
  year: number;
  quarter: GoalQuarter;
  targetDate?: string; // "YYYY-MM-DD"
  milestones: GoalMilestone[];
  status: GoalStatus;
  createdAt: string;
}

export interface YearMilestone {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  pillarId: PillarId;
  notes?: string;
  done?: boolean;
}

export interface YearReflection {
  year: number;
  themeWord: string;
  statement: string;
  quarterNotes: {
    Q1: string;
    Q2: string;
    Q3: string;
    Q4: string;
  };
}

export type WheelOfLifeAreaId =
  | 'career'
  | 'finances'
  | 'learning'
  | 'purpose'
  | 'health'
  | 'mind'
  | 'family'
  | 'leisure';

export type WheelOfLifeMacroPillar = 'productivity' | 'vision' | 'selfcare' | 'lifestyle';

export type WheelOfLifePeriodKey = 'start' | 'mid' | 'end' | 'custom';

export type WheelOfLifeScores = Record<WheelOfLifeAreaId, number>;

export interface WheelOfLifeAreaMeta {
  id: WheelOfLifeAreaId;
  label: string;
  shortLabel: string;
  radarLines: [string, string?];
  macroPillar: WheelOfLifeMacroPillar;
  macroPillarLabel: string;
  pillarColorHex: string;
  linkedPillarId: PillarId;
}

export interface WheelOfLifeSnapshot {
  id: string;
  year: number;
  periodKey: WheelOfLifePeriodKey;
  label: string;
  scores: WheelOfLifeScores;
  createdAt: string;
  updatedAt: string;
}

export const WHEEL_OF_LIFE_AREAS: WheelOfLifeAreaMeta[] = [
  {
    id: 'career',
    label: 'Carreira & Trabalho',
    shortLabel: 'Carreira',
    radarLines: ['Carreira &', 'Trabalho'],
    macroPillar: 'productivity',
    macroPillarLabel: 'Produtividade',
    pillarColorHex: '#8057E3',
    linkedPillarId: 'focus',
  },
  {
    id: 'finances',
    label: 'Finanças',
    shortLabel: 'Finanças',
    radarLines: ['Finanças'],
    macroPillar: 'productivity',
    macroPillarLabel: 'Produtividade',
    pillarColorHex: '#8057E3',
    linkedPillarId: 'focus',
  },
  {
    id: 'learning',
    label: 'Estudos & Crescimento',
    shortLabel: 'Estudos',
    radarLines: ['Estudos &', 'Crescimento'],
    macroPillar: 'vision',
    macroPillarLabel: 'Visão',
    pillarColorHex: '#EAB308',
    linkedPillarId: 'academic',
  },
  {
    id: 'purpose',
    label: 'Projetos & Propósito',
    shortLabel: 'Propósito',
    radarLines: ['Projetos &', 'Propósito'],
    macroPillar: 'vision',
    macroPillarLabel: 'Visão',
    pillarColorHex: '#EAB308',
    linkedPillarId: 'dev',
  },
  {
    id: 'health',
    label: 'Saúde & Energia',
    shortLabel: 'Saúde',
    radarLines: ['Saúde &', 'Energia'],
    macroPillar: 'selfcare',
    macroPillarLabel: 'Autocuidado',
    pillarColorHex: '#22C55E',
    linkedPillarId: 'personal',
  },
  {
    id: 'mind',
    label: 'Mente & Emoções',
    shortLabel: 'Mente',
    radarLines: ['Mente &', 'Emoções'],
    macroPillar: 'selfcare',
    macroPillarLabel: 'Autocuidado',
    pillarColorHex: '#22C55E',
    linkedPillarId: 'personal',
  },
  {
    id: 'family',
    label: 'Família & Relacionamentos',
    shortLabel: 'Família',
    radarLines: ['Família &', 'Relações'],
    macroPillar: 'lifestyle',
    macroPillarLabel: 'Estilo de Vida',
    pillarColorHex: '#38BDF8',
    linkedPillarId: 'personal',
  },
  {
    id: 'leisure',
    label: 'Lazer & Hobbies',
    shortLabel: 'Lazer',
    radarLines: ['Lazer &', 'Hobbies'],
    macroPillar: 'lifestyle',
    macroPillarLabel: 'Estilo de Vida',
    pillarColorHex: '#38BDF8',
    linkedPillarId: 'personal',
  },
];

export const DEFAULT_WHEEL_OF_LIFE_SCORES: WheelOfLifeScores = {
  career: 7,
  finances: 6,
  learning: 7,
  purpose: 7,
  health: 6,
  mind: 7,
  family: 8,
  leisure: 6,
};

export const WHEEL_OF_LIFE_PERIOD_PRESETS: {
  key: Exclude<WheelOfLifePeriodKey, 'custom'>;
  label: string;
  shortLabel: string;
}[] = [
  { key: 'start', label: 'Início do Ano', shortLabel: 'Início' },
  { key: 'mid', label: 'Meio do Ano', shortLabel: 'Meio' },
  { key: 'end', label: 'Atual / Fim do Ano', shortLabel: 'Atual' },
];

export type WishlistCategory =
  | 'setup_tech'
  | 'books_courses'
  | 'home'
  | 'experiences'
  | 'personal';

export type WishlistPriority = 'high' | 'medium' | 'low';

export interface WishlistItem {
  id: string;
  title: string;
  category: WishlistCategory;
  priority: WishlistPriority;
  estimatedPrice?: number;
  url?: string;
  notes?: string;
  acquired: boolean;
  createdAt?: string;
}

export const WISHLIST_CATEGORIES: { id: WishlistCategory; label: string }[] = [
  { id: 'setup_tech', label: 'Setup & Tech' },
  { id: 'books_courses', label: 'Livros & Cursos' },
  { id: 'home', label: 'Casa' },
  { id: 'experiences', label: 'Experiências' },
  { id: 'personal', label: 'Pessoal' },
];

export const WISHLIST_PRIORITY_LABELS: Record<WishlistPriority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

// --- Wave 2 Life OS Entities (Autocuidado) ---

export type ChallengeStatus = 'active' | 'completed' | 'archived';

export interface Challenge {
  id: string;
  title: string;
  durationDays: number; // 7 | 15 | 21 | 30 | custom
  startDate: string; // "YYYY-MM-DD"
  pillarId: PillarId;
  completedDates: string[]; // "YYYY-MM-DD"[]
  status: ChallengeStatus;
  createdAt?: string;
}

export const CHALLENGE_DURATION_PRESETS = [7, 15, 21, 30] as const;

export interface WorkoutExercise {
  id: string;
  name: string;
  setsReps?: string;
  done: boolean;
  imageUrl?: string;
}

export type DayOfWeekIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WorkoutDay {
  dayOfWeek: DayOfWeekIndex;
  title: string;
  focus: string;
  durationMinutes: number;
  exercises: WorkoutExercise[];
  isRestDay: boolean;
  completedDates: string[]; // "YYYY-MM-DD"[]
}

export type WorkoutEffortLevel = 'light' | 'ideal' | 'intense';

export const WORKOUT_EFFORT_LABELS: Record<WorkoutEffortLevel, string> = {
  light: 'Leve',
  ideal: 'Ideal',
  intense: 'Puxado',
};

export interface WorkoutLog {
  id: string;
  date: string; // "YYYY-MM-DD" (local)
  workoutDayId: string;
  workoutName: string;
  completedExercises: number;
  totalExercises: number;
  completedSets?: number;
  totalSets?: number;
  durationMinutes?: number;
  durationSeconds?: number;
  effortLevel?: WorkoutEffortLevel;
  notes?: string;
}

export interface ActiveWorkoutSetState {
  index: number;
  done: boolean;
  repsLabel?: string;
  loadLabel?: string;
}

export interface ActiveWorkoutExerciseState {
  id: string;
  name: string;
  setsReps?: string;
  imageUrl?: string;
  sets: ActiveWorkoutSetState[];
}

export interface ActiveWorkoutSession {
  id: string;
  dayOfWeek: DayOfWeekIndex;
  workoutTitle: string;
  workoutFocus: string;
  dateKey: string;
  startedAt: number;
  pausedAt: number | null;
  accumulatedPausedMs: number;
  exercises: ActiveWorkoutExerciseState[];
  activeExerciseId: string | null;
  restDefaultSeconds: number;
  restEndsAt: number | null;
  restDurationSeconds: number;
}

export interface MealDay {
  dayOfWeek: DayOfWeekIndex;
  breakfast: string;
  lunch: string;
  dinner: string;
  notes: string;
  breakfastImage?: string;
  lunchImage?: string;
  dinnerImage?: string;
}

// --- Wave 3 Life OS Entities (Estilo de Vida) ---

export type LearningItemType = 'course' | 'paper_article' | 'skill_practice' | 'other';
export type LearningStatus = 'in_progress' | 'queue' | 'completed';

export interface LearningItem {
  id: string;
  title: string;
  type: LearningItemType;
  pillarId: PillarId;
  status: LearningStatus;
  progressPercent: number; // 0 - 100
  nextAction: string;
  externalUrl?: string;
  updatedAt?: string;
}

export const LEARNING_TYPE_LABELS: Record<LearningItemType, string> = {
  course: 'Curso',
  paper_article: 'Artigo / Pesquisa',
  skill_practice: 'Habilidade / Prática',
  other: 'Outro',
};

export const LEARNING_STATUS_LABELS: Record<LearningStatus, string> = {
  in_progress: 'Em Andamento',
  queue: 'Na Fila',
  completed: 'Concluído',
};

export type TripStatus = 'planning' | 'upcoming' | 'completed';

export interface TripItineraryDay {
  id: string;
  dayLabel: string;
  activities: string;
}

export interface TripPackingItem {
  id: string;
  category: string;
  item: string;
  packed: boolean;
}

export interface TripLink {
  id: string;
  label: string;
  url: string;
}

export interface Trip {
  id: string;
  destination: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  status: TripStatus;
  itinerary: TripItineraryDay[];
  packingList: TripPackingItem[];
  links: TripLink[];
  createdAt?: string;
}

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  planning: 'Planejando',
  upcoming: 'Confirmada',
  completed: 'Realizada',
};

export type HomeArea = 'general' | 'appliances' | 'energy_utilities' | 'vehicle_yard';
export type HomeMaintenanceType = 'recurring' | 'one_time';
export type HomeMaintenanceStatus = 'pending' | 'completed';

export interface HomeMaintenance {
  id: string;
  title: string;
  area: HomeArea;
  /** 'recurring' (default for legacy items) or 'one_time' (avulsa / sob demanda) */
  type?: HomeMaintenanceType;
  /** Optional when type === 'one_time' */
  frequencyDays?: number;
  /** Execution date "YYYY-MM-DD" (optional when one_time & pending) */
  lastDoneDate?: string;
  /** Next due / target date "YYYY-MM-DD" (optional when no deadline is set) */
  nextDueDate?: string;
  /** Status control for one-time maintenances ('pending' | 'completed') */
  status?: HomeMaintenanceStatus;
  /** Optional estimated or real cost in BRL */
  cost?: number;
  /** Optional provider or notes */
  notes?: string;
  externalUrl?: string;
}

export function getHomeMaintenanceType(item: HomeMaintenance): HomeMaintenanceType {
  return item.type === 'one_time' ? 'one_time' : 'recurring';
}

export function isHomeMaintenanceCompleted(item: HomeMaintenance): boolean {
  return getHomeMaintenanceType(item) === 'one_time' && item.status === 'completed';
}

export const HOME_AREA_LABELS: Record<HomeArea, string> = {
  general: 'Geral',
  appliances: 'Eletro & Equipamentos',
  energy_utilities: 'Energia & Utilidades',
  vehicle_yard: 'Veículo & Externo',
};

export type PersonRelationship = 'family' | 'friends' | 'academic_work' | 'other';

export interface PersonImportantDate {
  id: string;
  label: string;
  date: string; // "MM-DD" or "YYYY-MM-DD"
}

export interface PersonEntry {
  id: string;
  name: string;
  relationship: PersonRelationship;
  birthday?: string; // "MM-DD" or "YYYY-MM-DD"
  importantDates: PersonImportantDate[];
  giftIdeas: string[];
  lastContactDate?: string; // "YYYY-MM-DD"
  notes?: string;
}

export const PERSON_RELATIONSHIP_LABELS: Record<PersonRelationship, string> = {
  family: 'Família',
  friends: 'Amigos',
  academic_work: 'Acadêmico & Trabalho',
  other: 'Outros',
};

export type EcosystemCategory = 'work' | 'finance' | 'life' | 'other';

export interface EcosystemApp {
  id: string;
  name: string;
  url: string;
  description?: string;
  color: string;
  category: EcosystemCategory;
}

export const ECOSYSTEM_CATEGORY_LABELS: Record<EcosystemCategory, string> = {
  work: 'Trabalho & Ensino',
  finance: 'Finanças',
  life: 'Vida & Rotina',
  other: 'Outros',
};

export const ECOSYSTEM_COLOR_PRESETS = [
  { hex: '#8057E3', label: 'Roxo Elétrico' },
  { hex: '#8FD84A', label: 'Verde Lima' },
  { hex: '#F9D354', label: 'Amarelo Solar' },
  { hex: '#38BDF8', label: 'Azul Celeste' },
  { hex: '#FB7185', label: 'Coral' },
  { hex: '#A78BFA', label: 'Lavanda' },
] as const;

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  pillar: PillarId;
  itemType?: TaskItemType; // default 'task'
  durationMinutes: number;
  completed: boolean;
  completedAt?: string; // "YYYY-MM-DD"
  isTodayTop3: boolean;
  todaySlot?: number; // 0, 1, or 2
  plannedDay: number | null; // 0-6 or null ("Na semana")
  dueDate?: string; // "YYYY-MM-DD"
  startTime?: string; // "HH:mm" (optional, used in Timeline 24h view)
  plannedTop3Date?: string; // "YYYY-MM-DD" — pre-defined Top 3 for a future date (e.g. tomorrow via Shutdown Ritual)
  recurrence?: RecurrenceType;
  recurrenceRule?: CustomRecurrenceRule;
  completedDates?: string[]; // "YYYY-MM-DD"[] — conclusões individuais por data para tarefas recorrentes
  impact: ImpactLevel;
  effort: EffortLevel;
  externalUrl?: string;
  projectId?: string;
  subtasks?: TaskSubtask[];
  focusedMinutes?: number;
  archived?: boolean;
  createdAt: string;
}

export type FocusTimerMode = '15' | '25' | '50' | 'custom' | 'free';
export type FocusTargetKind = 'task' | 'pillar' | 'free';

export interface FocusSessionLog {
  id: string;
  date: string; // "YYYY-MM-DD"
  mode: FocusTimerMode;
  durationSeconds: number;
  durationMinutes: number;
  taskId?: string;
  taskTitle?: string;
  customTitle?: string;
  macroPillar?: WheelOfLifeMacroPillar;
  pillarId: PillarId;
  startedAt: string; // ISO timestamp
  completedAt: string; // ISO timestamp
}

export interface ActiveFocusTimerState {
  mode: FocusTimerMode;
  customMinutes: number;
  targetSeconds: number | null; // null in 'free' stopwatch mode
  startedAt: number | null; // epoch ms
  pausedAt: number | null; // epoch ms
  accumulatedPausedMs: number;
  targetKind: FocusTargetKind;
  linkedTaskId: string | null;
  linkedPillarId: PillarId;
  macroPillar: WheelOfLifeMacroPillar;
  customTitle: string;
  dateKey: string;
}

export interface TimeBlock {
  id: string;
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  title: string;
  type: TimeBlockType;
  pillar: PillarId;
  order: number;
  daysOfWeek?: number[]; // 0-6 (Dom..Sáb); undefined or empty => all 7 days
  completedDates?: string[]; // "YYYY-MM-DD"
  startDate?: string; // "YYYY-MM-DD" — início opcional da vigência
  endDate?: string; // "YYYY-MM-DD" — data limite opcional de encerramento
  skipOnHolidays?: boolean; // padrão true: suprimir automaticamente em feriados ativos
}

export type HolidayType = 'national' | 'state' | 'municipal' | 'optional' | 'custom';

export const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  national: 'Nacional',
  state: 'Estadual',
  municipal: 'Municipal',
  optional: 'Ponto Facultativo',
  custom: 'Personalizado / Recesso',
};

export interface Holiday {
  id: string;
  name: string;
  date: string; // "YYYY-MM-DD"
  type: HolidayType;
  isRecurringYearly: boolean;
  enabled: boolean;
  hideFixedBlocks?: boolean; // padrão true
}

export type VacationPeriodType = 'total' | 'parcial';

export type VacationPauseOptionKey =
  | 'pauseFixedBlocks'
  | 'pauseRecurringTasks'
  | 'freezeStreaks'
  | 'hideBurnoutAlerts';

export const VACATION_PERIOD_TYPE_LABELS: Record<VacationPeriodType, string> = {
  total: 'Férias Totais',
  parcial: 'Recesso Parcial',
};

export interface VacationPeriod {
  id: string;
  title: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  type: VacationPeriodType;
  pauseFixedBlocks: boolean;
  pauseRecurringTasks: boolean;
  freezeStreaks: boolean;
  hideBurnoutAlerts: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VacationPeriodStatus = 'active' | 'scheduled' | 'completed';

/**
 * Centralized helper to determine whether a date (YYYY-MM-DD) falls inside an active VacationPeriod.
 * When `optionKey` is provided, only returns a matching period whose specific pause flag is enabled.
 */
export function isDateInPause(
  dateStr: string,
  vacationPeriods?: VacationPeriod[],
  optionKey?: VacationPauseOptionKey
): VacationPeriod | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  if (!vacationPeriods || vacationPeriods.length === 0) return null;

  for (const period of vacationPeriods) {
    if (!period.startDate || !period.endDate) continue;
    if (dateStr >= period.startDate && dateStr <= period.endDate) {
      if (optionKey && !period[optionKey]) continue;
      return period;
    }
  }
  return null;
}

export function getVacationPeriodStatus(
  period: VacationPeriod,
  todayKey: string = getTodayDateKey()
): VacationPeriodStatus {
  if (todayKey >= period.startDate && todayKey <= period.endDate) return 'active';
  if (todayKey < period.startDate) return 'scheduled';
  return 'completed';
}

export type ReviewSectionId = 'productivity' | 'wellbeing' | 'frequency';

export type ActivityTrackerPillar =
  | 'Produtividade'
  | 'Visão'
  | 'Autocuidado'
  | 'Estilo de Vida';

export type ActivityGoalPeriod = 'week' | 'month' | 'year';

export const ACTIVITY_PILLAR_LIST: {
  id: ActivityTrackerPillar;
  label: ActivityTrackerPillar;
  hex: string;
}[] = [
  { id: 'Produtividade', label: 'Produtividade', hex: '#8057E3' },
  { id: 'Visão', label: 'Visão', hex: '#38BDF8' },
  { id: 'Autocuidado', label: 'Autocuidado', hex: '#8FD84A' },
  { id: 'Estilo de Vida', label: 'Estilo de Vida', hex: '#F59E0B' },
];

export const ACTIVITY_PILLAR_META: Record<
  ActivityTrackerPillar,
  { id: ActivityTrackerPillar; label: ActivityTrackerPillar; hex: string }
> = {
  Produtividade: ACTIVITY_PILLAR_LIST[0],
  Visão: ACTIVITY_PILLAR_LIST[1],
  Autocuidado: ACTIVITY_PILLAR_LIST[2],
  'Estilo de Vida': ACTIVITY_PILLAR_LIST[3],
};

export const ACTIVITY_GOAL_PERIOD_LABELS: Record<
  ActivityGoalPeriod,
  { label: string; inPeriod: string; perPeriod: string }
> = {
  week: { label: 'Semana', inPeriod: 'na semana', perPeriod: 'por semana' },
  month: { label: 'Mês', inPeriod: 'no mês', perPeriod: 'por mês' },
  year: { label: 'Ano', inPeriod: 'no ano', perPeriod: 'por ano' },
};

export interface ActivityTracker {
  id: string;
  title: string;
  pillar: ActivityTrackerPillar;
  icon: string;
  goalCount: number | null;
  goalPeriod: ActivityGoalPeriod | null;
  archived: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  trackerId: string;
  loggedAt: string; // ISO YYYY-MM-DDTHH:mm:ss or YYYY-MM-DD
  durationMinutes: number | null;
  note: string | null;
}

export function getActivityLogDateKey(loggedAt: string): string {
  if (!loggedAt) return '';
  const trimmed = loggedAt.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toDateKey(parsed);
  }
  return '';
}

export function getLocalIsoDateTimeNow(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
}

export function getWeekBoundsForDateKey(
  dateKey: string,
  weekStartsOn: WeekStartDay = 'monday'
): { startKey: string; endKey: string } {
  const dt = parseDateKey(dateKey);
  const dow = dt.getDay();
  const offset = weekStartsOn === 'sunday' ? dow : (dow + 6) % 7;
  const startKey = addDaysToDateKey(dateKey, -offset);
  const endKey = addDaysToDateKey(startKey, 6);
  return { startKey, endKey };
}

export function getActivityCounts(
  logs: ActivityLog[],
  trackerId: string | null,
  referenceDateKey: string = getTodayDateKey(),
  weekStartsOn: WeekStartDay = 'monday'
): { weekCount: number; monthCount: number; yearCount: number; totalCount: number } {
  const { startKey: weekStart, endKey: weekEnd } = getWeekBoundsForDateKey(
    referenceDateKey,
    weekStartsOn
  );
  const monthPrefix = referenceDateKey.slice(0, 7);
  const yearPrefix = referenceDateKey.slice(0, 4);

  let weekCount = 0;
  let monthCount = 0;
  let yearCount = 0;
  let totalCount = 0;

  for (const log of logs) {
    if (trackerId && log.trackerId !== trackerId) continue;
    const dk = getActivityLogDateKey(log.loggedAt);
    if (!dk) continue;
    totalCount += 1;
    if (dk >= weekStart && dk <= weekEnd) weekCount += 1;
    if (dk.startsWith(monthPrefix)) monthCount += 1;
    if (dk.startsWith(yearPrefix)) yearCount += 1;
  }

  return { weekCount, monthCount, yearCount, totalCount };
}

/** Legacy Routine structure preserved for backward-compatible JSON import/export */
export interface Routine {
  id: string;
  title: string;
  pillar: PillarId;
  daysOfWeek: number[];
  externalUrl?: string;
  completedDates: string[]; // "YYYY-MM-DD"
}

export interface Project {
  id: string;
  title: string;
  pillar: PillarId;
  status: ProjectStatus;
  progress: number; // 0 - 100
  nextAction: string;
  nextActionDuration?: number;
  externalUrl?: string;
  goalId?: string;
  updatedAt: string;
}

export interface InboxItem {
  id: string;
  text: string;
  pillar: PillarId | null;
  createdAt: string;
}

export interface WeeklyReviewProgress {
  step1InboxZero: boolean;
  step2PendingTasks: boolean;
  step3AuditProjects: boolean;
  step4NextWeekPlan: boolean;
  lastCompletedAt?: string;
}

export type UiDensity = 'comfortable' | 'compact';

export type FocusDurationDefault = 15 | 25 | 50;

export type WeekStartDay = 'monday' | 'sunday';

export interface PillarCustomization {
  label: string;
  shortLabel: string;
  hex: string;
}

export const PILLAR_COLOR_PRESETS = [
  '#8057E3',
  '#8FD84A',
  '#A78BFA',
  '#F9D354',
  '#FB7185',
  '#38BDF8',
  '#10B981',
  '#F97316',
  '#EC4899',
  '#94A3B8',
] as const;

export interface UserProfile {
  name: string;
  displayName: string;
  role: string;
  bio: string;
  avatarDataUrl?: string;
  avatarColor?: string;
  mantra?: string;
  location?: string;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Usuário Nexus',
  displayName: '',
  role: 'Professor & Desenvolvedor',
  bio: 'Organizando prioridades, projetos e rotinas com foco sustentável.',
  avatarColor: '#8057E3',
  mantra: 'Menos ruído, mais profundidade no que realmente importa.',
  location: '',
};

export interface AppSettings {
  appName: string;
  userName: string;
  theme: 'light' | 'dark';
  colorTheme?: ColorThemeId;
  accent?: VertexAccentId;
  density?: UiDensity;
  shoppingListUrl?: string;
  readingAppUrl?: string;
  dailyCapacityMinutes?: number; // Configurable daily focus capacity (default 240m / 4h)
  defaultFocusMinutes?: FocusDurationDefault; // 15 | 25 | 50 (default 25)
  shutdownTime?: string; // "HH:MM" (default "18:00")
  routineResetTime?: string; // "HH:MM" (default "03:00")
  weekStartsOn?: WeekStartDay; // 'monday' | 'sunday' (default 'monday')
  notificationsEnabled?: boolean; // Opt-in local browser notifications
  pomodoroSoundEnabled?: boolean; // Web Audio completion chime (default true)
  lastBackupAt?: string; // ISO timestamp of latest .json backup export
  customPillars?: Partial<Record<PillarId, PillarCustomization>>;
}

export interface PlannerState {
  version: number;
  userProfile: UserProfile;
  settings: AppSettings;
  tasks: Task[];
  timeBlocks: TimeBlock[];
  holidays: Holiday[];
  vacation_periods: VacationPeriod[];
  routines: Routine[];
  habits: Habit[];
  routineFlows: RoutineFlow[];
  notes: NoteItem[];
  projects: Project[];
  goals: Goal[];
  yearMilestones: YearMilestone[];
  yearReflections: Record<number, YearReflection>;
  wheelOfLifeSnapshots?: WheelOfLifeSnapshot[];
  wishlist: WishlistItem[];
  challenges: Challenge[];
  workoutPlan: WorkoutDay[];
  workoutLogs: WorkoutLog[];
  mealPlan: MealDay[];
  learningItems: LearningItem[];
  trips: Trip[];
  homeMaintenances: HomeMaintenance[];
  people: PersonEntry[];
  ecosystemApps: EcosystemApp[];
  inbox: InboxItem[];
  weeklyReview: WeeklyReviewProgress;
  dailyWellbeing?: Record<string, DailyWellbeing>;
  focusSessions?: FocusSessionLog[];
  activity_trackers: ActivityTracker[];
  activity_logs: ActivityLog[];
  updatedAt: string;
}

export function getResolvedPillarMeta(
  pillarId: PillarId,
  customPillars?: AppSettings['customPillars']
): PillarMeta {
  const base = PILLARS[pillarId];
  const custom = customPillars?.[pillarId];
  if (!custom) return base;
  return {
    ...base,
    label: custom.label.trim() || base.label,
    shortLabel: custom.shortLabel.trim() || base.shortLabel,
    hex: /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(custom.hex) ? custom.hex : base.hex,
  };
}

export function getResolvedPillarList(customPillars?: AppSettings['customPillars']): PillarMeta[] {
  return PILLAR_LIST.map((p) => getResolvedPillarMeta(p.id, customPillars));
}

export function getUserInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'NX';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getHabitBestStreak(
  habit: Habit,
  vacationPeriods?: VacationPeriod[]
): number {
  const uniqueDates = Array.from(new Set(habit.completedDates))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (uniqueDates.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prevKey = uniqueDates[i - 1];
    const currKey = uniqueDates[i];
    // Count consecutive scheduled occurrences between prevKey and currKey;
    // paused days with freezeStreaks act as a neutral bridge.
    let brokeStreak = false;
    let cursor = addDaysToDateKey(prevKey, 1);
    let safety = 0;
    while (cursor < currKey && safety < 400) {
      const dow = parseDateKey(cursor).getDay();
      const isFrozen = Boolean(isDateInPause(cursor, vacationPeriods, 'freezeStreaks'));
      if (!isFrozen && isHabitScheduledOnDay(habit, dow)) {
        brokeStreak = true;
        break;
      }
      cursor = addDaysToDateKey(cursor, 1);
      safety++;
    }
    if (!brokeStreak && safety < 400) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

// --- Formatting & Date Helpers ---

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hours}h` : `${hours}h${rem}`;
}

export function formatHoursMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
}

export function formatCurrencyBRL(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function parseTimeToMinutes(time?: string): number | null {
  if (!time || typeof time !== 'string') return null;
  const trimmed = time.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

export function normalizeTimeString(time?: string): string | undefined {
  const mins = parseTimeToMinutes(time);
  if (mins === null) return undefined;
  return formatMinutesToTime(mins);
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeRange(startTime: string, durationMinutes = 60): string {
  const startMins = parseTimeToMinutes(startTime);
  if (startMins === null) return startTime;
  const safeDur = durationMinutes > 0 ? durationMinutes : 60;
  const endMins = Math.min(24 * 60, startMins + safeDur);
  const endStr = endMins >= 24 * 60 ? '24:00' : formatMinutesToTime(endMins);
  return `${formatMinutesToTime(startMins)} – ${endStr}`;
}

export function getTimeBlockDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 60;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 0;
}

export function getEffectiveDailyCapacityMinutes(
  settings: AppSettings,
  timeBlocks: TimeBlock[]
): number {
  if (
    typeof settings.dailyCapacityMinutes === 'number' &&
    Number.isFinite(settings.dailyCapacityMinutes) &&
    settings.dailyCapacityMinutes >= 30
  ) {
    return Math.round(settings.dailyCapacityMinutes);
  }
  const flexibleMinutes = timeBlocks
    .filter((b) => b.type === 'flexible')
    .reduce((sum, b) => sum + getTimeBlockDurationMinutes(b.startTime, b.endTime), 0);
  return flexibleMinutes >= 60 ? flexibleMinutes : 240;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function addMonthsToDateKey(dateKey: string, months: number): string {
  const d = parseDateKey(dateKey);
  const originalDay = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1, 12, 0, 0);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(originalDay, maxDay));
  return toDateKey(target);
}

export interface WeekDaySlot {
  dateKey: string;
  dow: number;
  short: string;
  letter: string;
  full: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
}

export function getWeekDateKeys(
  referenceDateKey: string,
  weekStartsOn: WeekStartDay = 'monday'
): WeekDaySlot[] {
  const todayKey = getTodayDateKey();
  const ref = parseDateKey(referenceDateKey);
  const rawDow = ref.getDay(); // 0=Sun..6=Sat
  const offset = weekStartsOn === 'monday' ? (rawDow + 6) % 7 : rawDow;
  const startDate = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate() - offset,
    12,
    0,
    0
  );
  const ordered = weekStartsOn === 'monday' ? WEEK_DAYS_MON_FIRST : DAYS_OF_WEEK;

  return ordered.map((d, idx) => {
    const dt = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + idx,
      12,
      0,
      0
    );
    const key = toDateKey(dt);
    const monthShortRaw = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
      .format(dt)
      .replace(/\.$/, '');
    return {
      dateKey: key,
      dow: d.id,
      short: d.short,
      letter: d.letter,
      full: d.full,
      dayNumber: dt.getDate(),
      monthShort: monthShortRaw.charAt(0).toUpperCase() + monthShortRaw.slice(1),
      isToday: key === todayKey,
    };
  });
}

export function formatFullDatePT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(date);
  const monthCap = month.charAt(0).toUpperCase() + month.slice(1);
  return `${day} de ${monthCap} de ${date.getFullYear()}`;
}

export function formatMonthYearPT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(date);
  const monthCap = month.charAt(0).toUpperCase() + month.slice(1);
  return `${monthCap} ${date.getFullYear()}`;
}

export function formatWeekRangePT(weekSlots: { dateKey: string }[]): string {
  if (weekSlots.length === 0) return '';
  const first = parseDateKey(weekSlots[0].dateKey);
  const last = parseDateKey(weekSlots[weekSlots.length - 1].dateKey);
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  const sameYear = first.getFullYear() === last.getFullYear();

  const fmtMonthLong = (d: Date) => {
    const m = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(d);
    return m.charAt(0).toUpperCase() + m.slice(1);
  };
  const fmtMonthShort = (d: Date) => {
    const m = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(d).replace(/\.$/, '');
    return m.charAt(0).toUpperCase() + m.slice(1);
  };

  if (sameMonth) {
    return `${first.getDate()} – ${last.getDate()} de ${fmtMonthLong(first)} de ${first.getFullYear()}`;
  }
  if (sameYear) {
    return `${first.getDate()} ${fmtMonthShort(first)} – ${last.getDate()} ${fmtMonthShort(last)} ${first.getFullYear()}`;
  }
  return `${first.getDate()} ${fmtMonthShort(first)} ${first.getFullYear()} – ${last.getDate()} ${fmtMonthShort(last)} ${last.getFullYear()}`;
}

export function getTodayDateKey(date: Date = new Date()): string {
  return toDateKey(date);
}

export function getTodayDayOfWeek(): number {
  return new Date().getDay();
}

export function getCurrentQuarter(): Exclude<GoalQuarter, 'YEAR'> {
  const month = new Date().getMonth(); // 0-11
  if (month < 3) return 'Q1';
  if (month < 6) return 'Q2';
  if (month < 9) return 'Q3';
  return 'Q4';
}

export function getQuarterFromDateKey(dateKey: string): Exclude<GoalQuarter, 'YEAR'> {
  const month = parseDateKey(dateKey).getMonth();
  if (month < 3) return 'Q1';
  if (month < 6) return 'Q2';
  if (month < 9) return 'Q3';
  return 'Q4';
}

export function getDateKeyForCurrentWeekDay(dayOfWeek: number): string {
  const now = new Date();
  const diff = dayOfWeek - now.getDay();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 12, 0, 0);
  return toDateKey(target);
}

export function getCurrentWeekMonSunKeys(referenceDateKey = getTodayDateKey()): {
  dateKey: string;
  dow: number;
  short: string;
  dayNumber: number;
  isToday: boolean;
  isFuture: boolean;
}[] {
  const todayKey = getTodayDateKey();
  const ref = parseDateKey(referenceDateKey);
  const mondayOffset = (ref.getDay() + 6) % 7;
  const monday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - mondayOffset, 12, 0, 0);

  return WEEK_DAYS_MON_FIRST.map((d, idx) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx, 12, 0, 0);
    const key = toDateKey(dt);
    return {
      dateKey: key,
      dow: d.id,
      short: d.short,
      dayNumber: dt.getDate(),
      isToday: key === todayKey,
      isFuture: key > todayKey,
    };
  });
}

export function isHabitScheduledOnDay(habit: Habit, dayOfWeek: number): boolean {
  if (habit.frequency === 'daily') return true;
  if (habit.frequency === 'weekdays') return dayOfWeek >= 1 && dayOfWeek <= 5;
  return habit.customDays.includes(dayOfWeek);
}

export function getHabitCurrentStreak(
  habit: Habit,
  todayKey = getTodayDateKey(),
  vacationPeriods?: VacationPeriod[]
): number {
  const completedSet = new Set(habit.completedDates);
  let streak = 0;
  let cursor = todayKey;

  // If today is not yet completed, allow streak to count from yesterday backwards
  if (!completedSet.has(cursor)) {
    cursor = addDaysToDateKey(cursor, -1);
  }

  for (let i = 0; i < 400; i++) {
    const dow = parseDateKey(cursor).getDay();
    const scheduled = isHabitScheduledOnDay(habit, dow);
    if (completedSet.has(cursor)) {
      streak += 1;
    } else if (isDateInPause(cursor, vacationPeriods, 'freezeStreaks')) {
      // Neutral bridge: frozen pause days neither increment nor reset the streak
    } else if (scheduled) {
      break;
    }
    cursor = addDaysToDateKey(cursor, -1);
  }

  return streak;
}

export function getGoalComputedProgress(
  goal: Goal,
  projects: Project[]
): {
  percent: number;
  milestonesDone: number;
  milestonesTotal: number;
  projectsCount: number;
  projectsAvg: number;
} {
  const milestones = goal.milestones ?? [];
  const milestonesTotal = milestones.length;
  const milestonesDone = milestones.filter((m) => m.done).length;
  const linkedProjects = projects.filter((p) => p.goalId === goal.id);
  const projectsCount = linkedProjects.length;
  const projectsAvg =
    projectsCount > 0
      ? Math.round(linkedProjects.reduce((sum, p) => sum + p.progress, 0) / projectsCount)
      : 0;

  if (goal.status === 'achieved') {
    return {
      percent: 100,
      milestonesDone,
      milestonesTotal,
      projectsCount,
      projectsAvg,
    };
  }

  const milestonesPct =
    milestonesTotal > 0 ? Math.round((milestonesDone / milestonesTotal) * 100) : null;
  const projectsPct = projectsCount > 0 ? projectsAvg : null;

  let percent = 0;
  if (milestonesPct !== null && projectsPct !== null) {
    percent = Math.round((milestonesPct + projectsPct) / 2);
  } else if (milestonesPct !== null) {
    percent = milestonesPct;
  } else if (projectsPct !== null) {
    percent = projectsPct;
  }

  return {
    percent,
    milestonesDone,
    milestonesTotal,
    projectsCount,
    projectsAvg,
  };
}

export interface ChallengeDayCell {
  dayNumber: number; // 1..N
  dateKey: string;
  isCompleted: boolean;
  isToday: boolean;
  isFuture: boolean;
  isFrozen?: boolean;
}

export function getChallengeDayList(
  challenge: Challenge,
  todayKey = getTodayDateKey(),
  vacationPeriods?: VacationPeriod[]
): ChallengeDayCell[] {
  const completedSet = new Set(challenge.completedDates);
  const total = Math.max(1, Math.min(365, Math.round(challenge.durationDays || 21)));
  const cells: ChallengeDayCell[] = [];

  for (let i = 0; i < total; i++) {
    const dateKey = addDaysToDateKey(challenge.startDate, i);
    const isCompleted = completedSet.has(dateKey);
    const isFrozen =
      !isCompleted && Boolean(isDateInPause(dateKey, vacationPeriods, 'freezeStreaks'));
    cells.push({
      dayNumber: i + 1,
      dateKey,
      isCompleted,
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
      isFrozen,
    });
  }

  return cells;
}

export function getChallengeSummary(
  challenge: Challenge,
  todayKey = getTodayDateKey(),
  vacationPeriods?: VacationPeriod[]
) {
  const days = getChallengeDayList(challenge, todayKey, vacationPeriods);
  const totalDays = days.length;
  const completedCount = days.filter((d) => d.isCompleted).length;
  const frozenDaysCount = days.filter((d) => d.isFrozen && !d.isFuture).length;
  const effectiveDenominator = Math.max(1, totalDays - frozenDaysCount);
  const percent =
    totalDays > 0
      ? Math.min(100, Math.round((completedCount / effectiveDenominator) * 100))
      : 0;
  const todayCell = days.find((d) => d.isToday) ?? null;
  const isPausedToday = Boolean(isDateInPause(todayKey, vacationPeriods, 'freezeStreaks'));

  let currentDayNumber = 1;
  if (todayCell) {
    currentDayNumber = todayCell.dayNumber;
  } else if (todayKey > days[days.length - 1].dateKey) {
    currentDayNumber = totalDays;
  } else {
    currentDayNumber = 1;
  }

  return {
    days,
    totalDays,
    completedCount,
    frozenDaysCount,
    percent,
    currentDayNumber,
    todayCell,
    isTodayCompleted: todayCell ? todayCell.isCompleted : false,
    isInCycle: todayCell !== null,
    isPausedToday,
  };
}

export function createEmptyWorkoutPlan(): WorkoutDay[] {
  const dayIndices: DayOfWeekIndex[] = [0, 1, 2, 3, 4, 5, 6];
  return dayIndices.map((dow) => ({
    dayOfWeek: dow,
    title: dow === 0 || dow === 6 ? 'Descanso Ativo' : 'Treino Livre',
    focus: dow === 0 || dow === 6 ? 'Recuperação e mobilidade' : 'Definir foco do treino',
    durationMinutes: dow === 0 || dow === 6 ? 20 : 45,
    exercises: [],
    isRestDay: dow === 0 || dow === 6,
    completedDates: [],
  }));
}

export function createEmptyMealPlan(): MealDay[] {
  const dayIndices: DayOfWeekIndex[] = [0, 1, 2, 3, 4, 5, 6];
  return dayIndices.map((dow) => ({
    dayOfWeek: dow,
    breakfast: '',
    lunch: '',
    dinner: '',
    notes: '',
  }));
}

// --- Wave 3 Date & Urgency Helpers ---

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function getMonthDayFromFlexibleDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed.slice(5); // MM-DD
  }
  if (/^\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function formatMonthDayShortPT(dateStr?: string): string {
  const md = getMonthDayFromFlexibleDate(dateStr);
  if (!md) return '';
  const year = new Date().getFullYear();
  return formatDateKeyShortPT(`${year}-${md}`);
}

export function getNextAnnualOccurrence(
  dateStr?: string,
  todayKey = getTodayDateKey()
): { nextDateKey: string; daysUntil: number } | null {
  const md = getMonthDayFromFlexibleDate(dateStr);
  if (!md) return null;
  const todayYear = parseDateKey(todayKey).getFullYear();
  let candidate = `${todayYear}-${md}`;
  if (candidate < todayKey) {
    candidate = `${todayYear + 1}-${md}`;
  }
  return {
    nextDateKey: candidate,
    daysUntil: diffDaysBetweenKeys(todayKey, candidate),
  };
}

export type MaintenanceUrgencyStatus = 'overdue' | 'due_soon' | 'ok' | 'no_due' | 'completed';

export function getMaintenanceUrgency(
  nextDueDate?: string | null,
  todayKey = getTodayDateKey()
): { status: 'overdue' | 'due_soon' | 'ok' | 'no_due'; daysDiff: number } {
  if (!nextDueDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
    return { status: 'no_due', daysDiff: Number.POSITIVE_INFINITY };
  }
  const daysDiff = diffDaysBetweenKeys(todayKey, nextDueDate);
  if (!Number.isFinite(daysDiff)) {
    return { status: 'no_due', daysDiff: Number.POSITIVE_INFINITY };
  }
  if (daysDiff < 0) return { status: 'overdue', daysDiff };
  if (daysDiff <= 7) return { status: 'due_soon', daysDiff };
  return { status: 'ok', daysDiff };
}

export function getHomeMaintenanceUrgency(
  item: HomeMaintenance,
  todayKey = getTodayDateKey()
): { status: MaintenanceUrgencyStatus; daysDiff: number } {
  if (isHomeMaintenanceCompleted(item)) {
    return { status: 'completed', daysDiff: Number.POSITIVE_INFINITY };
  }
  return getMaintenanceUrgency(item.nextDueDate, todayKey);
}

export function isHomeMaintenanceUrgent(
  item: HomeMaintenance,
  todayKey = getTodayDateKey()
): boolean {
  const u = getHomeMaintenanceUrgency(item, todayKey);
  return u.status === 'overdue' || u.status === 'due_soon';
}

export function formatDateKeyLongPT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(date);
  return `${day} de ${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

export function formatDateKeyShortPT(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const day = String(date.getDate()).padStart(2, '0');
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
    .format(date)
    .replace(/\.$/, '');
  return `${day} ${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

export function formatDateKeyNumericPT(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

export function getTaskEffectiveDateKey(task: Task): string | null {
  if (task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) {
    return task.dueDate;
  }
  if (task.isTodayTop3) {
    return getTodayDateKey();
  }
  if (task.plannedDay !== null) {
    return getDateKeyForCurrentWeekDay(task.plannedDay);
  }
  return null;
}

export function isRecurringTask(task: Task): boolean {
  return Boolean(task.recurrence && task.recurrence !== 'none');
}

export function isTaskCompletedOnDate(task: Task, dateKey?: string): boolean {
  if (!isRecurringTask(task)) {
    return Boolean(task.completed);
  }
  const targetKey = dateKey || getTodayDateKey();
  if (Array.isArray(task.completedDates)) {
    return task.completedDates.includes(targetKey);
  }
  // Backward compatibility for legacy recurring tasks without completedDates array
  if (task.completed) {
    const legacyDoneKey = task.completedAt ?? task.dueDate;
    return legacyDoneKey === targetKey;
  }
  return false;
}

export function getTaskCompletionDates(task: Task): string[] {
  if (isRecurringTask(task)) {
    if (Array.isArray(task.completedDates)) {
      return Array.from(
        new Set(task.completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
      ).sort();
    }
    if (task.completed) {
      const fallback = task.completedAt ?? getTaskEffectiveDateKey(task) ?? task.createdAt.slice(0, 10);
      return fallback && /^\d{4}-\d{2}-\d{2}$/.test(fallback) ? [fallback] : [];
    }
    return [];
  }
  if (!task.completed) return [];
  const key = task.completedAt ?? getTaskEffectiveDateKey(task) ?? task.createdAt.slice(0, 10);
  return key && /^\d{4}-\d{2}-\d{2}$/.test(key) ? [key] : [];
}

/**
 * Pure date-occurrence engine (local YYYY-MM-DD, zero UTC timezone drift).
 */
export function doesTaskOccurOnDate(
  task: Task,
  targetDateKey: string,
  vacationPeriods?: VacationPeriod[]
): boolean {
  if (!targetDateKey || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return false;

  // When pauseRecurringTasks is enabled for this date, recurring tasks (not specific events) are paused
  if (
    task.itemType !== 'event' &&
    isRecurringTask(task) &&
    isDateInPause(targetDateKey, vacationPeriods, 'pauseRecurringTasks')
  ) {
    return false;
  }

  const baseDateKey =
    task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? task.dueDate
      : getTaskEffectiveDateKey(task);
  if (!baseDateKey) return false;

  // 1. Base date bound
  if (targetDateKey < baseDateKey) return false;

  // 2. Optional endDate bound
  const endDate = task.recurrenceRule?.endDate;
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && targetDateKey > endDate) {
    return false;
  }

  const rec = task.recurrence ?? 'none';

  // 3. Simple recurrences
  if (rec === 'none') {
    return targetDateKey === baseDateKey;
  }
  if (rec === 'daily') {
    return true;
  }

  const baseDate = parseDateKey(baseDateKey);
  const targetDate = parseDateKey(targetDateKey);

  if (rec === 'weekly') {
    return targetDate.getDay() === baseDate.getDay();
  }
  if (rec === 'monthly') {
    return targetDate.getDate() === baseDate.getDate();
  }

  // 4. Custom recurrence rule
  if (rec === 'custom') {
    const rule = task.recurrenceRule;
    if (!rule) return targetDateKey === baseDateKey;

    if (rule.mode === 'interval_days') {
      const interval = Math.max(1, Math.round(rule.interval || 1));
      const diffDays = diffDaysBetweenKeys(baseDateKey, targetDateKey);
      return diffDays >= 0 && diffDays % interval === 0;
    }

    if (rule.mode === 'weekdays') {
      const days = rule.daysOfWeek ?? [];
      return days.includes(targetDate.getDay());
    }

    if (rule.mode === 'monthly_nth_weekday') {
      const targetWeekday =
        typeof rule.weekday === 'number' && rule.weekday >= 0 && rule.weekday <= 6
          ? rule.weekday
          : baseDate.getDay();
      if (targetDate.getDay() !== targetWeekday) return false;

      const nth = rule.nthWeek ?? 1;
      if (nth === -1) {
        const nextWeek = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate() + 7,
          12,
          0,
          0
        );
        return nextWeek.getMonth() !== targetDate.getMonth();
      }
      return Math.ceil(targetDate.getDate() / 7) === nth;
    }
  }

  return false;
}

const WEEKDAY_LONG_LOWER = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

const WEEKDAY_SHORT_LOWER = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
] as const;

export function formatMonthlyOrdinalShort(nthWeek: MonthlyNthWeek, weekday: number): string {
  const safeWd = weekday >= 0 && weekday <= 6 ? weekday : 1;
  const isMasc = safeWd === 0 || safeWd === 6;
  const ord =
    nthWeek === -1
      ? isMasc
        ? 'Último'
        : 'Última'
      : `${nthWeek}${isMasc ? 'º' : 'ª'}`;
  return `${ord} ${WEEKDAY_SHORT_LOWER[safeWd]} do mês`;
}

export function formatMonthlyOrdinalExample(nthWeek: MonthlyNthWeek, weekday: number): string {
  const safeWd = weekday >= 0 && weekday <= 6 ? weekday : 1;
  const isMasc = safeWd === 0 || safeWd === 6;
  const prefix = isMasc ? 'Todo' : 'Toda';
  const ordMapMasc: Record<MonthlyNthWeek, string> = {
    1: 'primeiro',
    2: 'segundo',
    3: 'terceiro',
    4: 'quarto',
    [-1]: 'último',
  };
  const ordMapFem: Record<MonthlyNthWeek, string> = {
    1: 'primeira',
    2: 'segunda',
    3: 'terceira',
    4: 'quarta',
    [-1]: 'última',
  };
  const ordWord = isMasc ? ordMapMasc[nthWeek] : ordMapFem[nthWeek];
  return `${prefix} ${ordWord} ${WEEKDAY_LONG_LOWER[safeWd]} do mês`;
}

export function formatRecurrenceSummary(
  recurrence?: RecurrenceType,
  rule?: CustomRecurrenceRule
): string | null {
  if (!recurrence || recurrence === 'none') return null;
  if (recurrence === 'daily') return 'Diária';
  if (recurrence === 'weekly') return 'Semanal';
  if (recurrence === 'monthly') return 'Mensal';

  if (recurrence === 'custom') {
    if (!rule) return 'Personalizada';
    if (rule.mode === 'interval_days') {
      const interval = Math.max(1, Math.round(rule.interval || 1));
      if (interval === 1) return 'Diária';
      if (interval === 2) return 'Dias alternados';
      if (interval === 15) return 'Quinzenal';
      return `A cada ${interval} dias`;
    }
    if (rule.mode === 'weekdays') {
      const days = rule.daysOfWeek ?? [];
      if (days.length === 0) return 'Personalizada';
      return formatDaysOfWeekSummary(days);
    }
    if (rule.mode === 'monthly_nth_weekday') {
      return formatMonthlyOrdinalShort(rule.nthWeek ?? 1, rule.weekday ?? 1);
    }
  }
  return 'Personalizada';
}

export interface TaskDateOccurrence {
  task: Task;
  isProjectedRecurrence: boolean;
}

export function getTaskOccurrencesOnDate(
  tasks: Task[],
  dateKey: string,
  vacationPeriods?: VacationPeriod[]
): TaskDateOccurrence[] {
  const result: TaskDateOccurrence[] = [];

  for (const task of tasks) {
    if (task.archived) continue;
    if (!doesTaskOccurOnDate(task, dateKey, vacationPeriods)) continue;

    const effectiveKey = getTaskEffectiveDateKey(task);
    const isProjectedRecurrence = isRecurringTask(task) && effectiveKey !== dateKey;
    result.push({ task, isProjectedRecurrence });
  }

  return result;
}

export const ALL_DAYS_OF_WEEK: number[] = [0, 1, 2, 3, 4, 5, 6];

export const DEFAULT_ROUTINE_RESET_TIME = '03:00';
export const ROUTINE_RESET_PRESETS = ['00:00', '03:00', '04:00', '05:00'] as const;

export function normalizeRoutineResetTime(raw?: string): string {
  if (typeof raw === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.trim())) {
    return raw.trim();
  }
  return DEFAULT_ROUTINE_RESET_TIME;
}

/**
 * Logical day key with configurable local cutover (default "03:00"):
 * - (currentHour * 60 + currentMinute) >= (resetHour * 60 + resetMinute) -> today (YYYY-MM-DD)
 * - otherwise -> yesterday (YYYY-MM-DD)
 */
export function getLogicalDayKey(
  date: Date = new Date(),
  resetTime: string = DEFAULT_ROUTINE_RESET_TIME
): string {
  const safeReset = normalizeRoutineResetTime(resetTime);
  const [resetHourStr, resetMinuteStr] = safeReset.split(':');
  const resetHour = Number(resetHourStr);
  const resetMinute = Number(resetMinuteStr);

  const currentTotalMinutes = date.getHours() * 60 + date.getMinutes();
  const resetTotalMinutes = resetHour * 60 + resetMinute;

  const calendarKey = toDateKey(date);
  if (currentTotalMinutes >= resetTotalMinutes) {
    return calendarKey;
  }
  return addDaysToDateKey(calendarKey, -1);
}

/**
 * Logical week key (Monday of the current logical day's week, using the same cutover time).
 */
export function getLogicalWeekKey(
  date: Date = new Date(),
  resetTime: string = DEFAULT_ROUTINE_RESET_TIME
): string {
  const logicalKey = getLogicalDayKey(date, resetTime);
  const logicalDate = parseDateKey(logicalKey);
  const dow = logicalDate.getDay();
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateKey(logicalKey, diffToMonday);
}

export function isTimeBlockActiveOnDay(block: TimeBlock, dayOfWeek: number): boolean {
  if (!block.daysOfWeek || block.daysOfWeek.length === 0) {
    return true;
  }
  return block.daysOfWeek.includes(dayOfWeek);
}

/**
 * Formats a YYYY-MM-DD key into DD/MM/YYYY (Brazilian standard).
 */
export function formatDateKeyBR(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Computes Easter Sunday date for any Gregorian year (Meeus/Jones/Butcher algorithm).
 */
export function getEasterDateKey(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = Mar, 4 = Apr
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function createFixedBrazilianHolidays(baseYear: number = new Date().getFullYear()): Holiday[] {
  const fixed: Array<{ idSuffix: string; md: string; name: string }> = [
    { idSuffix: '0101', md: '01-01', name: 'Confraternização Universal' },
    { idSuffix: '0421', md: '04-21', name: 'Tiradentes' },
    { idSuffix: '0501', md: '05-01', name: 'Dia do Trabalho' },
    { idSuffix: '0907', md: '09-07', name: 'Independência do Brasil' },
    { idSuffix: '1012', md: '10-12', name: 'Nossa Senhora Aparecida' },
    { idSuffix: '1102', md: '11-02', name: 'Finados' },
    { idSuffix: '1115', md: '11-15', name: 'Proclamação da República' },
    { idSuffix: '1120', md: '11-20', name: 'Dia da Consciência Negra' },
    { idSuffix: '1225', md: '12-25', name: 'Natal' },
  ];
  return fixed.map((item) => ({
    id: `hol_br_fixed_${item.idSuffix}`,
    name: item.name,
    date: `${baseYear}-${item.md}`,
    type: 'national' as HolidayType,
    isRecurringYearly: true,
    enabled: true,
    hideFixedBlocks: true,
  }));
}

export function createMovableBrazilianHolidaysForYear(year: number): Holiday[] {
  const easterKey = getEasterDateKey(year);
  return [
    {
      id: `hol_br_carnaval_${year}`,
      name: 'Carnaval',
      date: addDaysToDateKey(easterKey, -47),
      type: 'optional',
      isRecurringYearly: false,
      enabled: true,
      hideFixedBlocks: true,
    },
    {
      id: `hol_br_sexta_santa_${year}`,
      name: 'Sexta-feira Santa',
      date: addDaysToDateKey(easterKey, -2),
      type: 'national',
      isRecurringYearly: false,
      enabled: true,
      hideFixedBlocks: true,
    },
    {
      id: `hol_br_corpus_christi_${year}`,
      name: 'Corpus Christi',
      date: addDaysToDateKey(easterKey, 60),
      type: 'optional',
      isRecurringYearly: false,
      enabled: true,
      hideFixedBlocks: true,
    },
  ];
}

export function createBrazilianHolidaysForYear(year: number): Holiday[] {
  return [...createFixedBrazilianHolidays(year), ...createMovableBrazilianHolidaysForYear(year)];
}

export function createInitialBrazilianHolidays(baseYear: number = new Date().getFullYear()): Holiday[] {
  const fixed = createFixedBrazilianHolidays(baseYear);
  const years = [baseYear - 1, baseYear, baseYear + 1, baseYear + 2];
  const movable = years.flatMap((y) => createMovableBrazilianHolidaysForYear(y));
  return [...fixed, ...movable];
}

export function getHolidaysOnDate(holidays: Holiday[] | undefined, dateKey: string): Holiday[] {
  if (!holidays || holidays.length === 0) return [];
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];
  const md = dateKey.slice(5);
  return holidays.filter((h) => {
    if (!h.enabled) return false;
    if (h.isRecurringYearly) {
      return h.date.slice(5) === md;
    }
    return h.date === dateKey;
  });
}

export function doesDateHideFixedBlocks(holidays: Holiday[] | undefined, dateKey: string): boolean {
  const active = getHolidaysOnDate(holidays, dateKey);
  return active.some((h) => h.hideFixedBlocks !== false);
}

export function isTimeBlockWithinDateRange(block: TimeBlock, dateKey: string): boolean {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return true;
  if (block.startDate && dateKey < block.startDate) return false;
  if (block.endDate && dateKey > block.endDate) return false;
  return true;
}

export function isTimeBlockSuppressedByHoliday(
  block: TimeBlock,
  dateKey: string,
  holidays?: Holiday[]
): boolean {
  if (block.skipOnHolidays === false) return false;
  return doesDateHideFixedBlocks(holidays, dateKey);
}

export function isTimeBlockSuppressedByVacation(
  block: TimeBlock,
  dateKey: string,
  vacationPeriods?: VacationPeriod[]
): boolean {
  if (block.type !== 'fixed') return false;
  return Boolean(isDateInPause(dateKey, vacationPeriods, 'pauseFixedBlocks'));
}

export function isTimeBlockActiveOnDate(
  block: TimeBlock,
  dateKey: string,
  holidays?: Holiday[],
  vacationPeriods?: VacationPeriod[]
): boolean {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return true;
  const dow = parseDateKey(dateKey).getDay();
  if (!isTimeBlockActiveOnDay(block, dow)) return false;
  if (!isTimeBlockWithinDateRange(block, dateKey)) return false;
  if (isTimeBlockSuppressedByHoliday(block, dateKey, holidays)) return false;
  if (isTimeBlockSuppressedByVacation(block, dateKey, vacationPeriods)) return false;
  return true;
}

export function isTimeBlockExpired(
  block: TimeBlock,
  todayKey: string = getTodayDateKey()
): boolean {
  return Boolean(block.endDate && block.endDate < todayKey);
}

export function getResolvedHolidayDateForYear(holiday: Holiday, year: number): string {
  if (holiday.isRecurringYearly && /^\d{4}-\d{2}-\d{2}$/.test(holiday.date)) {
    return `${year}-${holiday.date.slice(5)}`;
  }
  return holiday.date;
}

export function formatDaysOfWeekSummary(daysOfWeek?: number[]): string {
  if (!daysOfWeek || daysOfWeek.length === 0) return 'Todos os dias';
  const unique = Array.from(new Set(daysOfWeek.filter((d) => d >= 0 && d <= 6)));
  if (unique.length === 0 || unique.length === 7) return 'Todos os dias';
  if (unique.length === 5 && [1, 2, 3, 4, 5].every((d) => unique.includes(d))) {
    return 'Seg–Sex';
  }
  if (unique.length === 2 && unique.includes(0) && unique.includes(6)) {
    return 'Fim de semana';
  }
  return WEEK_DAYS_MON_FIRST.filter((d) => unique.includes(d.id))
    .map((d) => d.short)
    .join(', ');
}

export function isTaskTop3ForDate(task: Task, dateKey: string): boolean {
  if (task.archived || task.itemType === 'event' || !task.isTodayTop3) {
    return false;
  }
  if (task.dueDate === dateKey) return true;
  if (isRecurringTask(task) && doesTaskOccurOnDate(task, dateKey)) return true;
  return false;
}

export function formatSafeUrl(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// TIMELINE 24H CONFLICT DETECTION, FREE SLOT FINDER & SOLID LAYER BLENDING
// ============================================================================

export interface ScheduleConflictItem {
  id: string;
  kind: 'block' | 'event' | 'task';
  title: string;
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
  isRigid: boolean;
}

export interface DetectScheduleConflictsParams {
  dateKey: string;
  startTime?: string;
  durationMinutes: number;
  pillar?: PillarId;
  tasks: Task[];
  timeBlocks: TimeBlock[];
  holidays?: Holiday[];
  excludeTaskId?: string;
  includeFlexibleBlocks?: boolean;
}

export interface AlignedTimeBlockInfo {
  block: TimeBlock;
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
}

/**
 * Returns active TimeBlocks on `dateKey` (respecting weekday, validity range and holidays)
 * that overlap the interval and share the exact same `pillar` as the candidate task/event.
 */
export function findAlignedTimeBlocks({
  dateKey,
  startTime,
  durationMinutes,
  pillar,
  timeBlocks,
  holidays,
}: {
  dateKey: string;
  startTime?: string;
  durationMinutes: number;
  pillar?: PillarId;
  timeBlocks: TimeBlock[];
  holidays?: Holiday[];
}): AlignedTimeBlockInfo[] {
  if (!pillar) return [];
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];
  const startMin = parseTimeToMinutes(startTime);
  if (startMin === null) return [];

  const safeDuration = Math.max(15, durationMinutes > 0 ? durationMinutes : 60);
  const endMin = Math.min(1440, startMin + safeDuration);

  const matches: AlignedTimeBlockInfo[] = [];

  for (const block of timeBlocks) {
    if (!isTimeBlockActiveOnDate(block, dateKey, holidays)) continue;
    if (block.pillar !== pillar) continue;

    const bs = parseTimeToMinutes(block.startTime);
    const be = parseTimeToMinutes(block.endTime);
    if (bs === null) continue;
    const blockEnd = be !== null && be > bs ? Math.min(1440, be) : Math.min(1440, bs + 60);

    if (startMin < blockEnd && bs < endMin) {
      matches.push({
        block,
        startMin: bs,
        endMin: blockEnd,
        startTime: formatMinutesToTime(bs),
        endTime: formatMinutesToTime(blockEnd),
      });
    }
  }

  matches.sort((a, b) => {
    if (a.block.type !== b.block.type) return a.block.type === 'fixed' ? -1 : 1;
    return a.startMin - b.startMin;
  });

  return matches;
}

/**
 * Detects time overlaps between a candidate interval and all active TimeBlocks (for that weekday)
 * and scheduled non-archived Tasks/Events occurring on `dateKey`.
 *
 * Pillar Alignment Rule:
 * - If `pillar` matches `block.pillar`, that TimeBlock is NOT flagged as a conflict
 *   (the task/event is legitimately executed inside its thematic/fixed block).
 * - Overlaps with a fixed TimeBlock of a DIFFERENT pillar (or incompatible pillar)
 *   or with any other scheduled Task/Event remain flagged as conflicts.
 */
export function detectScheduleConflicts({
  dateKey,
  startTime,
  durationMinutes,
  pillar,
  tasks,
  timeBlocks,
  holidays,
  excludeTaskId,
  includeFlexibleBlocks = false,
}: DetectScheduleConflictsParams): ScheduleConflictItem[] {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];
  const startMin = parseTimeToMinutes(startTime);
  if (startMin === null) return [];

  const safeDuration = Math.max(15, durationMinutes > 0 ? durationMinutes : 60);
  const endMin = Math.min(1440, startMin + safeDuration);

  const conflicts: ScheduleConflictItem[] = [];

  for (const block of timeBlocks) {
    if (!isTimeBlockActiveOnDate(block, dateKey, holidays)) continue;
    const isFixed = block.type === 'fixed';
    if (!isFixed && !includeFlexibleBlocks) continue;

    // Smart Pillar Alignment Exemption: same pillar is never a conflict
    if (pillar && block.pillar && block.pillar === pillar) continue;

    const bs = parseTimeToMinutes(block.startTime);
    const be = parseTimeToMinutes(block.endTime);
    if (bs === null) continue;
    const blockEnd = be !== null && be > bs ? Math.min(1440, be) : Math.min(1440, bs + 60);

    if (startMin < blockEnd && bs < endMin) {
      conflicts.push({
        id: `block_${block.id}`,
        kind: 'block',
        title: block.title,
        startMin: bs,
        endMin: blockEnd,
        startTime: formatMinutesToTime(bs),
        endTime: formatMinutesToTime(blockEnd),
        isRigid: isFixed,
      });
    }
  }

  for (const t of tasks) {
    if (t.archived) continue;
    if (excludeTaskId && t.id === excludeTaskId) continue;
    if (!doesTaskOccurOnDate(t, dateKey)) continue;

    const ts = parseTimeToMinutes(t.startTime);
    if (ts === null) continue;
    const tDur = t.durationMinutes > 0 ? t.durationMinutes : 60;
    const te = Math.min(1440, ts + Math.max(15, tDur));

    if (startMin < te && ts < endMin) {
      const isEvent = t.itemType === 'event';
      conflicts.push({
        id: `task_${t.id}`,
        kind: isEvent ? 'event' : 'task',
        title: t.title,
        startMin: ts,
        endMin: te,
        startTime: formatMinutesToTime(ts),
        endTime: formatMinutesToTime(te),
        isRigid: isEvent,
      });
    }
  }

  // Sort: fixed blocks first, then events, then tasks; tie-break by earliest startMin
  const kindWeight: Record<ScheduleConflictItem['kind'], number> = {
    block: 0,
    event: 1,
    task: 2,
  };
  conflicts.sort((a, b) => {
    if (a.isRigid !== b.isRigid) return a.isRigid ? -1 : 1;
    if (kindWeight[a.kind] !== kindWeight[b.kind]) return kindWeight[a.kind] - kindWeight[b.kind];
    return a.startMin - b.startMin;
  });

  return conflicts;
}

export function formatConflictTooltip(conflicts: ScheduleConflictItem[]): string | null {
  if (conflicts.length === 0) return null;
  const first = conflicts[0];
  const rest = conflicts.length - 1;
  const base = `Conflito com: ${first.title} (${first.startTime} – ${first.endTime})`;
  return rest > 0 ? `${base} e +${rest}` : base;
}

export interface FindNextFreeTimeSlotParams {
  dateKey: string;
  durationMinutes: number;
  preferredStartTime?: string;
  pillar?: PillarId;
  tasks: Task[];
  timeBlocks: TimeBlock[];
  holidays?: Holiday[];
  excludeTaskId?: string;
}

export interface FreeTimeSlotResult {
  dateKey: string;
  startTime: string;
  endTime: string;
  wrappedToNextDay: boolean;
}

function collectMergedBusyIntervals(
  dateKey: string,
  tasks: Task[],
  timeBlocks: TimeBlock[],
  excludeTaskId?: string,
  pillar?: PillarId,
  holidays?: Holiday[]
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];

  for (const block of timeBlocks) {
    if (block.type !== 'fixed') continue;
    if (!isTimeBlockActiveOnDate(block, dateKey, holidays)) continue;
    // Allow scheduling inside a fixed block of the same pillar
    if (pillar && block.pillar && block.pillar === pillar) continue;
    const bs = parseTimeToMinutes(block.startTime);
    const be = parseTimeToMinutes(block.endTime);
    if (bs === null) continue;
    const blockEnd = be !== null && be > bs ? Math.min(1440, be) : Math.min(1440, bs + 60);
    raw.push([bs, blockEnd]);
  }

  for (const t of tasks) {
    if (t.archived) continue;
    if (excludeTaskId && t.id === excludeTaskId) continue;
    if (!doesTaskOccurOnDate(t, dateKey)) continue;
    const ts = parseTimeToMinutes(t.startTime);
    if (ts === null) continue;
    const tDur = t.durationMinutes > 0 ? t.durationMinutes : 60;
    raw.push([ts, Math.min(1440, ts + Math.max(15, tDur))]);
  }

  if (raw.length === 0) return [];
  raw.sort((a, b) => a[0] - b[0]);

  const merged: Array<[number, number]> = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const [s, e] = raw[i];
    const last = merged[merged.length - 1];
    if (s <= last[1]) {
      last[1] = Math.max(last[1], e);
    } else {
      merged.push([s, e]);
    }
  }
  return merged;
}

function scanGapInIntervals(
  busy: Array<[number, number]>,
  rangeStart: number,
  rangeEnd: number,
  duration: number
): number | null {
  let cursor = rangeStart;
  for (const [bs, be] of busy) {
    if (be <= cursor) continue;
    if (bs - cursor >= duration && cursor + duration <= rangeEnd) {
      return cursor;
    }
    cursor = Math.max(cursor, be);
    if (cursor + duration > rangeEnd) return null;
  }
  if (cursor + duration <= rangeEnd) {
    return cursor;
  }
  return null;
}

/**
 * Finds the next conflict-free slot with length >= durationMinutes.
 * Respects same-pillar fixed blocks as valid open space for tasks/events of that pillar.
 * 1) Scans from `preferredStartTime` (rounded to 15m) until 24:00 on `dateKey`.
 * 2) If none fits, scans from 06:00 until `preferredStartTime` on `dateKey`.
 * 3) If the entire day is full, checks the following day from 08:00 to 24:00.
 */
export function findNextFreeTimeSlot({
  dateKey,
  durationMinutes,
  preferredStartTime,
  pillar,
  tasks,
  timeBlocks,
  holidays,
  excludeTaskId,
}: FindNextFreeTimeSlotParams): FreeTimeSlotResult | null {
  const safeDate =
    dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayDateKey();
  const safeDuration = Math.max(15, Math.min(1440, durationMinutes > 0 ? durationMinutes : 60));
  const rawPreferred = parseTimeToMinutes(preferredStartTime);
  const alignedPreferred =
    rawPreferred !== null ? Math.min(1440 - safeDuration, Math.ceil(rawPreferred / 15) * 15) : 8 * 60;

  const busyToday = collectMergedBusyIntervals(safeDate, tasks, timeBlocks, excludeTaskId, pillar, holidays);

  const afterPreferred = scanGapInIntervals(busyToday, Math.max(0, alignedPreferred), 1440, safeDuration);
  if (afterPreferred !== null) {
    return {
      dateKey: safeDate,
      startTime: formatMinutesToTime(afterPreferred),
      endTime: formatMinutesToTime(Math.min(1440, afterPreferred + safeDuration)),
      wrappedToNextDay: false,
    };
  }

  if (alignedPreferred > 6 * 60) {
    const earlierToday = scanGapInIntervals(busyToday, 6 * 60, alignedPreferred + safeDuration, safeDuration);
    if (earlierToday !== null && earlierToday + safeDuration <= 1440) {
      return {
        dateKey: safeDate,
        startTime: formatMinutesToTime(earlierToday),
        endTime: formatMinutesToTime(Math.min(1440, earlierToday + safeDuration)),
        wrappedToNextDay: false,
      };
    }
  }

  const nextDayKey = addDaysToDateKey(safeDate, 1);
  const busyNextDay = collectMergedBusyIntervals(nextDayKey, tasks, timeBlocks, excludeTaskId, pillar, holidays);
  const nextDaySlot =
    scanGapInIntervals(busyNextDay, 8 * 60, 1440, safeDuration) ??
    scanGapInIntervals(busyNextDay, 6 * 60, 1440, safeDuration);
  if (nextDaySlot !== null) {
    return {
      dateKey: nextDayKey,
      startTime: formatMinutesToTime(nextDaySlot),
      endTime: formatMinutesToTime(Math.min(1440, nextDaySlot + safeDuration)),
      wrappedToNextDay: true,
    };
  }

  return null;
}

function parseHexChannels(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return null;
  return [r, g, b];
}

/**
 * Produces a 100%-opaque solid RGB color by blending `accentHex` over `baseHex`
 * so foreground cards on the 24h timeline never bleed background TimeBlock text through.
 */
export function blendHexOnSolid(accentHex: string, baseHex: string, weight: number): string {
  const accent = parseHexChannels(accentHex) ?? [128, 87, 227];
  const base = parseHexChannels(baseHex) ?? [24, 24, 34];
  const w = Math.max(0, Math.min(1, weight));
  const r = Math.round(base[0] * (1 - w) + accent[0] * w);
  const g = Math.round(base[1] * (1 - w) + accent[1] * w);
  const b = Math.round(base[2] * (1 - w) + accent[2] * w);
  return `rgb(${r}, ${g}, ${b})`;
}

// ============================================================================
// CHRONOLOGICAL TIME SORTING (MONTHLY VIEW & DAILY AGENDAS)
// ============================================================================

export interface TimeSortableItem {
  startTime?: string;
  itemType?: TaskItemType;
  title: string;
  isTodayTop3?: boolean;
  todaySlot?: number;
  impact?: ImpactLevel;
}

const IMPACT_PRIORITY_RANK: Record<ImpactLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Compares two schedule items chronologically:
 * 1. Items WITH valid `startTime` ("HH:mm") come first, sorted numerically by total minutes since 00:00.
 * 2. On identical `startTime`, Events come before Tasks, then alphabetical by title (PT-BR).
 * 3. Items WITHOUT `startTime` come after timed items: all-day Events first, then Tasks by
 *    priority (Top 3 -> impact) and finally by title (PT-BR).
 */
export function compareItemsByTime(a: TimeSortableItem, b: TimeSortableItem): number {
  const aMin = parseTimeToMinutes(a.startTime);
  const bMin = parseTimeToMinutes(b.startTime);
  const aHasTime = aMin !== null;
  const bHasTime = bMin !== null;

  if (aHasTime && bHasTime) {
    if (aMin !== bMin) return aMin - bMin;
    const aIsEvent = a.itemType === 'event';
    const bIsEvent = b.itemType === 'event';
    if (aIsEvent !== bIsEvent) return aIsEvent ? -1 : 1;
    return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
  }

  if (aHasTime !== bHasTime) {
    return aHasTime ? -1 : 1;
  }

  // Both have no startTime: all-day Events first, then Tasks by priority & title
  const aIsEvent = a.itemType === 'event';
  const bIsEvent = b.itemType === 'event';
  if (aIsEvent !== bIsEvent) return aIsEvent ? -1 : 1;

  if (!aIsEvent && !bIsEvent) {
    const aTop3 = Boolean(a.isTodayTop3);
    const bTop3 = Boolean(b.isTodayTop3);
    if (aTop3 !== bTop3) return aTop3 ? -1 : 1;
    if (aTop3 && bTop3 && (a.todaySlot ?? 9) !== (b.todaySlot ?? 9)) {
      return (a.todaySlot ?? 9) - (b.todaySlot ?? 9);
    }
    const aImpact = a.impact ? IMPACT_PRIORITY_RANK[a.impact] : 1;
    const bImpact = b.impact ? IMPACT_PRIORITY_RANK[b.impact] : 1;
    if (aImpact !== bImpact) return aImpact - bImpact;
  }

  return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
}

export function sortByTime<T extends TimeSortableItem>(items: readonly T[]): T[] {
  return [...items].sort(compareItemsByTime);
}

export function sortTaskOccurrencesByTime(
  occurrences: readonly TaskDateOccurrence[]
): TaskDateOccurrence[] {
  return [...occurrences].sort((a, b) => compareItemsByTime(a.task, b.task));
}


