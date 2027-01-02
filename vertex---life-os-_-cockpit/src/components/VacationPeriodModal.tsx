import React, { useEffect, useState } from 'react';
import { Calendar, Flame, Lock, Repeat, ShieldCheck, Sun } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  VacationPeriodType,
  addDaysToDateKey,
  diffDaysBetweenKeys,
  getTodayDateKey,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import {
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from './ui/TactileFormControls';

interface SwitchRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: React.ComponentType<{ className?: string }>;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  id,
  label,
  description,
  checked,
  onChange,
  icon: Icon,
}) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/65 hover:border-[var(--card-hover)] px-3.5 py-3 text-left transition-colors min-h-[54px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50"
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      <span
        className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg shrink-0 transition-colors ${
          checked
            ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
            : 'bg-[var(--card)] text-[var(--text-muted)]'
        }`}
        aria-hidden="true"
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="block text-xs sm:text-[13px] font-medium text-[var(--text-main)] leading-snug break-words">
          {label}
        </span>
        <span className="block text-[11px] text-[var(--text-muted)] leading-snug mt-0.5 break-words">
          {description}
        </span>
      </div>
    </div>

    <span
      aria-hidden="true"
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'bg-[var(--accent)] border-[var(--accent)]'
          : 'bg-[var(--card)] border-[var(--card-border)]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const VacationPeriodModal: React.FC = () => {
  const {
    vacationModalOpen,
    editingVacationPeriod,
    closeVacationModal,
    addVacationPeriod,
    updateVacationPeriod,
    deleteVacationPeriod,
  } = usePlanner();

  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateKey());
  const [endDate, setEndDate] = useState(addDaysToDateKey(getTodayDateKey(), 7));
  const [type, setType] = useState<VacationPeriodType>('total');
  const [pauseFixedBlocks, setPauseFixedBlocks] = useState(true);
  const [pauseRecurringTasks, setPauseRecurringTasks] = useState(true);
  const [freezeStreaks, setFreezeStreaks] = useState(true);
  const [hideBurnoutAlerts, setHideBurnoutAlerts] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!vacationModalOpen) return;
    setError(null);
    if (editingVacationPeriod) {
      setTitle(editingVacationPeriod.title);
      setStartDate(editingVacationPeriod.startDate);
      setEndDate(editingVacationPeriod.endDate);
      setType(editingVacationPeriod.type);
      setPauseFixedBlocks(editingVacationPeriod.pauseFixedBlocks);
      setPauseRecurringTasks(editingVacationPeriod.pauseRecurringTasks);
      setFreezeStreaks(editingVacationPeriod.freezeStreaks);
      setHideBurnoutAlerts(editingVacationPeriod.hideBurnoutAlerts);
    } else {
      const today = getTodayDateKey();
      setTitle('');
      setStartDate(today);
      setEndDate(addDaysToDateKey(today, 7));
      setType('total');
      setPauseFixedBlocks(true);
      setPauseRecurringTasks(true);
      setFreezeStreaks(true);
      setHideBurnoutAlerts(true);
    }
  }, [vacationModalOpen, editingVacationPeriod]);

  const handleSelectType = (nextType: VacationPeriodType) => {
    setType(nextType);
    // Apply sensible presets when creating a new pause (still freely customizable below)
    if (!editingVacationPeriod) {
      if (nextType === 'total') {
        setPauseFixedBlocks(true);
        setPauseRecurringTasks(true);
        setFreezeStreaks(true);
        setHideBurnoutAlerts(true);
      } else {
        setPauseFixedBlocks(true);
        setPauseRecurringTasks(false);
        setFreezeStreaks(true);
        setHideBurnoutAlerts(true);
      }
    }
  };

  const dayCount =
    startDate && endDate && endDate >= startDate
      ? diffDaysBetweenKeys(startDate, endDate) + 1
      : null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setError('Informe um título para a pausa (ex.: Férias de Julho).');
      return;
    }
    if (!startDate || !endDate) {
      setError('Informe a data de início e a data de fim.');
      return;
    }
    if (endDate < startDate) {
      setError('A data de fim deve ser igual ou posterior à data de início.');
      return;
    }

    if (editingVacationPeriod) {
      updateVacationPeriod(editingVacationPeriod.id, {
        title: cleanedTitle,
        startDate,
        endDate,
        type,
        pauseFixedBlocks,
        pauseRecurringTasks,
        freezeStreaks,
        hideBurnoutAlerts,
      });
    } else {
      addVacationPeriod({
        title: cleanedTitle,
        startDate,
        endDate,
        type,
        pauseFixedBlocks,
        pauseRecurringTasks,
        freezeStreaks,
        hideBurnoutAlerts,
      });
    }
    closeVacationModal();
  };

  return (
    <ResponsiveSheet
      open={vacationModalOpen}
      onClose={closeVacationModal}
      title={editingVacationPeriod ? 'Editar Período de Pausa' : 'Nova Pausa / Férias'}
      subtitle="Proteja sua rotina, streaks e métricas durante férias ou recessos"
      maxWidthClass="md:max-w-lg"
      footerLeft={
        editingVacationPeriod ? (
          <TwoStepDeleteButton
            onConfirmDelete={() => {
              deleteVacationPeriod(editingVacationPeriod.id);
              closeVacationModal();
            }}
            label="Excluir"
          />
        ) : undefined
      }
      footer={
        <>
          <button
            type="button"
            onClick={closeVacationModal}
            className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[40px] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="vertex-vacation-period-form"
            className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[40px] cursor-pointer"
          >
            {editingVacationPeriod ? 'Salvar alterações' : 'Salvar pausa'}
          </button>
        </>
      }
    >
      <form id="vertex-vacation-period-form" onSubmit={handleSave} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--coral)]/35 bg-[var(--coral)]/10 px-3.5 py-2.5 text-xs text-[var(--coral)]"
          >
            {error}
          </div>
        )}

        {/* Title */}
        <div>
          <FieldLabel htmlFor="vacation-title-input" required>
            Título da pausa
          </FieldLabel>
          <TactileInput
            id="vacation-title-input"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Ex.: Férias de Julho, Recesso de Fim de Ano"
            autoFocus
          />
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="vacation-start-date" required>
              Data de início
            </FieldLabel>
            <TactileInput
              id="vacation-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                if (endDate && next && next > endDate) {
                  setEndDate(next);
                }
                if (error) setError(null);
              }}
              className="tabular-nums"
            />
          </div>
          <div>
            <FieldLabel htmlFor="vacation-end-date" required>
              Data de fim
            </FieldLabel>
            <TactileInput
              id="vacation-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value);
                if (error) setError(null);
              }}
              className="tabular-nums"
            />
          </div>
        </div>

        {dayCount !== null && (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span>
              Duração: {dayCount} {dayCount === 1 ? 'dia' : 'dias'}
            </span>
          </p>
        )}

        {/* Pause Type Selector */}
        <div className="space-y-1.5">
          <FieldLabel>Tipo de pausa</FieldLabel>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]">
            {(
              [
                {
                  id: 'total' as const,
                  label: 'Férias Totais',
                  desc: 'Desconexão completa',
                },
                {
                  id: 'parcial' as const,
                  label: 'Recesso Parcial',
                  desc: 'Ritmo leve e flexível',
                },
              ] as const
            ).map((opt) => {
              const active = type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectType(opt.id)}
                  className={`rounded-lg px-3 py-2 text-left transition-all cursor-pointer min-h-[44px] ${
                    active
                      ? 'bg-[var(--card)] text-[var(--text-main)] border border-[var(--accent)]/40 shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <Sun
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fine-Grained Switches */}
        <div className="space-y-2 pt-1">
          <FieldLabel>Controles do Modo Pausa</FieldLabel>
          <div className="space-y-2">
            <SwitchRow
              id="vac-toggle-fixed"
              icon={Lock}
              label="Pausar blocos fixos de rotina/trabalho"
              description="Oculta blocos fixos na Timeline 24h e na Semana durante este período."
              checked={pauseFixedBlocks}
              onChange={setPauseFixedBlocks}
            />
            <SwitchRow
              id="vac-toggle-recurring"
              icon={Repeat}
              label="Pausar tarefas recorrentes do dia a dia"
              description="Não gera nem marca como atrasadas tarefas recorrentes; eventos e viagens continuam ativos."
              checked={pauseRecurringTasks}
              onChange={setPauseRecurringTasks}
            />
            <SwitchRow
              id="vac-toggle-streaks"
              icon={Flame}
              label="Congelar streaks (hábitos e desafios)"
              description="Os dias de pausa atuam como ponte neutra sem zerar suas sequências."
              checked={freezeStreaks}
              onChange={setFreezeStreaks}
            />
            <SwitchRow
              id="vac-toggle-burnout"
              icon={ShieldCheck}
              label="Ocultar alertas de burnout / hora extra"
              description="Suprime avisos de Dia Cheio, sobrecarga e pressão de produtividade no período."
              checked={hideBurnoutAlerts}
              onChange={setHideBurnoutAlerts}
            />
          </div>
        </div>
      </form>
    </ResponsiveSheet>
  );
};
