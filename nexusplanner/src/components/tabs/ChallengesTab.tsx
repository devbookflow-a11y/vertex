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
  getTodayDateKey,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

type FilterTab = 'active' | 'completed' | 'archived';

const STATUS_LABELS: Record<ChallengeStatus, string> = {
  active: 'Ativo',
  completed: 'Concluído',
  archived: 'Arquivado',
};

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

  const counts = useMemo(
    () => ({
      active: state.challenges.filter((c) => c.status === 'active').length,
      completed: state.challenges.filter((c) => c.status === 'completed').length,
      archived: state.challenges.filter((c) => c.status === 'archived').length,
      totalCheckins: state.challenges.reduce((sum, c) => sum + c.completedDates.length, 0),
    }),
    [state.challenges]
  );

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

  return (
    <div className="space-y-5">
      {/* Header Banner + KPIs */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Desafios de Foco
              </h1>
              <p className="text-xs text-muted-foreground">
                Sprints pessoais de 7 a 30 dias com grade visual de progresso e check-in de 1 toque
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateSheet}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Desafio</span>
          </button>
        </div>

        {/* 3 Compact KPIs */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Ativos</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-foreground tabular-nums">
              {counts.active}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Concluídos</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-success tabular-nums">
              {counts.completed}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Dias Cumpridos</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-primary tabular-nums">
              {counts.totalCheckins}
            </p>
          </div>
        </div>

        {/* Status Segmented Control */}
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 w-full sm:w-fit">
          {(
            [
              { id: 'active', label: `Ativos (${counts.active})` },
              { id: 'completed', label: `Concluídos (${counts.completed})` },
              { id: 'archived', label: `Arquivados (${counts.archived})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`flex-1 sm:flex-initial rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-all duration-150 whitespace-nowrap ${
                filterStatus === tab.id
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Challenges Grid */}
      {visibleChallenges.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
          <Trophy className="h-7 w-7 text-muted-foreground/60 mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            {filterStatus === 'active'
              ? 'Nenhum desafio ativo no momento'
              : filterStatus === 'completed'
                ? 'Nenhum desafio concluído ainda'
                : 'Nenhum desafio arquivado'}
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {filterStatus === 'active'
              ? 'Crie um ciclo curto de 7, 15, 21 ou 30 dias para construir momentum com foco intenso.'
              : 'Quando você finalizar ou arquivar um ciclo, ele aparecerá organizado aqui.'}
          </p>
          {filterStatus === 'active' && (
            <button
              type="button"
              onClick={openCreateSheet}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-xs hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Criar primeiro desafio</span>
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {visibleChallenges.map((challenge) => {
            const summary = getChallengeSummary(challenge, todayKey);
            const endDateKey = addDaysToDateKey(challenge.startDate, summary.totalDays - 1);

            return (
              <article key={challenge.id} className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
                {/* Card Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <PillarSideBar pillar={challenge.pillarId} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PillarBadge pillar={challenge.pillarId} compact />
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {formatDateKeyShortPT(challenge.startDate)} →{' '}
                          {formatDateKeyShortPT(endDateKey)}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-base font-semibold tracking-tight text-foreground leading-snug">
                        {challenge.title}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSheet(challenge)}
                      aria-label={`Editar desafio ${challenge.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar + Readout + 1-Tap Today Check-in */}
                <div className="rounded-xl border border-border bg-secondary/65 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Flame className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="font-semibold text-foreground tabular-nums">
                        {summary.completedCount}/{summary.totalDays} dias
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        · {summary.percent}%
                      </span>
                      {summary.isInCycle && challenge.status === 'active' && (
                        <span className="rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary tabular-nums">
                          Dia {summary.currentDayNumber}/{summary.totalDays}
                        </span>
                      )}
                    </div>

                    {summary.isInCycle && challenge.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => toggleChallengeDate(challenge.id, todayKey)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-150 min-h-[32px] whitespace-nowrap ${
                          summary.isTodayCompleted
                            ? 'bg-success-soft text-success border border-success/35'
                            : 'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98]'
                        }`}
                      >
                        {summary.isTodayCompleted ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Hoje cumprido</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            <span>Check-in de Hoje</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ease-out ${
                        summary.percent === 100 ? 'bg-success' : 'obsidian-progress-fill'
                      }`}
                      style={{ width: `${summary.percent}%` }}
                    />
                  </div>
                </div>

                {/* Contribution Grid: Numbered 1..N squares */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Toque em qualquer dia até hoje para marcar ou desmarcar</span>
                    <span className="tabular-nums">{summary.totalDays} dias</span>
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
                              : cell.isToday
                                ? ' — Hoje'
                                : cell.isFuture
                                  ? ' — Futuro'
                                  : ' — Pendente'
                          }`}
                          className={`relative flex h-9 sm:h-10 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-all duration-150 ${
                            cell.isCompleted
                              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                              : cell.isFuture
                                ? 'bg-muted/35 text-muted-foreground/45 border-border/50 cursor-not-allowed'
                                : 'bg-background text-foreground border-border hover:border-primary/60 hover:bg-[var(--primary-soft)]/50'
                          } ${
                            cell.isToday
                              ? 'ring-2 ring-primary ring-offset-2 ring-offset-card'
                              : ''
                          }`}
                        >
                          <span>{cell.dayNumber}</span>
                          {cell.isToday && !cell.isCompleted && (
                            <span
                              className="absolute bottom-1 h-1 w-1 rounded-full bg-primary"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subtle Footer Quick Status Actions */}
                {challenge.status !== 'archived' && (
                  <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
                    <span>Status: {STATUS_LABELS[challenge.status]}</span>
                    <button
                      type="button"
                      onClick={() => updateChallenge(challenge.id, { status: 'archived' })}
                      className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      <Archive className="h-3 w-3" />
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
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="challenge-edit-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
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
                    className={`h-9 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {days}d
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCustomDurationMode(true)}
                className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                  customDurationMode
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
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
                  className="tabular-nums"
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
              className="tabular-nums"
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
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
                {(['active', 'completed', 'archived'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFormStatus(st)}
                    className={`rounded-md py-1.5 text-xs font-medium transition-all ${
                      formStatus === st
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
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
