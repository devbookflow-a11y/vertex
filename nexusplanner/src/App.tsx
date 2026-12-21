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

const CockpitShell: React.FC = () => {
  const { activeTab, newTaskModalOpen, setNewTaskModalOpen } = usePlanner();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        isSidebarCollapsed ? 'true' : 'false'
      );
    } catch {
      // Ignore storage write errors
    }
  }, [isSidebarCollapsed]);

  return (
    <div className="min-h-screen flex bg-background text-foreground app-shell-root">
      {/* Fixed Left Grouped Sidebar on Desktop (>= 768px) */}
      <Sidebar
        collapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((v) => !v)}
      />

      {/* Main Responsive Content Region */}
      <div
        className={`flex-1 flex flex-col min-w-0 obsidian-canvas transition-all duration-200 ease-out ${
          isSidebarCollapsed ? 'md:pl-[68px]' : 'md:pl-64'
        }`}
      >
        <Header />

        <main className="flex-1 w-full mx-auto max-w-6xl px-4 md:px-8 pt-5 pb-28 md:pb-12">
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

      {/* Hybrid Quick Capture (Mobile FAB + Global Modal/Sheet + Keyboard Shortcuts) */}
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

      {/* Mobile Bento Hub Drawer ("Menu" in Bottom Tab Bar) */}
      <MobileHubDrawer />

      {/* Mobile-Only Fixed Bottom Tab Bar (< 768px) */}
      <BottomNav />

      <OfflineIndicator />
      <Toast />
    </div>
  );
};

const AuthGate: React.FC = () => {
  const { session, setSession } = useAuth();

  if (!session) {
    return (
      <>
        <AuthScreen onAuthenticated={setSession} />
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
