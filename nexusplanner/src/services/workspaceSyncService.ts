import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PlannerState } from '../types/planner';
import { plannerRepository } from './storageService';

export type WorkspaceSyncStatus = 'local' | 'loading' | 'saving' | 'synced' | 'error';

export interface RemoteWorkspaceRecord {
  state: PlannerState;
  updatedAt: string;
}

/**
 * Fetches the authenticated user's persisted workspace snapshot from `public.user_workspaces`.
 * Validates and migrates the JSON payload using the same repository sanitizer used by backups.
 */
export async function fetchRemoteWorkspace(
  userId: string
): Promise<{ ok: boolean; record?: RemoteWorkspaceRecord | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { ok: false, error: 'Supabase não configurado.' };
  }

  try {
    const { data, error } = await supabase
      .from('user_workspaces')
      .select('workspace_data, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return { ok: false, error: error.message };
    }

    if (!data || !data.workspace_data) {
      return { ok: true, record: null };
    }

    const rawJson =
      typeof data.workspace_data === 'string'
        ? data.workspace_data
        : JSON.stringify(data.workspace_data);

    const parsedState = plannerRepository.parseImportedJson(rawJson);
    const remoteUpdatedAt =
      typeof data.updated_at === 'string'
        ? data.updated_at
        : parsedState.updatedAt || new Date().toISOString();

    return {
      ok: true,
      record: {
        state: {
          ...parsedState,
          updatedAt: remoteUpdatedAt,
        },
        updatedAt: remoteUpdatedAt,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha ao carregar workspace da nuvem.',
    };
  }
}

/**
 * Upserts the user's current PlannerState into `public.user_workspaces` (keyed by `user_id`).
 */
export async function upsertRemoteWorkspace(
  userId: string,
  state: PlannerState
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { ok: false, error: 'Supabase não configurado.' };
  }

  const nowIso = new Date().toISOString();
  const payload: PlannerState = {
    ...state,
    version: 8,
    updatedAt: nowIso,
  };

  try {
    const { error } = await supabase.from('user_workspaces').upsert(
      {
        user_id: userId,
        workspace_data: payload,
        schema_version: 8,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true, updatedAt: nowIso };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha ao sincronizar workspace na nuvem.',
    };
  }
}
