import React, { useMemo, useState } from 'react';
import {
  Inbox as InboxIcon,
  StickyNote,
  CalendarPlus,
  FolderPlus,
  FilePlus2,
  Gift,
  Trash2,
  Pin,
  Search,
  Plus,
  CheckCircle2,
  CheckSquare,
  Square,
  ListChecks,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  NoteItem,
  PillarId,
  addDaysToDateKey,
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

type NotesSubTab = 'inbox' | 'notes';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

export const NotesTab: React.FC = () => {
  const {
    state,
    addNote,
    updateNote,
    deleteNote,
    toggleNotePin,
    deleteInboxItem,
    convertInboxToTask,
    convertInboxToProject,
    convertInboxToNote,
    convertInboxToWishlist,
    setQuickCaptureOpen,
  } = usePlanner();

  const [subTab, setSubTab] = useState<NotesSubTab>(state.inbox.length > 0 ? 'inbox' : 'notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [pillarFilter, setPillarFilter] = useState<PillarId | 'all'>('all');

  // Inline date triage selector for Inbox -> Dated Task
  const [triageDateById, setTriageDateById] = useState<Record<string, string>>({});

  // Note Create / Edit Sheet
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formPillar, setFormPillar] = useState<PillarId | null>('focus');
  const [formTagsRaw, setFormTagsRaw] = useState('');
  const [formPinned, setFormPinned] = useState(false);

  const todayKey = getTodayDateKey();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.notes]
      .filter((note) => {
        if (pillarFilter !== 'all' && note.pillarId !== pillarFilter) return false;
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [state.notes, searchQuery, pillarFilter]);

  const openCreateNote = () => {
    setEditingNote(null);
    setFormTitle('');
    setFormContent('');
    setFormPillar('focus');
    setFormTagsRaw('');
    setFormPinned(false);
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteItem) => {
    setEditingNote(note);
    setFormTitle(note.title);
    setFormContent(note.content);
    setFormPillar(note.pillarId);
    setFormTagsRaw(note.tags.join(', '));
    setFormPinned(note.pinned);
    setNoteModalOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() && !formContent.trim()) return;
    const tags = formTagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingNote) {
      updateNote(editingNote.id, {
        title: formTitle.trim() || 'Nota sem título',
        content: formContent,
        pillarId: formPillar,
        tags,
        pinned: formPinned,
      });
    } else {
      addNote({
        title: formTitle.trim() || 'Nota rápida',
        content: formContent,
        pillarId: formPillar,
        tags,
        pinned: formPinned,
      });
    }
    setNoteModalOpen(false);
  };

  const toggleChecklistLineInNote = (note: NoteItem, lineIndex: number) => {
    const lines = note.content.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;
    if (/^\s*-\s*\[\s\]\s*/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[\s\]/, '$1[x]');
    } else if (/^\s*-\s*\[x\]\s*/i.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[x\]/i, '$1[ ]');
    } else {
      return;
    }
    updateNote(note.id, { content: lines.join('\n') });
  };

  const insertChecklistTemplate = () => {
    setFormContent((prev) => `${prev}${prev && !prev.endsWith('\n') ? '\n' : ''}- [ ] `);
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar Card with 2 Internal Tabs */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
              Anotações & Caixa de Entrada
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Faça triagem rápida das capturas ou organize rascunhos e checklists permanentes
            </p>
          </div>

          <div className="flex items-center gap-2">
            {subTab === 'inbox' ? (
              <button
                type="button"
                onClick={() => setQuickCaptureOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Capturar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateNote}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Nova Nota</span>
              </button>
            )}
          </div>
        </div>

        {/* Two Internal Tabs */}
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 rounded-lg bg-muted p-1 border border-border/60">
          <button
            type="button"
            onClick={() => setSubTab('inbox')}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
              subTab === 'inbox'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <InboxIcon className="h-3.5 w-3.5" />
            <span>Caixa de Entrada</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
              {state.inbox.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap ${
              subTab === 'notes'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            <span>Notas & Rascunhos</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
              {state.notes.length}
            </span>
          </button>
        </div>
      </section>

      {/* SUB-TAB 1: CAIXA DE ENTRADA (TRIAGEM) */}
      {subTab === 'inbox' && (
        <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3`}>
          {state.inbox.length === 0 ? (
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="w-full rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center hover:border-primary/50 transition-colors"
            >
              <CheckCircle2 className="h-7 w-7 text-success mx-auto mb-2" />
              <p className="text-sm font-semibold text-foreground">Caixa de Entrada zerada!</p>
              <p className="text-xs text-muted-foreground mt-1">
                Pressione N ou ⌘K de qualquer tela para capturar ideias sem interromper seu foco.
              </p>
            </button>
          ) : (
            <div className="space-y-3">
              {state.inbox.map((item) => {
                const chosenDate = triageDateById[item.id] ?? todayKey;
                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-border bg-secondary/55 p-4 space-y-3 hover:bg-accent/35 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      {item.pillar && <PillarSideBar pillar={item.pillar} />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground leading-snug">
                          {item.text}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {item.pillar ? (
                            <PillarBadge pillar={item.pillar} compact />
                          ) : (
                            <span>Sem pilar</span>
                          )}
                          <span aria-hidden="true">·</span>
                          <label className="inline-flex items-center gap-1.5">
                            <span>Data para tarefa:</span>
                            <input
                              type="date"
                              value={chosenDate}
                              onChange={(e) =>
                                setTriageDateById((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="rounded border border-input bg-card px-1.5 py-0.5 text-[11px] text-foreground tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setTriageDateById((prev) => ({ ...prev, [item.id]: tomorrowKey }))
                            }
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            Amanhã
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 1-Tap Triage Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-border">
                      <button
                        type="button"
                        onClick={() =>
                          convertInboxToTask(item.id, {
                            dueDate: chosenDate || undefined,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors min-h-[34px] whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-primary" />
                        <span>Tarefa Datada</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToProject(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors min-h-[34px] whitespace-nowrap"
                      >
                        <FolderPlus className="h-3.5 w-3.5 text-primary" />
                        <span>Projeto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToNote(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors min-h-[34px] whitespace-nowrap"
                      >
                        <FilePlus2 className="h-3.5 w-3.5 text-primary" />
                        <span>Nota</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToWishlist(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors min-h-[34px] whitespace-nowrap"
                      >
                        <Gift className="h-3.5 w-3.5 text-primary" />
                        <span>Desejo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteInboxItem(item.id)}
                        aria-label="Descartar captura"
                        className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 2: NOTAS & RASCUNHOS */}
      {subTab === 'notes' && (
        <div className="space-y-4">
          {/* Search & Pillar Filter Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título, conteúdo ou tag..."
                className="w-full rounded-lg border border-input bg-card pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPillarFilter('all')}
                className={`rounded-lg px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                  pillarFilter === 'all'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                }`}
              >
                Todos
              </button>
              {(['focus', 'school', 'dev', 'academic', 'personal'] as PillarId[]).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setPillarFilter(pid)}
                  className={`rounded-lg px-2.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                    pillarFilter === pid
                      ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                      : 'bg-card text-muted-foreground border-border hover:bg-accent'
                  }`}
                >
                  <PillarBadge pillar={pid} compact />
                </button>
              ))}
            </div>
          </div>

          {/* Notes Grid */}
          {filteredNotes.length === 0 ? (
            <button
              type="button"
              onClick={openCreateNote}
              className="w-full rounded-2xl border border-dashed border-border bg-card p-8 text-center hover:border-primary/50 transition-colors"
            >
              <StickyNote className="h-7 w-7 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-semibold text-foreground">
                {searchQuery ? 'Nenhuma nota encontrada para esta busca' : 'Nenhuma nota criada ainda'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Crie notas rápidas com checklists clicáveis e fixe as mais importantes no topo.
              </p>
            </button>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              {filteredNotes.map((note) => {
                const lines = note.content.split('\n');
                return (
                  <article
                    key={note.id}
                    className={`${SURFACE_CARD} p-4 flex flex-col gap-3 hover:bg-accent/20 ${
                      note.pinned ? 'border-primary/35' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEditNote(note)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          {note.pillarId && <PillarBadge pillar={note.pillarId} compact />}
                          {note.pinned && (
                            <span className="text-[10px] font-semibold text-primary">
                              · Fixada
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-foreground leading-snug hover:text-primary transition-colors">
                          {note.title}
                        </h3>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleNotePin(note.id)}
                        aria-label={note.pinned ? 'Desafixar nota' : 'Fixar nota no topo'}
                        title={note.pinned ? 'Desafixar' : 'Fixar no topo'}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                          note.pinned
                            ? 'border-primary/30 bg-[var(--primary-soft)] text-primary'
                            : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Interactive Note Body with Clickable Checklists */}
                    <div className="space-y-1 text-xs text-muted-foreground leading-relaxed">
                      {lines.slice(0, 8).map((line, idx) => {
                        const uncheckedMatch = line.match(/^\s*-\s*\[\s\]\s*(.*)$/);
                        const checkedMatch = line.match(/^\s*-\s*\[x\]\s*(.*)$/i);

                        if (uncheckedMatch || checkedMatch) {
                          const isChecked = Boolean(checkedMatch);
                          const label = (checkedMatch?.[1] ?? uncheckedMatch?.[1] ?? '').trim();
                          return (
                            <button
                              key={`${note.id}_ln_${idx}`}
                              type="button"
                              onClick={() => toggleChecklistLineInNote(note, idx)}
                              className="w-full flex items-start gap-2 rounded py-0.5 text-left hover:text-foreground transition-colors"
                            >
                              {isChecked ? (
                                <CheckSquare className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                              ) : (
                                <Square className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                              )}
                              <span
                                className={
                                  isChecked
                                    ? 'line-through text-muted-foreground/70'
                                    : 'text-foreground'
                                }
                              >
                                {label || 'Item'}
                              </span>
                            </button>
                          );
                        }

                        if (!line.trim()) return <div key={`${note.id}_ln_${idx}`} className="h-1" />;

                        return (
                          <p
                            key={`${note.id}_ln_${idx}`}
                            onClick={() => openEditNote(note)}
                            className="cursor-pointer text-foreground/85 break-words"
                          >
                            {line}
                          </p>
                        );
                      })}
                      {lines.length > 8 && (
                        <button
                          type="button"
                          onClick={() => openEditNote(note)}
                          className="text-[11px] font-medium text-primary hover:underline pt-1"
                        >
                          Ver nota completa...
                        </button>
                      )}
                    </div>

                    {/* Footer: Tags & Edit */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-[11px] text-muted-foreground">
                      <span className="truncate">
                        {note.tags.length > 0 ? note.tags.map((t) => `#${t}`).join(' · ') : 'Sem tags'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditNote(note)}
                        className="font-medium text-primary hover:underline whitespace-nowrap shrink-0"
                      >
                        Editar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Note Sheet */}
      <ResponsiveSheet
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNote ? 'Editar Nota' : 'Nova Nota Estruturada'}
        subtitle="Use '- [ ] item' para criar checklists interativos dentro da nota"
        footer={
          <>
            {editingNote && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteNote(editingNote.id);
                    setNoteModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setNoteModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="note-edit-form"
              disabled={!formTitle.trim() && !formContent.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingNote ? 'Salvar Nota' : 'Criar Nota'}
            </button>
          </>
        }
      >
        <form id="note-edit-form" onSubmit={handleSaveNote} className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <FieldLabel htmlFor="note-title-input" required>
                Título
              </FieldLabel>
              <TactileInput
                id="note-title-input"
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex.: Pauta de reunião, Roadmap..."
              />
            </div>
            <button
              type="button"
              onClick={() => setFormPinned((v) => !v)}
              title={formPinned ? 'Fixada no topo' : 'Fixar no topo'}
              className={`h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                formPinned
                  ? 'border-primary/40 bg-[var(--primary-soft)] text-primary'
                  : 'border-border bg-background text-muted-foreground hover:bg-accent'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span>{formPinned ? 'Fixada' : 'Fixar'}</span>
            </button>
          </div>

          <div>
            <FieldLabel>Pilar (Opcional)</FieldLabel>
            <PillarSelector value={formPillar} onChange={setFormPillar} allowNone />
          </div>

          <div>
            <FieldLabel
              htmlFor="note-content-input"
              rightSlot={
                <button
                  type="button"
                  onClick={insertChecklistTemplate}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  <ListChecks className="h-3 w-3" />
                  <span>+ Item checklist</span>
                </button>
              }
            >
              Conteúdo
            </FieldLabel>
            <textarea
              id="note-content-input"
              rows={7}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder="Escreva anotações livres ou linhas com '- [ ] tarefa'..."
              className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 resize-y"
            />
          </div>

          <div>
            <FieldLabel htmlFor="note-tags-input">Tags (separadas por vírgula)</FieldLabel>
            <TactileInput
              id="note-tags-input"
              type="text"
              value={formTagsRaw}
              onChange={(e) => setFormTagsRaw(e.target.value)}
              placeholder="Ex.: doutorado, reunião, ideias"
            />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
