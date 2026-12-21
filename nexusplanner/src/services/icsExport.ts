import {
  PILLARS,
  PlannerState,
  Task,
  addDaysToDateKey,
  formatRecurrenceSummary,
  getMonthDayFromFlexibleDate,
  getTodayDateKey,
  isRecurringTask,
  parseDateKey,
} from '../types/planner';

export interface IcsExportOptions {
  includeTasks: boolean;
  includeMilestonesAndGoals: boolean;
  includeTrips: boolean;
  includeBirthdays: boolean;
}

export interface IcsExportCounts {
  tasks: number;
  milestonesAndGoals: number;
  trips: number;
  birthdays: number;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/** RFC 5545 line folding at 75 octets (safe approximation at 72 chars) */
function foldIcsLine(line: string): string {
  if (line.length <= 72) return line;
  const parts: string[] = [];
  let remaining = line;
  while (remaining.length > 72) {
    parts.push(remaining.slice(0, 72));
    remaining = ` ${remaining.slice(72)}`;
  }
  parts.push(remaining);
  return parts.join('\r\n');
}

function toIcsDateValue(dateKey: string): string {
  return dateKey.replace(/-/g, '');
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

const ICS_BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

export function buildIcsRrule(task: Task): string | undefined {
  const rec = task.recurrence ?? 'none';
  if (rec === 'none') return undefined;

  let base: string | undefined;

  if (rec === 'daily') {
    base = 'FREQ=DAILY';
  } else if (rec === 'weekly') {
    base = 'FREQ=WEEKLY';
  } else if (rec === 'monthly') {
    base = 'FREQ=MONTHLY';
  } else if (rec === 'custom') {
    const rule = task.recurrenceRule;
    if (!rule) return undefined;

    if (rule.mode === 'interval_days') {
      const interval = Math.max(1, Math.round(rule.interval || 1));
      base = interval === 1 ? 'FREQ=DAILY' : `FREQ=DAILY;INTERVAL=${interval}`;
    } else if (rule.mode === 'weekdays') {
      const uniqueDays = Array.from(
        new Set((rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6))
      ).sort((a, b) => a - b);
      if (uniqueDays.length === 0) return undefined;
      const byDay = uniqueDays.map((d) => ICS_BYDAY[d]).join(',');
      base = `FREQ=WEEKLY;BYDAY=${byDay}`;
    } else if (rule.mode === 'monthly_nth_weekday') {
      const fallbackDow =
        task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
          ? parseDateKey(task.dueDate).getDay()
          : 1;
      const safeWd =
        typeof rule.weekday === 'number' && rule.weekday >= 0 && rule.weekday <= 6
          ? rule.weekday
          : fallbackDow;
      const nth = rule.nthWeek ?? 1;
      base = `FREQ=MONTHLY;BYDAY=${nth}${ICS_BYDAY[safeWd]}`;
    }
  }

  if (!base) return undefined;

  const endDate = task.recurrenceRule?.endDate;
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return `${base};UNTIL=${toIcsDateValue(endDate)}`;
  }

  return base;
}

function isExportableIcsTask(task: Task, todayKey: string): boolean {
  if (task.archived) return false;
  if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return false;

  if (isRecurringTask(task)) {
    const endDate = task.recurrenceRule?.endDate;
    if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate < todayKey) {
      return false;
    }
    return true;
  }

  return !task.completed && task.dueDate >= todayKey;
}

export function countExportableIcsEvents(state: PlannerState): IcsExportCounts {
  const todayKey = getTodayDateKey();

  const tasks = state.tasks.filter((t) => isExportableIcsTask(t, todayKey)).length;

  const goalsWithDate = state.goals.filter(
    (g) => Boolean(g.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(g.targetDate))
  ).length;
  const yearMilestonesWithDate = state.yearMilestones.filter(
    (m) => Boolean(m.date && /^\d{4}-\d{2}-\d{2}$/.test(m.date))
  ).length;

  const trips = state.trips.filter(
    (t) =>
      t.status !== 'completed' &&
      Boolean(
        t.startDate &&
          /^\d{4}-\d{2}-\d{2}$/.test(t.startDate) &&
          t.endDate &&
          /^\d{4}-\d{2}-\d{2}$/.test(t.endDate)
      )
  ).length;

  const birthdays = state.people.filter((p) => Boolean(getMonthDayFromFlexibleDate(p.birthday))).length;

  return {
    tasks,
    milestonesAndGoals: goalsWithDate + yearMilestonesWithDate,
    trips,
    birthdays,
  };
}

export function generateIcsContent(state: PlannerState, options: IcsExportOptions): {
  ics: string;
  eventCount: number;
} {
  const todayKey = getTodayDateKey();
  const currentYear = new Date().getFullYear();
  const dtStamp = formatUtcTimestamp(new Date());
  const appName = state.settings.appName.trim() || 'NexusPlanner';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${escapeIcsText(appName)}//Life OS Calendar Export//PT`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(appName)}`,
  ];

  let eventCount = 0;

  const pushEvent = (fields: {
    uid: string;
    dtStart: string;
    dtEnd: string;
    summary: string;
    description?: string;
    rrule?: string;
    categories?: string;
  }) => {
    eventCount += 1;
    lines.push('BEGIN:VEVENT');
    lines.push(foldIcsLine(`UID:${fields.uid}@nexusplanner.local`));
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${fields.dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${fields.dtEnd}`);
    if (fields.rrule) {
      lines.push(`RRULE:${fields.rrule}`);
    }
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(fields.summary)}`));
    if (fields.description) {
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(fields.description)}`));
    }
    if (fields.categories) {
      lines.push(foldIcsLine(`CATEGORIES:${escapeIcsText(fields.categories)}`));
    }
    lines.push('END:VEVENT');
  };

  // 1. Future uncompleted tasks & active recurring tasks/events with dueDate
  if (options.includeTasks) {
    const futureTasks = state.tasks.filter((t) => isExportableIcsTask(t, todayKey));

    for (const task of futureTasks) {
      const startKey = task.dueDate!;
      const endKey = addDaysToDateKey(startKey, 1);
      const pillarLabel = PILLARS[task.pillar]?.label ?? task.pillar;
      const recSummary = formatRecurrenceSummary(task.recurrence, task.recurrenceRule);
      const isEvent = task.itemType === 'event';
      const descParts = [
        `Pilar: ${pillarLabel}`,
        `Duração estimada: ${task.durationMinutes} min`,
        recSummary ? `Recorrência: ${recSummary}` : '',
        task.isTodayTop3 ? 'Prioridade: Top 3 de Hoje' : '',
        task.externalUrl ? `Link: ${task.externalUrl}` : '',
      ].filter(Boolean);

      pushEvent({
        uid: `task-${task.id}`,
        dtStart: toIcsDateValue(startKey),
        dtEnd: toIcsDateValue(endKey),
        rrule: buildIcsRrule(task),
        summary: task.title,
        description: descParts.join('\n'),
        categories: `${isEvent ? 'Evento' : 'Tarefa'},${PILLARS[task.pillar]?.shortLabel ?? 'Foco'}`,
      });
    }
  }

  // 2. Strategic Goals (targetDate) + Year Milestones (date)
  if (options.includeMilestonesAndGoals) {
    for (const goal of state.goals) {
      if (!goal.targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) continue;
      const endKey = addDaysToDateKey(goal.targetDate, 1);
      const pillarLabel = PILLARS[goal.pillarId]?.label ?? goal.pillarId;
      pushEvent({
        uid: `goal-${goal.id}`,
        dtStart: toIcsDateValue(goal.targetDate),
        dtEnd: toIcsDateValue(endKey),
        summary: `🎯 Meta: ${goal.title}`,
        description: `Pilar: ${pillarLabel}\nHorizonte: ${goal.quarter === 'YEAR' ? 'Anual' : goal.quarter} ${goal.year}`,
        categories: 'Meta,Estrategia',
      });
    }

    for (const ms of state.yearMilestones) {
      if (!ms.date || !/^\d{4}-\d{2}-\d{2}$/.test(ms.date)) continue;
      const endKey = addDaysToDateKey(ms.date, 1);
      const pillarLabel = PILLARS[ms.pillarId]?.label ?? ms.pillarId;
      pushEvent({
        uid: `milestone-${ms.id}`,
        dtStart: toIcsDateValue(ms.date),
        dtEnd: toIcsDateValue(endKey),
        summary: `📌 Marco: ${ms.title}`,
        description: [
          `Pilar: ${pillarLabel}`,
          ms.notes ? `Notas: ${ms.notes}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        categories: 'Marco',
      });
    }
  }

  // 3. Trips (startDate .. endDate, exclusive DTEND = endDate + 1 day)
  if (options.includeTrips) {
    for (const trip of state.trips) {
      if (
        trip.status === 'completed' ||
        !trip.startDate ||
        !trip.endDate ||
        !/^\d{4}-\d{2}-\d{2}$/.test(trip.startDate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(trip.endDate)
      ) {
        continue;
      }
      const exclusiveEnd = addDaysToDateKey(trip.endDate, 1);
      const itinerarySummary =
        trip.itinerary.length > 0
          ? `Roteiro:\n${trip.itinerary.map((d) => `- ${d.dayLabel}: ${d.activities}`).join('\n')}`
          : 'Viagem planejada no NexusPlanner.';

      pushEvent({
        uid: `trip-${trip.id}`,
        dtStart: toIcsDateValue(trip.startDate),
        dtEnd: toIcsDateValue(exclusiveEnd),
        summary: `✈️ Viagem: ${trip.destination}`,
        description: itinerarySummary,
        categories: 'Viagem',
      });
    }
  }

  // 4. Birthdays from People with annual RRULE:FREQ=YEARLY
  if (options.includeBirthdays) {
    for (const person of state.people) {
      const md = getMonthDayFromFlexibleDate(person.birthday);
      if (!md) continue;
      const startKey = `${currentYear}-${md}`;
      const endKey = addDaysToDateKey(startKey, 1);
      const descParts = [
        `Aniversário de ${person.name}`,
        person.giftIdeas.length > 0 ? `Ideias de presente: ${person.giftIdeas.join(', ')}` : '',
        person.notes ? `Notas: ${person.notes}` : '',
      ].filter(Boolean);

      pushEvent({
        uid: `birthday-${person.id}`,
        dtStart: toIcsDateValue(startKey),
        dtEnd: toIcsDateValue(endKey),
        rrule: 'FREQ=YEARLY',
        summary: `🎂 Aniversário: ${person.name}`,
        description: descParts.join('\n'),
        categories: 'Aniversario,Pessoas',
      });
    }
  }

  lines.push('END:VCALENDAR');

  return {
    ics: `${lines.join('\r\n')}\r\n`,
    eventCount,
  };
}

export function downloadIcsFile(
  state: PlannerState,
  options: IcsExportOptions
): { ok: boolean; eventCount: number } {
  const { ics, eventCount } = generateIcsContent(state, options);
  if (eventCount === 0) {
    return { ok: false, eventCount: 0 };
  }

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const todayKey = getTodayDateKey();
  a.href = url;
  a.download = `nexusplanner-calendario-${todayKey}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { ok: true, eventCount };
}
