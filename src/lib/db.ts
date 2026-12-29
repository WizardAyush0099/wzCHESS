import type { DB, NotificationPrefs, Preferences, PlayerRatings, RatingEntry, UserProfile } from '../types';
import { uid } from './chess';

const DB_KEY = 'wzchess_db_v1';
const AUTH_KEY = 'wzchess_auth_v1';
const SESSION_KEY = 'wzchess_session_v1';

export interface LocalAccount {
  userId: string;
  email: string;
  username: string;
  passwordHash: string;
  recoveryHash: string;
}

export interface AuthFile {
  accounts: LocalAccount[];
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  inApp: true,
  email: false,
  friends: true,
  tournaments: true,
  messages: true,
  achievements: true,
  analysis: true,
};

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'dark',
  boardTheme: 'wz-green',
  pieceSet: 'cburnett',
  showCoordinates: true,
  showLegalMoves: true,
  soundEnabled: true,
  soundVolume: 0.6,
  animations: true,
  haptic: false,
  autoQueen: false,
  premoves: true,
  confirmResign: true,
  defaultTimeControl: '10+0',
  preferredColor: 'random',
  showEvalBar: true,
  analysisDepth: 14,
  multiPV: 3,
  autoReview: true,
  arrowColor: 'brand',
  fontSize: 'md',
  notifications: { ...DEFAULT_NOTIFICATION_PREFS },
};

/** New accounts start at 800 in every chess category, like a fresh chess.com account. */
export const START_RATING = 800;

function entry(rating: number = START_RATING): RatingEntry {
  return { rating, games: 0, peak: rating };
}

export function defaultRatings(): PlayerRatings {
  return {
    bullet: entry(),
    blitz: entry(),
    rapid: entry(),
    classical: entry(),
    daily: entry(),
    puzzle: entry(1200),
    variants: {},
    history: [],
  };
}

export function emptyDB(): DB {
  return {
    version: 1,
    users: [],
    wallets: {},
    preferences: {},
    ratings: {},
    games: [],
    reviews: {},
    highlights: [],
    mistakes: [],
    collections: [],
    savedAnalyses: [],
    customBots: [],
    puzzleAttempts: [],
    coachProgress: [],
    repertoires: [],
    friendships: [],
    challenges: [],
    notifications: [],
    messages: [],
    clubs: [],
    clubMembers: [],
    tournaments: [],
    tournamentPlayers: [],
    tournamentRounds: [],
    reports: [],
    blockedUsers: [],
    unlockedAchievements: [],
    adminAudit: [],
    activityLog: [],
  };
}

let cache: DB | null = null;
const listeners = new Set<() => void>();
let storageBound = false;

function readDB(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyDB();
    const parsed = JSON.parse(raw) as Partial<DB>;
    return { ...emptyDB(), ...parsed };
  } catch {
    return emptyDB();
  }
}

function bindStorage() {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY || e.key === SESSION_KEY || e.key === null) {
      cache = readDB();
      listeners.forEach((l) => l());
    }
  });
}

export function getDB(): DB {
  bindStorage();
  if (!cache) cache = readDB();
  return cache;
}

export function subscribeDB(listener: () => void): () => void {
  bindStorage();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function writeDB(next: DB) {
  cache = next;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(next));
  } catch (e) {
    console.warn('wzChess: could not save local data', e);
  }
  listeners.forEach((l) => l());
}

/** Apply a mutation to a cloned database and persist it. */
export function mutateDB(mutator: (draft: DB) => void): DB {
  const draft = structuredClone(getDB());
  mutator(draft);
  writeDB(draft);
  return draft;
}

export function reloadDBFromStorage() {
  cache = readDB();
  listeners.forEach((l) => l());
}

// ---------- Local auth (development fallback when Clerk is not configured) ----------

function getAuthFile(): AuthFile {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return { accounts: [] };
    return JSON.parse(raw) as AuthFile;
  } catch {
    return { accounts: [] };
  }
}

function saveAuthFile(file: AuthFile) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(file));
}

export async function hashText(text: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(`wzchess-local-v1:${text}`);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Non-cryptographic fallback for unusual environments.
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (h * 33) ^ text.charCodeAt(i);
  return `fallback-${(h >>> 0).toString(16)}`;
}

function makeRecoveryCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `WZ-${part()}-${part()}`;
}

export function makeProfile(input: {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
  avatarColor?: string;
}): UserProfile {
  return {
    id: input.id,
    email: input.email,
    username: input.username,
    displayName: input.displayName?.trim() || input.username,
    avatarUrl: input.avatarUrl ?? null,
    avatarColor: input.avatarColor ?? '#1f925d',
    coverUrl: null,
    bio: '',
    country: '',
    experience: 'new',
    playingStyle: 'balanced',
    isPublic: true,
    onboardingComplete: false,
    joinedAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    title: null,
    xp: 0,
  };
}

function ensureUserRecords(draft: DB, profile: UserProfile) {
  draft.users.push(profile);
  draft.preferences[profile.id] = structuredClone(DEFAULT_PREFERENCES);
  draft.ratings[profile.id] = defaultRatings();
}

export function uniqueUsername(db: DB, desired: string, ignoreUserId?: string): string {
  const base = desired.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16) || 'player';
  let candidate = base;
  let n = 1;
  const taken = new Set(db.users.filter((u) => u.id !== ignoreUserId).map((u) => u.username.toLowerCase()));
  while (taken.has(candidate)) {
    n += 1;
    candidate = `${base}${n}`;
  }
  return candidate;
}

export async function createLocalAccount(input: { email: string; username: string; password: string }): Promise<{ ok: true; userId: string; recoveryCode: string } | { ok: false; error: string }> {
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim().toLowerCase();
  const auth = getAuthFile();
  const db = getDB();
  if (auth.accounts.some((a) => a.email === email)) return { ok: false, error: 'An account with this email already exists. Sign in instead.' };
  if (db.users.some((u) => u.username.toLowerCase() === username)) return { ok: false, error: 'That username is already taken. Try another one.' };
  if (auth.accounts.some((a) => a.username.toLowerCase() === username)) return { ok: false, error: 'That username is already taken. Try another one.' };
  const userId = uid('local');
  const recoveryCode = makeRecoveryCode();
  const passwordHash = await hashText(input.password);
  const recoveryHash = await hashText(recoveryCode);
  const profile = makeProfile({ id: userId, email, username });
  profile.xp = 0;
  auth.accounts.push({ userId, email, username, passwordHash, recoveryHash });
  saveAuthFile(auth);
  mutateDB((draft) => ensureUserRecords(draft, profile));
  setLocalSession(userId);
  return { ok: true, userId, recoveryCode };
}

export async function authenticateLocal(identifier: string, password: string): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const id = identifier.trim().toLowerCase();
  const auth = getAuthFile();
  const account = auth.accounts.find((a) => a.email === id || a.username.toLowerCase() === id);
  const hash = await hashText(password);
  if (!account || account.passwordHash !== hash) return { ok: false, error: 'Incorrect email/username or password.' };
  setLocalSession(account.userId);
  return { ok: true, userId: account.userId };
}

export async function recoverLocal(identifier: string, recoveryCode: string, newPassword: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = identifier.trim().toLowerCase();
  const auth = getAuthFile();
  const account = auth.accounts.find((a) => a.email === id || a.username.toLowerCase() === id);
  if (!account) return { ok: false, error: 'No local account matches that email or username.' };
  const codeHash = await hashText(recoveryCode.trim().toUpperCase());
  if (codeHash !== account.recoveryHash) return { ok: false, error: 'That recovery code is not correct.' };
  account.passwordHash = await hashText(newPassword);
  saveAuthFile(auth);
  return { ok: true };
}

export const GUEST_USER_ID = 'guest';

/** Create the local guest profile used when nobody is signed in. */
export function ensureGuestProfile(): string {
  if (!getDB().users.some((u) => u.id === GUEST_USER_ID)) {
    mutateDB((draft) => {
      if (draft.users.some((u) => u.id === GUEST_USER_ID)) return;
      const profile = makeProfile({ id: GUEST_USER_ID, email: '', username: 'guest', displayName: 'Guest' });
      profile.onboardingComplete = true;
      profile.isPublic = false;
      ensureUserRecords(draft, profile);
    });
  }
  return GUEST_USER_ID;
}

export function getLocalSession(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return (JSON.parse(raw) as { userId?: string }).userId ?? null;
  } catch {
    return null;
  }
}

export function setLocalSession(userId: string) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, at: new Date().toISOString() }));
  window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }));
}

export function clearLocalSession() {
  localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }));
}

/** Create or refresh the app profile for an external (Clerk) identity. */
export function ensureExternalProfile(input: { id: string; email: string; username: string; displayName?: string; avatarUrl?: string | null }): UserProfile {
  const existing = getDB().users.find((u) => u.id === input.id);
  if (existing) {
    if (input.avatarUrl && input.avatarUrl !== existing.avatarUrl) {
      mutateDB((draft) => {
        const u = draft.users.find((x) => x.id === input.id);
        if (u) u.avatarUrl = input.avatarUrl ?? null;
      });
    }
    return existing;
  }
  let created: UserProfile | null = null;
  mutateDB((draft) => {
    const username = uniqueUsername(draft, input.username || input.email.split('@')[0] || 'player');
    const profile = makeProfile({ ...input, username });
    ensureUserRecords(draft, profile);
    created = profile;
  });
  return created ?? makeProfile({ ...input, username: input.username });
}

export function updateLocalAccountEmail(userId: string, email: string) {
  const auth = getAuthFile();
  const account = auth.accounts.find((a) => a.userId === userId);
  if (account) {
    account.email = email;
    saveAuthFile(auth);
  }
}

/** Remove a local sign-in record (used when the account owner deletes their profile). */
export function removeLocalAccount(userId: string) {
  const auth = getAuthFile();
  saveAuthFile({ accounts: auth.accounts.filter((a) => a.userId !== userId) });
  clearLocalSession();
}
