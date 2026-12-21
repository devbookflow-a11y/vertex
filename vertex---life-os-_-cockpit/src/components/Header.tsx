import React, { useMemo } from 'react';
import { Search, Plus, Cloud, HardDrive, Loader2, AlertCircle } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  PlanningView,
  TabId,
  getTodayDateKey,
  getTodayDayOfWeek,
  getUserInitials,
  isHabitScheduledOnDay,
} from '../types/planner';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter } from './NotificationCenter';

const TAB_TITLES: Record<TabId, string> = {
  planning: 'Planejamento',
  habits: 'Hábitos & Streaks',
  routines: 'Rotinas de Fluxo',
  projects: 'Radar de Projetos',
  notes: 'Anotações & Inbox',
  year: 'Seu Ano',
  goals: 'Metas Estratégicas',
  wishlist: 'Lista de Desejos',
  challenges: 'Desafios',
  workouts: 'Treinos',
  meals: 'Refeições',
  learning: 'Aprendizado',
  trips: 'Viagens',
  home: 'Casa & Manutenções',
  people: 'Pessoas & Datas',
  review: 'Revisão & Analytics',
  profile: 'Meu Perfil',
  settings: 'Configurações',
};

const SHORT_TAB_TITLES: Record<TabId, string> = {
  planning: 'Planejamento',
  habits: 'Hábitos',
  routines: 'Rotinas',
  projects: 'Projetos',
  notes: 'Anotações',
  year: 'Seu Ano',
  goals: 'Metas',
  wishlist: 'Desejos',
  challenges: 'Desafios',
  workouts: 'Treinos',
  meals: 'Refeições',
  learning: 'Aprendizado',
  trips: 'Viagens',
  home: 'Casa',
  people: 'Pessoas',
  review: 'Revisão',
  profile: 'Perfil',
  settings: 'Configurações',
};

const PLANNING_VIEW_SUBTITLES: Record<PlanningView, string> = {
  today: 'Planejamento / Foco (Top 3)',
  day: 'Planejamento / Dia (24h)',
  week: 'Planejamento / Semana (24h)',
  month: 'Planejamento / Mês',
};

const SHORT_PLANNING_TITLES: Record<PlanningView, string> = {
  today: 'Hoje',
  day: 'Dia (24h)',
  week: 'Semana',
  month: 'Mês',
};

function getGreeting(userName: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  return userName.trim() ? `${base}, ${userName.trim()}` : base;
}

function getFormattedDatePT(): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
  }).format(new Date());
  return formatted.replace(/\.$/, '').replace(/^./, (c) => c.toUpperCase());
}

interface HeaderProps {
  isSidebarCollapsed?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ isSidebarCollapsed = false }) => {
  const {
    state,
    activeTab,
    planningView,
    navigateTo,
    top3Slots,
    setCommandPaletteOpen,
    setQuickCaptureOpen,
    syncStatus,
  } = usePlanner();

  const todayStats = useMemo(() => {
    const filledTop3 = top3Slots.filter(Boolean);
    const doneTop3 = filledTop3.filter((t) => t?.completed).length;

    const todayDow = getTodayDayOfWeek();
    const todayKey = getTodayDateKey();
    const todayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
    const doneHabits = todayHabits.filter((h) => h.completedDates.includes(todayKey)).length;

    const total = Math.max(filledTop3.length, 3) + todayHabits.length;
    const completed = doneTop3 + doneHabits;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      doneTop3,
      totalTop3: 3,
      pct,
    };
  }, [top3Slots, state.habits]);

  const dateLabel = useMemo(() => getFormattedDatePT(), []);
  const greetingName = state.userProfile.displayName || state.settings.userName;
  const greeting = useMemo(() => getGreeting(greetingName), [greetingName]);
  const appName = state.settings.appName.trim() || 'Vertex';
  const profile = state.userProfile;
  const userInitials = getUserInitials(profile.name || profile.displayName || 'VX');

  const syncMeta = useMemo(() => {
    if (syncStatus === 'saving' || syncStatus === 'loading') {
      return {
        label: 'Salvando...',
        icon: Loader2,
        iconClass: 'text-[#8057E3] animate-spin',
        toneClass: 'text-muted-foreground',
      };
    }
    if (syncStatus === 'synced') {
      return {
        label: 'Sincronizado',
        icon: Cloud,
        iconClass: 'text-[#8FD84A]',
        toneClass: 'text-foreground',
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'Modo Local',
        icon: AlertCircle,
        iconClass: 'text-[#F9D354]',
        toneClass: 'text-muted-foreground',
      };
    }
    return {
      label: 'Modo Local',
      icon: HardDrive,
      iconClass: 'text-[#8FD84A]',
      toneClass: 'text-muted-foreground',
    };
  }, [syncStatus]);
  const SyncIcon = syncMeta.icon;

  const breadcrumbLabel =
    activeTab === 'planning' ? PLANNING_VIEW_SUBTITLES[planningView] : TAB_TITLES[activeTab];

  const compactTitle =
    activeTab === 'planning'
      ? SHORT_PLANNING_TITLES[planningView]
      : SHORT_TAB_TITLES[activeTab];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-[left] duration-200 ease-out ${
        isSidebarCollapsed ? 'md:left-[68px]' : 'md:left-60'
      } lg:sticky lg:left-auto lg:right-auto lg:z-30 lg:w-full bg-background dark:bg-[#000000] lg:bg-background/95 lg:dark:bg-[#0A0A0E]/95 border-b border-border pt-[env(safe-area-inset-top)]`}
    >
      <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-2 md:gap-3 px-4 md:px-6 lg:px-8 min-w-0">
        {/* Left Region: Distinct per Breakpoint (< 768px Smartphone | 768-1023px Tablet | >= 1024px Desktop) */}
        <div className="flex items-center gap-2.5 lg:gap-3 min-w-0 flex-1">
          {/* Smartphone (< 768px): Compact Monolithic Prism (28x28) + Vertex Brand + Daily Greeting */}
          <div className="flex md:hidden items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigateTo('planning', 'today')}
              aria-label={appName}
              className="shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <BrandLogo size="sm" alt={appName} className="!h-7 !w-7" />
            </button>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold tracking-tight text-foreground leading-tight truncate">
                {appName}
              </span>
              <span className="block text-[11px] text-muted-foreground dark:text-zinc-400 leading-tight truncate">
                {greeting}
              </span>
            </div>
          </div>

          {/* Tablet (768px–1023px): Page Title + Daily Greeting (Sidebar already carries Brand Logo) */}
          <div className="hidden md:block lg:hidden min-w-0 flex-1">
            <span className="block text-sm font-semibold tracking-tight text-foreground leading-tight truncate">
              {activeTab === 'planning' ? compactTitle : TAB_TITLES[activeTab]}
            </span>
            <p className="text-[11px] text-muted-foreground dark:text-zinc-400 leading-tight truncate mt-0.5">
              {greeting}
            </p>
          </div>

          {/* Full Desktop Greeting + Breadcrumb + Date (>= 1024px) */}
          <div className="hidden lg:block min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0">
                {greeting}
              </span>
              <span className="text-xs text-muted-foreground/60" aria-hidden="true">
                /
              </span>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {breadcrumbLabel}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate tabular-nums leading-tight mt-0.5">
              {dateLabel}
            </p>
          </div>
        </div>

        {/* Right Region:
            - Smartphone (< 768px): Search Icon + Bell + Avatar (gap-1.5)
            - Tablet (768px–1023px): Search Button + Compact Sync Status + Bell + Avatar (gap-2)
            - Desktop (>= 1024px): Full Executive Toolbar (unchanged) */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* Global Search / Command Palette Trigger (All Viewports: icon-only circle on Smartphone, labeled button on Tablet & Desktop) */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Abrir busca global e comandos"
            title="Busca Global & Comandos (Ctrl+K)"
            className="inline-flex h-9 w-9 md:w-auto items-center justify-center md:gap-2 rounded-full md:rounded-xl border border-input bg-secondary md:px-2.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4 md:h-3.5 md:w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline text-xs">Buscar</span>
            <kbd className="hidden lg:inline-flex rounded border border-border bg-card px-1 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
              ⌘K
            </kbd>
          </button>

          {/* Desktop-only Quick Capture CTA */}
          <button
            type="button"
            onClick={() => setQuickCaptureOpen(true)}
            title="Atalho: N"
            aria-label="Captura Rápida (Atalho: N)"
            className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover hover:shadow-[0_0_18px_-4px_var(--primary)] active:scale-[0.98] transition-all shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Capturar</span>
          </button>

          {/* Desktop-only PWA Install Trigger */}
          <div className="hidden lg:block shrink-0">
            <PWAInstallButton variant="header" />
          </div>

          {/* Desktop-only Daily Progress Bar */}
          <button
            type="button"
            onClick={() => navigateTo('planning', 'today')}
            title="Progresso diário (Top 3 + Hábitos de Hoje)"
            className="hidden lg:flex items-center gap-2.5 rounded-xl border border-input bg-secondary px-3 py-1.5 transition-colors hover:bg-accent min-h-[36px] shrink-0 cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">Dia</span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {todayStats.pct}%
              </span>
            </div>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-background/80 dark:bg-white/10">
              <div
                className="h-full rounded-full obsidian-progress-fill transition-all duration-500 ease-out"
                style={{ width: `${todayStats.pct}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-primary tabular-nums">
              {todayStats.doneTop3}/{todayStats.totalTop3}
            </span>
          </button>

          {/* Tablet & Desktop Discreet Cloud / Local Sync Status */}
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            title={`Status de persistência: ${syncMeta.label}`}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary/70 px-2.5 py-1.5 text-[11px] font-medium hover:bg-accent transition-colors min-h-[36px] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <SyncIcon className={`h-3.5 w-3.5 shrink-0 ${syncMeta.iconClass}`} aria-hidden="true" />
            <span className={syncMeta.toneClass}>{syncMeta.label}</span>
          </button>

          {/* Essential Control 1 (All Viewports): Notification Center Bell & Popover */}
          <NotificationCenter />

          {/* Essential Control 2 (All Viewports): Compact Profile Avatar Button */}
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            aria-label={`Meu Perfil — ${profile.name || 'Usuário Vertex'}`}
            title={`${profile.name || 'Usuário Vertex'} · Meu Perfil`}
            className={`flex h-9 w-9 items-center justify-center rounded-full border p-0.5 transition-all shrink-0 cursor-pointer ${
              activeTab === 'profile'
                ? 'border-primary ring-2 ring-primary/25'
                : 'border-input bg-secondary hover:border-primary/50'
            }`}
          >
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.name || 'Perfil'}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span
                className="flex h-full w-full items-center justify-center rounded-full text-[11px] font-bold text-white select-none"
                style={{
                  background: `linear-gradient(135deg, ${profile.avatarColor ?? '#8057E3'}, #14141c)`,
                }}
                aria-hidden="true"
              >
                {userInitials}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
