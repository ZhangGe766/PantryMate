import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session as SbSession } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setTokenProvider } from './api';
import { friendlyAuthError } from './authErrors';
import { supabase } from './supabase';

/**
 * Session handling (F1).
 *
 * - supabaseAuth (used when EXPO_PUBLIC_SUPABASE_* are set): real accounts via Supabase Auth.
 *   supabase-js stores the session in AsyncStorage and refreshes the access token; we pass
 *   the current access token to our API, which verifies it (apps/api/src/auth/supabaseVerifier.ts).
 * - devAuth (no Supabase config): DEVELOPMENT SIGN-IN for offline UI work only. No password is
 *   checked or stored, and the UI says so. The API refuses dev tokens in production.
 */
export interface Session {
  userId: string;
  email: string;
  token: string;
  mode: 'dev' | 'supabase';
}

/** Thrown by register() when Supabase requires the user to confirm their email first. */
export class EmailConfirmationRequired extends Error {
  constructor() {
    super('Account created. Open the confirmation link we emailed you, then log in.');
  }
}

export interface AuthAdapter {
  readonly mode: Session['mode'];
  /** Session saved on this device from last time, if any. */
  restore(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  register(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  /** Called when the session changes outside our calls (token refresh, expiry). */
  subscribe?(onChange: (s: Session | null) => void): () => void;
}

/* ---------- development sign-in ---------- */

const DEV_SESSION_KEY = 'pm.session.v1';

function devUserId(email: string): string {
  // deterministic, readable id so the same email maps to the same dev account
  return 'dev_' + email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 40);
}

export const devAuth: AuthAdapter = {
  mode: 'dev',
  async restore() {
    const raw = await AsyncStorage.getItem(DEV_SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  },
  async signIn(email) {
    const userId = devUserId(email);
    const s: Session = { userId, email: email.trim().toLowerCase(), token: `dev.${userId}`, mode: 'dev' };
    await AsyncStorage.setItem(DEV_SESSION_KEY, JSON.stringify(s));
    return s;
  },
  async register(email, password) {
    return devAuth.signIn(email, password);
  },
  async signOut() {
    await AsyncStorage.removeItem(DEV_SESSION_KEY);
  },
};

/* ---------- Supabase Auth ---------- */

function fromSupabase(s: SbSession | null): Session | null {
  if (!s) return null;
  return { userId: s.user.id, email: s.user.email ?? '', token: s.access_token, mode: 'supabase' };
}

export function supabaseAuth(): AuthAdapter {
  const sb = supabase!;
  return {
    mode: 'supabase',
    async restore() {
      const { data } = await sb.auth.getSession();
      return fromSupabase(data.session);
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(friendlyAuthError(error.message));
      return fromSupabase(data.session)!;
    },
    async register(email, password) {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
      if (error) throw new Error(friendlyAuthError(error.message));
      if (!data.session) throw new EmailConfirmationRequired();
      return fromSupabase(data.session)!;
    },
    async signOut() {
      await sb.auth.signOut();
    },
    subscribe(onChange) {
      const { data } = sb.auth.onAuthStateChange((_event, s) => onChange(fromSupabase(s)));
      return () => data.subscription.unsubscribe();
    },
  };
}

export const defaultAdapter: AuthAdapter = supabase ? supabaseAuth() : devAuth;

/* ---------- React context ---------- */

interface AuthState {
  session: Session | null;
  loading: boolean;
  adapter: AuthAdapter;
  signIn(email: string, password: string): Promise<void>;
  register(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children, adapter = defaultAdapter }: { children: ReactNode; adapter?: AuthAdapter }) {
  const [session, setSessionState] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // The API reads the token through a ref, so a refreshed token is used immediately.
  const current = useRef<Session | null>(null);

  const setSession = useCallback((s: Session | null) => {
    current.current = s;
    setSessionState(s);
  }, []);

  useEffect(() => {
    setTokenProvider(() => current.current?.token ?? null);
    adapter
      .restore()
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
    return adapter.subscribe?.(setSession);
  }, [adapter, setSession]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      loading,
      adapter,
      signIn: async (e, p) => setSession(await adapter.signIn(e, p)),
      register: async (e, p) => setSession(await adapter.register(e, p)),
      signOut: async () => {
        await adapter.signOut();
        setSession(null);
      },
    }),
    [session, loading, adapter, setSession],
  );
  // Do not mount screens until the stored session is restored, so no request goes out without a token.
  return <Ctx.Provider value={value}>{loading ? null : children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
