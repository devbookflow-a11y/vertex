import React, { useEffect, useState } from 'react';
import { Link2, ExternalLink, Trash2, X, Copy, Check, ChevronDown } from 'lucide-react';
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

/**
 * Shared input surface tokens for Obsidian Dark & Warm Cream.
 * Keeps border contrast, padding, 42px min-height, and focus ring consistent across every modal.
 */
export const MODAL_FIELD_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/70 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 focus-visible:border-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed';

export const MODAL_PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all whitespace-nowrap cursor-pointer';

export const MODAL_SECONDARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer';

/**
 * Focuses an input on mount/open ONLY on desktop pointers so mobile iOS doesn't jump with virtual keyboard.
 */
export function useDesktopAutoFocus<T extends HTMLElement>(
  ref: React.RefObject<T | null>,
  active: boolean
): void {
  useEffect(() => {
    if (!active) return;
    if (typeof window === 'undefined') return;
    const isDesktop = window.matchMedia('(pointer: fine) and (min-width: 768px)').matches;
    if (!isDesktop) return;
    const id = window.setTimeout(() => {
      ref.current?.focus();
    }, 60);
    return () => window.clearTimeout(id);
  }, [ref, active]);
}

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
    className={`${MODAL_FIELD_CLASS} ${className}`}
  />
);

interface TactileTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export const TactileTextarea: React.FC<TactileTextareaProps> = ({
  className = '',
  textareaRef,
  ...props
}) => (
  <textarea
    ref={textareaRef}
    {...props}
    className={`w-full rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/70 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 focus-visible:border-[var(--accent)] disabled:opacity-50 resize-y ${className}`}
  />
);

interface TactileSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  selectRef?: React.RefObject<HTMLSelectElement | null>;
}

export const TactileSelect: React.FC<TactileSelectProps> = ({
  className = '',
  selectRef,
  children,
  ...props
}) => (
  <div className="relative">
    <select
      ref={selectRef}
      {...props}
      className={`${MODAL_FIELD_CLASS} appearance-none pr-9 cursor-pointer ${className}`}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
      aria-hidden="true"
    />
  </div>
);

interface TactileSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id?: string;
  disabled?: boolean;
}

export const TactileSwitch: React.FC<TactileSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  id,
  disabled = false,
}) => (
  <div className="flex items-center justify-between gap-3 min-h-[40px]">
    <label
      htmlFor={id}
      onClick={() => !disabled && onChange(!checked)}
      className={`min-w-0 flex-1 select-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className="block text-xs font-medium text-foreground leading-snug">
        {label}
      </span>
      {description && (
        <span className="block text-[11px] text-muted-foreground mt-0.5 leading-snug">
          {description}
        </span>
      )}
    </label>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
      style={{
        backgroundColor: checked ? 'var(--accent)' : 'var(--bg-surface)',
        borderColor: checked ? 'var(--accent)' : 'var(--card-hover)',
      }}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
);

interface TactileCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export const TactileCheckbox: React.FC<TactileCheckboxProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 min-h-[42px] text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
      checked
        ? 'border-[var(--accent)]/45 bg-[var(--accent-tint)]/60 text-foreground'
        : 'border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] text-foreground hover:border-[var(--card-hover)]'
    }`}
  >
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
        checked
          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
          : 'border-[var(--card-hover)] bg-card text-transparent'
      }`}
    >
      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-xs font-medium leading-snug">{label}</span>
      {description && (
        <span className="block text-[11px] text-muted-foreground mt-0.5 leading-snug">
          {description}
        </span>
      )}
    </span>
  </button>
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
    <div className="flex flex-wrap gap-2">
      {allowNone && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-all duration-150 min-h-[40px] cursor-pointer ${
            value === null
              ? 'bg-foreground text-background border-foreground shadow-xs'
              : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:border-[var(--card-hover)] hover:text-foreground'
          }`}
        >
          Sem pilar
        </button>
      )}
      {pillars.map((p) => {
        const selected = value === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border transition-all duration-150 min-h-[40px] cursor-pointer ${
              selected
                ? 'bg-[var(--primary-soft)] text-foreground border-[var(--accent)]/60 shadow-xs'
                : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:border-[var(--card-hover)] hover:text-foreground'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full shrink-0 transition-transform duration-150 ${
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
    <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
      {TACTILE_DURATIONS.map((opt) => {
        const active = normalized === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded-lg py-1.5 text-xs font-medium tabular-nums transition-all duration-150 min-h-[36px] cursor-pointer ${
              active
                ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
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
      className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-all duration-150 min-h-[38px] cursor-pointer ${
        value === null
          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
          : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:border-[var(--card-hover)] hover:text-foreground'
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
          className={`rounded-xl px-2.5 py-1.5 text-xs font-medium border transition-all duration-150 min-h-[38px] cursor-pointer ${
            active
              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
              : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:border-[var(--card-hover)] hover:text-foreground'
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
              className={`flex h-10 items-center justify-center rounded-xl border text-xs font-semibold transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                  : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:border-[var(--card-hover)] hover:text-foreground'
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
              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent)]/45 bg-[var(--primary-soft)] text-primary font-semibold'
                  : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-muted-foreground hover:border-[var(--card-hover)] hover:text-foreground'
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
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
        {([
          { id: 'high', label: 'Alto' },
          { id: 'medium', label: 'Médio' },
          { id: 'low', label: 'Baixo' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onImpactChange(item.id)}
            className={`rounded-lg py-1.5 min-h-[34px] text-xs font-medium transition-all duration-150 cursor-pointer ${
              impact === item.id
                ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>

    <div>
      <FieldLabel>Esforço</FieldLabel>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
        {([
          { id: 'low', label: 'Baixo' },
          { id: 'medium', label: 'Médio' },
          { id: 'high', label: 'Alto' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onEffortChange(item.id)}
            className={`rounded-lg py-1.5 min-h-[34px] text-xs font-medium transition-all duration-150 cursor-pointer ${
              effort === item.id
                ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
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
      <div className="flex items-center gap-2 min-h-[42px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3.5 transition-all duration-150 focus-within:ring-2 focus-within:ring-[var(--accent)]/25 focus-within:border-[var(--accent)]">
        <Link2 className="h-4 w-4 text-muted-foreground shrink-0" />
        <input
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
        />
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpar link"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {domain && safeUrl && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--primary-soft)] border border-[var(--accent)]/25 px-3 py-2 text-xs">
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
      className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border px-3.5 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
        armed
          ? 'bg-destructive text-destructive-foreground border-destructive shadow-xs'
          : 'border-destructive/25 bg-destructive/5 text-destructive hover:bg-destructive/12'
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
    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-foreground hover:border-[var(--card-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
  >
    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
    <span className="hidden sm:inline">Duplicar</span>
  </button>
);
