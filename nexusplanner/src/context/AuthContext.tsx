import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AuthSession,
  loadLocalAuthSession,
  mapSupabaseSession,
  signOutEverywhere,
} from '../services/authService';

interface AuthContextValue {
  session: AuthSession | null;
  authLoading: boolean;
  isCloudAuthenticated: boolean;
  setSession: (session: AuthSession) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSessionState] = useState<AuthSession | null>(() => loadLocalAuthSession());
  const [authLoading, setAuthLoading] = useState<boolean>(() => isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    // 1. Hydrate existing Supabase session (including post-OAuth redirects)
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) {
          setSessionState(mapSupabaseSession(data.session));
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    // 2. Listen for real-time Supabase auth state transitions
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, sbSession) => {
      if (!active) return;
      if (sbSession) {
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
  }, []);

  const setSession = useCallback((nextSession: AuthSession) => {
    setSessionState(nextSession);
  }, []);

  const signOut = useCallback(() => {
    void signOutEverywhere();
    setSessionState(null);
  }, []);

  const isCloudAuthenticated = Boolean(
    isSupabaseConfigured && session?.authenticated && session.mode === 'supabase' && session.userId
  );

  return (
    <AuthContext.Provider
      value={{ session, authLoading, isCloudAuthenticated, setSession, signOut }}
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
