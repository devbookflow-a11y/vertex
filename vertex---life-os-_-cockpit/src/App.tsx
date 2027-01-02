/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { PlannerProvider, usePlanner } from './context/PlannerContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { MobileHubDrawer } from './components/MobileHubDrawer';
import { QuickCaptureSheet } from './components/QuickCaptureSheet';
import { CommandPalette } from './components/CommandPalette';
import { FocusModeModal } from './components/FocusModeModal';
import { ShutdownRitualModal } from './components/ShutdownRitualModal';
import { TaskEditModal } from './components/TaskEditModal';
import { EcosystemManagerModal } from './components/EcosystemManagerModal';
import { IcsExportModal } from './components/IcsExportModal';
import { HolidaysManagerModal } from './components/HolidaysManagerModal';
import { VacationPeriodModal } from './components/VacationPeriodModal';
import { ActiveVacationBanner } from './components/ActiveVacationBanner';
import { FocusedWorkoutPlayer } from './components/workouts/FocusedWorkoutPlayer';
import { ActiveWorkoutResumeBanner } from './components/workouts/ActiveWorkoutResumeBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Toast } from './components/Toast';
import { PlanningTab } from './components/tabs/PlanningTab';
import { HabitsTab } from './components/tabs/HabitsTab';
import { RoutinesTab } from './components/tabs/RoutinesTab';
import { ProjectsTab } from './components/tabs/ProjectsTab';
import { NotesTab } from './components/tabs/NotesTab';
import { YourYearTab } from './components/tabs/YourYearTab';
import { GoalsTab } from './components/tabs/GoalsTab';
import { WishlistTab } from './components/tabs/WishlistTab';
import { ChallengesTab } from './components/tabs/ChallengesTab';
import { WorkoutsTab } from './components/tabs/WorkoutsTab';
import { MealsTab } from './components/tabs/MealsTab';
import { LearningTab } from './components/tabs/LearningTab';
import { TripsTab } from './components/tabs/TripsTab';
import { HomeTab } from './components/tabs/HomeTab';
import { PeopleTab } from './components/tabs/PeopleTab';
import { ReviewTab } from './components/tabs/ReviewTab';
import { ProfileTab } from './components/tabs/ProfileTab';
import { SettingsTab } from './components/tabs/SettingsTab';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'nexusplanner_sidebar_collapsed_v1';
const TABLET_MEDIA_QUERY = '(min-width: 768px) and (max-width: 1023px)';

function readDesktopSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function isTabletViewportNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(TABLET_MEDIA_QUERY).matches;
}

const CockpitShell: React.FC = () => {
  const { activeTab, newTaskModalOpen, setNewTaskModalOpen } = usePlanner();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (isTabletViewportNow()) return true;
    return readDesktopSidebarCollapsed();
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(TABLET_MEDIA_QUERY);
    const handleViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        // Default to collapsed icon rail when entering Tablet (768px–1023px)
        setIsSidebarCollapsed(true);
      } else if (window.innerWidth >= 1024) {
        // Restore user's Desktop preference (>= 1024px)
        setIsSidebarCollapsed(readDesktopSidebarCollapsed());
      }
    };
    mql.addEventListener('change', handleViewportChange);
    return () => mql.removeEventListener('change', handleViewportChange);
  }, []);

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      if (!isTabletViewportNow()) {
        try {
          localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? 'true' : 'false');
        } catch {
          // Ignore storage write errors
        }
      }
      return next;
    });
  };

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip flex bg-[var(--bg)] text-[var(--text-main)] app-shell-root">
      {/* Subtle Fixed Ambient Glow at Top */}
      <div
        className="fixed inset-x-0 top-0 h-[400px] ambient-glow z-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Fixed Left Inverted Sidebar on Tablet (>= 768px) & Desktop (>= 1024px) */}
      <Sidebar collapsed={isSidebarCollapsed} onToggleCollapse={handleToggleSidebar} />

      {/* Main Responsive Content Region */}
      <div
        className={`relative z-10 flex-1 flex flex-col min-w-0 obsidian-canvas transition-all duration-200 ease-out ${
          isSidebarCollapsed ? 'md:pl-[72px]' : 'md:pl-60'
        }`}
      >
        <Header isSidebarCollapsed={isSidebarCollapsed} />

        <main className="flex-1 w-full min-w-0 mx-auto max-w-6xl px-4 md:px-6 lg:px-8 pt-[calc(72px+env(safe-area-inset-top))] md:pt-[calc(80px+env(safe-area-inset-top))] lg:pt-5 pb-[calc(110px+env(safe-area-inset-bottom))] md:pb-20 lg:pb-12">
          <ActiveWorkoutResumeBanner />
          <ActiveVacationBanner />
          {activeTab === 'planning' && <PlanningTab />}
          {activeTab === 'habits' && <HabitsTab />}
          {activeTab === 'routines' && <RoutinesTab />}
          {activeTab === 'projects' && <ProjectsTab />}
          {activeTab === 'notes' && <NotesTab />}
          {activeTab === 'year' && <YourYearTab />}
          {activeTab === 'goals' && <GoalsTab />}
          {activeTab === 'wishlist' && <WishlistTab />}
          {activeTab === 'challenges' && <ChallengesTab />}
          {activeTab === 'workouts' && <WorkoutsTab />}
          {activeTab === 'meals' && <MealsTab />}
          {activeTab === 'learning' && <LearningTab />}
          {activeTab === 'trips' && <TripsTab />}
          {activeTab === 'home' && <HomeTab />}
          {activeTab === 'people' && <PeopleTab />}
          {activeTab === 'review' && <ReviewTab />}
          {activeTab === 'profile' && <ProfileTab />}
          {activeTab === 'settings' && <SettingsTab />}
        </main>
      </div>

      {/* Hybrid Quick Capture (Smartphone & Tablet FAB + Global Modal/Sheet + Keyboard Shortcuts) */}
      <QuickCaptureSheet />

      {/* Global Command Palette (Ctrl+K), Deep Focus Mode, Shutdown Ritual & Quick New Task */}
      <CommandPalette />
      <FocusModeModal />
      <ShutdownRitualModal />
      <TaskEditModal
        open={newTaskModalOpen}
        onClose={() => setNewTaskModalOpen(false)}
        task={null}
      />
      <EcosystemManagerModal />
      <IcsExportModal />
      <HolidaysManagerModal />
      <VacationPeriodModal />
      <FocusedWorkoutPlayer />

      {/* Smartphone Bento Hub Drawer ("Menu" in Bottom Tab Bar) */}
      <MobileHubDrawer />

      {/* Smartphone-Only Fixed Bottom Tab Bar (< 768px) */}
      <BottomNav />

      <OfflineIndicator />
      <Toast />
    </div>
  );
};

const AuthGate: React.FC = () => {
  const {
    session,
    authLoading,
    setSession,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
  } = useAuth();

  if (authLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Verificando sessão"
        className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 bg-[var(--bg)] text-[var(--text-main)] px-6 select-none"
      >
        <img
          src="/icon-192x192.png"
          alt="Vertex"
          draggable={false}
          className="h-12 w-12 rounded-2xl object-cover ring-1 ring-[var(--border)] shadow-sm"
        />
        <div className="h-5 w-5 rounded-full border-2 border-[var(--border)] border-t-[var(--accent)] animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <AuthScreen
          onAuthenticated={setSession}
          initialInfoMessage={sessionExpiredNotice}
          onDismissInitialInfo={clearSessionExpiredNotice}
        />
        <Toast />
      </>
    );
  }

  return <CockpitShell />;
};

export default function App() {
  return (
    <AuthProvider>
      <PlannerProvider>
        <NotificationsProvider>
          <AuthGate />
        </NotificationsProvider>
      </PlannerProvider>
    </AuthProvider>
  );
}
