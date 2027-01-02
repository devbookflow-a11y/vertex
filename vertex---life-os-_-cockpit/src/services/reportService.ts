import {
  PillarId,
  PlannerState,
  formatDateKeyShortPT,
  formatHoursMinutes,
  getChallengeSummary,
  getResolvedPillarList,
  getResolvedPillarMeta,
  getTaskCompletionDates,
  getTaskEffectiveDateKey,
  getTimeBlockDurationMinutes,
  getTodayDateKey,
  isDateInPause,
  isHabitScheduledOnDay,
  isRecurringTask,
  parseDateKey,
  toDateKey,
} from '../types/planner';

export type ReportPeriod = 'this_week' | 'last_week' | 'this_month';

export const REPORT_PERIOD_LABELS: Record<ReportPeriod, string> = {
  this_week: 'Esta Semana',
  last_week: 'Semana Passada',
  this_month: 'Este Mês',
};

export interface PillarReportRow {
  pillarId: PillarId;
  label: string;
  shortLabel: string;
  hex: string;
  completedCount: number;
  investedMinutes: number;
  sharePct: number;
}

export interface ConsolidatedReport {
  period: ReportPeriod;
  periodLabel: string;
  startKey: string;
  endKey: string;
  dateRangeText: string;
  generatedDateKey: string;
  appName: string;
  userName: string;
  top3Done: number;
  top3Total: number;
  top3RatePct: number | null;
  totalFocusedMinutes: number;
  pomodoroMinutes: number;
  totalCompletedTasks: number;
  pillarRows: PillarReportRow[];
  focusProjects: {
    id: string;
    title: string;
    pillarLabel: string;
    progress: number;
    nextAction: string;
  }[];
  habitAdherencePct: number;
  habitCheckinsDone: number;
  habitCheckinsExpected: number;
  activeChallenges: {
    id: string;
    title: string;
    completedCount: number;
    durationDays: number;
    progressPercent: number;
    periodCheckins: number;
  }[];
}

function getRangeForPeriod(period: ReportPeriod, todayKey: string) {
  const today = parseDateKey(todayKey);
  const mondayOffset = (today.getDay() + 6) % 7;
  const currentMonday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - mondayOffset,
    12,
    0,
    0
  );

  if (period === 'this_week') {
    const sunday = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() + 6,
      12,
      0,
      0
    );
    return { startKey: toDateKey(currentMonday), endKey: toDateKey(sunday) };
  }

  if (period === 'last_week') {
    const prevMonday = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() - 7,
      12,
      0,
      0
    );
    const prevSunday = new Date(
      prevMonday.getFullYear(),
      prevMonday.getMonth(),
      prevMonday.getDate() + 6,
      12,
      0,
      0
    );
    return { startKey: toDateKey(prevMonday), endKey: toDateKey(prevSunday) };
  }

  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0);
  const lastOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12, 0, 0);
  return { startKey: toDateKey(firstOfMonth), endKey: toDateKey(lastOfMonth) };
}

function isWithin(dateKey: string | null | undefined, startKey: string, endKey: string): boolean {
  if (!dateKey) return false;
  return dateKey >= startKey && dateKey <= endKey;
}

export function buildConsolidatedReport(
  state: PlannerState,
  period: ReportPeriod
): ConsolidatedReport {
  const todayKey = getTodayDateKey();
  const { startKey, endKey } = getRangeForPeriod(period, todayKey);
  const effectiveEndForAdherence = endKey > todayKey ? todayKey : endKey;

  const activeTasks = state.tasks.filter((t) => !t.archived);
  const getDoneCountInPeriod = (t: (typeof activeTasks)[number]) =>
    getTaskCompletionDates(t).filter((d) => isWithin(d, startKey, endKey)).length;

  const tasksInPeriod = activeTasks.filter((t) => {
    if (getDoneCountInPeriod(t) > 0) return true;
    const effectiveKey = t.completed
      ? (t.completedAt ?? getTaskEffectiveDateKey(t) ?? t.createdAt.slice(0, 10))
      : getTaskEffectiveDateKey(t);
    return isWithin(effectiveKey, startKey, endKey);
  });

  const completedTasks = tasksInPeriod.filter((t) => getDoneCountInPeriod(t) > 0);

  // Top 3 rate
  const top3Tasks = tasksInPeriod.filter((t) => t.isTodayTop3);
  const top3Done = top3Tasks.filter((t) => getDoneCountInPeriod(t) > 0).length;
  const top3Total = top3Tasks.length;
  const top3RatePct = top3Total > 0 ? Math.round((top3Done / top3Total) * 100) : null;

  const getExecutedMinutesForTask = (t: (typeof activeTasks)[number]) => {
    const doneCount = getDoneCountInPeriod(t);
    if (doneCount === 0) return 0;
    const baseMinutes = isRecurringTask(t)
      ? doneCount * (t.durationMinutes || 0)
      : t.durationMinutes || 0;
    return Math.max(baseMinutes, t.focusedMinutes || 0);
  };

  // Focused minutes (tasks + Pomodoro focusedMinutes + completed time blocks)
  const completedTaskMinutes = completedTasks.reduce(
    (sum, t) => sum + getExecutedMinutesForTask(t),
    0
  );
  const inProgressPomodoroMinutes = tasksInPeriod
    .filter((t) => getDoneCountInPeriod(t) === 0 && (t.focusedMinutes ?? 0) > 0)
    .reduce((sum, t) => sum + (t.focusedMinutes || 0), 0);
  const pomodoroMinutes = tasksInPeriod.reduce((sum, t) => sum + (t.focusedMinutes || 0), 0);

  const completedBlockMinutesByPillar: Record<PillarId, number> = {
    focus: 0,
    school: 0,
    dev: 0,
    academic: 0,
    personal: 0,
  };
  let completedBlockMinutes = 0;

  for (const block of state.timeBlocks) {
    const dur = getTimeBlockDurationMinutes(block.startTime, block.endTime);
    const matches = (block.completedDates ?? []).filter((d) => isWithin(d, startKey, endKey));
    if (matches.length > 0) {
      const total = dur * matches.length;
      completedBlockMinutes += total;
      completedBlockMinutesByPillar[block.pillar] += total;
    }
  }

  const totalFocusedMinutes =
    completedTaskMinutes + inProgressPomodoroMinutes + completedBlockMinutes;

  // Pillar balance
  const rawPillars = getResolvedPillarList(state.settings.customPillars).map((pillar) => {
    const doneForPillar = completedTasks.filter((t) => t.pillar === pillar.id);
    const completedCount = doneForPillar.reduce((sum, t) => sum + getDoneCountInPeriod(t), 0);
    const taskMins = doneForPillar.reduce(
      (sum, t) => sum + getExecutedMinutesForTask(t),
      0
    );
    const inProgMins = tasksInPeriod
      .filter(
        (t) =>
          getDoneCountInPeriod(t) === 0 &&
          t.pillar === pillar.id &&
          (t.focusedMinutes ?? 0) > 0
      )
      .reduce((sum, t) => sum + (t.focusedMinutes || 0), 0);
    const investedMinutes = taskMins + inProgMins + completedBlockMinutesByPillar[pillar.id];

    return {
      pillarId: pillar.id,
      label: pillar.label,
      shortLabel: pillar.shortLabel,
      hex: pillar.hex,
      completedCount,
      investedMinutes,
    };
  });

  const totalCompletedTasks = rawPillars.reduce((s, r) => s + r.completedCount, 0);
  const totalInvestedMinutes = rawPillars.reduce((s, r) => s + r.investedMinutes, 0);

  const pillarRows: PillarReportRow[] = rawPillars.map((row) => ({
    ...row,
    sharePct:
      totalInvestedMinutes > 0
        ? Math.round((row.investedMinutes / totalInvestedMinutes) * 100)
        : totalCompletedTasks > 0
          ? Math.round((row.completedCount / totalCompletedTasks) * 100)
          : 0,
  }));

  // Focus projects
  const focusProjects = state.projects
    .filter((p) => p.status === 'focus')
    .map((p) => ({
      id: p.id,
      title: p.title,
      pillarLabel: getResolvedPillarMeta(p.pillar, state.settings.customPillars).shortLabel,
      progress: p.progress,
      nextAction: p.nextAction,
    }));

  // Habits adherence across all elapsed days in the selected range
  let habitCheckinsExpected = 0;
  let habitCheckinsDone = 0;
  if (state.habits.length > 0 && effectiveEndForAdherence >= startKey) {
    const startDt = parseDateKey(startKey);
    const endDt = parseDateKey(effectiveEndForAdherence);
    const cursor = new Date(startDt.getTime());
    while (cursor <= endDt) {
      const key = toDateKey(cursor);
      const dow = cursor.getDay();
      const isDayFrozen = Boolean(isDateInPause(key, state.vacation_periods, 'freezeStreaks'));
      for (const h of state.habits) {
        if (isHabitScheduledOnDay(h, dow)) {
          const isDone = h.completedDates.includes(key);
          if (isDone) {
            habitCheckinsExpected += 1;
            habitCheckinsDone += 1;
          } else if (!isDayFrozen) {
            habitCheckinsExpected += 1;
          }
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  const habitAdherencePct =
    habitCheckinsExpected > 0
      ? Math.round((habitCheckinsDone / habitCheckinsExpected) * 100)
      : 0;

  // Challenges consistency
  const activeChallenges = state.challenges
    .filter((c) => c.status !== 'archived')
    .map((c) => {
      const summary = getChallengeSummary(c, todayKey, state.vacation_periods);
      const periodCheckins = c.completedDates.filter((d) => isWithin(d, startKey, endKey)).length;
      return {
        id: c.id,
        title: c.title,
        completedCount: summary.completedCount,
        durationDays: c.durationDays,
        progressPercent: summary.percent,
        periodCheckins,
      };
    });

  return {
    period,
    periodLabel: REPORT_PERIOD_LABELS[period],
    startKey,
    endKey,
    dateRangeText: `${formatDateKeyShortPT(startKey)} – ${formatDateKeyShortPT(endKey)}`,
    generatedDateKey: todayKey,
    appName: state.settings.appName.trim() || 'NexusPlanner',
    userName:
      state.userProfile.name.trim() ||
      state.userProfile.displayName.trim() ||
      state.settings.userName.trim(),
    top3Done,
    top3Total,
    top3RatePct,
    totalFocusedMinutes,
    pomodoroMinutes,
    totalCompletedTasks,
    pillarRows,
    focusProjects,
    habitAdherencePct,
    habitCheckinsDone,
    habitCheckinsExpected,
    activeChallenges,
  };
}

export function generateMarkdownReport(report: ConsolidatedReport): string {
  const lines: string[] = [];

  lines.push(`# Relatório Executivo — ${report.appName}`);
  lines.push(
    `**Período:** ${report.periodLabel} (${report.dateRangeText}) · **Gerado em:** ${formatDateKeyShortPT(report.generatedDateKey)}`
  );
  if (report.userName) {
    lines.push(`**Responsável:** ${report.userName}`);
  }
  lines.push('');

  lines.push('## 1. Resumo de Execução');
  lines.push(
    `- **Taxa de Conclusão do Top 3:** ${
      report.top3RatePct !== null
        ? `${report.top3RatePct}% (${report.top3Done}/${report.top3Total} prioridades)`
        : 'Sem itens no Top 3 no período'
    }`
  );
  lines.push(
    `- **Tempo Total Focado:** ${formatHoursMinutes(report.totalFocusedMinutes)}${
      report.pomodoroMinutes > 0
        ? ` (sendo ${formatHoursMinutes(report.pomodoroMinutes)} registrados no Modo Foco)`
        : ''
    }`
  );
  lines.push(`- **Entregas Concluídas:** ${report.totalCompletedTasks} tarefas`);
  lines.push(
    `- **Consistência de Hábitos:** ${report.habitAdherencePct}% (${report.habitCheckinsDone}/${report.habitCheckinsExpected} check-ins)`
  );
  lines.push('');

  lines.push('## 2. Equilíbrio por Pilar');
  lines.push('| Pilar | Tarefas Concluídas | Tempo Investido | Participação |');
  lines.push('| --- | ---: | ---: | ---: |');
  for (const row of report.pillarRows) {
    lines.push(
      `| ${row.label} | ${row.completedCount} | ${formatHoursMinutes(row.investedMinutes)} | ${row.sharePct}% |`
    );
  }
  lines.push('');

  lines.push('## 3. Projetos em Foco (Máx. 3)');
  if (report.focusProjects.length === 0) {
    lines.push('- Nenhum projeto ativo em foco no momento.');
  } else {
    for (const proj of report.focusProjects) {
      lines.push(`- **${proj.title}** (${proj.pillarLabel}) — **${proj.progress}%**`);
      lines.push(`  - Próximo passo: ${proj.nextAction || 'Não definido'}`);
    }
  }
  lines.push('');

  lines.push('## 4. Desafios & Hábitos');
  lines.push(
    `- **Hábitos:** ${report.habitAdherencePct}% de aderência no período (${report.habitCheckinsDone} de ${report.habitCheckinsExpected} check-ins previstos).`
  );
  if (report.activeChallenges.length === 0) {
    lines.push('- **Desafios:** Nenhum desafio ativo registrado.');
  } else {
    for (const ch of report.activeChallenges) {
      lines.push(
        `- **Desafio "${ch.title}":** ${ch.completedCount}/${ch.durationDays} dias (${ch.progressPercent}%) · ${ch.periodCheckins} check-in(s) no período.`
      );
    }
  }
  lines.push('');
  lines.push(`---`);
  lines.push(`*Exportado via ${report.appName} (Local-First Life OS)*`);

  return lines.join('\n');
}

export function downloadMarkdownReport(report: ConsolidatedReport): void {
  const md = generateMarkdownReport(report);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `relatorio-nexus-${report.generatedDateKey}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(value: string): string {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value) ? value : '#5B36B8';
}

export function generatePrintableHtmlReport(
  report: ConsolidatedReport,
  options?: { autoPrint?: boolean }
): string {
  const autoPrint = options?.autoPrint ?? false;
  const generatedShort = escapeHtml(formatDateKeyShortPT(report.generatedDateKey));
  const appName = escapeHtml(report.appName);
  const userName = report.userName ? escapeHtml(report.userName) : '';
  const periodLabel = escapeHtml(report.periodLabel);
  const dateRangeText = escapeHtml(report.dateRangeText);

  const top3Value = report.top3RatePct !== null ? `${report.top3RatePct}%` : '—';
  const top3Sub = `${report.top3Done}/${report.top3Total} prioridades`;
  const focusedValue = escapeHtml(formatHoursMinutes(report.totalFocusedMinutes));
  const focusedSub =
    report.pomodoroMinutes > 0
      ? escapeHtml(`${formatHoursMinutes(report.pomodoroMinutes)} Modo Foco`)
      : `${report.totalCompletedTasks} tarefas concluídas`;

  const pillarTableRows = report.pillarRows
    .map((row) => {
      const hex = sanitizeHexColor(row.hex);
      const barWidth = row.sharePct > 0 ? Math.max(row.sharePct, 3) : 0;
      return `
        <tr>
          <td class="col-pillar">
            <span class="pillar-name">
              <span class="pillar-dot" style="background-color:${hex};"></span>
              <span>${escapeHtml(row.label)}</span>
            </span>
          </td>
          <td class="num">${row.completedCount}</td>
          <td class="num">${escapeHtml(formatHoursMinutes(row.investedMinutes))}</td>
          <td class="col-share">
            <div class="share-wrap">
              <div class="share-track">
                <div class="share-fill" style="width:${barWidth}%;background-color:${hex};"></div>
              </div>
              <span class="num share-pct">${row.sharePct}%</span>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  const focusProjectsHtml =
    report.focusProjects.length === 0
      ? `<p class="empty-note">Nenhum projeto em foco no momento.</p>`
      : report.focusProjects
          .map(
            (proj) => `
          <div class="project-card">
            <div class="project-head">
              <div>
                <strong>${escapeHtml(proj.title)}</strong>
                <span class="muted"> · ${escapeHtml(proj.pillarLabel)}</span>
              </div>
              <span class="badge-progress">${proj.progress}%</span>
            </div>
            <div class="project-bar-track">
              <div class="project-bar-fill" style="width:${Math.min(100, Math.max(0, proj.progress))}%;"></div>
            </div>
            <p class="project-next">
              <span class="muted">Próximo passo:</span> ${escapeHtml(proj.nextAction || 'Não definido')}
            </p>
          </div>`
          )
          .join('');

  const challengesHtml =
    report.activeChallenges.length === 0
      ? `<p class="empty-note">Nenhum desafio ativo no momento.</p>`
      : `
        <table class="data-table challenges-table">
          <thead>
            <tr>
              <th>Desafio</th>
              <th class="num">Progresso</th>
              <th class="num">No Período</th>
            </tr>
          </thead>
          <tbody>
            ${report.activeChallenges
              .map(
                (ch) => `
              <tr>
                <td><strong>${escapeHtml(ch.title)}</strong></td>
                <td class="num">${ch.completedCount}/${ch.durationDays} dias (${ch.progressPercent}%)</td>
                <td class="num">${ch.periodCheckins} check-in(s)</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`;

  const autoPrintScript = autoPrint
    ? `
    <script>
      window.addEventListener('load', function () {
        try { window.focus(); } catch (e) {}
        setTimeout(function () {
          try { window.print(); } catch (e) {}
        }, 250);
      });
    </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Relatório Executivo — ${appName} (${escapeHtml(report.generatedDateKey)})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background-color: #f3f4f6;
      color: #111827;
      font-family: 'Geist Variable', 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .print-toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 20px;
      background-color: #ffffff;
      border-bottom: 1px solid #e5e7eb;
    }

    .toolbar-info {
      font-size: 12px;
      color: #4b5563;
    }

    .toolbar-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: none;
      border-radius: 10px;
      background-color: #5b36b8;
      color: #ffffff;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 10px 18px;
      cursor: pointer;
    }

    .toolbar-btn:hover {
      background-color: #4c2b9e;
    }

    .report-sheet {
      max-width: 820px;
      margin: 24px auto;
      padding: 36px 40px;
      background-color: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      box-shadow: 0 8px 28px rgba(17, 24, 39, 0.06);
    }

    .report-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 2px solid #111827;
      margin-bottom: 22px;
    }

    .brand-kicker {
      margin: 0;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #5b36b8;
    }

    .report-title {
      margin: 4px 0 0;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #111827;
    }

    .report-meta {
      text-align: right;
      font-size: 12px;
      color: #4b5563;
    }

    .report-meta strong {
      color: #111827;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 26px;
    }

    .kpi-card {
      border: 1px solid #d1d5db;
      border-radius: 10px;
      padding: 12px 14px;
      background-color: #f9fafb;
      break-inside: avoid;
    }

    .kpi-label {
      margin: 0;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #4b5563;
    }

    .kpi-value {
      margin: 4px 0 2px;
      font-size: 22px;
      font-weight: 700;
      color: #111827;
      font-variant-numeric: tabular-nums;
    }

    .kpi-sub {
      margin: 0;
      font-size: 11px;
      color: #4b5563;
      font-variant-numeric: tabular-nums;
    }

    .section {
      margin-bottom: 24px;
      break-inside: avoid;
    }

    .section-title {
      margin: 0 0 10px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #374151;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #d1d5db;
      border-radius: 10px;
      overflow: hidden;
    }

    .data-table th,
    .data-table td {
      padding: 9px 12px;
      border-bottom: 1px solid #e5e7eb;
      text-align: left;
      font-size: 12.5px;
      color: #111827;
    }

    .data-table th {
      background-color: #f9fafb;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #374151;
    }

    .data-table tr:last-child td {
      border-bottom: none;
    }

    .num {
      text-align: right !important;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .pillar-name {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
    }

    .pillar-dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .col-share {
      width: 34%;
    }

    .share-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .share-track {
      flex: 1;
      height: 7px;
      border-radius: 999px;
      background-color: #e5e7eb;
      overflow: hidden;
    }

    .share-fill {
      height: 100%;
      border-radius: 999px;
    }

    .share-pct {
      min-width: 34px;
      font-weight: 600;
    }

    .project-card {
      border: 1px solid #d1d5db;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 10px;
      background-color: #ffffff;
      break-inside: avoid;
    }

    .project-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
    }

    .badge-progress {
      font-weight: 700;
      color: #5b36b8;
      font-variant-numeric: tabular-nums;
    }

    .project-bar-track {
      margin: 8px 0;
      height: 6px;
      border-radius: 999px;
      background-color: #e5e7eb;
      overflow: hidden;
    }

    .project-bar-fill {
      height: 100%;
      border-radius: 999px;
      background-color: #5b36b8;
    }

    .project-next {
      margin: 0;
      font-size: 12px;
      color: #111827;
    }

    .habit-summary {
      margin: 0 0 12px;
      padding: 10px 14px;
      border: 1px solid #d1d5db;
      border-radius: 10px;
      background-color: #f9fafb;
      font-size: 12.5px;
    }

    .muted {
      color: #4b5563;
    }

    .empty-note {
      margin: 0;
      font-size: 12px;
      color: #4b5563;
    }

    .report-footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #6b7280;
    }

    @media (max-width: 640px) {
      .report-sheet {
        margin: 12px;
        padding: 20px;
      }
      .kpi-grid {
        grid-template-columns: repeat(2, 1fr);
      }
      .report-meta {
        text-align: left;
      }
    }

    @media print {
      @page {
        size: A4;
        margin: 14mm;
      }

      html, body {
        background: #ffffff !important;
        color: #000000 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .print-toolbar,
      .no-print,
      aside,
      nav,
      button {
        display: none !important;
      }

      .report-sheet {
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: #ffffff !important;
      }

      .kpi-card,
      .project-card,
      .habit-summary,
      .data-table th {
        background-color: #f9fafb !important;
        border-color: #cbd5e1 !important;
      }

      .kpi-value,
      .report-title,
      .data-table td,
      .project-next,
      strong {
        color: #000000 !important;
      }
    }
  </style>
</head>
<body>
  <div class="print-toolbar no-print">
    <span class="toolbar-info">
      Versão otimizada para impressão em fundo branco. Use o botão ao lado ou pressione <strong>Ctrl+P</strong> para salvar em PDF.
    </span>
    <button type="button" class="toolbar-btn" onclick="window.print()">
      Imprimir / Salvar como PDF
    </button>
  </div>

  <main class="report-sheet">
    <header class="report-header">
      <div>
        <p class="brand-kicker">${appName} · Relatório de Evolução</p>
        <h1 class="report-title">${periodLabel} (${dateRangeText})</h1>
      </div>
      <div class="report-meta">
        ${userName ? `<div>Responsável: <strong>${userName}</strong></div>` : ''}
        <div>Gerado em: <strong>${generatedShort}</strong></div>
      </div>
    </header>

    <section class="kpi-grid" aria-label="Indicadores principais">
      <div class="kpi-card">
        <p class="kpi-label">Taxa Top 3</p>
        <p class="kpi-value">${top3Value}</p>
        <p class="kpi-sub">${top3Sub}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Tempo Focado</p>
        <p class="kpi-value">${focusedValue}</p>
        <p class="kpi-sub">${focusedSub}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Hábitos</p>
        <p class="kpi-value">${report.habitAdherencePct}%</p>
        <p class="kpi-sub">${report.habitCheckinsDone}/${report.habitCheckinsExpected} check-ins</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Em Foco</p>
        <p class="kpi-value">${report.focusProjects.length}/3</p>
        <p class="kpi-sub">projetos ativos</p>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">1. Equilíbrio por Pilar</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th>Pilar</th>
            <th class="num">Tarefas</th>
            <th class="num">Tempo</th>
            <th>Participação</th>
          </tr>
        </thead>
        <tbody>
          ${pillarTableRows}
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2 class="section-title">2. Projetos em Foco &amp; Próximos Passos</h2>
      ${focusProjectsHtml}
    </section>

    <section class="section">
      <h2 class="section-title">3. Desafios &amp; Consistência</h2>
      <p class="habit-summary">
        <strong>Hábitos:</strong> ${report.habitAdherencePct}% de consistência no período
        (${report.habitCheckinsDone} de ${report.habitCheckinsExpected} check-ins previstos).
      </p>
      ${challengesHtml}
    </section>

    <footer class="report-footer">
      <span>Exportado via ${appName} (Local-First Life OS)</span>
      <span>Janela: ${dateRangeText}</span>
    </footer>
  </main>
  ${autoPrintScript}
</body>
</html>`;
}

export function downloadPrintableHtmlReport(report: ConsolidatedReport): void {
  const html = generatePrintableHtmlReport(report, { autoPrint: false });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `relatorio-nexus-${report.generatedDateKey}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printOrDownloadReport(report: ConsolidatedReport): 'opened' | 'downloaded' {
  try {
    const popup = window.open('', '_blank');
    if (popup && popup.document) {
      const html = generatePrintableHtmlReport(report, { autoPrint: true });
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      return 'opened';
    }
  } catch {
    // Blocked by sandboxed iframe or popup blocker — fall back to printable HTML download
  }

  downloadPrintableHtmlReport(report);
  return 'downloaded';
}
