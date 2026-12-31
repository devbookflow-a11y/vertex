import React from 'react';
import { AlertCircle, CalendarRange } from 'lucide-react';
import { FieldLabel, TactileInput } from './TactileFormControls';

interface TimeBlockValiditySectionProps {
  idPrefix: string;
  startDate: string;
  endDate: string;
  skipOnHolidays: boolean;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onSkipOnHolidaysChange: (val: boolean) => void;
}

export const TimeBlockValiditySection: React.FC<TimeBlockValiditySectionProps> = ({
  idPrefix,
  startDate,
  endDate,
  skipOnHolidays,
  onStartDateChange,
  onEndDateChange,
  onSkipOnHolidaysChange,
}) => {
  const isInvalidRange = Boolean(startDate && endDate && endDate < startDate);

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/70 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)]">
          <CalendarRange className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span>Vigência & Feriados</span>
        </span>
        {(startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              onStartDateChange('');
              onEndDateChange('');
            }}
            className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
          >
            Limpar datas
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor={`${idPrefix}-start-date`}>Data de início (opcional)</FieldLabel>
          <TactileInput
            id={`${idPrefix}-start-date`}
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="font-mono tabular-nums"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${idPrefix}-end-date`}>Data limite (opcional)</FieldLabel>
          <TactileInput
            id={`${idPrefix}-end-date`}
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="font-mono tabular-nums"
          />
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
        Deixe em branco para manter o bloco ativo sem prazo de encerramento.
      </p>

      {isInvalidRange && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span className="whitespace-normal break-words leading-snug">
            A data limite não pode ser anterior à data de início.
          </span>
        </div>
      )}

      {/* Toggle: Ocultar automaticamente em feriados */}
      <div className="flex items-start justify-between gap-3 pt-2 border-t border-[var(--card-border)]">
        <label
          htmlFor={`${idPrefix}-skip-holidays`}
          className="min-w-0 flex-1 cursor-pointer select-none"
        >
          <span className="block text-xs font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug">
            Ocultar automaticamente em feriados
          </span>
          <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 whitespace-normal break-words leading-snug">
            Suprime este bloco na Timeline 24h, Grade Semanal e Calendário em feriados ativos.
          </span>
        </label>

        <button
          id={`${idPrefix}-skip-holidays`}
          type="button"
          role="switch"
          aria-checked={skipOnHolidays}
          onClick={() => onSkipOnHolidaysChange(!skipOnHolidays)}
          className="relative mt-0.5 inline-flex h-5 w-9 shrink-0 self-start items-center rounded-full border transition-colors cursor-pointer"
          style={{
            backgroundColor: skipOnHolidays ? 'var(--accent)' : 'var(--card)',
            borderColor: skipOnHolidays ? 'var(--accent)' : 'var(--card-hover)',
          }}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
              skipOnHolidays ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
