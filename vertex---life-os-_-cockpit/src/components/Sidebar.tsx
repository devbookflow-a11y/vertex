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
  Orbit,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  TabId,
  formatSafeUrl,
  getTodayDateKey,
  getTodayDayOfWeek,
  isHabitScheduledOnDay,
  isHomeMaintenanceUrgent,
} from '../types/planner';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';
import { EcosystemRadialMenu } from './EcosystemRadialMenu';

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
    setEcosystemManagerOpen,
  } = usePlanner();

  const [openGroups, setOpenGroups] = useState<Record<SidebarGroupId, boolean>>(() =>
    loadSidebarOpenGroups(activeTab)
  );
  const [ecosystemRadialOpen, setEcosystemRadialOpen] = useState(false);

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

  const appName = state.settings.appName.trim() || 'Vertex';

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
    const urgentHome = state.homeMaintenances.filter((h) =>
      isHomeMaintenanceUrgent(h, todayKey)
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
          className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium font-mono tabular-nums ${
            isActive
              ? 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)]'
              : 'bg-[var(--sidebar-hover)] text-[var(--sidebar-muted)]'
          }`}
        >
          {counters.todayLabel}
        </span>
      );
    }
    if (id === 'habits' && counters.habitsLabel) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.habitsLabel}
        </span>
      );
    }
    if (id === 'projects') {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.focusLabel}
        </span>
      );
    }
    if (id === 'notes' && counters.inboxCount > 0) {
      return (
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-semibold font-mono text-[var(--primary-foreground)] tabular-nums">
          {counters.inboxCount}
        </span>
      );
    }
    if (id === 'goals' && counters.activeGoals > 0) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.activeGoals}
        </span>
      );
    }
    if (id === 'wishlist' && counters.pendingWishlist > 0) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.pendingWishlist}
        </span>
      );
    }
    if (id === 'challenges' && counters.activeChallenges > 0) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.activeChallenges}
        </span>
      );
    }
    if (id === 'workouts' && counters.todayWorkoutDone) {
      return (
        <span
          className="h-2 w-2 rounded-full bg-emerald-400 dark:bg-emerald-600 shrink-0"
          title="Treino de hoje concluído"
        />
      );
    }
    if (id === 'learning' && counters.activeLearning > 0) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.activeLearning}
        </span>
      );
    }
    if (id === 'trips' && counters.upcomingTrips > 0) {
      return (
        <span className="text-[11px] font-medium font-mono tabular-nums text-[var(--sidebar-muted)]">
          {counters.upcomingTrips}
        </span>
      );
    }
    if (id === 'home' && counters.urgentHome > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--sidebar-hover)] border border-[var(--sidebar-border)] px-1.5 py-0.5 text-[10px] font-semibold font-mono text-amber-300 dark:text-amber-700 tabular-nums">
          <span
            className="h-1.5 w-1.5 rounded-full bg-amber-400 dark:bg-amber-600"
            aria-hidden="true"
          />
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
          className={`relative mx-auto flex h-8 w-8 2xl:h-9 2xl:w-9 items-center justify-center rounded-xl transition-all duration-150 border cursor-pointer ${
            isActive
              ? 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] border-[var(--sidebar-active-border)] shadow-xs'
              : 'border-transparent text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)]'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0 transition-colors" />
          {hasDotAlert && (
            <span
              className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                item.id === 'home' ? 'bg-amber-400 dark:bg-amber-600' : 'bg-[var(--accent)]'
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
        className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-all duration-150 min-h-[36px] border cursor-pointer ${
          isActive
            ? 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] font-medium border-[var(--sidebar-active-border)] shadow-xs'
            : 'border-transparent text-[var(--sidebar-muted)] font-normal hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)]'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className="h-4 w-4 shrink-0 transition-colors" />
          <span className="truncate">{item.label}</span>
        </span>
        {renderCounter(item.id, isActive)}
      </button>
    );
  };

  return (
    <>
      <aside
        aria-label="Navegação lateral"
        className={`hidden md:flex md:flex-col fixed inset-y-0 left-0 z-40 bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)] pt-[env(safe-area-inset-top)] transition-all duration-200 ease-out overflow-hidden ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        {/* Top Brand Identity + Collapse Toggle */}
        <div
          className={`flex items-center h-16 border-b border-[var(--sidebar-border)] shrink-0 transition-all duration-200 ${
            collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
          }`}
        >
          {!collapsed && (
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <BrandLogo size="md" alt={appName} />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-semibold tracking-tight text-[var(--sidebar-text)] truncate">
                  {appName}
                </span>
                <span className="block text-[11px] text-[var(--sidebar-muted)] truncate">
                  Vertex OS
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
            className={`group relative flex items-center justify-center rounded-xl border border-transparent text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)] hover:border-[var(--sidebar-border)] transition-colors shrink-0 cursor-pointer ${
              collapsed ? 'h-10 w-10 bg-[var(--sidebar-hover)] border-[var(--sidebar-border)]' : 'h-8 w-8'
            }`}
          >
            {collapsed ? (
              <>
                <BrandLogo
                  size="sm"
                  alt={appName}
                  className="transition-opacity duration-150 group-hover:opacity-15"
                />
                <PanelLeftOpen className="h-4 w-4 text-[var(--sidebar-active-text)] absolute opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
              </>
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Grouped Vertical Navigation (Collapsible Accordions when expanded, Scrollbar-Free Icon Rail when collapsed) */}
        <nav
          className={`flex-1 overflow-x-hidden ${
            collapsed
              ? 'overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-2 py-2 space-y-1.5'
              : 'overflow-y-auto px-3 py-3 space-y-3'
          }`}
          aria-label="Módulos do Vertex OS"
        >
          {SIDEBAR_GROUPS.map((group, groupIndex) => {
            if (collapsed) {
              return (
                <div
                  key={group.id}
                  className={
                    groupIndex > 0
                      ? 'pt-1.5 border-t border-[var(--sidebar-border)] flex flex-col gap-0.5'
                      : 'flex flex-col gap-0.5'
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
                    className={`flex w-full items-center gap-1.5 rounded-lg py-0.5 text-left text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      hasActiveChild && !isOpen
                        ? 'text-[var(--sidebar-active-text)]'
                        : 'text-[var(--sidebar-muted)] hover:text-[var(--sidebar-text)]'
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
                        className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0"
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

          {/* Group 5: ECOSSISTEMA (Expanded Dock list OR single Radial Menu icon when collapsed) */}
          <div
            className={
              collapsed
                ? 'pt-1.5 border-t border-[var(--sidebar-border)] flex flex-col gap-0.5'
                : 'pt-2.5 border-t border-[var(--sidebar-border)] space-y-1'
            }
          >
            {collapsed ? (
              <button
                type="button"
                onClick={() => setEcosystemRadialOpen(true)}
                aria-label="Ecossistema"
                aria-haspopup="dialog"
                aria-expanded={ecosystemRadialOpen}
                title="Ecossistema"
                className={`relative mx-auto flex h-8 w-8 2xl:h-9 2xl:w-9 items-center justify-center rounded-xl transition-all duration-150 border cursor-pointer ${
                  ecosystemRadialOpen
                    ? 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] border-[var(--sidebar-active-border)] shadow-xs'
                    : 'border-transparent text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)]'
                }`}
              >
                <Orbit className="h-4 w-4 shrink-0 transition-colors" />
              </button>
            ) : (
              <>
                <div className="flex items-center justify-between px-2 pb-0.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup('ecosystem')}
                    aria-expanded={openGroups.ecosystem}
                    className="flex items-center gap-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--sidebar-muted)] hover:text-[var(--sidebar-text)] transition-colors cursor-pointer"
                  >
                    {openGroups.ecosystem ? (
                      <ChevronDown className="h-3 w-3 shrink-0 transition-transform duration-200" />
                    ) : (
                      <ChevronRight className="h-3 w-3 shrink-0 transition-transform duration-200" />
                    )}
                    <span>Ecossistema</span>
                    <span className="ml-0.5 text-[10px] font-normal font-mono tabular-nums opacity-75">
                      ({state.ecosystemApps.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEcosystemManagerOpen(true)}
                    aria-label="Gerenciar atalhos do Ecossistema"
                    title="Gerenciar Ecossistema"
                    className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)] transition-colors cursor-pointer"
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
                          className="w-full rounded-xl border border-dashed border-[var(--sidebar-border)] px-2.5 py-2 text-left text-[11px] text-[var(--sidebar-muted)] hover:border-[var(--sidebar-active-border)] hover:text-[var(--sidebar-text)] transition-colors cursor-pointer"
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
                              className="group w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text)] transition-colors min-h-[34px]"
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

          {/* Revisão & Analytics (Module Entry inside clean navigation body) */}
          <div
            className={
              collapsed
                ? 'pt-1.5 border-t border-[var(--sidebar-border)] flex flex-col gap-0.5'
                : 'pt-2.5 border-t border-[var(--sidebar-border)] space-y-1'
            }
          >
            {renderNavButton({
              id: 'review',
              label: 'Revisão & Analytics',
              icon: Activity,
            })}
            <PWAInstallButton variant="sidebar" collapsed={collapsed} />
          </div>
        </nav>
      </aside>

      {/* Centered Radial Ecosystem Menu triggered from Collapsed Sidebar (sibling outside aside stacking context) */}
      <EcosystemRadialMenu
        open={ecosystemRadialOpen}
        onClose={() => setEcosystemRadialOpen(false)}
      />
    </>
  );
};
