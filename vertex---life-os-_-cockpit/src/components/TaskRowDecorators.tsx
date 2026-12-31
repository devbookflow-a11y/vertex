import React from 'react';
import { Check, ChevronDown, ListChecks } from 'lucide-react';
import { PillarId, Task, getResolvedPillarMeta } from '../types/planner';
import { usePlanner } from '../context/PlannerContext';

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function getPillarTagStyle(hex: string, isDark: boolean) {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return {
      hex,
      bg: 'var(--accent-tint)',
      border: 'var(--card-border)',
      text: 'var(--text-main)',
    };
  }
  const { r, g, b } = rgb;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const textRgb = isDark
    ? (() => {
        const lift = luminance < 0.48 ? 0.24 : 0.06;
        return {
          r: Math.round(r + (255 - r) * lift),
          g: Math.round(g + (255 - g) * lift),
          b: Math.round(b + (255 - b) * lift),
        };
      })()
    : (() => {
        const darken = luminance > 0.65 ? 0.48 : luminance > 0.48 ? 0.34 : 0.18;
        return {
          r: Math.round(r * (1 - darken)),
          g: Math.round(g * (1 - darken)),
          b: Math.round(b * (1 - darken)),
        };
      })();

  return {
    hex,
    bg: `rgba(${r}, ${g}, ${b}, ${isDark ? 0.15 : 0.13})`,
    border: `rgba(${r}, ${g}, ${b}, ${isDark ? 0.28 : 0.26})`,
    text: `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`,
  };
}

/**
 * 1. Thin vertical left accent bar (w-1 rounded-full) in the task's exact pillar color.
 */
export const TaskPillarBar: React.FC<{ pillar: PillarId; muted?: boolean }> = ({
  pillar,
  muted = false,
}) => {
  const { state } = usePlanner();
  const meta = getResolvedPillarMeta(pillar, state.settings.customPillars);

  return (
    <span
      aria-hidden="true"
      className="w-1 rounded-full shrink-0 self-stretch transition-opacity duration-150"
      style={{
        backgroundColor: meta.hex,
        opacity: muted ? 0.45 : 1,
      }}
    />
  );
};

/**
 * 2. Discreet compact pillar tag/pill with low-opacity pillar background, legible pillar text, and subtle border.
 */
export const TaskPillarTag: React.FC<{ pillar: PillarId }> = ({ pillar }) => {
  const { state } = usePlanner();
  const meta = getResolvedPillarMeta(pillar, state.settings.customPillars);
  const style = getPillarTagStyle(meta.hex, state.settings.theme === 'dark');

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none shrink-0"
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
        color: style.text,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: style.hex }}
        aria-hidden="true"
      />
      <span>{meta.shortLabel}</span>
    </span>
  );
};

interface TaskSubtasksToggleButtonProps {
  task: Task;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * 3a. Compact clickable subtasks progress button (icon + X/Y + rotating ChevronDown).
 */
export const TaskSubtasksToggleButton: React.FC<TaskSubtasksToggleButtonProps> = ({
  task,
  expanded,
  onToggle,
}) => {
  const { state } = usePlanner();
  const subtasks = task.subtasks ?? [];
  if (subtasks.length === 0) return null;

  const doneCount = subtasks.filter((s) => s.done).length;
  const meta = getResolvedPillarMeta(task.pillar, state.settings.customPillars);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-expanded={expanded}
      aria-label={`${expanded ? 'Recolher' : 'Expandir'} subtarefas (${doneCount} de ${subtasks.length} concluídas)`}
      className="inline-flex items-center gap-1 rounded-full border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono font-medium text-[var(--text-muted)] hover:border-[var(--card-hover)] hover:text-[var(--text-main)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
    >
      <ListChecks
        className="h-3 w-3 shrink-0"
        style={{
          color: doneCount === subtasks.length ? meta.hex : undefined,
        }}
      />
      <span className="tabular-nums">
        {doneCount}/{subtasks.length}
      </span>
      <ChevronDown
        className={`h-3 w-3 shrink-0 transition-transform duration-200 ${
          expanded ? 'rotate-180' : ''
        }`}
      />
    </button>
  );
};

interface TaskSubtasksAccordionProps {
  task: Task;
  expanded: boolean;
}

/**
 * 3b. Smooth expandable subtasks checklist directly below a task row.
 * Checking/unchecking never triggers parent task completion.
 */
export const TaskSubtasksAccordion: React.FC<TaskSubtasksAccordionProps> = ({
  task,
  expanded,
}) => {
  const { state, toggleTaskSubtask } = usePlanner();
  const subtasks = task.subtasks ?? [];
  if (subtasks.length === 0) return null;

  const meta = getResolvedPillarMeta(task.pillar, state.settings.customPillars);

  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        expanded
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0 pointer-events-none'
      }`}
      aria-hidden={!expanded}
    >
      <div className="overflow-hidden">
        <div className="mt-2 ml-4 pl-3 border-l border-[var(--card-border)] space-y-1">
          {subtasks.map((sub) => (
            <button
              key={sub.id}
              type="button"
              tabIndex={expanded ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                toggleTaskSubtask(task.id, sub.id);
              }}
              aria-pressed={sub.done}
              className="w-full flex items-start gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-[var(--bg-surface)]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
            >
              <span
                className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-all duration-150"
                style={{
                  borderColor: sub.done ? meta.hex : 'var(--card-hover)',
                  backgroundColor: sub.done ? meta.hex : 'transparent',
                }}
              >
                {sub.done && <Check className="h-2.5 w-2.5 text-white stroke-[3]" />}
              </span>
              <span
                className={`min-w-0 flex-1 text-xs leading-snug whitespace-normal break-words transition-colors ${
                  sub.done
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-main)]'
                }`}
              >
                {sub.title}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
