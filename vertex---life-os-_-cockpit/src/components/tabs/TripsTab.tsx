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

type TripDetailTab = 'itinerary' | 'packing' | 'links';

const TRIP_STATUSES: TripStatus[] = ['planning', 'upcoming', 'completed'];

function getTripStatusDot(status: TripStatus): string {
  if (status === 'completed') return 'var(--lime)';
  if (status === 'upcoming') return 'var(--accent)';
  return 'var(--text-muted)';
}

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

  const tripMetrics = useMemo(() => {
    const activeTrips = sortedTrips.filter((t) => t.status !== 'completed');
    const nextUpcoming = activeTrips.find((t) => diffDaysBetweenKeys(todayKey, t.endDate) >= 0) ?? null;
    const nextCountdown = nextUpcoming
      ? diffDaysBetweenKeys(todayKey, nextUpcoming.startDate)
      : null;

    const targetTrip = activeTrip ?? nextUpcoming;
    const packedCount = targetTrip ? targetTrip.packingList.filter((p) => p.packed).length : 0;
    const totalPack = targetTrip ? targetTrip.packingList.length : 0;
    const packPct = totalPack > 0 ? Math.round((packedCount / totalPack) * 100) : 0;

    return {
      total: sortedTrips.length,
      activeCount: activeTrips.length,
      nextUpcoming,
      nextCountdown,
      packedCount,
      totalPack,
      packPct,
    };
  }, [sortedTrips, activeTrip, todayKey]);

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
          {
            id: generateId('pk'),
            category: 'Documentos',
            item: 'RG / CNH e vouchers',
            packed: false,
          },
          {
            id: generateId('pk'),
            category: 'Tech',
            item: 'Carregador de celular e fone',
            packed: false,
          },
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

  const getTripCountdownMeta = (trip: Trip) => {
    if (trip.status === 'completed') {
      return { label: 'Realizada', color: 'var(--lime)' };
    }
    const diffStart = diffDaysBetweenKeys(todayKey, trip.startDate);
    const diffEnd = diffDaysBetweenKeys(todayKey, trip.endDate);
    if (diffStart > 0) {
      return {
        label: diffStart === 1 ? 'Falta 1d' : `Faltam ${diffStart}d`,
        color: 'var(--accent)',
      };
    }
    if (diffEnd >= 0) {
      return { label: 'Em andamento', color: 'var(--lime)' };
    }
    return { label: 'Encerrada', color: 'var(--text-muted)' };
  };

  const activePackedCount = activeTrip
    ? activeTrip.packingList.filter((p) => p.packed).length
    : 0;
  const activeTotalPack = activeTrip ? activeTrip.packingList.length : 0;
  const activePackPct =
    activeTotalPack > 0 ? Math.round((activePackedCount / activeTotalPack) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            ROTEIROS & BAGAGEM
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-tight">
            Viagens
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Roteiros enxutos, checklists de bagagem reutilizáveis e reservas em um só lugar.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateSheet}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Nova Viagem</span>
        </button>
      </header>

      {/* Top KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Viagens Ativas
          </span>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {tripMetrics.activeCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {tripMetrics.total} {tripMetrics.total === 1 ? 'registrada' : 'registradas'} no total
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Próximo Embarque
          </span>
          <p
            className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
            style={{ color: tripMetrics.nextUpcoming ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {tripMetrics.nextUpcoming
              ? tripMetrics.nextCountdown !== null && tripMetrics.nextCountdown > 0
                ? `${tripMetrics.nextCountdown}d`
                : 'Agora'
              : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            {tripMetrics.nextUpcoming
              ? `${tripMetrics.nextUpcoming.destination} • ${formatDateKeyShortPT(tripMetrics.nextUpcoming.startDate)}`
              : 'Nenhuma viagem futura agendada'}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Checklist da Mala
          </span>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] tabular-nums">
            {tripMetrics.packedCount}/{tripMetrics.totalPack}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${tripMetrics.packPct}%`,
                backgroundColor: tripMetrics.packPct >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>
      </section>

      {sortedTrips.length === 0 ? (
        <section className="bento rounded-2xl p-10 text-center space-y-3">
          <Plane className="h-7 w-7 text-[var(--text-muted)] opacity-60 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Nenhuma viagem planejada ainda
          </p>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
            Crie sua próxima viagem de lazer, trabalho ou congresso para montar roteiro e bagagem.
          </p>
          <button
            type="button"
            onClick={openCreateSheet}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Criar primeira viagem</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Trips Selector List */}
          <section className="lg:col-span-4 space-y-3">
            {sortedTrips.map((trip) => {
              const selected = activeTrip?.id === trip.id;
              const countdown = getTripCountdownMeta(trip);
              const packedCount = trip.packingList.filter((p) => p.packed).length;
              const totalPack = trip.packingList.length;

              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(trip.id)}
                  className={`bento w-full rounded-2xl p-5 text-left transition-all duration-150 space-y-2.5 h-auto ${
                    selected
                      ? '!border-[var(--accent)] bg-[var(--accent-tint)]/40'
                      : 'hover:border-[var(--card-hover)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: getTripStatusDot(trip.status) }}
                        aria-hidden="true"
                      />
                      <span>{TRIP_STATUS_LABELS[trip.status]}</span>
                    </span>
                    <span
                      className="font-mono font-semibold tabular-nums"
                      style={{ color: countdown.color }}
                    >
                      {countdown.label}
                    </span>
                  </div>

                  <h2 className="text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {trip.destination}
                  </h2>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)] text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>
                        {formatDateKeyShortPT(trip.startDate)} →{' '}
                        {formatDateKeyShortPT(trip.endDate)}
                      </span>
                    </span>
                    {totalPack > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3 w-3 shrink-0" />
                        <span>
                          {packedCount}/{totalPack}
                        </span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Right Column: Selected Trip Workspace */}
          {activeTrip && (
            <section className="lg:col-span-8 bento rounded-2xl p-5 space-y-5 h-auto">
              {/* Trip Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--card-border)]">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: getTripStatusDot(activeTrip.status) }}
                        aria-hidden="true"
                      />
                      <span>{TRIP_STATUS_LABELS[activeTrip.status]}</span>
                    </span>
                    <span aria-hidden="true">•</span>
                    <span
                      className="font-mono font-semibold tabular-nums"
                      style={{ color: getTripCountdownMeta(activeTrip).color }}
                    >
                      {getTripCountdownMeta(activeTrip).label}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="font-mono tabular-nums">
                      {formatDateKeyShortPT(activeTrip.startDate)} →{' '}
                      {formatDateKeyShortPT(activeTrip.endDate)}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                    {activeTrip.destination}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => openEditSheet(activeTrip)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[34px] shrink-0"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Editar Viagem</span>
                </button>
              </div>

              {/* 3 Internal Section Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'itinerary',
                      label: 'Roteiro',
                      count: `${activeTrip.itinerary.length}`,
                      icon: MapPin,
                    },
                    {
                      id: 'packing',
                      label: 'Bagagem',
                      count: `${activePackedCount}/${activeTotalPack}`,
                      icon: Briefcase,
                    },
                    {
                      id: 'links',
                      label: 'Reservas & Links',
                      count: `${activeTrip.links.length}`,
                      icon: Link2,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = detailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                          : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{tab.label}</span>
                      <span className="font-mono text-[11px] opacity-80 tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: ROTEIRO (Unified hairline-divided list) */}
              {detailTab === 'itinerary' && (
                <div className="space-y-4">
                  {activeTrip.itinerary.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)] border-t border-b border-[var(--card-border)]">
                      Nenhum dia no roteiro ainda. Adicione abaixo o plano de cada dia.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                      {activeTrip.itinerary.map((day, idx) => (
                        <div key={day.id} className="py-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold text-[var(--accent)] whitespace-normal break-words leading-snug flex-1 min-w-0">
                                {day.dayLabel}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateTrip(activeTrip.id, {
                                  itinerary: activeTrip.itinerary.filter((d) => d.id !== day.id),
                                })
                              }
                              aria-label={`Remover ${day.dayLabel}`}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors shrink-0"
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
                            className="w-full rounded-lg border border-transparent hover:border-[var(--card-border)] focus:border-[var(--accent)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none resize-none leading-relaxed"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddItineraryDay} className="flex flex-col sm:flex-row gap-2">
                    <TactileInput
                      type="text"
                      value={newDayLabel}
                      onChange={(e) => setNewDayLabel(e.target.value)}
                      placeholder={`Ex.: Dia ${activeTrip.itinerary.length + 1} — Passeio`}
                      className="sm:w-52"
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
                      className="h-10 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 shrink-0"
                    >
                      + Dia
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: BAGAGEM (Unified hairline-divided checklist) */}
              {detailTab === 'packing' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        {activePackedCount}/{activeTotalPack} itens prontos ({activePackPct}%)
                      </span>
                      {activeTrip.packingList.some((p) => p.packed) && (
                        <button
                          type="button"
                          onClick={() => resetTripPackingList(activeTrip.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] px-2.5 py-1 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Resetar checklist</span>
                        </button>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${activePackPct}%`,
                          backgroundColor: activePackPct >= 100 ? 'var(--lime)' : 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>

                  {packingByCategory.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)] border-t border-b border-[var(--card-border)]">
                      Checklist vazio. Adicione itens de bagagem abaixo.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {packingByCategory.map(([category, items]) => (
                        <div key={category} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 pb-1">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                              {category}
                            </h3>
                            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                              {items.filter((i) => i.packed).length}/{items.length}
                            </span>
                          </div>
                          <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                            {items.map((pk) => (
                              <div
                                key={pk.id}
                                className="flex items-center justify-between gap-2 py-2.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleTripPackingItem(activeTrip.id, pk.id)}
                                  className="flex flex-1 items-center gap-3 text-left min-w-0"
                                >
                                  <span
                                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                                    style={
                                      pk.packed
                                        ? {
                                            backgroundColor: 'var(--lime)',
                                            borderColor: 'var(--lime)',
                                            color: '#050507',
                                          }
                                        : { borderColor: 'var(--card-hover)' }
                                    }
                                  >
                                    {pk.packed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                  </span>
                                  <span
                                    className={`text-xs sm:text-sm whitespace-normal break-words leading-snug flex-1 min-w-0 ${
                                      pk.packed
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-main)] font-medium'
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
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors shrink-0"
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
                    className="flex flex-col sm:flex-row gap-2 pt-2"
                  >
                    <select
                      value={newPackCategory}
                      onChange={(e) => setNewPackCategory(e.target.value)}
                      className="h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-main)] sm:w-36 focus:outline-none focus:border-[var(--accent)]"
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
                      className="h-10 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 shrink-0"
                    >
                      + Item
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: RESERVAS & LINKS (Unified hairline-divided list) */}
              {detailTab === 'links' && (
                <div className="space-y-4">
                  {activeTrip.links.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)] border-t border-b border-[var(--card-border)]">
                      Adicione vouchers, reservas de hotel, passagens ou rotas no mapa.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--card-border)] border-t border-b border-[var(--card-border)]">
                      {activeTrip.links.map((lk) => {
                        const safe = formatSafeUrl(lk.url);
                        return (
                          <div
                            key={lk.id}
                            className="flex items-start justify-between gap-3 py-3"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
                                {lk.label}
                              </p>
                              <p className="text-[11px] font-mono text-[var(--text-muted)] whitespace-normal break-all leading-snug">
                                {lk.url}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {safe && (
                                <a
                                  href={safe}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent)] hover:border-[var(--accent)]/50 transition-colors"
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
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={handleAddLink} className="space-y-2.5 pt-1">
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
                      className="h-9 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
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
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="trip-edit-form"
              disabled={!formDestination.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40 transition-all shrink-0"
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
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="trip-end-input">Volta</FieldLabel>
              <TactileInput
                id="trip-end-input"
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Status</FieldLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {TRIP_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFormStatus(st)}
                  className={`rounded-xl py-2 px-2 text-xs font-medium border transition-colors ${
                    formStatus === st
                      ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40'
                      : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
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
