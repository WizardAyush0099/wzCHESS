import type { DB, Wallet } from '../types';
import { DEFAULT_PREFERENCES, GUEST_USER_ID, getDB, mutateDB } from './db';
import { todayKey } from './chess';

/* ------------------------------ Shop ------------------------------ */

export type ShopKind = 'board' | 'avatar';
export type Currency = 'gold' | 'diamonds';

export interface ShopItem {
  id: string;
  name: string;
  kind: ShopKind;
  description: string;
  currency: Currency;
  price: number;
  /** Prime items cost diamonds and have a glittery look. */
  prime: boolean;
  boardTheme?: string;
  avatarColor?: string;
  avatarGlyph?: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Boards for gold
  { id: 'board:sunset', name: 'Sunset Board', kind: 'board', description: 'Warm terracotta board for your games.', currency: 'gold', price: 350, prime: false, boardTheme: 'sunset' },
  { id: 'board:royal-gold', name: 'Royal Gold Board', kind: 'board', description: 'Cream and gold squares with a royal feel.', currency: 'gold', price: 450, prime: false, boardTheme: 'royal-gold' },
  { id: 'board:midnight', name: 'Midnight Board', kind: 'board', description: 'Deep navy board for late-night blitz.', currency: 'gold', price: 600, prime: false, boardTheme: 'midnight' },
  // Boards for diamonds (prime)
  { id: 'board:diamond', name: 'Diamond Frost Board', kind: 'board', description: 'Prime ice-blue board with a bright finish.', currency: 'diamonds', price: 250, prime: true, boardTheme: 'diamond' },
  { id: 'board:obsidian', name: 'Obsidian Gold Board', kind: 'board', description: 'Prime black board with gold coordinates.', currency: 'diamonds', price: 500, prime: true, boardTheme: 'obsidian' },
  // Profile icons for gold
  { id: 'avatar:knight', name: 'Knight Icon', kind: 'avatar', description: 'Show the knight on your profile.', currency: 'gold', price: 200, prime: false, avatarColor: '#3a7bc4', avatarGlyph: '♞' },
  { id: 'avatar:rook', name: 'Rook Icon', kind: 'avatar', description: 'Show the rook on your profile.', currency: 'gold', price: 200, prime: false, avatarColor: '#7a5bc7', avatarGlyph: '♜' },
  { id: 'avatar:queen', name: 'Queen Icon', kind: 'avatar', description: 'Show the queen on your profile.', currency: 'gold', price: 300, prime: false, avatarColor: '#d14a45', avatarGlyph: '♛' },
  // Profile icons for diamonds (prime)
  { id: 'avatar:crown', name: 'Crown Icon', kind: 'avatar', description: 'Prime golden crown icon.', currency: 'diamonds', price: 150, prime: true, avatarColor: '#c48a20', avatarGlyph: '👑' },
  { id: 'avatar:diamond', name: 'Diamond Icon', kind: 'avatar', description: 'Prime glittering diamond icon.', currency: 'diamonds', price: 300, prime: true, avatarColor: '#3aa6d8', avatarGlyph: '💎' },
  { id: 'avatar:dragon', name: 'Dragon Icon', kind: 'avatar', description: 'Prime dragon icon for top collectors.', currency: 'diamonds', price: 400, prime: true, avatarColor: '#0f8b8d', avatarGlyph: '🐉' },
];

export const SHOP_ITEM_BY_ID: Record<string, ShopItem> = Object.fromEntries(SHOP_ITEMS.map((i) => [i.id, i]));

export function emptyWallet(): Wallet {
  return { gold: 0, diamonds: 0, owned: [], cart: [], missionClaims: {} };
}

export function getWallet(db: DB, userId: string): Wallet {
  return db.wallets[userId] ?? emptyWallet();
}

function withWallet(draft: DB, userId: string): Wallet {
  if (!draft.wallets[userId]) draft.wallets[userId] = emptyWallet();
  return draft.wallets[userId];
}

export function addToCart(userId: string, itemId: string): { ok: boolean; error?: string } {
  const item = SHOP_ITEM_BY_ID[itemId];
  if (!item) return { ok: false, error: 'Item not found.' };
  const wallet = getWallet(getDB(), userId);
  if (wallet.owned.includes(itemId)) return { ok: false, error: `${item.name} is already in your collection.` };
  if (wallet.cart.includes(itemId)) return { ok: false, error: `${item.name} is already in your cart.` };
  mutateDB((draft) => {
    withWallet(draft, userId).cart.push(itemId);
  });
  return { ok: true };
}

export function removeFromCart(userId: string, itemId: string): void {
  mutateDB((draft) => {
    const w = withWallet(draft, userId);
    w.cart = w.cart.filter((id) => id !== itemId);
  });
}

export function checkoutCart(userId: string): { ok: boolean; error?: string; bought?: number; gold?: number; diamonds?: number } {
  const wallet = getWallet(getDB(), userId);
  const items = wallet.cart.map((id) => SHOP_ITEM_BY_ID[id]).filter((i): i is ShopItem => Boolean(i) && !wallet.owned.includes(i.id));
  if (items.length === 0) return { ok: false, error: 'Your cart is empty.' };
  const gold = items.filter((i) => i.currency === 'gold').reduce((s, i) => s + i.price, 0);
  const diamonds = items.filter((i) => i.currency === 'diamonds').reduce((s, i) => s + i.price, 0);
  if (wallet.gold < gold) return { ok: false, error: `You need ${gold - wallet.gold} more gold for this order.` };
  if (wallet.diamonds < diamonds) return { ok: false, error: `You need ${diamonds - wallet.diamonds} more diamonds for this order. Diamond top-ups are not open yet.` };
  mutateDB((draft) => {
    const w = withWallet(draft, userId);
    w.gold -= gold;
    w.diamonds -= diamonds;
    for (const item of items) if (!w.owned.includes(item.id)) w.owned.push(item.id);
    w.cart = [];
  });
  return { ok: true, bought: items.length, gold, diamonds };
}

/** Equip an owned item: board themes change the board preference, icons change the profile icon. */
export function equipItem(userId: string, itemId: string): { ok: boolean; error?: string } {
  const item = SHOP_ITEM_BY_ID[itemId];
  if (!item) return { ok: false, error: 'Item not found.' };
  const wallet = getWallet(getDB(), userId);
  if (!wallet.owned.includes(itemId)) return { ok: false, error: 'Buy this item before you equip it.' };
  mutateDB((draft) => {
    if (item.kind === 'board' && item.boardTheme) {
      const current = draft.preferences[userId] ?? structuredClone(DEFAULT_PREFERENCES);
      draft.preferences[userId] = { ...current, boardTheme: item.boardTheme! };
    } else if (item.kind === 'avatar') {
      const u = draft.users.find((x) => x.id === userId);
      if (u) {
        u.avatarColor = item.avatarColor ?? u.avatarColor;
        u.avatarGlyph = item.avatarGlyph ?? null;
        u.avatarUrl = null;
      }
    }
  });
  return { ok: true };
}

/* ------------------------------ Missions & rewards ------------------------------ */

export type MissionMetric = 'games' | 'wins' | 'puzzles' | 'reviews' | 'lessons' | 'online-games';

export interface MissionDef {
  id: string;
  title: string;
  detail: string;
  target: number;
  reward: number;
  metric: MissionMetric;
}

/** Daily missions. Progress comes from real saved activity today. */
export const DAILY_MISSIONS: MissionDef[] = [
  { id: 'play-1', title: 'Play 1 game', detail: 'Finish any standard game today.', target: 1, reward: 20, metric: 'games' },
  { id: 'win-1', title: 'Win 1 game', detail: 'Win any standard game today.', target: 1, reward: 40, metric: 'wins' },
  { id: 'puzzle-3', title: 'Solve 3 puzzles', detail: 'Solve 3 puzzles correctly today.', target: 3, reward: 25, metric: 'puzzles' },
  { id: 'review-1', title: 'Review 1 game', detail: 'Run a full game review today.', target: 1, reward: 20, metric: 'reviews' },
  { id: 'lesson-1', title: 'Complete a lesson step', detail: 'Finish at least one lesson step today.', target: 1, reward: 15, metric: 'lessons' },
  { id: 'online-1', title: 'Play 1 room game', detail: 'Finish a private room game today.', target: 1, reward: 60, metric: 'online-games' },
];

export function missionProgress(db: DB, userId: string, mission: MissionDef): number {
  const day = todayKey();
  const today = (iso: string) => iso.slice(0, 10) === day;
  const games = db.games.filter((g) => g.userId === userId && today(g.createdAt));
  switch (mission.metric) {
    case 'games':
      return games.length;
    case 'wins':
      return games.filter((g) => g.result === 'win').length;
    case 'puzzles':
      return db.puzzleAttempts.filter((p) => p.userId === userId && p.success && today(p.createdAt)).length;
    case 'reviews':
      return Object.values(db.reviews).filter((r) => r.userId === userId && today(r.createdAt)).length;
    case 'lessons':
      return db.activityLog.filter((a) => a.userId === userId && a.kind === 'lesson' && today(a.createdAt)).length;
    case 'online-games':
      return games.filter((g) => g.source === 'online-room').length;
    default:
      return 0;
  }
}

export function missionClaimedToday(wallet: Wallet, missionId: string): boolean {
  return wallet.missionClaims[missionId] === todayKey();
}

export function claimMission(userId: string, missionId: string): { ok: boolean; error?: string; reward?: number } {
  if (userId === GUEST_USER_ID) return { ok: false, error: 'Create an account or sign in to claim rewards.' };
  const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return { ok: false, error: 'Unknown mission.' };
  const db = getDB();
  const wallet = getWallet(db, userId);
  if (missionClaimedToday(wallet, missionId)) return { ok: false, error: 'Reward already claimed today.' };
  if (missionProgress(db, userId, mission) < mission.target) return { ok: false, error: 'Finish the mission first.' };
  mutateDB((draft) => {
    const w = withWallet(draft, userId);
    w.missionClaims[missionId] = todayKey();
    w.gold += mission.reward;
  });
  return { ok: true, reward: mission.reward };
}
