import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Plus,
  Check,
  Pencil,
  Sparkles,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PillarId,
  QUARTER_META,
  YearMilestone,
  formatDateKeyShortPT,
  getCurrentQuarter,
  getGoalComputedProgress,
  getQuarterFromDateKey,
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
import { ConsistencyHeatmap } from '../ConsistencyHeatmap';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

type QuarterKey = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export const YourYearTab: React.FC = () => {
  const {
    state,
    addYearMilestone,
    updateYearMilestone,
    deleteYearMilestone,
    updateYearReflection,
    navigateTo,
  } = usePlanner();

  const currentYear = new Date().getFullYear();
  const currentQuarter = getCurrentQuarter();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [reflectionQuarter, setReflectionQuarter] = useState<QuarterKey>(currentQuarter);

  // Milestone Create / Edit Sheet
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<YearMilestone | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(getTodayDateKey());
  const [formPillar, setFormPillar] = useState<PillarId>('focus');
  const [formNotes, setFormNotes] = useState('');

  const reflection = state.yearReflections[selectedYear] ?? {
    year: selectedYear,
    themeWord: '',
    statement: '',
    quarterNotes: { Q1: '', Q2: '', Q3: '', Q4: '' },
  };

  const goalsForYear = useMemo(
    () => state.goals.filter((g) => g.year === selectedYear),
    [state.goals, selectedYear]
  );

  const milestonesForYear = useMemo(
    () =>
      state.yearMilestones
        .filter((m) => m.date.startsWith(`${selectedYear}-`))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.yearMilestones, selectedYear]
  );

  // Combined vertical timeline of YearMilestones + Goals with targetDate
  const timelineEntries = useMemo(() => {
    const entries: {
      id: string;
      kind: 'milestone' | 'goal';
      date: string;
      title: string;
      pillarId: PillarId;
      notes?: string;
      done: boolean;
      rawMilestone?: YearMilestone;
    }[] = [
      ...milestonesForYear.map((m) => ({
        id: m.id,
        kind: 'milestone' as const,
        date: m.date,
        title: m.title,
        pillarId: m.pillarId,
        notes: m.notes,
        done: Boolean(m.done),
        rawMilestone: m,
      })),
      ...goalsForYear
        .filter((g) => Boolean(g.targetDate))
        .map((g) => ({
          id: `goal_tl_${g.id}`,
          kind: 'goal' as const,
          date: g.targetDate!,
          title: g.title,
          pillarId: g.pillarId,
          notes: `Prazo de Meta (${g.quarter === 'YEAR' ? 'Anual' : g.quarter})`,
          done: g.status === 'achieved',
        })),
    ];

    return entries.sort((a, b) => a.date.localeCompare(b.date));
  }, [milestonesForYear, goalsForYear]);

  const quarterlyCards = QUARTER_META.filter((q) => q.id !== 'YEAR') as {
    id: QuarterKey;
    title: string;
    shortLabel: string;
    monthsLabel: string;
  }[];

  const openCreateMilestone = () => {
    setEditingMilestone(null);
    setFormTitle('');
    setFormDate(
      selectedYear === currentYear ? getTodayDateKey() : `${selectedYear}-01-15`
    );
    setFormPillar('focus');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditMilestone = (ms: YearMilestone) => {
    setEditingMilestone(ms);
    setFormTitle(ms.title);
    setFormDate(ms.date);
    setFormPillar(ms.pillarId);
    setFormNotes(ms.notes ?? '');
    setModalOpen(true);
  };

  const handleSaveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDate) return;
    if (editingMilestone) {
      updateYearMilestone(editingMilestone.id, {
        title: formTitle.trim(),
        date: formDate,
        pillarId: formPillar,
        notes: formNotes.trim() || undefined,
      });
    } else {
      addYearMilestone({
        title: formTitle.trim(),
        date: formDate,
        pillarId: formPillar,
        notes: formNotes.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar with Year Selector (< 2026 >) */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              aria-label="Ano anterior"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-accent/60 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h1 className="min-w-[72px] text-center text-lg font-semibold tracking-tight text-foreground tabular-nums">
              {selectedYear}
            </h1>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              aria-label="Próximo ano"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-accent/60 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="hidden sm:block">
            <p className="text-xs font-medium text-foreground">Painel Macro do Ano</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {goalsForYear.length} metas · {timelineEntries.length} datas-chave integradas ao calendário
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('goals')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors min-h-[36px] whitespace-nowrap"
          >
            <Flag className="h-3.5 w-3.5 text-primary" />
            <span>Gerenciar Metas</span>
          </button>
          <button
            type="button"
            onClick={openCreateMilestone}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Marco</span>
          </button>
        </div>
      </section>

      {/* Annual Consistency Heatmap (GitHub-style Contributions) */}
      <ConsistencyHeatmap year={selectedYear} />

      {/* Bento Row 1: Reflexão & Tema do Ano + Linha do Tempo de Marcos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Tema do Ano & Reflexões Trimestrais */}
        <section className={`lg:col-span-5 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                Tema & Reflexão de {selectedYear}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Palavra central e aprendizados salvos automaticamente
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <FieldLabel htmlFor="year-theme-word">Palavra / Foco Central do Ano</FieldLabel>
              <TactileInput
                id="year-theme-word"
                type="text"
                value={reflection.themeWord}
                onChange={(e) =>
                  updateYearReflection(selectedYear, { themeWord: e.target.value })
                }
                placeholder="Ex.: Consistência, Acabamento, Expansão..."
                className="font-semibold"
              />
            </div>

            <div>
              <FieldLabel htmlFor="year-statement">Intenção Principal</FieldLabel>
              <textarea
                id="year-statement"
                rows={3}
                value={reflection.statement}
                onChange={(e) =>
                  updateYearReflection(selectedYear, { statement: e.target.value })
                }
                placeholder="Qual direção guia suas decisões este ano?"
                className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 resize-none"
              />
            </div>

            <div className="pt-2 border-t border-border space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Aprendizados por Trimestre
                </span>
                <div className="inline-flex items-center gap-0.5 rounded-md bg-muted p-0.5 border border-border/60">
                  {(['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setReflectionQuarter(q)}
                      className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        reflectionQuarter === q
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                value={reflection.quarterNotes[reflectionQuarter] ?? ''}
                onChange={(e) =>
                  updateYearReflection(selectedYear, {
                    quarterNotes: {
                      ...reflection.quarterNotes,
                      [reflectionQuarter]: e.target.value,
                    },
                  })
                }
                placeholder={`Registre aprendizados, ajustes e vitórias de ${reflectionQuarter} ${selectedYear}...`}
                className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 resize-none"
              />
            </div>
          </div>
        </section>

        {/* Marcos & Datas-Chave do Ano (Vertical Timeline) */}
        <section className={`lg:col-span-7 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning shrink-0">
                <Calendar className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                  Marcos & Datas-Chave de {selectedYear}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Editais, fechamentos, lançamentos e pausas — sincronizados com a Visão Mensal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('planning', 'month')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              <span>Ver Calendário</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {timelineEntries.length === 0 ? (
            <button
              type="button"
              onClick={openCreateMilestone}
              className="w-full rounded-xl border border-dashed border-border bg-muted/30 p-7 text-center hover:border-primary/50 transition-colors"
            >
              <Compass className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
              <p className="text-xs font-semibold text-foreground">
                Nenhum marco registrado em {selectedYear}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                Adicione datas críticas como editais, viagens ou fechamentos de semestre.
              </p>
            </button>
          ) : (
            <div className="relative pl-5 space-y-3 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-border">
              {timelineEntries.map((entry) => (
                <div key={entry.id} className="relative">
                  <span
                    className={`absolute -left-5 top-3.5 h-3.5 w-3.5 rounded-full border-2 border-card ${
                      entry.done ? 'bg-success' : 'bg-primary'
                    }`}
                    aria-hidden="true"
                  />

                  <div
                    className={`flex items-start gap-3 rounded-xl border border-border p-3 transition-colors ${
                      entry.done ? 'bg-secondary/40 opacity-70' : 'bg-secondary/55 hover:bg-accent/40'
                    }`}
                  >
                    <PillarSideBar pillar={entry.pillarId} />

                    {entry.kind === 'milestone' && entry.rawMilestone ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateYearMilestone(entry.rawMilestone!.id, {
                            done: !entry.rawMilestone!.done,
                          })
                        }
                        aria-label={`Marcar marco ${entry.title}`}
                        className="mt-0.5 flex h-5 w-5 items-center justify-center rounded border-2 shrink-0 transition-colors border-input bg-card"
                      >
                        {entry.done && (
                          <span className="flex h-full w-full items-center justify-center bg-success text-[#050507] rounded-sm">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded bg-warning-soft text-warning shrink-0">
                        <Flag className="h-3 w-3" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-semibold text-primary tabular-nums">
                          {formatDateKeyShortPT(entry.date)}
                        </span>
                        <PillarBadge pillar={entry.pillarId} compact />
                        <span className="text-muted-foreground">
                          · {getQuarterFromDateKey(entry.date)}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-sm font-medium leading-snug ${
                          entry.done ? 'line-through text-muted-foreground' : 'text-foreground'
                        }`}
                      >
                        {entry.title}
                      </p>
                      {entry.notes && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{entry.notes}</p>
                      )}
                    </div>

                    {entry.kind === 'milestone' && entry.rawMilestone && (
                      <button
                        type="button"
                        onClick={() => openEditMilestone(entry.rawMilestone!)}
                        aria-label={`Editar marco ${entry.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bento Row 2: Visão Trimestral (Q1 - Q4) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
              Visão Trimestral ({selectedYear})
            </h2>
            <p className="text-xs text-muted-foreground">
              Metas e marcos distribuídos ao longo dos quatro trimestres
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('goals')}
            className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
          >
            Abrir Metas →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quarterlyCards.map((q) => {
            const isCurrent = selectedYear === currentYear && q.id === currentQuarter;
            const qGoals = goalsForYear.filter((g) => g.quarter === q.id);
            const qMilestones = milestonesForYear.filter(
              (m) => getQuarterFromDateKey(m.date) === q.id
            );

            return (
              <article
                key={q.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  isCurrent
                    ? 'border-primary/40 bg-[var(--primary-soft)]/35'
                    : 'border-border bg-card'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{q.title}</h3>
                    {isCurrent && (
                      <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                        Atual
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {qGoals.length} {qGoals.length === 1 ? 'meta' : 'metas'} · {qMilestones.length}{' '}
                    {qMilestones.length === 1 ? 'marco' : 'marcos'}
                  </span>
                </div>

                {qGoals.length === 0 && qMilestones.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-background/60 p-4 text-center text-xs text-muted-foreground">
                    Nenhuma meta ou marco alocado em {q.shortLabel}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {qGoals.map((goal) => {
                      const progress = getGoalComputedProgress(goal, state.projects);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => navigateTo('goals')}
                          className="w-full rounded-lg border border-border bg-background p-3 text-left hover:border-primary/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <PillarBadge pillar={goal.pillarId} compact />
                            <span className="text-xs font-semibold text-primary tabular-nums">
                              {progress.percent}%
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm font-medium text-foreground leading-snug">
                            {goal.title}
                          </p>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                progress.percent >= 100 ? 'bg-success' : 'obsidian-progress-fill'
                              }`}
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}

                    {qMilestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-secondary/55 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Flag className="h-3.5 w-3.5 text-warning shrink-0" />
                          <span className="truncate font-medium text-foreground">{ms.title}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {formatDateKeyShortPT(ms.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Create / Edit Year Milestone Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMilestone ? 'Editar Marco do Ano' : 'Novo Marco / Data-Chave'}
        subtitle="Marcos cadastrados aqui aparecem automaticamente no Calendário Mensal"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingMilestone && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteYearMilestone(editingMilestone.id);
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
              form="year-milestone-form"
              disabled={!formTitle.trim() || !formDate}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingMilestone ? 'Salvar Alterações' : 'Adicionar Marco'}
            </button>
          </>
        }
      >
        <form id="year-milestone-form" onSubmit={handleSaveMilestone} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ym-title-input" required>
              Título do marco
            </FieldLabel>
            <TactileInput
              id="ym-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Fechamento de bimestre, Edital, Viagem..."
            />
          </div>

          <div>
            <FieldLabel htmlFor="ym-date-input" required>
              Data
            </FieldLabel>
            <TactileInput
              id="ym-date-input"
              type="date"
              required
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              className="tabular-nums"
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

          <div>
            <FieldLabel htmlFor="ym-notes-input">Observações (Opcional)</FieldLabel>
            <TactileInput
              id="ym-notes-input"
              type="text"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Detalhes ou pré-requisitos importantes..."
            />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
