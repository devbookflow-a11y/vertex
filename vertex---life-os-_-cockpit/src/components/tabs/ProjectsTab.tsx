import React, { useMemo, useState } from 'react';
import {
  Plus,
  ExternalLink,
  ArrowUpRight,
  AlertTriangle,
  ArrowRightLeft,
  Footprints,
  Flag,
  Compass,
  Target,
  Inbox,
  CheckCircle2,
  FolderKanban,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  Goal,
  PillarId,
  Project,
  ProjectStatus,
  formatDuration,
  formatSafeUrl,
  getResolvedPillarMeta,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  DuplicateActionButton,
  DurationSelector,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

type ProjectFilterMode = 'all' | ProjectStatus | 'completed';

const STATUS_COLUMNS: {
  id: ProjectStatus;
  title: string;
  shortTitle: string;
  subtitle: string;
  maxLimit?: number;
}[] = [
  {
    id: 'focus',
    title: 'Em Foco',
    shortTitle: 'Em Foco',
    subtitle: 'Máximo de 3 projetos simultâneos',
    maxLimit: 3,
  },
  {
    id: 'waiting',
    title: 'Em Espera',
    shortTitle: 'Em Espera',
    subtitle: 'Backlog ativo aguardando vaga',
  },
  {
    id: 'incubator',
    title: 'Incubadora',
    shortTitle: 'Incubadora',
    subtitle: 'Iniciativas futuras em maturação',
  },
];

function getStatusVisual(status: ProjectStatus, isCompleted: boolean): {
  label: string;
  dotColor: string;
} {
  if (isCompleted) {
    return { label: 'Concluído', dotColor: 'var(--lime)' };
  }
  if (status === 'focus') {
    return { label: 'Em Foco', dotColor: 'var(--accent)' };
  }
  if (status === 'waiting') {
    return { label: 'Em Espera', dotColor: '#F9D354' };
  }
  return { label: 'Incubadora', dotColor: 'var(--text-muted)' };
}

export const ProjectsTab: React.FC = () => {
  const {
    state,
    navigateTo,
    focusProjectsCount,
    addProject,
    updateProject,
    duplicateProject,
    deleteProject,
    moveProjectToInbox,
    swapProjectIntoFocus,
    promoteProjectNextActionToToday,
  } = usePlanner();

  const [statusFilter, setStatusFilter] = useState<ProjectFilterMode>('all');
  const [wipSwapCandidate, setWipSwapCandidate] = useState<Project | null>(null);

  // Project Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formPillar, setFormPillar] = useState<PillarId>('dev');
  const [formStatus, setFormStatus] = useState<ProjectStatus>('waiting');
  const [formProgress, setFormProgress] = useState<number>(0);
  const [formNextAction, setFormNextAction] = useState('');
  const [formNextDuration, setFormNextDuration] = useState<number>(45);
  const [formUrl, setFormUrl] = useState('');
  const [formGoalId, setFormGoalId] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const goalsMap = useMemo(() => {
    const map = new Map<string, Goal>();
    for (const g of state.goals) map.set(g.id, g);
    return map;
  }, [state.goals]);

  const tasksCountByProject = useMemo(() => {
    const counts = new Map<string, { total: number; done: number }>();
    let linkedTotal = 0;
    let linkedDone = 0;
    for (const t of state.tasks) {
      if (t.archived || !t.projectId) continue;
      linkedTotal += 1;
      if (t.completed) linkedDone += 1;
      const prev = counts.get(t.projectId) ?? { total: 0, done: 0 };
      prev.total += 1;
      if (t.completed) prev.done += 1;
      counts.set(t.projectId, prev);
    }
    return { counts, linkedTotal, linkedDone };
  }, [state.tasks]);

  const kpis = useMemo(() => {
    const total = state.projects.length;
    const completed = state.projects.filter((p) => p.progress >= 100).length;
    const active = total - completed;
    const avgProgress =
      total > 0
        ? Math.round(state.projects.reduce((acc, p) => acc + p.progress, 0) / total)
        : 0;
    return {
      total,
      active,
      completed,
      avgProgress,
      linkedTasksTotal: tasksCountByProject.linkedTotal,
      linkedTasksDone: tasksCountByProject.linkedDone,
    };
  }, [state.projects, tasksCountByProject]);

  const projectsByStatus = useMemo(
    () => ({
      focus: state.projects.filter((p) => p.status === 'focus'),
      waiting: state.projects.filter((p) => p.status === 'waiting'),
      incubator: state.projects.filter((p) => p.status === 'incubator'),
      completed: state.projects.filter((p) => p.progress >= 100),
    }),
    [state.projects]
  );

  const openCreateModal = (
    defaultStatus: ProjectStatus = 'waiting',
    defaultGoal?: Goal
  ) => {
    setEditingProject(null);
    setFormTitle('');
    setFormPillar(defaultGoal?.pillarId ?? 'dev');
    setFormStatus(defaultStatus === 'focus' && focusProjectsCount >= 3 ? 'waiting' : defaultStatus);
    setFormProgress(0);
    setFormNextAction('');
    setFormNextDuration(45);
    setFormUrl('');
    setFormGoalId(defaultGoal?.id ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setFormTitle(project.title);
    setFormPillar(project.pillar);
    setFormStatus(project.status);
    setFormProgress(project.progress);
    setFormNextAction(project.nextAction);
    setFormNextDuration(project.nextActionDuration ?? 45);
    setFormUrl(project.externalUrl ?? '');
    setFormGoalId(project.goalId ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleStatusChange = (project: Project, nextStatus: ProjectStatus) => {
    if (project.status === nextStatus) return;
    if (nextStatus === 'focus' && focusProjectsCount >= 3) {
      setWipSwapCandidate(project);
      return;
    }
    updateProject(project.id, { status: nextStatus });
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Informe o título do projeto.');
      return;
    }
    if (!formNextAction.trim()) {
      setFormError('O campo "Próximo Passo Concreto" é obrigatório.');
      return;
    }

    if (editingProject) {
      const res = updateProject(editingProject.id, {
        title: formTitle.trim(),
        pillar: formPillar,
        status: formStatus,
        progress: formProgress,
        nextAction: formNextAction.trim(),
        nextActionDuration: formNextDuration,
        externalUrl: formUrl.trim() || undefined,
        goalId: formGoalId || undefined,
      });
      if (!res.ok) {
        setFormError(res.reason ?? 'Não foi possível salvar.');
        return;
      }
    } else {
      const res = addProject({
        title: formTitle.trim(),
        pillar: formPillar,
        status: formStatus,
        progress: formProgress,
        nextAction: formNextAction.trim(),
        nextActionDuration: formNextDuration,
        externalUrl: formUrl.trim() || undefined,
        goalId: formGoalId || undefined,
      });
      if (!res.ok) {
        setFormError(res.reason ?? 'Não foi possível criar.');
        return;
      }
    }

    setModalOpen(false);
  };

  const renderProjectCard = (project: Project) => {
    const safeUrl = formatSafeUrl(project.externalUrl);
    const linkedGoal = project.goalId ? goalsMap.get(project.goalId) : undefined;
    const isCompleted = project.progress >= 100;
    const statusVisual = getStatusVisual(project.status, isCompleted);
    const pillarMeta = getResolvedPillarMeta(project.pillar, state.settings.customPillars);
    const taskStats = tasksCountByProject.counts.get(project.id);

    return (
      <article
        key={project.id}
        className="bento rounded-2xl p-5 flex flex-col justify-between gap-4 h-auto"
      >
        <div className="space-y-3 min-w-0">
          {/* Status Dot (6px) + Unboxed Metadata Line + External Link */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)] min-w-0">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)] shrink-0">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: statusVisual.dotColor }}
                  aria-hidden="true"
                />
                {statusVisual.label}
              </span>
              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: pillarMeta.hex }}
                  aria-hidden="true"
                />
                <span className="whitespace-normal break-words">{pillarMeta.shortLabel}</span>
              </span>
              {taskStats && taskStats.total > 0 && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="font-mono tabular-nums">
                    {taskStats.done}/{taskStats.total} tarefas
                  </span>
                </>
              )}
            </div>

            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir repositório / app do projeto"
                aria-label={`Abrir link externo de ${project.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Clickable Header & Progress opens Edit Sheet */}
          <button
            type="button"
            onClick={() => openEditModal(project)}
            className="w-full text-left space-y-2.5 focus-visible:outline-none group"
          >
            <h3 className="text-[15px] sm:text-base font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug group-hover:text-[var(--accent)] transition-colors">
              {project.title}
            </h3>

            {linkedGoal && (
              <div className="flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
                <Flag className="h-3 w-3 shrink-0 mt-0.5 text-[#F9D354]" />
                <span className="whitespace-normal break-words leading-snug min-w-0 flex-1">
                  {linkedGoal.title}{' '}
                  <span className="font-mono tabular-nums opacity-75">
                    • {linkedGoal.quarter === 'YEAR' ? linkedGoal.year : linkedGoal.quarter}
                  </span>
                </span>
              </div>
            )}

            {/* Linear Progress Bar in var(--accent) / var(--lime) */}
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)]">Progresso</span>
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{ color: isCompleted ? 'var(--lime)' : 'var(--text-main)' }}
                >
                  {project.progress}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{
                    width: `${Math.min(100, Math.max(0, project.progress))}%`,
                    backgroundColor: isCompleted ? 'var(--lime)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </button>

          {/* Próximo Passo Concreto (Clean Hairline Section) */}
          <div className="border-t border-[var(--card-border)] pt-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => openEditModal(project)}
              className="w-full text-left focus-visible:outline-none space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5 uppercase tracking-wider font-medium">
                  <Footprints className="h-3 w-3 text-[var(--accent)] shrink-0" />
                  Próximo passo
                </span>
                {project.nextActionDuration && (
                  <span className="font-mono tabular-nums shrink-0">
                    {formatDuration(project.nextActionDuration)}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-main)] whitespace-normal break-words leading-snug">
                {project.nextAction}
              </p>
            </button>

            <button
              type="button"
              onClick={() => promoteProjectNextActionToToday(project.id)}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-transparent hover:border-[var(--accent)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)] text-[var(--text-main)] py-2 px-3 text-xs font-medium transition-colors min-h-[36px]"
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-normal break-words leading-snug">
                Promover para Top 3 de Hoje
              </span>
            </button>
          </div>
        </div>

        {/* Status Quick Switcher */}
        <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-[var(--card-border)]">
          {STATUS_COLUMNS.map((col) => {
            const isCurrent = project.status === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleStatusChange(project, col.id)}
                className={`rounded-lg py-1.5 px-2 text-[11px] font-medium transition-colors whitespace-normal break-words leading-tight border ${
                  isCurrent
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40'
                }`}
              >
                {col.shortTitle}
              </button>
            );
          })}
        </div>
      </article>
    );
  };

  const filterOptions: { id: ProjectFilterMode; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: state.projects.length },
    { id: 'focus', label: 'Em Foco', count: projectsByStatus.focus.length },
    { id: 'waiting', label: 'Em Espera', count: projectsByStatus.waiting.length },
    { id: 'incubator', label: 'Incubadora', count: projectsByStatus.incubator.length },
    { id: 'completed', label: 'Concluídos', count: projectsByStatus.completed.length },
  ];

  const filteredList = useMemo(() => {
    if (statusFilter === 'completed') return projectsByStatus.completed;
    if (statusFilter === 'all') return state.projects;
    return projectsByStatus[statusFilter];
  }, [statusFilter, projectsByStatus, state.projects]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            RADAR & EXECUÇÃO
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Projetos
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Mantenha no máximo 3 projetos em foco simultâneo e promova o próximo passo para o seu dia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('goals')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
          >
            <Target className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Metas</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('year')}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
          >
            <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Seu Ano</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateModal(
                statusFilter === 'focus' || statusFilter === 'incubator'
                  ? statusFilter
                  : 'waiting'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Projeto</span>
          </button>
        </div>
      </header>

      {/* Compact Top KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Ativos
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
            {focusProjectsCount}/3 em foco • {kpis.total} no radar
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
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.completed}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            Média geral {kpis.avgProgress}%
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Tarefas vinculadas
            </span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {kpis.linkedTasksTotal}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {kpis.linkedTasksDone} concluídas
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Limite de Foco
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{
                backgroundColor: focusProjectsCount >= 3 ? '#F9D354' : 'var(--accent)',
              }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {focusProjectsCount}
            <span className="text-base text-[var(--text-muted)] font-normal">/3</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, (focusProjectsCount / 3) * 100)}%`,
                backgroundColor: focusProjectsCount >= 3 ? '#F9D354' : 'var(--accent)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterOptions.map((opt) => {
          const active = statusFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                  : 'bg-[var(--card)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
              }`}
            >
              <span>{opt.label}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bento Content: Grouped Sections when 'all', Flat Grid when filtered */}
      {statusFilter === 'all' ? (
        <div className="space-y-8">
          {STATUS_COLUMNS.map((col) => {
            const items = projectsByStatus[col.id];
            const colVisual = getStatusVisual(col.id, false);
            return (
              <section key={col.id} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--card-border)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: colVisual.dotColor }}
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {col.title}
                    </h2>
                    <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
                      • {col.subtitle}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {col.maxLimit ? `${items.length}/${col.maxLimit}` : items.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCreateModal(col.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openCreateModal(col.id)}
                    className="bento w-full rounded-2xl border-dashed p-6 text-center hover:border-[var(--accent)] transition-colors"
                  >
                    <p className="text-xs font-medium text-[var(--text-main)]">
                      Nenhum projeto em {col.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Clique para adicionar um projeto nesta etapa
                    </p>
                  </button>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                    {items.map(renderProjectCard)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : filteredList.length === 0 ? (
        <section className="bento rounded-2xl p-10 text-center space-y-3">
          <FolderKanban className="h-7 w-7 text-[var(--text-muted)] mx-auto opacity-60" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-main)]">
              Nenhum projeto neste filtro
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Crie um novo projeto ou altere o filtro de status acima.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openCreateModal(
                statusFilter === 'focus' || statusFilter === 'incubator'
                  ? statusFilter
                  : 'waiting'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo Projeto</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredList.map(renderProjectCard)}
        </div>
      )}

      {/* WIP Limit Visual Alert & Swap Sheet */}
      <ResponsiveSheet
        open={wipSwapCandidate !== null}
        onClose={() => setWipSwapCandidate(null)}
        title="Limite de Foco Atingido (3/3)"
        subtitle={
          wipSwapCandidate
            ? `Para ativar "${wipSwapCandidate.title}", escolha qual projeto atual vai para Em Espera`
            : undefined
        }
        maxWidthClass="md:max-w-md"
        footer={
          <button
            type="button"
            onClick={() => setWipSwapCandidate(null)}
            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
          >
            Manter foco atual
          </button>
        }
      >
        {wipSwapCandidate && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#F9D354]/35 bg-[#F9D354]/10 p-3 text-xs text-[#F9D354]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="whitespace-normal break-words leading-snug">
                Manter no máximo 3 projetos em foco protege sua execução diária contra dispersão.
              </span>
            </div>

            <div className="space-y-2">
              {projectsByStatus.focus.map((activeProj) => {
                const pMeta = getResolvedPillarMeta(
                  activeProj.pillar,
                  state.settings.customPillars
                );
                return (
                  <button
                    key={activeProj.id}
                    type="button"
                    onClick={() => {
                      swapProjectIntoFocus(wipSwapCandidate.id, activeProj.id);
                      setWipSwapCandidate(null);
                    }}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-3.5 text-left hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span
                        className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: pMeta.hex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                          {activeProj.title}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                          {activeProj.progress}% concluído → Mover para Espera
                        </span>
                      </div>
                    </div>
                    <ArrowRightLeft className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </ResponsiveSheet>

      {/* Hybrid Create / Edit Project Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Editar Projeto' : 'Novo Projeto'}
        subtitle="Defina pilar, meta estratégica vinculada, progresso e próximo passo físico imediato"
        footer={
          <>
            {editingProject && (
              <div className="flex items-center gap-1.5 mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteProject(editingProject.id);
                    setModalOpen(false);
                  }}
                />
                <DuplicateActionButton
                  onClick={() => {
                    duplicateProject(editingProject.id);
                    setModalOpen(false);
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    moveProjectToInbox(editingProject.id);
                    setModalOpen(false);
                  }}
                  title="Mover projeto para a Caixa de Entrada"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3 text-xs font-medium text-foreground hover:border-[var(--card-hover)] transition-colors shrink-0 cursor-pointer"
                >
                  <Inbox className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Inbox</span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="project-edit-form"
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              {editingProject ? 'Salvar Alterações' : 'Criar Projeto'}
            </button>
          </>
        }
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="whitespace-normal break-words leading-snug">{formError}</span>
          </div>
        )}

        <form id="project-edit-form" onSubmit={handleSaveProject} className="space-y-4">
          <div>
            <FieldLabel htmlFor="project-title-input" required>
              Nome do projeto
            </FieldLabel>
            <TactileInput
              id="project-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: FinFlow / Apps SaaS"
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

          {/* Goal Link Selector */}
          <div>
            <FieldLabel>
              <span className="inline-flex items-center gap-1">
                <Flag className="h-3 w-3 text-[#F9D354]" />
                Meta Anual / Trimestral Vinculada (Opcional)
              </span>
            </FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFormGoalId('')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                  formGoalId === ''
                    ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]'
                    : 'bg-[var(--card)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                }`}
              >
                Sem vínculo
              </button>
              {state.goals.map((g) => {
                const selected = formGoalId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setFormGoalId(g.id)}
                    className={`max-w-full inline-flex items-start gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                        : 'bg-[var(--card)] text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <Flag className="h-3 w-3 text-[#F9D354] shrink-0 mt-0.5" />
                    <span className="whitespace-normal break-words leading-snug text-left">
                      {g.title}
                    </span>
                    <span className="text-[10px] opacity-75 font-mono tabular-nums shrink-0 mt-0.5">
                      {g.quarter === 'YEAR' ? g.year : g.quarter}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel>Status no Radar</FieldLabel>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]">
              {STATUS_COLUMNS.map((col) => {
                const blocked =
                  col.id === 'focus' &&
                  focusProjectsCount >= 3 &&
                  editingProject?.status !== 'focus';
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setFormStatus(col.id)}
                    className={`rounded-lg py-1.5 px-2 text-xs font-medium transition-colors ${
                      formStatus === col.id
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {col.shortTitle}
                    {blocked ? ' (3/3)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="project-next-action-input" required>
              Próximo Passo Concreto
            </FieldLabel>
            <TactileInput
              id="project-next-action-input"
              type="text"
              required
              value={formNextAction}
              onChange={(e) => setFormNextAction(e.target.value)}
              placeholder="Ex.: Validar schema SQL no Supabase"
            />
          </div>

          <div>
            <FieldLabel
              rightSlot={
                <span className="text-xs font-mono font-semibold text-[var(--accent)] tabular-nums">
                  {formProgress}%
                </span>
              }
            >
              Progresso atual
            </FieldLabel>
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--card-border)] px-3.5 py-2.5">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={formProgress}
                onChange={(e) => setFormProgress(Number(e.target.value))}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Duração estimada do próximo passo</FieldLabel>
            <DurationSelector value={formNextDuration} onChange={setFormNextDuration} />
          </div>

          <div>
            <FieldLabel>URL Externa / Repositório / App</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="https://github.com/... ou notion.so/..."
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
