import React, { useMemo } from 'react';
import { Sun, Moon, Search, Plus, Cloud, HardDrive, Loader2, AlertCircle } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  PlanningView,
  TabId,
  getTodayDateKey,
  getTodayDayOfWeek,
  getUserInitials,
  isHabitScheduledOnDay,
} from '../types/planner';
import { MobileThemePopover } from './ThemeSwitcher';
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

const PLANNING_VIEW_SUBTITLES: Record<PlanningView, string> = {
  today: 'Planejamento / Foco (Top 3)',
  day: 'Planejamento / Dia (24h)',
  week: 'Planejamento / Semana (24h)',
  month: 'Planejamento / Mês',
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

export const Header: React.FC = () => {
  const {
    state,
    activeTab,
    planningView,
    navigateTo,
    top3Slots,
    toggleTheme,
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
  const appName = state.settings.appName.trim() || 'NexusPlanner';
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

  return (
    <header className="sticky top-0 z-30 w-full bg-background/85 backdrop-blur-md border-b border-border pt-safe">
      <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
        {/* Left: Compact brand on Mobile, Contextual Greeting + Breadcrumb on Desktop */}
        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigateTo('planning', 'today')}
            aria-label={appName}
            className="md:hidden shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo size="sm" alt={appName} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="md:hidden text-sm font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0">
                {activeTab === 'planning' && planningView === 'today'
                  ? appName
                  : TAB_TITLES[activeTab]}
              </span>
              <span className="hidden md:inline text-sm font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0">
                {greeting}
              </span>
              <span className="hidden md:inline text-xs text-muted-foreground/60" aria-hidden="true">
                /
              </span>
              <span className="hidden md:inline text-xs font-medium text-muted-foreground truncate">
                {breadcrumbLabel}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate tabular-nums leading-tight mt-0.5">
              <span className="md:hidden">{greeting} · </span>
              {dateLabel}
            </p>
          </div>
        </div>

        {/* Right: Search/Command Palette + PWA Install + Daily Progress + Mobile Theme */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Abrir busca global e comandos"
            title="Busca Global & Comandos (Ctrl+K)"
            className="flex h-9 sm:w-auto w-9 items-center justify-center sm:justify-start gap-2 rounded-xl border border-input bg-secondary sm:px-2.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline text-xs">Buscar</span>
            <kbd className="hidden sm:inline-flex rounded border border-border bg-card px-1 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setQuickCaptureOpen(true)}
            title="Atalho: N"
            aria-label="Captura Rápida (Atalho: N)"
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover hover:shadow-[0_0_18px_-4px_var(--primary)] active:scale-[0.98] transition-all shrink-0 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Capturar</span>
          </button>

          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => navigateTo('planning', 'today')}
            title="Progresso diário (Top 3 + Hábitos de Hoje)"
            className="flex items-center gap-2.5 rounded-xl border border-input bg-secondary px-2.5 sm:px-3 py-1.5 transition-colors hover:bg-accent min-h-[36px]"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">Dia</span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {todayStats.pct}%
              </span>
            </div>
            <div className="h-1.5 w-12 sm:w-20 overflow-hidden rounded-full bg-background/80 dark:bg-white/10">
              <div
                className="h-full rounded-full obsidian-progress-fill transition-all duration-500 ease-out"
                style={{ width: `${todayStats.pct}%` }}
              />
            </div>
            <span className="hidden sm:inline text-[11px] font-semibold text-primary tabular-nums">
              {todayStats.doneTop3}/{todayStats.totalTop3}
            </span>
          </button>

          {/* Discreet Cloud / Local Sync Status */}
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            title={`Status de persistência: ${syncMeta.label}`}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary/70 px-2.5 py-1.5 text-[11px] font-medium hover:bg-accent transition-colors min-h-[36px] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <SyncIcon className={`h-3.5 w-3.5 shrink-0 ${syncMeta.iconClass}`} aria-hidden="true" />
            <span className={syncMeta.toneClass}>{syncMeta.label}</span>
          </button>

          {/* Mobile Palette Switcher Popover */}
          <MobileThemePopover />

          {/* Light / Dark Toggle visible on Mobile */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              state.settings.theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'
            }
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-secondary text-foreground hover:bg-accent transition-colors shrink-0"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-warning" />
            ) : (
              <Moon className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {/* Notification Center Bell & Popover */}
          <NotificationCenter />

          {/* Compact Profile Avatar Button */}
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            aria-label={`Meu Perfil — ${profile.name || 'Usuário Vertex'}`}
            title={`${profile.name || 'Usuário Vertex'} · Meu Perfil`}
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full border p-0.5 transition-all shrink-0 cursor-pointer ${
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
