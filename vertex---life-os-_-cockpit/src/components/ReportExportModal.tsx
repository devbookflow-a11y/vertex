import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  FileText,
  Flame,
  Layers,
  Printer,
  Target,
  Clock,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { formatHoursMinutes } from '../types/planner';
import {
  REPORT_PERIOD_LABELS,
  ReportPeriod,
  buildConsolidatedReport,
  downloadMarkdownReport,
  generateMarkdownReport,
  printOrDownloadReport,
} from '../services/reportService';

interface ReportExportModalProps {
  open: boolean;
  onClose: () => void;
}

const PERIOD_OPTIONS: ReportPeriod[] = ['this_week', 'last_week', 'this_month'];

export const ReportExportModal: React.FC<ReportExportModalProps> = ({ open, onClose }) => {
  const { state, showToast } = usePlanner();
  const [period, setPeriod] = useState<ReportPeriod>('this_week');
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => buildConsolidatedReport(state, period), [state, period]);

  if (!open) return null;

  const handleCopyMarkdown = async () => {
    const md = generateMarkdownReport(report);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      showToast('Relatório em Markdown copiado!', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast('Não foi possível copiar automaticamente. Use "Baixar .md".', 'warning');
    }
  };

  const handleDownloadMd = () => {
    downloadMarkdownReport(report);
    showToast(`Arquivo relatorio-nexus-${report.generatedDateKey}.md baixado!`, 'success');
  };

  const handlePrintPdf = () => {
    const outcome = printOrDownloadReport(report);
    if (outcome === 'opened') {
      showToast('Relatório pronto para impressão aberto em nova aba.', 'success');
    } else {
      showToast(
        'Preview bloqueou a impressão direta. Baixamos a versão imprimível (.html) — abra o arquivo e pressione Ctrl+P para salvar em PDF.',
        'warning'
      );
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-export-title"
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/30 dark:bg-black/60 backdrop-blur-sm p-0 md:p-5 animate-fade-in print-report-overlay"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl md:rounded-3xl border border-[var(--card-border)] dark:border-white/10 bg-card text-card-foreground shadow-2xl animate-sheet-up print-report-sheet"
      >
        {/* Mobile grab handle */}
        <div className="no-print flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
          <span className="h-1 w-10 rounded-full bg-foreground/15 dark:bg-white/20" />
        </div>

        {/* Modal Header (Hidden on print) */}
        <div className="no-print flex items-center justify-between gap-3 border-b border-[var(--card-border)] dark:border-white/10 px-5 pt-2.5 pb-3.5 md:pt-4 md:pb-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="report-export-title"
                className="text-base font-semibold tracking-tight text-foreground truncate"
              >
                Exportar Relatório Executivo
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                Prévia consolidada pronta para Notion, Obsidian, e-mail ou PDF
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar relatório"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-muted-foreground hover:bg-[var(--bg-surface)] hover:border-[var(--card-border)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Period Switcher Bar (Hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-secondary/40 px-5 py-3 shrink-0">
          <div className="flex items-center gap-1 rounded-xl bg-secondary p-1 border border-input w-full sm:w-auto">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPeriod(opt)}
                  className={`flex-1 sm:flex-initial rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-card text-foreground border border-border shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {REPORT_PERIOD_LABELS[opt]}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            Janela: <strong className="text-foreground">{report.dateRangeText}</strong>
          </span>
        </div>

        {/* Printable Report Preview Area */}
        <div className="print-report-body flex-1 overflow-y-auto p-5 space-y-5">
          {/* Report Title Header */}
          <div className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-border">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                {report.appName} · Relatório de Evolução
              </p>
              <h3 className="text-lg font-semibold tracking-tight text-foreground mt-0.5">
                {report.periodLabel} ({report.dateRangeText})
              </h3>
            </div>
            {report.userName && (
              <span className="text-xs text-muted-foreground">
                Responsável: <strong className="text-foreground">{report.userName}</strong>
              </span>
            )}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-border bg-secondary/60 p-3 print-card">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Taxa Top 3</span>
                <Target className="h-3.5 w-3.5 text-primary no-print" />
              </div>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {report.top3RatePct !== null ? `${report.top3RatePct}%` : '—'}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {report.top3Done}/{report.top3Total} prioridades
              </p>
            </div>

            <div className="rounded-xl border border-border bg-secondary/60 p-3 print-card">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Tempo Focado</span>
                <Clock className="h-3.5 w-3.5 text-success no-print" />
              </div>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {formatHoursMinutes(report.totalFocusedMinutes)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {report.pomodoroMinutes > 0
                  ? `${formatHoursMinutes(report.pomodoroMinutes)} Modo Foco`
                  : `${report.totalCompletedTasks} tarefas`}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-secondary/60 p-3 print-card">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Hábitos</span>
                <Flame className="h-3.5 w-3.5 text-warning no-print" />
              </div>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {report.habitAdherencePct}%
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {report.habitCheckinsDone}/{report.habitCheckinsExpected} check-ins
              </p>
            </div>

            <div className="rounded-xl border border-border bg-secondary/60 p-3 print-card">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Em Foco</span>
                <Layers className="h-3.5 w-3.5 text-primary no-print" />
              </div>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {report.focusProjects.length}/3
              </p>
              <p className="text-[11px] text-muted-foreground">projetos ativos</p>
            </div>
          </div>

          {/* Pillar Balance */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Equilíbrio por Pilar
            </h4>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-2.5 print-card">
              {report.pillarRows.map((row) => (
                <div key={row.pillarId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: row.hex }}
                      />
                      <span>{row.label}</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {row.completedCount} {row.completedCount === 1 ? 'tarefa' : 'tarefas'} ·{' '}
                      {formatHoursMinutes(row.investedMinutes)} ·{' '}
                      <strong className="text-foreground">{row.sharePct}%</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-background/80">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${row.sharePct > 0 ? Math.max(row.sharePct, 3) : 0}%`,
                        backgroundColor: row.hex,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Focus Projects */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Projetos em Foco & Próximos Passos
            </h4>
            {report.focusProjects.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum projeto em foco no momento.</p>
            ) : (
              <div className="space-y-2">
                {report.focusProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-xl border border-border bg-secondary/40 p-3 print-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {proj.title}{' '}
                        <span className="font-normal text-muted-foreground">
                          · {proj.pillarLabel}
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-primary tabular-nums">
                        {proj.progress}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Próximo passo: <span className="text-foreground">{proj.nextAction}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Challenges & Habits */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Desafios & Consistência
            </h4>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-2 text-xs print-card">
              <p className="text-foreground">
                <strong>Hábitos:</strong> {report.habitAdherencePct}% de consistência no período (
                <span className="tabular-nums">
                  {report.habitCheckinsDone}/{report.habitCheckinsExpected}
                </span>{' '}
                check-ins realizados).
              </p>
              {report.activeChallenges.length > 0 ? (
                <ul className="space-y-1.5 pt-1 border-t border-border">
                  {report.activeChallenges.map((ch) => (
                    <li
                      key={ch.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground"
                    >
                      <span className="font-medium text-foreground">{ch.title}</span>
                      <span className="tabular-nums text-[11px]">
                        {ch.completedCount}/{ch.durationDays} dias ({ch.progressPercent}%) ·{' '}
                        {ch.periodCheckins} no período
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Nenhum desafio ativo no momento.</p>
              )}
            </div>
          </div>
        </div>

        {/* Footer Export Actions (Hidden on print) */}
        <div className="no-print flex flex-wrap items-center gap-2 border-t border-[var(--card-border)] dark:border-white/10 bg-card px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shrink-0">
          <button
            type="button"
            onClick={() => {
              void handleCopyMarkdown();
            }}
            className="flex-1 min-w-[140px] h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold text-foreground hover:border-primary/50 hover:text-primary transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                <span className="text-success">Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-primary" />
                <span>Copiar Markdown</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="flex-1 min-w-[130px] h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold text-foreground hover:border-primary/50 hover:text-primary transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-success" />
            <span>Baixar .md</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex-1 min-w-[155px] h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimir / Salvar PDF</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
