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

const RELATIONSHIPS: PersonRelationship[] = ['family', 'friends', 'academic_work', 'other'];

function getRelationshipDotColor(rel: PersonRelationship): string {
  switch (rel) {
    case 'family':
      return 'var(--coral)';
    case 'friends':
      return 'var(--accent)';
    case 'academic_work':
      return '#F9D354';
    default:
      return 'var(--text-muted)';
  }
}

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
      relationship: PersonRelationship;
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
            relationship: person.relationship,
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
            relationship: person.relationship,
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

  const countsByRel = useMemo(() => {
    const map: Record<PersonRelationship, number> = {
      family: 0,
      friends: 0,
      academic_work: 0,
      other: 0,
    };
    for (const p of state.people) {
      map[p.relationship] = (map[p.relationship] ?? 0) + 1;
    }
    return map;
  }, [state.people]);

  const totalGiftIdeas = useMemo(
    () => state.people.reduce((sum, p) => sum + p.giftIdeas.length, 0),
    [state.people]
  );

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
    return `Último contato há ${days}d`;
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            RELACIONAMENTOS & DATAS
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-tight">
            Pessoas
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            CRM pessoal leve para aniversários, proximidade, notas completas e ideias de presentes.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateSheet}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Nova Pessoa</span>
        </button>
      </header>

      {/* Top KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Contatos
          </span>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {state.people.length}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">círculo pessoal e profissional</p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Próximas Datas (30d)
            </span>
            <Cake className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          </div>
          <p
            className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
            style={{ color: upcomingEvents.length > 0 ? 'var(--accent)' : 'var(--text-main)' }}
          >
            {upcomingEvents.length}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            {upcomingEvents[0]
              ? `Mais próxima: ${upcomingEvents[0].personName} (${upcomingEvents[0].dateLabel})`
              : 'Nenhum aniversário nos próximos 30 dias'}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Ideias de Presente
            </span>
            <Gift className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {totalGiftIdeas}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">salvas para envio rápido à lista</p>
        </div>
      </section>

      {/* Upcoming 30-Day Birthdays & Important Dates Bento Spotlight */}
      {upcomingEvents.length > 0 && (
        <section className="bento rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--card-border)]">
            <div className="flex items-center gap-2 min-w-0">
              <Cake className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <h2 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Próximos Aniversários & Datas (30 dias)
              </h2>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums shrink-0">
              {upcomingEvents.length}
            </span>
          </div>

          <div className="divide-y divide-[var(--card-border)]">
            {upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0 mt-1.5"
                    style={{ backgroundColor: getRelationshipDotColor(ev.relationship) }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {ev.personName}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                      {ev.label} • <span className="font-mono tabular-nums">{ev.dateLabel}</span>
                    </p>
                  </div>
                </div>
                <span
                  className="font-mono text-xs font-semibold tabular-nums shrink-0"
                  style={{ color: ev.daysUntil <= 3 ? 'var(--coral)' : 'var(--accent)' }}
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
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="bento rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRelFilter('all')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
              relFilter === 'all'
                ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]'
                : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
            }`}
          >
            <span>Todos</span>
            <span className="font-mono text-[11px] opacity-80 tabular-nums">
              {state.people.length}
            </span>
          </button>

          {RELATIONSHIPS.map((rel) => {
            const active = relFilter === rel;
            return (
              <button
                key={rel}
                type="button"
                onClick={() => setRelFilter(rel)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                    : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: getRelationshipDotColor(rel) }}
                  aria-hidden="true"
                />
                <span>{PERSON_RELATIONSHIP_LABELS[rel]}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {countsByRel[rel]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar pessoa, nota ou presente..."
            className="w-full h-9 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </section>

      {/* People Cards Grid */}
      {filteredPeople.length === 0 ? (
        <section className="bento rounded-2xl p-10 text-center space-y-3">
          <Users className="h-7 w-7 text-[var(--text-muted)] opacity-60 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-main)]">Nenhum contato encontrado</p>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
            Adicione familiares, amigos e colegas para lembrar aniversários, notas e ideias de
            presentes.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredPeople.map((person) => {
            const bdayOcc = person.birthday
              ? getNextAnnualOccurrence(person.birthday, todayKey)
              : null;
            const giftDraft = giftDrafts[person.id] ?? '';
            const contactedToday = person.lastContactDate === todayKey;

            return (
              <article
                key={person.id}
                className="bento rounded-2xl p-5 flex flex-col gap-4 h-auto"
              >
                {/* Header: 6px Colored Relationship Dot + Metadata + Full Name & Notes */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)]">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: getRelationshipDotColor(person.relationship) }}
                          aria-hidden="true"
                        />
                        <span>{PERSON_RELATIONSHIP_LABELS[person.relationship]}</span>
                      </span>
                      {person.birthday && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--accent)]">
                            <Cake className="h-3 w-3 shrink-0" />
                            <span>{formatMonthDayShortPT(person.birthday)}</span>
                            {bdayOcc && bdayOcc.daysUntil <= 30 && (
                              <span
                                style={{
                                  color:
                                    bdayOcc.daysUntil <= 3 ? 'var(--coral)' : 'var(--accent)',
                                }}
                              >
                                ({bdayOcc.daysUntil === 0 ? 'Hoje!' : `em ${bdayOcc.daysUntil}d`})
                              </span>
                            )}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {person.name}
                    </h2>

                    {person.notes && (
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-relaxed">
                        {person.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditSheet(person)}
                    aria-label={`Editar ${person.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Important Dates (hairline-separated, full wrapping) */}
                {person.importantDates.length > 0 && (
                  <div className="pt-3 border-t border-[var(--card-border)] flex flex-wrap gap-x-4 gap-y-1.5">
                    {person.importantDates.map((dt) => (
                      <span
                        key={dt.id}
                        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-main)]"
                      >
                        <CalendarHeart className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span className="whitespace-normal break-words leading-snug">
                          {dt.label}:
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatMonthDayShortPT(dt.date)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Gift Ideas (hairline-divided unified list, zero nested cards) */}
                <div className="pt-3.5 border-t border-[var(--card-border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                      <span>Ideias de Presentes</span>
                    </span>
                    <span className="font-mono tabular-nums">{person.giftIdeas.length}</span>
                  </div>

                  {person.giftIdeas.length > 0 && (
                    <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                      {person.giftIdeas.map((idea, idx) => (
                        <div
                          key={`${person.id}_gift_${idx}`}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <span className="text-[var(--text-main)] whitespace-normal break-words leading-snug flex-1 min-w-0">
                            {idea}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => promoteGiftIdeaToWishlist(person.id, idea)}
                              title="Enviar para Lista de Desejos"
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--accent-tint)] px-2 py-1 text-[10px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                            >
                              <span>Desejos</span>
                              <ArrowUpRight className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePersonGiftIdea(person.id, idx)}
                              aria-label="Remover ideia de presente"
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors"
                            >
                              <X className="h-3.5 w-3.5" />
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
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={giftDraft}
                      onChange={(e) =>
                        setGiftDrafts((prev) => ({ ...prev, [person.id]: e.target.value }))
                      }
                      placeholder="+ Anotar ideia de presente..."
                      className="flex-1 h-8 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      disabled={!giftDraft.trim()}
                      className="h-8 rounded-lg border border-[var(--card-border)] px-3 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40 transition-colors shrink-0"
                    >
                      Salvar
                    </button>
                  </form>
                </div>

                {/* Footer: Last Contact + Quick Log Contact Today */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--card-border)]">
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatLastContact(person.lastContactDate)}
                  </span>
                  <button
                    type="button"
                    onClick={() => markPersonContactToday(person.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors"
                    style={
                      contactedToday
                        ? {
                            borderColor: 'var(--lime)',
                            color: 'var(--lime)',
                            backgroundColor: 'transparent',
                          }
                        : {
                            borderColor: 'var(--card-border)',
                            color: 'var(--text-main)',
                            backgroundColor: 'transparent',
                          }
                    }
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {contactedToday ? 'Contato registrado hoje' : 'Marcar Contato Hoje'}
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
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="person-edit-form"
              disabled={!formName.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40 transition-all shrink-0"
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
                className="w-full h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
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
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Important Dates Builder */}
          <div className="space-y-2 pt-3 border-t border-[var(--card-border)]">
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
                  className="w-28 font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddImportantDate}
                  disabled={!newDateLabel.trim() || !newDateValue.trim()}
                  className="h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] disabled:opacity-40"
                >
                  + Add
                </button>
              </div>
            </div>
            {formDates.length > 0 && (
              <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                {formDates.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="whitespace-normal break-words leading-snug flex-1 min-w-0 text-[var(--text-main)]">
                      {d.label} • <strong className="font-mono tabular-nums">{d.date}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFormDates((prev) => prev.filter((x) => x.id !== d.id))}
                      className="text-[var(--text-muted)] hover:text-[var(--coral)]"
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
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Preferências, assuntos para conversar, observações..."
              className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none leading-relaxed"
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
