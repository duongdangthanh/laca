import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { DEMO_KEY, getOwnMember, isMock, loginAccount, logoutAccount, registerAccount } from './api';
import type { Member } from './types';

interface AuthState {
  me: Member | null;
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  signIn: (phone: string, password: string) => Promise<void>;
  signUp: (phone: string, password: string, fullName: string) => Promise<void>;
  signInDemo: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const loadProfile = useCallback(async () => {
    const version = ++request.current;
    try {
      const member = await getOwnMember();
      if (version !== request.current) return;
      setMe(member);
      setError(null);
    } catch (cause) {
      if (version === request.current) setError((cause as Error).message);
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
    return () => { request.current++; };
  }, [loadProfile]);

  const value: AuthState = {
    me, loading, error,
    refreshProfile: loadProfile,
    async signIn(phone, password) {
      await loginAccount(phone, password);
      await loadProfile();
    },
    async signUp(phone, password, fullName) {
      await registerAccount(phone, password, fullName);
      await loadProfile();
    },
    async signInDemo(id) {
      if (!isMock) return;
      localStorage.setItem(DEMO_KEY, id);
      await loadProfile();
    },
    async signOut() {
      if (isMock) localStorage.removeItem(DEMO_KEY);
      else await logoutAccount();
      request.current++;
      setMe(null);
      setError(null);
      setLoading(false);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useAuth must be inside <AuthProvider>');
  return value;
}
