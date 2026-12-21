import React, { useMemo, useState } from 'react';
import {
  Home,
  Plus,
  CheckCircle2,
  ExternalLink,
  Edit3,
  AlertTriangle,
  Clock,
  Check,
  Wrench,
  Repeat,
  Sparkles,
  CalendarOff,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  X,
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

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const HOME_AREAS: HomeArea[] = ['general', 'appliances', 'energy_utilities', 'vehicle_yard'];
const FREQUENCY_PRESETS = [15, 30, 60, 90, 180, 365] as const;

type HomeTypeFilter = 'all' | 'recurring' | 'one_time' | 'completed';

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
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);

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
        // Active items sorted by urgency (overdue -> due_soon -> ok -> no_due), completed last by most recent execution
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
    const overdue = enrichedList.filter((e) => e.urgency.status === 'overdue').length;
    const dueSoon = enrichedList.filter((e) => e.urgency.status === 'due_soon').length;
    const okOrNoDue = enrichedList.filter(
      (e) => e.urgency.status === 'ok' || e.urgency.status === 'no_due'
    ).length;
    const completed = enrichedList.filter((e) => e.completed).length;
    const activeAll = enrichedList.filter((e) => !e.completed).length;
    const recurring = enrichedList.filter((e) => e.kind === 'recurring').length;
    const oneTimeActive = enrichedList.filter((e) => e.kind === 'one_time' && !e.completed).length;

    return {
      overdue,
      dueSoon,
      okOrNoDue,
      completed,
      activeAll,
      recurring,
      oneTimeActive,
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
      return true;
    });
  }, [areaFiltered, typeFilter]);

  const visibleCompletedList = useMemo(() => {
    if (typeFilter === 'recurring') return [];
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

  const previewNextDue = useMemo(
    () => addDaysToDateKey(formLastDone || todayKey, Math.max(1, Math.round(formFreq || 30))),
    [formLastDone, formFreq, todayKey]
  );

  const renderCard = (entry: (typeof enrichedList)[number]) => {
    const { item, kind, completed, urgency } = entry;
    const isOneTime = kind === 'one_time';
    const safeUrl = formatSafeUrl(item.externalUrl);

    const statusBadge = completed
      ? {
          label: 'Concluída',
          className:
            'bg-[#8FD84A]/15 text-[#4d9e14] dark:text-[#8FD84A] border border-[#8FD84A]/30',
          icon: CheckCircle2,
        }
      : urgency.status === 'no_due'
        ? {
            label: 'Sem prazo',
            className: 'bg-secondary text-muted-foreground border border-border',
            icon: CalendarOff,
          }
        : urgency.status === 'overdue'
          ? {
              label: `Atrasada (${Math.abs(urgency.daysDiff)}d)`,
              className:
                'bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/30',
              icon: AlertTriangle,
            }
          : urgency.status === 'due_soon'
            ? {
                label:
                  urgency.daysDiff === 0
                    ? 'Vence hoje'
                    : urgency.daysDiff === 1
                      ? 'Vence amanhã'
                      : `Vence em ${urgency.daysDiff} dias`,
                className: 'bg-warning-soft text-warning border border-warning/35',
                icon: Clock,
              }
            : {
                label: `Em dia (${urgency.daysDiff}d)`,
                className: 'bg-success-soft text-success border border-success/30',
                icon: CheckCircle2,
              };
    const BadgeIcon = statusBadge.icon;

    return (
      <article
        key={item.id}
        className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5 ${completed ? 'opacity-90' : ''}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${statusBadge.className}`}
              >
                <BadgeIcon className="h-3 w-3 shrink-0" />
                {statusBadge.label}
              </span>

              {isOneTime && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#8057E3]/15 text-[#6d42d8] dark:text-[#c4aefb] border border-[#8057E3]/30 px-2 py-0.5 text-[10px] font-semibold">
                  Única
                </span>
              )}

              <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {HOME_AREA_LABELS[item.area]}
              </span>

              {!isOneTime && item.frequencyDays && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  a cada {item.frequencyDays}d
                </span>
              )}
            </div>

            <h2 className="mt-2 text-base font-semibold tracking-tight text-foreground leading-snug">
              {item.title}
            </h2>

            {item.notes && (
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                {item.notes}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir app externo de ${item.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => openEditSheet(item)}
              aria-label={`Editar ${item.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Dates / Execution Info Strip */}
        {isOneTime ? (
          completed ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8FD84A]/25 bg-[#8FD84A]/[0.06] px-3 py-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#4d9e14] dark:text-[#8FD84A] tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {item.lastDoneDate
                    ? `Realizada em ${formatDateKeyNumericPT(item.lastDoneDate)}`
                    : 'Realizada'}
                </span>
              </div>
              {typeof item.cost === 'number' && (
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrencyBRL(item.cost)}
                </span>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/65 p-3 text-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Prazo previsto
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {item.nextDueDate ? formatDateKeyShortPT(item.nextDueDate) : 'Sem prazo'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  {typeof item.cost === 'number' ? 'Custo estimado' : 'Modalidade'}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {typeof item.cost === 'number'
                    ? formatCurrencyBRL(item.cost)
                    : 'Sob demanda'}
                </span>
              </div>
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/65 p-3 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                Última execução
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {item.lastDoneDate ? formatDateKeyShortPT(item.lastDoneDate) : '—'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                Próxima prevista
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {item.nextDueDate ? formatDateKeyShortPT(item.nextDueDate) : 'Sem prazo'}
              </span>
            </div>
            {typeof item.cost === 'number' && (
              <div className="col-span-2 pt-1.5 border-t border-border/60 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Custo estimado
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrencyBRL(item.cost)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Primary Action Button */}
        {isOneTime ? (
          completed ? (
            <button
              type="button"
              onClick={() =>
                updateHomeMaintenance(item.id, {
                  status: 'pending',
                  lastDoneDate: undefined,
                })
              }
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-accent py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[38px] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reabrir como pendente</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => logHomeMaintenanceToday(item.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-soft)] text-primary border border-primary/25 hover:bg-primary hover:text-primary-foreground py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[38px] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Marcar como concluída</span>
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => logHomeMaintenanceToday(item.id)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-soft)] text-primary border border-primary/25 hover:bg-primary hover:text-primary-foreground py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[38px] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Registrar Execução Hoje</span>
          </button>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Urgency KPIs + Type & Area Filters */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Home className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Casa & Manutenções
              </h1>
              <p className="text-xs text-muted-foreground">
                Ciclos preventivos recorrentes e manutenções avulsas sem prazo obrigatório
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateSheet}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Manutenção</span>
          </button>
        </div>

        {/* 4 Semantic Status KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Atrasadas</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-rose-500 dark:text-rose-400 tabular-nums">
              {counts.overdue}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Vence ≤ 7 dias</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-warning tabular-nums">
              {counts.dueSoon}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              Em dia / Sem prazo
            </span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-success tabular-nums">
              {counts.okOrNoDue}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="text-[11px] font-medium text-muted-foreground">Concluídas</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-[#6d42d8] dark:text-[#c4aefb] tabular-nums">
              {counts.completed}
            </p>
          </div>
        </div>

        {/* Primary Type / Status Filter Chips */}
        <div className="space-y-2">
          <div
            role="tablist"
            aria-label="Filtrar por modalidade de manutenção"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'all', label: 'Todas', count: counts.activeAll },
                { id: 'recurring', label: 'Recorrentes', count: counts.recurring },
                { id: 'one_time', label: 'Únicas', count: counts.oneTimeActive },
                { id: 'completed', label: 'Concluídas', count: counts.completed },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors tabular-nums cursor-pointer ${
                    active
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-secondary/60 text-muted-foreground border-border hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          {/* Secondary Area Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAreaFilter('all')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                areaFilter === 'all'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              Todas áreas
            </button>
            {HOME_AREAS.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => setAreaFilter(area)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                  areaFilter === area
                    ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {HOME_AREA_LABELS[area]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Maintenance Cards Grid */}
      {typeFilter === 'completed' ? (
        visibleCompletedList.length === 0 ? (
          <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
            <CheckCircle2 className="h-7 w-7 text-muted-foreground/60 mx-auto" />
            <p className="text-sm font-semibold text-foreground">
              Nenhuma manutenção única concluída ainda
            </p>
            <p className="text-xs text-muted-foreground">
              Ao concluir uma manutenção avulsa ou registrar um serviço já realizado, ele aparecerá
              aqui no seu histórico.
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {visibleCompletedList.map(renderCard)}
          </div>
        )
      ) : (
        <>
          {visibleActiveList.length === 0 ? (
            <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
              <Wrench className="h-7 w-7 text-muted-foreground/60 mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                {typeFilter === 'one_time'
                  ? 'Nenhuma manutenção única pendente neste filtro'
                  : 'Nenhuma manutenção ativa neste filtro'}
              </p>
              <p className="text-xs text-muted-foreground">
                {typeFilter === 'one_time'
                  ? 'Cadastre reparos pontuais ou serviços sob demanda sem precisar definir recorrência ou prazo.'
                  : 'Adicione ciclos recorrentes (15, 30, 90 ou 180 dias) ou manutenções únicas/avulsas.'}
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {visibleActiveList.map(renderCard)}
            </div>
          )}

          {/* Collapsible History of Completed One-Time Maintenances */}
          {visibleCompletedList.length > 0 && (
            <section className={`${SURFACE_CARD} overflow-hidden`}>
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                aria-expanded={historyOpen}
                className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-secondary/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {historyOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-foreground truncate">
                    Histórico de Únicas / Concluídas
                  </span>
                  <span className="rounded-md bg-[#8FD84A]/15 text-[#4d9e14] dark:text-[#8FD84A] border border-[#8FD84A]/30 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    {visibleCompletedList.length}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {historyOpen ? 'Recolher' : 'Visualizar'}
                </span>
              </button>

              {historyOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-border/70">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start pt-4">
                    {visibleCompletedList.map(renderCard)}
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Create / Edit Maintenance Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={
          editingItem
            ? 'Editar Manutenção'
            : formType === 'one_time'
              ? 'Nova Manutenção Única / Avulsa'
              : 'Nova Manutenção Preventiva'
        }
        subtitle={
          formType === 'one_time'
            ? 'Registre um serviço pontual pendente (sem prazo obrigatório) ou já realizado'
            : 'Configure a frequência em dias para o cálculo automático do próximo vencimento'
        }
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingItem && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteHomeMaintenance(editingItem.id);
                    setSheetOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="home-maintenance-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0 cursor-pointer"
            >
              {editingItem ? 'Salvar Alterações' : 'Cadastrar Manutenção'}
            </button>
          </>
        }
      >
        <form id="home-maintenance-form" onSubmit={handleSave} className="space-y-4">
          {/* Segmented Control: Recorrente vs Única / Avulsa */}
          <div>
            <FieldLabel>Modalidade</FieldLabel>
            <div
              role="radiogroup"
              aria-label="Modalidade da manutenção"
              className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 border border-input"
            >
              <button
                type="button"
                role="radio"
                aria-checked={formType === 'recurring'}
                onClick={() => setFormType('recurring')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                  formType === 'recurring'
                    ? 'bg-card text-foreground border border-border shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Repeat className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Recorrente</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={formType === 'one_time'}
                onClick={() => setFormType('one_time')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                  formType === 'one_time'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Única / Avulsa</span>
              </button>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="home-title-input" required>
              Descrição da manutenção
            </FieldLabel>
            <TactileInput
              id="home-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={
                formType === 'one_time'
                  ? 'Ex.: Trocar fechadura da sala, Consertar torneira, Pintar parede...'
                  : 'Ex.: Limpar filtro do ar-condicionado, Calibrar pneus...'
              }
            />
          </div>

          <div>
            <FieldLabel>Área / Cômodo</FieldLabel>
            <select
              value={formArea}
              onChange={(e) => setFormArea(e.target.value as HomeArea)}
              className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            >
              {HOME_AREAS.map((a) => (
                <option key={a} value={a}>
                  {HOME_AREA_LABELS[a]}
                </option>
              ))}
            </select>
          </div>

          {formType === 'recurring' ? (
            <>
              <div>
                <FieldLabel>Frequência (em dias)</FieldLabel>
                <div className="grid grid-cols-6 gap-1.5 mb-2">
                  {FREQUENCY_PRESETS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setFormFreq(d)}
                      className={`h-8 rounded-lg border text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${
                        formFreq === d
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <TactileInput
                  type="number"
                  min={1}
                  max={1825}
                  value={formFreq}
                  onChange={(e) => setFormFreq(Number(e.target.value))}
                  className="tabular-nums"
                />
              </div>

              <div>
                <FieldLabel
                  htmlFor="home-last-done"
                  rightSlot={
                    <span className="text-[11px] font-medium text-primary tabular-nums">
                      Próxima: {formatDateKeyShortPT(previewNextDue)}
                    </span>
                  }
                >
                  Última execução
                </FieldLabel>
                <TactileInput
                  id="home-last-done"
                  type="date"
                  value={formLastDone}
                  onChange={(e) => setFormLastDone(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </>
          ) : (
            <>
              {/* One-Time Status Selector: Pendente vs Já realizada */}
              <div>
                <FieldLabel>Situação</FieldLabel>
                <div
                  role="radiogroup"
                  aria-label="Situação da manutenção única"
                  className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 border border-input"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={formOneTimeStatus === 'pending'}
                    onClick={() => setFormOneTimeStatus('pending')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all duration-150 cursor-pointer ${
                      formOneTimeStatus === 'pending'
                        ? 'bg-card text-foreground border border-border shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Pendente / Sob demanda</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={formOneTimeStatus === 'completed'}
                    onClick={() => {
                      setFormOneTimeStatus('completed');
                      if (!formLastDone) setFormLastDone(todayKey);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all duration-150 cursor-pointer ${
                      formOneTimeStatus === 'completed'
                        ? 'bg-[#8FD84A]/20 text-[#4d9e14] dark:text-[#8FD84A] border border-[#8FD84A]/35 shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Já realizada</span>
                  </button>
                </div>
              </div>

              {formOneTimeStatus === 'pending' ? (
                <div>
                  <FieldLabel
                    htmlFor="home-optional-due"
                    rightSlot={
                      formNextDue ? (
                        <button
                          type="button"
                          onClick={() => setFormNextDue('')}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          <span>Limpar</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Sem prazo</span>
                      )
                    }
                  >
                    Data prevista / Prazo
                  </FieldLabel>
                  <TactileInput
                    id="home-optional-due"
                    type="date"
                    value={formNextDue}
                    onChange={(e) => setFormNextDue(e.target.value)}
                    className="tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Opcional — sem prazo pré-estabelecido. Deixe em branco para manter sob demanda
                    sem alertas de atraso.
                  </p>
                </div>
              ) : (
                <div>
                  <FieldLabel htmlFor="home-executed-date">Data de execução</FieldLabel>
                  <TactileInput
                    id="home-executed-date"
                    type="date"
                    value={formLastDone}
                    onChange={(e) => setFormLastDone(e.target.value)}
                    className="tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-[#4d9e14] dark:text-[#8FD84A]">
                    Será salva como concluída no histórico de manutenções realizadas.
                  </p>
                </div>
              )}
            </>
          )}

          {/* Optional Cost & Provider / Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="home-cost-input">Custo (R$ · Opcional)</FieldLabel>
              <TactileInput
                id="home-cost-input"
                type="number"
                min={0}
                step="0.01"
                value={formCost}
                onChange={(e) => setFormCost(e.target.value)}
                placeholder="Ex.: 250,00"
                className="tabular-nums"
              />
            </div>

            <div>
              <FieldLabel htmlFor="home-notes-input">Prestador / Obs. (Opcional)</FieldLabel>
              <TactileInput
                id="home-notes-input"
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Ex.: Técnico João, peça trocada..."
              />
            </div>
          </div>

          <div>
            <FieldLabel>Atalho Externo (Opcional)</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="App de inventário, orçamento ou planilha..."
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
