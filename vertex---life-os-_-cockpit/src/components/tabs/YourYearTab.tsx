import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Plus,
  Check,
  Pencil,
  Sparkles,
  Calendar,
  ArrowRight,
  Flame,
  PauseCircle,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  PillarId,
  QUARTER_META,
  VACATION_PERIOD_TYPE_LABELS,
  YearMilestone,
  diffDaysBetweenKeys,
  formatDateKeyShortPT,
  getCurrentQuarter,
  getGoalComputedProgress,
  getQuarterFromDateKey,
  getResolvedPillarMeta,
  getTaskCompletionDates,
  getTodayDateKey,
  getVacationPeriodStatus,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  FieldLabel,
  PillarSelector,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { ConsistencyHeatmap } from '../ConsistencyHeatmap';
import { WheelOfLifeCard } from '../WheelOfLifeCard';
import { YearFrequencyRetrospectiveCard } from '../analytics/YearFrequencyRetrospectiveCard';

type QuarterKey = 'Q1' | 'Q2' | 'Q3' | 'Q4';

const MONTHS_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export const YourYearTab: React.FC = () => {
  const {
    state,
    addYearMilestone,
    updateYearMilestone,
    deleteYearMilestone,
    updateYearReflection,
    openVacationModal,
    navigateTo,
  } = usePlanner();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();
  const currentQuarter = getCurrentQuarter();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [reflectionQuarter, setReflectionQuarter] = useState<QuarterKey>(currentQuarter);

  // Milestone Create / Edit Sheet
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<YearMilestone | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(getTodayDateKey());
  const [formPillar, setFormPillar] = useState<PillarId>('focus');
  const [formNotes, setFormNotes] = useState('');

  const reflection = state.yearReflections[selectedYear] ?? {
    year: selectedYear,
    themeWord: '',
    statement: '',
    quarterNotes: { Q1: '', Q2: '', Q3: '', Q4: '' },
  };

  const goalsForYear = useMemo(
    () => state.goals.filter((g) => g.year === selectedYear),
    [state.goals, selectedYear]
  );

  const milestonesForYear = useMemo(
    () =>
      state.yearMilestones
        .filter((m) => m.date.startsWith(`${selectedYear}-`))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.yearMilestones, selectedYear]
  );

  const todayKey = getTodayDateKey();
  const pausesForYear = useMemo(() => {
    const yearStart = `${selectedYear}-01-01`;
    const yearEnd = `${selectedYear}-12-31`;
    return (state.vacation_periods ?? [])
      .filter((p) => p.startDate <= yearEnd && p.endDate >= yearStart)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [state.vacation_periods, selectedYear]);

  // Combined vertical timeline of YearMilestones + Goals with targetDate
  const timelineEntries = useMemo(() => {
    const entries: {
      id: string;
      kind: 'milestone' | 'goal';
      date: string;
      title: string;
      pillarId: PillarId;
      notes?: string;
      done: boolean;
      rawMilestone?: YearMilestone;
    }[] = [
      ...milestonesForYear.map((m) => ({
        id: m.id,
        kind: 'milestone' as const,
        date: m.date,
        title: m.title,
        pillarId: m.pillarId,
        notes: m.notes,
        done: Boolean(m.done),
        rawMilestone: m,
      })),
      ...goalsForYear
        .filter((g) => Boolean(g.targetDate))
        .map((g) => ({
          id: `goal_tl_${g.id}`,
          kind: 'goal' as const,
          date: g.targetDate!,
          title: g.title,
          pillarId: g.pillarId,
          notes: `Prazo de Meta (${g.quarter === 'YEAR' ? 'Anual' : g.quarter})`,
          done: g.status === 'achieved',
        })),
    ];

    return entries.sort((a, b) => a.date.localeCompare(b.date));
  }, [milestonesForYear, goalsForYear]);

  // Compute annual activity per month & active days for KPIs + 12-Month Matrix
  const annualActivity = useMemo(() => {
    const prefix = `${selectedYear}-`;
    const activeDates = new Set<string>();
    const monthActiveDays: Set<string>[] = Array.from({ length: 12 }, () => new Set<string>());
    const monthEventsCount: number[] = Array(12).fill(0);
    const monthMilestonesCount: number[] = Array(12).fill(0);

    const recordDate = (dateKey?: string) => {
      if (!dateKey || !dateKey.startsWith(prefix)) return;
      const monthNum = Number(dateKey.slice(5, 7));
      if (monthNum < 1 || monthNum > 12) return;
      activeDates.add(dateKey);
      monthActiveDays[monthNum - 1].add(dateKey);
      monthEventsCount[monthNum - 1] += 1;
    };

    for (const task of state.tasks) {
      for (const d of getTaskCompletionDates(task)) {
        recordDate(d);
      }
    }
    for (const habit of state.habits) {
      for (const d of habit.completedDates ?? []) {
        recordDate(d);
      }
    }
    for (const ch of state.challenges) {
      for (const d of ch.completedDates ?? []) {
        recordDate(d);
      }
    }
    for (const log of state.workoutLogs) {
      recordDate(log.date);
    }
    for (const entry of timelineEntries) {
      if (!entry.date.startsWith(prefix)) continue;
      const m = Number(entry.date.slice(5, 7));
      if (m >= 1 && m <= 12) {
        monthMilestonesCount[m - 1] += 1;
      }
    }

    const maxMonthDays = Math.max(1, ...monthActiveDays.map((s) => s.size));
    const months = MONTHS_SHORT_PT.map((label, idx) => {
      const daysCount = monthActiveDays[idx].size;
      const intensity = daysCount > 0 ? Math.max(0.22, Math.min(1, daysCount / maxMonthDays)) : 0;
      return {
        index: idx,
        label,
        activeDays: daysCount,
        eventsCount: monthEventsCount[idx],
        milestonesCount: monthMilestonesCount[idx],
        intensity,
      };
    });

    const activeMonthsCount = months.filter((m) => m.activeDays > 0).length;

    return {
      totalActiveDays: activeDates.size,
      activeMonthsCount,
      months,
    };
  }, [
    selectedYear,
    state.tasks,
    state.habits,
    state.challenges,
    state.workoutLogs,
    timelineEntries,
  ]);

  const annualKpis = useMemo(() => {
    const goalsTotal = goalsForYear.length;
    const goalsAchieved = goalsForYear.filter((g) => g.status === 'achieved').length;
    const goalsActive = goalsForYear.filter((g) => g.status === 'active').length;
    const avgGoalPercent =
      goalsTotal > 0
        ? Math.round(
            goalsForYear.reduce(
              (sum, g) => sum + getGoalComputedProgress(g, state.projects).percent,
              0
            ) / goalsTotal
          )
        : 0;
    const timelineDone = timelineEntries.filter((e) => e.done).length;
    return {
      goalsTotal,
      goalsAchieved,
      goalsActive,
      avgGoalPercent,
      timelineDone,
      timelineTotal: timelineEntries.length,
    };
  }, [goalsForYear, state.projects, timelineEntries]);

  const quarterlyCards = QUARTER_META.filter((q) => q.id !== 'YEAR') as {
    id: QuarterKey;
    title: string;
    shortLabel: string;
    monthsLabel: string;
  }[];

  const openCreateMilestone = () => {
    setEditingMilestone(null);
    setFormTitle('');
    setFormDate(
      selectedYear === currentYear ? getTodayDateKey() : `${selectedYear}-01-15`
    );
    setFormPillar('focus');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditMilestone = (ms: YearMilestone) => {
    setEditingMilestone(ms);
    setFormTitle(ms.title);
    setFormDate(ms.date);
    setFormPillar(ms.pillarId);
    setFormNotes(ms.notes ?? '');
    setModalOpen(true);
  };

  const handleSaveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDate) return;
    if (editingMilestone) {
      updateYearMilestone(editingMilestone.id, {
        title: formTitle.trim(),
        date: formDate,
        pillarId: formPillar,
        notes: formNotes.trim() || undefined,
      });
    } else {
      addYearMilestone({
        title: formTitle.trim(),
        date: formDate,
        pillarId: formPillar,
        notes: formNotes.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Row with Year Selector */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            VISÃO ANUAL & CONSISTÊNCIA
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
              Seu Ano
            </h1>
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="Ano anterior"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[56px] text-center font-mono text-sm font-semibold text-[var(--text-main)] tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="Próximo ano"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Acompanhe consistência mensal, reflexão anual e datas-chave integradas ao seu calendário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openVacationModal(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
          >
            <PauseCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Férias &amp; Pausas</span>
            {pausesForYear.length > 0 && (
              <span className="rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)] tabular-nums">
                {pausesForYear.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigateTo('goals')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
          >
            <Flag className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Gerenciar Metas</span>
          </button>
          <button
            type="button"
            onClick={openCreateMilestone}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px]"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Marco</span>
          </button>
        </div>
      </header>

      {/* Discreet Scheduled Pauses / Vacations Strip in the Annual Cycle */}
      {pausesForYear.length > 0 && (
        <section
          aria-label="Férias e Pausas no ciclo anual"
          className="bento rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <PauseCircle className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <h2 className="text-sm font-semibold text-[var(--text-main)] truncate">
                Pausas &amp; Férias em {selectedYear}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openVacationModal(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
              >
                <Plus className="h-3 w-3" />
                <span>Nova pausa</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                <span>Configurações</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pausesForYear.map((period) => {
              const status = getVacationPeriodStatus(period, todayKey);
              const days = diffDaysBetweenKeys(period.startDate, period.endDate) + 1;
              return (
                <button
                  key={period.id}
                  type="button"
                  onClick={() => openVacationModal(period)}
                  className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/55 hover:border-[var(--card-hover)] p-3 text-left transition-colors min-w-0 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[var(--text-main)] truncate">
                      {period.title}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 ${
                        status === 'active'
                          ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                          : 'bg-[var(--card)] text-[var(--text-muted)]'
                      }`}
                    >
                      {status === 'active'
                        ? 'Ativa'
                        : status === 'scheduled'
                          ? 'Agendada'
                          : 'Concluída'}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {formatDateKeyShortPT(period.startDate)} – {formatDateKeyShortPT(period.endDate)}{' '}
                    · {days}d · {VACATION_PERIOD_TYPE_LABELS[period.type]}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Annual KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Progresso Anual
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  annualKpis.avgGoalPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {annualKpis.avgGoalPercent}%
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--card-border)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, annualKpis.avgGoalPercent)}%`,
                backgroundColor:
                  annualKpis.avgGoalPercent >= 100 ? 'var(--lime)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Metas em {selectedYear}
            </span>
            <Flag className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {annualKpis.goalsAchieved}
            <span className="text-base text-[var(--text-muted)] font-normal">
              /{annualKpis.goalsTotal}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {annualKpis.goalsActive} ativas
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Marcos & Datas
            </span>
            <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {annualKpis.timelineDone}
            <span className="text-base text-[var(--text-muted)] font-normal">
              /{annualKpis.timelineTotal}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {milestonesForYear.length} marcos cadastrados
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Dias Ativos
            </span>
            <Flame className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {annualActivity.totalActiveDays}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {annualActivity.activeMonthsCount}/12 meses com registros
          </p>
        </div>
      </section>

      {/* 12-Month Bento Matrix (var(--accent) + .hatch-cell for empty months) */}
      <section className="bento rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]">
              Matriz Mensal de {selectedYear}
            </h2>
            <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
              Intensidade de dias ativos por mês e distribuição de marcos do ano.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-[var(--card-border)] hatch-cell inline-block" />
              <span>Sem atividade</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded inline-block"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span>Ativo</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {annualActivity.months.map((m) => {
            const isCurrentMonth = selectedYear === currentYear && m.index === currentMonthIdx;
            const hasActivity = m.activeDays > 0;
            const accentPercent = Math.round(14 + m.intensity * 30);

            return (
              <div
                key={m.label}
                style={
                  hasActivity
                    ? {
                        backgroundColor: `color-mix(in srgb, var(--accent) ${accentPercent}%, transparent)`,
                        borderColor: `color-mix(in srgb, var(--accent) ${Math.min(75, accentPercent + 20)}%, transparent)`,
                      }
                    : undefined
                }
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                  hasActivity
                    ? ''
                    : 'hatch-cell border-[var(--card-border)]'
                } ${isCurrentMonth ? 'ring-1 ring-[var(--accent)]' : ''}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--text-main)]">
                    {m.label}
                  </span>
                  {isCurrentMonth && (
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                      title="Mês atual"
                    />
                  )}
                </div>

                <div className="space-y-0.5">
                  <div className="font-mono text-sm font-semibold tabular-nums text-[var(--text-main)]">
                    {hasActivity ? `${m.activeDays}d` : '—'}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                    {m.milestonesCount > 0
                      ? `${m.milestonesCount} ${m.milestonesCount === 1 ? 'marco' : 'marcos'}`
                      : hasActivity
                        ? `${m.eventsCount} reg.`
                        : 'Sem registros'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Consistency Heatmap (var(--accent) + .hatch-cell) */}
      <ConsistencyHeatmap year={selectedYear} />

      {/* Roda da Vida (Avaliação Anual & Comparativa) */}
      <WheelOfLifeCard selectedYear={selectedYear} />

      {/* Bento Row 1: Reflexão & Tema do Ano + Marcos & Datas-Chave */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Tema do Ano & Reflexões Trimestrais */}
        <section className="lg:col-span-5 bento rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                Tema & Reflexão de {selectedYear}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Palavra central e aprendizados salvos automaticamente
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <FieldLabel htmlFor="year-theme-word">Palavra / Foco Central do Ano</FieldLabel>
              <TactileInput
                id="year-theme-word"
                type="text"
                value={reflection.themeWord}
                onChange={(e) =>
                  updateYearReflection(selectedYear, { themeWord: e.target.value })
                }
                placeholder="Ex.: Consistência, Acabamento, Expansão..."
                className="font-semibold"
              />
            </div>

            <div>
              <FieldLabel htmlFor="year-statement">Intenção Principal</FieldLabel>
              <textarea
                id="year-statement"
                rows={3}
                value={reflection.statement}
                onChange={(e) =>
                  updateYearReflection(selectedYear, { statement: e.target.value })
                }
                placeholder="Qual direção guia suas decisões este ano?"
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:border-[var(--accent)] resize-none"
              />
            </div>

            <div className="pt-3 border-t border-[var(--card-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Aprendizados por Trimestre
                </span>
                <div className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--bg-surface)] p-0.5 border border-[var(--card-border)]">
                  {(['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setReflectionQuarter(q)}
                      className={`rounded-md px-2 py-1 text-[11px] font-mono font-medium transition-colors ${
                        reflectionQuarter === q
                          ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                value={reflection.quarterNotes[reflectionQuarter] ?? ''}
                onChange={(e) =>
                  updateYearReflection(selectedYear, {
                    quarterNotes: {
                      ...reflection.quarterNotes,
                      [reflectionQuarter]: e.target.value,
                    },
                  })
                }
                placeholder={`Registre aprendizados, ajustes e vitórias de ${reflectionQuarter} ${selectedYear}...`}
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:border-[var(--accent)] resize-none"
              />
            </div>
          </div>
        </section>

        {/* Marcos & Datas-Chave do Ano (Clean Vertical Timeline) */}
        <section className="lg:col-span-7 bento rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                  Marcos & Datas-Chave de {selectedYear}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Editais, fechamentos, lançamentos e pausas — sincronizados com a Visão Mensal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('planning', 'month')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              <span>Ver Calendário</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {timelineEntries.length === 0 ? (
            <button
              type="button"
              onClick={openCreateMilestone}
              className="w-full rounded-xl border border-dashed border-[var(--card-border)] p-8 text-center hover:border-[var(--accent)] transition-colors space-y-1.5"
            >
              <Compass className="h-6 w-6 text-[var(--text-muted)] mx-auto opacity-60" />
              <p className="text-xs font-semibold text-[var(--text-main)]">
                Nenhum marco registrado em {selectedYear}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Adicione datas críticas como editais, viagens ou fechamentos de semestre.
              </p>
            </button>
          ) : (
            <div className="relative pl-5 space-y-1 before:absolute before:left-[6px] before:top-3 before:bottom-3 before:w-[1px] before:bg-[var(--card-border)]">
              {timelineEntries.map((entry) => {
                const pMeta = getResolvedPillarMeta(entry.pillarId, state.settings.customPillars);
                return (
                  <div
                    key={entry.id}
                    className={`relative py-3 border-b border-[var(--card-border)] last:border-b-0 flex items-start gap-3 ${
                      entry.done ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className="absolute -left-[19px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[var(--card)]"
                      style={{
                        backgroundColor: entry.done ? 'var(--lime)' : 'var(--accent)',
                      }}
                      aria-hidden="true"
                    />

                    {entry.kind === 'milestone' && entry.rawMilestone ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateYearMilestone(entry.rawMilestone!.id, {
                            done: !entry.rawMilestone!.done,
                          })
                        }
                        aria-label={`Marcar marco ${entry.title}`}
                        className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border shrink-0 transition-colors"
                        style={
                          entry.done
                            ? {
                                backgroundColor: 'var(--lime)',
                                borderColor: 'var(--lime)',
                                color: '#050507',
                              }
                            : { borderColor: 'var(--card-hover)' }
                        }
                      >
                        {entry.done && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                    ) : (
                      <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#F9D354]/15 text-[#F9D354] shrink-0">
                        <Flag className="h-3 w-3" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                        <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
                          {formatDateKeyShortPT(entry.date)}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-main)]/80">
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: pMeta.hex }}
                            aria-hidden="true"
                          />
                          <span>{pMeta.shortLabel}</span>
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="font-mono tabular-nums">
                          {getQuarterFromDateKey(entry.date)}
                        </span>
                      </div>

                      <p
                        className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                          entry.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                        }`}
                      >
                        {entry.title}
                      </p>

                      {entry.notes && (
                        <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                          {entry.notes}
                        </p>
                      )}
                    </div>

                    {entry.kind === 'milestone' && entry.rawMilestone && (
                      <button
                        type="button"
                        onClick={() => openEditMilestone(entry.rawMilestone!)}
                        aria-label={`Editar marco ${entry.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40 transition-colors shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bento Row 2: Visão Trimestral (Q1 - Q4) */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]">
              Visão Trimestral ({selectedYear})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Metas e marcos distribuídos ao longo dos quatro trimestres
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('goals')}
            className="text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
          >
            Abrir Metas →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quarterlyCards.map((q) => {
            const isCurrent = selectedYear === currentYear && q.id === currentQuarter;
            const qGoals = goalsForYear.filter((g) => g.quarter === q.id);
            const qMilestones = milestonesForYear.filter(
              (m) => getQuarterFromDateKey(m.date) === q.id
            );

            return (
              <article
                key={q.id}
                className={`bento rounded-2xl p-5 space-y-3.5 h-auto ${
                  isCurrent ? 'ring-1 ring-[var(--accent)]/40' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--card-border)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isCurrent ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                      {q.title}
                    </h3>
                    {isCurrent && (
                      <span className="rounded-md bg-[var(--accent-tint)] text-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold">
                        Atual
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                    {qGoals.length} {qGoals.length === 1 ? 'meta' : 'metas'} • {qMilestones.length}{' '}
                    {qMilestones.length === 1 ? 'marco' : 'marcos'}
                  </span>
                </div>

                {qGoals.length === 0 && qMilestones.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--card-border)] p-4 text-center text-xs text-[var(--text-muted)]">
                    Nenhuma meta ou marco alocado em {q.shortLabel}.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--card-border)]">
                    {qGoals.map((goal) => {
                      const progress = getGoalComputedProgress(goal, state.projects);
                      const pMeta = getResolvedPillarMeta(
                        goal.pillarId,
                        state.settings.customPillars
                      );
                      const isDone = progress.percent >= 100 || goal.status === 'achieved';
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => navigateTo('goals')}
                          className="w-full py-3 first:pt-0 last:pb-0 text-left space-y-2 group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                                <span
                                  className="h-1.5 w-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: pMeta.hex }}
                                  aria-hidden="true"
                                />
                                <span>{pMeta.shortLabel}</span>
                              </div>
                              <p className="text-xs sm:text-sm font-medium text-[var(--text-main)] whitespace-normal break-words leading-snug group-hover:text-[var(--accent)] transition-colors">
                                {goal.title}
                              </p>
                            </div>
                            <span
                              className="font-mono text-xs font-semibold tabular-nums shrink-0"
                              style={{ color: isDone ? 'var(--lime)' : 'var(--accent)' }}
                            >
                              {progress.percent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card-border)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, progress.percent)}%`,
                                backgroundColor: isDone ? 'var(--lime)' : 'var(--accent)',
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}

                    {qMilestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <Flag className="h-3.5 w-3.5 text-[#F9D354] shrink-0 mt-0.5" />
                          <span className="whitespace-normal break-words leading-snug font-medium text-[var(--text-main)] min-w-0 flex-1">
                            {ms.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                          {formatDateKeyShortPT(ms.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Retrospectiva Anual de Frequência de Atividades */}
      <YearFrequencyRetrospectiveCard
        selectedYear={selectedYear}
        onSelectYear={setSelectedYear}
      />

      {/* Create / Edit Year Milestone Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMilestone ? 'Editar Marco do Ano' : 'Novo Marco / Data-Chave'}
        subtitle="Marcos cadastrados aqui aparecem automaticamente no Calendário Mensal"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingMilestone && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteYearMilestone(editingMilestone.id);
                    setModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="year-milestone-form"
              disabled={!formTitle.trim() || !formDate}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all shrink-0 cursor-pointer"
            >
              {editingMilestone ? 'Salvar Alterações' : 'Adicionar Marco'}
            </button>
          </>
        }
      >
        <form id="year-milestone-form" onSubmit={handleSaveMilestone} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ym-title-input" required>
              Título do marco
            </FieldLabel>
            <TactileInput
              id="ym-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Fechamento de bimestre, Edital, Viagem..."
            />
          </div>

          <div>
            <FieldLabel htmlFor="ym-date-input" required>
              Data
            </FieldLabel>
            <TactileInput
              id="ym-date-input"
              type="date"
              required
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              className="font-mono tabular-nums"
            />
          </div>

          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={formPillar}
              onChange={(p) => {
                if (p) setFormPillar(p);
              }}
            />
          </div>

          <div>
            <FieldLabel htmlFor="ym-notes-input">Observações (Opcional)</FieldLabel>
            <TactileInput
              id="ym-notes-input"
              type="text"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Detalhes ou pré-requisitos importantes..."
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};
