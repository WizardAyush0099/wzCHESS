import { Chess } from 'chess.js';
import { PUZZLES, PUZZLE_CATEGORIES, type PuzzleData } from './stats';

export interface PuzzleStart {
  fen: string;
  playerColor: 'w' | 'b';
  setupSan: string;
  /** Player moves and opponent replies, starting with the player's move. */
  solution: string[];
  playerMoveCount: number;
}

function parseUci(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined };
}

/**
 * Lichess puzzle database format: FEN is the position before the opponent's setup move.
 * moves[0] is that opponent move; the solver starts with moves[1] and plays every second move.
 */
export function getPuzzleStart(puzzle: PuzzleData): PuzzleStart {
  const c = new Chess(puzzle.fen);
  let setupSan = '';
  try {
    const setup = c.move(parseUci(puzzle.moves[0]));
    setupSan = setup?.san ?? '';
  } catch {
    // If a setup move is malformed, fall back to the raw position.
  }
  const solution = puzzle.moves.slice(1);
  return {
    fen: c.fen(),
    playerColor: c.turn() as 'w' | 'b',
    setupSan,
    solution,
    playerMoveCount: Math.ceil(solution.length / 2),
  };
}

/** Apply a UCI move to a chess.js instance; returns SAN or null. */
export function applyUci(chess: Chess, uci: string): string | null {
  try {
    const m = chess.move(parseUci(uci));
    return m?.san ?? null;
  } catch {
    return null;
  }
}

export function sanOfUci(fen: string, uci: string): string {
  try {
    const c = new Chess(fen);
    return c.move(parseUci(uci))?.san ?? uci;
  } catch {
    return uci;
  }
}

export function puzzlesByCategory(category?: string | null, minRating = 0, maxRating = 4000): PuzzleData[] {
  let list = PUZZLES.filter((p) => p.rating >= minRating && p.rating <= maxRating);
  if (category && category !== 'all') list = list.filter((p) => p.categories.includes(category));
  return list;
}

export function sortForRush(list: PuzzleData[]): PuzzleData[] {
  return [...list].sort((a, b) => a.rating - b.rating);
}

export { PUZZLES, PUZZLE_CATEGORIES };
export type { PuzzleData };
