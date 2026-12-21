import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sunrise,
  Sun,
  Moon,
  CalendarRange,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PillarId,
  ROUTINE_RESET_PRESETS,
  ROUTINE_TIME_LABELS,
  RoutineFlow,
  RoutineTimeOfDay,
  formatSafeUrl,
  generateId,
  normalizeRoutineResetTime,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const TIME_ICONS: Record<RoutineTimeOfDay, React.ComponentType<{ className?: string }>> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Moon,
  weekly: CalendarRange,
};

export const RoutinesTab: React.FC = () => {
  const {
    state,
    addRoutineFlow,
    updateRoutineFlow,
    deleteRoutineFlow,
    toggleRoutineStep,
    resetRoutineFlow,
    updateSettings,
    showToast,
  } = usePlanner();

  const currentResetTime = normalizeRoutineResetTime(state.settings.routineResetTime);
  const [resetPopoverOpen, setResetPopoverOpen] = useState(false);
  const resetPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!resetPopoverOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (resetPopoverRef.current && !resetPopoverRef.current.contains(e.target as Node)) {
        setResetPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResetPopoverOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [resetPopoverOpen]);

  const handleChangeResetTime = (nextRaw: string) => {
    const nextVal = normalizeRoutineResetTime(nextRaw);
    if (nextVal === currentResetTime) return;
    updateSettings({ routineResetTime: nextVal });
    showToast(`Reset automático das rotinas ajustado para ${nextVal}.`, 'success');
  };

  const [timeFilter, setTimeFilter] = useState<RoutineTimeOfDay | 'all'>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    state.routineFlows.forEach((f, i) => {
      if (i < 2) init[f.id] = true;
    });
    return init;
  });

  // Create / Edit RoutineFlow Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFlow, setEditingFlow] = useState<RoutineFlow | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTimeOfDay, setFormTimeOfDay] = useState<RoutineTimeOfDay>('morning');
  const [formPillar, setFormPillar] = useState<PillarId>('focus');
  const [formUrl, setFormUrl] = useState('');
  const [formSteps, setFormSteps] = useState<{ id: string; text: string; done: boolean }[]>([]);
  const [newStepText, setNewStepText] = useState('');

  const filteredFlows = useMemo(
    () =>
      timeFilter === 'all'
        ? state.routineFlows
        : state.routineFlows.filter((f) => f.timeOfDay === timeFilter),
    [state.routineFlows, timeFilter]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCreateModal = () => {
    setEditingFlow(null);
    setFormTitle('');
    setFormTimeOfDay('morning');
    setFormPillar('focus');
    setFormUrl('');
    setFormSteps([
      { id: generateId('st'), text: '', done: false },
      { id: generateId('st'), text: '', done: false },
    ]);
    setNewStepText('');
    setModalOpen(true);
  };

  const openEditModal = (flow: RoutineFlow) => {
    setEditingFlow(flow);
    setFormTitle(flow.title);
    setFormTimeOfDay(flow.timeOfDay);
    setFormPillar(flow.pillarId);
    setFormUrl(flow.externalUrl ?? '');
    setFormSteps(flow.steps.map((s) => ({ ...s })));
    setNewStepText('');
    setModalOpen(true);
  };

  const handleAddDraftStep = () => {
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    setFormSteps((prev) => [...prev, { id: generateId('st'), text: trimmed, done: false }]);
    setNewStepText('');
  };

  const moveDraftStep = (idx: number, dir: -1 | 1) => {
    setFormSteps((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSaveFlow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const cleanSteps = formSteps
      .map((s) => ({ ...s, text: s.text.trim() }))
      .filter((s) => s.text.length > 0);

    if (editingFlow) {
      updateRoutineFlow(editingFlow.id, {
        title: formTitle.trim(),
        timeOfDay: formTimeOfDay,
        pillarId: formPillar,
        steps: cleanSteps,
        externalUrl: formUrl.trim() || undefined,
      });
    } else {
      addRoutineFlow({
        title: formTitle.trim(),
        timeOfDay: formTimeOfDay,
        pillarId: formPillar,
        steps: cleanSteps.map((s) => ({ text: s.text })),
        externalUrl: formUrl.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Period Filter */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Rotinas de Fluxo
              </h1>
              <div ref={resetPopoverRef} className="relative">
                <button
                  type="button"
                  onClick={() => setResetPopoverOpen((open) => !open)}
                  aria-expanded={resetPopoverOpen}
                  aria-haspopup="dialog"
                  title="Alterar horário do reset automático"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground/90 hover:bg-accent/60 hover:text-foreground transition-colors tabular-nums"
                >
                  <RotateCcw className="h-3 w-3 text-primary/85 shrink-0" />
                  <span>Reset automático às {currentResetTime}</span>
                  <Settings className="h-3 w-3 opacity-65 shrink-0" />
                </button>

                {resetPopoverOpen && (
                  <div
                    role="dialog"
                    aria-label="Configurar horário de reset das rotinas"
                    className="absolute left-0 top-full mt-1.5 z-40 w-72 rounded-2xl border border-border dark:border-white/10 bg-card dark:bg-[#111116] p-3.5 shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        Horário de Reset das Rotinas
                      </span>
                      <button
                        type="button"
                        onClick={() => setResetPopoverOpen(false)}
                        aria-label="Fechar"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <TactileInput
                      type="time"
                      aria-label="Selecionar horário de reset das rotinas"
                      value={currentResetTime}
                      onChange={(e) => handleChangeResetTime(e.target.value)}
                      className="h-9 tabular-nums"
                    />

                    <div className="grid grid-cols-4 gap-1.5">
                      {ROUTINE_RESET_PRESETS.map((preset) => {
                        const active = currentResetTime === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              handleChangeResetTime(preset);
                              setResetPopoverOpen(false);
                            }}
                            className={`rounded-full py-1.5 text-[11px] font-medium tabular-nums border transition-all ${
                              active
                                ? 'border-primary bg-[var(--primary-soft)] text-primary font-semibold'
                                : 'border-border bg-secondary/55 text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Define a virada do dia lógico para reiniciar automaticamente as rotinas
                      diárias e semanais.
                    </p>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Checklists sequenciais reutilizáveis para momentos críticos do seu dia e da semana
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Rotina</span>
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 overflow-x-auto">
          {([
            { id: 'all', label: 'Todas' },
            { id: 'morning', label: 'Manhã' },
            { id: 'afternoon', label: 'Tarde' },
            { id: 'evening', label: 'Noite' },
            { id: 'weekly', label: 'Semanal' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeFilter(opt.id)}
              className={`flex-1 sm:flex-initial rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                timeFilter === opt.id
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Routine Flows List */}
      {filteredFlows.length === 0 ? (
        <button
          type="button"
          onClick={openCreateModal}
          className="w-full rounded-2xl border border-dashed border-border bg-card p-8 text-center hover:border-primary/50 transition-colors"
        >
          <ListChecks className="h-7 w-7 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">
            Nenhuma rotina sequencial neste período
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Crie fluxos como Rotina Matinal, Preparação Pré-Aula ou Fechamento Semanal.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredFlows.map((flow) => {
            const doneCount = flow.steps.filter((s) => s.done).length;
            const totalCount = flow.steps.length;
            const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
            const isComplete = totalCount > 0 && doneCount === totalCount;
            const isExpanded = expandedIds[flow.id] ?? true;
            const TimeIcon = TIME_ICONS[flow.timeOfDay];
            const safeUrl = formatSafeUrl(flow.externalUrl);

            return (
              <article
                key={flow.id}
                className={`${SURFACE_CARD} overflow-hidden ${
                  isComplete ? 'border-success/40' : ''
                }`}
              >
                {/* Card Header */}
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <PillarSideBar pillar={flow.pillarId} />
                    <button
                      type="button"
                      onClick={() => toggleExpand(flow.id)}
                      aria-expanded={isExpanded}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <PillarBadge pillar={flow.pillarId} compact />
                        <span className="inline-flex items-center gap-1">
                          <TimeIcon className="h-3 w-3" />
                          {ROUTINE_TIME_LABELS[flow.timeOfDay]}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-sm sm:text-[15px] font-semibold text-foreground leading-snug">
                        {flow.title}
                      </h2>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir link externo da rotina"
                          aria-label={`Abrir link de ${flow.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-primary transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(flow)}
                        aria-label={`Editar rotina ${flow.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExpand(flow.id)}
                        aria-label={isExpanded ? 'Recolher passos' : 'Expandir passos'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Step Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground tabular-nums">
                        {doneCount}/{totalCount} {totalCount === 1 ? 'passo concluído' : 'concluídos'}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          isComplete ? 'text-success' : 'text-foreground'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ease-out ${
                          isComplete ? 'bg-success' : 'obsidian-progress-fill'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Expandable Sequential Steps */}
                {isExpanded && (
                  <div className="border-t border-border bg-secondary/40 px-4 sm:px-5 py-3.5 space-y-3">
                    {flow.steps.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Nenhum passo cadastrado. Clique em editar para adicionar etapas.
                      </p>
                    ) : (
                      <ol className="space-y-1.5">
                        {flow.steps.map((step, index) => (
                          <li key={step.id}>
                            <button
                              type="button"
                              onClick={() => toggleRoutineStep(flow.id, step.id)}
                              className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors min-h-[42px] ${
                                step.done
                                  ? 'border-border/60 bg-secondary/40 opacity-70'
                                  : 'border-border bg-card hover:bg-accent/50'
                              }`}
                            >
                              <span
                                className={`flex h-5 w-5 items-center justify-center rounded-md border-2 shrink-0 transition-all duration-150 ${
                                  step.done
                                    ? 'bg-success border-success text-[#050507]'
                                    : 'border-input bg-transparent'
                                }`}
                              >
                                {step.done && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                              <span className="text-[11px] font-semibold text-muted-foreground tabular-nums w-4 shrink-0">
                                {index + 1}.
                              </span>
                              <span
                                className={`text-xs sm:text-sm font-medium flex-1 leading-snug ${
                                  step.done
                                    ? 'line-through text-muted-foreground'
                                    : 'text-foreground'
                                }`}
                              >
                                {step.text}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}

                    {/* Card Footer Controls: Reset Routine + External Link */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
                      <button
                        type="button"
                        onClick={() => resetRoutineFlow(flow.id)}
                        disabled={doneCount === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 disabled:opacity-40 transition-colors min-h-[34px]"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-primary" />
                        <span>Reiniciar Rotina</span>
                      </button>

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-colors min-h-[34px]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Abrir App</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit RoutineFlow Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFlow ? 'Editar Rotina Sequencial' : 'Nova Rotina Sequencial'}
        subtitle="Organize passos na ordem exata de execução"
        footer={
          <>
            {editingFlow && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteRoutineFlow(editingFlow.id);
                    setModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="routine-flow-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingFlow ? 'Salvar Alterações' : 'Criar Rotina'}
            </button>
          </>
        }
      >
        <form id="routine-flow-form" onSubmit={handleSaveFlow} className="space-y-4">
          <div>
            <FieldLabel htmlFor="flow-title-input" required>
              Título da rotina
            </FieldLabel>
            <TactileInput
              id="flow-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Rotina Matinal, Preparação Pré-Aula..."
            />
          </div>

          <div>
            <FieldLabel>Período</FieldLabel>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {(['morning', 'afternoon', 'evening', 'weekly'] as RoutineTimeOfDay[]).map((tod) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => setFormTimeOfDay(tod)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-all duration-150 ${
                    formTimeOfDay === tod
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {ROUTINE_TIME_LABELS[tod]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={formPillar}
              onChange={(p) => {
                if (p) setFormPillar(p);
              }}
            />
          </div>

          {/* Dynamic Ordered Step Builder */}
          <div className="space-y-2">
            <FieldLabel>Passos sequenciais ({formSteps.length})</FieldLabel>
            <div className="space-y-1.5">
              {formSteps.map((step, idx) => (
                <div key={step.id} className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-muted-foreground tabular-nums w-5 text-center shrink-0">
                    {idx + 1}.
                  </span>
                  <TactileInput
                    type="text"
                    value={step.text}
                    onChange={(e) =>
                      setFormSteps((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, text: e.target.value } : s))
                      )
                    }
                    placeholder={`Passo ${idx + 1}...`}
                    className="py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveDraftStep(idx, -1)}
                    aria-label="Mover passo para cima"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent disabled:opacity-25 shrink-0"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === formSteps.length - 1}
                    onClick={() => moveDraftStep(idx, 1)}
                    aria-label="Mover passo para baixo"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent disabled:opacity-25 shrink-0"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormSteps((prev) => prev.filter((s) => s.id !== step.id))}
                    aria-label="Remover passo"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <TactileInput
                type="text"
                value={newStepText}
                onChange={(e) => setNewStepText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftStep();
                  }
                }}
                placeholder="Adicionar novo passo e pressionar Enter..."
                className="py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddDraftStep}
                disabled={!newStepText.trim()}
                className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                + Passo
              </button>
            </div>
          </div>

          <div>
            <FieldLabel>Link Externo (Opcional)</FieldLabel>
            <DeepLinkInput value={formUrl} onChange={setFormUrl} />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
