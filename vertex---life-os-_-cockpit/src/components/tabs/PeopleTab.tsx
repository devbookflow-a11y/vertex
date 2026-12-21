import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Cake,
  CalendarHeart,
  Gift,
  MessageCircle,
  Edit3,
  Trash2,
  ArrowUpRight,
  Search,
  X,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PERSON_RELATIONSHIP_LABELS,
  PersonEntry,
  PersonImportantDate,
  PersonRelationship,
  diffDaysBetweenKeys,
  formatMonthDayShortPT,
  generateId,
  getNextAnnualOccurrence,
  getTodayDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const RELATIONSHIPS: PersonRelationship[] = ['family', 'friends', 'academic_work', 'other'];

export const PeopleTab: React.FC = () => {
  const {
    state,
    addPerson,
    updatePerson,
    deletePerson,
    markPersonContactToday,
    addPersonGiftIdea,
    removePersonGiftIdea,
    promoteGiftIdeaToWishlist,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const [relFilter, setRelFilter] = useState<'all' | PersonRelationship>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [giftDrafts, setGiftDrafts] = useState<Record<string, string>>({});

  // Create / Edit Person Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<PersonEntry | null>(null);
  const [formName, setFormName] = useState('');
  const [formRel, setFormRel] = useState<PersonRelationship>('family');
  const [formBirthday, setFormBirthday] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formDates, setFormDates] = useState<PersonImportantDate[]>([]);
  const [newDateLabel, setNewDateLabel] = useState('');
  const [newDateValue, setNewDateValue] = useState('');

  // Upcoming Birthdays & Important Dates within next 30 days
  const upcomingEvents = useMemo(() => {
    const events: {
      id: string;
      personName: string;
      label: string;
      daysUntil: number;
      dateLabel: string;
      isBirthday: boolean;
    }[] = [];

    for (const person of state.people) {
      if (person.birthday) {
        const occ = getNextAnnualOccurrence(person.birthday, todayKey);
        if (occ && occ.daysUntil <= 30) {
          events.push({
            id: `${person.id}_bday`,
            personName: person.name,
            label: 'Aniversário',
            daysUntil: occ.daysUntil,
            dateLabel: formatMonthDayShortPT(person.birthday),
            isBirthday: true,
          });
        }
      }
      for (const imp of person.importantDates) {
        const occ = getNextAnnualOccurrence(imp.date, todayKey);
        if (occ && occ.daysUntil <= 30) {
          events.push({
            id: `${person.id}_${imp.id}`,
            personName: person.name,
            label: imp.label,
            daysUntil: occ.daysUntil,
            dateLabel: formatMonthDayShortPT(imp.date),
            isBirthday: false,
          });
        }
      }
    }

    return events.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [state.people, todayKey]);

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.people.filter((p) => {
      if (relFilter !== 'all' && p.relationship !== relFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.notes ?? '').toLowerCase().includes(q) &&
        !p.giftIdeas.some((g) => g.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [state.people, relFilter, searchQuery]);

  const openCreateSheet = () => {
    setEditingPerson(null);
    setFormName('');
    setFormRel('family');
    setFormBirthday('');
    setFormNotes('');
    setFormDates([]);
    setNewDateLabel('');
    setNewDateValue('');
    setSheetOpen(true);
  };

  const openEditSheet = (person: PersonEntry) => {
    setEditingPerson(person);
    setFormName(person.name);
    setFormRel(person.relationship);
    setFormBirthday(person.birthday ?? '');
    setFormNotes(person.notes ?? '');
    setFormDates(person.importantDates.map((d) => ({ ...d })));
    setNewDateLabel('');
    setNewDateValue('');
    setSheetOpen(true);
  };

  const handleAddImportantDate = () => {
    if (!newDateLabel.trim() || !newDateValue.trim()) return;
    setFormDates((prev) => [
      ...prev,
      { id: generateId('imp'), label: newDateLabel.trim(), date: newDateValue.trim() },
    ]);
    setNewDateLabel('');
    setNewDateValue('');
  };

  const handleSavePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    if (editingPerson) {
      updatePerson(editingPerson.id, {
        name: formName.trim(),
        relationship: formRel,
        birthday: formBirthday.trim() || undefined,
        importantDates: formDates,
        notes: formNotes.trim() || undefined,
      });
    } else {
      addPerson({
        name: formName.trim(),
        relationship: formRel,
        birthday: formBirthday.trim() || undefined,
        importantDates: formDates,
        giftIdeas: [],
        notes: formNotes.trim() || undefined,
      });
    }
    setSheetOpen(false);
  };

  const formatLastContact = (dateKey?: string) => {
    if (!dateKey) return 'Sem registro de contato';
    const days = diffDaysBetweenKeys(dateKey, todayKey);
    if (days <= 0) return 'Contato hoje';
    if (days === 1) return 'Contato ontem';
    return `Último contato há ${days} dias`;
  };

  return (
    <div className="space-y-5">
      {/* Header + Search & Relationship Filter */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Pessoas & Datas Importantes
              </h1>
              <p className="text-xs text-muted-foreground">
                CRM pessoal leve para aniversários, proximidade e ideias de presentes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateSheet}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Pessoa</span>
          </button>
        </div>

        {/* Upcoming 30-Day Birthdays & Important Dates Spotlight */}
        {upcomingEvents.length > 0 && (
          <div className="rounded-lg border border-primary/30 bg-[var(--primary-soft)]/35 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Cake className="h-3.5 w-3.5" />
              <span>Próximos Aniversários & Datas (30 dias)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{ev.personName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {ev.label} · {ev.dateLabel}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold tabular-nums shrink-0 ${
                      ev.daysUntil <= 3
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                        : 'bg-[var(--primary-soft)] text-primary'
                    }`}
                  >
                    {ev.daysUntil === 0
                      ? 'Hoje!'
                      : ev.daysUntil === 1
                        ? 'Amanhã'
                        : `Em ${ev.daysUntil}d`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRelFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                relFilter === 'all'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              Todos ({state.people.length})
            </button>
            {RELATIONSHIPS.map((rel) => (
              <button
                key={rel}
                type="button"
                onClick={() => setRelFilter(rel)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                  relFilter === rel
                    ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {PERSON_RELATIONSHIP_LABELS[rel]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar pessoa ou presente..."
              className="w-full h-9 rounded-lg border border-input bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
        </div>
      </section>

      {/* People Cards Grid */}
      {filteredPeople.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
          <Users className="h-7 w-7 text-muted-foreground/60 mx-auto" />
          <p className="text-sm font-semibold text-foreground">Nenhum contato encontrado</p>
          <p className="text-xs text-muted-foreground">
            Adicione familiares, amigos e colegas para lembrar aniversários e ideias de presentes.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredPeople.map((person) => {
            const bdayOcc = person.birthday
              ? getNextAnnualOccurrence(person.birthday, todayKey)
              : null;
            const giftDraft = giftDrafts[person.id] ?? '';

            return (
              <article key={person.id} className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
                {/* Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {PERSON_RELATIONSHIP_LABELS[person.relationship]}
                      </span>
                      {person.birthday && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-primary tabular-nums">
                          <Cake className="h-3 w-3" />
                          {formatMonthDayShortPT(person.birthday)}
                          {bdayOcc && bdayOcc.daysUntil <= 30 && (
                            <span>
                              · {bdayOcc.daysUntil === 0 ? 'Hoje!' : `em ${bdayOcc.daysUntil}d`}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold tracking-tight text-foreground">
                      {person.name}
                    </h2>
                    {person.notes && (
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        {person.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditSheet(person)}
                    aria-label={`Editar ${person.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Important Dates */}
                {person.importantDates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {person.importantDates.map((dt) => (
                      <span
                        key={dt.id}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/35 px-2.5 py-1 text-[11px] text-foreground tabular-nums"
                      >
                        <CalendarHeart className="h-3 w-3 text-primary" />
                        <span>{dt.label}:</span>
                        <span className="font-semibold">{formatMonthDayShortPT(dt.date)}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Gift Ideas with 1-tap Promote to Wishlist */}
                <div className="rounded-xl border border-border bg-secondary/60 p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Gift className="h-3.5 w-3.5 text-primary" />
                    <span>Ideias de Presentes ({person.giftIdeas.length})</span>
                  </div>

                  {person.giftIdeas.length > 0 && (
                    <div className="space-y-1.5">
                      {person.giftIdeas.map((idea, idx) => (
                        <div
                          key={`${person.id}_gift_${idx}`}
                          className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-foreground truncate">{idea}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => promoteGiftIdeaToWishlist(person.id, idea)}
                              title="Enviar para Lista de Desejos"
                              className="inline-flex items-center gap-0.5 rounded bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                            >
                              <span>Desejos</span>
                              <ArrowUpRight className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePersonGiftIdea(person.id, idx)}
                              aria-label="Remover ideia de presente"
                              className="p-0.5 text-muted-foreground hover:text-destructive"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!giftDraft.trim()) return;
                      addPersonGiftIdea(person.id, giftDraft);
                      setGiftDrafts((prev) => ({ ...prev, [person.id]: '' }));
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={giftDraft}
                      onChange={(e) =>
                        setGiftDrafts((prev) => ({ ...prev, [person.id]: e.target.value }))
                      }
                      placeholder="+ Anotar ideia de presente..."
                      className="flex-1 h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                    />
                    <button
                      type="submit"
                      disabled={!giftDraft.trim()}
                      className="h-8 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary disabled:opacity-40 transition-colors"
                    >
                      Salvar
                    </button>
                  </form>
                </div>

                {/* Footer: Last Contact + Quick Log Contact Today */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatLastContact(person.lastContactDate)}
                  </span>
                  <button
                    type="button"
                    onClick={() => markPersonContactToday(person.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      person.lastContactDate === todayKey
                        ? 'bg-success-soft text-success border border-success/30'
                        : 'border border-border bg-secondary text-foreground hover:bg-accent/60 hover:border-primary/40'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>
                      {person.lastContactDate === todayKey
                        ? 'Contato registrado hoje'
                        : 'Marcar Contato Hoje'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Person Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingPerson ? 'Editar Contato' : 'Nova Pessoa'}
        subtitle="Mantenha datas importantes, proximidade e notas de relacionamento"
        footer={
          <>
            {editingPerson && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deletePerson(editingPerson.id);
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
              form="person-edit-form"
              disabled={!formName.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingPerson ? 'Salvar Alterações' : 'Adicionar Pessoa'}
            </button>
          </>
        }
      >
        <form id="person-edit-form" onSubmit={handleSavePerson} className="space-y-4">
          <div>
            <FieldLabel htmlFor="person-name-input" required>
              Nome
            </FieldLabel>
            <TactileInput
              id="person-name-input"
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ex.: Ana, Prof. Marcos..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Vínculo</FieldLabel>
              <select
                value={formRel}
                onChange={(e) => setFormRel(e.target.value as PersonRelationship)}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              >
                {RELATIONSHIPS.map((r) => (
                  <option key={r} value={r}>
                    {PERSON_RELATIONSHIP_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="person-bday-input">Aniversário (MM-DD ou Data)</FieldLabel>
              <TactileInput
                id="person-bday-input"
                type="text"
                value={formBirthday}
                onChange={(e) => setFormBirthday(e.target.value)}
                placeholder="Ex.: 05-14 ou 1990-05-14"
                className="tabular-nums"
              />
            </div>
          </div>

          {/* Important Dates Builder */}
          <div className="space-y-2 pt-2 border-t border-border">
            <FieldLabel>Outras Datas Importantes (Opcional)</FieldLabel>
            <div className="flex flex-col sm:flex-row gap-2">
              <TactileInput
                type="text"
                value={newDateLabel}
                onChange={(e) => setNewDateLabel(e.target.value)}
                placeholder="Ex.: Aniversário de casamento"
                className="flex-1"
              />
              <div className="flex gap-2">
                <TactileInput
                  type="text"
                  value={newDateValue}
                  onChange={(e) => setNewDateValue(e.target.value)}
                  placeholder="MM-DD"
                  className="w-28 tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddImportantDate}
                  disabled={!newDateLabel.trim() || !newDateValue.trim()}
                  className="h-10 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40"
                >
                  + Add
                </button>
              </div>
            </div>
            {formDates.length > 0 && (
              <div className="space-y-1">
                {formDates.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                  >
                    <span className="truncate">
                      {d.label} · <strong className="tabular-nums">{d.date}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFormDates((prev) => prev.filter((x) => x.id !== d.id))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="person-notes-input">Notas (Opcional)</FieldLabel>
            <textarea
              id="person-notes-input"
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Preferências, assuntos para conversar, observações..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"
            />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
