import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  Filter,
  History,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  WORKOUT_EFFORT_LABELS,
  formatDateKeyShortPT,
  formatDuration,
  getTodayDateKey,
  parseDateKey,
} from '../../types/planner';
import { formatDurationSummaryPT } from '../../utils/workoutSession';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import { DurationSelector, FieldLabel, TactileInput } from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function formatMonthKeyPT(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (!Number.isInteger(monthIdx) || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${MONTH_NAMES_PT[monthIdx]} ${yearStr}`;
}

export const WorkoutHistoryView: React.FC = () => {
  const { state, addWorkoutLog, deleteWorkoutLog, showToast } = usePlanner();
  const todayKey = getTodayDateKey();

  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Retroactive log modal state
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDate, setLogDate] = useState<string>(todayKey);
  const [logPresetId, setLogPresetId] = useState<string>('custom');
  const [logName, setLogName] = useState<string>('');
  const [logDuration, setLogDuration] = useState<number>(45);
  const [logCompletedEx, setLogCompletedEx] = useState<string>('0');
  const [logTotalEx, setLogTotalEx] = useState<string>('0');
  const [logNotes, setLogNotes] = useState<string>('');

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const log of state.workoutLogs) {
      set.add(log.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.workoutLogs]);

  const filteredLogs = useMemo(() => {
    const base =
      selectedMonth === 'all'
        ? state.workoutLogs
        : state.workoutLogs.filter((l) => l.date.startsWith(selectedMonth));
    return [...base].sort((a, b) => b.date.localeCompare(a.date));
  }, [state.workoutLogs, selectedMonth]);

  const filteredStats = useMemo(() => {
    const totalSessions = filteredLogs.length;
    const totalMinutes = filteredLogs.reduce((acc, l) => acc + (l.durationMinutes ?? 0), 0);
    return { totalSessions, totalMinutes };
  }, [filteredLogs]);

  const applyPreset = (presetId: string) => {
    setLogPresetId(presetId);
    if (presetId === 'custom') return;
    const dow = Number(presetId) as DayOfWeekIndex;
    const plan = state.workoutPlan.find((w) => w.dayOfWeek === dow);
    if (!plan) return;
    setLogName(plan.title || 'Treino do Dia');
    setLogDuration(plan.durationMinutes || 45);
    const exCount = plan.exercises.length;
    setLogTotalEx(String(exCount));
    setLogCompletedEx(String(exCount));
  };

  const openRetroactiveModal = () => {
    const defaultDate = todayKey;
    const dow = parseDateKey(defaultDate).getDay() as DayOfWeekIndex;
    const plan = state.workoutPlan.find((w) => w.dayOfWeek === dow);
    setLogDate(defaultDate);
    if (plan && !plan.isRestDay) {
      setLogPresetId(String(dow));
      setLogName(plan.title);
      setLogDuration(plan.durationMinutes || 45);
      setLogTotalEx(String(plan.exercises.length));
      setLogCompletedEx(String(plan.exercises.length));
    } else {
      const firstActive = state.workoutPlan.find((w) => !w.isRestDay);
      if (firstActive) {
        setLogPresetId(String(firstActive.dayOfWeek));
        setLogName(firstActive.title);
        setLogDuration(firstActive.durationMinutes || 45);
        setLogTotalEx(String(firstActive.exercises.length));
        setLogCompletedEx(String(firstActive.exercises.length));
      } else {
        setLogPresetId('custom');
        setLogName('');
        setLogDuration(45);
        setLogTotalEx('0');
        setLogCompletedEx('0');
      }
    }
    setLogNotes('');
    setLogModalOpen(true);
  };

  const handleSubmitRetroactive = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = logName.trim();
    if (!cleanName || !/^\d{4}-\d{2}-\d{2}$/.test(logDate)) return;

    const totalEx = Math.max(0, Number.parseInt(logTotalEx, 10) || 0);
    const completedEx = Math.max(
      0,
      Math.min(
        totalEx > 0 ? totalEx : 999,
        Number.parseInt(logCompletedEx, 10) || 0
      )
    );

    addWorkoutLog({
      date: logDate,
      workoutDayId: logPresetId,
      workoutName: cleanName,
      completedExercises: completedEx,
      totalExercises: totalEx,
      durationMinutes: logDuration,
      notes: logNotes.trim() || undefined,
    });

    showToast('Treino adicionado ao histórico!', 'success');
    setLogModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Filter & Action Toolbar */}
      <section className={`${SURFACE_CARD} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
            <History className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
              Histórico de Treinos
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {filteredStats.totalSessions}{' '}
              {filteredStats.totalSessions === 1 ? 'sessão registrada' : 'sessões registradas'}
              {filteredStats.totalMinutes > 0 && (
                <> · {formatDuration(filteredStats.totalMinutes)} acumulados</>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <select
              aria-label="Filtrar histórico por mês"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background pl-8 pr-7 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
            >
              <option value="all">Todos os meses</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyPT(mk)}
                </option>
              ))}
            </select>
          </div>

          {selectedMonth !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedMonth('all')}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-background px-2.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              <span>Limpar</span>
            </button>
          )}

          <button
            type="button"
            onClick={openRetroactiveModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors shrink-0"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Registrar Treino</span>
          </button>
        </div>
      </section>

      {/* Chronological Log List */}
      {filteredLogs.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 sm:p-10 text-center space-y-3`}>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-primary">
            <Dumbbell className="h-6 w-6" />
          </span>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-foreground">
              {selectedMonth === 'all'
                ? 'Nenhum treino registrado ainda'
                : `Sem registros em ${formatMonthKeyPT(selectedMonth)}`}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Conclua seu treino do dia na aba Fichas & Execução ou registre uma sessão retroativa
              para construir seu histórico anual.
            </p>
          </div>
          <button
            type="button"
            onClick={openRetroactiveModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Registrar Treino Retroativo</span>
          </button>
        </section>
      ) : (
        <div className="space-y-2.5">
          {filteredLogs.map((log) => {
            const dt = parseDateKey(log.date);
            const weekdayMeta = DAYS_OF_WEEK.find((d) => d.id === dt.getDay());
            const yearNum = dt.getFullYear();
            const isConfirming = confirmDeleteId === log.id;
            const completionRatio =
              log.totalExercises > 0
                ? `${log.completedExercises}/${log.totalExercises} exercícios`
                : null;

            return (
              <article
                key={log.id}
                className={`${SURFACE_CARD} p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/35`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {/* Date pill */}
                  <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-secondary/70 px-2.5 py-2 min-w-[68px] shrink-0 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {weekdayMeta?.short}
                    </span>
                    <span className="text-xs font-bold text-foreground tabular-nums mt-0.5">
                      {formatDateKeyShortPT(log.date)}
                    </span>
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {yearNum}
                    </span>
                  </div>

                  {/* Workout details */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground leading-snug">
                        {log.workoutName}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-md bg-success-soft border border-success/25 px-2 py-0.5 text-[10px] font-semibold text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        Concluído
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                      {(typeof log.durationSeconds === 'number' && log.durationSeconds > 0) ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 font-mono">
                          <Clock className="h-3 w-3" />
                          {formatDurationSummaryPT(log.durationSeconds)}
                        </span>
                      ) : typeof log.durationMinutes === 'number' && log.durationMinutes > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 font-mono">
                          <Clock className="h-3 w-3" />
                          {formatDuration(log.durationMinutes)}
                        </span>
                      ) : null}
                      {completionRatio && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5">
                          <Dumbbell className="h-3 w-3" />
                          {completionRatio}
                          {typeof log.totalSets === 'number' && log.totalSets > 0 && (
                            <span className="font-mono opacity-85">
                              {' '}· {log.completedSets ?? 0}/{log.totalSets} séries
                            </span>
                          )}
                        </span>
                      )}
                      {log.effortLevel && (
                        <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-medium text-foreground/85">
                          Esforço: {WORKOUT_EFFORT_LABELS[log.effortLevel]}
                        </span>
                      )}
                    </div>

                    {log.notes && (
                      <p className="inline-flex items-start gap-1.5 text-xs text-muted-foreground leading-relaxed">
                        <StickyNote className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-70" />
                        <span>{log.notes}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Delete action with inline confirmation */}
                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          deleteWorkoutLog(log.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-destructive px-2.5 py-1.5 text-xs font-medium text-white hover:brightness-110 transition-all"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(log.id)}
                      aria-label={`Excluir registro ${log.workoutName}`}
                      title="Excluir registro"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Retroactive Workout Registration Modal */}
      <ResponsiveSheet
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Registrar Treino no Histórico"
        subtitle="Adicione um treino concluído hoje ou em uma data anterior"
        maxWidthClass="md:max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setLogModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="retroactive-workout-form"
              disabled={!logName.trim() || !logDate}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-45 transition-colors shrink-0"
            >
              Salvar Registro
            </button>
          </>
        }
      >
        <form id="retroactive-workout-form" onSubmit={handleSubmitRetroactive} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="log-date-input" required>
                Data do Treino
              </FieldLabel>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="log-date-input"
                  type="date"
                  required
                  max={todayKey}
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring/50"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="log-preset-select">Ficha Base</FieldLabel>
              <select
                id="log-preset-select"
                value={logPresetId}
                onChange={(e) => applyPreset(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
              >
                <option value="custom">Personalizado / Avulso</option>
                {state.workoutPlan.map((w) => {
                  const meta = DAYS_OF_WEEK.find((d) => d.id === w.dayOfWeek);
                  return (
                    <option key={w.dayOfWeek} value={String(w.dayOfWeek)}>
                      {meta?.short} · {w.title || 'Sem título'}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="log-name-input" required>
              Nome do Treino
            </FieldLabel>
            <TactileInput
              id="log-name-input"
              type="text"
              required
              value={logName}
              onChange={(e) => setLogName(e.target.value)}
              placeholder="Ex.: Treino A — Peito e Tríceps"
            />
          </div>

          <div>
            <FieldLabel>Duração da Sessão</FieldLabel>
            <DurationSelector value={logDuration} onChange={setLogDuration} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="log-completed-ex">Exercícios Concluídos</FieldLabel>
              <TactileInput
                id="log-completed-ex"
                type="number"
                min={0}
                value={logCompletedEx}
                onChange={(e) => setLogCompletedEx(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="log-total-ex">Total de Exercícios</FieldLabel>
              <TactileInput
                id="log-total-ex"
                type="number"
                min={0}
                value={logTotalEx}
                onChange={(e) => setLogTotalEx(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="log-notes-input">Observações (Opcional)</FieldLabel>
            <textarea
              id="log-notes-input"
              rows={2}
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              placeholder="Ex.: Carga aumentada no supino, sensação de energia alta..."
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 resize-none"
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
