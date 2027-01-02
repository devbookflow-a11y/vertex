import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AuthSession,
  SESSION_EXPIRED_NOTICE,
  clearLastActiveAt,
  clearLocalAuthSession,
  isSessionInactiveExpired,
  loadLocalAuthSession,
  mapSupabaseSession,
  signOutEverywhere,
  touchLastActiveAt,
} from '../services/authService';

interface AuthContextValue {
  session: AuthSession | null;
  authLoading: boolean;
  isCloudAuthenticated: boolean;
  sessionExpiredNotice: string | null;
  clearSessionExpiredNotice: () => void;
  setSession: (session: AuthSession) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const expiringRef = useRef(false);

  const expireInactiveSession = useCallback(async () => {
    if (expiringRef.current) return;
    expiringRef.current = true;
    try {
      await signOutEverywhere();
      setSessionState(null);
      setSessionExpiredNotice(SESSION_EXPIRED_NOTICE);
    } finally {
      expiringRef.current = false;
    }
  }, []);

  useEffect(() => {
    let active = true;

    const hydrateLocalFallback = () => {
      const localSession = loadLocalAuthSession();
      if (!localSession) {
        if (active) setSessionState(null);
        return;
      }

      if (isSessionInactiveExpired()) {
        clearLocalAuthSession();
        clearLastActiveAt();
        if (active) {
          setSessionState(null);
          setSessionExpiredNotice(SESSION_EXPIRED_NOTICE);
        }
        return;
      }

      // Within 7 days (or pre-update logged-in user without timestamp yet): keep session and refresh timestamp
      touchLastActiveAt();
      if (active) setSessionState(localSession);
    };

    if (!isSupabaseConfigured || !supabase) {
      hydrateLocalFallback();
      setAuthLoading(false);
      return;
    }

    // 1. Hydrate existing Supabase session (including persisted browser/PWA sessions & OAuth redirects)
    void supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;

        if (data.session) {
          if (isSessionInactiveExpired()) {
            await expireInactiveSession();
            return;
          }
          touchLastActiveAt();
          setSessionExpiredNotice(null);
          setSessionState(mapSupabaseSession(data.session));
          return;
        }

        // Fall back to explicit Local-First session if user chose local mode
        hydrateLocalFallback();
      })
      .catch(() => {
        if (!active) return;
        hydrateLocalFallback();
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    // 2. Listen for real-time Supabase auth state transitions
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (!active) return;

      if (sbSession) {
        if (event !== 'SIGNED_IN' && isSessionInactiveExpired()) {
          void expireInactiveSession();
          return;
        }
        touchLastActiveAt();
        setSessionExpiredNotice(null);
        setSessionState(mapSupabaseSession(sbSession));
      } else {
        // Keep Local-First session if user explicitly chose local mode
        setSessionState((prev) => (prev?.mode === 'supabase' ? null : prev));
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [expireInactiveSession]);

  // 3. Keep vertex_last_active_at fresh whenever the user returns to the app (or expire if > 7 days elapsed)
  useEffect(() => {
    if (!session?.authenticated) return;

    const handleAppReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (isSessionInactiveExpired()) {
        void expireInactiveSession();
        return;
      }
      touchLastActiveAt();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleAppReturn();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleAppReturn);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleAppReturn);
    };
  }, [session?.authenticated, expireInactiveSession]);

  const setSession = useCallback((nextSession: AuthSession) => {
    touchLastActiveAt();
    setSessionExpiredNotice(null);
    setSessionState(nextSession);
  }, []);

  const signOut = useCallback(() => {
    void signOutEverywhere();
    setSessionExpiredNotice(null);
    setSessionState(null);
  }, []);

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(null);
  }, []);

  const isCloudAuthenticated = Boolean(
    isSupabaseConfigured && session?.authenticated && session.mode === 'supabase' && session.userId
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        authLoading,
        isCloudAuthenticated,
        sessionExpiredNotice,
        clearSessionExpiredNotice,
        setSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
