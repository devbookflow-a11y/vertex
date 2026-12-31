import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Home,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  HOME_AREA_LABELS,
  HomeArea,
  HomeMaintenance,
  HomeMaintenanceStatus,
  HomeMaintenanceType,
  addDaysToDateKey,
  formatDateKeyNumericPT,
  formatDateKeyShortPT,
  formatSafeUrl,
  getHomeMaintenanceType,
  getHomeMaintenanceUrgency,
  getTodayDateKey,
  isHomeMaintenanceCompleted,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const HOME_AREAS: HomeArea[] = ['general', 'appliances', 'energy_utilities', 'vehicle_yard'];
const FREQUENCY_PRESETS = [15, 30, 60, 90, 180, 365] as const;

type HomeTypeFilter = 'all' | 'pending' | 'recurring' | 'one_time' | 'completed';

function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export const HomeTab: React.FC = () => {
  const {
    state,
    addHomeMaintenance,
    updateHomeMaintenance,
    deleteHomeMaintenance,
    logHomeMaintenanceToday,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const [typeFilter, setTypeFilter] = useState<HomeTypeFilter>('all');
  const [areaFilter, setAreaFilter] = useState<'all' | HomeArea>('all');
  const [historyOpen, setHistoryOpen] = useState<boolean>(true);

  // Create / Edit Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<HomeMaintenance | null>(null);
  const [formType, setFormType] = useState<HomeMaintenanceType>('recurring');
  const [formTitle, setFormTitle] = useState('');
  const [formArea, setFormArea] = useState<HomeArea>('appliances');
  const [formFreq, setFormFreq] = useState<number>(30);
  const [formLastDone, setFormLastDone] = useState<string>(todayKey);
  const [formOneTimeStatus, setFormOneTimeStatus] = useState<HomeMaintenanceStatus>('pending');
  const [formNextDue, setFormNextDue] = useState<string>('');
  const [formCost, setFormCost] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formUrl, setFormUrl] = useState('');

  const enrichedList = useMemo(() => {
    return state.homeMaintenances
      .map((item) => ({
        item,
        kind: getHomeMaintenanceType(item),
        completed: isHomeMaintenanceCompleted(item),
        urgency: getHomeMaintenanceUrgency(item, todayKey),
      }))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.completed && b.completed) {
          return (b.item.lastDoneDate ?? '').localeCompare(a.item.lastDoneDate ?? '');
        }
        const diffA = a.urgency.daysDiff;
        const diffB = b.urgency.daysDiff;
        if (diffA !== diffB) return diffA - diffB;
        return a.item.title.localeCompare(b.item.title, 'pt-BR');
      });
  }, [state.homeMaintenances, todayKey]);

  const counts = useMemo(() => {
    const overdue = enrichedList.filter(
      (e) =>
        !e.completed &&
        e.urgency.status === 'overdue' &&
        !(e.kind === 'one_time' && !e.item.nextDueDate)
    ).length;
    const dueSoon = enrichedList.filter((e) => !e.completed && e.urgency.status === 'due_soon').length;
    const completed = enrichedList.filter((e) => e.completed).length;
    const activeAll = enrichedList.filter((e) => !e.completed).length;
    const recurring = enrichedList.filter((e) => e.kind === 'recurring' && !e.completed).length;
    const oneTimeAll = enrichedList.filter((e) => e.kind === 'one_time').length;
    const oneTimeActive = enrichedList.filter((e) => e.kind === 'one_time' && !e.completed).length;
    const totalCost = enrichedList.reduce(
      (sum, e) => sum + (typeof e.item.cost === 'number' && Number.isFinite(e.item.cost) ? e.item.cost : 0),
      0
    );
    const costItemsCount = enrichedList.filter(
      (e) => typeof e.item.cost === 'number' && Number.isFinite(e.item.cost) && e.item.cost > 0
    ).length;

    return {
      total: enrichedList.length,
      overdue,
      dueSoon,
      completed,
      activeAll,
      recurring,
      oneTimeAll,
      oneTimeActive,
      totalCost,
      costItemsCount,
    };
  }, [enrichedList]);

  const areaFiltered = useMemo(
    () =>
      areaFilter === 'all'
        ? enrichedList
        : enrichedList.filter((e) => e.item.area === areaFilter),
    [enrichedList, areaFilter]
  );

  const visibleActiveList = useMemo(() => {
    if (typeFilter === 'completed') return [];
    return areaFiltered.filter((e) => {
      if (e.completed) return false;
      if (typeFilter === 'recurring') return e.kind === 'recurring';
      if (typeFilter === 'one_time') return e.kind === 'one_time';
      return true; // 'all' | 'pending'
    });
  }, [areaFiltered, typeFilter]);

  const visibleCompletedList = useMemo(() => {
    if (typeFilter === 'pending' || typeFilter === 'recurring') return [];
    if (typeFilter === 'one_time') return areaFiltered.filter((e) => e.completed && e.kind === 'one_time');
    return areaFiltered.filter((e) => e.completed);
  }, [areaFiltered, typeFilter]);

  const openCreateSheet = () => {
    setEditingItem(null);
    setFormType(typeFilter === 'one_time' ? 'one_time' : 'recurring');
    setFormTitle('');
    setFormArea(areaFilter === 'all' ? 'appliances' : areaFilter);
    setFormFreq(30);
    setFormLastDone(todayKey);
    setFormOneTimeStatus('pending');
    setFormNextDue('');
    setFormCost('');
    setFormNotes('');
    setFormUrl('');
    setSheetOpen(true);
  };

  const openEditSheet = (item: HomeMaintenance) => {
    const kind = getHomeMaintenanceType(item);
    setEditingItem(item);
    setFormType(kind);
    setFormTitle(item.title);
    setFormArea(item.area);
    setFormFreq(item.frequencyDays ?? 30);
    setFormLastDone(item.lastDoneDate ?? todayKey);
    setFormOneTimeStatus(item.status === 'completed' ? 'completed' : 'pending');
    setFormNextDue(kind === 'one_time' ? (item.nextDueDate ?? '') : '');
    setFormCost(typeof item.cost === 'number' ? String(item.cost) : '');
    setFormNotes(item.notes ?? '');
    setFormUrl(item.externalUrl ?? '');
    setSheetOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const normalizedCostStr = formCost.replace(',', '.').trim();
    const parsedCost = normalizedCostStr ? Number(normalizedCostStr) : undefined;
    const safeCost =
      typeof parsedCost === 'number' && Number.isFinite(parsedCost) && parsedCost >= 0
        ? parsedCost
        : undefined;
    const safeNotes = formNotes.trim() || undefined;
    const safeUrl = formUrl.trim() || undefined;

    if (formType === 'one_time') {
      const isDone = formOneTimeStatus === 'completed';
      const safeLastDone = isDone ? formLastDone || todayKey : undefined;
      const safeNextDue = !isDone && formNextDue.trim() ? formNextDue.trim() : undefined;

      if (editingItem) {
        updateHomeMaintenance(editingItem.id, {
          type: 'one_time',
          title: formTitle.trim(),
          area: formArea,
          status: formOneTimeStatus,
          frequencyDays: undefined,
          lastDoneDate: safeLastDone,
          nextDueDate: safeNextDue,
          cost: safeCost,
          notes: safeNotes,
          externalUrl: safeUrl,
        });
      } else {
        addHomeMaintenance({
          type: 'one_time',
          title: formTitle.trim(),
          area: formArea,
          status: formOneTimeStatus,
          lastDoneDate: safeLastDone,
          nextDueDate: safeNextDue,
          cost: safeCost,
          notes: safeNotes,
          externalUrl: safeUrl,
        });
      }
      setSheetOpen(false);
      return;
    }

    const safeFreq = Math.max(1, Math.round(formFreq || 30));
    const safeLast = formLastDone || todayKey;

    if (editingItem) {
      updateHomeMaintenance(editingItem.id, {
        type: 'recurring',
        title: formTitle.trim(),
        area: formArea,
        status: undefined,
        frequencyDays: safeFreq,
        lastDoneDate: safeLast,
        nextDueDate: addDaysToDateKey(safeLast, safeFreq),
        cost: safeCost,
        notes: safeNotes,
        externalUrl: safeUrl,
      });
    } else {
      addHomeMaintenance({
        type: 'recurring',
        title: formTitle.trim(),
        area: formArea,
        frequencyDays: safeFreq,
        lastDoneDate: safeLast,
        cost: safeCost,
        notes: safeNotes,
        externalUrl: safeUrl,
      });
    }
    setSheetOpen(false);
  };

  const renderMaintenanceRow = (entry: (typeof enrichedList)[number]) => {
    const { item, kind, completed, urgency } = entry;
    const isOneTime = kind === 'one_time';
    const hasNoDue = isOneTime && !completed && !item.nextDueDate;
    const safeUrl = formatSafeUrl(item.externalUrl);

    const statusBadge = (() => {
      if (completed) {
        return (
          <span
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium shrink-0"
            style={{
              borderColor: 'color-mix(in srgb, var(--lime) 35%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--lime) 12%, transparent)',
              color: 'var(--lime)',
            }}
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span>
              Realizada em {item.lastDoneDate ? formatDateKeyNumericPT(item.lastDoneDate) : 'Hoje'}
            </span>
          </span>
        );
      }
      if (hasNoDue) {
        return (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] shrink-0">
            <CalendarOff className="h-3 w-3 shrink-0" />
            <span>Sem prazo</span>
          </span>
        );
      }
      if (urgency.status === 'overdue') {
        const overdueDays = Math.abs(urgency.daysDiff);
        const overdueLabel =
          overdueDays === 1 ? 'Atrasada há 1d' : `Atrasada há ${overdueDays}d`;
        return (
          <span
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold font-mono shrink-0"
            style={{
              borderColor: 'color-mix(in srgb, var(--coral) 40%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--coral) 14%, transparent)',
              color: 'var(--coral)',
            }}
          >
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>{overdueLabel}</span>
          </span>
        );
      }
      if (urgency.status === 'due_soon') {
        const soonLabel =
          urgency.daysDiff === 0
            ? 'Vence hoje'
            : urgency.daysDiff === 1
              ? 'Vence amanhã'
              : `Em ${urgency.daysDiff}d`;
        return (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold font-mono text-amber-400 shrink-0">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{soonLabel}</span>
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-muted)] shrink-0">
          <Clock className="h-3 w-3 shrink-0" />
          <span>Em {urgency.daysDiff}d</span>
        </span>
      );
    })();

    return (
      <div
        key={item.id}
        className="py-4 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3.5"
      >
        {/* Left: Status Indicator + Full Title + Metadata + Notes (ZERO TRUNCATE) */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (completed) {
                updateHomeMaintenance(item.id, { status: 'pending' });
              } else {
                logHomeMaintenanceToday(item.id);
              }
            }}
            aria-label={
              completed ? `Reabrir manutenção ${item.title}` : `Concluir manutenção ${item.title}`
            }
            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all"
            style={
              completed
                ? {
                    backgroundColor: 'var(--lime)',
                    borderColor: 'var(--lime)',
                    color: '#050507',
                  }
                : {
                    borderColor:
                      urgency.status === 'overdue' ? 'var(--coral)' : 'var(--card-hover)',
                    backgroundColor: 'transparent',
                  }
            }
          >
            {completed && <Check className="h-3 w-3 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-start gap-2">
              <h3
                className={`text-sm font-semibold whitespace-normal break-words leading-snug min-w-0 flex-1 ${
                  completed ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                }`}
              >
                {item.title}
              </h3>
            </div>

            {/* Metadata row with bullet separators */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-main)]/85">
                {HOME_AREA_LABELS[item.area]}
              </span>
              <span>•</span>
              {isOneTime ? (
                <span
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-tint)',
                    color: 'var(--accent)',
                  }}
                >
                  <Sparkles className="h-2.5 w-2.5 shrink-0" />
                  <span>Única</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Repeat className="h-3 w-3 shrink-0" />
                  <span>A cada {item.frequencyDays ?? 30}d</span>
                </span>
              )}

              {!completed && item.nextDueDate && (
                <>
                  <span>•</span>
                  <span className="font-mono">
                    Previsão {formatDateKeyShortPT(item.nextDueDate)}
                  </span>
                </>
              )}

              {!isOneTime && item.lastDoneDate && (
                <>
                  <span>•</span>
                  <span>Última em {formatDateKeyNumericPT(item.lastDoneDate)}</span>
                </>
              )}

              {typeof item.cost === 'number' && Number.isFinite(item.cost) && item.cost > 0 && (
                <>
                  <span>•</span>
                  <span className="font-mono font-semibold text-[var(--text-main)] tabular-nums">
                    {formatCurrencyBRL(item.cost)}
                  </span>
                </>
              )}
            </div>

            {/* Full notes / provider info — ZERO TRUNCATE */}
            {item.notes && (
              <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-relaxed pt-0.5">
                {item.notes}
              </p>
            )}
          </div>
        </div>

        {/* Right: Status Badge + Quick Complete + Edit/Delete (shrink-0 self-start) */}
        <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0 self-start">
          {statusBadge}

          <div className="flex flex-wrap items-center gap-1.5">
            {!completed ? (
              <button
                type="button"
                onClick={() => logHomeMaintenanceToday(item.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{isOneTime ? 'Marcar como concluída' : 'Registrar hoje'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => updateHomeMaintenance(item.id, { status: 'pending' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                <span>Reabrir</span>
              </button>
            )}

            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Abrir manual ou prestador"
                title="Abrir link"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => openEditSheet(item)}
              aria-label={`Editar ${item.title}`}
              title="Editar"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <TwoStepDeleteButton
              onConfirmDelete={() => deleteHomeMaintenance(item.id)}
              label={`Excluir ${item.title}`}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)] font-mono">
            CASA &amp; PATRIMÔNIO
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] mt-1 whitespace-normal break-words">
            Gestão da Casa
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 whitespace-normal break-words leading-snug">
            Controle de manutenções preventivas recorrentes, reparos únicos sem prazo e custos
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateSheet}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity shrink-0 self-start sm:self-end"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          <span>Nova Manutenção</span>
        </button>
      </div>

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Pendentes / Atrasadas
            </span>
            {counts.overdue > 0 && (
              <span
                className="font-mono text-[11px] font-semibold shrink-0"
                style={{ color: 'var(--coral)' }}
              >
                {counts.overdue} atrasada{counts.overdue > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {counts.activeAll}
            </span>
            <span className="text-xs text-[var(--text-muted)]">ativas</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {counts.dueSoon > 0
              ? `${counts.dueSoon} vencendo nos próximos dias`
              : 'Sem atrasos fora de prazo'}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Únicas / Avulsas
            </span>
            <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {counts.oneTimeActive}
            </span>
            <span className="text-xs text-[var(--text-muted)]">pendentes</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {counts.oneTimeAll} registradas ({counts.completed} concluídas)
          </p>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Recorrentes Ativas
            </span>
            <Repeat className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[var(--text-main)] tabular-nums">
              {counts.recurring}
            </span>
            <span className="text-xs text-[var(--text-muted)]">ciclos</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">Preventivas com agenda periódica</p>
        </div>

        <div className="bento rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Custo Registrado
            </span>
            <Wrench className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className="text-xl sm:text-2xl font-mono font-semibold tabular-nums"
              style={{ color: 'var(--lime)' }}
            >
              {formatCurrencyBRL(counts.totalCost)}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {counts.costItemsCount}{' '}
            {counts.costItemsCount === 1 ? 'item com valor lançado' : 'itens com valor lançado'}
          </p>
        </div>
      </div>

      {/* Filters Row: Status/Type Pills + Area Pills */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Todas', count: counts.total },
              { id: 'pending', label: 'Pendentes', count: counts.activeAll },
              { id: 'recurring', label: 'Recorrentes', count: counts.recurring },
              { id: 'one_time', label: 'Únicas', count: counts.oneTimeAll },
              { id: 'completed', label: 'Concluídas', count: counts.completed },
            ] as const
          ).map((pill) => {
            const active = typeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'text-white border-transparent shadow-sm'
                    : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
                }`}
                style={active ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <span>{pill.label}</span>
                <span className="font-mono text-[10px] opacity-80">{pill.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAreaFilter('all')}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              areaFilter === 'all'
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Todos os ambientes
          </button>
          {HOME_AREAS.map((area) => {
            const active = areaFilter === area;
            return (
              <button
                key={area}
                type="button"
                onClick={() => setAreaFilter(area)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {HOME_AREA_LABELS[area]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Modular Active Maintenances List */}
      {typeFilter !== 'completed' && (
        <section className="bento rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0"
                style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent)' }}
              >
                <Home className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm sm:text-base font-semibold text-[var(--text-main)] whitespace-normal break-words">
                  {typeFilter === 'recurring'
                    ? 'Manutenções Recorrentes'
                    : typeFilter === 'one_time'
                      ? 'Reparos & Manutenções Únicas'
                      : 'Manutenções Ativas e Pendentes'}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words">
                  Ordenadas por urgência; reparos avulsos sem data não entram em atraso
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] shrink-0">
              {visibleActiveList.length} {visibleActiveList.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          {visibleActiveList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/50 px-4 py-8 text-center space-y-2.5">
              <p className="text-xs text-[var(--text-muted)]">
                Nenhuma manutenção ativa encontrada para o filtro selecionado.
              </p>
              <button
                type="button"
                onClick={openCreateSheet}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Cadastrar manutenção</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--card-border)]">
              {visibleActiveList.map(renderMaintenanceRow)}
            </div>
          )}
        </section>
      )}

      {/* Modular Completed / History List */}
      {visibleCompletedList.length > 0 && (
        <section className="bento rounded-2xl p-5 space-y-3">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--lime) 14%, transparent)',
                  color: 'var(--lime)',
                }}
              >
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm sm:text-base font-semibold text-[var(--text-main)] whitespace-normal break-words">
                  Manutenções Concluídas
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] whitespace-normal break-words">
                  Histórico de serviços avulsos realizados e valores registrados
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {visibleCompletedList.length}
              </span>
              {historyOpen || typeFilter === 'completed' ? (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              )}
            </div>
          </button>

          {(historyOpen || typeFilter === 'completed') && (
            <div className="divide-y divide-[var(--card-border)] pt-1">
              {visibleCompletedList.map(renderMaintenanceRow)}
            </div>
          )}
        </section>
      )}

      {typeFilter === 'completed' && visibleCompletedList.length === 0 && (
        <section className="bento rounded-2xl p-8 text-center">
          <p className="text-sm text-[var(--text-muted)]">
            Nenhuma manutenção concluída registrada ainda.
          </p>
        </section>
      )}

      {/* Create / Edit Maintenance Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingItem ? 'Editar Manutenção' : 'Nova Manutenção da Casa'}
        subtitle="Escolha entre manutenção preventiva recorrente ou serviço único/avulso"
        maxWidthClass="md:max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-[var(--card-border)] px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="home-maintenance-form"
              className="flex-1 sm:flex-none rounded-xl px-5 py-2 text-sm font-semibold text-white shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {editingItem ? 'Salvar Alterações' : 'Adicionar'}
            </button>
          </>
        }
      >
        <form id="home-maintenance-form" onSubmit={handleSave} className="space-y-4">
          {/* Segmented Control: Recorrente | Única / Avulsa */}
          <div className="space-y-1.5">
            <FieldLabel>Tipo de Manutenção</FieldLabel>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => setFormType('recurring')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  formType === 'recurring'
                    ? 'text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                style={formType === 'recurring' ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <Repeat className="h-3.5 w-3.5 shrink-0" />
                <span>Recorrente</span>
              </button>
              <button
                type="button"
                onClick={() => setFormType('one_time')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  formType === 'one_time'
                    ? 'text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                style={formType === 'one_time' ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Única / Avulsa</span>
              </button>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="home-title">Título do Serviço ou Item</FieldLabel>
            <TactileInput
              id="home-title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Limpeza do filtro do ar-condicionado, Trocar torneira da cozinha"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="home-area">Ambiente / Categoria</FieldLabel>
              <select
                id="home-area"
                value={formArea}
                onChange={(e) => setFormArea(e.target.value as HomeArea)}
                className="w-full h-10 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-main)] focus:outline-none focus:ring-2"
              >
                {HOME_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {HOME_AREA_LABELS[area]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel htmlFor="home-cost">Custo Estimado / Real (R$)</FieldLabel>
              <TactileInput
                id="home-cost"
                inputMode="decimal"
                value={formCost}
                onChange={(e) => setFormCost(e.target.value)}
                placeholder="Ex.: 250,00"
              />
            </div>
          </div>

          {formType === 'recurring' ? (
            <div className="space-y-3 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5">
              <div>
                <FieldLabel htmlFor="home-freq">Periodicidade (dias)</FieldLabel>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {FREQUENCY_PRESETS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setFormFreq(days)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono font-medium transition-colors ${
                        formFreq === days
                          ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                          : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)]'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
                <TactileInput
                  id="home-freq"
                  type="number"
                  min={1}
                  max={1825}
                  value={formFreq}
                  onChange={(e) => setFormFreq(Math.max(1, Number(e.target.value) || 30))}
                />
              </div>

              <div>
                <FieldLabel htmlFor="home-last-done">Última Execução</FieldLabel>
                <TactileInput
                  id="home-last-done"
                  type="date"
                  value={formLastDone}
                  onChange={(e) => setFormLastDone(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] p-3.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormOneTimeStatus('pending')}
                  className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                    formOneTimeStatus === 'pending'
                      ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-tint)]'
                      : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)]'
                  }`}
                >
                  Pendente
                </button>
                <button
                  type="button"
                  onClick={() => setFormOneTimeStatus('completed')}
                  className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                    formOneTimeStatus === 'completed'
                      ? 'border-[var(--lime)] text-[var(--lime)]'
                      : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)]'
                  }`}
                >
                  Já Concluída
                </button>
              </div>

              {formOneTimeStatus === 'pending' ? (
                <div>
                  <FieldLabel htmlFor="home-next-due">
                    Prazo / Data prevista (opcional — deixe vazio para Sem prazo)
                  </FieldLabel>
                  <TactileInput
                    id="home-next-due"
                    type="date"
                    value={formNextDue}
                    onChange={(e) => setFormNextDue(e.target.value)}
                  />
                </div>
              ) : (
                <div>
                  <FieldLabel htmlFor="home-done-date">Data em que foi realizada</FieldLabel>
                  <TactileInput
                    id="home-done-date"
                    type="date"
                    value={formLastDone}
                    onChange={(e) => setFormLastDone(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <FieldLabel htmlFor="home-notes">
              Prestador, modelo do aparelho ou observações (opcional)
            </FieldLabel>
            <textarea
              id="home-notes"
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Nome do técnico, telefone, peça usada, garantia..."
              className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
            />
          </div>

          <div>
            <FieldLabel>Link de manual, nota fiscal ou prestador (opcional)</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="https://..."
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
