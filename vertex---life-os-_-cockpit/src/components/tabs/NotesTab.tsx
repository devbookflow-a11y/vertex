import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Copy,
  FilePlus2,
  FolderPlus,
  Gift,
  Inbox as InboxIcon,
  ListChecks,
  PenLine,
  Pin,
  Plus,
  Search,
  Square,
  StickyNote,
  Tag,
  Trash2,
  CalendarPlus,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  NoteItem,
  PillarId,
  addDaysToDateKey,
  formatDateKeyNumericPT,
  getResolvedPillarList,
  getResolvedPillarMeta,
  getTodayDateKey,
  parseDateKey,
} from '../../types/planner';
import { getPillarTagStyle } from '../TaskRowDecorators';

type NotesSubTab = 'inbox' | 'notes';
type SheetEditorMode = 'write' | 'checklist';

const EDITORIAL_WEEKDAYS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

const EDITORIAL_MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

function formatNoteDatePT(isoOrDate?: string): string {
  if (!isoOrDate) return '—';
  const datePart = isoOrDate.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return formatDateKeyNumericPT(datePart);
  }
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

function formatEditorialDatePT(isoOrDate?: string): { headline: string; timeLabel: string | null } {
  const fallback = new Date();
  let dateObj = fallback;
  let hasTime = false;

  if (isoOrDate) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
      dateObj = parseDateKey(isoOrDate);
    } else {
      const parsed = new Date(isoOrDate);
      if (!Number.isNaN(parsed.getTime())) {
        dateObj = parsed;
        hasTime = isoOrDate.includes('T');
      }
    }
  }

  const weekday = EDITORIAL_WEEKDAYS[dateObj.getDay()];
  const day = dateObj.getDate();
  const month = EDITORIAL_MONTHS[dateObj.getMonth()];
  const currentYear = new Date().getFullYear();
  const yearSuffix = dateObj.getFullYear() !== currentYear ? ` de ${dateObj.getFullYear()}` : '';

  const timeLabel = hasTime
    ? `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`
    : null;

  return {
    headline: `${weekday}, ${day} de ${month}${yearSuffix}`,
    timeLabel,
  };
}

function getNoteOneLinePreview(content: string): string {
  const lines = content.split('\n');
  for (const raw of lines) {
    const cleaned = raw
      .replace(/^\s*-\s*\[[xX\s]\]\s*/, '')
      .replace(/^\s*[-*•]\s+/, '')
      .trim();
    if (cleaned) return cleaned;
  }
  return 'Sem conteúdo ainda...';
}

function getNoteChecklistStats(content: string): { done: number; total: number } {
  const lines = content.split('\n');
  let done = 0;
  let total = 0;
  for (const line of lines) {
    if (/^\s*-\s*\[x\]\s*/i.test(line)) {
      done += 1;
      total += 1;
    } else if (/^\s*-\s*\[\s\]\s*/.test(line)) {
      total += 1;
    }
  }
  return { done, total };
}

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
    showToast,
  } = usePlanner();

  const isDarkTheme = state.settings.theme === 'dark';

  const [subTab, setSubTab] = useState<NotesSubTab>(state.inbox.length > 0 ? 'inbox' : 'notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [pillarFilter, setPillarFilter] = useState<PillarId | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');

  // Inline date triage selector for Inbox -> Dated Task
  const [triageDateById, setTriageDateById] = useState<Record<string, string>>({});

  // Master-Detail state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(false);
  const [editorMode, setEditorMode] = useState<SheetEditorMode>('write');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  // Live draft state for fluid typing on the notebook page
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [pillarMenuOpen, setPillarMenuOpen] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pillarMenuRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<{ id: string; title: string; content: string } | null>(null);

  const todayKey = getTodayDateKey();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const resolvedPillars = useMemo(
    () => getResolvedPillarList(state.settings.customPillars),
    [state.settings.customPillars]
  );

  const uniqueTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of state.notes) {
      for (const rawTag of note.tags) {
        const clean = rawTag.trim();
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'));
  }, [state.notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.notes]
      .filter((note) => {
        if (pillarFilter !== 'all' && note.pillarId !== pillarFilter) return false;
        if (tagFilter !== 'all' && !note.tags.some((t) => t.trim() === tagFilter)) return false;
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
  }, [state.notes, searchQuery, pillarFilter, tagFilter]);

  const pinnedCount = useMemo(
    () => state.notes.filter((n) => n.pinned).length,
    [state.notes]
  );

  // Flush any queued debounced draft immediately
  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (pending) {
      pendingDraftRef.current = null;
      updateNote(pending.id, {
        title: pending.title.trim() || 'Nota sem título',
        content: pending.content,
      });
      setSaveStatus('saved');
    }
  }, [updateNote]);

  // Flush on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      const pending = pendingDraftRef.current;
      if (pending) {
        pendingDraftRef.current = null;
        updateNote(pending.id, {
          title: pending.title.trim() || 'Nota sem título',
          content: pending.content,
        });
      }
    };
  }, [updateNote]);

  // Keep selectedNoteId valid or auto-select first filtered note on desktop when available
  useEffect(() => {
    if (filteredNotes.length === 0) {
      if (selectedNoteId !== null) {
        setSelectedNoteId(null);
        setMobileDetailOpen(false);
      }
      return;
    }
    const stillVisible = selectedNoteId
      ? filteredNotes.some((n) => n.id === selectedNoteId)
      : false;
    if (!stillVisible) {
      setSelectedNoteId(filteredNotes[0].id);
    }
  }, [filteredNotes, selectedNoteId]);

  const selectedNote = useMemo(
    () => (selectedNoteId ? state.notes.find((n) => n.id === selectedNoteId) ?? null : null),
    [state.notes, selectedNoteId]
  );

  // Sync local draft whenever selected note ID changes
  const lastSyncedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedNote) {
      lastSyncedIdRef.current = null;
      setDraftTitle('');
      setDraftContent('');
      setPillarMenuOpen(false);
      setAddingTag(false);
      setConfirmDeleteStep(false);
      setEditorMode('write');
      return;
    }

    if (lastSyncedIdRef.current !== selectedNote.id) {
      lastSyncedIdRef.current = selectedNote.id;
      setDraftTitle(selectedNote.title);
      setDraftContent(selectedNote.content);
      setSaveStatus('saved');
      setPillarMenuOpen(false);
      setAddingTag(false);
      setNewTagInput('');
      setConfirmDeleteStep(false);
      setEditorMode('write');
    }
  }, [selectedNote]);

  // Close pillar menu on outside click / Escape
  useEffect(() => {
    if (!pillarMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (pillarMenuRef.current && !pillarMenuRef.current.contains(e.target as Node)) {
        setPillarMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPillarMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pillarMenuOpen]);

  // Auto-resize notebook textarea to match ruled lines comfortably
  useEffect(() => {
    const el = contentTextareaRef.current;
    if (!el || editorMode !== 'write') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(320, el.scrollHeight)}px`;
  }, [draftContent, editorMode, selectedNote?.id, mobileDetailOpen]);

  // Auto-reset 2-step delete confirmation after 3.5s
  useEffect(() => {
    if (!confirmDeleteStep) return;
    const id = window.setTimeout(() => setConfirmDeleteStep(false), 3500);
    return () => window.clearTimeout(id);
  }, [confirmDeleteStep]);

  const scheduleDraftSave = (noteId: string, nextTitle: string, nextContent: string) => {
    pendingDraftRef.current = { id: noteId, title: nextTitle, content: nextContent };
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const pending = pendingDraftRef.current;
      if (pending) {
        pendingDraftRef.current = null;
        updateNote(pending.id, {
          title: pending.title.trim() || 'Nota sem título',
          content: pending.content,
        });
        setSaveStatus('saved');
      }
    }, 350);
  };

  const handleSelectNote = (note: NoteItem) => {
    if (selectedNote && selectedNote.id !== note.id) {
      flushPendingSave();
    }
    setSelectedNoteId(note.id);
    setMobileDetailOpen(true);
  };

  const handleCreateNoteDirect = () => {
    flushPendingSave();
    if (subTab !== 'notes') {
      setSubTab('notes');
    }
    const created = addNote({
      title: 'Nova nota',
      content: '',
      pillarId: pillarFilter !== 'all' ? pillarFilter : null,
      tags: tagFilter !== 'all' ? [tagFilter] : [],
      pinned: false,
    });
    setSelectedNoteId(created.id);
    setMobileDetailOpen(true);
    setEditorMode('write');
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    });
  };

  const handleDuplicateSelectedNote = () => {
    if (!selectedNote) return;
    flushPendingSave();
    const copy = addNote({
      title: `${draftTitle.trim() || selectedNote.title} (cópia)`,
      content: draftContent,
      pillarId: selectedNote.pillarId,
      tags: [...selectedNote.tags],
      pinned: false,
    });
    setSelectedNoteId(copy.id);
    setMobileDetailOpen(true);
    showToast('Nota duplicada no caderno.', 'success');
  };

  const handleDeleteSelectedNote = () => {
    if (!selectedNote) return;
    if (!confirmDeleteStep) {
      setConfirmDeleteStep(true);
      return;
    }
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingDraftRef.current = null;
    const deletingId = selectedNote.id;
    const currentIdx = filteredNotes.findIndex((n) => n.id === deletingId);
    const nextCandidate =
      filteredNotes[currentIdx + 1] ?? filteredNotes[currentIdx - 1] ?? null;

    deleteNote(deletingId);
    setConfirmDeleteStep(false);
    setSelectedNoteId(nextCandidate ? nextCandidate.id : null);
    setMobileDetailOpen(false);
  };

  const handleTitleChange = (value: string) => {
    setDraftTitle(value);
    if (!selectedNote) return;
    scheduleDraftSave(selectedNote.id, value, draftContent);
  };

  const handleContentChange = (value: string) => {
    setDraftContent(value);
    if (!selectedNote) return;
    scheduleDraftSave(selectedNote.id, draftTitle, value);
  };

  const toggleChecklistLineInNote = (note: NoteItem, lineIndex: number) => {
    const sourceContent = selectedNote?.id === note.id ? draftContent : note.content;
    const lines = sourceContent.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;
    if (/^\s*-\s*\[\s\]\s*/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[\s\]/, '$1[x]');
    } else if (/^\s*-\s*\[x\]\s*/i.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s*)\[x\]/i, '$1[ ]');
    } else {
      return;
    }
    const updated = lines.join('\n');
    if (selectedNote?.id === note.id) {
      setDraftContent(updated);
      pendingDraftRef.current = null;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    }
    updateNote(note.id, { content: updated });
    setSaveStatus('saved');
  };

  const handleInsertChecklistItem = () => {
    if (!selectedNote) return;
    const next = `${draftContent}${draftContent && !draftContent.endsWith('\n') ? '\n' : ''}- [ ] `;
    setDraftContent(next);
    setEditorMode('write');
    scheduleDraftSave(selectedNote.id, draftTitle, next);
    window.requestAnimationFrame(() => {
      const el = contentTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(next.length, next.length);
      }
    });
  };

  const handleAddInlineTag = (raw: string) => {
    if (!selectedNote) return;
    const cleaned = raw.replace(/^#/, '').trim();
    if (!cleaned) {
      setAddingTag(false);
      setNewTagInput('');
      return;
    }
    if (!selectedNote.tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      updateNote(selectedNote.id, { tags: [...selectedNote.tags, cleaned] });
      setSaveStatus('saved');
    }
    setNewTagInput('');
    setAddingTag(false);
  };

  const handleRemoveInlineTag = (tagToRemove: string) => {
    if (!selectedNote) return;
    updateNote(selectedNote.id, {
      tags: selectedNote.tags.filter((t) => t !== tagToRemove),
    });
    setSaveStatus('saved');
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || pillarFilter !== 'all' || tagFilter !== 'all';

  const selectedPillarMeta = selectedNote?.pillarId
    ? getResolvedPillarMeta(selectedNote.pillarId, state.settings.customPillars)
    : null;
  const selectedPillarStyle = selectedPillarMeta
    ? getPillarTagStyle(selectedPillarMeta.hex, isDarkTheme)
    : null;
  const selectedEditorialDate = selectedNote
    ? formatEditorialDatePT(selectedNote.updatedAt || selectedNote.createdAt)
    : null;
  const selectedChecklistStats = useMemo(
    () => getNoteChecklistStats(draftContent),
    [draftContent]
  );

  return (
    <div className="space-y-6">
      {/* Header Row — INTACT */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            ANOTAÇÕES & CAPTURA
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Anotações
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Faça triagem rápida das capturas ou organize notas, referências e checklists permanentes.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {subTab === 'inbox' ? (
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px]"
            >
              <Plus className="h-4 w-4" />
              <span>Capturar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCreateNoteDirect}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px]"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Nota</span>
            </button>
          )}
        </div>
      </header>

      {/* Sub-tab Switcher + Compact Summary Line — INTACT */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              flushPendingSave();
              setSubTab('inbox');
            }}
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-2 sm:px-3.5 py-2.5 sm:py-2 text-xs font-medium transition-colors min-w-0 whitespace-nowrap ${
              subTab === 'inbox'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <InboxIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              <span className="sm:hidden">Inbox</span>
              <span className="hidden sm:inline">Caixa de Entrada</span>
            </span>
            <span className="font-mono text-[11px] tabular-nums opacity-80 shrink-0">
              {state.inbox.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-2 sm:px-3.5 py-2.5 sm:py-2 text-xs font-medium transition-colors min-w-0 whitespace-nowrap ${
              subTab === 'notes'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              <span className="sm:hidden">Notas</span>
              <span className="hidden sm:inline">Notas & Rascunhos</span>
            </span>
            <span className="font-mono text-[11px] tabular-nums opacity-80 shrink-0">
              {state.notes.length}
            </span>
          </button>
        </div>

        {subTab === 'notes' && (
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            <span>{filteredNotes.length} exibidas</span>
            <span aria-hidden="true">•</span>
            <span>{pinnedCount} fixadas</span>
            {uniqueTags.length > 0 && (
              <>
                <span aria-hidden="true">•</span>
                <span>{uniqueTags.length} tags</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* SUB-TAB 1: CAIXA DE ENTRADA (TRIAGEM) — INTACT */}
      {subTab === 'inbox' && (
        <section className="bento rounded-2xl p-5">
          {state.inbox.length === 0 ? (
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="w-full rounded-xl border border-dashed border-[var(--card-border)] p-10 text-center hover:border-[var(--accent)] transition-colors space-y-2"
            >
              <CheckCircle2 className="h-7 w-7 mx-auto" style={{ color: 'var(--lime)' }} />
              <p className="text-sm font-semibold text-[var(--text-main)]">
                Caixa de Entrada zerada
              </p>
              <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
                Pressione N ou ⌘K de qualquer tela para capturar ideias sem interromper seu foco.
              </p>
            </button>
          ) : (
            <div className="divide-y divide-[var(--card-border)]">
              {state.inbox.map((item) => {
                const chosenDate = triageDateById[item.id] ?? todayKey;
                const pillarMeta = item.pillar
                  ? getResolvedPillarMeta(item.pillar, state.settings.customPillars)
                  : null;

                return (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-2 h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: pillarMeta?.hex ?? 'var(--text-muted)' }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                          {item.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
                          <span>{pillarMeta ? pillarMeta.shortLabel : 'Sem pilar'}</span>
                          <span aria-hidden="true">•</span>
                          <span className="font-mono tabular-nums">
                            {formatNoteDatePT(item.createdAt)}
                          </span>
                          <span aria-hidden="true">•</span>
                          <label className="inline-flex items-center gap-1.5">
                            <span>Agendar tarefa:</span>
                            <input
                              type="date"
                              value={chosenDate}
                              onChange={(e) =>
                                setTriageDateById((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-main)] font-mono tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setTriageDateById((prev) => ({ ...prev, [item.id]: tomorrowKey }))
                            }
                            className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                          >
                            Amanhã
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 1-Tap Triage Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 pl-4">
                      <button
                        type="button"
                        onClick={() =>
                          convertInboxToTask(item.id, {
                            dueDate: chosenDate || undefined,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[34px]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Tarefa Datada</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToProject(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[34px]"
                      >
                        <FolderPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Projeto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToNote(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[34px]"
                      >
                        <FilePlus2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Nota</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => convertInboxToWishlist(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[34px]"
                      >
                        <Gift className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Desejo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteInboxItem(item.id)}
                        aria-label="Descartar captura"
                        className="ml-auto flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--card-border)] text-[var(--text-muted)] hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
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
        <div className="space-y-5">
          {/* Search + Category & Tag Pill Filters — INTACT */}
          <section className="bento rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título, conteúdo ou tag..."
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] pl-10 pr-9 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:border-[var(--accent)] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category / Pillar Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPillarFilter('all')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                  pillarFilter === 'all'
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                    : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                }`}
              >
                <span>Todas categorias</span>
              </button>
              {resolvedPillars.map((pillar) => {
                const active = pillarFilter === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setPillarFilter(active ? 'all' : pillar.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                        : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: pillar.hex }}
                      aria-hidden="true"
                    />
                    <span>{pillar.shortLabel}</span>
                  </button>
                );
              })}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPillarFilter('all');
                    setTagFilter('all');
                  }}
                  className="ml-auto text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors px-2 py-1"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {/* Tag Pills (when notes have tags) */}
            {uniqueTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--card-border)]">
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] mr-1">
                  <Tag className="h-3 w-3" />
                  Tags:
                </span>
                <button
                  type="button"
                  onClick={() => setTagFilter('all')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                    tagFilter === 'all'
                      ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]'
                      : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Todas
                </button>
                {uniqueTags.map(({ tag, count }) => {
                  const active = tagFilter === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(active ? 'all' : tag)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                          : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                      }`}
                    >
                      <span>#{tag}</span>
                      <span className="font-mono text-[10px] opacity-70 tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* =========================================================
              MASTER-DETAIL SPLIT LAYOUT (1/3 LISTA + 2/3 PÁGINA DE AGENDA)
             ========================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            {/* COLUNA DA ESQUERDA (1/3 — Lista Vertical de Notas) */}
            <aside
              aria-label="Lista de anotações"
              className={`lg:col-span-1 min-w-0 w-full ${
                mobileDetailOpen ? 'hidden lg:flex' : 'flex'
              } flex-col bento rounded-2xl overflow-hidden lg:sticky lg:top-6 lg:max-h-[calc(100vh-140px)]`}
            >
              {/* List Header + Quick "+ Nova Nota" */}
              <div className="px-4 py-3 border-b border-[var(--card-border)] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold tracking-tight text-[var(--text-main)] truncate">
                    Caderno
                  </span>
                  <span className="rounded-md bg-[var(--bg-surface)] border border-[var(--card-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                    {filteredNotes.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCreateNoteDirect}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors shrink-0"
                >
                  <Plus className="h-3 w-3" />
                  <span>Nova Nota</span>
                </button>
              </div>

              {/* Scrollable Notes List */}
              <div className="flex-1 overflow-y-auto divide-y divide-[var(--card-border)] min-h-[240px]">
                {filteredNotes.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-3">
                    <StickyNote className="h-6 w-6 text-[var(--text-muted)] mx-auto opacity-50" />
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[var(--text-main)]">
                        {hasActiveFilters
                          ? 'Nenhuma nota encontrada'
                          : 'Nenhuma nota criada ainda'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        {hasActiveFilters
                          ? 'Ajuste a busca ou limpe os filtros para ver suas anotações.'
                          : 'Crie sua primeira página de anotações e checklists.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateNoteDirect}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Criar nota</span>
                    </button>
                  </div>
                ) : (
                  filteredNotes.map((note) => {
                    const isSelected = selectedNote?.id === note.id;
                    const pillarMeta = note.pillarId
                      ? getResolvedPillarMeta(note.pillarId, state.settings.customPillars)
                      : null;
                    const displayTitle =
                      isSelected ? draftTitle || 'Nota sem título' : note.title || 'Nota sem título';
                    const previewSource = isSelected ? draftContent : note.content;
                    const previewLine = getNoteOneLinePreview(previewSource);
                    const checkStats = getNoteChecklistStats(previewSource);
                    const formattedDate = formatNoteDatePT(note.updatedAt || note.createdAt);

                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => handleSelectNote(note)}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`relative w-full text-left px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]/40 ${
                          isSelected
                            ? 'bg-[var(--accent-tint)]/45'
                            : 'hover:bg-[var(--bg-surface)]/70'
                        }`}
                      >
                        {/* Left Selection Accent Bar */}
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent)]"
                          />
                        )}

                        <div className="space-y-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <p
                              className={`text-[13px] font-semibold min-w-0 flex-1 whitespace-normal break-words line-clamp-2 sm:truncate leading-snug ${
                                isSelected
                                  ? 'text-[var(--text-main)]'
                                  : 'text-[var(--text-main)]/90'
                              }`}
                            >
                              {displayTitle}
                            </p>
                            {note.pinned && (
                              <Pin className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />
                            )}
                          </div>

                          <p className="text-xs text-[var(--text-main)] opacity-60 truncate leading-snug">
                            {previewLine}
                          </p>

                          <div className="pt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] min-w-0">
                            <span className="font-mono tabular-nums shrink-0 whitespace-nowrap">
                              {formattedDate}
                            </span>
                            {pillarMeta && (
                              <>
                                <span aria-hidden="true" className="opacity-50">
                                  •
                                </span>
                                <span className="inline-flex items-center gap-1 min-w-0">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: pillarMeta.hex }}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{pillarMeta.shortLabel}</span>
                                </span>
                              </>
                            )}
                            {checkStats.total > 0 && (
                              <>
                                <span aria-hidden="true" className="opacity-50">
                                  •
                                </span>
                                <span className="inline-flex items-center gap-0.5 font-mono tabular-nums shrink-0 whitespace-nowrap">
                                  <ListChecks className="h-3 w-3 opacity-75 shrink-0" />
                                  <span>
                                    {checkStats.done}/{checkStats.total}
                                  </span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* COLUNA DA DIREITA (2/3 — ESTÉTICA "PÁGINA DE AGENDA") */}
            <section
              aria-label="Página da anotação selecionada"
              className={`lg:col-span-2 min-w-0 w-full ${
                mobileDetailOpen ? 'flex' : 'hidden lg:flex'
              } flex-col rounded-2xl border border-[var(--card-border)] overflow-hidden bg-[#FFFCF7] dark:bg-[#121217] transition-colors min-h-[540px] lg:min-h-[620px]`}
            >
              {!selectedNote ? (
                /* Estado Vazio — Folha Limpa Editorial */
                <div className="relative flex-1 flex flex-col items-center justify-center p-8 md:p-12 text-center bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(120,96,70,0.08)_31px,rgba(120,96,70,0.08)_32px)] dark:bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(255,255,255,0.04)_31px,rgba(255,255,255,0.04)_32px)]">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-6 sm:left-10 w-px bg-[#C96F4B]/20 dark:bg-[#A78BFA]/15"
                  />
                  <div className="relative z-10 max-w-sm space-y-3 rounded-2xl border border-[var(--card-border)] bg-[#FFFCF7]/90 dark:bg-[#121217]/90 backdrop-blur-xs px-6 py-7">
                    <StickyNote className="h-7 w-7 text-[var(--text-muted)] mx-auto opacity-55" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[var(--text-main)]">
                        Folha em branco pronta para escrever
                      </p>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        Selecione uma anotação na lista ao lado ou abra uma nova página para registrar ideias e checklists.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateNoteDirect}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Nova Nota</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Mobile Back Bar (< lg) */}
                  <div className="lg:hidden px-4 sm:px-5 pt-3 pb-1.5 flex items-center justify-between gap-2 border-b border-[var(--card-border)]/70 bg-[#FAF6EE]/80 dark:bg-[#15151B]/80">
                    <button
                      type="button"
                      onClick={() => {
                        flushPendingSave();
                        setMobileDetailOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors whitespace-nowrap"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>Voltar para a lista</span>
                    </button>

                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                      <Check className="h-3 w-3 text-[var(--accent)] shrink-0" />
                      <span>{saveStatus === 'saving' ? 'Salvando...' : 'Salvo'}</span>
                    </span>
                  </div>

                  {/* Cabeçalho Editorial da Folha */}
                  <div className="px-4 sm:px-6 md:px-8 pt-4 sm:pt-5 pb-4 border-b border-[var(--card-border)] bg-[#FAF6EE]/65 dark:bg-[#15151B]/65 space-y-3">
                    {/* Top row: Editorial Date + Save Indicator + Discreet Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-base sm:text-lg tracking-tight text-[var(--text-main)] leading-snug whitespace-normal break-words">
                          {selectedEditorialDate?.headline}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                          {selectedEditorialDate?.timeLabel
                            ? `Atualizado às ${selectedEditorialDate.timeLabel}`
                            : `Criado em ${formatNoteDatePT(selectedNote.createdAt)}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                        <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--card)]/70 px-2.5 py-1 text-[11px] text-[var(--text-muted)] mr-1">
                          <Check
                            className={`h-3 w-3 transition-opacity ${
                              saveStatus === 'saving'
                                ? 'opacity-40'
                                : 'text-[var(--accent)] opacity-100'
                            }`}
                          />
                          <span>{saveStatus === 'saving' ? 'Salvando...' : 'Salvo'}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleNotePin(selectedNote.id)}
                          aria-label={selectedNote.pinned ? 'Desafixar nota' : 'Fixar nota no topo'}
                          title={selectedNote.pinned ? 'Desafixar' : 'Fixar no topo'}
                          className={`flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border transition-colors ${
                            selectedNote.pinned
                              ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--accent)]'
                              : 'border-[var(--card-border)] bg-[var(--card)]/70 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleDuplicateSelectedNote}
                          aria-label="Duplicar nota"
                          title="Duplicar nota"
                          className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--card)]/70 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleDeleteSelectedNote}
                          aria-label={
                            confirmDeleteStep ? 'Confirmar exclusão da nota' : 'Excluir nota'
                          }
                          title={confirmDeleteStep ? 'Clique novamente para excluir' : 'Excluir nota'}
                          className={`inline-flex h-9 sm:h-8 items-center justify-center gap-1 rounded-lg border transition-all ${
                            confirmDeleteStep
                              ? 'px-2.5 border-destructive/50 bg-destructive/15 text-destructive text-[11px] font-semibold'
                              : 'w-9 sm:w-8 border-[var(--card-border)] bg-[var(--card)]/70 text-[var(--text-muted)] hover:text-destructive hover:border-destructive/40'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          {confirmDeleteStep && <span>Confirmar</span>}
                        </button>
                      </div>
                    </div>

                    {/* Second row: Selectable Pillar Tag + Inline Tags */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Pillar dropdown selector */}
                      <div className="relative" ref={pillarMenuRef}>
                        <button
                          type="button"
                          onClick={() => setPillarMenuOpen((v) => !v)}
                          aria-expanded={pillarMenuOpen}
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
                          style={
                            selectedPillarStyle
                              ? {
                                  backgroundColor: selectedPillarStyle.bg,
                                  borderColor: selectedPillarStyle.border,
                                  color: selectedPillarStyle.text,
                                }
                              : undefined
                          }
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: selectedPillarMeta?.hex ?? 'var(--text-muted)',
                            }}
                            aria-hidden="true"
                          />
                          <span className={selectedPillarMeta ? '' : 'text-[var(--text-muted)]'}>
                            {selectedPillarMeta ? selectedPillarMeta.shortLabel : 'Sem pilar'}
                          </span>
                          <ChevronDown className="h-3 w-3 opacity-70" />
                        </button>

                        {pillarMenuOpen && (
                          <div
                            role="menu"
                            className="absolute left-0 top-full mt-1.5 z-30 w-48 rounded-xl border border-[var(--card-border)] bg-[var(--popover)] p-1.5 shadow-lg space-y-0.5"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                updateNote(selectedNote.id, { pillarId: null });
                                setSaveStatus('saved');
                                setPillarMenuOpen(false);
                              }}
                              className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                                selectedNote.pillarId === null
                                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-medium'
                                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)]'
                              }`}
                            >
                              <span className="h-2 w-2 rounded-full bg-[var(--text-muted)]/40 shrink-0" />
                              <span>Sem pilar</span>
                            </button>
                            {resolvedPillars.map((pillar) => {
                              const active = selectedNote.pillarId === pillar.id;
                              return (
                                <button
                                  key={pillar.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    updateNote(selectedNote.id, { pillarId: pillar.id });
                                    setSaveStatus('saved');
                                    setPillarMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                                    active
                                      ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-medium'
                                      : 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                                  }`}
                                >
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: pillar.hex }}
                                  />
                                  <span className="truncate">{pillar.shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Existing inline tags */}
                      {selectedNote.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--card)]/70 px-2 py-0.5 text-[11px] text-[var(--text-muted)]"
                        >
                          <span>#{tag}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveInlineTag(tag)}
                            aria-label={`Remover tag ${tag}`}
                            className="hover:text-[var(--text-main)] transition-colors"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}

                      {/* Inline "+ tag" button / input */}
                      {addingTag ? (
                        <input
                          type="text"
                          autoFocus
                          value={newTagInput}
                          onChange={(e) => setNewTagInput(e.target.value)}
                          onBlur={() => handleAddInlineTag(newTagInput)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',') {
                              e.preventDefault();
                              handleAddInlineTag(newTagInput);
                            } else if (e.key === 'Escape') {
                              setAddingTag(false);
                              setNewTagInput('');
                            }
                          }}
                          placeholder="nova tag..."
                          className="w-24 rounded-full border border-[var(--accent)]/50 bg-[var(--card)] px-2.5 py-0.5 text-[11px] text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingTag(true)}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--card-border)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:border-[var(--card-hover)] hover:text-[var(--text-main)] transition-colors"
                        >
                          <Plus className="h-2.5 w-2.5" />
                          <span>tag</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Corpo Pautado da Folha (Ruled Notebook Body) */}
                  <div className="relative flex-1 p-4 sm:p-6 md:p-8 flex flex-col min-w-0">
                    {/* Discreet vertical notebook margin rule */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-3.5 sm:left-8 w-px bg-[#C96F4B]/22 dark:bg-[#A78BFA]/16"
                    />

                    <div className="pl-2.5 sm:pl-5 flex-1 flex flex-col space-y-4 min-w-0">
                      {/* Large Clean Title Input */}
                      <input
                        ref={titleInputRef}
                        type="text"
                        value={draftTitle}
                        onChange={(e) => handleTitleChange(e.target.value)}
                        onBlur={flushPendingSave}
                        placeholder="Título da anotação..."
                        aria-label="Título da anotação"
                        className="w-full bg-transparent text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] placeholder:text-[var(--text-muted)]/45 focus:outline-none pb-2 border-b border-[var(--card-border)]/70"
                      />

                      {/* Discreet Mode & Checklist Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-0.5 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)]/75 p-0.5">
                          <button
                            type="button"
                            onClick={() => setEditorMode('write')}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              editorMode === 'write'
                                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            <PenLine className="h-3 w-3" />
                            <span>Escrever</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              flushPendingSave();
                              setEditorMode('checklist');
                            }}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              editorMode === 'checklist'
                                ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            <ListChecks className="h-3 w-3" />
                            <span>
                              {selectedChecklistStats.total > 0
                                ? `Checklist (${selectedChecklistStats.done}/${selectedChecklistStats.total})`
                                : 'Visualizar'}
                            </span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleInsertChecklistItem}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent-tint)]/40 transition-colors"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Item checklist</span>
                        </button>
                      </div>

                      {/* Ruled Paper Writing / Interactive Checklist Area */}
                      <div className="flex-1 rounded-xl bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(120,96,70,0.09)_31px,rgba(120,96,70,0.09)_32px)] dark:bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(255,255,255,0.045)_31px,rgba(255,255,255,0.045)_32px)]">
                        {editorMode === 'write' ? (
                          <textarea
                            ref={contentTextareaRef}
                            value={draftContent}
                            onChange={(e) => handleContentChange(e.target.value)}
                            onBlur={flushPendingSave}
                            placeholder="Comece a escrever suas ideias, anotações ou linhas '- [ ] item' para criar um checklist interativo..."
                            aria-label="Conteúdo da anotação"
                            className="w-full min-h-[320px] bg-transparent text-sm sm:text-[15px] leading-8 text-[var(--text-main)] placeholder:text-[var(--text-muted)]/45 focus:outline-none resize-none overflow-hidden"
                          />
                        ) : (
                          <div className="min-h-[320px] text-sm sm:text-[15px] leading-8">
                            {draftContent.trim().length === 0 ? (
                              <button
                                type="button"
                                onClick={() => setEditorMode('write')}
                                className="w-full text-left text-[var(--text-muted)]/60 hover:text-[var(--text-muted)] transition-colors"
                              >
                                Folha vazia — clique aqui para começar a escrever...
                              </button>
                            ) : (
                              draftContent.split('\n').map((line, idx) => {
                                const uncheckedMatch = line.match(/^\s*-\s*\[\s\]\s*(.*)$/);
                                const checkedMatch = line.match(/^\s*-\s*\[x\]\s*(.*)$/i);

                                if (uncheckedMatch || checkedMatch) {
                                  const isChecked = Boolean(checkedMatch);
                                  const label = (
                                    checkedMatch?.[1] ??
                                    uncheckedMatch?.[1] ??
                                    ''
                                  ).trim();

                                  return (
                                    <button
                                      key={`${selectedNote.id}_row_${idx}`}
                                      type="button"
                                      onClick={() => toggleChecklistLineInNote(selectedNote, idx)}
                                      className="w-full flex items-start gap-2.5 text-left min-h-8 group hover:text-[var(--accent)] transition-colors"
                                    >
                                      {isChecked ? (
                                        <CheckSquare
                                          className="h-4 w-4 shrink-0 mt-2"
                                          style={{ color: 'var(--accent)' }}
                                        />
                                      ) : (
                                        <Square className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0 mt-2 transition-colors" />
                                      )}
                                      <span
                                        className={`min-w-0 flex-1 whitespace-normal break-words leading-8 ${
                                          isChecked
                                            ? 'line-through text-[var(--text-muted)] opacity-65'
                                            : 'text-[var(--text-main)]'
                                        }`}
                                      >
                                        {label || 'Item'}
                                      </span>
                                    </button>
                                  );
                                }

                                if (!line.trim()) {
                                  return <div key={`${selectedNote.id}_row_${idx}`} className="h-8" />;
                                }

                                return (
                                  <p
                                    key={`${selectedNote.id}_row_${idx}`}
                                    onClick={() => setEditorMode('write')}
                                    title="Clique para editar"
                                    className="cursor-text text-[var(--text-main)] whitespace-normal break-words leading-8"
                                  >
                                    {line}
                                  </p>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

