import React, { useMemo, useState } from 'react';
import {
  Plane,
  Plus,
  Calendar,
  MapPin,
  Briefcase,
  Link2,
  ExternalLink,
  Check,
  RotateCcw,
  Trash2,
  Edit3,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  TRIP_STATUS_LABELS,
  Trip,
  TripStatus,
  addDaysToDateKey,
  diffDaysBetweenKeys,
  formatDateKeyShortPT,
  formatSafeUrl,
  generateId,
  getTodayDateKey,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

type TripDetailTab = 'itinerary' | 'packing' | 'links';

const TRIP_STATUSES: TripStatus[] = ['planning', 'upcoming', 'completed'];

export const TripsTab: React.FC = () => {
  const {
    state,
    addTrip,
    updateTrip,
    deleteTrip,
    toggleTripPackingItem,
    resetTripPackingList,
    showToast,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    () => state.trips[0]?.id ?? null
  );
  const [detailTab, setDetailTab] = useState<TripDetailTab>('itinerary');

  // Create / Edit Trip Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [formDestination, setFormDestination] = useState('');
  const [formStartDate, setFormStartDate] = useState(addDaysToDateKey(todayKey, 14));
  const [formEndDate, setFormEndDate] = useState(addDaysToDateKey(todayKey, 17));
  const [formStatus, setFormStatus] = useState<TripStatus>('planning');

  // Inline sub-item add forms
  const [newDayLabel, setNewDayLabel] = useState('');
  const [newDayActivities, setNewDayActivities] = useState('');
  const [newPackCategory, setNewPackCategory] = useState('Roupas');
  const [newPackItem, setNewPackItem] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const sortedTrips = useMemo(() => {
    return [...state.trips].sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (b.status === 'completed' && a.status !== 'completed') return -1;
      return a.startDate.localeCompare(b.startDate);
    });
  }, [state.trips]);

  const activeTrip = useMemo(() => {
    if (sortedTrips.length === 0) return null;
    return sortedTrips.find((t) => t.id === selectedTripId) ?? sortedTrips[0];
  }, [sortedTrips, selectedTripId]);

  const packingByCategory = useMemo(() => {
    if (!activeTrip) return [];
    const map = new Map<string, typeof activeTrip.packingList>();
    for (const item of activeTrip.packingList) {
      const cat = item.category.trim() || 'Geral';
      const arr = map.get(cat) ?? [];
      arr.push(item);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [activeTrip]);

  const openCreateSheet = () => {
    setEditingTrip(null);
    setFormDestination('');
    setFormStartDate(addDaysToDateKey(todayKey, 14));
    setFormEndDate(addDaysToDateKey(todayKey, 17));
    setFormStatus('planning');
    setSheetOpen(true);
  };

  const openEditSheet = (trip: Trip) => {
    setEditingTrip(trip);
    setFormDestination(trip.destination);
    setFormStartDate(trip.startDate);
    setFormEndDate(trip.endDate);
    setFormStatus(trip.status);
    setSheetOpen(true);
  };

  const handleSaveTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDestination.trim()) return;
    const safeEnd = formEndDate >= formStartDate ? formEndDate : formStartDate;

    if (editingTrip) {
      updateTrip(editingTrip.id, {
        destination: formDestination.trim(),
        startDate: formStartDate,
        endDate: safeEnd,
        status: formStatus,
      });
      showToast('Viagem atualizada.', 'success');
    } else {
      const created = addTrip({
        destination: formDestination.trim(),
        startDate: formStartDate,
        endDate: safeEnd,
        status: formStatus,
        itinerary: [{ id: generateId('it'), dayLabel: 'Dia 1 — Chegada', activities: '' }],
        packingList: [
          { id: generateId('pk'), category: 'Documentos', item: 'RG / CNH e vouchers', packed: false },
          { id: generateId('pk'), category: 'Tech', item: 'Carregador de celular e fone', packed: false },
        ],
        links: [],
      });
      setSelectedTripId(created.id);
    }
    setSheetOpen(false);
  };

  const handleAddItineraryDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !newDayLabel.trim()) return;
    updateTrip(activeTrip.id, {
      itinerary: [
        ...activeTrip.itinerary,
        {
          id: generateId('it'),
          dayLabel: newDayLabel.trim(),
          activities: newDayActivities.trim(),
        },
      ],
    });
    setNewDayLabel('');
    setNewDayActivities('');
  };

  const handleAddPackingItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !newPackItem.trim()) return;
    updateTrip(activeTrip.id, {
      packingList: [
        ...activeTrip.packingList,
        {
          id: generateId('pk'),
          category: newPackCategory.trim() || 'Geral',
          item: newPackItem.trim(),
          packed: false,
        },
      ],
    });
    setNewPackItem('');
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !newLinkLabel.trim() || !newLinkUrl.trim()) return;
    updateTrip(activeTrip.id, {
      links: [
        ...activeTrip.links,
        {
          id: generateId('tl'),
          label: newLinkLabel.trim(),
          url: newLinkUrl.trim(),
        },
      ],
    });
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const getTripCountdownBadge = (trip: Trip) => {
    if (trip.status === 'completed') {
      return {
        label: 'Realizada',
        className: 'bg-muted text-muted-foreground',
      };
    }
    const diffStart = diffDaysBetweenKeys(todayKey, trip.startDate);
    const diffEnd = diffDaysBetweenKeys(todayKey, trip.endDate);
    if (diffStart > 0) {
      return {
        label: diffStart === 1 ? 'Falta 1 dia' : `Faltam ${diffStart} dias`,
        className: 'bg-[var(--primary-soft)] text-primary',
      };
    }
    if (diffEnd >= 0) {
      return {
        label: 'Em andamento',
        className: 'bg-success-soft text-success border border-success/30',
      };
    }
    return {
      label: 'Encerrada',
      className: 'bg-muted text-muted-foreground',
    };
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Plane className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Planejador de Viagens
              </h1>
              <p className="text-xs text-muted-foreground">
                Roteiros enxutos, checklists de bagagem reutilizáveis e reservas em um só lugar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateSheet}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Viagem</span>
          </button>
        </div>
      </section>

      {sortedTrips.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
          <Plane className="h-7 w-7 text-muted-foreground/60 mx-auto" />
          <p className="text-sm font-semibold text-foreground">Nenhuma viagem planejada ainda</p>
          <p className="text-xs text-muted-foreground">
            Crie sua próxima viagem de lazer, trabalho ou congresso para montar roteiro e bagagem.
          </p>
          <button
            type="button"
            onClick={openCreateSheet}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Criar primeira viagem</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Trips List */}
          <section className="lg:col-span-4 space-y-2.5">
            {sortedTrips.map((trip) => {
              const selected = activeTrip?.id === trip.id;
              const badge = getTripCountdownBadge(trip);
              const packedCount = trip.packingList.filter((p) => p.packed).length;
              const totalPack = trip.packingList.length;

              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(trip.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all duration-150 space-y-2 ${
                    selected
                      ? 'border-primary bg-[var(--primary-soft)]/35 shadow-sm'
                      : 'border-border bg-card hover:bg-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold tabular-nums ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {TRIP_STATUS_LABELS[trip.status]}
                    </span>
                  </div>

                  <h2 className="text-sm font-semibold text-foreground leading-snug">
                    {trip.destination}
                  </h2>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateKeyShortPT(trip.startDate)} → {formatDateKeyShortPT(trip.endDate)}
                    </span>
                    {totalPack > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3 w-3" />
                        {packedCount}/{totalPack}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Right Column: Selected Trip Workspace with 3 Internal Tabs */}
          {activeTrip && (
            <section className={`lg:col-span-8 ${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        getTripCountdownBadge(activeTrip).className
                      }`}
                    >
                      {getTripCountdownBadge(activeTrip).label}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDateKeyShortPT(activeTrip.startDate)} →{' '}
                      {formatDateKeyShortPT(activeTrip.endDate)}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-foreground">
                    {activeTrip.destination}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => openEditSheet(activeTrip)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors min-h-[34px]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Editar Viagem</span>
                </button>
              </div>

              {/* 3 Internal Tabs: Roteiro | Bagagem | Reservas & Links */}
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
                {(
                  [
                    {
                      id: 'itinerary',
                      label: `Roteiro (${activeTrip.itinerary.length})`,
                      icon: MapPin,
                    },
                    {
                      id: 'packing',
                      label: `Bagagem (${activeTrip.packingList.filter((p) => p.packed).length}/${activeTrip.packingList.length})`,
                      icon: Briefcase,
                    },
                    {
                      id: 'links',
                      label: `Reservas (${activeTrip.links.length})`,
                      icon: Link2,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 text-xs font-medium tabular-nums transition-all truncate ${
                        detailTab === tab.id
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 hidden sm:block" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: ROTEIRO */}
              {detailTab === 'itinerary' && (
                <div className="space-y-3">
                  {activeTrip.itinerary.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Nenhum dia no roteiro ainda. Adicione abaixo o plano de cada dia.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {activeTrip.itinerary.map((day) => (
                        <div
                          key={day.id}
                          className="rounded-lg border border-border bg-background p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-primary">
                              {day.dayLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateTrip(activeTrip.id, {
                                  itinerary: activeTrip.itinerary.filter((d) => d.id !== day.id),
                                })
                              }
                              aria-label={`Remover ${day.dayLabel}`}
                              className="text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={day.activities}
                            onChange={(e) =>
                              updateTrip(activeTrip.id, {
                                itinerary: activeTrip.itinerary.map((d) =>
                                  d.id === day.id ? { ...d, activities: e.target.value } : d
                                ),
                              })
                            }
                            placeholder="Descreva horários, passeios, restaurantes ou palestras deste dia..."
                            className="w-full rounded-md border border-transparent hover:border-border focus:border-primary bg-muted/25 px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleAddItineraryDay}
                    className="rounded-lg border border-border bg-muted/30 p-3 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row gap-2">
                      <TactileInput
                        type="text"
                        value={newDayLabel}
                        onChange={(e) => setNewDayLabel(e.target.value)}
                        placeholder={`Ex.: Dia ${activeTrip.itinerary.length + 1} — Passeio`}
                        className="sm:w-56"
                      />
                      <TactileInput
                        type="text"
                        value={newDayActivities}
                        onChange={(e) => setNewDayActivities(e.target.value)}
                        placeholder="Atividades principais do dia..."
                        className="flex-1"
                      />
                      <button
                        type="submit"
                        disabled={!newDayLabel.trim()}
                        className="h-10 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
                      >
                        + Dia
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 2: BAGAGEM (CHECKLIST REUTILIZÁVEL) */}
              {detailTab === 'packing' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {activeTrip.packingList.filter((p) => p.packed).length} de{' '}
                      {activeTrip.packingList.length} itens na mala
                    </span>
                    {activeTrip.packingList.some((p) => p.packed) && (
                      <button
                        type="button"
                        onClick={() => resetTripPackingList(activeTrip.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-primary" />
                        <span>Resetar checklist</span>
                      </button>
                    )}
                  </div>

                  {packingByCategory.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Checklist vazio. Adicione itens de bagagem abaixo.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {packingByCategory.map(([category, items]) => (
                        <div key={category} className="space-y-1.5">
                          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {category}
                          </h3>
                          <div className="space-y-1">
                            {items.map((pk) => (
                              <div
                                key={pk.id}
                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                                  pk.packed
                                    ? 'border-border/70 bg-secondary/40'
                                    : 'border-border bg-secondary/60 hover:bg-accent/40'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleTripPackingItem(activeTrip.id, pk.id)}
                                  className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                                >
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                      pk.packed
                                        ? 'bg-success border-success text-[#050507]'
                                        : 'border-input bg-card'
                                    }`}
                                  >
                                    {pk.packed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                  </span>
                                  <span
                                    className={`text-xs sm:text-sm truncate ${
                                      pk.packed
                                        ? 'line-through text-muted-foreground'
                                        : 'text-foreground font-medium'
                                    }`}
                                  >
                                    {pk.item}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateTrip(activeTrip.id, {
                                      packingList: activeTrip.packingList.filter(
                                        (x) => x.id !== pk.id
                                      ),
                                    })
                                  }
                                  aria-label={`Remover ${pk.item}`}
                                  className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleAddPackingItem}
                    className="rounded-lg border border-border bg-muted/30 p-3 flex flex-col sm:flex-row gap-2"
                  >
                    <select
                      value={newPackCategory}
                      onChange={(e) => setNewPackCategory(e.target.value)}
                      className="h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground sm:w-36"
                    >
                      <option value="Documentos">Documentos</option>
                      <option value="Roupas">Roupas</option>
                      <option value="Tech">Tech</option>
                      <option value="Higiene">Higiene</option>
                      <option value="Geral">Geral</option>
                    </select>
                    <TactileInput
                      type="text"
                      value={newPackItem}
                      onChange={(e) => setNewPackItem(e.target.value)}
                      placeholder="Adicionar item à mala..."
                      className="flex-1"
                    />
                    <button
                      type="submit"
                      disabled={!newPackItem.trim()}
                      className="h-10 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
                    >
                      + Item
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: RESERVAS & LINKS */}
              {detailTab === 'links' && (
                <div className="space-y-3">
                  {activeTrip.links.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Adicione vouchers, reservas de hotel, passagens ou rotas no mapa.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeTrip.links.map((lk) => {
                        const safe = formatSafeUrl(lk.url);
                        return (
                          <div
                            key={lk.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-foreground truncate">
                                {lk.label}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">{lk.url}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {safe && (
                                <a
                                  href={safe}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-primary hover:border-primary/50"
                                >
                                  <span>Abrir</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateTrip(activeTrip.id, {
                                    links: activeTrip.links.filter((x) => x.id !== lk.id),
                                  })
                                }
                                aria-label={`Remover link ${lk.label}`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={handleAddLink}
                    className="rounded-lg border border-border bg-muted/30 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <TactileInput
                        type="text"
                        value={newLinkLabel}
                        onChange={(e) => setNewLinkLabel(e.target.value)}
                        placeholder="Ex.: Voucher Pousada / Passagem"
                      />
                      <DeepLinkInput
                        value={newLinkUrl}
                        onChange={setNewLinkUrl}
                        placeholder="https://booking.com/..."
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!newLinkLabel.trim() || !newLinkUrl.trim()}
                      className="h-9 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
                    >
                      + Adicionar Reserva / Link
                    </button>
                  </form>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Create / Edit Trip Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingTrip ? 'Editar Viagem' : 'Nova Viagem'}
        subtitle="Defina destino, período e status da viagem"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingTrip && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteTrip(editingTrip.id);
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
              form="trip-edit-form"
              disabled={!formDestination.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingTrip ? 'Salvar Alterações' : 'Criar Viagem'}
            </button>
          </>
        }
      >
        <form id="trip-edit-form" onSubmit={handleSaveTrip} className="space-y-4">
          <div>
            <FieldLabel htmlFor="trip-dest-input" required>
              Destino / Título
            </FieldLabel>
            <TactileInput
              id="trip-dest-input"
              type="text"
              required
              value={formDestination}
              onChange={(e) => setFormDestination(e.target.value)}
              placeholder="Ex.: Congresso Nacional, Férias na Praia..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="trip-start-input">Ida</FieldLabel>
              <TactileInput
                id="trip-start-input"
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="trip-end-input">Volta</FieldLabel>
              <TactileInput
                id="trip-end-input"
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Status</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
              {TRIP_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFormStatus(st)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-all ${
                    formStatus === st
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {TRIP_STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
