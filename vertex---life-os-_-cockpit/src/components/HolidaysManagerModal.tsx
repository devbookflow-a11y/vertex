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

function getTypeDotColor(type: HolidayType): string {
  switch (type) {
    case 'national':
      return 'var(--coral)';
    case 'state':
      return 'var(--accent)';
    case 'municipal':
      return '#38BDF8';
    case 'optional':
      return '#F59E0B';
    case 'custom':
    default:
      return 'var(--lime)';
  }
}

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
    setDate(
      `${selectedYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(
        new Date().getDate()
      ).padStart(2, '0')}`
    );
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
      subtitle="Feriados ativos destacam a agenda e suprimem automaticamente blocos fixos configurados."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Top Control Bar: Year Stepper + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="bento inline-flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-colors"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[58px] text-center font-mono text-sm font-semibold tabular-nums text-[var(--text-main)]">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-colors"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => restoreDefaultHolidays(selectedYear)}
              className="bento bento-interactive inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              title={`Restaurar feriados nacionais do Brasil para ${selectedYear} sem apagar personalizados`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Restaurar feriados padrão</span>
            </button>

            <button
              type="button"
              onClick={() => (formOpen && !editingId ? resetForm() : openCreateForm())}
              style={{ backgroundColor: 'var(--accent)' }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Novo Feriado / Recesso</span>
            </button>
          </div>
        </div>

        {/* Inline Bento Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="bento rounded-2xl p-4 space-y-3.5 animate-fade-in"
            style={{ borderColor: 'var(--accent)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-main)]">
                  {editingId ? 'Editar feriado / recesso' : 'Novo feriado / recesso'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)]"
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
                  className="font-mono tabular-nums"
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
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-main)]'
                          : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: getTypeDotColor(t) }}
                      />
                      <span>{HOLIDAY_TYPE_LABELS[t]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/70 px-3 py-2.5 cursor-pointer hover:border-[var(--card-hover)] transition-colors">
                <input
                  type="checkbox"
                  checked={isRecurringYearly}
                  onChange={(e) => setIsRecurringYearly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded cursor-pointer"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-[var(--text-main)]">
                    Repetir todo ano
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)] leading-snug whitespace-normal break-words">
                    Aplica automaticamente na mesma data (dia/mês) em qualquer ano.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/70 px-3 py-2.5 cursor-pointer hover:border-[var(--card-hover)] transition-colors">
                <input
                  type="checkbox"
                  checked={hideFixedBlocks}
                  onChange={(e) => setHideFixedBlocks(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded cursor-pointer"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-[var(--text-main)]">
                    Ocultar blocos fixos
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)] leading-snug whitespace-normal break-words">
                    Suspende blocos fixos marcados para pular feriados neste dia.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                style={{ backgroundColor: 'var(--accent)' }}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity"
              >
                {editingId ? 'Salvar alterações' : 'Adicionar feriado'}
              </button>
            </div>
          </form>
        )}

        {/* Pill Filters: Todos | Nacionais | Personalizados */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] p-1">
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-[var(--card)] text-[var(--text-main)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            <strong className="text-[var(--text-main)]">{counts.enabled}</strong> ativo
            {counts.enabled === 1 ? '' : 's'} em {selectedYear}
          </span>
        </div>

        {/* Movable Holidays Hint when navigating to years without seeded movable dates */}
        {!hasMovableForSelectedYear && (
          <div className="bento flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs">
            <span className="text-[var(--text-muted)] whitespace-normal break-words leading-snug flex-1 min-w-0">
              Feriados móveis de <strong className="text-[var(--text-main)]">{selectedYear}</strong>{' '}
              (Carnaval, Sexta-feira Santa e Corpus Christi) ainda não foram carregados.
            </span>
            <button
              type="button"
              onClick={() => restoreDefaultHolidays(selectedYear)}
              className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-tint)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:opacity-90 transition-opacity shrink-0"
            >
              Carregar {selectedYear}
            </button>
          </div>
        )}

        {/* Unified Hairline-Divided Bento List (ZERO TRUNCATE) */}
        {filteredHolidays.length === 0 ? (
          <div className="bento rounded-2xl border-dashed px-5 py-8 text-center space-y-2">
            <CalendarDays className="mx-auto h-7 w-7 text-[var(--text-muted)]/60" />
            <p className="text-sm font-medium text-[var(--text-main)]">
              Nenhum feriado encontrado neste filtro para {selectedYear}
            </p>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Adicione um feriado estadual, municipal ou recesso personalizado, ou restaure os
              feriados padrão.
            </p>
          </div>
        ) : (
          <div className="bento rounded-2xl px-4 max-h-[50vh] overflow-y-auto">
            {filteredHolidays.map(({ holiday, displayDate }) => {
              const { dayMonth, weekday } = formatDayMonthAndWeekday(displayDate);
              const hidesBlocks = holiday.hideFixedBlocks !== false;
              return (
                <div
                  key={holiday.id}
                  className={`flex items-start justify-between gap-3 py-3 border-b border-[var(--card-border)] last:border-0 transition-opacity ${
                    holiday.enabled ? '' : 'opacity-55'
                  }`}
                >
                  {/* Left: Date Block + Full Title (ZERO TRUNCATE) */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="flex flex-col items-center justify-center rounded-xl border px-2 py-1.5 min-w-[52px] shrink-0 self-start font-mono tabular-nums"
                      style={
                        holiday.enabled
                          ? {
                              borderColor: 'color-mix(in srgb, var(--coral) 32%, transparent)',
                              backgroundColor: 'color-mix(in srgb, var(--coral) 10%, transparent)',
                              color: 'var(--coral)',
                            }
                          : {
                              borderColor: 'var(--card-border)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-muted)',
                            }
                      }
                    >
                      <span className="text-xs font-semibold leading-none">{dayMonth}</span>
                      <span className="mt-1 text-[9px] uppercase tracking-wider opacity-85">
                        {weekday}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                          holiday.enabled
                            ? 'text-[var(--text-main)]'
                            : 'text-[var(--text-muted)] line-through'
                        }`}
                      >
                        {holiday.name}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: getTypeDotColor(holiday.type) }}
                          />
                          <span>{HOLIDAY_TYPE_LABELS[holiday.type]}</span>
                        </span>
                        {holiday.isRecurringYearly && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span className="inline-flex items-center gap-1">
                              <Repeat className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
                              <span>Todo ano</span>
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-3 w-3 shrink-0" />
                          <span>{hidesBlocks ? 'Oculta blocos fixos' : 'Mantém blocos fixos'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Actions: Enable Toggle + Edit + Delete */}
                  <div className="flex items-center gap-1.5 shrink-0 self-start">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={holiday.enabled}
                      onClick={() => toggleHolidayEnabled(holiday.id)}
                      title={holiday.enabled ? 'Desativar feriado' : 'Ativar feriado'}
                      className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer"
                      style={{
                        backgroundColor: holiday.enabled ? 'var(--accent)' : 'var(--bg-surface)',
                        borderColor: holiday.enabled ? 'var(--accent)' : 'var(--card-border)',
                      }}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                          holiday.enabled ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(holiday)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] transition-colors"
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
