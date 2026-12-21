import React from 'react';
import { Check, ChevronDown, ChevronUp, ListChecks } from 'lucide-react';
import { Task } from '../types/planner';
import { usePlanner } from '../context/PlannerContext';

interface TaskSubtasksBadgeProps {
  task: Task;
  expanded: boolean;
  onToggleExpand: () => void;
}

/**
 * Compact micro-indicator ("2/4" + thin #8057E3 progress bar) rendered inline on task cards.
 */
export const TaskSubtasksBadge: React.FC<TaskSubtasksBadgeProps> = ({
  task,
  expanded,
  onToggleExpand,
}) => {
  const subtasks = task.subtasks;
  if (!subtasks || subtasks.length === 0) return null;

  const doneCount = subtasks.filter((s) => s.done).length;
  const totalCount = subtasks.length;
  const pct = Math.round((doneCount / totalCount) * 100);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggleExpand();
      }}
      aria-expanded={expanded}
      title="Expandir checklist de subtarefas"
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/80 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
    >
      <ListChecks className="h-3 w-3 text-primary shrink-0" />
      <span className="tabular-nums text-foreground">
        {doneCount}/{totalCount}
      </span>
      <span className="h-1 w-9 overflow-hidden rounded-full bg-background/80 dark:bg-white/10">
        <span
          className="block h-full rounded-full obsidian-progress-fill transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </span>
      {expanded ? (
        <ChevronUp className="h-3 w-3 shrink-0" />
      ) : (
        <ChevronDown className="h-3 w-3 shrink-0" />
      )}
    </button>
  );
};

interface TaskSubtasksExpandedListProps {
  task: Task;
}

/**
 * Expandable inline checklist allowing 1-tap subtask checkoff without opening the edit modal.
 */
export const TaskSubtasksExpandedList: React.FC<TaskSubtasksExpandedListProps> = ({ task }) => {
  const { toggleTaskSubtask } = usePlanner();
  const subtasks = task.subtasks;
  if (!subtasks || subtasks.length === 0) return null;

  return (
    <div className="mt-2 pt-2 border-t border-border/70 space-y-1 animate-fade-in">
      {subtasks.map((sub) => (
        <button
          key={sub.id}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleTaskSubtask(task.id, sub.id);
          }}
          className="w-full flex items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-accent/60 transition-colors"
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
              sub.done
                ? 'bg-success border-success text-[#050507]'
                : 'border-input bg-card'
            }`}
          >
            {sub.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
          </span>
          <span
            className={`text-xs leading-snug ${
              sub.done ? 'line-through text-muted-foreground' : 'text-foreground'
            }`}
          >
            {sub.title}
          </span>
        </button>
      ))}
    </div>
  );
};
