import {
  ActiveFocusTimerState,
  FocusTargetKind,
  FocusTimerMode,
  PillarId,
  WheelOfLifeMacroPillar,
  getTodayDateKey,
} from '../types/planner';

export const ACTIVE_FOCUS_TIMER_STORAGE_KEY = 'vertex_active_focus_timer_v1';

const VALID_PILLARS: PillarId[] = ['focus', 'school', 'dev', 'academic', 'personal'];
const VALID_MODES: FocusTimerMode[] = ['15', '25', '50', 'custom', 'free'];
const VALID_MACRO_PILLARS: WheelOfLifeMacroPillar[] = [
  'productivity',
  'vision',
  'selfcare',
  'lifestyle',
];

export const FOCUS_MACRO_PILLARS: {
  id: WheelOfLifeMacroPillar;
  label: string;
  hex: string;
  mappedPillarId: PillarId;
}[] = [
  { id: 'productivity', label: 'Produtividade', hex: '#8057E3', mappedPillarId: 'focus' },
  { id: 'vision', label: 'Visão', hex: '#EAB308', mappedPillarId: 'academic' },
  { id: 'selfcare', label: 'Autocuidado', hex: '#22C55E', mappedPillarId: 'personal' },
  { id: 'lifestyle', label: 'Estilo de Vida', hex: '#38BDF8', mappedPillarId: 'personal' },
];

export function getMacroPillarMeta(id?: WheelOfLifeMacroPillar) {
  return FOCUS_MACRO_PILLARS.find((p) => p.id === id) ?? FOCUS_MACRO_PILLARS[0];
}

export function getTargetSecondsForMode(
  mode: FocusTimerMode,
  customMinutes: number = 35
): number | null {
  if (mode === '15') return 15 * 60;
  if (mode === '25') return 25 * 60;
  if (mode === '50') return 50 * 60;
  if (mode === 'custom') {
    const safe = Math.max(1, Math.min(180, Math.round(customMinutes || 35)));
    return safe * 60;
  }
  return null;
}

export function createIdleFocusTimerState(options?: {
  mode?: FocusTimerMode;
  customMinutes?: number;
  targetKind?: FocusTargetKind;
  linkedTaskId?: string | null;
  linkedPillarId?: PillarId;
  macroPillar?: WheelOfLifeMacroPillar;
  customTitle?: string;
  dateKey?: string;
}): ActiveFocusTimerState {
  const mode = options?.mode ?? '25';
  const customMinutes = Math.max(1, Math.min(180, Math.round(options?.customMinutes ?? 35)));
  const targetKind = options?.targetKind ?? (options?.linkedTaskId ? 'task' : 'free');
  const macroPillar = options?.macroPillar ?? 'productivity';
  const linkedPillarId =
    options?.linkedPillarId ??
    (targetKind === 'pillar' ? getMacroPillarMeta(macroPillar).mappedPillarId : 'focus');

  return {
    mode,
    customMinutes,
    targetSeconds: getTargetSecondsForMode(mode, customMinutes),
    startedAt: null,
    pausedAt: null,
    accumulatedPausedMs: 0,
    targetKind,
    linkedTaskId: targetKind === 'task' ? options?.linkedTaskId ?? null : null,
    linkedPillarId,
    macroPillar,
    customTitle: options?.customTitle ?? '',
    dateKey: options?.dateKey ?? getTodayDateKey(),
  };
}

export function getFocusTimerElapsedMs(
  timer: ActiveFocusTimerState,
  nowMs: number = Date.now()
): number {
  if (timer.startedAt === null) return 0;
  const reference = timer.pausedAt ?? nowMs;
  return Math.max(0, reference - timer.startedAt - timer.accumulatedPausedMs);
}

export function isFocusTimerRunning(timer: ActiveFocusTimerState): boolean {
  return timer.startedAt !== null && timer.pausedAt === null;
}

export function isFocusTimerPaused(timer: ActiveFocusTimerState): boolean {
  return timer.startedAt !== null && timer.pausedAt !== null;
}

export function isFocusTimerActive(timer: ActiveFocusTimerState): boolean {
  return timer.startedAt !== null;
}

export function getFocusTimerDisplaySeconds(
  timer: ActiveFocusTimerState,
  nowMs: number = Date.now()
): number {
  const elapsedSec = Math.floor(getFocusTimerElapsedMs(timer, nowMs) / 1000);
  if (timer.targetSeconds === null) {
    return elapsedSec;
  }
  return Math.max(0, timer.targetSeconds - elapsedSec);
}

export function formatFocusClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function loadActiveFocusTimerState(
  fallbackMode: FocusTimerMode = '25'
): ActiveFocusTimerState {
  try {
    const raw = localStorage.getItem(ACTIVE_FOCUS_TIMER_STORAGE_KEY);
    if (!raw) return createIdleFocusTimerState({ mode: fallbackMode });
    const parsed = JSON.parse(raw) as Partial<ActiveFocusTimerState>;
    const mode: FocusTimerMode = VALID_MODES.includes(parsed.mode as FocusTimerMode)
      ? (parsed.mode as FocusTimerMode)
      : fallbackMode;
    const customMinutes =
      typeof parsed.customMinutes === 'number' &&
      Number.isFinite(parsed.customMinutes) &&
      parsed.customMinutes >= 1 &&
      parsed.customMinutes <= 180
        ? Math.round(parsed.customMinutes)
        : 35;
    const targetSeconds = getTargetSecondsForMode(mode, customMinutes);
    const startedAt =
      typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt)
        ? parsed.startedAt
        : null;
    const pausedAt =
      startedAt !== null &&
      typeof parsed.pausedAt === 'number' &&
      Number.isFinite(parsed.pausedAt) &&
      parsed.pausedAt >= startedAt
        ? parsed.pausedAt
        : null;
    const accumulatedPausedMs =
      typeof parsed.accumulatedPausedMs === 'number' &&
      Number.isFinite(parsed.accumulatedPausedMs) &&
      parsed.accumulatedPausedMs >= 0
        ? parsed.accumulatedPausedMs
        : 0;
    const linkedTaskId =
      typeof parsed.linkedTaskId === 'string' && parsed.linkedTaskId.trim().length > 0
        ? parsed.linkedTaskId
        : null;
    const targetKind: FocusTargetKind =
      parsed.targetKind === 'task' ||
      parsed.targetKind === 'pillar' ||
      parsed.targetKind === 'free'
        ? parsed.targetKind
        : linkedTaskId
          ? 'task'
          : 'free';
    const linkedPillarId: PillarId = VALID_PILLARS.includes(parsed.linkedPillarId as PillarId)
      ? (parsed.linkedPillarId as PillarId)
      : 'focus';
    const macroPillar: WheelOfLifeMacroPillar = VALID_MACRO_PILLARS.includes(
      parsed.macroPillar as WheelOfLifeMacroPillar
    )
      ? (parsed.macroPillar as WheelOfLifeMacroPillar)
      : 'productivity';
    const customTitle =
      typeof parsed.customTitle === 'string' ? parsed.customTitle : '';
    const dateKey =
      typeof parsed.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dateKey)
        ? parsed.dateKey
        : getTodayDateKey();

    return {
      mode,
      customMinutes,
      targetSeconds,
      startedAt,
      pausedAt,
      accumulatedPausedMs,
      targetKind,
      linkedTaskId: targetKind === 'task' ? linkedTaskId : null,
      linkedPillarId,
      macroPillar,
      customTitle,
      dateKey,
    };
  } catch {
    return createIdleFocusTimerState({ mode: fallbackMode });
  }
}

export function saveActiveFocusTimerState(state: ActiveFocusTimerState): void {
  try {
    localStorage.setItem(ACTIVE_FOCUS_TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveFocusTimerState(): void {
  try {
    localStorage.removeItem(ACTIVE_FOCUS_TIMER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
