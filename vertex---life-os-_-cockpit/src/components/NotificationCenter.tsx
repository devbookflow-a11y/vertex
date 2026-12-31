import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Info,
  Trash2,
} from 'lucide-react';
import {
  AppNotification,
  NotificationActionView,
  NotificationType,
  useNotifications,
} from '../context/NotificationsContext';
import { usePlanner } from '../context/PlannerContext';

type NotificationFilter = 'all' | 'unread';

function formatRelativeTimePT(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'agora';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'ontem';
  if (diffDays < 7) return `há ${diffDays} d`;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
    .format(new Date(ts))
    .replace(/\.$/, '');
}

function getTypeStyle(type: NotificationType): {
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  bgClass: string;
} {
  if (type === 'warning') {
    return {
      icon: AlertTriangle,
      colorClass: 'text-[#F9D354]',
      bgClass: 'bg-[#F9D354]/14 border-[#F9D354]/30',
    };
  }
  if (type === 'success') {
    return {
      icon: CheckCircle2,
      colorClass: 'text-[#8FD84A]',
      bgClass: 'bg-[#8FD84A]/14 border-[#8FD84A]/30',
    };
  }
  if (type === 'reminder') {
    return {
      icon: Clock,
      colorClass: 'text-[#8057E3]',
      bgClass: 'bg-[#8057E3]/16 border-[#8057E3]/35',
    };
  }
  return {
    icon: Info,
    colorClass: 'text-[#8057E3]',
    bgClass: 'bg-[#8057E3]/16 border-[#8057E3]/35',
  };
}

export const NotificationCenter: React.FC = () => {
  const {
    notifications,
    unreadCount,
    hasUnreadWarning,
    markAsRead,
    markAllAsRead,
    clearReadNotifications,
  } = useNotifications();
  const { navigateTo } = usePlanner();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Close on click outside or Escape key
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredList = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !n.read);
    }
    return notifications;
  }, [notifications, filter]);

  const readCount = notifications.length - unreadCount;

  const navigateFromActionView = (view?: NotificationActionView | null) => {
    if (!view) return;
    switch (view) {
      case 'today':
        navigateTo('planning', 'today');
        break;
      case 'calendar':
        navigateTo('planning', 'day');
        break;
      case 'routines':
        navigateTo('routines');
        break;
      case 'settings':
        navigateTo('settings');
        break;
      case 'habits':
        navigateTo('habits');
        break;
      case 'workouts':
        navigateTo('workouts');
        break;
      case 'projects':
        navigateTo('projects');
        break;
      default:
        break;
    }
  };

  const handleItemClick = (item: AppNotification) => {
    void markAsRead(item.id);
    if (item.action_view) {
      navigateFromActionView(item.action_view);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      {/* Circular Discreet Bell Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notificações (${unreadCount} não ${unreadCount === 1 ? 'lida' : 'lidas'})`
            : 'Notificações'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Centro de Notificações"
        className={`relative flex h-9 w-9 items-center justify-center rounded-full md:rounded-xl border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          open
            ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
            : 'border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
        }`}
      >
        <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold font-mono leading-none tabular-nums ring-2 ring-[var(--bg)] ${
              hasUnreadWarning
                ? 'bg-[#F9D354] text-[#0A0A0E]'
                : 'bg-[var(--accent)] text-[var(--primary-foreground)]'
            }`}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Obsidian Dark Popover / Drawer */}
      {open && (
        <div
          role="dialog"
          aria-label="Centro de Notificações"
          className="fixed lg:absolute right-3 md:right-6 lg:right-0 top-[calc(env(safe-area-inset-top,0px)+60px)] md:top-[calc(env(safe-area-inset-top,0px)+68px)] lg:top-full lg:mt-2 z-50 w-[min(320px,calc(100vw-1.5rem))] sm:w-[360px] bg-[#111116] text-white border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-fade-in"
        >
          {/* Header */}
          <div className="px-4 pt-3.5 pb-3 border-b border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold tracking-tight text-white">
                  Notificações
                </h2>
                {unreadCount > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      hasUnreadWarning
                        ? 'bg-[#F9D354]/20 text-[#F9D354]'
                        : 'bg-[#8057E3]/25 text-[#c4aefb]'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={unreadCount === 0}
                onClick={() => {
                  void markAllAsRead();
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5 text-[#8057E3] shrink-0" aria-hidden="true" />
                <span>Marcar todas como lidas</span>
              </button>
            </div>

            {/* Quick Filters: Todas | Não lidas */}
            <div
              role="tablist"
              aria-label="Filtrar notificações"
              className="grid grid-cols-2 gap-1 rounded-lg bg-[#0A0A0E] p-1 border border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                onClick={() => setFilter('all')}
                className={`h-7 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filter === 'all'
                    ? 'bg-[#1D1D28] text-white ring-1 ring-white/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Todas ({notifications.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'unread'}
                onClick={() => setFilter('unread')}
                className={`h-7 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filter === 'unread'
                    ? 'bg-[#1D1D28] text-white ring-1 ring-white/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Não lidas ({unreadCount})
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[340px] overflow-y-auto divide-y divide-white/[0.06]">
            {filteredList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-500 mb-2.5">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="text-xs font-medium text-zinc-300">Tudo em dia por aqui.</p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  {filter === 'unread'
                    ? 'Nenhuma notificação pendente de leitura.'
                    : 'Seus alertas de eventos, capacidade e rotinas aparecerão aqui.'}
                </p>
              </div>
            ) : (
              filteredList.map((item) => {
                const style = getTypeStyle(item.type);
                const Icon = style.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      item.read
                        ? 'bg-transparent hover:bg-white/[0.03]'
                        : 'bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${style.bgClass}`}
                    >
                      <Icon className={`h-4 w-4 ${style.colorClass}`} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            item.read ? 'font-medium text-zinc-300' : 'font-semibold text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.read && (
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              item.type === 'warning'
                                ? 'bg-[#F9D354]'
                                : item.type === 'success'
                                  ? 'bg-[#8FD84A]'
                                  : 'bg-[#8057E3]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">
                        {item.message}
                      </p>
                      <p className="text-[10px] text-zinc-500 tabular-nums pt-0.5">
                        {formatRelativeTimePT(item.created_at)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-white/[0.08] bg-[#0D0D12]">
            <span className="text-[10px] text-zinc-500">
              Clique em um item para abrir
            </span>
            <button
              type="button"
              disabled={readCount === 0}
              onClick={() => {
                void clearReadNotifications();
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Limpar lidas</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
