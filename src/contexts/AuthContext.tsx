import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile } from '../types';
import {
  isAuthorizedOwnerEmail,
  isSupabaseConfigured,
  normalizePhone,
  phoneToSyntheticEmail,
  pinToAuthPassword,
  supabase,
} from '../lib/supabase';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error: string | null; needsConfirm?: boolean }>;
  signInWorkerWithPin: (phone: string, pin: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (authUser: User | null) => {
    if (!authUser || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, role, labor_id, created_at')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!error && data) {
      // Guarantee authorized owner emails always reflect 'owner' client-side too
      if (isAuthorizedOwnerEmail(authUser.email) && data.role !== 'owner') {
        const { data: updated } = await supabase
          .from('profiles')
          .update({ role: 'owner', labor_id: null })
          .eq('id', authUser.id)
          .select('id, role, labor_id, created_at')
          .maybeSingle();
        setProfile((updated as Profile | null) ?? { ...(data as Profile), role: 'owner', labor_id: null });
        return;
      }
      setProfile(data as Profile);
      return;
    }

    // Fallback if profile row hasn't been created yet (e.g. trigger wasn't run before first login)
    if (isAuthorizedOwnerEmail(authUser.email)) {
      setProfile({
        id: authUser.id,
        role: 'owner',
        labor_id: null,
        created_at: new Date().toISOString(),
      });
    } else {
      setProfile({
        id: authUser.id,
        role: 'worker',
        labor_id: null,
        created_at: new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadProfile(data.session?.user ?? null);
      if (active) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      // Defer DB fetch to avoid deadlocking Supabase auth event callback
      setTimeout(() => {
        if (active) {
          void loadProfile(newSession?.user ?? null);
        }
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(user);
  }, [loadProfile, user]);

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    return { error: error ? error.message : null };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    return { error: error ? error.message : null };
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) return { error: error.message };
    return { error: null, needsConfirm: !data.session };
  };

  const signInWorkerWithPin = async (phone: string, pin: string) => {
    const cleanPhone = normalizePhone(phone);
    const email = phoneToSyntheticEmail(cleanPhone);
    const password = pinToAuthPassword(pin);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInWorkerWithPin,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
