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
    <div className="rounded-xl border border-border/80 bg-secondary/35 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <CalendarRange className="h-3.5 w-3.5 text-[#8057E3]" />
          Vigência / Prazo
        </span>
        {(startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              onStartDateChange('');
              onEndDateChange('');
            }}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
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
            className="tabular-nums"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${idPrefix}-end-date`}>
            Data limite (até quando repetir)
          </FieldLabel>
          <TactileInput
            id={`${idPrefix}-end-date`}
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="tabular-nums"
          />
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Deixe em branco para repetir indefinidamente.
      </p>

      {isInvalidRange && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] font-medium text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>A data limite não pode ser anterior à data de início.</span>
        </div>
      )}

      <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
        <input
          id={`${idPrefix}-skip-holidays`}
          type="checkbox"
          checked={skipOnHolidays}
          onChange={(e) => onSkipOnHolidaysChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-[#8057E3] cursor-pointer"
        />
        <span className="text-xs text-foreground leading-snug">
          Ocultar automaticamente em feriados
          <span className="block text-[10px] text-muted-foreground mt-0.5">
            Suprime este bloco nos dias com feriado ou recesso ativo.
          </span>
        </span>
      </label>
    </div>
  );
};
