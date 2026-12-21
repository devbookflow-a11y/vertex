import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { usePlanner } from './PlannerContext';
import {
  formatDuration,
  getTodayDateKey,
  isTaskTop3ForDate,
} from '../types/planner';

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export type NotificationType = 'info' | 'warning' | 'success' | 'reminder';

export type NotificationActionView =
  | 'today'
  | 'calendar'
  | 'routines'
  | 'settings'
  | 'habits'
  | 'workouts'
  | 'projects';

export interface AppNotification {
  id: string;
  user_id?: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  action_view?: NotificationActionView | null;
  dedupe_key?: string | null;
  created_at: string;
}

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  action_view?: NotificationActionView | null;
  dedupe_key?: string | null;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  hasUnreadWarning: boolean;
  loading: boolean;
  addNotification: (input: CreateNotificationInput) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const LOCAL_NOTIFICATIONS_KEY = 'vertex_notifications_v1';
const LOCAL_DEDUPE_KEY = 'vertex_notifications_dedupe_v1';
const MAX_STORED_NOTIFICATIONS = 50;

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function loadLocalNotifications(): AppNotification[] {
  try {
    const raw = localStorage.getItem(LOCAL_NOTIFICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is AppNotification =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.message === 'string'
      )
      .slice(0, MAX_STORED_NOTIFICATIONS);
  } catch {
    return [];
  }
}

function saveLocalNotifications(list: AppNotification[]): void {
  try {
    localStorage.setItem(
      LOCAL_NOTIFICATIONS_KEY,
      JSON.stringify(list.slice(0, MAX_STORED_NOTIFICATIONS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadDedupeSet(): Set<string> {
  try {
    const raw = localStorage.getItem(LOCAL_DEDUPE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((k): k is string => typeof k === 'string').slice(-150));
  } catch {
    return new Set();
  }
}

function persistDedupeSet(set: Set<string>): void {
  try {
    localStorage.setItem(LOCAL_DEDUPE_KEY, JSON.stringify(Array.from(set).slice(-150)));
  } catch {
    // Ignore
  }
}

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, isCloudAuthenticated } = useAuth();
  const { state } = usePlanner();

  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    isCloudAuthenticated ? [] : loadLocalNotifications()
  );
  const [loading, setLoading] = useState<boolean>(false);

  const dedupeRef = useRef<Set<string>>(loadDedupeSet());
  const notificationsRef = useRef<AppNotification[]>(notifications);
  notificationsRef.current = notifications;

  // Hydrate notifications from Supabase or localStorage depending on auth mode
  useEffect(() => {
    if (!isCloudAuthenticated || !supabase || !session?.userId) {
      setNotifications(loadLocalNotifications());
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void supabase
      .from('notifications')
      .select('id, user_id, type, title, message, read, action_view, dedupe_key, created_at')
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false })
      .limit(MAX_STORED_NOTIFICATIONS)
      .then(({ data, error }) => {
        if (cancelled) return;
        setLoading(false);
        if (error || !Array.isArray(data)) {
          // Graceful fallback to local cache if table isn't created yet or offline
          setNotifications(loadLocalNotifications());
          return;
        }
        const hydrated = data as AppNotification[];
        hydrated.forEach((n) => {
          if (n.dedupe_key) dedupeRef.current.add(n.dedupe_key);
        });
        persistDedupeSet(dedupeRef.current);
        setNotifications(hydrated);
        saveLocalNotifications(hydrated);
      });

    return () => {
      cancelled = true;
    };
  }, [isCloudAuthenticated, session?.userId]);

  const addNotification = useCallback(
    async (input: CreateNotificationInput): Promise<void> => {
      if (input.dedupe_key) {
        if (
          dedupeRef.current.has(input.dedupe_key) ||
          notificationsRef.current.some((n) => n.dedupe_key === input.dedupe_key)
        ) {
          return;
        }
        dedupeRef.current.add(input.dedupe_key);
        persistDedupeSet(dedupeRef.current);
      }

      const optimistic: AppNotification = {
        id: createClientUuid(),
        user_id: session?.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        read: false,
        action_view: input.action_view ?? null,
        dedupe_key: input.dedupe_key ?? null,
        created_at: new Date().toISOString(),
      };

      // Optimistic UI update
      setNotifications((prev) => {
        const next = [optimistic, ...prev].slice(0, MAX_STORED_NOTIFICATIONS);
        saveLocalNotifications(next);
        return next;
      });

      if (isCloudAuthenticated && supabase && session?.userId) {
        try {
          const { data, error } = await supabase
            .from('notifications')
            .insert({
              id: optimistic.id,
              user_id: session.userId,
              type: optimistic.type,
              title: optimistic.title,
              message: optimistic.message,
              read: false,
              action_view: optimistic.action_view,
              dedupe_key: optimistic.dedupe_key,
            })
            .select('id, user_id, type, title, message, read, action_view, dedupe_key, created_at')
            .maybeSingle();

          if (!error && data) {
            setNotifications((prev) => {
              const next = prev.map((n) => (n.id === optimistic.id ? (data as AppNotification) : n));
              saveLocalNotifications(next);
              return next;
            });
          }
        } catch {
          // Keep optimistic local notification if offline
        }
      }
    },
    [isCloudAuthenticated, session?.userId]
  );

  const markAsRead = useCallback(
    async (id: string): Promise<void> => {
      const target = notificationsRef.current.find((n) => n.id === id);
      if (!target || target.read) return;

      // Optimistic update
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        saveLocalNotifications(next);
        return next;
      });

      if (isCloudAuthenticated && supabase && session?.userId) {
        try {
          await supabase
            .from('notifications')
            .update({ read: true })
            .eq('id', id)
            .eq('user_id', session.userId);
        } catch {
          // Optimistic state retained locally
        }
      }
    },
    [isCloudAuthenticated, session?.userId]
  );

  const markAllAsRead = useCallback(async (): Promise<void> => {
    const hasUnread = notificationsRef.current.some((n) => !n.read);
    if (!hasUnread) return;

    setNotifications((prev) => {
      const next = prev.map((n) => (n.read ? n : { ...n, read: true }));
      saveLocalNotifications(next);
      return next;
    });

    if (isCloudAuthenticated && supabase && session?.userId) {
      try {
        await supabase
          .from('notifications')
          .update({ read: true })
          .eq('user_id', session.userId)
          .eq('read', false);
      } catch {
        // Optimistic state retained locally
      }
    }
  }, [isCloudAuthenticated, session?.userId]);

  const clearReadNotifications = useCallback(async (): Promise<void> => {
    const hasRead = notificationsRef.current.some((n) => n.read);
    if (!hasRead) return;

    setNotifications((prev) => {
      const next = prev.filter((n) => !n.read);
      saveLocalNotifications(next);
      return next;
    });

    if (isCloudAuthenticated && supabase && session?.userId) {
      try {
        await supabase
          .from('notifications')
          .delete()
          .eq('user_id', session.userId)
          .eq('read', true);
      } catch {
        // Optimistic state retained locally
      }
    }
  }, [isCloudAuthenticated, session?.userId]);

  const deleteNotification = useCallback(
    async (id: string): Promise<void> => {
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id);
        saveLocalNotifications(next);
        return next;
      });

      if (isCloudAuthenticated && supabase && session?.userId) {
        try {
          await supabase
            .from('notifications')
            .delete()
            .eq('id', id)
            .eq('user_id', session.userId);
        } catch {
          // Ignore network error
        }
      }
    },
    [isCloudAuthenticated, session?.userId]
  );

  // =========================================================================
  // AUTOMATIC SMART ALERTS (deduplicated per day — zero spam)
  // =========================================================================
  // 1) Upcoming event reminder (within next 60 minutes) & 2) "Dia Cheio" capacity alert
  const evaluateScheduleAlerts = useCallback(() => {
    if (!session?.authenticated) return;

    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const todayDow = now.getDay();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    // 1. Upcoming events scheduled for today with startTime within [-5m, +60m]
    const upcomingEvents = state.tasks.filter((task) => {
      if (task.archived || task.completed) return false;
      if (task.itemType !== 'event') return false;
      if (!task.startTime) return false;
      const isToday = task.dueDate === todayKey || (!task.dueDate && task.plannedDay === todayDow);
      if (!isToday) return false;
      const startMins = parseTimeToMinutes(task.startTime);
      if (startMins < 0) return false;
      const diff = startMins - nowMinutes;
      return diff >= -5 && diff <= 60;
    });

    for (const evt of upcomingEvents) {
      const startMins = parseTimeToMinutes(evt.startTime!);
      const diff = startMins - nowMinutes;
      const timeHint =
        diff <= 2
          ? 'começa agora'
          : `em ${diff} min (${evt.startTime})`;
      void addNotification({
        type: 'reminder',
        title: `Evento próximo: ${evt.title}`,
        message: `Agendado para hoje — ${timeHint}.`,
        action_view: 'calendar',
        dedupe_key: `event_reminder:${evt.id}:${todayKey}`,
      });
    }

    // 2. "Dia Cheio" alert when planned tasks exceed configured daily capacity
    const dailyCapacity = Math.max(60, state.settings.dailyCapacityMinutes || 360);
    const todayActiveTasks = state.tasks.filter((task) => {
      if (task.archived || task.completed) return false;
      if (isTaskTop3ForDate(task, todayKey)) return true;
      if (task.dueDate === todayKey) return true;
      if (!task.dueDate && task.plannedDay === todayDow) return true;
      return false;
    });

    const totalPlannedMinutes = todayActiveTasks.reduce(
      (sum, task) => sum + (Number.isFinite(task.durationMinutes) ? task.durationMinutes : 0),
      0
    );

    if (totalPlannedMinutes > dailyCapacity) {
      void addNotification({
        type: 'warning',
        title: 'Dia Cheio — Capacidade Excedida',
        message: `Você planejou ${formatDuration(totalPlannedMinutes)} para hoje, acima da capacidade diária de ${formatDuration(dailyCapacity)}.`,
        action_view: 'today',
        dedupe_key: `day_overload:${todayKey}`,
      });
    }
  }, [session?.authenticated, state.tasks, state.settings.dailyCapacityMinutes, addNotification]);

  useEffect(() => {
    evaluateScheduleAlerts();
    const intervalId = window.setInterval(evaluateScheduleAlerts, 60_000);
    return () => window.clearInterval(intervalId);
  }, [evaluateScheduleAlerts]);

  // 3. System event confirmations: Routine Auto-Reset, Backup Export/Import, First Cloud Sync
  useEffect(() => {
    if (!session?.authenticated) return;

    const handleRoutineReset = (event: Event) => {
      const detail = (event as CustomEvent<{ logicalDay?: string; count?: number }>).detail;
      const dayKey = detail?.logicalDay || getTodayDateKey();
      const count = detail?.count ?? 1;
      void addNotification({
        type: 'success',
        title: 'Rotinas de Fluxo reiniciadas',
        message: `${count} ${count === 1 ? 'rotina foi renovada' : 'rotinas foram renovadas'} automaticamente para o novo dia lógico.`,
        action_view: 'routines',
        dedupe_key: `routine_reset:${dayKey}`,
      });
    };

    const handleBackupCompleted = (event: Event) => {
      const detail = (event as CustomEvent<{ action?: 'export' | 'import' }>).detail;
      const isImport = detail?.action === 'import';
      const todayKey = getTodayDateKey();
      void addNotification({
        type: 'success',
        title: isImport ? 'Backup local restaurado' : 'Backup .json exportado',
        message: isImport
          ? 'Seu workspace foi restaurado com sucesso a partir do arquivo JSON.'
          : 'Uma cópia de segurança do seu workspace foi salva no seu dispositivo.',
        action_view: 'settings',
        dedupe_key: `backup_${detail?.action ?? 'export'}:${todayKey}:${Math.floor(Date.now() / 60_000)}`,
      });
    };

    const handleCloudSynced = () => {
      const todayKey = getTodayDateKey();
      void addNotification({
        type: 'success',
        title: 'Workspace sincronizado na nuvem',
        message: 'Seus dados estão conectados ao Supabase com proteção Local-First ativa.',
        action_view: 'settings',
        dedupe_key: `cloud_sync:${todayKey}`,
      });
    };

    window.addEventListener('vertex:routine-reset', handleRoutineReset);
    window.addEventListener('vertex:backup-completed', handleBackupCompleted);
    window.addEventListener('vertex:cloud-synced', handleCloudSynced);

    return () => {
      window.removeEventListener('vertex:routine-reset', handleRoutineReset);
      window.removeEventListener('vertex:backup-completed', handleBackupCompleted);
      window.removeEventListener('vertex:cloud-synced', handleCloudSynced);
    };
  }, [session?.authenticated, addNotification]);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, n) => acc + (n.read ? 0 : 1), 0),
    [notifications]
  );

  const hasUnreadWarning = useMemo(
    () => notifications.some((n) => !n.read && n.type === 'warning'),
    [notifications]
  );

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications,
      unreadCount,
      hasUnreadWarning,
      loading,
      addNotification,
      markAsRead,
      markAllAsRead,
      clearReadNotifications,
      deleteNotification,
    }),
    [
      notifications,
      unreadCount,
      hasUnreadWarning,
      loading,
      addNotification,
      markAsRead,
      markAllAsRead,
      clearReadNotifications,
      deleteNotification,
    ]
  );

  return (
    <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
  );
};

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationsProvider');
  }
  return ctx;
}
