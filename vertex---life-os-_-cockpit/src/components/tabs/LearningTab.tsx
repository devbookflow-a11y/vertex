import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  Plus,
  ExternalLink,
  Link2,
  ArrowUpRight,
  Edit3,
  Footprints,
  BookOpen,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  LEARNING_STATUS_LABELS,
  LEARNING_TYPE_LABELS,
  LearningItem,
  LearningItemType,
  LearningStatus,
  PillarId,
  formatSafeUrl,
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

type StatusFilter = 'all' | LearningStatus;
type TypeFilter = 'all' | LearningItemType;

const LEARNING_TYPES: LearningItemType[] = [
  'course',
  'paper_article',
  'skill_practice',
  'other',
];

const LEARNING_STATUSES: LearningStatus[] = ['in_progress', 'queue', 'completed'];

export const LearningTab: React.FC = () => {
  const {
    state,
    updateSettings,
    addLearningItem,
    updateLearningItem,
    deleteLearningItem,
    promoteLearningNextActionToToday,
    showToast,
  } = usePlanner();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  // Global Reading App URL Sheet
  const [readingLinkOpen, setReadingLinkOpen] = useState(false);
  const [readingUrlDraft, setReadingUrlDraft] = useState(state.settings.readingAppUrl ?? '');

  // Create / Edit Learning Item Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LearningItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<LearningItemType>('paper_article');
  const [formPillar, setFormPillar] = useState<PillarId>('academic');
  const [formStatus, setFormStatus] = useState<LearningStatus>('in_progress');
  const [formProgress, setFormProgress] = useState<number>(0);
  const [formNextAction, setFormNextAction] = useState('');
  const [formUrl, setFormUrl] = useState('');

  const safeReadingAppUrl = formatSafeUrl(state.settings.readingAppUrl);

  const counts = useMemo(
    () => ({
      all: state.learningItems.length,
      in_progress: state.learningItems.filter((i) => i.status === 'in_progress').length,
      queue: state.learningItems.filter((i) => i.status === 'queue').length,
      completed: state.learningItems.filter((i) => i.status === 'completed').length,
    }),
    [state.learningItems]
  );

  const filteredItems = useMemo(() => {
    return state.learningItems.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      return true;
    });
  }, [state.learningItems, statusFilter, typeFilter]);

  const openCreateSheet = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormType('paper_article');
    setFormPillar('academic');
    setFormStatus('in_progress');
    setFormProgress(0);
    setFormNextAction('');
    setFormUrl('');
    setSheetOpen(true);
  };

  const openEditSheet = (item: LearningItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormType(item.type);
    setFormPillar(item.pillarId);
    setFormStatus(item.status);
    setFormProgress(item.progressPercent);
    setFormNextAction(item.nextAction);
    setFormUrl(item.externalUrl ?? '');
    setSheetOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    if (editingItem) {
      updateLearningItem(editingItem.id, {
        title: formTitle.trim(),
        type: formType,
        pillarId: formPillar,
        status: formStatus,
        progressPercent: formProgress,
        nextAction: formNextAction.trim(),
        externalUrl: formUrl.trim() || undefined,
      });
      showToast('Estudo atualizado.', 'success');
    } else {
      addLearningItem({
        title: formTitle.trim(),
        type: formType,
        pillarId: formPillar,
        status: formStatus,
        progressPercent: formProgress,
        nextAction: formNextAction.trim(),
        externalUrl: formUrl.trim() || undefined,
      });
    }
    setSheetOpen(false);
  };

  const handleSaveReadingUrl = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ readingAppUrl: readingUrlDraft.trim() });
    showToast(
      readingUrlDraft.trim()
        ? 'Atalho de app de leitura salvo!'
        : 'Atalho de app de leitura removido.',
      'success'
    );
    setReadingLinkOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header + Global Reading App Link + Filters */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <GraduationCap className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Aprendizado & Estudos
              </h1>
              <p className="text-xs text-muted-foreground">
                Cursos, artigos científicos e habilidades em evolução com atalho direto para o Top 3
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {safeReadingAppUrl ? (
              <div className="flex items-center gap-1">
                <a
                  href={safeReadingAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors min-h-[36px] whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  <span>App de Leitura</span>
                  <ExternalLink className="h-3 w-3 text-muted-foreground" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setReadingUrlDraft(state.settings.readingAppUrl ?? '');
                    setReadingLinkOpen(true);
                  }}
                  aria-label="Editar link do app de leitura"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                >
                  <Link2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setReadingUrlDraft(state.settings.readingAppUrl ?? '');
                  setReadingLinkOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Link2 className="h-3.5 w-3.5 text-primary" />
                <span>App de Leitura</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCreateSheet}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Estudo</span>
            </button>
          </div>
        </div>

        {/* Status Segmented Control + Type Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60 w-full sm:w-auto overflow-x-auto">
            {(
              [
                { id: 'all', label: `Todos (${counts.all})` },
                { id: 'in_progress', label: `Em Andamento (${counts.in_progress})` },
                { id: 'queue', label: `Na Fila (${counts.queue})` },
                { id: 'completed', label: `Concluídos (${counts.completed})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`flex-1 sm:flex-initial rounded-md px-2.5 py-1.5 text-xs font-medium tabular-nums whitespace-nowrap transition-all ${
                  statusFilter === tab.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                typeFilter === 'all'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              Todos os tipos
            </button>
            {LEARNING_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                  typeFilter === type
                    ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {LEARNING_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Learning Cards Grid */}
      {filteredItems.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
          <GraduationCap className="h-7 w-7 text-muted-foreground/60 mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            Nenhum item de aprendizado encontrado neste filtro
          </p>
          <p className="text-xs text-muted-foreground">
            Cadastre cursos, artigos científicos ou habilidades práticas para acompanhar o avanço.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredItems.map((item) => {
            const safeUrl = formatSafeUrl(item.externalUrl);
            const statusStyle =
              item.status === 'completed'
                ? 'bg-success-soft text-success border border-success/30'
                : item.status === 'in_progress'
                  ? 'bg-[var(--primary-soft)] text-primary border border-primary/25'
                  : 'bg-secondary text-muted-foreground border border-border';

            return (
              <article key={item.id} className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
                {/* Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <PillarSideBar pillar={item.pillarId} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PillarBadge pillar={item.pillarId} compact />
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {LEARNING_TYPE_LABELS[item.type]}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${statusStyle}`}
                        >
                          {LEARNING_STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-base font-semibold tracking-tight text-foreground leading-snug">
                        {item.title}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir material de ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditSheet(item)}
                      aria-label={`Editar ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar + Interactive Slider + Quick +10% */}
                <div className="rounded-xl border border-border bg-secondary/65 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Progresso atual
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          item.progressPercent >= 100 ? 'text-success' : 'text-foreground'
                        }`}
                      >
                        {item.progressPercent}%
                      </span>
                      {item.progressPercent < 100 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateLearningItem(item.id, {
                              progressPercent: Math.min(100, item.progressPercent + 10),
                            })
                          }
                          className="rounded-lg bg-card border border-border px-2 py-0.5 text-[11px] font-semibold text-primary hover:border-primary/50 hover:bg-[var(--primary-soft)] transition-colors tabular-nums"
                        >
                          +10%
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.progressPercent >= 100 ? 'bg-success' : 'obsidian-progress-fill'
                      }`}
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={item.progressPercent}
                    onChange={(e) =>
                      updateLearningItem(item.id, { progressPercent: Number(e.target.value) })
                    }
                    aria-label={`Progresso de ${item.title}`}
                    className="w-full accent-[var(--primary)] cursor-pointer"
                  />
                </div>

                {/* Next Action + 1-Tap Send to Today Top 3 */}
                <div className="rounded-xl border border-border bg-secondary/50 p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <Footprints className="h-3.5 w-3.5 text-primary" />
                    <span>Próximo Passo</span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-foreground leading-snug">
                    {item.nextAction.trim() || 'Defina o próximo passo concreto ao editar este estudo.'}
                  </p>
                  {item.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => promoteLearningNextActionToToday(item.id)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-soft)] text-primary border border-primary/20 hover:bg-primary hover:text-primary-foreground py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[36px]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      <span>Enviar para Top 3 de Hoje</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Learning Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingItem ? 'Editar Estudo' : 'Novo Item de Aprendizado'}
        subtitle="Cursos, leituras acadêmicas ou prática deliberada de habilidades"
        footer={
          <>
            {editingItem && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteLearningItem(editingItem.id);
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
              form="learning-item-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all shrink-0"
            >
              {editingItem ? 'Salvar Alterações' : 'Adicionar Estudo'}
            </button>
          </>
        }
      >
        <form id="learning-item-form" onSubmit={handleSaveItem} className="space-y-4">
          <div>
            <FieldLabel htmlFor="learning-title-input" required>
              Título
            </FieldLabel>
            <TactileInput
              id="learning-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Artigos Doutorado, Curso React, Escalas Guitarra..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Tipo</FieldLabel>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as LearningItemType)}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              >
                {LEARNING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LEARNING_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as LearningStatus)}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              >
                {LEARNING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {LEARNING_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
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

          <div>
            <FieldLabel
              rightSlot={
                <span className="text-xs font-semibold text-primary tabular-nums">
                  {formProgress}%
                </span>
              }
            >
              Progresso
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
            <FieldLabel htmlFor="learning-next-action">Próximo Passo Concreto</FieldLabel>
            <TactileInput
              id="learning-next-action"
              type="text"
              value={formNextAction}
              onChange={(e) => setFormNextAction(e.target.value)}
              placeholder="Ex.: Fichar páginas 12–25 ou Assistir Módulo 3"
            />
          </div>

          <div>
            <FieldLabel>Link do Material / Curso / PDF (Opcional)</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="https://scholar.google.com/... ou plataforma do curso"
            />
          </div>

        </form>
      </ResponsiveSheet>

      {/* Global External Reading App Link Sheet */}
      <ResponsiveSheet
        open={readingLinkOpen}
        onClose={() => setReadingLinkOpen(false)}
        title="Atalho para App de Leitura"
        subtitle="Conecte seu app dedicado de leitura ou biblioteca (Kindle, Zotero, Readwise, Notion)"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {state.settings.readingAppUrl && (
              <button
                type="button"
                onClick={() => {
                  updateSettings({ readingAppUrl: '' });
                  setReadingUrlDraft('');
                  setReadingLinkOpen(false);
                  showToast('Atalho removido.');
                }}
                className="mr-auto rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors shrink-0"
              >
                Remover
              </button>
            )}
            <button
              type="button"
              onClick={() => setReadingLinkOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="learning-reading-link-form"
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover shrink-0"
            >
              Salvar Atalho
            </button>
          </>
        }
      >
        <form id="learning-reading-link-form" onSubmit={handleSaveReadingUrl} className="space-y-4">
          <div>
            <FieldLabel>URL do Aplicativo Externo</FieldLabel>
            <DeepLinkInput
              value={readingUrlDraft}
              onChange={setReadingUrlDraft}
              placeholder="https://read.amazon.com ou zotero.org"
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
