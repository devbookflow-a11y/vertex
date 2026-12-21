import React from 'react';
import {
  Flame,
  ListChecks,
  StickyNote,
  Compass,
  Flag,
  Gift,
  Activity,
  Download,
  Sun,
  Moon,
  CalendarCheck2,
  Layers,
  Trophy,
  Dumbbell,
  Utensils,
  GraduationCap,
  Plane,
  Home,
  Users,
  Search,
  MoonStar,
  ExternalLink,
  Settings,
  ChevronRight,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  TabId,
  formatSafeUrl,
  getMaintenanceUrgency,
  getTodayDateKey,
  getTodayDayOfWeek,
  getUserInitials,
  isHabitScheduledOnDay,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import { ThemePaletteDots } from './ThemeSwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';

interface HubCard {
  id: TabId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  meta?: string;
}

export const MobileHubDrawer: React.FC = () => {
  const {
    state,
    activeTab,
    mobileHubOpen,
    setMobileHubOpen,
    navigateTo,
    toggleTheme,
    exportBackupJson,
    setCommandPaletteOpen,
    setShutdownOpen,
    setEcosystemManagerOpen,
  } = usePlanner();

  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const todayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
  const doneHabits = todayHabits.filter((h) => h.completedDates.includes(todayKey)).length;
  const isDark = state.settings.theme === 'dark';
  const profile = state.userProfile;
  const userInitials = getUserInitials(profile.name || profile.displayName || 'NX');

  const productivityCards: HubCard[] = [
    {
      id: 'planning',
      label: 'Planejamento',
      desc: 'Hoje, Semana e Mês',
      icon: CalendarCheck2,
    },
    {
      id: 'habits',
      label: 'Hábitos',
      desc: 'Streaks e check-ins',
      icon: Flame,
      meta: todayHabits.length > 0 ? `${doneHabits}/${todayHabits.length}` : undefined,
    },
    {
      id: 'routines',
      label: 'Rotinas',
      desc: 'Checklists de fluxo',
      icon: ListChecks,
      meta: `${state.routineFlows.length}`,
    },
    {
      id: 'projects',
      label: 'Projetos',
      desc: 'Kanban (máx. 3 foco)',
      icon: Layers,
    },
    {
      id: 'notes',
      label: 'Anotações',
      desc: 'Inbox e caderno',
      icon: StickyNote,
      meta: state.inbox.length > 0 ? `${state.inbox.length} inbox` : `${state.notes.length}`,
    },
  ];

  const visionCards: HubCard[] = [
    {
      id: 'year',
      label: 'Seu Ano',
      desc: 'Trimestres e marcos',
      icon: Compass,
    },
    {
      id: 'goals',
      label: 'Metas',
      desc: 'Objetivos e marcos',
      icon: Flag,
      meta: `${state.goals.filter((g) => g.status === 'active').length}`,
    },
    {
      id: 'wishlist',
      label: 'Lista de Desejos',
      desc: 'Compras planejadas',
      icon: Gift,
      meta: `${state.wishlist.filter((w) => !w.acquired).length}`,
    },
  ];

  const todayWorkout = state.workoutPlan.find((w) => w.dayOfWeek === todayDow);
  const activeChallengesCount = state.challenges.filter((c) => c.status === 'active').length;

  const selfcareCards: HubCard[] = [
    {
      id: 'challenges',
      label: 'Desafios',
      desc: 'Sprints de 7 a 30 dias',
      icon: Trophy,
      meta: activeChallengesCount > 0 ? `${activeChallengesCount} ativo${activeChallengesCount > 1 ? 's' : ''}` : undefined,
    },
    {
      id: 'workouts',
      label: 'Treinos',
      desc: todayWorkout ? todayWorkout.title : 'Grade semanal',
      icon: Dumbbell,
      meta: todayWorkout?.completedDates.includes(todayKey) ? 'Feito' : undefined,
    },
    {
      id: 'meals',
      label: 'Refeições',
      desc: 'Cardápio semanal',
      icon: Utensils,
    },
  ];

  const urgentHomeCount = state.homeMaintenances.filter(
    (h) => getMaintenanceUrgency(h.nextDueDate, todayKey).status !== 'ok'
  ).length;

  const lifestyleCards: HubCard[] = [
    {
      id: 'learning',
      label: 'Aprendizado',
      desc: 'Cursos, artigos e prática',
      icon: GraduationCap,
      meta: `${state.learningItems.filter((l) => l.status === 'in_progress').length} ativo`,
    },
    {
      id: 'trips',
      label: 'Viagens',
      desc: 'Roteiros e bagagem',
      icon: Plane,
      meta: `${state.trips.filter((t) => t.status !== 'completed').length}`,
    },
    {
      id: 'home',
      label: 'Casa',
      desc: 'Manutenções preventivas',
      icon: Home,
      meta: urgentHomeCount > 0 ? `${urgentHomeCount} atenção` : 'Em dia',
    },
    {
      id: 'people',
      label: 'Pessoas',
      desc: 'Datas e relacionamentos',
      icon: Users,
      meta: `${state.people.length}`,
    },
  ];

  const renderCard = (card: HubCard) => {
    const Icon = card.icon;
    const isActive = activeTab === card.id;
    return (
      <button
        key={card.id}
        type="button"
        onClick={() => navigateTo(card.id)}
        className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition-all duration-150 min-h-[84px] ${
          isActive
            ? 'border-primary/40 bg-sidebar-accent text-foreground shadow-xs'
            : 'border-border bg-secondary/50 hover:bg-secondary text-foreground'
        }`}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-card border border-border text-muted-foreground'
            }`}
          >
            <Icon className="h-4 w-4" />
          </span>
          {card.meta && (
            <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
              {card.meta}
            </span>
          )}
        </div>
        <div className="min-w-0 w-full">
          <span className="block text-sm font-semibold leading-tight truncate">{card.label}</span>
          <span className="block text-[11px] text-muted-foreground truncate mt-0.5">
            {card.desc}
          </span>
        </div>
      </button>
    );
  };

  return (
    <ResponsiveSheet
      open={mobileHubOpen}
      onClose={() => setMobileHubOpen(false)}
      title="Menu Life OS"
      subtitle="Produtividade, Visão, Autocuidado, Estilo de Vida e Sistema"
    >
      <div className="space-y-5">
        {/* Top User Profile Card */}
        <button
          type="button"
          onClick={() => navigateTo('profile')}
          className={`w-full flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
            activeTab === 'profile'
              ? 'border-primary/50 bg-[var(--primary-soft)]'
              : 'border-border bg-secondary/60 hover:bg-secondary'
          }`}
        >
          {profile.avatarDataUrl ? (
            <img
              src={profile.avatarDataUrl}
              alt={profile.name}
              className="h-11 w-11 rounded-xl object-cover border border-border shrink-0"
            />
          ) : (
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white shrink-0 border border-white/10"
              style={{
                background: `linear-gradient(135deg, ${profile.avatarColor ?? '#8057E3'}, #14141c)`,
              }}
              aria-hidden="true"
            >
              {userInitials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground truncate">
              {profile.name || 'Usuário Nexus'}
            </span>
            <span className="block text-[11px] text-muted-foreground truncate">
              {profile.role || 'Abrir Meu Perfil e estatísticas'}
            </span>
          </div>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary shrink-0">
            <span>Perfil</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        {/* Quick Power Actions: Command Palette & Shutdown Ritual */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileHubOpen(false);
              setCommandPaletteOpen(true);
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-input bg-secondary px-3 py-2.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors min-h-[42px]"
          >
            <Search className="h-3.5 w-3.5 text-primary" />
            <span>Buscar Tudo</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileHubOpen(false);
              setShutdownOpen(true);
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-primary/35 bg-[var(--primary-soft)] px-3 py-2.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-colors min-h-[42px]"
          >
            <MoonStar className="h-3.5 w-3.5" />
            <span>Encerrar Dia</span>
          </button>
        </div>

        {/* Group 1: Produtividade */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Produtividade
          </h3>
          <div className="grid grid-cols-2 gap-2.5">{productivityCards.map(renderCard)}</div>
        </section>

        {/* Group 2: Visão */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Visão
          </h3>
          <div className="grid grid-cols-2 gap-2.5">{visionCards.map(renderCard)}</div>
        </section>

        {/* Group 3: Autocuidado */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Autocuidado
          </h3>
          <div className="grid grid-cols-2 gap-2.5">{selfcareCards.map(renderCard)}</div>
        </section>

        {/* Group 4: Estilo de Vida */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Estilo de Vida
          </h3>
          <div className="grid grid-cols-2 gap-2.5">{lifestyleCards.map(renderCard)}</div>
        </section>

        {/* Group 4.5: Meus Sistemas (Ecossistema) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Meus Sistemas
            </h3>
            <button
              type="button"
              onClick={() => {
                setMobileHubOpen(false);
                setEcosystemManagerOpen(true);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <Settings className="h-3 w-3" />
              <span>Gerenciar</span>
            </button>
          </div>

          {state.ecosystemApps.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setMobileHubOpen(false);
                setEcosystemManagerOpen(true);
              }}
              className="w-full rounded-2xl border border-dashed border-border bg-secondary/40 p-3.5 text-center text-xs text-muted-foreground hover:border-primary/40"
            >
              + Adicionar sistemas externos (Class OS, FinFlow...)
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {state.ecosystemApps.map((app) => {
                const safeUrl = formatSafeUrl(app.url);
                if (!safeUrl) return null;
                return (
                  <a
                    key={app.id}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileHubOpen(false)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/60 hover:bg-secondary px-3 py-2.5 transition-colors min-h-[46px]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: app.color,
                          boxShadow: `0 0 8px ${app.color}99`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-foreground truncate">
                        {app.name}
                      </span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </a>
                );
              })}
            </div>
          )}
        </section>

        {/* Group 5: Sistema & Revisão */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sistema & Revisão
          </h3>
          <button
            type="button"
            onClick={() => navigateTo('review')}
            className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
              activeTab === 'review'
                ? 'border-primary/40 bg-sidebar-accent text-foreground'
                : 'border-border bg-secondary/50 hover:bg-secondary text-foreground'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
                <Activity className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="block text-sm font-semibold">Revisão & Analytics</span>
                <span className="block text-[11px] text-muted-foreground truncate">
                  Balanço de pilares, wizard semanal e backup JSON
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
              activeTab === 'settings'
                ? 'border-primary/40 bg-sidebar-accent text-foreground'
                : 'border-border bg-secondary/50 hover:bg-secondary text-foreground'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary shrink-0">
                <Settings className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="block text-sm font-semibold">Configurações</span>
                <span className="block text-[11px] text-muted-foreground truncate">
                  Aparência, pilares, foco, notificações, backup e nuvem
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>

          <PWAInstallButton variant="card" />

          {/* Compact Theme + Backup Controls */}
          <div className="rounded-2xl border border-border bg-secondary/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Tema & Backup</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-2.5 py-1 text-[11px] font-medium text-foreground"
                >
                  {isDark ? (
                    <>
                      <Sun className="h-3 w-3 text-warning" />
                      <span>Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3 w-3 text-muted-foreground" />
                      <span>Escuro</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={exportBackupJson}
                  className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-2.5 py-1 text-[11px] font-medium text-foreground"
                >
                  <Download className="h-3 w-3 text-primary" />
                  <span>Backup</span>
                </button>
              </div>
            </div>
            <ThemePaletteDots compact />
          </div>

          <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-muted-foreground">
            <BrandLogo
              size="xs"
              alt={state.settings.appName.trim() || 'Vertex'}
            />
            <span className="font-medium text-foreground/80">
              {state.settings.appName.trim() || 'NexusPlanner'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Life OS</span>
          </div>
        </section>
      </div>
    </ResponsiveSheet>
  );
};
