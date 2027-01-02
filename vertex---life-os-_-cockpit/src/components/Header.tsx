import React, { useMemo } from 'react';
import { Search, Sun, Moon, Cloud, HardDrive, Loader2, AlertCircle } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  PlanningView,
  TabId,
  VertexAccentId,
  getUserInitials,
} from '../types/planner';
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

const SHORT_PLANNING_TITLES: Record<PlanningView, string> = {
  today: 'Hoje',
  day: 'Dia (24h)',
  week: 'Semana',
  month: 'Mês',
};

const ACCENT_OPTIONS: { id: VertexAccentId; label: string; dotColor: string }[] = [
  { id: 'purple', label: 'Roxo Elétrico', dotColor: '#8057E3' },
  { id: 'lime', label: 'Lima', dotColor: '#A3E635' },
  { id: 'amber', label: 'Âmbar', dotColor: '#F97316' },
];

function getGreeting(userName: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  return userName.trim() ? `${base}, ${userName.trim()}` : base;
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
    setCommandPaletteOpen,
    toggleTheme,
    setAccent,
    syncStatus,
  } = usePlanner();

  const isDark = state.settings.theme === 'dark';
  const activeAccent: VertexAccentId = state.settings.accent ?? 'purple';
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
        iconClass: 'text-[var(--accent)] animate-spin',
      };
    }
    if (syncStatus === 'synced') {
      return {
        label: 'Sincronizado',
        icon: Cloud,
        iconClass: 'text-emerald-500 dark:text-[#8FD84A]',
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'Modo Local',
        icon: AlertCircle,
        iconClass: 'text-amber-500 dark:text-[#F9D354]',
      };
    }
    return {
      label: 'Modo Local',
      icon: HardDrive,
      iconClass: 'text-emerald-600 dark:text-[#8FD84A]',
    };
  }, [syncStatus]);
  const SyncIcon = syncMeta.icon;

  const compactTitle =
    activeTab === 'planning'
      ? SHORT_PLANNING_TITLES[planningView]
      : SHORT_TAB_TITLES[activeTab];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-[left] duration-200 ease-out ${
        isSidebarCollapsed ? 'md:left-[72px]' : 'md:left-60'
      } lg:sticky lg:left-auto lg:right-auto lg:z-30 lg:w-full bg-[var(--bg)] md:bg-[var(--bg)]/90 md:backdrop-blur-xl border-b border-[var(--card-border)] pt-[env(safe-area-inset-top)]`}
    >
      <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-2 md:gap-3 px-4 md:px-6 lg:px-8 min-w-0">
        {/* Left Region: Distinct per Breakpoint (< 768px Smartphone | 768-1023px Tablet | >= 1024px Desktop) */}
        <div className="flex items-center gap-2.5 lg:gap-3 min-w-0 flex-1">
          {/* Smartphone (< 768px): Compact Monolithic Prism (28x28) + Vertex Brand + Short Daily Greeting */}
          <div className="flex md:hidden items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigateTo('planning', 'today')}
              aria-label={appName}
              className="shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            >
              <BrandLogo size="sm" alt={appName} className="!h-7 !w-7" />
            </button>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold tracking-tight text-[var(--text-main)] leading-tight truncate">
                {appName}
              </span>
              <span className="block text-[11px] text-[var(--text-muted)] leading-tight truncate">
                {greeting}
              </span>
            </div>
          </div>

          {/* Tablet (768px–1023px): Page Title + Daily Greeting */}
          <div className="hidden md:block lg:hidden min-w-0 flex-1">
            <span className="block text-sm font-semibold tracking-tight text-[var(--text-main)] leading-tight truncate">
              {activeTab === 'planning' ? compactTitle : TAB_TITLES[activeTab]}
            </span>
            <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate mt-0.5">
              {greeting}
            </p>
          </div>
        </div>

        {/* Right Region:
            - Smartphone (< 768px): Search Icon + Notifications + Avatar
            - Tablet & Desktop (>= 768px): Search (⌘K) + 3-Dot Accent Selector + Theme Toggle (Obsidian/Cream) + Notifications + Avatar */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* Global Search / Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Abrir busca global e comandos"
            title="Busca Global & Comandos (⌘K)"
            className="inline-flex h-10 w-10 md:h-9 md:w-auto items-center justify-center md:gap-2 rounded-full md:rounded-xl border border-[var(--card-border)] bg-[var(--card)] md:px-2.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4 md:h-3.5 md:w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline text-xs font-medium">Buscar</span>
            <kbd className="hidden lg:inline-flex rounded border border-[var(--card-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono font-medium text-[var(--text-muted)] tabular-nums">
              ⌘K
            </kbd>
          </button>

          {/* Compact 3-Dot Dynamic Accent Selector (Tablet & Desktop) */}
          <div
            role="group"
            aria-label="Cor de acento"
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-2.5 shrink-0"
          >
            {ACCENT_OPTIONS.map((opt) => {
              const selected = activeAccent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAccent(opt.id)}
                  aria-label={`Acento ${opt.label}`}
                  aria-pressed={selected}
                  title={`Acento: ${opt.label}`}
                  className={`flex h-5 w-5 items-center justify-center rounded-full transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    selected ? 'scale-110' : 'opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full transition-all ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-offset-[var(--card)]'
                        : ''
                    }`}
                    style={{
                      backgroundColor: opt.dotColor,
                      boxShadow: selected ? `0 0 0 1.5px ${opt.dotColor}` : undefined,
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Theme Toggle Button: Obsidian Dark <-> Warm Cream (Tablet & Desktop) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Alternar para modo Warm Cream' : 'Alternar para modo Obsidian Dark'}
            title={isDark ? 'Modo Obsidian · Alternar para Warm Cream' : 'Modo Warm Cream · Alternar para Obsidian'}
            className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--text-main)]" aria-hidden="true" />
            )}
          </button>

          {/* Discreet Sync Indicator on Large Desktop */}
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            title={`Status de sincronização: ${syncMeta.label}`}
            aria-label={`Status de sincronização: ${syncMeta.label}`}
            className="hidden xl:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] hover:border-[var(--card-hover)] transition-colors shrink-0 cursor-pointer"
          >
            <SyncIcon className={`h-4 w-4 shrink-0 ${syncMeta.iconClass}`} aria-hidden="true" />
          </button>

          {/* Essential Control 1 (All Viewports): Notification Center Bell & Popover */}
          <NotificationCenter />

          {/* Essential Control 2 (All Viewports): Compact Profile Avatar Button */}
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            aria-label={`Meu Perfil — ${profile.name || 'Usuário Vertex'}`}
            title={`${profile.name || 'Usuário Vertex'} · Meu Perfil`}
            className={`flex h-10 w-10 md:h-9 md:w-9 items-center justify-center rounded-full border p-0.5 transition-all shrink-0 cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[var(--accent)] ring-2 ring-[var(--accent-tint)]'
                : 'border-[var(--card-border)] bg-[var(--card)] hover:border-[var(--card-hover)]'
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
