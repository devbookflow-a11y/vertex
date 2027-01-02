import type { Session as SupabaseSession } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const AUTH_SESSION_STORAGE_KEY = 'vertex_auth_session_v1';
export const LAST_ACTIVE_AT_STORAGE_KEY = 'vertex_last_active_at';
export const SESSION_INACTIVITY_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_EXPIRED_NOTICE = 'Sua sessão expirou após 7 dias de inatividade.';
const LOCAL_ACCOUNTS_STORAGE_KEY = 'vertex_local_accounts_v1';

export type AuthProviderMode = 'local' | 'email' | 'supabase';

export interface AuthSession {
  authenticated: boolean;
  mode: AuthProviderMode;
  userId?: string;
  email?: string;
  name?: string;
  signedInAt: string;
}

interface LocalAccountRecord {
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthActionResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
  requiresCloudConfig?: boolean;
  info?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_REGEX.test(normalizeEmail(raw));
}

export function mapSupabaseSession(sbSession: SupabaseSession): AuthSession {
  const metadata = (sbSession.user.user_metadata ?? {}) as {
    full_name?: string;
    name?: string;
  };
  return {
    authenticated: true,
    mode: 'supabase',
    userId: sbSession.user.id,
    email: sbSession.user.email ?? undefined,
    name: metadata.full_name || metadata.name || undefined,
    signedInAt: new Date().toISOString(),
  };
}

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return 'E-mail ou senha inválidos. Verifique suas credenciais e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme o link enviado ao seu e-mail antes de acessar o workspace.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Este e-mail já está cadastrado. Alterne para a aba "Entrar".';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('rate limit')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return message;
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}_${Math.random().toString(16).slice(2)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16)}`;
}

function loadLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalAccountRecord =>
        Boolean(item) &&
        typeof item.email === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.passwordHash === 'string'
    );
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccountRecord[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || parsed.authenticated !== true) return null;
    if (parsed.mode === 'supabase') {
      // Supabase sessions are hydrated live from supabase.auth.getSession()
      return null;
    }
    const mode: AuthProviderMode = parsed.mode === 'email' ? 'email' : 'local';
    return {
      authenticated: true,
      mode,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      name: typeof parsed.name === 'string' ? parsed.name : undefined,
      signedInAt:
        typeof parsed.signedInAt === 'string' ? parsed.signedInAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveLocalAuthSession(session: AuthSession): AuthSession {
  if (session.mode === 'supabase') {
    // Do not persist Supabase tokens into custom localStorage; SDK manages its own session
    return session;
  }
  try {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
  return session;
}

export function getLastActiveAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_ACTIVE_AT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function touchLastActiveAt(now: number = Date.now()): void {
  try {
    localStorage.setItem(LAST_ACTIVE_AT_STORAGE_KEY, String(now));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLastActiveAt(): void {
  try {
    localStorage.removeItem(LAST_ACTIVE_AT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function isSessionInactiveExpired(now: number = Date.now()): boolean {
  const lastActive = getLastActiveAt();
  if (lastActive === null) return false;
  return now - lastActive > SESSION_INACTIVITY_LIMIT_MS;
}

export function clearLocalAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function signOutEverywhere(): Promise<void> {
  clearLocalAuthSession();
  clearLastActiveAt();
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore network errors during sign-out
    }
  }
}

export function enterLocalMode(): AuthSession {
  const session: AuthSession = {
    authenticated: true,
    mode: 'local',
    signedInAt: new Date().toISOString(),
  };
  touchLastActiveAt();
  return saveLocalAuthSession(session);
}

export async function signInWithEmail(
  rawEmail: string,
  password: string
): Promise<AuthActionResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (!password || password.length < 1) {
    return { ok: false, error: 'Informe sua senha para continuar.' };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { ok: false, error: mapSupabaseAuthError(error.message) };
      }

      if (data.session) {
        clearLocalAuthSession();
        touchLastActiveAt();
        return { ok: true, session: mapSupabaseSession(data.session) };
      }

      return {
        ok: false,
        error: 'Sessão não retornada pelo Supabase. Verifique se seu e-mail foi confirmado.',
      };
    } catch {
      return {
        ok: false,
        error:
          'Não foi possível contatar o servidor de autenticação agora. Você pode entrar pelo Modo Local.',
      };
    }
  }

  // Local-First fallback when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set
  const accounts = loadLocalAccounts();
  const match = accounts.find((acc) => acc.email === email);
  if (!match) {
    return {
      ok: false,
      error:
        'Nenhuma conta local encontrada para este e-mail. Crie uma conta ou acesse em Modo Local.',
    };
  }

  const computedHash = await hashPassword(password, match.salt);
  if (computedHash !== match.passwordHash) {
    return {
      ok: false,
      error: 'E-mail ou senha incorretos. Verifique e tente novamente.',
    };
  }

  const session = saveLocalAuthSession({
    authenticated: true,
    mode: 'email',
    email,
    signedInAt: new Date().toISOString(),
  });
  touchLastActiveAt();
  return { ok: true, session };
}

export async function signUpWithEmail(
  rawEmail: string,
  password: string
): Promise<AuthActionResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'A senha deve ter pelo menos 6 caracteres.' };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });

      if (error) {
        return { ok: false, error: mapSupabaseAuthError(error.message) };
      }

      if (data.session) {
        clearLocalAuthSession();
        touchLastActiveAt();
        return { ok: true, session: mapSupabaseSession(data.session) };
      }

      return {
        ok: false,
        info: 'Conta criada! Confirme o link enviado ao seu e-mail para acessar seu workspace sincronizado.',
      };
    } catch {
      return {
        ok: false,
        error:
          'Falha de conexão com o Supabase. Você pode tentar novamente ou entrar em Modo Local.',
      };
    }
  }

  // Local-First account creation (salted SHA-256 hash)
  const accounts = loadLocalAccounts();
  if (accounts.some((acc) => acc.email === email)) {
    return {
      ok: false,
      error: 'Este e-mail já está cadastrado neste dispositivo. Alterne para a aba "Entrar".',
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  saveLocalAccounts([
    ...accounts,
    {
      email,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    },
  ]);

  const session = saveLocalAuthSession({
    authenticated: true,
    mode: 'email',
    email,
    signedInAt: new Date().toISOString(),
  });
  touchLastActiveAt();
  return { ok: true, session };
}

export async function requestPasswordRecovery(rawEmail: string): Promise<AuthActionResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Informe o e-mail cadastrado para recuperar o acesso.' };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      if (error) {
        return { ok: false, error: mapSupabaseAuthError(error.message) };
      }
      return {
        ok: true,
        info: 'Se o e-mail existir, enviamos um link de redefinição para sua caixa de entrada.',
      };
    } catch {
      return {
        ok: false,
        error: 'Sem conexão com o servidor agora. Tente novamente mais tarde.',
      };
    }
  }

  const accounts = loadLocalAccounts();
  const exists = accounts.some((acc) => acc.email === email);
  if (!exists) {
    return {
      ok: false,
      error: 'Nenhuma conta local encontrada com este e-mail neste dispositivo.',
    };
  }

  return {
    ok: true,
    info: 'Conta local identificada. Defina uma nova senha abaixo — seus dados do workspace permanecem intactos.',
  };
}

export async function resetLocalAccountPassword(
  rawEmail: string,
  newPassword: string
): Promise<AuthActionResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Informe um e-mail válido.' };
  }
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, error: 'A nova senha deve ter pelo menos 6 caracteres.' };
  }

  const accounts = loadLocalAccounts();
  const idx = accounts.findIndex((acc) => acc.email === email);
  if (idx === -1) {
    return { ok: false, error: 'Conta local não encontrada para este e-mail.' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  const updated = [...accounts];
  updated[idx] = { ...updated[idx], salt, passwordHash };
  saveLocalAccounts(updated);

  const session = saveLocalAuthSession({
    authenticated: true,
    mode: 'email',
    email,
    signedInAt: new Date().toISOString(),
  });
  touchLastActiveAt();
  return { ok: true, session };
}

export async function initiateGoogleSignIn(): Promise<AuthActionResult> {
  if (isSupabaseConfigured && supabase) {
    try {
      touchLastActiveAt();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (error) {
        return { ok: false, error: mapSupabaseAuthError(error.message) };
      }
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Não foi possível iniciar o login com Google agora. Tente novamente ou use o Modo Local.',
      };
    }
  }

  return {
    ok: false,
    requiresCloudConfig: true,
    info: 'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para habilitar o login com Google. Você pode entrar agora mesmo em Modo Local.',
  };
}
