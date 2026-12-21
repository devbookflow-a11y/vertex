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
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  HOME_AREA_LABELS,
  HomeArea,
  HomeMaintenance,
  addDaysToDateKey,
  formatDateKeyShortPT,
  formatSafeUrl,
  getMaintenanceUrgency,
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

const HOME_AREAS: HomeArea[] = ['general', 'appliances', 'energy_utilities', 'vehicle_yard'];
const FREQUENCY_PRESETS = [15, 30, 60, 90, 180, 365] as const;

export const HomeTab: React.FC = () => {
  const {
    state,
    addHomeMaintenance,
    updateHomeMaintenance,
    deleteHomeMaintenance,
    logHomeMaintenanceToday,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const [areaFilter, setAreaFilter] = useState<'all' | HomeArea>('all');

  // Create / Edit Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<HomeMaintenance | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formArea, setFormArea] = useState<HomeArea>('appliances');
  const [formFreq, setFormFreq] = useState<number>(30);
  const [formLastDone, setFormLastDone] = useState<string>(todayKey);
  const [formUrl, setFormUrl] = useState('');

  const enrichedList = useMemo(() => {
    return state.homeMaintenances
      .map((item) => ({
        item,
        urgency: getMaintenanceUrgency(item.nextDueDate, todayKey),
      }))
      .sort((a, b) => a.urgency.daysDiff - b.urgency.daysDiff);
  }, [state.homeMaintenances, todayKey]);

  const counts = useMemo(
    () => ({
      overdue: enrichedList.filter((e) => e.urgency.status === 'overdue').length,
      dueSoon: enrichedList.filter((e) => e.urgency.status === 'due_soon').length,
      ok: enrichedList.filter((e) => e.urgency.status === 'ok').length,
    }),
    [enrichedList]
  );

  const visibleList = useMemo(
    () =>
      areaFilter === 'all'
        ? enrichedList
        : enrichedList.filter((e) => e.item.area === areaFilter),
    [enrichedList, areaFilter]
  );

  const openCreateSheet = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormArea('appliances');
    setFormFreq(30);
    setFormLastDone(todayKey);
    setFormUrl('');
    setSheetOpen(true);
  };

  const openEditSheet = (item: HomeMaintenance) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormArea(item.area);
    setFormFreq(item.frequencyDays);
    setFormLastDone(item.lastDoneDate);
    setFormUrl(item.externalUrl ?? '');
    setSheetOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const safeFreq = Math.max(1, Math.round(formFreq || 30));
    const safeLast = formLastDone || todayKey;

    if (editingItem) {
      updateHomeMaintenance(editingItem.id, {
        title: formTitle.trim(),
        area: formArea,
        frequencyDays: safeFreq,
        lastDoneDate: safeLast,
        nextDueDate: addDaysToDateKey(safeLast, safeFreq),
        externalUrl: formUrl.trim() || undefined,
      });
    } else {
      addHomeMaintenance({
        title: formTitle.trim(),
        area: formArea,
        frequencyDays: safeFreq,
        lastDoneDate: safeLast,
        externalUrl: formUrl.trim() || undefined,
      });
    }
    setSheetOpen(false);
  };

  const previewNextDue = useMemo(
    () => addDaysToDateKey(formLastDone || todayKey, Math.max(1, Math.round(formFreq || 30))),
    [formLastDone, formFreq, todayKey]
  );

  return (
    <div className="space-y-5">
      {/* Header + Urgency KPIs + Area Filter */}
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
                Ciclos preventivos ordenados por urgência com recálculo automático da próxima data
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateSheet}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all duration-150 min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Manutenção</span>
          </button>
        </div>

        {/* 3 Semantic Status KPIs */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
            <span className="text-[11px] font-medium text-muted-foreground">Em dia</span>
            <p className="mt-1 text-lg sm:text-xl font-semibold text-success tabular-nums">
              {counts.ok}
            </p>
          </div>
        </div>

        {/* Area Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAreaFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
              areaFilter === 'all'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-muted-foreground border-border hover:text-foreground'
            }`}
          >
            Todas ({enrichedList.length})
          </button>
          {HOME_AREAS.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setAreaFilter(area)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                areaFilter === area
                  ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              {HOME_AREA_LABELS[area]}
            </button>
          ))}
        </div>
      </section>

      {/* Maintenance Cards */}
      {visibleList.length === 0 ? (
        <section className={`${SURFACE_CARD} p-8 text-center space-y-2.5`}>
          <Wrench className="h-7 w-7 text-muted-foreground/60 mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            Nenhuma manutenção cadastrada nesta área
          </p>
          <p className="text-xs text-muted-foreground">
            Adicione ciclos recorrentes (15, 30, 90 ou 180 dias) para não esquecer manutenções
            importantes.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {visibleList.map(({ item, urgency }) => {
            const safeUrl = formatSafeUrl(item.externalUrl);
            const badge =
              urgency.status === 'overdue'
                ? {
                    label: `Atrasada (${Math.abs(urgency.daysDiff)}d)`,
                    className: 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/30',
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
            const BadgeIcon = badge.icon;

            return (
              <article key={item.id} className={`${SURFACE_CARD} p-4 sm:p-5 space-y-3.5`}>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badge.className}`}
                      >
                        <BadgeIcon className="h-3 w-3" />
                        {badge.label}
                      </span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {HOME_AREA_LABELS[item.area]}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        a cada {item.frequencyDays}d
                      </span>
                    </div>

                    <h2 className="mt-2 text-base font-semibold tracking-tight text-foreground leading-snug">
                      {item.title}
                    </h2>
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
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dates Strip */}
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/65 p-3 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      Última execução
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatDateKeyShortPT(item.lastDoneDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      Próxima prevista
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatDateKeyShortPT(item.nextDueDate)}
                    </span>
                  </div>
                </div>

                {/* 1-Tap Log Today Button */}
                <button
                  type="button"
                  onClick={() => logHomeMaintenanceToday(item.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-soft)] text-primary border border-primary/25 hover:bg-primary hover:text-primary-foreground py-2 px-3 text-xs font-medium transition-all duration-150 min-h-[38px]"
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span>Registrar Execução Hoje</span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Maintenance Sheet */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingItem ? 'Editar Manutenção' : 'Nova Manutenção Preventiva'}
        subtitle="Configure a frequência em dias para o cálculo automático do próximo vencimento"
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
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="home-maintenance-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              {editingItem ? 'Salvar Alterações' : 'Cadastrar Manutenção'}
            </button>
          </>
        }
      >
        <form id="home-maintenance-form" onSubmit={handleSave} className="space-y-4">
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
              placeholder="Ex.: Limpar filtro do ar-condicionado, Calibrar pneus..."
            />
          </div>

          <div>
            <FieldLabel>Área</FieldLabel>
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

          <div>
            <FieldLabel>Frequência (em dias)</FieldLabel>
            <div className="grid grid-cols-6 gap-1.5 mb-2">
              {FREQUENCY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFormFreq(d)}
                  className={`h-8 rounded-lg border text-[11px] font-medium tabular-nums transition-colors ${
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

          <div>
            <FieldLabel>Atalho Externo (Opcional)</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="App de inventário, veículo ou planilha..."
            />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
