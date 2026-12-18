import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setTokenProvider } from './api';

/**
 * Session handling (F1).
 *
 * Real account security (Supabase Auth sign-up/login, JWT, refresh) is delivered by the
 * security owner and will replace `devAuth` below behind the same AuthAdapter interface.
 * Until then the app runs in DEVELOPMENT SIGN-IN mode: no password is checked or stored,
 * and the UI says so. Do not use this mode with real user data.
 */
export interface Session {
  userId: string;
  email: string;
  token: string;
  mode: 'dev' | 'supabase';
}

export interface AuthAdapter {
  readonly mode: Session['mode'];
  signIn(email: string, password: string): Promise<Session>;
  register(email: string, password: string): Promise<Session>;
  signOut(session: Session): Promise<void>;
}

function devUserId(email: string): string {
  // deterministic, readable id so the same email maps to the same dev account
  return 'dev_' + email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 40);
}

export const devAuth: AuthAdapter = {
  mode: 'dev',
  async signIn(email) {
    const userId = devUserId(email);
    return { userId, email: email.trim().toLowerCase(), token: `dev.${userId}`, mode: 'dev' };
  },
  async register(email, password) {
    return devAuth.signIn(email, password);
  },
  async signOut() {},
};

const SESSION_KEY = 'pm.session.v1';

interface AuthState {
  session: Session | null;
  loading: boolean;
  adapter: AuthAdapter;
  signIn(email: string, password: string): Promise<void>;
  register(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children, adapter = devAuth }: { children: ReactNode; adapter?: AuthAdapter }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTokenProvider(() => session?.token ?? null);
  }, [session]);

  useEffect(() => {
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        if (!raw) return;
        const s = JSON.parse(raw) as Session;
        setTokenProvider(() => s.token); // set before any screen can fire a request
        setSession(s);
      })
      .finally(() => setLoading(false));
  }, []);

  const persist = useCallback(async (s: Session | null) => {
    setTokenProvider(() => s?.token ?? null);
    setSession(s);
    if (s) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else await AsyncStorage.removeItem(SESSION_KEY);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      loading,
      adapter,
      signIn: async (e, p) => persist(await adapter.signIn(e, p)),
      register: async (e, p) => persist(await adapter.register(e, p)),
      signOut: async () => {
        if (session) await adapter.signOut(session);
        await persist(null);
      },
    }),
    [session, loading, adapter, persist],
  );
  // Do not mount screens until the stored session is restored, so no request goes out without a token.
  return <Ctx.Provider value={value}>{loading ? null : children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
