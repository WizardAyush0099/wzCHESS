import type { PlayerRatings, RatingEntry, TimeControl } from '../types';
import { mutateDB } from './db';

import { START_RATING } from './db';

/** Every new account starts here, like a fresh chess.com account. */
export { START_RATING };

export type ChessCategory = 'bullet' | 'blitz' | 'rapid' | 'classical';

export function categoryForTimeControl(tc: TimeControl): ChessCategory {
  if (tc.category === 'bullet') return 'bullet';
  if (tc.category === 'blitz') return 'blitz';
  if (tc.category === 'classical') return 'classical';
  return 'rapid';
}

function seed(entry: RatingEntry | undefined): RatingEntry {
  if (!entry) return { rating: START_RATING, games: 0, peak: START_RATING };
  if (entry.rating === null) return { rating: START_RATING, games: entry.games ?? 0, peak: entry.peak ?? START_RATING };
  return { ...entry, peak: entry.peak ?? entry.rating };
}

/** Current rating for a category. Old unrated profiles start at the minimum rating. */
export function currentRating(ratings: PlayerRatings | undefined, category: ChessCategory): RatingEntry {
  return seed(ratings?.[category]);
}

/**
 * Elo update after a finished game. K is larger for new accounts so the rating
 * moves quickly at first, then settles like chess.com.
 */
export function applyGameRating(userId: string, category: ChessCategory, result: 'win' | 'loss' | 'draw', opponentElo: number): { before: number; after: number; delta: number } {
  let before = START_RATING;
  let after = START_RATING;
  mutateDB((draft) => {
    const ratings: PlayerRatings = draft.ratings[userId] ?? {
      bullet: seed(undefined), blitz: seed(undefined), rapid: seed(undefined), classical: seed(undefined),
      daily: seed(undefined), puzzle: { rating: 1200, games: 0, peak: 1200 }, variants: {}, history: [],
    };
    draft.ratings[userId] = ratings;
    const entry = seed(ratings[category]);
    before = entry.rating as number;
    const expected = 1 / (1 + 10 ** ((Math.max(100, opponentElo) - before) / 400));
    const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
    const k = entry.games < 10 ? 64 : entry.games < 30 ? 40 : 32;
    const delta = Math.round(k * (score - expected));
    after = Math.max(100, Math.min(3000, before + delta));
    ratings[category] = { rating: after, games: entry.games + 1, peak: Math.max(entry.peak ?? after, after) };
    ratings.history.push({ date: new Date().toISOString(), rating: after, category });
    if (ratings.history.length > 500) ratings.history = ratings.history.slice(-500);
  });
  return { before, after, delta: after - before };
}
