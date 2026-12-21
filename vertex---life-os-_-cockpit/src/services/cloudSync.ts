/**
 * Isolated Cloud Sync Readiness Service (Supabase Sync Ready + Activity Ping).
 *
 * The application runs 100% in Local-First mode by default (zero external credentials required).
 * When the user optionally saves a Supabase Project URL + public Anon Key locally, this layer
 * provides configuration storage, a lightweight keep-alive ping to prevent the 7-day free-tier
 * Supabase project pause, and a ready-to-run SQL DDL snippet for the `nexus_snapshots` table.
 */

export const CLOUD_SYNC_CONFIG_KEY = 'nexusplanner_cloud_sync_v1';

export interface CloudSyncConfig {
  enabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  lastPingAt?: string;
  lastPingStatus?: 'ok' | 'error';
  lastPingMessage?: string;
}

export type CloudSyncStatus = 'local_only' | 'cloud_connected';

export const DEFAULT_CLOUD_SYNC_CONFIG: CloudSyncConfig = {
  enabled: false,
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export const SUPABASE_SYNC_SQL = `-- Vertex (Life OS) · Schema Completo Supabase (user_workspaces + notifications + RLS)
-- Execute no SQL Editor do seu projeto Supabase.

create extension if not exists pgcrypto;

-- 1. Função de atualização automática de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabela principal de workspaces (Sync Local-First)
create table if not exists public.user_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  workspace_data jsonb not null default '{}'::jsonb,
  schema_version integer not null default 8,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_workspaces_user_updated
  on public.user_workspaces (user_id, updated_at desc);

drop trigger if exists trg_user_workspaces_updated_at on public.user_workspaces;
create trigger trg_user_workspaces_updated_at
  before update on public.user_workspaces
  for each row
  execute function public.set_updated_at();

-- 3. Tabela de Notificações do Vertex
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'info' check (type in ('info', 'warning', 'success', 'reminder')),
  title text not null,
  message text not null,
  read boolean not null default false,
  action_view text,
  dedupe_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id, read)
  where read = false;

create unique index if not exists idx_notifications_user_dedupe
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

drop trigger if exists trg_notifications_updated_at on public.notifications;
create trigger trg_notifications_updated_at
  before update on public.notifications
  for each row
  execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
alter table public.user_workspaces enable row level security;
alter table public.notifications enable row level security;

-- Políticas de user_workspaces
drop policy if exists "user_workspaces_select_own" on public.user_workspaces;
create policy "user_workspaces_select_own"
  on public.user_workspaces for select
  using (auth.uid() = user_id);

drop policy if exists "user_workspaces_insert_own" on public.user_workspaces;
create policy "user_workspaces_insert_own"
  on public.user_workspaces for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_workspaces_update_own" on public.user_workspaces;
create policy "user_workspaces_update_own"
  on public.user_workspaces for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_workspaces_delete_own" on public.user_workspaces;
create policy "user_workspaces_delete_own"
  on public.user_workspaces for delete
  using (auth.uid() = user_id);

-- Políticas de notifications
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  using (auth.uid() = user_id);

drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
  on public.notifications for insert
  with check (auth.uid() = user_id);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  using (auth.uid() = user_id);`;

export function loadCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_SYNC_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_CLOUD_SYNC_CONFIG };
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      supabaseUrl: typeof parsed.supabaseUrl === 'string' ? parsed.supabaseUrl.trim() : '',
      supabaseAnonKey:
        typeof parsed.supabaseAnonKey === 'string' ? parsed.supabaseAnonKey.trim() : '',
      lastPingAt: typeof parsed.lastPingAt === 'string' ? parsed.lastPingAt : undefined,
      lastPingStatus:
        parsed.lastPingStatus === 'ok' || parsed.lastPingStatus === 'error'
          ? parsed.lastPingStatus
          : undefined,
      lastPingMessage:
        typeof parsed.lastPingMessage === 'string' ? parsed.lastPingMessage : undefined,
    };
  } catch {
    return { ...DEFAULT_CLOUD_SYNC_CONFIG };
  }
}

export function saveCloudSyncConfig(config: CloudSyncConfig): CloudSyncConfig {
  const sanitized: CloudSyncConfig = {
    enabled: Boolean(config.enabled),
    supabaseUrl: config.supabaseUrl.trim().replace(/\/+$/, ''),
    supabaseAnonKey: config.supabaseAnonKey.trim(),
    lastPingAt: config.lastPingAt,
    lastPingStatus: config.lastPingStatus,
    lastPingMessage: config.lastPingMessage,
  };
  try {
    localStorage.setItem(CLOUD_SYNC_CONFIG_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
  return sanitized;
}

export function clearCloudSyncConfig(): CloudSyncConfig {
  try {
    localStorage.removeItem(CLOUD_SYNC_CONFIG_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_CLOUD_SYNC_CONFIG };
}

export function isValidSupabaseUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getCloudSyncStatus(config: CloudSyncConfig): CloudSyncStatus {
  if (config.enabled && isValidSupabaseUrl(config.supabaseUrl) && config.supabaseAnonKey.length >= 20) {
    return 'cloud_connected';
  }
  return 'local_only';
}

/**
 * Activity Ping Utility (Supabase Keep-Alive).
 *
 * Equivalent lightweight PostgREST query to:
 *   SELECT id FROM profiles LIMIT 1; (or SELECT id FROM nexus_snapshots LIMIT 1;)
 *
 * Designed to be triggered once after user login or manually from Settings to register
 * database activity and prevent the 7-day inactivity pause on Supabase free-tier projects.
 * Falls back safely without ever affecting Local-First operation.
 */
export async function pingSupabaseActivity(
  config: CloudSyncConfig,
  tableName: 'nexus_snapshots' | 'profiles' = 'nexus_snapshots'
): Promise<{ ok: boolean; status?: number; message: string; pingedAt: string }> {
  const pingedAt = new Date().toISOString();

  if (!isValidSupabaseUrl(config.supabaseUrl) || !config.supabaseAnonKey.trim()) {
    return {
      ok: false,
      message: 'Informe uma Supabase URL (https://...) e a Anon Key pública antes de testar.',
      pingedAt,
    };
  }

  const baseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');
  // PostgREST equivalent of: SELECT id FROM <tableName> LIMIT 1
  const endpoint = `${baseUrl}/rest/v1/${tableName}?select=id&limit=1`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: config.supabaseAnonKey.trim(),
        Authorization: `Bearer ${config.supabaseAnonKey.trim()}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    window.clearTimeout(timeoutId);

    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        message: `Ping de atividade confirmado (${tableName} · HTTP ${response.status}).`,
        pingedAt,
      };
    }

    if (response.status === 404) {
      return {
        ok: true,
        status: response.status,
        message:
          'Projeto Supabase alcançável! Crie a tabela nexus_snapshots usando o Script SQL abaixo.',
        pingedAt,
      };
    }

    return {
      ok: false,
      status: response.status,
      message: `Resposta HTTP ${response.status} do Supabase. Verifique a URL e a Anon Key.`,
      pingedAt,
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      message: isAbort
        ? 'Tempo limite excedido ao contatar o Supabase. Modo Local-First segue ativo.'
        : 'Não foi possível conectar agora (offline ou URL indisponível). Modo Local-First segue ativo.',
      pingedAt,
    };
  }
}
