import React, { useEffect, useState } from 'react';
import { Link2, ExternalLink, Trash2, X, Copy } from 'lucide-react';
import {
  ALL_DAYS_OF_WEEK,
  DAYS_OF_WEEK,
  EffortLevel,
  ImpactLevel,
  PillarId,
  formatSafeUrl,
  getResolvedPillarList,
} from '../../types/planner';
import { usePlanner } from '../../context/PlannerContext';

export const FieldLabel: React.FC<{
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  rightSlot?: React.ReactNode;
}> = ({ htmlFor, children, required, rightSlot }) => (
  <div className="flex items-center justify-between gap-2 mb-1.5">
    <label
      htmlFor={htmlFor}
      className="block text-xs font-medium text-muted-foreground"
    >
      {children}
      {required && <span className="text-destructive ml-1">*</span>}
    </label>
    {rightSlot}
  </div>
);

interface TactileInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const TactileInput: React.FC<TactileInputProps> = ({
  className = '',
  inputRef,
  ...props
}) => (
  <input
    ref={inputRef}
    {...props}
    className={`w-full rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-primary/60 ${className}`}
  />
);

interface PillarSelectorProps {
  value: PillarId | null;
  onChange: (pillar: PillarId | null) => void;
  allowNone?: boolean;
}

export const PillarSelector: React.FC<PillarSelectorProps> = ({
  value,
  onChange,
  allowNone = false,
}) => {
  const { state } = usePlanner();
  const pillars = getResolvedPillarList(state.settings.customPillars);

  return (
    <div className="flex flex-wrap gap-1.5">
      {allowNone && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium border transition-all duration-150 min-h-[36px] ${
            value === null
              ? 'bg-foreground text-background border-foreground shadow-xs'
              : 'bg-secondary text-muted-foreground border-input hover:bg-accent hover:text-foreground'
          }`}
        >
          Sem categoria
        </button>
      )}
      {pillars.map((p) => {
        const selected = value === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium border transition-all duration-150 min-h-[36px] ${
              selected
                ? 'bg-[var(--primary-soft)] text-foreground border-primary/50 shadow-xs'
                : 'bg-secondary text-muted-foreground border-input hover:bg-accent hover:text-foreground'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 transition-transform duration-150 ${
                selected ? 'scale-110' : 'opacity-85'
              }`}
              style={{ backgroundColor: p.hex }}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{p.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
};

const TACTILE_DURATIONS = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 60, label: '1h' },
  { value: 120, label: '2h+' },
] as const;

export const DurationSelector: React.FC<{
  value: number;
  onChange: (minutes: number) => void;
}> = ({ value, onChange }) => {
  const normalized = value >= 90 ? 120 : value;
  return (
    <div className="grid grid-cols-5 gap-1 rounded-xl bg-secondary p-1 border border-input">
      {TACTILE_DURATIONS.map((opt) => {
        const active = normalized === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded-lg py-1.5 text-xs font-medium tabular-nums transition-all duration-150 min-h-[34px] ${
              active
                ? 'bg-card text-foreground border border-border shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};

export const DaySelector: React.FC<{
  value: number | null;
  onChange: (day: number | null) => void;
}> = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-1.5">
    <button
      type="button"
      onClick={() => onChange(null)}
      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-all duration-150 min-h-[36px] ${
        value === null
          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
          : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
      }`}
    >
      Na semana
    </button>
    {DAYS_OF_WEEK.map((d) => {
      const active = value === d.id;
      return (
        <button
          key={d.id}
          type="button"
          onClick={() => onChange(d.id)}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-all duration-150 min-h-[36px] ${
            active
              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
              : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
          }`}
        >
          {d.short}
        </button>
      );
    })}
  </div>
);

const WEEKDAY_PRESETS: { id: string; label: string; days: number[] }[] = [
  { id: 'weekdays', label: 'Seg–Sex', days: [1, 2, 3, 4, 5] },
  { id: 'all', label: 'Todos', days: ALL_DAYS_OF_WEEK },
  { id: 'weekend', label: 'Fim de semana', days: [0, 6] },
];

export const TimeBlockDaysSelector: React.FC<{
  value: number[];
  onChange: (days: number[]) => void;
}> = ({ value, onChange }) => {
  const normalized =
    value.length > 0
      ? Array.from(new Set(value.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b)
      : ALL_DAYS_OF_WEEK;

  const toggleDay = (dayId: number) => {
    if (normalized.includes(dayId)) {
      if (normalized.length <= 1) return; // keep at least 1 active day
      onChange(normalized.filter((d) => d !== dayId));
    } else {
      onChange([...normalized, dayId].sort((a, b) => a - b));
    }
  };

  const matchesPreset = (presetDays: number[]) =>
    presetDays.length === normalized.length &&
    presetDays.every((d) => normalized.includes(d));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-7 gap-1.5">
        {DAYS_OF_WEEK.map((d) => {
          const active = normalized.includes(d.id);
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => toggleDay(d.id)}
              aria-label={d.full}
              aria-pressed={active}
              title={d.full}
              className={`flex h-9 items-center justify-center rounded-lg border text-xs font-semibold transition-all duration-150 ${
                active
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                  : 'bg-secondary text-muted-foreground border-input hover:bg-accent hover:text-foreground'
              }`}
            >
              {d.letter}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {WEEKDAY_PRESETS.map((preset) => {
          const active = matchesPreset(preset.days);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange([...preset.days])}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-primary/45 bg-[var(--primary-soft)] text-primary font-semibold'
                  : 'border-border bg-secondary/60 text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ImpactEffortSelector: React.FC<{
  impact: ImpactLevel;
  effort: EffortLevel;
  onImpactChange: (v: ImpactLevel) => void;
  onEffortChange: (v: EffortLevel) => void;
}> = ({ impact, effort, onImpactChange, onEffortChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <div>
      <FieldLabel>Impacto</FieldLabel>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
        {([
          { id: 'high', label: 'Alto' },
          { id: 'medium', label: 'Médio' },
          { id: 'low', label: 'Baixo' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onImpactChange(item.id)}
            className={`rounded-md py-1.5 text-xs font-medium transition-all duration-150 ${
              impact === item.id
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>

    <div>
      <FieldLabel>Esforço</FieldLabel>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
        {([
          { id: 'low', label: 'Baixo' },
          { id: 'medium', label: 'Médio' },
          { id: 'high', label: 'Alto' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onEffortChange(item.id)}
            className={`rounded-md py-1.5 text-xs font-medium transition-all duration-150 ${
              effort === item.id
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  </div>
);

function extractDomainPreview(rawUrl: string): string | null {
  const safe = formatSafeUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export const DeepLinkInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder = 'https://notion.so/... ou github.com/...' }) => {
  const safeUrl = formatSafeUrl(value);
  const domain = extractDomainPreview(value);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 transition-all duration-150 focus-within:ring-2 focus-within:ring-ring/50 focus-within:border-primary/60">
        <Link2 className="h-4 w-4 text-muted-foreground shrink-0" />
        <input
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpar link"
            className="p-1 text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {domain && safeUrl && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--primary-soft)] border border-primary/20 px-3 py-1.5 text-xs">
          <span className="text-primary font-medium truncate">
            Atalho externo: <strong>{domain}</strong>
          </span>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
          >
            <span>Testar</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </div>
  );
};

export const TwoStepDeleteButton: React.FC<{
  onConfirmDelete: () => void;
  label?: string;
}> = ({ onConfirmDelete, label = 'Excluir' }) => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      onClick={() => {
        if (!armed) {
          setArmed(true);
        } else {
          onConfirmDelete();
        }
      }}
      className={`inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border px-3.5 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
        armed
          ? 'bg-destructive text-destructive-foreground border-destructive shadow-xs'
          : 'border-destructive/30 text-destructive hover:bg-destructive/10'
      }`}
    >
      <Trash2 className="h-3.5 w-3.5" />
      <span>{armed ? 'Confirmar?' : label}</span>
    </button>
  );
};

export const DuplicateActionButton: React.FC<{
  onClick: () => void;
}> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title="Duplicar item"
    className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors whitespace-nowrap shrink-0"
  >
    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
    <span className="hidden sm:inline">Duplicar</span>
  </button>
);
