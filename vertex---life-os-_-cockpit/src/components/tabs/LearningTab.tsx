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
  getResolvedPillarMeta,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

type StatusFilter = 'all' | LearningStatus;
type TypeFilter = 'all' | LearningItemType;

const LEARNING_TYPES: LearningItemType[] = [
  'course',
  'paper_article',
  'skill_practice',
  'other',
];

const LEARNING_STATUSES: LearningStatus[] = ['in_progress', 'queue', 'completed'];

function getStatusDotColor(status: LearningStatus): string {
  if (status === 'completed') return 'var(--lime)';
  if (status === 'in_progress') return 'var(--accent)';
  return 'var(--text-muted)';
}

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

  const metrics = useMemo(() => {
    const items = state.learningItems;
    const all = items.length;
    const in_progress = items.filter((i) => i.status === 'in_progress').length;
    const queue = items.filter((i) => i.status === 'queue').length;
    const completed = items.filter((i) => i.status === 'completed').length;
    const avgProgress =
      all > 0
        ? Math.round(items.reduce((sum, item) => sum + item.progressPercent, 0) / all)
        : 0;
    return { all, in_progress, queue, completed, avgProgress };
  }, [state.learningItems]);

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
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            APRENDIZADO & ESTUDOS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-tight">
            Aprendizado
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Cursos, artigos científicos e habilidades em evolução com atalho direto para o Top 3.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {safeReadingAppUrl ? (
            <div className="inline-flex items-center gap-1">
              <a
                href={safeReadingAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3.5 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span>App de Leitura</span>
                <ExternalLink className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setReadingUrlDraft(state.settings.readingAppUrl ?? '');
                  setReadingLinkOpen(true);
                }}
                aria-label="Editar link do app de leitura"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
            >
              <Link2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span>App de Leitura</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateSheet}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Novo Estudo</span>
          </button>
        </div>
      </header>

      {/* Top KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Em Andamento
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {metrics.in_progress}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            de {metrics.all} {metrics.all === 1 ? 'item' : 'itens'}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Concluídos
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--lime)' }}
              aria-hidden="true"
            />
          </div>
          <p
            className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
            style={{ color: metrics.completed > 0 ? 'var(--lime)' : 'var(--text-main)' }}
          >
            {metrics.completed}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">trilhas finalizadas</p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Progresso Médio
          </span>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {metrics.avgProgress}%
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${metrics.avgProgress}%`,
                backgroundColor:
                  metrics.avgProgress >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Na Fila
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--text-muted)' }}
              aria-hidden="true"
            />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {metrics.queue}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">próximos estudos</p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bento rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Todos', count: metrics.all },
              { id: 'in_progress', label: 'Em Andamento', count: metrics.in_progress },
              { id: 'queue', label: 'Na Fila', count: metrics.queue },
              { id: 'completed', label: 'Concluídos', count: metrics.completed },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                    : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                }`}
              >
                {tab.id !== 'all' && (
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: getStatusDotColor(tab.id) }}
                    aria-hidden="true"
                  />
                )}
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-[var(--card-border)]">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
              typeFilter === 'all'
                ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]'
                : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
            }`}
          >
            Todos os tipos
          </button>
          {LEARNING_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                typeFilter === type
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                  : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
              }`}
            >
              {LEARNING_TYPE_LABELS[type]}
            </button>
          ))}
        </div>
      </section>

      {/* Learning Cards Grid */}
      {filteredItems.length === 0 ? (
        <section className="bento rounded-2xl p-10 text-center space-y-3">
          <GraduationCap className="h-7 w-7 text-[var(--text-muted)] opacity-60 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
            Nenhum item de aprendizado encontrado neste filtro
          </p>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
            Cadastre cursos, livros, artigos científicos ou habilidades práticas para acompanhar o
            avanço.
          </p>
          <button
            type="button"
            onClick={openCreateSheet}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar estudo</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredItems.map((item) => {
            const safeUrl = formatSafeUrl(item.externalUrl);
            const pillar = getResolvedPillarMeta(item.pillarId, state.settings.customPillars);
            const isComplete = item.status === 'completed' || item.progressPercent >= 100;

            return (
              <article
                key={item.id}
                className="bento rounded-2xl p-5 flex flex-col gap-4 h-auto"
              >
                {/* Header: Status Dot + Metadata + Title + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)]">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: getStatusDotColor(item.status) }}
                          aria-hidden="true"
                        />
                        <span>{LEARNING_STATUS_LABELS[item.status]}</span>
                      </span>
                      <span aria-hidden="true">•</span>
                      <span>{LEARNING_TYPE_LABELS[item.type]}</span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: pillar.hex }}
                          aria-hidden="true"
                        />
                        <span>{pillar.shortLabel}</span>
                      </span>
                    </div>

                    <h2 className="text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {item.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir material de ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--card-hover)] transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditSheet(item)}
                      aria-label={`Editar ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar + Quick +10% + Range Slider */}
                <div className="space-y-2 pt-3.5 border-t border-[var(--card-border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Progresso</span>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono text-xs font-semibold tabular-nums"
                        style={{ color: isComplete ? 'var(--lime)' : 'var(--text-main)' }}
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
                          className="rounded-lg border border-[var(--card-border)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-tint)] hover:border-[var(--accent)]/40 transition-colors tabular-nums"
                        >
                          +10%
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.progressPercent}%`,
                        backgroundColor: isComplete ? 'var(--lime)' : 'var(--accent)',
                      }}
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
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>

                {/* Next Action + Promote to Today Top 3 */}
                <div className="pt-3.5 border-t border-[var(--card-border)] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <Footprints className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    <span>Próximo passo</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {item.nextAction.trim() ||
                      'Defina o próximo passo concreto ao editar este estudo.'}
                  </p>
                  {item.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => promoteLearningNextActionToToday(item.id)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-tint)] text-[var(--accent)] border border-[var(--accent)]/25 hover:bg-[var(--accent)] hover:text-white py-2 px-3 text-xs font-medium transition-colors min-h-[36px]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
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
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="learning-item-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40 transition-all shrink-0"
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
                className="w-full h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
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
                className="w-full h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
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
                <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                  {formProgress}%
                </span>
              }
            >
              Progresso
            </FieldLabel>
            <div className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5">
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
                className="mr-auto rounded-xl border border-[var(--card-border)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors shrink-0"
              >
                Remover
              </button>
            )}
            <button
              type="button"
              onClick={() => setReadingLinkOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="learning-reading-link-form"
              className="flex-1 sm:flex-none rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 shrink-0"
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
