import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  HOLIDAY_TYPE_LABELS,
  Holiday,
  HolidayType,
  getResolvedHolidayDateForYear,
  parseDateKey,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import { FieldLabel, TactileInput, TwoStepDeleteButton } from './ui/TactileFormControls';

type HolidayFilterTab = 'all' | 'national' | 'custom';

const HOLIDAY_TYPES: HolidayType[] = ['national', 'state', 'municipal', 'optional', 'custom'];

const TYPE_BADGE_STYLES: Record<HolidayType, string> = {
  national: 'border-[#F9D354]/35 bg-[#F9D354]/12 text-[#F9D354]',
  state: 'border-[#8057E3]/35 bg-[#8057E3]/15 text-[#A78BFA]',
  municipal: 'border-sky-400/35 bg-sky-400/12 text-sky-300',
  optional: 'border-amber-400/35 bg-amber-400/12 text-amber-300',
  custom: 'border-[#8FD84A]/35 bg-[#8FD84A]/12 text-[#8FD84A]',
};

function formatDayMonthAndWeekday(dateKey: string): { dayMonth: string; weekday: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return { dayMonth: dateKey, weekday: '' };
  }
  const [, m, d] = dateKey.split('-');
  const dt = parseDateKey(dateKey);
  const dow = DAYS_OF_WEEK[dt.getDay()];
  return {
    dayMonth: `${d}/${m}`,
    weekday: dow ? dow.short : '',
  };
}

export const HolidaysManagerModal: React.FC = () => {
  const {
    state,
    holidaysManagerOpen,
    setHolidaysManagerOpen,
    addHoliday,
    updateHoliday,
    toggleHolidayEnabled,
    deleteHoliday,
    restoreDefaultHolidays,
    showToast,
  } = usePlanner();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [filterTab, setFilterTab] = useState<HolidayFilterTab>('all');

  // Form state
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState<string>('');
  const [date, setDate] = useState<string>(`${currentYear}-01-01`);
  const [type, setType] = useState<HolidayType>('custom');
  const [isRecurringYearly, setIsRecurringYearly] = useState<boolean>(false);
  const [hideFixedBlocks, setHideFixedBlocks] = useState<boolean>(true);

  const resetForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setName('');
    setDate(`${selectedYear}-01-01`);
    setType('custom');
    setIsRecurringYearly(false);
    setHideFixedBlocks(true);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setDate(`${selectedYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`);
    setType('custom');
    setIsRecurringYearly(false);
    setHideFixedBlocks(true);
    setFormOpen(true);
  };

  const startEdit = (holiday: Holiday) => {
    setEditingId(holiday.id);
    setName(holiday.name);
    setDate(getResolvedHolidayDateForYear(holiday, selectedYear));
    setType(holiday.type);
    setIsRecurringYearly(holiday.isRecurringYearly);
    setHideFixedBlocks(holiday.hideFixedBlocks !== false);
    setFormOpen(true);
  };

  const handleClose = () => {
    resetForm();
    setHolidaysManagerOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Informe o nome do feriado ou recesso.', 'error');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      showToast('Selecione uma data válida.', 'error');
      return;
    }

    if (editingId) {
      updateHoliday(editingId, {
        name: trimmed,
        date,
        type,
        isRecurringYearly,
        hideFixedBlocks,
      });
      showToast('Feriado atualizado.', 'success');
    } else {
      addHoliday({
        name: trimmed,
        date,
        type,
        isRecurringYearly,
        enabled: true,
        hideFixedBlocks,
      });
      const enteredYear = Number(date.slice(0, 4));
      if (!isRecurringYearly && Number.isFinite(enteredYear) && enteredYear !== selectedYear) {
        setSelectedYear(enteredYear);
      }
    }

    resetForm();
  };

  const holidaysForYear = useMemo(() => {
    const all = state.holidays ?? [];
    return all
      .filter((h) => h.isRecurringYearly || h.date.startsWith(`${selectedYear}-`))
      .map((h) => ({
        holiday: h,
        displayDate: getResolvedHolidayDateForYear(h, selectedYear),
      }))
      .sort((a, b) => {
        if (a.displayDate !== b.displayDate) return a.displayDate.localeCompare(b.displayDate);
        return a.holiday.name.localeCompare(b.holiday.name);
      });
  }, [state.holidays, selectedYear]);

  const counts = useMemo(() => {
    let national = 0;
    let custom = 0;
    let enabled = 0;
    for (const item of holidaysForYear) {
      if (item.holiday.enabled) enabled += 1;
      if (item.holiday.type === 'national') national += 1;
      else custom += 1;
    }
    return {
      all: holidaysForYear.length,
      national,
      custom,
      enabled,
    };
  }, [holidaysForYear]);

  const filteredHolidays = useMemo(() => {
    if (filterTab === 'national') {
      return holidaysForYear.filter((i) => i.holiday.type === 'national');
    }
    if (filterTab === 'custom') {
      return holidaysForYear.filter((i) => i.holiday.type !== 'national');
    }
    return holidaysForYear;
  }, [holidaysForYear, filterTab]);

  const hasMovableForSelectedYear = useMemo(() => {
    const ids = new Set((state.holidays ?? []).map((h) => h.id));
    return (
      ids.has(`hol_br_carnaval_${selectedYear}`) ||
      ids.has(`hol_br_sexta_santa_${selectedYear}`) ||
      ids.has(`hol_br_corpus_christi_${selectedYear}`)
    );
  }, [state.holidays, selectedYear]);

  return (
    <ResponsiveSheet
      open={holidaysManagerOpen}
      onClose={handleClose}
      title="Feriados e Recessos"
      subtitle="Feriados ativos destacam o calendário e suprimem blocos fixos configurados automaticamente."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Top Control Bar: Year Stepper + Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[64px] text-center text-sm font-bold tabular-nums text-foreground">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => restoreDefaultHolidays(selectedYear)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-border/80 transition-colors"
              title={`Restaurar feriados nacionais do Brasil para ${selectedYear} sem apagar personalizados`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar feriados padrão</span>
            </button>

            <button
              type="button"
              onClick={() => (formOpen && !editingId ? resetForm() : openCreateForm())}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-95 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo Feriado / Recesso</span>
            </button>
          </div>
        </div>

        {/* Inline Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#8057E3]/35 bg-[#111116] p-4 space-y-3.5 animate-fade-in"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#F9D354]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {editingId ? 'Editar feriado / recesso' : 'Novo feriado / recesso'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Fechar formulário"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <FieldLabel htmlFor="holiday-name">Nome *</FieldLabel>
                <TactileInput
                  id="holiday-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Aniversário da Cidade, Recesso Escolar..."
                  required
                  autoFocus
                />
              </div>
              <div className="sm:col-span-5">
                <FieldLabel htmlFor="holiday-date">Data *</FieldLabel>
                <TactileInput
                  id="holiday-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <FieldLabel>Tipo</FieldLabel>
              <div className="flex flex-wrap gap-1.5">
                {HOLIDAY_TYPES.map((t) => {
                  const active = type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                        active
                          ? TYPE_BADGE_STYLES[t]
                          : 'border-border bg-secondary/50 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {HOLIDAY_TYPE_LABELS[t]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 cursor-pointer hover:border-border/80 transition-colors">
                <input
                  type="checkbox"
                  checked={isRecurringYearly}
                  onChange={(e) => setIsRecurringYearly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#8057E3] cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-foreground">
                    Repetir todo ano
                  </span>
                  <span className="block text-[10px] text-muted-foreground">
                    Aplica automaticamente na mesma data (dia/mês) em qualquer ano.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 cursor-pointer hover:border-border/80 transition-colors">
                <input
                  type="checkbox"
                  checked={hideFixedBlocks}
                  onChange={(e) => setHideFixedBlocks(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#8057E3] cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-foreground">
                    Ocultar blocos fixos
                  </span>
                  <span className="block text-[10px] text-muted-foreground">
                    Suspende blocos fixos marcados para pular feriados neste dia.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-border bg-secondary px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-95 transition-opacity"
              >
                {editingId ? 'Salvar alterações' : 'Adicionar feriado'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Tabs + Active Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/50 p-1">
            {(
              [
                { id: 'all', label: 'Todos', count: counts.all },
                { id: 'national', label: 'Nacionais', count: counts.national },
                { id: 'custom', label: 'Personalizados', count: counts.custom },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'bg-card text-foreground shadow-sm border border-border/80'
                      : 'text-muted-foreground hover:text-foreground border border-transparent'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? 'bg-primary/15 text-primary font-semibold' : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] text-muted-foreground tabular-nums">
            <strong className="text-foreground">{counts.enabled}</strong> ativo
            {counts.enabled === 1 ? '' : 's'} em {selectedYear}
          </span>
        </div>

        {/* Movable Holidays Hint when navigating far years */}
        {!hasMovableForSelectedYear && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F9D354]/25 bg-[#F9D354]/[0.06] px-3.5 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Feriados móveis de <strong className="text-foreground">{selectedYear}</strong> (Carnaval, Sexta-feira Santa e Corpus Christi) ainda não foram carregados.
            </span>
            <button
              type="button"
              onClick={() => restoreDefaultHolidays(selectedYear)}
              className="rounded-lg border border-[#F9D354]/40 bg-[#F9D354]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F9D354] hover:bg-[#F9D354]/25 transition-colors"
            >
              Carregar {selectedYear}
            </button>
          </div>
        )}

        {/* Holidays List */}
        {filteredHolidays.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-secondary/20 px-5 py-8 text-center space-y-2">
            <CalendarDays className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              Nenhum feriado encontrado neste filtro para {selectedYear}
            </p>
            <p className="text-xs text-muted-foreground">
              Adicione um feriado estadual, municipal ou recesso personalizado, ou restaure os feriados padrão.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-0.5">
            {filteredHolidays.map(({ holiday, displayDate }) => {
              const { dayMonth, weekday } = formatDayMonthAndWeekday(displayDate);
              const hidesBlocks = holiday.hideFixedBlocks !== false;
              return (
                <div
                  key={holiday.id}
                  className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                    holiday.enabled
                      ? 'border-border bg-secondary/35 hover:border-border/90'
                      : 'border-border/50 bg-secondary/15 opacity-60'
                  }`}
                >
                  {/* Date Pill + Main Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 min-w-[54px] shrink-0 tabular-nums ${
                        holiday.enabled
                          ? 'border-[#F9D354]/30 bg-[#F9D354]/10 text-[#F9D354]'
                          : 'border-border bg-secondary text-muted-foreground'
                      }`}
                    >
                      <span className="text-xs font-bold leading-none">{dayMonth}</span>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider opacity-85">
                        {weekday}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm font-semibold truncate ${
                            holiday.enabled ? 'text-foreground' : 'text-muted-foreground line-through'
                          }`}
                        >
                          {holiday.name}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                            TYPE_BADGE_STYLES[holiday.type]
                          }`}
                        >
                          {HOLIDAY_TYPE_LABELS[holiday.type]}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                        {holiday.isRecurringYearly && (
                          <span className="inline-flex items-center gap-1">
                            <Repeat className="h-3 w-3 text-[#A78BFA]" />
                            Todo ano
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-3 w-3" />
                          {hidesBlocks ? 'Oculta blocos fixos' : 'Mantém blocos fixos'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Actions: Enable Switch + Edit + Delete */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={holiday.enabled}
                      onClick={() => toggleHolidayEnabled(holiday.id)}
                      title={holiday.enabled ? 'Desativar feriado' : 'Ativar feriado'}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                        holiday.enabled
                          ? 'border-[#8057E3] bg-[#8057E3]'
                          : 'border-border bg-secondary'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                          holiday.enabled ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(holiday)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
                      title="Editar feriado"
                      aria-label={`Editar ${holiday.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <TwoStepDeleteButton
                      onConfirmDelete={() => deleteHoliday(holiday.id)}
                      label="Excluir"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ResponsiveSheet>
  );
};
