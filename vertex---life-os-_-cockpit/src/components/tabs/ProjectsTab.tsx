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
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  Goal,
  PillarId,
  Project,
  ProjectStatus,
  formatSafeUrl,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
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
    title: 'Incubadora / Ideias',
    shortTitle: 'Incubadora',
    subtitle: 'Futuras iniciativas em maturação',
  },
];

type StatusVisualKey = 'focus' | 'waiting' | 'incubator' | 'done' | 'paused';

interface StatusToneStyles {
  cardBg: string;
  cardBorder: string;
  leftBorder: string;
  columnBorder: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dotColor: string;
  dotGlow: string;
  switcherBg: string;
  switcherText: string;
}

interface StatusStyleDefinition {
  statusLabel: string;
  dark: StatusToneStyles;
  light: StatusToneStyles;
}

const STATUS_STYLES: Record<StatusVisualKey, StatusStyleDefinition> = {
  focus: {
    statusLabel: 'Em Foco',
    dark: {
      cardBg: 'rgba(128, 87, 227, 0.14)',
      cardBorder: 'rgba(128, 87, 227, 0.45)',
      leftBorder: '#8057E3',
      columnBorder: 'rgba(128, 87, 227, 0.35)',
      badgeBg: 'rgba(128, 87, 227, 0.22)',
      badgeBorder: 'rgba(128, 87, 227, 0.45)',
      badgeText: '#C4B0F7',
      dotColor: '#8057E3',
      dotGlow: '0 0 8px #8057E3',
      switcherBg: '#8057E3',
      switcherText: '#FFFFFF',
    },
    light: {
      cardBg: 'rgba(128, 87, 227, 0.09)',
      cardBorder: 'rgba(128, 87, 227, 0.38)',
      leftBorder: '#8057E3',
      columnBorder: 'rgba(128, 87, 227, 0.30)',
      badgeBg: 'rgba(128, 87, 227, 0.16)',
      badgeBorder: 'rgba(128, 87, 227, 0.38)',
      badgeText: '#5329BD',
      dotColor: '#8057E3',
      dotGlow: '0 0 6px rgba(128, 87, 227, 0.5)',
      switcherBg: '#8057E3',
      switcherText: '#FFFFFF',
    },
  },
  waiting: {
    statusLabel: 'Backlog',
    dark: {
      cardBg: 'rgba(249, 211, 84, 0.12)',
      cardBorder: 'rgba(249, 211, 84, 0.42)',
      leftBorder: '#F9D354',
      columnBorder: 'rgba(249, 211, 84, 0.34)',
      badgeBg: 'rgba(249, 211, 84, 0.20)',
      badgeBorder: 'rgba(249, 211, 84, 0.42)',
      badgeText: '#FCE588',
      dotColor: '#F9D354',
      dotGlow: '0 0 8px #F9D354',
      switcherBg: '#F9D354',
      switcherText: '#050507',
    },
    light: {
      cardBg: 'rgba(249, 211, 84, 0.10)',
      cardBorder: 'rgba(202, 148, 0, 0.42)',
      leftBorder: '#E5B200',
      columnBorder: 'rgba(202, 148, 0, 0.32)',
      badgeBg: 'rgba(249, 211, 84, 0.26)',
      badgeBorder: 'rgba(202, 148, 0, 0.42)',
      badgeText: '#755200',
      dotColor: '#D9A600',
      dotGlow: '0 0 6px rgba(217, 166, 0, 0.45)',
      switcherBg: '#F9D354',
      switcherText: '#0F1117',
    },
  },
  incubator: {
    statusLabel: 'Incubadora',
    dark: {
      cardBg: 'rgba(143, 216, 74, 0.14)',
      cardBorder: 'rgba(143, 216, 74, 0.48)',
      leftBorder: '#8FD84A',
      columnBorder: 'rgba(143, 216, 74, 0.38)',
      badgeBg: 'rgba(143, 216, 74, 0.22)',
      badgeBorder: 'rgba(143, 216, 74, 0.48)',
      badgeText: '#BCEB8A',
      dotColor: '#8FD84A',
      dotGlow: '0 0 8px #8FD84A',
      switcherBg: '#8FD84A',
      switcherText: '#050507',
    },
    light: {
      cardBg: 'rgba(143, 216, 74, 0.10)',
      cardBorder: 'rgba(77, 158, 20, 0.42)',
      leftBorder: '#5DB818',
      columnBorder: 'rgba(77, 158, 20, 0.34)',
      badgeBg: 'rgba(143, 216, 74, 0.24)',
      badgeBorder: 'rgba(77, 158, 20, 0.42)',
      badgeText: '#2A5E0A',
      dotColor: '#5DB818',
      dotGlow: '0 0 6px rgba(93, 184, 24, 0.45)',
      switcherBg: '#8FD84A',
      switcherText: '#0F1117',
    },
  },
  done: {
    statusLabel: 'Concluído',
    dark: {
      cardBg: 'rgba(143, 216, 74, 0.14)',
      cardBorder: 'rgba(143, 216, 74, 0.48)',
      leftBorder: '#8FD84A',
      columnBorder: 'rgba(143, 216, 74, 0.38)',
      badgeBg: 'rgba(143, 216, 74, 0.22)',
      badgeBorder: 'rgba(143, 216, 74, 0.48)',
      badgeText: '#BCEB8A',
      dotColor: '#8FD84A',
      dotGlow: '0 0 8px #8FD84A',
      switcherBg: '#8FD84A',
      switcherText: '#050507',
    },
    light: {
      cardBg: 'rgba(143, 216, 74, 0.10)',
      cardBorder: 'rgba(77, 158, 20, 0.42)',
      leftBorder: '#5DB818',
      columnBorder: 'rgba(77, 158, 20, 0.34)',
      badgeBg: 'rgba(143, 216, 74, 0.24)',
      badgeBorder: 'rgba(77, 158, 20, 0.42)',
      badgeText: '#2A5E0A',
      dotColor: '#5DB818',
      dotGlow: '0 0 6px rgba(93, 184, 24, 0.45)',
      switcherBg: '#8FD84A',
      switcherText: '#0F1117',
    },
  },
  paused: {
    statusLabel: 'Pausado',
    dark: {
      cardBg: 'rgba(148, 163, 184, 0.10)',
      cardBorder: 'rgba(148, 163, 184, 0.30)',
      leftBorder: '#94A3B8',
      columnBorder: 'rgba(148, 163, 184, 0.28)',
      badgeBg: 'rgba(148, 163, 184, 0.18)',
      badgeBorder: 'rgba(148, 163, 184, 0.35)',
      badgeText: '#CBD5E1',
      dotColor: '#94A3B8',
      dotGlow: '0 0 6px rgba(148, 163, 184, 0.5)',
      switcherBg: '#94A3B8',
      switcherText: '#050507',
    },
    light: {
      cardBg: 'rgba(148, 163, 184, 0.09)',
      cardBorder: 'rgba(100, 116, 139, 0.32)',
      leftBorder: '#94A3B8',
      columnBorder: 'rgba(100, 116, 139, 0.26)',
      badgeBg: 'rgba(148, 163, 184, 0.20)',
      badgeBorder: 'rgba(100, 116, 139, 0.32)',
      badgeText: '#334155',
      dotColor: '#64748B',
      dotGlow: 'none',
      switcherBg: '#64748B',
      switcherText: '#FFFFFF',
    },
  },
};

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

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

  const isDark = state.settings.theme === 'dark';
  const getTone = (key: StatusVisualKey): StatusToneStyles =>
    isDark ? STATUS_STYLES[key].dark : STATUS_STYLES[key].light;

  const [mobileColumn, setMobileColumn] = useState<ProjectStatus>('focus');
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

  const projectsByStatus = useMemo(
    () => ({
      focus: state.projects.filter((p) => p.status === 'focus'),
      waiting: state.projects.filter((p) => p.status === 'waiting'),
      incubator: state.projects.filter((p) => p.status === 'incubator'),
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
    const visualKey: StatusVisualKey = isCompleted ? 'done' : project.status;
    const tone = getTone(visualKey);
    const statusLabel = STATUS_STYLES[visualKey].statusLabel;

    return (
      <article
        key={project.id}
        style={{
          backgroundColor: tone.cardBg,
          borderColor: tone.cardBorder,
          borderLeftColor: tone.leftBorder,
        }}
        className="rounded-2xl border border-l-4 text-foreground dark:text-white transition-all duration-200 group p-4 flex flex-col gap-3 shadow-xs hover:brightness-[1.04]"
      >
        {/* Top Row: Pillar Micro-Badge + Column Status Badge + External Link */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <PillarBadge pillar={project.pillar} compact />
              <span
                style={{
                  backgroundColor: tone.badgeBg,
                  borderColor: tone.badgeBorder,
                  color: tone.badgeText,
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-200"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: tone.dotColor,
                    boxShadow: tone.dotGlow,
                  }}
                  aria-hidden="true"
                />
                {statusLabel}
              </span>
            </div>

            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir repositório / app do projeto"
                aria-label={`Abrir link externo de ${project.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-primary hover:bg-accent transition-colors shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Clickable body opens full Edit Sheet */}
          <button
            type="button"
            onClick={() => openEditModal(project)}
            className="mt-2 w-full text-left focus-visible:outline-none"
          >
            <h3 className="text-sm sm:text-[15px] font-semibold text-foreground dark:text-white leading-snug group-hover:text-primary transition-colors">
              {project.title}
            </h3>

            {/* Discrete Linked Goal Micro-Badge */}
            {linkedGoal && (
              <div className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-lg bg-secondary/90 dark:bg-black/35 border border-border dark:border-white/15 px-2 py-0.5 text-[10px] font-medium text-muted-foreground dark:text-white/80">
                <Flag className="h-2.5 w-2.5 text-warning shrink-0" />
                <span className="truncate">{linkedGoal.title}</span>
                <span className="opacity-75 shrink-0 tabular-nums">
                  · {linkedGoal.quarter === 'YEAR' ? linkedGoal.year : linkedGoal.quarter}
                </span>
              </div>
            )}

            {/* Animated Progress Bar */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-muted-foreground dark:text-white/70">Progresso</span>
                <span className="font-semibold text-foreground dark:text-white tabular-nums">
                  {project.progress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-black/40">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{
                    width: `${project.progress}%`,
                    backgroundColor: tone.dotColor,
                  }}
                />
              </div>
            </div>
          </button>
        </div>

        {/* Mandatory "Próximo Passo Concreto" Highlight Box */}
        <div className="rounded-xl border border-border dark:border-white/12 bg-background/75 dark:bg-black/35 p-3">
          <button
            type="button"
            onClick={() => openEditModal(project)}
            className="w-full text-left focus-visible:outline-none"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground dark:text-white/70">
              <Footprints className="h-3.5 w-3.5" style={{ color: tone.dotColor }} />
              <span>Próximo Passo</span>
            </div>
            <p className="mt-1 text-xs sm:text-sm font-medium text-foreground dark:text-white leading-snug">
              {project.nextAction}
            </p>
          </button>

          <button
            type="button"
            onClick={() => promoteProjectNextActionToToday(project.id)}
            className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-soft)] text-primary border border-primary/25 hover:bg-primary hover:text-primary-foreground py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[36px]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>Promover para Top 3 de Hoje</span>
          </button>
        </div>

        {/* Status Quick Switcher */}
        <div className="grid grid-cols-3 gap-1 pt-2 border-t border-border/80 dark:border-white/15">
          {STATUS_COLUMNS.map((col) => {
            const isCurrent = project.status === col.id;
            const targetTone = getTone(col.id);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleStatusChange(project, col.id)}
                style={
                  isCurrent
                    ? {
                        backgroundColor: targetTone.switcherBg,
                        color: targetTone.switcherText,
                      }
                    : undefined
                }
                className={`rounded-md py-1.5 px-1.5 text-[11px] font-semibold transition-all duration-150 whitespace-nowrap truncate ${
                  isCurrent
                    ? 'shadow-xs'
                    : 'text-muted-foreground dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10 hover:text-foreground dark:hover:text-white'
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

  return (
    <div className="space-y-5">
      {/* Header Banner with Quick Links to Metas / Seu Ano */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Radar de Projetos
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums px-2.5 py-0.5 rounded-lg border ${
                  focusProjectsCount >= 3
                    ? 'bg-warning-soft text-warning border-warning/35'
                    : 'bg-[var(--primary-soft)] text-primary border-primary/25'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    focusProjectsCount >= 3 ? 'bg-warning' : 'bg-primary'
                  }`}
                />
                Em Foco: {focusProjectsCount}/3
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Toque em qualquer card para editar, atualizar o próximo passo ou vincular a uma meta.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigateTo('goals')}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Target className="h-3.5 w-3.5 text-primary" />
                <span>Metas</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('year')}
                className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5 text-primary" />
                <span>Seu Ano</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => openCreateModal(mobileColumn)}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Projeto</span>
            </button>
          </div>
        </div>

        {/* Mobile Column Switcher (< lg) */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60 lg:hidden">
          {STATUS_COLUMNS.map((col) => {
            const count = projectsByStatus[col.id].length;
            const active = mobileColumn === col.id;
            const colTone = getTone(col.id);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setMobileColumn(col.id)}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 text-xs font-medium transition-all duration-150 whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: colTone.dotColor,
                    boxShadow: active ? colTone.dotGlow : undefined,
                  }}
                  aria-hidden="true"
                />
                <span>
                  {col.shortTitle} ({col.maxLimit ? `${count}/${col.maxLimit}` : count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* RADAR KANBAN (3 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {STATUS_COLUMNS.map((col) => {
          const items = projectsByStatus[col.id];
          const hiddenOnMobile = mobileColumn !== col.id ? 'hidden lg:block' : 'block';
          const colTone = getTone(col.id);

          return (
            <section
              key={col.id}
              style={{ borderColor: colTone.columnBorder }}
              className={`${hiddenOnMobile} rounded-2xl border bg-secondary/45 dark:bg-[#0B0B0F] p-3 space-y-3`}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: colTone.dotColor,
                        boxShadow: colTone.dotGlow,
                      }}
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-semibold text-foreground dark:text-white truncate">
                      {col.title}
                    </h2>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 pl-[18px]">
                    {col.subtitle}
                  </p>
                </div>
                <span
                  style={{
                    backgroundColor: colTone.badgeBg,
                    borderColor: colTone.badgeBorder,
                    color: colTone.badgeText,
                  }}
                  className="rounded-lg border px-2 py-0.5 text-xs font-semibold tabular-nums shrink-0"
                >
                  {col.maxLimit ? `${items.length}/${col.maxLimit}` : items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openCreateModal(col.id)}
                  className="w-full rounded-xl border border-dashed border-border dark:border-white/10 bg-card/70 p-6 text-center hover:border-primary/50 transition-colors"
                >
                  <p className="text-xs font-medium text-foreground">
                    Nenhum projeto em {col.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    + Clique para adicionar aqui
                  </p>
                </button>
              ) : (
                <div className="space-y-3">{items.map(renderProjectCard)}</div>
              )}
            </section>
          );
        })}
      </div>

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
            className="w-full sm:w-auto rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
          >
            Manter foco atual
          </button>
        }
      >
        {wipSwapCandidate && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-xl border border-warning/35 bg-warning-soft p-3 text-xs text-warning">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Manter no máximo 3 projetos em foco protege sua execução diária contra dispersão.
              </span>
            </div>

            <div className="space-y-2">
              {projectsByStatus.focus.map((activeProj) => (
                <button
                  key={activeProj.id}
                  type="button"
                  onClick={() => {
                    swapProjectIntoFocus(wipSwapCandidate.id, activeProj.id);
                    setWipSwapCandidate(null);
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3.5 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PillarSideBar pillar={activeProj.pillar} />
                    <div className="min-w-0">
                      <span className="block text-sm font-medium text-foreground truncate">
                        {activeProj.title}
                      </span>
                      <span className="block text-[11px] text-muted-foreground tabular-nums">
                        {activeProj.progress}% concluído → Mover para Espera
                      </span>
                    </div>
                  </div>
                  <ArrowRightLeft className="h-4 w-4 text-primary shrink-0" />
                </button>
              ))}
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
                  className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Inbox className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Inbox</span>
                </button>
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
              form="project-edit-form"
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.99] transition-all duration-150 shrink-0"
            >
              {editingProject ? 'Salvar Alterações' : 'Criar Projeto'}
            </button>
          </>
        }
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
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
                <Flag className="h-3 w-3 text-warning" />
                Meta Anual / Trimestral Vinculada (Opcional)
              </span>
            </FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFormGoalId('')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                  formGoalId === ''
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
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
                    className={`max-w-full inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-[var(--primary-soft)] text-primary border-primary/40 shadow-xs'
                        : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    <Flag className="h-3 w-3 text-warning shrink-0" />
                    <span className="truncate max-w-[200px]">{g.title}</span>
                    <span className="text-[10px] opacity-70 tabular-nums shrink-0">
                      {g.quarter === 'YEAR' ? g.year : g.quarter}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel>Status no Radar</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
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
                    className={`rounded-md py-1.5 px-2 text-xs font-medium transition-all duration-150 ${
                      formStatus === col.id
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {col.id === 'incubator' ? 'Incubadora' : col.title}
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
                <span className="text-xs font-semibold text-primary tabular-nums">
                  {formProgress}%
                </span>
              }
            >
              Progresso atual
            </FieldLabel>
            <div className="rounded-lg bg-muted/40 border border-border px-3.5 py-2.5">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={formProgress}
                onChange={(e) => setFormProgress(Number(e.target.value))}
                className="w-full accent-[var(--primary)] cursor-pointer"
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
