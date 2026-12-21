import React, { useMemo, useState } from 'react';
import {
  Inbox as InboxIcon,
  CalendarPlus,
  FolderPlus,
  Trash2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Download,
  Archive,
  ArrowUpRight,
  Sliders,
  Flame,
  ListChecks,
  Target,
  Compass,
  Check,
  FileText,
  Calendar,
  Settings,
  User,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PillarId,
  getGoalComputedProgress,
  getHabitCurrentStreak,
  getTodayDateKey,
  isHabitScheduledOnDay,
} from '../../types/planner';
import { PillarBadge, PillarSideBar } from '../PillarBadge';
import {
  FieldLabel,
  PillarSelector,
  TactileInput,
} from '../ui/TactileFormControls';
import { BalanceMetricsPanel } from '../BalanceMetricsPanel';
import { ReportExportModal } from '../ReportExportModal';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

export const ReviewTab: React.FC = () => {
  const {
    state,
    navigateTo,
    convertInboxToTask,
    convertInboxToProject,
    convertInboxToNote,
    deleteInboxItem,
    archiveTask,
    promoteTaskToToday,
    updateProject,
    addTask,
    toggleHabitDate,
    updateWeeklyReview,
    resetWeeklyReview,
    exportBackupJson,
    setQuickCaptureOpen,
    setIcsExportOpen,
    showToast,
  } = usePlanner();

  // Report export modal state
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Wizard step state (1..4)
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [nextWeekTitle, setNextWeekTitle] = useState('');
  const [nextWeekPillar, setNextWeekPillar] = useState<PillarId>('focus');

  const todayKey = getTodayDateKey();
  const todayDow = new Date().getDay();

  const pendingTasks = useMemo(
    () => state.tasks.filter((t) => !t.archived && !t.completed),
    [state.tasks]
  );

  const focusProjects = useMemo(
    () => state.projects.filter((p) => p.status === 'focus'),
    [state.projects]
  );

  const todayHabits = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow)),
    [state.habits, todayDow]
  );

  const activeGoalsSummary = useMemo(() => {
    const active = state.goals.filter((g) => g.status !== 'achieved');
    if (active.length === 0) return { count: 0, avgProgress: 0 };
    const totalPct = active.reduce(
      (sum, g) => sum + getGoalComputedProgress(g, state.projects).percent,
      0
    );
    return {
      count: active.length,
      avgProgress: Math.round(totalPct / active.length),
    };
  }, [state.goals, state.projects]);

  const completedWizardSteps = useMemo(() => {
    const wr = state.weeklyReview;
    return [
      wr.step1InboxZero,
      wr.step2PendingTasks,
      wr.step3AuditProjects,
      wr.step4NextWeekPlan,
    ].filter(Boolean).length;
  }, [state.weeklyReview]);

  const handleAddNextWeekPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextWeekTitle.trim()) return;
    addTask({
      title: nextWeekTitle.trim(),
      pillar: nextWeekPillar,
      durationMinutes: 45,
      plannedDay: null,
      impact: 'high',
      effort: 'medium',
      isTodayTop3: false,
    });
    setNextWeekTitle('');
  };

  const WIZARD_STEPS = [
    {
      num: 1,
      key: 'step1InboxZero' as const,
      title: 'Zerar a Inbox',
      subtitle: 'Processe cada captura rápida para liberar sua mente',
    },
    {
      num: 2,
      key: 'step2PendingTasks' as const,
      title: 'Revisar pendências',
      subtitle: 'Reagende, promova para hoje ou arquive o que perdeu prioridade',
    },
    {
      num: 3,
      key: 'step3AuditProjects' as const,
      title: 'Auditar Projetos',
      subtitle: 'Atualize o progresso e confirme o Próximo Passo Concreto',
    },
    {
      num: 4,
      key: 'step4NextWeekPlan' as const,
      title: 'Próxima semana',
      subtitle: 'Registre os compromissos-chave da próxima semana',
    },
  ];

  const currentStepMeta = WIZARD_STEPS[wizardStep - 1];

  return (
    <div className="space-y-5">
      {/* Executive Report Export Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-foreground">
            Revisão Executiva & Evolução
          </p>
          <p className="text-[11px] text-muted-foreground">
            Consolide suas entregas da semana ou mês em Markdown ou PDF
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReportModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors whitespace-nowrap min-h-[36px]"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Exportar Relatório</span>
        </button>
      </div>

      {/* Row 0: Painel Leve de Métricas e Balanço de Pilares */}
      <BalanceMetricsPanel />

      {/* Row 1: Quick Inbox Triage + Weekly Review Wizard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Section 1: Caixa de Entrada (Triagem Rápida) */}
        <section
          aria-labelledby="inbox-heading"
          className={`lg:col-span-5 ${SURFACE_CARD} p-4 sm:p-5`}
        >
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <InboxIcon className="h-4 w-4 text-primary" />
              <h1
                id="inbox-heading"
                className="text-base font-semibold tracking-tight text-foreground"
              >
                Caixa de Entrada
              </h1>
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {state.inbox.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('notes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Anotações</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {state.inbox.length === 0 ? (
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="w-full rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center hover:border-primary/50 transition-colors"
            >
              <CheckCircle2 className="h-6 w-6 text-success mx-auto mb-2" />
              <p className="text-sm font-semibold text-foreground">Inbox zerada!</p>
              <p className="text-xs text-muted-foreground mt-1">
                Clique aqui ou pressione N / ⌘K para capturar uma nova ideia.
              </p>
            </button>
          ) : (
            <div className="space-y-2.5">
              {state.inbox.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-secondary/55 p-3.5 space-y-2.5 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    {item.pillar && <PillarSideBar pillar={item.pillar} />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground leading-snug">
                        {item.text}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        {item.pillar ? (
                          <PillarBadge pillar={item.pillar} compact />
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Sem categoria</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 1-Tap Triage Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-border">
                    <button
                      type="button"
                      onClick={() => convertInboxToTask(item.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-md bg-card border border-border px-2 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-primary" />
                      <span>Tarefa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => convertInboxToProject(item.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-md bg-card border border-border px-2 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
                    >
                      <FolderPlus className="h-3.5 w-3.5 text-primary" />
                      <span>Projeto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => convertInboxToNote(item.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-md bg-card border border-border px-2 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span>Nota</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteInboxItem(item.id)}
                      aria-label="Descartar item da inbox"
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Wizard de Revisão Semanal */}
        <section
          aria-labelledby="wizard-heading"
          className={`lg:col-span-7 ${SURFACE_CARD} p-4 sm:p-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="wizard-heading"
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  Revisão Semanal Guiada
                </h2>
                <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                  {completedWizardSteps}/4
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Ritual de 10 minutos para descomprimir e recalibrar a semana
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetWeeklyReview();
                setWizardStep(1);
                showToast('Checklist da revisão reiniciado.');
              }}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>

          {/* 4-Step Indicator Tabs */}
          <div className="grid grid-cols-4 gap-1.5 mb-4">
            {WIZARD_STEPS.map((s) => {
              const isDone = state.weeklyReview[s.key];
              const isActive = wizardStep === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setWizardStep(s.num)}
                  className={`rounded-xl border p-2.5 text-left transition-colors ${
                    isActive
                      ? 'border-primary/50 bg-[var(--primary-soft)]'
                      : isDone
                        ? 'border-success/35 bg-success-soft'
                        : 'border-border bg-secondary/55 hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        isActive ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      Passo {s.num}
                    </span>
                    {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                  </div>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground truncate">
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Wizard Step Body */}
          <div className="rounded-xl border border-border bg-secondary/60 p-4 space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Passo {currentStepMeta.num}: {currentStepMeta.title}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">{currentStepMeta.subtitle}</p>
            </div>

            {wizardStep === 1 && (
              <div className="space-y-2.5">
                {state.inbox.length === 0 ? (
                  <p className="text-xs font-medium text-success">
                    Sua Caixa de Entrada está limpa (0 itens pendentes). Pronto para avançar!
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Você ainda tem{' '}
                    <strong className="text-foreground tabular-nums">{state.inbox.length}</strong>{' '}
                    {state.inbox.length === 1 ? 'item' : 'itens'} na Caixa de Entrada ao lado.
                    Converta cada item em Tarefa, Projeto, Nota ou descarte.
                  </p>
                )}
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {pendingTasks.length === 0 ? (
                  <p className="text-xs font-medium text-success">
                    Nenhuma tarefa pendente acumulada.
                  </p>
                ) : (
                  pendingTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-foreground truncate">{task.title}</p>
                        <div className="mt-1">
                          <PillarBadge pillar={task.pillar} compact />
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!task.isTodayTop3 && (
                          <button
                            type="button"
                            onClick={() => promoteTaskToToday(task.id)}
                            title="Promover para Top 3 de Hoje"
                            className="flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            <span>Hoje</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => archiveTask(task.id)}
                          title="Arquivar tarefa"
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-2.5">
                {focusProjects.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhum projeto na coluna Em Foco. Ative até 3 na aba Projetos.
                  </p>
                ) : (
                  focusProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="rounded-lg border border-border bg-card p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {proj.title}
                        </span>
                        <span className="text-xs font-semibold text-primary tabular-nums">
                          {proj.progress}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={proj.progress}
                        onChange={(e) =>
                          updateProject(proj.id, { progress: Number(e.target.value) })
                        }
                        aria-label={`Progresso de ${proj.title}`}
                        className="w-full accent-[var(--primary)] cursor-pointer"
                      />
                      <div>
                        <FieldLabel>Próximo Passo Concreto</FieldLabel>
                        <TactileInput
                          type="text"
                          value={proj.nextAction}
                          onChange={(e) =>
                            updateProject(proj.id, { nextAction: e.target.value })
                          }
                          className="py-2 text-xs"
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {wizardStep === 4 && (
              <form onSubmit={handleAddNextWeekPriority} className="space-y-3">
                <TactileInput
                  type="text"
                  value={nextWeekTitle}
                  onChange={(e) => setNextWeekTitle(e.target.value)}
                  placeholder="Nova prioridade-chave para a próxima semana..."
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PillarSelector
                    value={nextWeekPillar}
                    onChange={(p) => {
                      if (p) setNextWeekPillar(p);
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!nextWeekTitle.trim()}
                    className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-xs hover:opacity-90 disabled:opacity-40 transition-opacity"
                  >
                    + Adicionar
                  </button>
                </div>
              </form>
            )}

            {/* Wizard Step Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() =>
                  updateWeeklyReview({
                    [currentStepMeta.key]: !state.weeklyReview[currentStepMeta.key],
                  })
                }
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all duration-150 ${
                  state.weeklyReview[currentStepMeta.key]
                    ? 'bg-success-soft text-success border border-success/35'
                    : 'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {state.weeklyReview[currentStepMeta.key]
                    ? 'Etapa concluída'
                    : 'Marcar etapa concluída'}
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={wizardStep === 1}
                  onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-accent disabled:opacity-30 transition-colors"
                  aria-label="Passo anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={wizardStep === 4}
                  onClick={() => setWizardStep((s) => Math.min(4, s + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-accent disabled:opacity-30 transition-colors"
                  aria-label="Próximo passo"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Life OS Modules Pulse + Data Portability & Theme Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pulso de Hábitos, Rotinas & Visão */}
        <section
          aria-labelledby="lifeos-pulse-heading"
          className={`lg:col-span-7 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="lifeos-pulse-heading"
                className="text-base font-semibold tracking-tight text-foreground"
              >
                Pulso do Life OS
              </h2>
              <p className="text-xs text-muted-foreground">
                Resumo rápido de hábitos de hoje, fluxos de rotina e horizonte estratégico
              </p>
            </div>
          </div>

          {/* Quick Module Summary Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('habits')}
              className="rounded-xl border border-border bg-secondary/70 p-3 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Hábitos</span>
                <Flame className="h-3.5 w-3.5 text-warning" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
                {todayHabits.filter((h) => h.completedDates.includes(todayKey)).length}/
                {todayHabits.length}
              </p>
              <p className="text-[11px] text-muted-foreground">concluídos hoje</p>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('routines')}
              className="rounded-xl border border-border bg-secondary/70 p-3 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Rotinas</span>
                <ListChecks className="h-3.5 w-3.5 text-primary" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
                {state.routineFlows.length}
              </p>
              <p className="text-[11px] text-muted-foreground">fluxos configurados</p>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('goals')}
              className="rounded-xl border border-border bg-secondary/70 p-3 text-left hover:bg-accent/50 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Metas Ativas</span>
                <Target className="h-3.5 w-3.5 text-success" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
                {activeGoalsSummary.avgProgress}%
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                média de {activeGoalsSummary.count}{' '}
                {activeGoalsSummary.count === 1 ? 'meta' : 'metas'}
              </p>
            </button>
          </div>

          {/* Today's Habits Quick Check-In */}
          <div className="space-y-2 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-muted-foreground">
                Check-in Rápido de Hábitos (Hoje)
              </h3>
              <button
                type="button"
                onClick={() => navigateTo('habits')}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Gerenciar Hábitos</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayHabits.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Nenhum hábito programado para hoje.
              </p>
            ) : (
              <div className="space-y-1.5">
                {todayHabits.map((habit) => {
                  const done = habit.completedDates.includes(todayKey);
                  const streak = getHabitCurrentStreak(habit, todayKey);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, todayKey)}
                      className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        done
                          ? 'border-border/70 bg-secondary/35'
                          : 'border-border bg-secondary/60 hover:bg-accent/40'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          done
                            ? 'bg-success border-success text-[#050507]'
                            : 'border-input bg-card'
                        }`}
                      >
                        {done && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 text-xs sm:text-sm font-medium truncate ${
                          done ? 'line-through text-muted-foreground' : 'text-foreground'
                        }`}
                      >
                        {habit.title}
                      </span>
                      <PillarBadge pillar={habit.pillarId} compact />
                      {streak > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-warning tabular-nums shrink-0">
                          🔥 {streak}d
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => navigateTo('year')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-primary" />
              <span>Abrir Seu Ano</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('routines')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors"
            >
              <ListChecks className="h-3.5 w-3.5 text-primary" />
              <span>Rotinas de Fluxo</span>
            </button>
          </div>
        </section>

        {/* System, Profile & Quick Export Hub */}
        <section
          aria-labelledby="settings-heading"
          className={`lg:col-span-5 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary" />
            <h2
              id="settings-heading"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              Portabilidade & Sistema
            </h2>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Exporte um backup rápido ao concluir sua revisão semanal ou acesse as páginas dedicadas
            de Perfil e Configurações do cockpit.
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={exportBackupJson}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors min-h-[40px]"
            >
              <span className="inline-flex items-center gap-2">
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>Exportar Backup (.json)</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => setIcsExportOpen(true)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-primary/35 bg-[var(--primary-soft)]/60 px-3.5 py-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors min-h-[40px]"
            >
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5" />
                <span>Exportar para Google Calendar (.ics)</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="pt-3 border-t border-border space-y-2">
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/50 hover:bg-accent/50 p-3 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card border border-border text-primary shrink-0">
                  <Settings className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">Abrir Configurações</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Tema, pilares, capacidade, notificações, nuvem e reset
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/50 hover:bg-accent/50 p-3 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card border border-border text-primary shrink-0">
                  <User className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">Meu Perfil</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Identidade, avatar, mantra e estatísticas acumuladas
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>
          </div>
        </section>
      </div>

      {/* Weekly / Monthly Report Export Modal */}
      <ReportExportModal open={reportModalOpen} onClose={() => setReportModalOpen(false)} />
    </div>
  );
};
