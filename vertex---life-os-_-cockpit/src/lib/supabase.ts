import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function stripSurroundingQuotes(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function sanitizeSupabaseUrl(raw: unknown): string {
  const cleaned = stripSurroundingQuotes(raw);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    // Keep only the canonical project origin (removes trailing slashes or accidental subpaths)
    return parsed.origin;
  } catch {
    return '';
  }
}

const supabaseUrl = sanitizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = stripSurroundingQuotes(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const isSupabaseConfigured: boolean =
  supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    })
  : null;
