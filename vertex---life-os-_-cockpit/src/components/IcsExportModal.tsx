import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  Check,
  Download,
  Flag,
  Plane,
  Cake,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  IcsExportOptions,
  countExportableIcsEvents,
  downloadIcsFile,
} from '../services/icsExport';
import { ResponsiveSheet } from './ui/ResponsiveSheet';

export const IcsExportModal: React.FC = () => {
  const { state, icsExportOpen, setIcsExportOpen, showToast } = usePlanner();

  const [options, setOptions] = useState<IcsExportOptions>({
    includeTasks: true,
    includeMilestonesAndGoals: true,
    includeTrips: true,
    includeBirthdays: true,
  });

  const counts = useMemo(() => countExportableIcsEvents(state), [state]);

  const totalSelected =
    (options.includeTasks ? counts.tasks : 0) +
    (options.includeMilestonesAndGoals ? counts.milestonesAndGoals : 0) +
    (options.includeTrips ? counts.trips : 0) +
    (options.includeBirthdays ? counts.birthdays : 0);

  const toggleOption = (key: keyof IcsExportOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownload = () => {
    const result = downloadIcsFile(state, options);
    if (!result.ok) {
      showToast('Nenhum evento disponível nas categorias selecionadas.', 'warning');
      return;
    }
    showToast(
      `Arquivo .ics baixado com ${result.eventCount} ${result.eventCount === 1 ? 'evento' : 'eventos'}!`,
      'success'
    );
    setIcsExportOpen(false);
  };

  const rows: {
    key: keyof IcsExportOptions;
    label: string;
    desc: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      key: 'includeTasks',
      label: 'Tarefas futuras agendadas',
      desc: 'Tarefas não concluídas com data (dueDate) a partir de hoje',
      count: counts.tasks,
      icon: CalendarCheck2,
    },
    {
      key: 'includeMilestonesAndGoals',
      label: 'Marcos & Metas com prazo',
      desc: 'Datas-chave de Seu Ano e metas estratégicas com targetDate',
      count: counts.milestonesAndGoals,
      icon: Flag,
    },
    {
      key: 'includeTrips',
      label: 'Viagens planejadas',
      desc: 'Período completo (início a término) com resumo do roteiro',
      count: counts.trips,
      icon: Plane,
    },
    {
      key: 'includeBirthdays',
      label: 'Aniversários (recorrentes anuais)',
      desc: 'Contatos de Pessoas exportados com repetição anual automática',
      count: counts.birthdays,
      icon: Cake,
    },
  ];

  return (
    <ResponsiveSheet
      open={icsExportOpen}
      onClose={() => setIcsExportOpen(false)}
      title="Exportar para Google Calendar (.ics)"
      subtitle="Gere um arquivo iCalendar UTF-8 compatível com Google Calendar, Apple Calendar e Outlook"
      maxWidthClass="md:max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={() => setIcsExportOpen(false)}
            className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={totalSelected === 0}
            onClick={handleDownload}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-colors shrink-0"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Baixar arquivo .ics</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          {rows.map((row) => {
            const Icon = row.icon;
            const checked = options[row.key];
            return (
              <button
                key={row.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleOption(row.key)}
                className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                  checked
                    ? 'border-primary/40 bg-[var(--primary-soft)]/45'
                    : 'border-border bg-secondary/50 hover:bg-accent/40'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-md border-2 shrink-0 transition-colors ${
                    checked
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-input bg-card'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{row.label}</span>
                    </span>
                    <span className="rounded-md bg-card border border-border px-1.5 py-0.5 text-[11px] font-semibold text-foreground tabular-nums shrink-0">
                      {row.count}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    {row.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/60 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            <span>Total a exportar</span>
          </span>
          <span className="font-semibold text-foreground tabular-nums">
            {totalSelected} {totalSelected === 1 ? 'evento' : 'eventos'}
          </span>
        </div>
      </div>
    </ResponsiveSheet>
  );
};
