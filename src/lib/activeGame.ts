import type { GameRoomConfig } from '../components/GameRoom';

const KEY = 'wzchess_active_game';
let pending: { config: GameRoomConfig; key: number } | null = null;

/** Store a game setup so the board page can open immediately after "Start game". */
export function launchGame(config: GameRoomConfig): void {
  pending = { config, key: Date.now() };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(pending));
  } catch {
    // sessionStorage can be blocked; the in-memory copy still works.
  }
}

export function takeActiveGame(): { config: GameRoomConfig; key: number } | null {
  if (pending) return pending;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) pending = JSON.parse(raw) as { config: GameRoomConfig; key: number };
  } catch {
    pending = null;
  }
  return pending;
}

export function clearActiveGame(): void {
  pending = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
