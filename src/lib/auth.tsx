import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useUser, useClerk } from '@clerk/clerk-react';
import type { UserProfile } from '../types';
import { useDB } from './useDB';
import {
  GUEST_USER_ID,
  authenticateLocal,
  clearLocalSession,
  createLocalAccount,
  ensureExternalProfile,
  ensureGuestProfile,
  getLocalSession,
  recoverLocal,
  setLocalSession,
} from './db';

export type AuthMode = 'local' | 'clerk';

export interface AuthResult {
  ok: boolean;
  error?: string;
  recoveryCode?: string;
}

export interface AuthContextValue {
  mode: AuthMode;
  status: 'loading' | 'authenticated' | 'anonymous';
  user: UserProfile | null;
  /** True while the app runs on the built-in guest profile (nobody signed in). */
  isGuest: boolean;
  signInLocal: (identifier: string, password: string) => Promise<AuthResult>;
  signUpLocal: (input: { email: string; username: string; password: string }) => Promise<AuthResult>;
  recoverLocal: (identifier: string, recoveryCode: string, newPassword: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

export const clerkPublishableKey = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) as string | undefined;
export const isClerkConfigured = Boolean(clerkPublishableKey);

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
}

/** Local auth. Signed-out users use the guest profile so the app opens without a sign-in wall. */
export function LocalAuthProvider({ children }: { children: ReactNode }) {
  const db = useDB();
  const [sessionId, setSessionId] = useState<string | null>(() => getLocalSession() ?? ensureGuestProfile());

  useEffect(() => {
    const sync = () => setSessionId(getLocalSession() ?? ensureGuestProfile());
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const user = useMemo(() => db.users.find((u) => u.id === sessionId) ?? db.users.find((u) => u.id === GUEST_USER_ID) ?? null, [db.users, sessionId]);

  const signInLocal = useCallback(async (identifier: string, password: string) => {
    const res = await authenticateLocal(identifier, password);
    if (res.ok) setSessionId(res.userId);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  }, []);

  const signUpLocal = useCallback(async (input: { email: string; username: string; password: string }) => {
    const res = await createLocalAccount(input);
    if (res.ok) {
      setSessionId(res.userId);
      return { ok: true, recoveryCode: res.recoveryCode };
    }
    return { ok: false, error: res.error };
  }, []);

  const recover = useCallback(async (identifier: string, recoveryCode: string, newPassword: string) => {
    const res = await recoverLocal(identifier, recoveryCode, newPassword);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  }, []);

  const signOut = useCallback(async () => {
    clearLocalSession();
    setSessionId(ensureGuestProfile());
  }, []);

  const isGuest = user?.id === GUEST_USER_ID;

  const value = useMemo<AuthContextValue>(
    () => ({
      mode: 'local',
      status: user ? 'authenticated' : 'anonymous',
      user,
      isGuest,
      signInLocal,
      signUpLocal,
      recoverLocal: recover,
      signOut,
    }),
    [user, isGuest, signInLocal, signUpLocal, recover, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Clerk-backed auth. Clerk's user id becomes the profile id, which maps directly
 * to the Supabase RLS identity (`auth.jwt() ->> 'sub'`). Signed-out visitors use
 * the guest profile, so the app works without a sign-in wall; sign-in lives in Profile.
 */
export function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const { user: clerkUser, isLoaded } = useUser();
  const clerk = useClerk();
  const db = useDB();
  const [guestId] = useState(() => ensureGuestProfile());

  useEffect(() => {
    if (!clerkUser) return;
    const email = clerkUser.primaryEmailAddress?.emailAddress ?? '';
    const username = clerkUser.username ?? clerkUser.firstName ?? email.split('@')[0] ?? 'player';
    ensureExternalProfile({
      id: clerkUser.id,
      email,
      username,
      displayName: clerkUser.fullName ?? username,
      avatarUrl: clerkUser.imageUrl ?? null,
    });
  }, [clerkUser?.id]);

  const guest = useMemo(() => db.users.find((u) => u.id === guestId) ?? null, [db.users, guestId]);
  const user = useMemo(
    () => (clerkUser ? db.users.find((u) => u.id === clerkUser.id) ?? null : guest),
    [clerkUser, db.users, guest],
  );

  const notAvailable = useCallback(async () => ({ ok: false, error: 'Sign in with the Clerk panel on this page.' }), []);
  const signOut = useCallback(async () => {
    await clerk.signOut();
  }, [clerk]);

  const status: AuthContextValue['status'] = !isLoaded ? 'loading' : clerkUser ? (user ? 'authenticated' : 'loading') : guest ? 'authenticated' : 'loading';

  const value = useMemo<AuthContextValue>(
    () => ({
      mode: 'clerk',
      status,
      user,
      isGuest: !clerkUser,
      signInLocal: notAvailable,
      signUpLocal: notAvailable,
      recoverLocal: notAvailable,
      signOut,
    }),
    [status, user, clerkUser, notAvailable, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
