import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  History,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  Task,
  formatDuration,
  getResolvedPillarMeta,
} from '../types/planner';
import {
  formatFocusClock,
  getFocusTimerElapsedMs,
  getMacroPillarMeta,
  isFocusTimerActive,
  isFocusTimerRunning,
} from '../utils/focusTimerSession';
import { ResponsiveSheet } from './ui/ResponsiveSheet';

interface FocusTimerCardProps {
  activeDateKey: string;
  todayTasks?: Task[];
}

function formatClockTimePT(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export const FocusTimerCard: React.FC<FocusTimerCardProps> = ({ activeDateKey }) => {
  const {
    state,
    activeFocusTimer,
    openFocusMode,
    deleteFocusSession,
  } = usePlanner();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [historyOpen, setHistoryOpen] = useState(false);

  const sessionActive = isFocusTimerActive(activeFocusTimer);
  const sessionRunning = isFocusTimerRunning(activeFocusTimer);

  // Live tick ONLY while an active focus session is running
  useEffect(() => {
    if (!sessionRunning) {
      setNowMs(Date.now());
      return;
    }
    const tick = () => setNowMs(Date.now());
    tick();
    const id = window.setInterval(tick, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [sessionRunning]);

  const elapsedSeconds = Math.floor(getFocusTimerElapsedMs(activeFocusTimer, nowMs) / 1000);

  const activeSessionTargetLabel = useMemo(() => {
    if (activeFocusTimer.targetKind === 'task' && activeFocusTimer.linkedTaskId) {
      const found = state.tasks.find((t) => t.id === activeFocusTimer.linkedTaskId);
      if (found) return found.title;
    }
    if (activeFocusTimer.targetKind === 'pillar') {
      return getMacroPillarMeta(activeFocusTimer.macroPillar).label;
    }
    return activeFocusTimer.customTitle.trim() || 'Foco livre';
  }, [activeFocusTimer, state.tasks]);

  const todaySessions = useMemo(
    () => (state.focusSessions ?? []).filter((s) => s.date === activeDateKey),
    [state.focusSessions, activeDateKey]
  );

  const todayFocusedMinutes = useMemo(
    () => todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [todaySessions]
  );

  const latestSession = todaySessions[0] ?? (state.focusSessions ?? [])[0] ?? null;
  const recentSessions = useMemo(
    () => (state.focusSessions ?? []).slice(0, 20),
    [state.focusSessions]
  );

  const latestSessionSummary = useMemo(() => {
    if (!latestSession) return 'Modo Deep Work pronto';
    const label =
      latestSession.taskTitle ||
      latestSession.customTitle ||
      (latestSession.macroPillar
        ? getMacroPillarMeta(latestSession.macroPillar).label
        : getResolvedPillarMeta(latestSession.pillarId, state.settings.customPillars).shortLabel);
    return `Última: ${formatDuration(latestSession.durationMinutes)} · ${label}`;
  }, [latestSession, state.settings.customPillars]);

  const handleLaunchDeepWork = () => {
    openFocusMode(undefined, { dateKey: activeDateKey });
  };

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={handleLaunchDeepWork}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleLaunchDeepWork();
          }
        }}
        className="bento bento-interactive rounded-2xl p-5 flex flex-col justify-between gap-3 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 min-w-0"
      >
        {/* Top Row: Title + Icon / History */}
        <div className="flex items-center justify-between gap-2 w-full">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Timer de Foco
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {recentSessions.length > 0 && !sessionActive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHistoryOpen(true);
                }}
                aria-label="Ver histórico de sessões de foco"
                title="Histórico de foco"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <History className="h-3 w-3" />
                <span className="hidden sm:inline">Histórico</span>
              </button>
            )}
            {sessionActive ? (
              <Clock className="h-4 w-4 text-[var(--accent)] shrink-0" />
            ) : (
              <Sparkles className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
            )}
          </div>
        </div>

        {/* Center Readout: Live Active Elapsed Time OR Today Total Focused */}
        {sessionActive ? (
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums leading-none">
                {formatFocusClock(elapsedSeconds)}
              </span>
              <span
                className="text-[11px] font-medium"
                style={{ color: sessionRunning ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {sessionRunning ? 'em foco' : 'pausado'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
              {activeSessionTargetLabel}
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums leading-none">
                {todayFocusedMinutes > 0 ? formatDuration(todayFocusedMinutes) : '0m'}
              </span>
              <span className="text-xs text-[var(--text-muted)]">focados hoje</span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
              {latestSessionSummary}
            </p>
          </div>
        )}

        {/* Bottom Action Row */}
        <div className="flex items-center justify-between gap-2 w-full">
          <span
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap"
            style={{
              backgroundColor: sessionActive ? 'var(--accent)' : 'var(--accent-tint)',
              color: sessionActive ? '#FFFFFF' : 'var(--accent)',
            }}
          >
            <Play className="h-3 w-3 fill-current shrink-0" />
            <span>{sessionActive ? 'Retomar sessão' : 'Iniciar Foco'}</span>
          </span>

          <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] group-hover:text-[var(--text-main)] transition-colors whitespace-nowrap">
            <span>Deep Work</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </span>
        </div>
      </div>

      {/* Focus Sessions History Sheet */}
      <ResponsiveSheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Histórico de Foco"
        subtitle={
          todayFocusedMinutes > 0
            ? `Hoje: ${formatDuration(todayFocusedMinutes)} em ${todaySessions.length} ${todaySessions.length === 1 ? 'sessão' : 'sessões'}`
            : 'Sessões registradas no Modo Deep Work'
        }
        maxWidthClass="md:max-w-lg"
      >
        {recentSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--card-border)] p-6 text-center text-xs text-[var(--text-muted)]">
            Nenhuma sessão de foco concluída ainda. Inicie uma sessão de Deep Work de pelo menos 1 minuto para registrá-la aqui.
          </div>
        ) : (
          <div className="divide-y divide-[var(--card-border)]">
            {recentSessions.map((session) => {
              const pMeta = getResolvedPillarMeta(
                session.pillarId,
                state.settings.customPillars
              );
              const macroMeta = session.macroPillar
                ? getMacroPillarMeta(session.macroPillar)
                : null;
              const dotColor = macroMeta ? macroMeta.hex : pMeta.hex;
              const displayTitle =
                session.taskTitle ||
                session.customTitle ||
                (macroMeta ? `Foco · ${macroMeta.label}` : `Foco livre · ${pMeta.shortLabel}`);
              const modeLabel =
                session.mode === 'free'
                  ? 'Livre'
                  : session.mode === 'custom'
                    ? 'Personalizado'
                    : `${session.mode}m`;

              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                      <span className="text-xs sm:text-sm font-medium text-[var(--text-main)] truncate">
                        {displayTitle}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      {session.date.split('-').reverse().join('/')} ·{' '}
                      {formatClockTimePT(session.startedAt)}–{formatClockTimePT(session.completedAt)}{' '}
                      · {modeLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold text-[var(--text-main)] tabular-nums">
                      {formatDuration(session.durationMinutes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteFocusSession(session.id)}
                      aria-label="Remover sessão de foco"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--coral)] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ResponsiveSheet>
    </>
  );
};
