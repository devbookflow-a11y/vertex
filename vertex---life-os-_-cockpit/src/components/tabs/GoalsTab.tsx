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
  Pencil,
  FolderPlus,
  Trash2,
  Calendar,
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
  getResolvedPillarMeta,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DuplicateActionButton,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const STATUS_META: Record<
  GoalStatus,
  { label: string; dotColor: string }
> = {
  active: {
    label: 'Ativa',
    dotColor: 'var(--accent)',
  },
  achieved: {
    label: 'Alcançada',
    dotColor: 'var(--lime)',
  },
  paused: {
    label: 'Pausada',
    dotColor: 'var(--text-muted)',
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

  const allGoalsForYear = useMemo(
    () => state.goals.filter((g) => g.year === selectedYear),
    [state.goals, selectedYear]
  );

  const goalsForYear = useMemo(
    () =>
      allGoalsForYear.filter((g) => {
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        return true;
      }),
    [allGoalsForYear, statusFilter]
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

  const kpis = useMemo(() => {
    const total = allGoalsForYear.length;
    const active = allGoalsForYear.filter((g) => g.status === 'active').length;
    const achieved = allGoalsForYear.filter((g) => g.status === 'achieved').length;
    const paused = allGoalsForYear.filter((g) => g.status === 'paused').length;

    let milestonesTotal = 0;
    let milestonesDone = 0;
    let linkedProjects = 0;
    let percentSum = 0;

    for (const goal of allGoalsForYear) {
      const p = getGoalComputedProgress(goal, state.projects);
      percentSum += p.percent;
      milestonesTotal += p.milestonesTotal;
      milestonesDone += p.milestonesDone;
      linkedProjects += p.projectsCount;
    }

    const avgPercent = total > 0 ? Math.round(percentSum / total) : 0;

    return {
      total,
      active,
      achieved,
      paused,
      avgPercent,
      milestonesTotal,
      milestonesDone,
      linkedProjects,
    };
  }, [allGoalsForYear, state.projects]);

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

  const filterOptions: { id: GoalStatus | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'Todas', count: kpis.total },
    { id: 'active', label: 'Ativas', count: kpis.active },
    { id: 'achieved', label: 'Alcançadas', count: kpis.achieved },
    { id: 'paused', label: 'Pausadas', count: kpis.paused },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            DIREÇÃO & RESULTADOS
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
              Metas
            </h1>
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="Ano anterior"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[56px] text-center font-mono text-sm font-semibold text-[var(--text-main)] tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="Próximo ano"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Progresso calculado automaticamente pelos marcos internos e projetos vinculados.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateGoal(currentQuarter)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nova Meta</span>
        </button>
      </header>

      {/* Top KPIs of Overall Progress */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Progresso Geral
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{
                backgroundColor: kpis.avgPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.avgPercent}%
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, kpis.avgPercent)}%`,
                backgroundColor: kpis.avgPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Ativas
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.active}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {kpis.paused} pausadas • {kpis.total} no ano
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Alcançadas
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--lime)' }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.achieved}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {kpis.total > 0 ? Math.round((kpis.achieved / kpis.total) * 100) : 0}% concluídas
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Marcos & Projetos
            </span>
            <Layers className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.milestonesDone}
            <span className="text-base text-[var(--text-muted)] font-normal">
              /{kpis.milestonesTotal}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {kpis.linkedProjects}{' '}
            {kpis.linkedProjects === 1 ? 'projeto vinculado' : 'projetos vinculados'}
          </p>
        </div>
      </section>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterOptions.map((st) => {
          const active = statusFilter === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                  : 'bg-[var(--card)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
              }`}
            >
              <span>{st.label}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">{st.count}</span>
            </button>
          );
        })}
      </div>

      {/* Goals Bento Grid */}
      {goalsForYear.length === 0 ? (
        <button
          type="button"
          onClick={() => openCreateGoal(currentQuarter)}
          className="bento w-full rounded-2xl border-dashed p-10 text-center hover:border-[var(--accent)] transition-colors space-y-2"
        >
          <Flag className="h-7 w-7 text-[var(--text-muted)] mx-auto opacity-60" />
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Nenhuma meta encontrada para {selectedYear}
          </p>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
            Crie uma meta mensurável com sub-marcos e conecte seus projetos de execução.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {goalsForYear.map((goal) => {
            const linkedProjects = projectsByGoalId.get(goal.id) ?? [];
            const progress = getGoalComputedProgress(goal, state.projects);
            const statusInfo = STATUS_META[goal.status];
            const pillarMeta = getResolvedPillarMeta(goal.pillarId, state.settings.customPillars);
            const projectsExpanded = expandedProjectsGoalId === goal.id;
            const inlineDraft = inlineMilestoneDrafts[goal.id] ?? '';
            const isCompleted = progress.percent >= 100 || goal.status === 'achieved';

            return (
              <article
                key={goal.id}
                className="bento rounded-2xl p-5 space-y-4 h-auto"
              >
                {/* Top Info: 6px Status Dot + Metadata (•) + Full Title */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)] shrink-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: statusInfo.dotColor }}
                          aria-hidden="true"
                        />
                        {statusInfo.label}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: pillarMeta.hex }}
                          aria-hidden="true"
                        />
                        <span>{pillarMeta.shortLabel}</span>
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="font-mono tabular-nums">
                        {goal.quarter === 'YEAR' ? `Anual ${goal.year}` : `${goal.quarter} ${goal.year}`}
                      </span>
                      {goal.targetDate && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span className="inline-flex items-center gap-1 font-mono font-medium text-[#F9D354] tabular-nums">
                            <Calendar className="h-3 w-3 shrink-0" />
                            Prazo {formatDateKeyShortPT(goal.targetDate)}
                          </span>
                        </>
                      )}
                    </div>

                    <h2
                      className={`text-[15px] sm:text-base font-semibold whitespace-normal break-words leading-snug ${
                        goal.status === 'achieved'
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-main)]'
                      }`}
                    >
                      {goal.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditGoal(goal)}
                    aria-label={`Editar meta ${goal.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:border-[var(--card-border)] hover:text-[var(--text-main)] transition-colors shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Auto-Computed Linear Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-muted)] font-mono tabular-nums">
                      {progress.milestonesDone}/{progress.milestonesTotal} marcos •{' '}
                      {progress.projectsCount}{' '}
                      {progress.projectsCount === 1 ? 'projeto' : 'projetos'}
                    </span>
                    <span
                      className="font-mono text-sm font-semibold tabular-nums"
                      style={{ color: isCompleted ? 'var(--lime)' : 'var(--accent)' }}
                    >
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, progress.percent))}%`,
                        backgroundColor: isCompleted ? 'var(--lime)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                {/* Internal Milestones Checklist + Quick Add (Clean Hairline Section) */}
                <div className="pt-3.5 border-t border-[var(--card-border)] space-y-2.5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Marcos internos
                  </span>

                  {(goal.milestones ?? []).length > 0 && (
                    <div className="divide-y divide-[var(--card-border)]">
                      {goal.milestones.map((ms) => (
                        <div
                          key={ms.id}
                          className="group flex items-start gap-2.5 py-2 first:pt-0"
                        >
                          <button
                            type="button"
                            onClick={() => toggleGoalMilestone(goal.id, ms.id)}
                            className="flex flex-1 items-start gap-2.5 text-left min-w-0"
                          >
                            <span
                              className="mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border shrink-0 transition-colors"
                              style={
                                ms.done
                                  ? {
                                      backgroundColor: 'var(--lime)',
                                      borderColor: 'var(--lime)',
                                      color: '#050507',
                                    }
                                  : { borderColor: 'var(--card-hover)' }
                              }
                            >
                              {ms.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                            <span
                              className={`text-xs sm:text-[13px] font-medium whitespace-normal break-words leading-snug flex-1 min-w-0 text-left ${
                                ms.done
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-main)]'
                              }`}
                            >
                              {ms.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGoalMilestone(goal.id, ms.id)}
                            aria-label={`Remover marco ${ms.title}`}
                            className="opacity-50 group-hover:opacity-100 text-[var(--text-muted)] hover:text-destructive p-1 transition-opacity shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Inline Add Milestone */}
                  <div className="flex items-center gap-1.5 pt-1">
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
                      className="flex-1 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => handleInlineAddMilestone(goal.id)}
                      disabled={!inlineDraft.trim()}
                      className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40 transition-colors shrink-0"
                    >
                      Salvar
                    </button>
                  </div>
                </div>

                {/* Footer: Linked Projects Expandable + 1-Click Create Linked Project */}
                <div className="pt-3 border-t border-[var(--card-border)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProjectsGoalId(projectsExpanded ? null : goal.id)
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                    >
                      <Layers className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                      <span className="font-mono tabular-nums">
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)] transition-colors"
                    >
                      <FolderPlus className="h-3.5 w-3.5 shrink-0" />
                      <span>Criar Projeto vinculado</span>
                    </button>
                  </div>

                  {projectsExpanded && (
                    <div className="divide-y divide-[var(--card-border)] pt-1">
                      {linkedProjects.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] py-1">
                          Nenhum projeto ligado a esta meta ainda.
                        </p>
                      ) : (
                        linkedProjects.map((proj) => {
                          const projDone = proj.progress >= 100;
                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => navigateTo('projects')}
                              className="w-full py-2.5 first:pt-1 last:pb-0 text-left space-y-1.5 group"
                            >
                              <div className="flex items-start justify-between gap-2 text-xs">
                                <span className="font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug flex-1 min-w-0 group-hover:text-[var(--accent)] transition-colors">
                                  {proj.title}
                                </span>
                                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                                  {PROJECT_STATUS_LABEL[proj.status]} • {proj.progress}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, proj.progress)}%`,
                                    backgroundColor: projDone ? 'var(--lime)' : 'var(--accent)',
                                  }}
                                />
                              </div>
                            </button>
                          );
                        })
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
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="goal-edit-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all shrink-0 cursor-pointer"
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
                className="font-mono tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel>Período</FieldLabel>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
                {QUARTER_META.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setFormQuarter(q.id)}
                    className={`rounded-lg py-1.5 min-h-[36px] text-xs font-medium transition-colors cursor-pointer ${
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
              className="font-mono tabular-nums"
            />
          </div>

          <div>
            <FieldLabel>Status</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
              {(['active', 'achieved', 'paused'] as GoalStatus[]).map((st) => (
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
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-destructive shrink-0"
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
                className="h-9 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] disabled:opacity-40 shrink-0"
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
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="goal-linked-project-form"
              disabled={!projTitle.trim() || !projNextAction.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all shrink-0 cursor-pointer"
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
            <FieldLabel>Status inicial no Radar</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
              {(['focus', 'waiting', 'incubator'] as ProjectStatus[]).map((st) => {
                const blocked = st === 'focus' && focusProjectsCount >= 3;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={blocked}
                    onClick={() => setProjStatus(st)}
                    className={`rounded-lg py-1.5 min-h-[36px] text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer ${
                      projStatus === st
                        ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground border border-transparent'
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
