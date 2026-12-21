import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Flame,
  ListChecks,
  Layers,
  StickyNote,
  Compass,
  Flag,
  Gift,
  Activity,
  Sun,
  Moon,
  Trophy,
  Dumbbell,
  Utensils,
  GraduationCap,
  Plane,
  Home,
  Users,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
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
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';

interface NavItemConfig {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRODUCTIVITY_ITEMS: NavItemConfig[] = [
  { id: 'planning', label: 'Planejamento', icon: CalendarCheck2 },
  { id: 'habits', label: 'Hábitos', icon: Flame },
  { id: 'routines', label: 'Rotinas', icon: ListChecks },
  { id: 'projects', label: 'Projetos', icon: Layers },
  { id: 'notes', label: 'Anotações', icon: StickyNote },
];

const VISION_ITEMS: NavItemConfig[] = [
  { id: 'year', label: 'Seu Ano', icon: Compass },
  { id: 'goals', label: 'Metas', icon: Flag },
  { id: 'wishlist', label: 'Lista de Desejos', icon: Gift },
];

const SELFCARE_ITEMS: NavItemConfig[] = [
  { id: 'challenges', label: 'Desafios', icon: Trophy },
  { id: 'workouts', label: 'Treinos', icon: Dumbbell },
  { id: 'meals', label: 'Refeições', icon: Utensils },
];

const LIFESTYLE_ITEMS: NavItemConfig[] = [
  { id: 'learning', label: 'Aprendizado', icon: GraduationCap },
  { id: 'trips', label: 'Viagens', icon: Plane },
  { id: 'home', label: 'Casa', icon: Home },
  { id: 'people', label: 'Pessoas', icon: Users },
];

type SidebarGroupId = 'productivity' | 'vision' | 'selfcare' | 'lifestyle' | 'ecosystem';

interface SidebarGroupConfig {
  id: Exclude<SidebarGroupId, 'ecosystem'>;
  label: string;
  items: NavItemConfig[];
}

const SIDEBAR_GROUPS: SidebarGroupConfig[] = [
  { id: 'productivity', label: 'Produtividade', items: PRODUCTIVITY_ITEMS },
  { id: 'vision', label: 'Visão', items: VISION_ITEMS },
  { id: 'selfcare', label: 'Autocuidado', items: SELFCARE_ITEMS },
  { id: 'lifestyle', label: 'Estilo de Vida', items: LIFESTYLE_ITEMS },
];

const SIDEBAR_GROUPS_STORAGE_KEY = 'nexusplanner_sidebar_groups_v1';

const DEFAULT_OPEN_GROUPS: Record<SidebarGroupId, boolean> = {
  productivity: true,
  vision: true,
  selfcare: true,
  lifestyle: true,
  ecosystem: true,
};

function findGroupForTab(tab: TabId): Exclude<SidebarGroupId, 'ecosystem'> | null {
  for (const group of SIDEBAR_GROUPS) {
    if (group.items.some((item) => item.id === tab)) {
      return group.id;
    }
  }
  return null;
}

function loadSidebarOpenGroups(initialTab: TabId): Record<SidebarGroupId, boolean> {
  const base = { ...DEFAULT_OPEN_GROUPS };
  try {
    const raw = localStorage.getItem(SIDEBAR_GROUPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<SidebarGroupId, unknown>>;
      if (parsed && typeof parsed === 'object') {
        (Object.keys(DEFAULT_OPEN_GROUPS) as SidebarGroupId[]).forEach((key) => {
          if (typeof parsed[key] === 'boolean') {
            base[key] = parsed[key] as boolean;
          }
        });
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default expanded state
  }
  const activeGroup = findGroupForTab(initialTab);
  if (activeGroup) {
    base[activeGroup] = true;
  }
  return base;
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const {
    state,
    activeTab,
    navigateTo,
    top3Slots,
    focusProjectsCount,
    toggleTheme,
    setEcosystemManagerOpen,
  } = usePlanner();

  const [openGroups, setOpenGroups] = useState<Record<SidebarGroupId, boolean>>(() =>
    loadSidebarOpenGroups(activeTab)
  );

  // Auto-expand the section containing the active page whenever navigation changes
  useEffect(() => {
    const activeGroup = findGroupForTab(activeTab);
    if (!activeGroup) return;
    setOpenGroups((prev) => {
      if (prev[activeGroup]) return prev;
      return { ...prev, [activeGroup]: true };
    });
  }, [activeTab]);

  // Persist open/closed state of sidebar sections
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_GROUPS_STORAGE_KEY, JSON.stringify(openGroups));
    } catch {
      // Ignore storage write errors
    }
  }, [openGroups]);

  const toggleGroup = (groupId: SidebarGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const appName = state.settings.appName.trim() || 'NexusPlanner';
  const isDark = state.settings.theme === 'dark';
  const profile = state.userProfile;
  const userInitials = getUserInitials(profile.name || profile.displayName || 'NX');

  const counters = useMemo(() => {
    const filledTop3 = top3Slots.filter(Boolean).length;
    const doneTop3 = top3Slots.filter((t) => t?.completed).length;

    const todayKey = getTodayDateKey();
    const todayDow = getTodayDayOfWeek();
    const todayHabits = state.habits.filter((h) => isHabitScheduledOnDay(h, todayDow));
    const doneHabits = todayHabits.filter((h) => h.completedDates.includes(todayKey)).length;

    const activeGoals = state.goals.filter((g) => g.status === 'active').length;
    const pendingWishlist = state.wishlist.filter((w) => !w.acquired).length;
    const activeChallenges = state.challenges.filter((c) => c.status === 'active').length;
    const todayWorkout = state.workoutPlan.find((w) => w.dayOfWeek === todayDow);
    const todayWorkoutDone = todayWorkout ? todayWorkout.completedDates.includes(todayKey) : false;
    const activeLearning = state.learningItems.filter((l) => l.status === 'in_progress').length;
    const upcomingTrips = state.trips.filter((t) => t.status !== 'completed').length;
    const urgentHome = state.homeMaintenances.filter(
      (h) => getMaintenanceUrgency(h.nextDueDate, todayKey).status !== 'ok'
    ).length;

    return {
      todayLabel: `${doneTop3}/${filledTop3 || 3}`,
      habitsLabel: todayHabits.length > 0 ? `${doneHabits}/${todayHabits.length}` : null,
      routinesCount: state.routineFlows.length,
      focusLabel: `${focusProjectsCount}/3`,
      inboxCount: state.inbox.length,
      activeGoals,
      pendingWishlist,
      activeChallenges,
      todayWorkoutDone,
      todayIsRestDay: todayWorkout?.isRestDay ?? false,
      activeLearning,
      upcomingTrips,
      urgentHome,
    };
  }, [
    top3Slots,
    state.habits,
    state.routineFlows.length,
    state.inbox.length,
    state.goals,
    state.wishlist,
    state.challenges,
    state.workoutPlan,
    state.learningItems,
    state.trips,
    state.homeMaintenances,
    focusProjectsCount,
  ]);

  const renderCounter = (id: TabId, isActive: boolean) => {
    if (id === 'planning') {
      return (
        <span
          className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
            isActive
              ? 'bg-[var(--primary-soft)] text-primary'
              : 'bg-secondary text-muted-foreground'
          }`}
        >
          {counters.todayLabel}
        </span>
      );
    }
    if (id === 'habits' && counters.habitsLabel) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.habitsLabel}
        </span>
      );
    }
    if (id === 'projects') {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.focusLabel}
        </span>
      );
    }
    if (id === 'notes' && counters.inboxCount > 0) {
      return (
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground tabular-nums">
          {counters.inboxCount}
        </span>
      );
    }
    if (id === 'goals' && counters.activeGoals > 0) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.activeGoals}
        </span>
      );
    }
    if (id === 'wishlist' && counters.pendingWishlist > 0) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.pendingWishlist}
        </span>
      );
    }
    if (id === 'challenges' && counters.activeChallenges > 0) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.activeChallenges}
        </span>
      );
    }
    if (id === 'workouts' && counters.todayWorkoutDone) {
      return (
        <span
          className="h-2 w-2 rounded-full bg-success shrink-0"
          title="Treino de hoje concluído"
        />
      );
    }
    if (id === 'learning' && counters.activeLearning > 0) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.activeLearning}
        </span>
      );
    }
    if (id === 'trips' && counters.upcomingTrips > 0) {
      return (
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {counters.upcomingTrips}
        </span>
      );
    }
    if (id === 'home' && counters.urgentHome > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-secondary border border-border px-1.5 py-0.5 text-[10px] font-semibold text-warning tabular-nums">
          <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
          {counters.urgentHome}
        </span>
      );
    }
    return null;
  };

  const renderNavButton = (item: NavItemConfig) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;

    if (collapsed) {
      const hasDotAlert =
        (item.id === 'notes' && counters.inboxCount > 0) ||
        (item.id === 'home' && counters.urgentHome > 0);
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => navigateTo(item.id)}
          aria-current={isActive ? 'page' : undefined}
          aria-label={item.label}
          title={item.label}
          className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 border ${
            isActive
              ? 'bg-sidebar-accent text-sidebar-accent-foreground border-input shadow-xs'
              : 'border-transparent text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
          }`}
        >
          <Icon
            className={`h-4 w-4 shrink-0 transition-colors ${
              isActive ? 'text-primary' : 'text-muted-foreground'
            }`}
          />
          {hasDotAlert && (
            <span
              className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${
                item.id === 'home' ? 'bg-warning' : 'bg-primary'
              }`}
              aria-hidden="true"
            />
          )}
        </button>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigateTo(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-all duration-150 min-h-[36px] border ${
          isActive
            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium border-input shadow-xs'
            : 'border-transparent text-muted-foreground font-normal hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`h-4 w-4 shrink-0 transition-colors ${
              isActive ? 'text-primary' : 'text-muted-foreground'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {renderCounter(item.id, isActive)}
      </button>
    );
  };

  return (
    <aside
      aria-label="Navegação lateral"
      className={`hidden md:flex md:flex-col fixed inset-y-0 left-0 z-40 bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-200 ease-out overflow-hidden ${
        collapsed ? 'w-[68px]' : 'w-64'
      }`}
    >
      {/* Top Brand Identity + Collapse Toggle */}
      <div
        className={`flex items-center h-16 border-b border-sidebar-border shrink-0 transition-all duration-200 ${
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <BrandLogo size="md" alt={appName} />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold tracking-tight text-sidebar-foreground truncate">
                {appName}
              </span>
              <span className="block text-[11px] text-muted-foreground truncate">
                Life OS · Cockpit
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-expanded={!collapsed}
          className={`group relative flex items-center justify-center rounded-xl border border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-foreground hover:border-sidebar-border transition-colors shrink-0 ${
            collapsed ? 'h-10 w-10 bg-secondary/50 border-sidebar-border' : 'h-8 w-8'
          }`}
        >
          {collapsed ? (
            <>
              <BrandLogo
                size="sm"
                alt={appName}
                className="transition-opacity duration-150 group-hover:opacity-15"
              />
              <PanelLeftOpen className="h-4 w-4 text-primary absolute opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
            </>
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Grouped Vertical Navigation (Collapsible Accordions when expanded, Icon Rail when collapsed) */}
      <nav
        className={`flex-1 overflow-y-auto overflow-x-hidden ${
          collapsed ? 'px-2 py-3 space-y-2.5' : 'px-3 py-3 space-y-3'
        }`}
        aria-label="Módulos do Life OS"
      >
        {SIDEBAR_GROUPS.map((group, groupIndex) => {
          if (collapsed) {
            return (
              <div
                key={group.id}
                className={
                  groupIndex > 0 ? 'pt-2.5 border-t border-sidebar-border/70 space-y-1' : 'space-y-1'
                }
              >
                {group.items.map(renderNavButton)}
              </div>
            );
          }

          const isOpen = openGroups[group.id];
          const hasActiveChild = group.items.some((item) => item.id === activeTab);
          return (
            <div key={group.id} className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className={`flex w-full items-center gap-1.5 rounded-lg py-0.5 text-left text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                    hasActiveChild && !isOpen
                      ? 'text-primary'
                      : 'text-muted-foreground/80 hover:text-foreground'
                  }`}
                >
                  {isOpen ? (
                    <ChevronDown className="h-3 w-3 shrink-0 transition-transform duration-200" />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0 transition-transform duration-200" />
                  )}
                  <span className="truncate">{group.label}</span>
                  {hasActiveChild && !isOpen && (
                    <span
                      className="ml-auto h-1.5 w-1.5 rounded-full bg-primary shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-0.5 pt-0.5">
                    {group.items.map(renderNavButton)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Group 5: ECOSSISTEMA (Collapsible External Dock / Compact Icon Rail when collapsed) */}
        <div
          className={`pt-2.5 border-t border-sidebar-border/80 ${
            collapsed ? 'space-y-1.5' : 'space-y-1'
          }`}
        >
          {collapsed ? (
            <>
              {state.ecosystemApps.map((app) => {
                const safeUrl = formatSafeUrl(app.url);
                if (!safeUrl) return null;
                return (
                  <a
                    key={app.id}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={app.description ? `${app.name} — ${app.description}` : app.name}
                    aria-label={app.name}
                    className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-transparent hover:border-sidebar-border hover:bg-sidebar-accent/70 transition-colors"
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold text-white shrink-0"
                      style={{
                        backgroundColor: app.color,
                        boxShadow: `0 0 10px ${app.color}66`,
                      }}
                    >
                      {app.name.trim().slice(0, 1).toUpperCase()}
                    </span>
                  </a>
                );
              })}
              <button
                type="button"
                onClick={() => setEcosystemManagerOpen(true)}
                aria-label="Gerenciar atalhos do Ecossistema"
                title="Gerenciar Ecossistema"
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between px-2 pb-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup('ecosystem')}
                  aria-expanded={openGroups.ecosystem}
                  className="flex items-center gap-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
                >
                  {openGroups.ecosystem ? (
                    <ChevronDown className="h-3 w-3 shrink-0 transition-transform duration-200" />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0 transition-transform duration-200" />
                  )}
                  <span>Ecossistema</span>
                  <span className="ml-0.5 text-[10px] font-normal tabular-nums text-muted-foreground/70">
                    ({state.ecosystemApps.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEcosystemManagerOpen(true)}
                  aria-label="Gerenciar atalhos do Ecossistema"
                  title="Gerenciar Ecossistema"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  openGroups.ecosystem ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-0.5 pt-0.5">
                    {state.ecosystemApps.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setEcosystemManagerOpen(true)}
                        className="w-full rounded-xl border border-dashed border-sidebar-border px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
                      >
                        + Adicionar sistemas externos
                      </button>
                    ) : (
                      state.ecosystemApps.map((app) => {
                        const safeUrl = formatSafeUrl(app.url);
                        if (!safeUrl) return null;
                        return (
                          <a
                            key={app.id}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={app.description ? `${app.name} — ${app.description}` : app.name}
                            className="group w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground transition-colors min-h-[34px]"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor: app.color,
                                  boxShadow: `0 0 8px ${app.color}99`,
                                }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{app.name}</span>
                            </span>
                            <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-80 transition-opacity shrink-0" />
                          </a>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </nav>

      {/* Sidebar Footer: PWA Install + Revisão & Theme Toggle + User Profile Mini-Card */}
      <div
        className={`border-t border-sidebar-border shrink-0 ${
          collapsed ? 'p-2 space-y-1.5' : 'p-3 space-y-1.5'
        }`}
      >
        <PWAInstallButton variant="sidebar" collapsed={collapsed} />

        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigateTo('review')}
              aria-current={activeTab === 'review' ? 'page' : undefined}
              aria-label="Revisão & Analytics"
              title="Revisão & Analytics"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors border ${
                activeTab === 'review'
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground border-input shadow-xs'
                  : 'border-transparent text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
              }`}
            >
              <Activity
                className={`h-4 w-4 shrink-0 ${
                  activeTab === 'review' ? 'text-primary' : 'text-muted-foreground'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
              aria-label={isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-sidebar-border bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-warning" />
              ) : (
                <Moon className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              aria-current={activeTab === 'profile' ? 'page' : undefined}
              aria-label={`Perfil — ${profile.name || 'Usuário Nexus'}`}
              title={`${profile.name || 'Usuário Nexus'} · Meu Perfil`}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border p-0.5 transition-all ${
                activeTab === 'profile'
                  ? 'border-primary bg-[var(--primary-soft)] shadow-xs'
                  : 'border-sidebar-border bg-card hover:border-input'
              }`}
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={profile.name}
                  className="h-full w-full rounded-[10px] object-cover"
                />
              ) : (
                <span
                  className="flex h-full w-full items-center justify-center rounded-[10px] text-[11px] font-bold text-white"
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
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigateTo('review')}
                aria-current={activeTab === 'review' ? 'page' : undefined}
                className={`flex-1 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors border min-h-[34px] min-w-0 ${
                  activeTab === 'review'
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground border-input shadow-xs'
                    : 'border-transparent text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
                }`}
              >
                <Activity
                  className={`h-4 w-4 shrink-0 ${
                    activeTab === 'review' ? 'text-primary' : 'text-muted-foreground'
                  }`}
                />
                <span className="truncate">Revisão & Analytics</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
                aria-label={isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-sidebar-border bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5 text-warning" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
            </div>

            {/* Clickable User Profile Mini-Card */}
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              aria-current={activeTab === 'profile' ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all mt-1 ${
                activeTab === 'profile'
                  ? 'border-primary/50 bg-[var(--primary-soft)] shadow-xs'
                  : 'border-sidebar-border bg-card hover:bg-sidebar-accent/70 hover:border-input'
              }`}
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={profile.name}
                  className="h-9 w-9 rounded-xl object-cover border border-border shrink-0"
                />
              ) : (
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white shrink-0 border border-white/10"
                  style={{
                    background: `linear-gradient(135deg, ${profile.avatarColor ?? '#8057E3'}, #14141c)`,
                  }}
                  aria-hidden="true"
                >
                  {userInitials}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate leading-tight">
                  {profile.name || 'Usuário Nexus'}
                </p>
                <p className="text-[11px] text-muted-foreground truncate leading-tight mt-0.5">
                  {profile.role || 'Ver meu perfil'}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            </button>
          </>
        )}
      </div>
    </aside>
  );
};
