import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Plus,
  Check,
  Calendar,
  Flame,
  Archive,
  Edit3,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  CHALLENGE_DURATION_PRESETS,
  Challenge,
  ChallengeStatus,
  PillarId,
  addDaysToDateKey,
  formatDateKeyShortPT,
  getChallengeSummary,
  getResolvedPillarMeta,
  getTodayDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

type FilterTab = 'active' | 'completed' | 'archived';

const STATUS_LABELS: Record<ChallengeStatus, string> = {
  active: 'Ativo',
  completed: 'Concluído',
  archived: 'Arquivado',
};

function computeChallengeStreak(
  days: ReturnType<typeof getChallengeSummary>['days']
): number {
  const eligible = days.filter((d) => !d.isFuture);
  if (eligible.length === 0) return 0;
  let idx = eligible.length - 1;
  // If today is not yet completed, allow counting streak up through yesterday
  if (eligible[idx].isToday && !eligible[idx].isCompleted) {
    idx -= 1;
  }
  let streak = 0;
  while (idx >= 0) {
    if (eligible[idx].isCompleted) {
      streak += 1;
      idx -= 1;
    } else if (eligible[idx].isFrozen) {
      // Neutral bridge: frozen vacation days neither break nor increment the streak
      idx -= 1;
    } else {
      break;
    }
  }
  return streak;
}

export const ChallengesTab: React.FC = () => {
  const {
    state,
    addChallenge,
    updateChallenge,
    deleteChallenge,
    toggleChallengeDate,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const [filterStatus, setFilterStatus] = useState<FilterTab>('active');

  // Create / Edit Modal state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDuration, setFormDuration] = useState<number>(21);
  const [customDurationMode, setCustomDurationMode] = useState(false);
  const [formStartDate, setFormStartDate] = useState(todayKey);
  const [formPillar, setFormPillar] = useState<PillarId>('personal');
  const [formStatus, setFormStatus] = useState<ChallengeStatus>('active');

  const counts = useMemo(() => {
    let bestStreak = 0;
    for (const c of state.challenges) {
      const summary = getChallengeSummary(c, todayKey, state.vacation_periods);
      const streak = computeChallengeStreak(summary.days);
      if (streak > bestStreak) bestStreak = streak;
    }
    return {
      active: state.challenges.filter((c) => c.status === 'active').length,
      completed: state.challenges.filter((c) => c.status === 'completed').length,
      archived: state.challenges.filter((c) => c.status === 'archived').length,
      totalCheckins: state.challenges.reduce((sum, c) => sum + c.completedDates.length, 0),
      bestStreak,
    };
  }, [state.challenges, state.vacation_periods, todayKey]);

  const visibleChallenges = useMemo(
    () => state.challenges.filter((c) => c.status === filterStatus),
    [state.challenges, filterStatus]
  );

  const openCreateSheet = () => {
    setEditingChallenge(null);
    setFormTitle('');
    setFormDuration(21);
    setCustomDurationMode(false);
    setFormStartDate(todayKey);
    setFormPillar('personal');
    setFormStatus('active');
    setSheetOpen(true);
  };

  const openEditSheet = (challenge: Challenge) => {
    setEditingChallenge(challenge);
    setFormTitle(challenge.title);
    setFormDuration(challenge.durationDays);
    setCustomDurationMode(
      !(CHALLENGE_DURATION_PRESETS as readonly number[]).includes(challenge.durationDays)
    );
    setFormStartDate(challenge.startDate);
    setFormPillar(challenge.pillarId);
    setFormStatus(challenge.status);
    setSheetOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const safeDuration = Math.max(1, Math.min(365, Math.round(formDuration || 21)));

    if (editingChallenge) {
      updateChallenge(editingChallenge.id, {
        title: formTitle.trim(),
        durationDays: safeDuration,
        startDate: formStartDate || todayKey,
        pillarId: formPillar,
        status: formStatus,
      });
    } else {
      addChallenge({
        title: formTitle.trim(),
        durationDays: safeDuration,
        startDate: formStartDate || todayKey,
        pillarId: formPillar,
      });
      setFilterStatus('active');
    }
    setSheetOpen(false);
  };

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'active', label: 'Ativos', count: counts.active },
    { id: 'completed', label: 'Concluídos', count: counts.completed },
    { id: 'archived', label: 'Arquivados', count: counts.archived },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            DISCIPLINA & SPRINTS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Desafios
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Ciclos curtos de 7 a 30 dias com grade visual de progresso e check-in diário rápido.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateSheet}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Novo Desafio</span>
        </button>
      </header>

      {/* Top KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Desafios Ativos
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {counts.active}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {counts.archived} arquivados
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Concluídos
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--lime)' }}
              aria-hidden="true"
            />
          </div>
          <div
            className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums"
            style={{ color: counts.completed > 0 ? 'var(--lime)' : 'var(--text-main)' }}
          >
            {counts.completed}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            Ciclos finalizados
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Dias Cumpridos
            </span>
            <Flame className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {counts.totalCheckins}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            Sequência atual máxima: {counts.bestStreak}d
          </p>
        </div>
      </section>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterTabs.map((tab) => {
          const active = filterStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                  : 'bg-[var(--card)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Challenges Bento Grid */}
      {visibleChallenges.length === 0 ? (
        <section className="bento rounded-2xl p-10 text-center space-y-3">
          <Trophy className="h-7 w-7 text-[var(--text-muted)] mx-auto opacity-60" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-main)]">
              {filterStatus === 'active'
                ? 'Nenhum desafio ativo no momento'
                : filterStatus === 'completed'
                  ? 'Nenhum desafio concluído ainda'
                  : 'Nenhum desafio arquivado'}
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto whitespace-normal break-words leading-snug">
              {filterStatus === 'active'
                ? 'Crie um ciclo curto de 7, 15, 21 ou 30 dias para construir momentum com foco intenso.'
                : 'Quando você finalizar ou arquivar um ciclo, ele aparecerá organizado aqui.'}
            </p>
          </div>
          {filterStatus === 'active' && (
            <button
              type="button"
              onClick={openCreateSheet}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Criar primeiro desafio</span>
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {visibleChallenges.map((challenge) => {
            const summary = getChallengeSummary(challenge, todayKey, state.vacation_periods);
            const endDateKey = addDaysToDateKey(challenge.startDate, summary.totalDays - 1);
            const streak = computeChallengeStreak(summary.days);
            const pMeta = getResolvedPillarMeta(challenge.pillarId, state.settings.customPillars);
            const isFull = summary.percent >= 100;

            return (
              <article key={challenge.id} className="bento rounded-2xl p-5 space-y-4 h-auto">
                {/* Card Header: 6px Pillar Dot + Metadata + Edit */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)] shrink-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: pMeta.hex }}
                          aria-hidden="true"
                        />
                        {pMeta.shortLabel}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3 w-3 shrink-0" />
                        {formatDateKeyShortPT(challenge.startDate)} →{' '}
                        {formatDateKeyShortPT(endDateKey)}
                      </span>
                      {summary.isInCycle && challenge.status === 'active' && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
                            Dia {summary.currentDayNumber}/{summary.totalDays}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-[15px] sm:text-base font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {challenge.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditSheet(challenge)}
                    aria-label={`Editar desafio ${challenge.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:border-[var(--card-border)] hover:text-[var(--text-main)] transition-colors shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Progress Bar + Streak Readout + Quick Daily Check-in */}
                <div className="space-y-3 pb-4 border-b border-[var(--card-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums">
                      <span className="font-semibold text-[var(--text-main)]">
                        {summary.completedCount}/{summary.totalDays} dias
                      </span>
                      <span className="text-[var(--text-muted)]">•</span>
                      <span
                        className="font-semibold"
                        style={{ color: isFull ? 'var(--lime)' : 'var(--accent)' }}
                      >
                        {summary.percent}%
                      </span>
                      <span className="text-[var(--text-muted)]">•</span>
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Flame className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>{streak}d streak</span>
                      </span>
                      {summary.isPausedToday && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[var(--text-muted)] shrink-0">
                          <PauseCircle className="h-3 w-3 shrink-0" />
                          <span>Streak congelado</span>
                        </span>
                      )}
                    </div>

                    {summary.isInCycle && challenge.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => toggleChallengeDate(challenge.id, todayKey)}
                        style={
                          summary.isTodayCompleted
                            ? {
                                backgroundColor: 'color-mix(in srgb, var(--lime) 14%, transparent)',
                                borderColor: 'color-mix(in srgb, var(--lime) 45%, transparent)',
                                color: 'var(--lime)',
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-all min-h-[34px] shrink-0 ${
                          summary.isTodayCompleted
                            ? ''
                            : 'border-[var(--accent)] bg-[var(--accent)] text-white hover:opacity-90 active:scale-[0.98]'
                        }`}
                      >
                        {summary.isTodayCompleted ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Hoje cumprido</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
                            <span>Check-in de Hoje</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out"
                      style={{
                        width: `${Math.min(100, summary.percent)}%`,
                        backgroundColor: isFull ? 'var(--lime)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                {/* Contribution Grid: Numbered 1..N squares */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Toque em qualquer dia até hoje para marcar ou desmarcar</span>
                    <span className="font-mono tabular-nums">{summary.totalDays}d</span>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {summary.days.map((cell) => {
                      const canToggle = !cell.isFuture;
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          disabled={!canToggle}
                          onClick={() => toggleChallengeDate(challenge.id, cell.dateKey)}
                          title={`Dia ${cell.dayNumber} (${formatDateKeyShortPT(cell.dateKey)})${
                            cell.isCompleted
                              ? ' — Concluído'
                              : cell.isFrozen
                                ? ' — Em pausa (streak congelado)'
                                : cell.isToday
                                  ? ' — Hoje'
                                  : cell.isFuture
                                    ? ' — Futuro'
                                    : ' — Pendente'
                          }`}
                          style={
                            cell.isCompleted
                              ? {
                                  backgroundColor: isFull ? 'var(--lime)' : 'var(--accent)',
                                  borderColor: isFull ? 'var(--lime)' : 'var(--accent)',
                                  color: isFull ? '#050507' : '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`relative flex h-9 sm:h-10 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors ${
                            cell.isCompleted
                              ? ''
                              : cell.isFuture
                                ? 'hatch-cell border-[var(--card-border)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                                : cell.isFrozen
                                  ? 'border-dashed border-[var(--card-hover)] bg-[var(--accent-tint)]/30 text-[var(--text-muted)] hover:border-[var(--accent)]'
                                  : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--accent-tint)]'
                          } ${
                            cell.isToday && !cell.isCompleted
                              ? 'ring-1 ring-[var(--accent)]'
                              : ''
                          }`}
                        >
                          <span>{cell.dayNumber}</span>
                          {cell.isToday && !cell.isCompleted && (
                            <span
                              className="absolute bottom-1 h-1 w-1 rounded-full"
                              style={{ backgroundColor: 'var(--accent)' }}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer Quick Status Actions */}
                {challenge.status !== 'archived' && (
                  <div className="flex items-center justify-between pt-3 border-t border-[var(--card-border)] text-[11px] text-[var(--text-muted)]">
                    <span>Status: {STATUS_LABELS[challenge.status]}</span>
                    <button
                      type="button"
                      onClick={() => updateChallenge(challenge.id, { status: 'archived' })}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-main)] transition-colors"
                    >
                      <Archive className="h-3 w-3 shrink-0" />
                      <span>Arquivar ciclo</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Challenge ResponsiveSheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingChallenge ? 'Editar Desafio' : 'Novo Desafio'}
        subtitle="Defina um ciclo curto de foco intenso com acompanhamento diário"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingChallenge && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteChallenge(editingChallenge.id);
                    setSheetOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="challenge-edit-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all shrink-0 cursor-pointer"
            >
              {editingChallenge ? 'Salvar Alterações' : 'Iniciar Desafio'}
            </button>
          </>
        }
      >
        <form id="challenge-edit-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="challenge-title-input" required>
              Título do desafio
            </FieldLabel>
            <TactileInput
              id="challenge-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: 30 dias sem açúcar, 21 dias de leitura..."
            />
          </div>

          <div>
            <FieldLabel>Duração do ciclo</FieldLabel>
            <div className="grid grid-cols-5 gap-1.5">
              {CHALLENGE_DURATION_PRESETS.map((days) => {
                const active = !customDurationMode && formDuration === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setCustomDurationMode(false);
                      setFormDuration(days);
                    }}
                    className={`min-h-[40px] rounded-xl border font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:text-foreground hover:border-[var(--card-hover)]'
                    }`}
                  >
                    {days}d
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCustomDurationMode(true)}
                className={`min-h-[40px] rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  customDurationMode
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:text-foreground hover:border-[var(--card-hover)]'
                }`}
              >
                Outro
              </button>
            </div>
            {customDurationMode && (
              <div className="mt-2">
                <TactileInput
                  type="number"
                  min={1}
                  max={365}
                  value={formDuration}
                  onChange={(e) => setFormDuration(Number(e.target.value))}
                  placeholder="Quantidade de dias (1 a 365)"
                  className="font-mono tabular-nums"
                />
              </div>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="challenge-start-date">Data de início</FieldLabel>
            <TactileInput
              id="challenge-start-date"
              type="date"
              value={formStartDate}
              onChange={(e) => setFormStartDate(e.target.value)}
              className="font-mono tabular-nums"
            />
          </div>

          <div>
            <FieldLabel>Pilar vinculado</FieldLabel>
            <PillarSelector
              value={formPillar}
              onChange={(p) => {
                if (p) setFormPillar(p);
              }}
            />
          </div>

          {editingChallenge && (
            <div>
              <FieldLabel>Status do ciclo</FieldLabel>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
                {(['active', 'completed', 'archived'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFormStatus(st)}
                    className={`rounded-lg py-1.5 min-h-[36px] text-xs font-medium transition-colors cursor-pointer ${
                      formStatus === st
                        ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                    }`}
                  >
                    {STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </ResponsiveSheet>
    </div>
  );
};
