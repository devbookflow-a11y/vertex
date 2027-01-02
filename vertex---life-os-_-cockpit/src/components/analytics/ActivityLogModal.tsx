import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Plus, Trash2 } from 'lucide-react';
import {
  ACTIVITY_PILLAR_META,
  ActivityLog,
  ActivityTracker,
  formatDateKeyShortPT,
  getActivityLogDateKey,
  getTodayDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  MODAL_PRIMARY_BTN_CLASS,
  MODAL_SECONDARY_BTN_CLASS,
  TactileInput,
} from '../ui/TactileFormControls';
import { getActivityIcon } from './activityIcons';

interface ActivityLogModalProps {
  open: boolean;
  initialMode: 'log' | 'history';
  tracker: ActivityTracker | null;
  logs: ActivityLog[];
  onClose: () => void;
  onLogSubmit: (payload: {
    trackerId: string;
    loggedAt: string;
    durationMinutes: number | null;
    note: string | null;
  }) => void;
  onDeleteLog: (logId: string) => void;
}

const DURATION_PRESETS = [15, 30, 45, 60, 90] as const;

function formatLogTimeLabel(loggedAt: string): string {
  const match = loggedAt.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

export const ActivityLogModal: React.FC<ActivityLogModalProps> = ({
  open,
  initialMode,
  tracker,
  logs,
  onClose,
  onLogSubmit,
  onDeleteLog,
}) => {
  const [mode, setMode] = useState<'log' | 'history'>(initialMode);
  const [dateStr, setDateStr] = useState(getTodayDateKey());
  const [timeStr, setTimeStr] = useState('');
  const [durationStr, setDurationStr] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    const now = new Date();
    setDateStr(getTodayDateKey());
    setTimeStr(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    );
    setDurationStr('');
    setNote('');
  }, [open, initialMode, tracker?.id]);

  const trackerLogs = useMemo(() => {
    if (!tracker) return [];
    return logs
      .filter((l) => l.trackerId === tracker.id)
      .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  }, [logs, tracker]);

  if (!tracker) return null;

  const pillarMeta = ACTIVITY_PILLAR_META[tracker.pillar];
  const IconComp = getActivityIcon(tracker.icon);

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateStr) return;
    const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? `${timeStr}:00` : '';
    const loggedAt = cleanTime ? `${dateStr}T${cleanTime}` : dateStr;
    const rawDuration = Number(durationStr);
    const durationMinutes =
      durationStr.trim() && Number.isFinite(rawDuration) && rawDuration > 0
        ? Math.min(1440, Math.round(rawDuration))
        : null;

    onLogSubmit({
      trackerId: tracker.id,
      loggedAt,
      durationMinutes,
      note: note.trim() || null,
    });
    onClose();
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={tracker.title}
      subtitle={
        mode === 'log'
          ? 'Registrar sessão em data específica, com duração ou nota opcional'
          : `${trackerLogs.length} ${trackerLogs.length === 1 ? 'registro salvo' : 'registros salvos'} no histórico`
      }
      maxWidthClass="md:max-w-lg"
      headerRight={
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: pillarMeta.hex }}
            aria-hidden="true"
          />
          <IconComp className="h-3.5 w-3.5 shrink-0" style={{ color: pillarMeta.hex }} />
        </span>
      }
      footer={
        mode === 'log' ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 sm:flex-none shrink-0 ${MODAL_SECONDARY_BTN_CLASS}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="activity-log-detail-form"
              disabled={!dateStr}
              className={`flex-1 sm:flex-none shrink-0 ${MODAL_PRIMARY_BTN_CLASS}`}
            >
              Registrar (+1)
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMode('log')}
              className={`flex-1 sm:flex-none shrink-0 inline-flex items-center justify-center gap-1.5 ${MODAL_PRIMARY_BTN_CLASS}`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Novo registro</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 sm:flex-none shrink-0 ${MODAL_SECONDARY_BTN_CLASS}`}
            >
              Fechar
            </button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {/* Segmented mode switch */}
        <div
          role="tablist"
          aria-label="Alternar entre registrar sessão e histórico"
          className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'log'}
            onClick={() => setMode('log')}
            className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              mode === 'log'
                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Registrar com detalhes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'history'}
            onClick={() => setMode('history')}
            className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              mode === 'history'
                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Histórico ({trackerLogs.length})
          </button>
        </div>

        {mode === 'log' ? (
          <form id="activity-log-detail-form" onSubmit={handleSaveLog} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="actlog-date" required>
                  Data
                </FieldLabel>
                <TactileInput
                  id="actlog-date"
                  type="date"
                  required
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div>
                <FieldLabel htmlFor="actlog-time">Horário (opcional)</FieldLabel>
                <TactileInput
                  id="actlog-time"
                  type="time"
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="actlog-duration">Duração em minutos (opcional)</FieldLabel>
              <div className="flex flex-wrap items-center gap-1.5">
                {DURATION_PRESETS.map((mins) => {
                  const active = durationStr === String(mins);
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationStr(active ? '' : String(mins))}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
              <TactileInput
                id="actlog-duration"
                type="number"
                min={1}
                max={1440}
                value={durationStr}
                onChange={(e) => setDurationStr(e.target.value)}
                placeholder="Ex.: 60"
                className="font-mono tabular-nums"
              />
            </div>

            <div>
              <FieldLabel htmlFor="actlog-note">Observação (opcional)</FieldLabel>
              <textarea
                id="actlog-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex.: Society com amigos, repertório novo, 5km leve..."
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
              />
            </div>
          </form>
        ) : trackerLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--card-border)] p-8 text-center space-y-2">
            <Calendar className="h-6 w-6 text-[var(--text-muted)] mx-auto opacity-60" />
            <p className="text-sm font-medium text-[var(--text-main)]">
              Nenhum registro ainda
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Use o botão +1 no card ou registre uma data anterior para começar.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--card-border)] max-h-[340px] overflow-y-auto pr-1">
            {trackerLogs.map((log) => {
              const dk = getActivityLogDateKey(log.loggedAt);
              const year = dk.slice(0, 4);
              const time = formatLogTimeLabel(log.loggedAt);
              return (
                <div
                  key={log.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-semibold text-[var(--text-main)] tabular-nums">
                        {formatDateKeyShortPT(dk)}/{year}
                      </span>
                      {time && (
                        <>
                          <span className="text-[var(--text-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-[var(--text-muted)] tabular-nums">
                            {time}
                          </span>
                        </>
                      )}
                      {log.durationMinutes && (
                        <>
                          <span className="text-[var(--text-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[var(--text-muted)] tabular-nums">
                            <Clock className="h-3 w-3 shrink-0" />
                            {log.durationMinutes} min
                          </span>
                        </>
                      )}
                    </div>
                    {log.note && (
                      <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                        {log.note}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label="Remover registro"
                    title="Remover registro"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--bg-surface)] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ResponsiveSheet>
  );
};
