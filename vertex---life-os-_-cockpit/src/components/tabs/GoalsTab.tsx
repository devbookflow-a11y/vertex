import React, { useMemo, useState } from 'react';
import {
  Plus,
  Flag,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  Pencil,
  FolderPlus,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  Goal,
  GoalMilestone,
  GoalQuarter,
  GoalStatus,
  PillarId,
  Project,
  ProjectStatus,
  QUARTER_META,
  formatDateKeyShortPT,
  generateId,
  getCurrentQuarter,
  getGoalComputedProgress,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DuplicateActionButton,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const STATUS_META: Record<
  GoalStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  active: {
    label: 'Ativa',
    className: 'bg-[var(--primary-soft)] text-primary border border-primary/25',
    icon: Sparkles,
  },
  achieved: {
    label: 'Alcançada',
    className: 'bg-success-soft text-success border border-success/30',
    icon: CheckCircle2,
  },
  paused: {
    label: 'Pausada',
    className: 'bg-secondary text-muted-foreground border border-border',
    icon: PauseCircle,
  },
};

const PROJECT_STATUS_LABEL: Record<Project['status'], string> = {
  focus: 'Em Foco',
  waiting: 'Em Espera',
  incubator: 'Incubadora',
};

export const GoalsTab: React.FC = () => {
  const {
    state,
    focusProjectsCount,
    addGoal,
    updateGoal,
    duplicateGoal,
    deleteGoal,
    toggleGoalMilestone,
    addGoalMilestone,
    deleteGoalMilestone,
    addProject,
    navigateTo,
  } = usePlanner();

  const currentYear = new Date().getFullYear();
  const currentQuarter = getCurrentQuarter();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [statusFilter, setStatusFilter] = useState<GoalStatus | 'all'>('all');
  const [expandedProjectsGoalId, setExpandedProjectsGoalId] = useState<string | null>(null);
  const [inlineMilestoneDrafts, setInlineMilestoneDrafts] = useState<Record<string, string>>({});

  // Goal Create / Edit Sheet
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formPillar, setFormPillar] = useState<PillarId>('academic');
  const [formYear, setFormYear] = useState<number>(currentYear);
  const [formQuarter, setFormQuarter] = useState<GoalQuarter>(currentQuarter);
  const [formTargetDate, setFormTargetDate] = useState('');
  const [formStatus, setFormStatus] = useState<GoalStatus>('active');
  const [formMilestones, setFormMilestones] = useState<GoalMilestone[]>([]);
  const [draftMilestoneTitle, setDraftMilestoneTitle] = useState('');

  // Quick Linked Project Creation Sheet
  const [projectGoalTarget, setProjectGoalTarget] = useState<Goal | null>(null);
  const [projTitle, setProjTitle] = useState('');
  const [projNextAction, setProjNextAction] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('waiting');

  const goalsForYear = useMemo(
    () =>
      state.goals.filter((g) => {
        if (g.year !== selectedYear) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        return true;
      }),
    [state.goals, selectedYear, statusFilter]
  );

  const projectsByGoalId = useMemo(() => {
    const map = new Map<string, Project[]>();
    for (const p of state.projects) {
      if (!p.goalId) continue;
      const list = map.get(p.goalId) ?? [];
      list.push(p);
      map.set(p.goalId, list);
    }
    return map;
  }, [state.projects]);

  const openCreateGoal = (defaultQuarter: GoalQuarter = currentQuarter) => {
    setEditingGoal(null);
    setFormTitle('');
    setFormPillar('academic');
    setFormYear(selectedYear);
    setFormQuarter(defaultQuarter);
    setFormTargetDate('');
    setFormStatus('active');
    setFormMilestones([]);
    setDraftMilestoneTitle('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setFormTitle(goal.title);
    setFormPillar(goal.pillarId);
    setFormYear(goal.year);
    setFormQuarter(goal.quarter);
    setFormTargetDate(goal.targetDate ?? '');
    setFormStatus(goal.status);
    setFormMilestones((goal.milestones ?? []).map((m) => ({ ...m })));
    setDraftMilestoneTitle('');
    setGoalModalOpen(true);
  };

  const handleAddDraftMilestone = () => {
    const trimmed = draftMilestoneTitle.trim();
    if (!trimmed) return;
    setFormMilestones((prev) => [...prev, { id: generateId('ms'), title: trimmed, done: false }]);
    setDraftMilestoneTitle('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const cleanMilestones = formMilestones
      .map((m) => ({ ...m, title: m.title.trim() }))
      .filter((m) => m.title.length > 0);

    if (editingGoal) {
      updateGoal(editingGoal.id, {
        title: formTitle.trim(),
        pillarId: formPillar,
        year: formYear,
        quarter: formQuarter,
        targetDate: formTargetDate.trim() || undefined,
        milestones: cleanMilestones,
        status: formStatus,
      });
    } else {
      addGoal({
        title: formTitle.trim(),
        pillarId: formPillar,
        year: formYear,
        quarter: formQuarter,
        targetDate: formTargetDate.trim() || undefined,
        milestones: cleanMilestones,
        status: formStatus,
      });
    }
    setGoalModalOpen(false);
  };

  const openQuickProjectModal = (goal: Goal) => {
    setProjectGoalTarget(goal);
    setProjTitle('');
    setProjNextAction('');
    setProjStatus(focusProjectsCount < 3 ? 'focus' : 'waiting');
  };

  const handleCreateLinkedProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectGoalTarget || !projTitle.trim() || !projNextAction.trim()) return;
    const res = addProject({
      title: projTitle.trim(),
      pillar: projectGoalTarget.pillarId,
      status: projStatus,
      progress: 0,
      nextAction: projNextAction.trim(),
      goalId: projectGoalTarget.id,
    });
    if (res.ok) {
      setProjectGoalTarget(null);
    }
  };

  const handleInlineAddMilestone = (goalId: string) => {
    const text = (inlineMilestoneDrafts[goalId] ?? '').trim();
    if (!text) return;
    addGoalMilestone(goalId, text);
    setInlineMilestoneDrafts((prev) => ({ ...prev, [goalId]: '' }));
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
              Metas Estratégicas
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Progresso calculado automaticamente pelos marcos internos e projetos vinculados
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="Ano anterior"
                className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-accent transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 text-xs font-semibold text-foreground tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="Próximo ano"
                className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-accent transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => openCreateGoal(currentQuarter)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Meta</span>
            </button>
          </div>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 w-full sm:w-auto sm:inline-flex">
          {([
            { id: 'all', label: 'Todas' },
            { id: 'active', label: 'Ativas' },
            { id: 'achieved', label: 'Alcançadas' },
            { id: 'paused', label: 'Pausadas' },
          ] as const).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`flex-1 sm:flex-initial rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                statusFilter === st.id
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </section>

      {/* Goals Grid */}
      {goalsForYear.length === 0 ? (
        <button
          type="button"
          onClick={() => openCreateGoal(currentQuarter)}
          className="w-full rounded-2xl border border-dashed border-border bg-card p-8 text-center hover:border-primary/50 transition-colors"
        >
          <Flag className="h-7 w-7 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">
            Nenhuma meta encontrada para {selectedYear}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Crie uma meta mensurável com sub-marcos e conecte seus projetos de execução.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {goalsForYear.map((goal) => {
            const linkedProjects = projectsByGoalId.get(goal.id) ?? [];
            const progress = getGoalComputedProgress(goal, state.projects);
            const statusInfo = STATUS_META[goal.status];
            const StatusIcon = statusInfo.icon;
            const projectsExpanded = expandedProjectsGoalId === goal.id;
            const inlineDraft = inlineMilestoneDrafts[goal.id] ?? '';

            return (
              <article
                key={goal.id}
                className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4 ${
                  goal.status === 'achieved' ? 'border-success/40' : ''
                }`}
              >
                {/* Top Info */}
                <div className="flex items-start gap-3">
                  <PillarSideBar pillar={goal.pillarId} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <PillarBadge pillar={goal.pillarId} compact />
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium ${statusInfo.className}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusInfo.label}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        · {goal.quarter === 'YEAR' ? `Anual ${goal.year}` : `${goal.quarter} ${goal.year}`}
                      </span>
                      {goal.targetDate && (
                        <span className="text-warning font-medium tabular-nums">
                          · Prazo {formatDateKeyShortPT(goal.targetDate)}
                        </span>
                      )}
                    </div>

                    <h2
                      className={`mt-1.5 text-sm sm:text-[15px] font-semibold leading-snug ${
                        goal.status === 'achieved'
                          ? 'line-through text-muted-foreground'
                          : 'text-foreground'
                      }`}
                    >
                      {goal.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditGoal(goal)}
                    aria-label={`Editar meta ${goal.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Auto-Computed Progress Bar */}
                <div className="rounded-xl border border-border bg-secondary/65 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground tabular-nums">
                      {progress.milestonesDone}/{progress.milestonesTotal} marcos ·{' '}
                      {progress.projectsCount}{' '}
                      {progress.projectsCount === 1 ? 'projeto' : 'projetos'}
                    </span>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        progress.percent >= 100 ? 'text-success' : 'text-primary'
                      }`}
                    >
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        progress.percent >= 100 ? 'bg-success' : 'obsidian-progress-fill'
                      }`}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                {/* Internal Milestones Checklist + Quick Add */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-muted-foreground">
                    Marcos internos
                  </span>

                  {(goal.milestones ?? []).length > 0 && (
                    <div className="space-y-1.5">
                      {goal.milestones.map((ms) => (
                        <div
                          key={ms.id}
                          className="group flex items-center gap-2 rounded-xl border border-border bg-secondary/50 px-2.5 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => toggleGoalMilestone(goal.id, ms.id)}
                            className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
                                ms.done
                                  ? 'bg-success border-success text-[#050507]'
                                  : 'border-input bg-card'
                              }`}
                            >
                              {ms.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                            <span
                              className={`text-xs font-medium truncate ${
                                ms.done
                                  ? 'line-through text-muted-foreground'
                                  : 'text-foreground'
                              }`}
                            >
                              {ms.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGoalMilestone(goal.id, ms.id)}
                            aria-label={`Remover marco ${ms.title}`}
                            className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-destructive p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Inline Add Milestone */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={inlineDraft}
                      onChange={(e) =>
                        setInlineMilestoneDrafts((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleInlineAddMilestone(goal.id);
                        }
                      }}
                      placeholder="+ Adicionar sub-marco..."
                      className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    />
                    <button
                      type="button"
                      onClick={() => handleInlineAddMilestone(goal.id)}
                      disabled={!inlineDraft.trim()}
                      className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40 transition-colors"
                    >
                      Salvar
                    </button>
                  </div>
                </div>

                {/* Footer: Linked Projects Expandable + 1-Click Create Linked Project */}
                <div className="pt-3 border-t border-border space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProjectsGoalId(projectsExpanded ? null : goal.id)
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Layers className="h-3.5 w-3.5 text-primary" />
                      <span className="tabular-nums">
                        {linkedProjects.length}{' '}
                        {linkedProjects.length === 1 ? 'projeto vinculado' : 'projetos vinculados'}
                      </span>
                      {projectsExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openQuickProjectModal(goal)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary-soft)] border border-primary/20 px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>Criar Projeto vinculado</span>
                    </button>
                  </div>

                  {projectsExpanded && (
                    <div className="space-y-1.5 animate-fade-in">
                      {linkedProjects.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Nenhum projeto ligado a esta meta ainda.
                        </p>
                      ) : (
                        linkedProjects.map((proj) => (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => navigateTo('projects')}
                            className="w-full rounded-lg border border-border bg-muted/35 p-2.5 text-left hover:border-primary/40 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-foreground truncate">
                                {proj.title}
                              </span>
                              <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                                {PROJECT_STATUS_LABEL[proj.status]} · {proj.progress}%
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${
                                  proj.progress >= 100 ? 'bg-success' : 'obsidian-progress-fill'
                                }`}
                                style={{ width: `${proj.progress}%` }}
                              />
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Goal Create / Edit Sheet */}
      <ResponsiveSheet
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Editar Meta Estratégica' : 'Nova Meta Estratégica'}
        subtitle="Defina período, prazo alvo e marcos internos para acompanhar o progresso"
        footer={
          <>
            {editingGoal && (
              <div className="flex items-center gap-1.5 mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteGoal(editingGoal.id);
                    setGoalModalOpen(false);
                  }}
                />
                <DuplicateActionButton
                  onClick={() => {
                    duplicateGoal(editingGoal.id);
                    setGoalModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="goal-edit-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingGoal ? 'Salvar Alterações' : 'Criar Meta'}
            </button>
          </>
        }
      >
        <form id="goal-edit-form" onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <FieldLabel htmlFor="goals-title-input" required>
              Título da meta
            </FieldLabel>
            <TactileInput
              id="goals-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Lançar FinFlow SaaS v1.0..."
            />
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel htmlFor="goals-year-input">Ano</FieldLabel>
              <TactileInput
                id="goals-year-input"
                type="number"
                min={2024}
                max={2035}
                value={formYear}
                onChange={(e) => setFormYear(Number(e.target.value) || currentYear)}
                className="tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel>Período</FieldLabel>
              <div className="grid grid-cols-5 gap-1 rounded-lg bg-muted p-1 border border-border/60">
                {QUARTER_META.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setFormQuarter(q.id)}
                    className={`rounded-md py-1.5 text-xs font-medium transition-all duration-150 ${
                      formQuarter === q.id
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {q.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="goals-target-date">Data alvo no Calendário (Opcional)</FieldLabel>
            <TactileInput
              id="goals-target-date"
              type="date"
              value={formTargetDate}
              onChange={(e) => setFormTargetDate(e.target.value)}
              className="tabular-nums"
            />
          </div>

          <div>
            <FieldLabel>Status</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {(['active', 'achieved', 'paused'] as GoalStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFormStatus(st)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-all duration-150 ${
                    formStatus === st
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>

          {/* Milestones Builder inside Modal */}
          <div className="space-y-2">
            <FieldLabel>Marcos internos ({formMilestones.length})</FieldLabel>
            {formMilestones.map((ms) => (
              <div key={ms.id} className="flex items-center gap-1.5">
                <TactileInput
                  type="text"
                  value={ms.title}
                  onChange={(e) =>
                    setFormMilestones((prev) =>
                      prev.map((m) => (m.id === ms.id ? { ...m, title: e.target.value } : m))
                    )
                  }
                  className="py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFormMilestones((prev) => prev.filter((m) => m.id !== ms.id))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <TactileInput
                type="text"
                value={draftMilestoneTitle}
                onChange={(e) => setDraftMilestoneTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftMilestone();
                  }
                }}
                placeholder="Adicionar marco mensurável..."
                className="py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddDraftMilestone}
                disabled={!draftMilestoneTitle.trim()}
                className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40 whitespace-nowrap"
              >
                + Marco
              </button>
            </div>
          </div>

        </form>
      </ResponsiveSheet>

      {/* 1-Click Create Linked Project Sheet */}
      <ResponsiveSheet
        open={projectGoalTarget !== null}
        onClose={() => setProjectGoalTarget(null)}
        title="Criar Projeto Vinculado"
        subtitle={
          projectGoalTarget ? `Conectado à meta: ${projectGoalTarget.title}` : undefined
        }
        maxWidthClass="md:max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setProjectGoalTarget(null)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="goal-linked-project-form"
              disabled={!projTitle.trim() || !projNextAction.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              Criar e Vincular Projeto
            </button>
          </>
        }
      >
        <form id="goal-linked-project-form" onSubmit={handleCreateLinkedProject} className="space-y-4">
          <div>
            <FieldLabel htmlFor="linked-proj-title" required>
              Nome do projeto
            </FieldLabel>
            <TactileInput
              id="linked-proj-title"
              type="text"
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Ex.: Módulo de relatórios mobile"
            />
          </div>

          <div>
            <FieldLabel htmlFor="linked-proj-next" required>
              Próximo Passo Concreto
            </FieldLabel>
            <TactileInput
              id="linked-proj-next"
              type="text"
              required
              value={projNextAction}
              onChange={(e) => setProjNextAction(e.target.value)}
              placeholder="Ex.: Definir estrutura de dados inicial"
            />
          </div>

          <div>
            <FieldLabel>Status inicial no Radar Kanban</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {(['focus', 'waiting', 'incubator'] as ProjectStatus[]).map((st) => {
                const blocked = st === 'focus' && focusProjectsCount >= 3;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={blocked}
                    onClick={() => setProjStatus(st)}
                    className={`rounded-md py-1.5 text-xs font-medium transition-all disabled:opacity-40 ${
                      projStatus === st
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {PROJECT_STATUS_LABEL[st]}
                    {blocked ? ' (3/3)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
