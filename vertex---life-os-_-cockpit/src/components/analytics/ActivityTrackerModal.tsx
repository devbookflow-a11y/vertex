import React, { useEffect, useState } from 'react';
import {
  ACTIVITY_GOAL_PERIOD_LABELS,
  ACTIVITY_PILLAR_LIST,
  ActivityGoalPeriod,
  ActivityTracker,
  ActivityTrackerPillar,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  MODAL_PRIMARY_BTN_CLASS,
  MODAL_SECONDARY_BTN_CLASS,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { ACTIVITY_ICON_OPTIONS } from './activityIcons';

interface ActivityTrackerModalProps {
  open: boolean;
  onClose: () => void;
  tracker: ActivityTracker | null;
  onSave: (payload: {
    title: string;
    pillar: ActivityTrackerPillar;
    icon: string;
    goalCount: number | null;
    goalPeriod: ActivityGoalPeriod | null;
  }) => void;
  onDelete?: (id: string) => void;
}

export const ActivityTrackerModal: React.FC<ActivityTrackerModalProps> = ({
  open,
  onClose,
  tracker,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState<ActivityTrackerPillar>('Estilo de Vida');
  const [icon, setIcon] = useState('trophy');
  const [hasGoal, setHasGoal] = useState(false);
  const [goalCount, setGoalCount] = useState<string>('2');
  const [goalPeriod, setGoalPeriod] = useState<ActivityGoalPeriod>('week');

  useEffect(() => {
    if (!open) return;
    if (tracker) {
      setTitle(tracker.title);
      setPillar(tracker.pillar);
      setIcon(tracker.icon || 'sparkles');
      const goalEnabled = tracker.goalCount !== null && tracker.goalPeriod !== null;
      setHasGoal(goalEnabled);
      setGoalCount(goalEnabled ? String(tracker.goalCount) : '2');
      setGoalPeriod(tracker.goalPeriod ?? 'week');
    } else {
      setTitle('');
      setPillar('Estilo de Vida');
      setIcon('trophy');
      setHasGoal(false);
      setGoalCount('2');
      setGoalPeriod('week');
    }
  }, [open, tracker]);

  const parsedGoal = Math.max(1, Math.min(9999, Math.round(Number(goalCount) || 0)));
  const canSubmit = title.trim().length > 0 && (!hasGoal || parsedGoal >= 1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) return;
    onSave({
      title: cleanedTitle,
      pillar,
      icon,
      goalCount: hasGoal ? parsedGoal : null,
      goalPeriod: hasGoal ? goalPeriod : null,
    });
    onClose();
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={tracker ? 'Editar Atividade' : 'Nova Atividade Monitorada'}
      subtitle="Acompanhe práticas livres com registro em 1 clique, sem horário fixo"
      maxWidthClass="md:max-w-lg"
      footerLeft={
        tracker && onDelete ? (
          <TwoStepDeleteButton
            onConfirmDelete={() => {
              onDelete(tracker.id);
              onClose();
            }}
            label="Excluir"
          />
        ) : undefined
      }
      footer={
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
            form="activity-tracker-form"
            disabled={!canSubmit}
            className={`flex-1 sm:flex-none shrink-0 ${MODAL_PRIMARY_BTN_CLASS}`}
          >
            {tracker ? 'Salvar Alterações' : 'Criar Atividade'}
          </button>
        </>
      }
    >
      <form id="activity-tracker-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="activity-title-input" required>
            Nome da Atividade
          </FieldLabel>
          <TactileInput
            id="activity-title-input"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Futebol, Violão / Guitarra, Corrida no parque..."
          />
        </div>

        <div>
          <FieldLabel>Pilar</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            {ACTIVITY_PILLAR_LIST.map((item) => {
              const selected = pillar === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPillar(item.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors min-h-[40px] cursor-pointer text-left ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-main)] font-semibold'
                      : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.hex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <FieldLabel>Ícone</FieldLabel>
          <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
            {ACTIVITY_ICON_OPTIONS.map((opt) => {
              const IconComp = opt.Icon;
              const selected = icon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={selected}
                  className={`flex h-10 w-full items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                      : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                  }`}
                >
                  <IconComp className="h-4 w-4 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--text-main)]">
                Meta de Frequência (opcional)
              </p>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                Exibe uma barra discreta de acompanhamento sem gerar cobrança
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hasGoal}
              onClick={() => setHasGoal((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                hasGoal ? 'bg-[var(--accent)]' : 'bg-[var(--card-border)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                  hasGoal ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {hasGoal && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--card-border)]">
              <div>
                <FieldLabel htmlFor="activity-goal-count">Quantidade alvo</FieldLabel>
                <TactileInput
                  id="activity-goal-count"
                  type="number"
                  min={1}
                  max={9999}
                  value={goalCount}
                  onChange={(e) => setGoalCount(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div>
                <FieldLabel>Período da meta</FieldLabel>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1">
                  {(['week', 'month', 'year'] as ActivityGoalPeriod[]).map((p) => {
                    const active = goalPeriod === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setGoalPeriod(p)}
                        className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[var(--accent)] text-white font-semibold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {ACTIVITY_GOAL_PERIOD_LABELS[p].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </form>
    </ResponsiveSheet>
  );
};
