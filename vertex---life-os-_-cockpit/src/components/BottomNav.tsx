import React from 'react';
import { Target, CalendarRange, Layers, LayoutGrid } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

export const BottomNav: React.FC = () => {
  const {
    activeTab,
    planningView,
    mobileHubOpen,
    setMobileHubOpen,
    navigateTo,
    state,
  } = usePlanner();

  const inboxCount = state.inbox.length;

  const isHojeActive = !mobileHubOpen && activeTab === 'planning' && planningView === 'today';
  const isAgendaActive =
    !mobileHubOpen &&
    activeTab === 'planning' &&
    (planningView === 'day' || planningView === 'week' || planningView === 'month');
  const isProjectsActive = !mobileHubOpen && activeTab === 'projects';
  const isHubActive =
    mobileHubOpen ||
    [
      'habits',
      'routines',
      'notes',
      'year',
      'goals',
      'wishlist',
      'challenges',
      'workouts',
      'meals',
      'learning',
      'trips',
      'home',
      'people',
      'review',
    ].includes(activeTab);

  const items = [
    {
      id: 'today',
      label: 'Hoje',
      icon: Target,
      active: isHojeActive,
      onClick: () => navigateTo('planning', 'today'),
    },
    {
      id: 'agenda',
      label: 'Agenda',
      icon: CalendarRange,
      active: isAgendaActive,
      onClick: () => navigateTo('planning', planningView === 'month' ? 'month' : 'week'),
    },
    {
      id: 'projects',
      label: 'Projetos',
      icon: Layers,
      active: isProjectsActive,
      onClick: () => navigateTo('projects'),
    },
    {
      id: 'hub',
      label: 'Menu',
      icon: LayoutGrid,
      active: isHubActive,
      badge: inboxCount,
      onClick: () => setMobileHubOpen(!mobileHubOpen),
    },
  ];

  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-background/95 dark:bg-[#0A0A0E]/95 backdrop-blur-md border-t border-sidebar-border pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                item.active ? 'text-primary' : 'text-muted-foreground active:text-foreground'
              }`}
            >
              {item.active && (
                <span
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-full bg-primary"
                  aria-hidden="true"
                />
              )}
              <div className="relative">
                <Icon className="h-[20px] w-[20px]" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </div>
              <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
