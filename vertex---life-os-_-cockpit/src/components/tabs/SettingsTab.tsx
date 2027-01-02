import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Calendar,
  CalendarOff,
  Check,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Gauge,
  Globe,
  LogOut,
  Moon,
  Palette,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useAuth } from '../../context/AuthContext';
import {
  FocusDurationDefault,
  HOME_AREA_LABELS,
  PILLAR_COLOR_PRESETS,
  PillarId,
  ROUTINE_RESET_PRESETS,
  UiDensity,
  VACATION_PERIOD_TYPE_LABELS,
  VertexAccentId,
  WeekStartDay,
  diffDaysBetweenKeys,
  formatDateKeyBR,
  formatHoursMinutes,
  getHomeMaintenanceType,
  getResolvedPillarList,
  getTodayDateKey,
  getVacationPeriodStatus,
  normalizeRoutineResetTime,
} from '../../types/planner';
import { playFocusCompleteChime } from '../../utils/sound';
import {
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';
import { ThemePaletteDots } from '../ThemeSwitcher';
import { PillarBadge } from '../PillarBadge';
import { PWAInstallButton } from '../PWAInstallButton';
import { CloudSyncSection } from '../CloudSyncSection';
import { BrandLogo } from '../BrandLogo';

type SettingsSectionId = 'appearance' | 'planning' | 'vacations' | 'notifications' | 'data';

const SURFACE_CARD =
  'bento rounded-2xl text-[var(--text-main)] transition-colors duration-150';

const ACCENT_OPTIONS: {
  id: VertexAccentId;
  label: string;
  desc: string;
  swatch: string;
}[] = [
  { id: 'purple', label: 'Roxo Elétrico', desc: 'Padrão Vertex OS', swatch: '#8057E3' },
  { id: 'lime', label: 'Lima', desc: 'Alta energia e foco', swatch: '#84CC16' },
  { id: 'amber', label: 'Âmbar', desc: 'Quente e editorial', swatch: '#F97316' },
];

const CAPACITY_PRESETS = [120, 180, 240, 300, 360, 480] as const;

const FOCUS_DURATION_OPTIONS: { value: FocusDurationDefault; label: string; desc: string }[] = [
  { value: 15, label: '15m', desc: 'Sprint Rápido' },
  { value: 25, label: '25m', desc: 'Pomodoro' },
  { value: 50, label: '50m', desc: 'Deep Work' },
];

const SETTINGS_TABS: {
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'appearance',
    label: 'Aparência & Interface',
    shortLabel: 'Aparência',
    desc: 'Workspace, tema e densidade',
    icon: Palette,
  },
  {
    id: 'planning',
    label: 'Planejamento & Produtividade',
    shortLabel: 'Planejamento',
    desc: 'Capacidade, foco e pilares',
    icon: SlidersHorizontal,
  },
  {
    id: 'vacations',
    label: 'Férias & Pausas',
    shortLabel: 'Férias & Pausas',
    desc: 'Modo Pausa, recessos e streaks',
    icon: PauseCircle,
  },
  {
    id: 'notifications',
    label: 'Notificações & Atalhos',
    shortLabel: 'Notificações',
    desc: 'Alertas, som e links globais',
    icon: Bell,
  },
  {
    id: 'data',
    label: 'Dados, Backup & Nuvem',
    shortLabel: 'Dados & Nuvem',
    desc: 'JSON, .ics, Supabase e reset',
    icon: Database,
  },
];

function formatBackupTimestamp(iso?: string): string {
  if (!iso) return 'Nenhum backup exportado ainda';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Nenhum backup exportado ainda';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return 'Nenhum backup exportado ainda';
  }
}

export const SettingsTab: React.FC = () => {
  const {
    state,
    updateSettings,
    setAccent,
    updateCustomPillar,
    resetCustomPillars,
    toggleNotificationsEnabled,
    sendTestNotification,
    exportBackupJson,
    importBackupJson,
    resetWithSeedData,
    clearAllLocalData,
    setIcsExportOpen,
    setEcosystemManagerOpen,
    setHolidaysManagerOpen,
    openVacationModal,
    deleteVacationPeriod,
    navigateTo,
    showToast,
  } = usePlanner();
  const { signOut, session } = useAuth();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('appearance');
  const [customCapacityInput, setCustomCapacityInput] = useState<string>(
    String(state.settings.dailyCapacityMinutes ?? 240)
  );
  const [confirmSeedReset, setConfirmSeedReset] = useState(false);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDark = state.settings.theme === 'dark';
  const currentAccent: VertexAccentId = state.settings.accent ?? 'purple';
  const currentDensity: UiDensity = state.settings.density ?? 'comfortable';
  const currentCapacity = state.settings.dailyCapacityMinutes ?? 240;
  const currentFocusDefault: FocusDurationDefault = state.settings.defaultFocusMinutes ?? 25;
  const currentShutdownTime = state.settings.shutdownTime ?? '18:00';
  const currentRoutineResetTime = normalizeRoutineResetTime(state.settings.routineResetTime);
  const currentWeekStart: WeekStartDay = state.settings.weekStartsOn ?? 'monday';
  const soundEnabled = state.settings.pomodoroSoundEnabled ?? true;

  const resolvedPillars = useMemo(
    () => getResolvedPillarList(state.settings.customPillars),
    [state.settings.customPillars]
  );

  const todayKey = getTodayDateKey();
  const sortedVacationPeriods = useMemo(() => {
    const orderRank = { active: 0, scheduled: 1, completed: 2 } as const;
    return [...(state.vacation_periods ?? [])].sort((a, b) => {
      const sa = getVacationPeriodStatus(a, todayKey);
      const sb = getVacationPeriodStatus(b, todayKey);
      if (orderRank[sa] !== orderRank[sb]) return orderRank[sa] - orderRank[sb];
      if (sa === 'completed') return b.endDate.localeCompare(a.endDate);
      return a.startDate.localeCompare(b.startDate);
    });
  }, [state.vacation_periods, todayKey]);

  const notificationPermissionMeta = useMemo(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { label: 'Indisponível', tone: 'text-muted-foreground border-border bg-secondary' };
    }
    if (Notification.permission === 'granted') {
      return { label: 'Permitida', tone: 'text-success border-success/35 bg-success-soft' };
    }
    if (Notification.permission === 'denied') {
      return {
        label: 'Bloqueada',
        tone: 'text-destructive border-destructive/35 bg-destructive/10',
      };
    }
    return { label: 'Não configurada', tone: 'text-warning border-warning/35 bg-warning-soft' };
  }, [state.settings.notificationsEnabled]);

  const handleApplyCustomCapacity = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customCapacityInput);
    if (!Number.isFinite(parsed) || parsed < 30 || parsed > 960) {
      showToast('Informe um valor entre 30 e 960 minutos.', 'warning');
      return;
    }
    const rounded = Math.round(parsed);
    updateSettings({ dailyCapacityMinutes: rounded });
    showToast(`Capacidade diária definida para ${formatHoursMinutes(rounded)}.`, 'success');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      importBackupJson(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePillarFieldChange = (
    pillarId: PillarId,
    patch: { label?: string; shortLabel?: string; hex?: string }
  ) => {
    updateCustomPillar(pillarId, patch);
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string | number | boolean | undefined | null) => {
      const str = val === undefined || val === null ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows: string[] = [
      ['Módulo', 'Título', 'Status', 'Categoria / Pilar', 'Data / Prazo', 'Valor / Meta', 'Observações']
        .map(escapeCell)
        .join(','),
    ];

    for (const t of state.tasks) {
      if (t.archived) continue;
      rows.push(
        [
          'Tarefa',
          t.title,
          t.completed ? 'Concluída' : 'Pendente',
          t.pillar,
          t.dueDate ?? '',
          t.durationMinutes ? `${t.durationMinutes} min` : '',
          t.externalUrl ?? '',
        ]
          .map(escapeCell)
          .join(',')
      );
    }

    for (const m of state.homeMaintenances) {
      const kind = getHomeMaintenanceType(m);
      rows.push(
        [
          kind === 'one_time' ? 'Casa (Única)' : 'Casa (Recorrente)',
          m.title,
          m.status === 'completed' ? 'Concluída' : 'Ativa',
          HOME_AREA_LABELS[m.area],
          m.nextDueDate ?? (m.lastDoneDate ? `Realizada em ${m.lastDoneDate}` : 'Sem prazo'),
          typeof m.cost === 'number' ? `R$ ${m.cost.toFixed(2)}` : '',
          m.notes ?? '',
        ]
          .map(escapeCell)
          .join(',')
      );
    }

    for (const g of state.goals) {
      rows.push(
        [
          'Meta',
          g.title,
          g.status,
          g.pillarId,
          g.targetDate ?? `${g.quarter}/${g.year}`,
          `${g.milestones.filter((ms) => ms.done).length}/${g.milestones.length} marcos`,
          '',
        ]
          .map(escapeCell)
          .join(',')
      );
    }

    const csvContent = `\uFEFF${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vertex-export-${getTodayDateKey()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Planilha .CSV exportada com sucesso!', 'success');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)] font-mono">
            PREFERÊNCIAS DO SISTEMA
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)] mt-1 whitespace-normal break-words">
            Configurações
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 whitespace-normal break-words leading-snug">
            Personalize aparência, cor de destaque, produtividade, sincronização e atalhos
          </p>
        </div>
      </div>

      {/* Mobile Horizontal Scrollable Tab Strip (< lg) */}
      <div
        role="tablist"
        aria-label="Seções de Configurações"
        className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors min-h-[38px] ${
                active
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Responsive 2-Column Layout on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Desktop Vertical Internal Sidebar (lg:col-span-4) */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <div className={`hidden lg:block ${SURFACE_CARD} p-2 space-y-1`}>
            {SETTINGS_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`w-full flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors border ${
                    active
                      ? 'bg-[var(--accent-tint)] border-[var(--accent)]/40 text-[var(--text-main)]'
                      : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                      active
                        ? 'text-white'
                        : 'bg-[var(--bg-surface)] border border-[var(--card-border)] text-[var(--text-muted)]'
                    }`}
                    style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold whitespace-normal break-words leading-snug">
                      {tab.label}
                    </span>
                    <span className="block text-[11px] text-[var(--text-muted)] whitespace-normal break-words leading-snug mt-0.5">
                      {tab.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts Bento Card (Holidays, Profile/Account, Logout) */}
          <div className={`${SURFACE_CARD} p-4 space-y-2.5`}>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Atalhos Rápidos
            </p>
            <div className="divide-y divide-[var(--card-border)]">
              <button
                type="button"
                onClick={() => setActiveSection('vacations')}
                className="w-full flex items-center justify-between gap-2.5 py-2.5 first:pt-1 text-left text-xs font-medium text-[var(--text-main)] hover:text-[var(--accent)] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                  <PauseCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="whitespace-normal break-words leading-snug">
                    Férias &amp; Pausas
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                  {(state.vacation_periods ?? []).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHolidaysManagerOpen(true)}
                className="w-full flex items-center justify-between gap-2.5 py-2.5 text-left text-xs font-medium text-[var(--text-main)] hover:text-[var(--accent)] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                  <CalendarOff className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="whitespace-normal break-words leading-snug">
                    Feriados e Recessos
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                  {state.holidays.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo('profile')}
                className="w-full flex items-center justify-between gap-2.5 py-2.5 text-left text-xs font-medium text-[var(--text-main)] hover:text-[var(--accent)] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                  <User className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="whitespace-normal break-words leading-snug">
                    Perfil &amp; Conta
                  </span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              </button>

              {session?.authenticated && (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    showToast('Sessão encerrada.', 'default');
                  }}
                  className="w-full flex items-center justify-between gap-2.5 py-2.5 last:pb-0 text-left text-xs font-semibold hover:opacity-80 transition-opacity"
                  style={{ color: 'var(--coral)' }}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span className="whitespace-normal break-words leading-snug">
                      Sair da Conta (Logout)
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Active Tab Content Panel (lg:col-span-8) */}
        <div className="lg:col-span-8 space-y-4">
          {/* =====================================================
              ABA 1: APARÊNCIA & INTERFACE
             ===================================================== */}
          {activeSection === 'appearance' && (
            <div className="space-y-4 animate-fade-in">
              <section className={`${SURFACE_CARD} p-5 space-y-5`}>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Aparência & Interface
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Identidade do workspace, modo Obsidian/Claro, paletas dinâmicas e densidade
                  </p>
                </div>

                {/* Workspace Name */}
                <div>
                  <FieldLabel htmlFor="settings-workspace-name">
                    Nome do Workspace / App
                  </FieldLabel>
                  <div className="flex items-center gap-3">
                    <BrandLogo
                      size="lg"
                      alt={state.settings.appName.trim() || 'Vertex'}
                    />
                    <div className="min-w-0 flex-1">
                      <TactileInput
                        id="settings-workspace-name"
                        type="text"
                        value={state.settings.appName}
                        onChange={(e) => updateSettings({ appName: e.target.value })}
                        placeholder="NexusPlanner"
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Exibido na barra lateral, título da aba e relatórios exportados.
                  </p>
                </div>

                {/* Theme Mode Visual Cards */}
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <FieldLabel>Modo de Tema</FieldLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Dark (Obsidian) Preview Card */}
                    <button
                      type="button"
                      onClick={() => updateSettings({ theme: 'dark' })}
                      className={`group rounded-2xl border p-3.5 text-left transition-all ${
                        isDark
                          ? 'border-primary bg-[var(--primary-soft)] shadow-xs'
                          : 'border-border bg-secondary/40 hover:border-input'
                      }`}
                    >
                      <div className="mb-3 rounded-xl border border-[#22222c] bg-[#050507] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="h-2 w-12 rounded-full bg-[#8057E3]" />
                          <span className="h-2 w-2 rounded-full bg-[#8FD84A]" />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <span className="h-5 rounded-md bg-[#111116] border border-[#22222c]" />
                          <span className="h-5 rounded-md bg-[#111116] border border-[#22222c]" />
                          <span className="h-5 rounded-md bg-[#111116] border border-[#22222c]" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Moon className="h-3.5 w-3.5 text-primary" />
                          <span>Escuro (Obsidian)</span>
                        </span>
                        {isDark && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Light Preview Card */}
                    <button
                      type="button"
                      onClick={() => updateSettings({ theme: 'light' })}
                      className={`group rounded-2xl border p-3.5 text-left transition-all ${
                        !isDark
                          ? 'border-primary bg-[var(--primary-soft)] shadow-xs'
                          : 'border-border bg-secondary/40 hover:border-input'
                      }`}
                    >
                      <div className="mb-3 rounded-xl border border-[#e7e2d9] bg-[#FAF8F5] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="h-2 w-12 rounded-full bg-[#6d42d8]" />
                          <span className="h-2 w-2 rounded-full bg-[#4d9e14]" />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <span className="h-5 rounded-md bg-white border border-[#e7e2d9]" />
                          <span className="h-5 rounded-md bg-white border border-[#e7e2d9]" />
                          <span className="h-5 rounded-md bg-white border border-[#e7e2d9]" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Sun className="h-3.5 w-3.5 text-warning" />
                          <span>Claro (Warm Cream)</span>
                        </span>
                        {!isDark && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Vertex OS Dynamic Accent Color Selector */}
                <div className="space-y-2.5 pt-3 border-t border-[var(--card-border)]">
                  <FieldLabel>Cor de Destaque (Accent Dinâmico)</FieldLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {ACCENT_OPTIONS.map((opt) => {
                      const active = currentAccent === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAccent(opt.id);
                            showToast(`Cor de destaque alterada para ${opt.label}.`, 'success');
                          }}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                              : 'border-[var(--card-border)] bg-[var(--bg-surface)] hover:border-[var(--card-hover)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span
                              className="h-5 w-5 rounded-full shrink-0 shadow-sm"
                              style={{ backgroundColor: opt.swatch }}
                            />
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                                {opt.label}
                              </span>
                              <span className="block text-[10px] text-[var(--text-muted)] whitespace-normal break-words leading-snug">
                                {opt.desc}
                              </span>
                            </div>
                          </div>
                          {active && (
                            <Check
                              className="h-4 w-4 shrink-0"
                              style={{ color: opt.swatch }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dynamic Palettes (Obsidian + 7 Class OS) */}
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <FieldLabel>Paletas Dinâmicas (Obsidian + 7 Temas Class OS)</FieldLabel>
                  <ThemePaletteDots showLabels />
                </div>

                {/* UI Density */}
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <FieldLabel>Densidade da Interface</FieldLabel>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-1 border border-input">
                    {(
                      [
                        { id: 'comfortable', label: 'Confortável', desc: 'Espaçamento padrão' },
                        { id: 'compact', label: 'Compacta', desc: 'Mais itens na tela' },
                      ] as const
                    ).map((opt) => {
                      const active = currentDensity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ density: opt.id })}
                          className={`rounded-lg px-3 py-2 text-left transition-all ${
                            active
                              ? 'bg-card text-foreground border border-border shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <span className="block text-xs font-semibold">{opt.label}</span>
                          <span className="block text-[11px] text-muted-foreground">
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =====================================================
              ABA 2: PLANEJAMENTO & PRODUTIVIDADE
             ===================================================== */}
          {activeSection === 'planning' && (
            <div className="space-y-4 animate-fade-in">
              <section className={`${SURFACE_CARD} p-5 space-y-5`}>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Planejamento & Produtividade
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Calibre proteção de sobrecarga, Modo Foco, encerramento do dia e calendário
                  </p>
                </div>

                {/* Daily Capacity */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Gauge className="h-3.5 w-3.5 text-primary" />
                      <span>Capacidade Diária Livre</span>
                    </span>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {formatHoursMinutes(currentCapacity)} ({currentCapacity} min)
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 rounded-xl bg-secondary p-1 border border-input">
                    {CAPACITY_PRESETS.map((mins) => {
                      const active = currentCapacity === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            updateSettings({ dailyCapacityMinutes: mins });
                            setCustomCapacityInput(String(mins));
                          }}
                          className={`rounded-lg py-1.5 text-xs font-semibold tabular-nums transition-all min-h-[34px] ${
                            active
                              ? 'bg-primary text-primary-foreground shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {mins / 60}h
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleApplyCustomCapacity}
                    className="flex items-center gap-2 pt-1"
                  >
                    <TactileInput
                      type="number"
                      min={30}
                      max={960}
                      step={15}
                      value={customCapacityInput}
                      onChange={(e) => setCustomCapacityInput(e.target.value)}
                      placeholder="Minutos personalizados (ex.: 210)"
                      className="max-w-[220px] py-2 text-xs tabular-nums"
                    />
                    <button
                      type="submit"
                      className="rounded-xl border border-input bg-secondary px-3 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors min-h-[36px]"
                    >
                      Aplicar min
                    </button>
                  </form>
                  <p className="text-[11px] text-muted-foreground">
                    Alimenta diretamente o alerta suave &ldquo;Dia Cheio&rdquo; em Hoje e Semana.
                  </p>
                </div>

                {/* Default Focus Mode Duration */}
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Timer className="h-3.5 w-3.5 text-primary" />
                    <span>Duração Padrão do Modo Foco</span>
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {FOCUS_DURATION_OPTIONS.map((opt) => {
                      const active = currentFocusDefault === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateSettings({ defaultFocusMinutes: opt.value })}
                          className={`rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-primary bg-[var(--primary-soft)] text-foreground'
                              : 'border-border bg-secondary/50 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <span className="block text-sm font-semibold tabular-nums">
                            {opt.label}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Shutdown Time & Week Start */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border">
                  <div>
                    <FieldLabel htmlFor="settings-shutdown-time">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        <span>Horário do Ritual de Encerramento</span>
                      </span>
                    </FieldLabel>
                    <TactileInput
                      id="settings-shutdown-time"
                      type="time"
                      value={currentShutdownTime}
                      onChange={(e) =>
                        updateSettings({ shutdownTime: e.target.value || '18:00' })
                      }
                      className="tabular-nums"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      A partir deste horário, o card &ldquo;Encerrar Dia&rdquo; ganha destaque em Hoje.
                    </p>
                  </div>

                  <div>
                    <FieldLabel>Início da Semana</FieldLabel>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1 border border-input">
                      {(
                        [
                          { id: 'monday', label: 'Segunda-feira' },
                          { id: 'sunday', label: 'Domingo' },
                        ] as const
                      ).map((opt) => {
                        const active = currentWeekStart === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateSettings({ weekStartsOn: opt.id })}
                            className={`rounded-lg py-2 text-xs font-medium transition-all min-h-[38px] ${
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
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Aplicado na grade do Calendário Mensal.
                    </p>
                  </div>
                </div>

                {/* Routine Reset Time */}
                <div className="pt-3 border-t border-border space-y-2.5">
                  <FieldLabel htmlFor="settings-routine-reset-time">
                    <span className="inline-flex items-center gap-1.5">
                      <RotateCcw className="h-3.5 w-3.5 text-primary" />
                      <span>Horário de Reset das Rotinas</span>
                    </span>
                  </FieldLabel>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-36 shrink-0">
                      <TactileInput
                        id="settings-routine-reset-time"
                        type="time"
                        value={currentRoutineResetTime}
                        onChange={(e) => {
                          const nextVal = normalizeRoutineResetTime(e.target.value);
                          updateSettings({ routineResetTime: nextVal });
                        }}
                        className="tabular-nums"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ROUTINE_RESET_PRESETS.map((preset) => {
                        const active = currentRoutineResetTime === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => updateSettings({ routineResetTime: preset })}
                            className={`rounded-full px-3 py-1.5 text-xs font-medium tabular-nums border transition-all min-h-[34px] ${
                              active
                                ? 'border-primary bg-[var(--primary-soft)] text-primary font-semibold'
                                : 'border-border bg-secondary/50 text-muted-foreground hover:text-foreground hover:border-border/80'
                            }`}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Define a virada do dia lógico para reiniciar automaticamente as rotinas diárias
                    e semanais.
                  </p>
                </div>
              </section>

              {/* Holidays & Recesses Manager Card */}
              <section className={`${SURFACE_CARD} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-[#F9D354]" />
                      <h3 className="text-sm font-semibold text-foreground">
                        Feriados e Recessos
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground max-w-xl">
                      Gerencie feriados nacionais do Brasil, feriados estaduais/municipais e
                      recessos personalizados. Blocos fixos com supressão ativa são ocultados
                      automaticamente nessas datas.
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums pt-0.5">
                      <strong className="text-foreground">
                        {(state.holidays ?? []).filter((h) => h.enabled).length}
                      </strong>{' '}
                      feriado(s) ativo(s) de{' '}
                      <strong className="text-foreground">{(state.holidays ?? []).length}</strong>{' '}
                      cadastrado(s).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHolidaysManagerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F9D354]/35 bg-[#F9D354]/10 px-4 py-2.5 text-xs font-semibold text-[#F9D354] hover:bg-[#F9D354]/20 transition-colors shrink-0"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Gerenciar Feriados</span>
                  </button>
                </div>
              </section>

              {/* Pillar Manager Card */}
              <section className={`${SURFACE_CARD} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Gerenciador de Pilares (5 Pilares)
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Altere nome, rótulo curto e cor de destaque — reflete em todos os badges e gráficos
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetCustomPillars}
                    className="inline-flex items-center gap-1 rounded-lg border border-input bg-secondary px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restaurar padrões</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {resolvedPillars.map((pillar) => (
                    <div
                      key={pillar.id}
                      className="rounded-xl border border-border bg-secondary/45 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <PillarBadge pillar={pillar.id} />
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {pillar.hex.toUpperCase()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-7">
                          <FieldLabel>Nome completo</FieldLabel>
                          <TactileInput
                            type="text"
                            value={pillar.label}
                            onChange={(e) =>
                              handlePillarFieldChange(pillar.id, { label: e.target.value })
                            }
                            className="py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <FieldLabel>Rótulo curto (badge)</FieldLabel>
                          <TactileInput
                            type="text"
                            value={pillar.shortLabel}
                            onChange={(e) =>
                              handlePillarFieldChange(pillar.id, { shortLabel: e.target.value })
                            }
                            className="py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {PILLAR_COLOR_PRESETS.map((hex) => {
                          const active = pillar.hex.toLowerCase() === hex.toLowerCase();
                          return (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => handlePillarFieldChange(pillar.id, { hex })}
                              aria-label={`Cor ${hex} para ${pillar.shortLabel}`}
                              className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform ${
                                active
                                  ? 'border-foreground scale-110'
                                  : 'border-transparent opacity-80 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: hex }}
                            >
                              {active && (
                                <Check className="h-3 w-3 text-[#050507] stroke-[3]" />
                              )}
                            </button>
                          );
                        })}
                        <label
                          className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-2 py-1 text-[11px] text-muted-foreground cursor-pointer hover:text-foreground"
                          title="Escolher cor personalizada"
                        >
                          <input
                            type="color"
                            value={pillar.hex}
                            onChange={(e) =>
                              handlePillarFieldChange(pillar.id, { hex: e.target.value })
                            }
                            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <span>Cor livre</span>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* =====================================================
              ABA: FÉRIAS & PAUSAS (MODO PAUSA)
             ===================================================== */}
          {activeSection === 'vacations' && (
            <div className="space-y-4 animate-fade-in">
              <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-5 w-full max-w-full overflow-hidden`}>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <PauseCircle className="h-4 w-4 text-[var(--accent)] shrink-0" />
                      <h2 className="text-base font-semibold tracking-tight text-[var(--text-main)] whitespace-normal break-words leading-snug">
                        Férias &amp; Pausas
                      </h2>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-relaxed max-w-xl">
                      Programe férias totais ou recessos parciais para pausar blocos fixos e
                      tarefas recorrentes, congelar streaks sem zerar sua sequência e proteger
                      suas métricas de Revisão &amp; Analytics.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openVacationModal(null)}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[40px] shrink-0 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>Nova Pausa</span>
                  </button>
                </div>

                {sortedVacationPeriods.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--bg-surface)]/45 px-5 py-8 text-center space-y-3">
                    <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent)]">
                      <PauseCircle className="h-5 w-5" />
                    </span>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[var(--text-main)]">
                        Nenhuma pausa programada
                      </p>
                      <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto leading-relaxed">
                        Cadastre seus períodos de férias ou recessos para descansar sem gerar
                        atrasos nem quebrar seus streaks.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openVacationModal(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors min-h-[38px] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agendar primeira pausa</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sortedVacationPeriods.map((period) => {
                      const status = getVacationPeriodStatus(period, todayKey);
                      const days = diffDaysBetweenKeys(period.startDate, period.endDate) + 1;
                      const statusMeta =
                        status === 'active'
                          ? {
                              label: 'Ativa agora',
                              cls: 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--accent)]',
                            }
                          : status === 'scheduled'
                            ? {
                                label: 'Agendada',
                                cls: 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-main)]',
                              }
                            : {
                                label: 'Concluída',
                                cls: 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-muted)]',
                              };

                      const activeTags = [
                        period.pauseFixedBlocks ? 'Blocos fixos pausados' : null,
                        period.pauseRecurringTasks ? 'Recorrentes pausadas' : null,
                        period.freezeStreaks ? 'Streaks congelados' : null,
                        period.hideBurnoutAlerts ? 'Sem alertas de burnout' : null,
                      ].filter(Boolean) as string[];

                      return (
                        <div
                          key={period.id}
                          className={`rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)]/55 p-4 space-y-3 w-full max-w-full overflow-hidden transition-colors ${
                            status === 'completed' ? 'opacity-75' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <h3 className="text-sm font-semibold text-[var(--text-main)] whitespace-normal break-words leading-snug">
                                {period.title}
                              </h3>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${statusMeta.cls}`}
                                >
                                  {statusMeta.label}
                                </span>
                                <span className="rounded-md border border-[var(--card-border)] bg-[var(--card)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0">
                                  {VACATION_PERIOD_TYPE_LABELS[period.type]}
                                </span>
                              </div>

                              <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] break-words">
                                {formatDateKeyBR(period.startDate)} – {formatDateKeyBR(period.endDate)}{' '}
                                <span className="font-sans">
                                  ({days} {days === 1 ? 'dia' : 'dias'})
                                </span>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-1 sm:pt-0">
                              <button
                                type="button"
                                onClick={() => openVacationModal(period)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[34px] whitespace-nowrap cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                                <span>Editar</span>
                              </button>
                              <TwoStepDeleteButton
                                onConfirmDelete={() => deleteVacationPeriod(period.id)}
                                label="Excluir"
                              />
                            </div>
                          </div>

                          {activeTags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--card-border)]/70">
                              {activeTags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md border border-[var(--card-border)] bg-[var(--card)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =====================================================
              ABA 3: NOTIFICAÇÕES & ATALHOS
             ===================================================== */}
          {activeSection === 'notifications' && (
            <div className="space-y-4 animate-fade-in">
              <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-5 w-full max-w-full overflow-hidden`}>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Notificações & Atalhos
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5 whitespace-normal break-words leading-snug">
                    Lembretes locais, áudio do timer Pomodoro e links externos do ecossistema
                  </p>
                </div>

                {/* Local Browser Notifications */}
                <div className="rounded-xl border border-border bg-secondary/45 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground min-w-0">
                          {state.settings.notificationsEnabled ? (
                            <BellRing className="h-4 w-4 text-success shrink-0" />
                          ) : (
                            <Bell className="h-4 w-4 text-muted-foreground shrink-0" />
                          )}
                          <span className="whitespace-normal break-words leading-snug">
                            Notificações Locais do Navegador
                          </span>
                        </span>
                        <span
                          className={`self-start sm:self-center rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${notificationPermissionMeta.tone}`}
                        >
                          {notificationPermissionMeta.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-normal break-words leading-snug">
                        Opcional (opt-in): dispara alertas locais de prioridades Top 3 e prazos de Casa.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(state.settings.notificationsEnabled)}
                      onClick={() => {
                        void toggleNotificationsEnabled();
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                        state.settings.notificationsEnabled
                          ? 'bg-success border-success'
                          : 'bg-secondary border-input'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          state.settings.notificationsEnabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {state.settings.notificationsEnabled && (
                    <button
                      type="button"
                      onClick={sendTestNotification}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                    >
                      <BellRing className="h-3.5 w-3.5 text-primary" />
                      <span>Enviar lembrete de teste agora</span>
                    </button>
                  )}
                </div>

                {/* Pomodoro Timer Sound */}
                <div className="rounded-xl border border-border bg-secondary/45 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        {soundEnabled ? (
                          <Volume2 className="h-4 w-4 text-primary" />
                        ) : (
                          <VolumeX className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span>Som do Timer Pomodoro</span>
                      </span>
                      <p className="text-xs text-muted-foreground">
                        Toca um alerta suave via Web Audio API ao finalizar cada ciclo de foco.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={soundEnabled}
                      onClick={() => {
                        const next = !soundEnabled;
                        updateSettings({ pomodoroSoundEnabled: next });
                        showToast(
                          next ? 'Som do Pomodoro ativado.' : 'Som do Pomodoro silenciado.'
                        );
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                        soundEnabled
                          ? 'bg-primary border-primary'
                          : 'bg-secondary border-input'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          soundEnabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => playFocusCompleteChime()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-primary" />
                    <span>Testar som de conclusão</span>
                  </button>
                </div>

                {/* Global External Links */}
                <div className="space-y-4 pt-3 border-t border-border">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold text-foreground">
                      Links Externos Globais
                    </h3>
                  </div>

                  <div>
                    <FieldLabel htmlFor="settings-shopping-url">
                      App de Compras / Despensa (usado em Refeições)
                    </FieldLabel>
                    <TactileInput
                      id="settings-shopping-url"
                      type="url"
                      value={state.settings.shoppingListUrl ?? ''}
                      onChange={(e) => updateSettings({ shoppingListUrl: e.target.value })}
                      placeholder="https://keep.google.com ou URL do SmartCart"
                    />
                  </div>

                  <div>
                    <FieldLabel htmlFor="settings-reading-url">
                      App de Leitura / Biblioteca (usado em Aprendizado)
                    </FieldLabel>
                    <TactileInput
                      id="settings-reading-url"
                      type="url"
                      value={state.settings.readingAppUrl ?? ''}
                      onChange={(e) => updateSettings({ readingAppUrl: e.target.value })}
                      placeholder="https://goodreads.com ou URL do BookFlow"
                    />
                  </div>

                  <div className="rounded-xl border border-border bg-secondary/45 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">
                        Dock do Ecossistema ({state.ecosystemApps.length} sistemas)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Configure atalhos rápidos na barra lateral, Hub mobile e busca ⌘K
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEcosystemManagerOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Gerenciar Dock</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =====================================================
              ABA 4: DADOS, BACKUP & NUVEM
             ===================================================== */}
          {activeSection === 'data' && (
            <div className="space-y-4 animate-fade-in">
              {/* Local JSON Backup & Calendar Export */}
              <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4 w-full max-w-full overflow-hidden`}>
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold tracking-tight text-foreground whitespace-normal break-words leading-snug">
                      Portabilidade & Backup Local
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5 whitespace-normal break-words leading-snug">
                      Seus dados ficam salvos instantaneamente no navegador com compatibilidade total em `.json`
                    </p>
                  </div>
                  <span className="self-start sm:self-auto rounded-lg border border-border bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground tabular-nums break-words">
                    Último backup: <strong className="text-foreground">{formatBackupTimestamp(state.settings.lastBackupAt)}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={exportBackupJson}
                    className="flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity min-h-[42px]"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>Exportar Backup (.JSON)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[42px]"
                  >
                    <FileSpreadsheet className="h-4 w-4 shrink-0" style={{ color: 'var(--lime)' }} />
                    <span>Exportar Planilha (.CSV)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[42px]"
                  >
                    <Upload className="h-4 w-4 shrink-0 text-success" />
                    <span>Importar (.JSON)</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                </div>

                {/* Google Calendar .ics Shortcut */}
                <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground whitespace-normal break-words leading-snug">
                      Calendário Externo (Google Calendar / Apple / Outlook)
                    </p>
                    <p className="text-[11px] text-muted-foreground whitespace-normal break-words leading-snug">
                      Exporte tarefas futuras, metas, viagens e aniversários em formato padrão `.ics`
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIcsExportOpen(true)}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-[var(--primary-soft)] px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors min-h-[38px] whitespace-nowrap shrink-0"
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span>Exportar .ics</span>
                  </button>
                </div>

                <PWAInstallButton variant="card" />
              </section>

              {/* Cloud Sync Readiness (Supabase Sync Ready) */}
              <section className={`${SURFACE_CARD} p-4 sm:p-5 w-full max-w-full overflow-hidden`}>
                <CloudSyncSection />
              </section>

              {/* Danger Zone (2-step confirmations) */}
              <section
                aria-labelledby="danger-zone-heading"
                className="rounded-2xl border border-destructive/35 bg-card p-4 sm:p-5 space-y-4 w-full max-w-full overflow-hidden"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <h3
                    id="danger-zone-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    Zona de Perigo
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Recomendamos exportar um backup `.json` antes de executar qualquer restauração.
                </p>

                <div className="space-y-3">
                  {/* Action 1: Load Seed Data */}
                  {!confirmSeedReset ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/45 p-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          Carregar Dados de Exemplo (Seed Data)
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Substitui os dados atuais pelo conjunto demonstrativo completo do Life OS
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmFactoryReset(false);
                          setConfirmSeedReset(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-semibold text-warning hover:opacity-90 transition-opacity"
                      >
                        <Database className="h-3.5 w-3.5" />
                        <span>Carregar Exemplo</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-warning/45 bg-warning-soft p-3.5 space-y-2.5 animate-fade-in">
                      <p className="text-xs font-medium text-warning">
                        Confirmação: isso substituirá todos os seus dados atuais pelos dados de exemplo. Deseja continuar?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            resetWithSeedData();
                            setConfirmSeedReset(false);
                          }}
                          className="rounded-lg bg-warning px-3.5 py-2 text-xs font-semibold text-[#050507] hover:opacity-90"
                        >
                          Sim, carregar Seed Data
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSeedReset(false)}
                          className="rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action 2: Clear All Data Locally (Factory Reset) */}
                  {!confirmFactoryReset ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          Limpar Todos os Dados Localmente
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Reset de fábrica: apaga tarefas, projetos, hábitos, notas, metas e histórico local
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSeedReset(false);
                          setConfirmFactoryReset(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/15 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Limpar Tudo</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-3.5 space-y-2.5 animate-fade-in">
                      <p className="text-xs font-medium text-destructive">
                        Atenção irreversível: todos os dados locais serão apagados e o cockpit voltará zerado. Tem certeza absoluta?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            clearAllLocalData();
                            setConfirmFactoryReset(false);
                          }}
                          className="rounded-lg bg-destructive px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Sim, apagar tudo
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmFactoryReset(false)}
                          className="rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
