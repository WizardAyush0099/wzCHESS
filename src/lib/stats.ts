import type { DB, GameRecord, RatingCategory, ReviewSummary, UserProfile } from '../types';
import { detectOpening } from '../data/openings';
import puzzles from '../data/puzzles.json';

export interface PuzzleData {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
  gameUrl: string;
  categories: string[];
}

export const PUZZLES = puzzles as PuzzleData[];
export const PUZZLE_BY_ID: Record<string, PuzzleData> = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

export interface GameFilter {
  timeframe: '7' | '30' | '90' | 'all';
  result: 'all' | 'win' | 'loss' | 'draw';
  category: 'all' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'unlimited' | 'daily';
  source: 'all' | 'online' | 'bot' | 'local';
  opening: string;
  color: 'all' | 'w' | 'b';
}

export const DEFAULT_GAME_FILTER: GameFilter = {
  timeframe: 'all',
  result: 'all',
  category: 'all',
  source: 'all',
  opening: 'all',
  color: 'all',
};

export function isStandardGame(g: GameRecord): boolean {
  return g.variant === 'standard';
}

/** All standard games for a user, newest first. */
export function getUserGames(db: DB, userId: string): GameRecord[] {
  return db.games.filter((g) => g.userId === userId && isStandardGame(g)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function allUserGames(db: DB, userId: string): GameRecord[] {
  return db.games.filter((g) => g.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterGames(games: GameRecord[], f: GameFilter): GameRecord[] {
  const cutoff = f.timeframe === 'all' ? 0 : Date.now() - Number(f.timeframe) * 86_400_000;
  return games.filter((g) => {
    if (cutoff && new Date(g.createdAt).getTime() < cutoff) return false;
    if (f.result !== 'all' && g.result !== f.result) return false;
    if (f.category !== 'all' && g.timeControl.category !== f.category) return false;
    if (f.source === 'online' && !(g.source === 'online' || g.source === 'online-room')) return false;
    if (f.source === 'bot' && !(g.source === 'bot' || g.source === 'computer')) return false;
    if (f.source === 'local' && g.source !== 'local') return false;
    if (f.opening !== 'all' && (g.openingName ?? 'Unknown') !== f.opening) return false;
    if (f.color !== 'all' && g.playerColor !== f.color) return false;
    return true;
  });
}

export interface GameSummary {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winPct: number;
  scorePct: number;
  currentStreak: number;
  bestStreak: number;
  avgAccuracy: number | null;
  avgMoves: number | null;
  avgDurationMs: number | null;
  todayCount: number;
}

export function summarizeGames(games: GameRecord[]): GameSummary {
  const total = games.length;
  const wins = games.filter((g) => g.result === 'win').length;
  const losses = games.filter((g) => g.result === 'loss').length;
  const draws = games.filter((g) => g.result === 'draw').length;
  let currentStreak = 0;
  for (const g of games) {
    if (g.result === 'win') currentStreak += 1;
    else break;
  }
  let bestStreak = 0;
  let run = 0;
  for (const g of [...games].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (g.result === 'win') {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else run = 0;
  }
  const accs = games.map((g) => g.accuracy).filter((x): x is number => typeof x === 'number');
  const moves = games.map((g) => g.moves.length).filter((x) => x > 0);
  const durations = games.map((g) => g.durationMs).filter((x) => x > 0);
  const today = new Date().toISOString().slice(0, 10);
  return {
    total,
    wins,
    losses,
    draws,
    winPct: total ? (wins / total) * 100 : 0,
    scorePct: total ? ((wins + draws * 0.5) / total) * 100 : 0,
    currentStreak,
    bestStreak,
    avgAccuracy: accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : null,
    avgMoves: moves.length ? moves.reduce((a, b) => a + b, 0) / moves.length : null,
    avgDurationMs: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
    todayCount: games.filter((g) => g.createdAt.slice(0, 10) === today).length,
  };
}

export interface OpponentSummary {
  name: string;
  avatar: string | null;
  botId: string | null;
  lastPlayed: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export function recentOpponents(games: GameRecord[], limit = 5): OpponentSummary[] {
  const map = new Map<string, OpponentSummary & { last: GameRecord }>();
  for (const g of games) {
    const key = g.opponentUserId ?? g.botId ?? g.opponentName.toLowerCase();
    if (g.source === 'local') continue;
    const existing = map.get(key);
    if (existing) {
      existing.games += 1;
      if (g.result === 'win') existing.wins += 1;
      else if (g.result === 'loss') existing.losses += 1;
      else existing.draws += 1;
      if (g.createdAt > existing.lastPlayed) {
        existing.lastPlayed = g.createdAt;
        existing.avatar = g.opponentAvatar;
      }
    } else {
      map.set(key, {
        name: g.opponentName,
        avatar: g.opponentAvatar,
        botId: g.botId,
        lastPlayed: g.createdAt,
        games: 1,
        wins: g.result === 'win' ? 1 : 0,
        losses: g.result === 'loss' ? 1 : 0,
        draws: g.result === 'draw' ? 1 : 0,
        last: g,
      });
    }
  }
  return [...map.values()].sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed)).slice(0, limit);
}

export interface OpeningStat {
  name: string;
  eco: string | null;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winPct: number;
  scorePct: number;
}

export function openingStats(games: GameRecord[]): OpeningStat[] {
  const map = new Map<string, OpeningStat>();
  for (const g of games) {
    const name = g.openingName ?? 'Unknown opening';
    let s = map.get(name);
    if (!s) {
      s = { name, eco: g.openingEco, games: 0, wins: 0, losses: 0, draws: 0, winPct: 0, scorePct: 0 };
      map.set(name, s);
    }
    s.games += 1;
    if (g.result === 'win') s.wins += 1;
    else if (g.result === 'loss') s.losses += 1;
    else s.draws += 1;
    if (!s.eco && g.openingEco) s.eco = g.openingEco;
  }
  return [...map.values()]
    .map((s) => ({ ...s, winPct: (s.wins / s.games) * 100, scorePct: ((s.wins + s.draws * 0.5) / s.games) * 100 }))
    .sort((a, b) => b.games - a.games);
}

export function favouriteOpenings(games: GameRecord[], n = 3): OpeningStat[] {
  return openingStats(games).slice(0, n);
}

export function weakestOpenings(games: GameRecord[], n = 3): OpeningStat[] {
  return openingStats(games)
    .filter((o) => o.games >= 2 && o.name !== 'Unknown opening')
    .sort((a, b) => a.scorePct - b.scorePct)
    .slice(0, n);
}

export function getGameOpening(g: GameRecord): { name: string | null; eco: string | null } {
  if (g.openingName) return { name: g.openingName, eco: g.openingEco };
  const found = detectOpening(g.moves.map((m) => m.san));
  return { name: found?.name ?? null, eco: found?.eco ?? null };
}

export interface ReviewInsights {
  reviewedGames: number;
  avgAccuracy: number | null;
  avgAccuracyWhite: number | null;
  avgAccuracyBlack: number | null;
  avgCpLoss: number | null;
  blunderRate: number;
  inaccuracyRate: number;
  openingAccuracy: number | null;
  middlegameAccuracy: number | null;
  endgameAccuracy: number | null;
  phaseWeakness: 'opening' | 'middlegame' | 'endgame' | null;
  avgBrilliant: number;
  avgGreat: number;
  avgMistakes: number;
  avgMissedWins: number;
}

export function reviewInsights(db: DB, userId: string, games?: GameRecord[]): ReviewInsights {
  const userGames = games ?? getUserGames(db, userId);
  const reviews = userGames.map((g) => db.reviews[g.id]).filter(Boolean);
  if (!reviews.length) {
    return {
      reviewedGames: 0, avgAccuracy: null, avgAccuracyWhite: null, avgAccuracyBlack: null, avgCpLoss: null, blunderRate: 0, inaccuracyRate: 0,
      openingAccuracy: null, middlegameAccuracy: null, endgameAccuracy: null, phaseWeakness: null, avgBrilliant: 0, avgGreat: 0, avgMistakes: 0, avgMissedWins: 0,
    };
  }
  const gameById = new Map(userGames.map((g) => [g.id, g]));
  const accs: number[] = [];
  const cpLosses: number[] = [];
  const phaseAcc: Record<'opening' | 'middlegame' | 'endgame', number[]> = { opening: [], middlegame: [], endgame: [] };
  let moves = 0;
  let blunders = 0;
  let inaccuracies = 0;
  let brilliant = 0;
  let great = 0;
  let mistakes = 0;
  let missedWins = 0;

  for (const review of reviews) {
    const game = gameById.get(review.gameId);
    if (!game) continue;
    const color = game.playerColor;
    const isWhite = color === 'w';
    accs.push(isWhite ? review.summary.whiteAccuracy : review.summary.blackAccuracy);
    cpLosses.push(isWhite ? review.summary.whiteAvgCpLoss : review.summary.blackAvgCpLoss);
    brilliant += isWhite ? review.summary.whiteCounts.brilliant : review.summary.blackCounts.brilliant;
    great += isWhite ? review.summary.whiteCounts.great : review.summary.blackCounts.great;
    mistakes += isWhite ? review.summary.whiteCounts.mistake : review.summary.blackCounts.mistake;
    missedWins += isWhite ? review.summary.whiteCounts['missed-win'] : review.summary.blackCounts['missed-win'];
    for (const m of review.moves) {
      if (m.color !== color) continue;
      moves += 1;
      if (m.classification === 'blunder' || m.classification === 'missed-win') blunders += 1;
      if (m.classification === 'inaccuracy') inaccuracies += 1;
      phaseAcc[m.phase].push(m.accuracy);
    }
    for (const phase of ['opening', 'middlegame', 'endgame'] as const) {
      const p = review.summary[phase][isWhite ? 'white' : 'black'];
      if (p.moves > 0) phaseAcc[phase].push(p.accuracy ?? 0);
    }
  }
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const phases: { key: 'opening' | 'middlegame' | 'endgame'; value: number | null }[] = [
    { key: 'opening', value: avg(phaseAcc.opening) },
    { key: 'middlegame', value: avg(phaseAcc.middlegame) },
    { key: 'endgame', value: avg(phaseAcc.endgame) },
  ];
  const validPhases = phases.filter((p): p is { key: 'opening' | 'middlegame' | 'endgame'; value: number } => p.value !== null);
  const weakest = validPhases.length ? validPhases.reduce((a, b) => (b.value < a.value ? b : a)) : null;

  return {
    reviewedGames: reviews.length,
    avgAccuracyWhite: null,
    avgAccuracyBlack: null,
    avgCpLoss: avg(cpLosses),
    blunderRate: moves ? (blunders / moves) * 100 : 0,
    inaccuracyRate: moves ? (inaccuracies / moves) * 100 : 0,
    openingAccuracy: avg(phaseAcc.opening),
    middlegameAccuracy: avg(phaseAcc.middlegame),
    endgameAccuracy: avg(phaseAcc.endgame),
    phaseWeakness: weakest?.key ?? null,
    avgBrilliant: brilliant / reviews.length,
    avgGreat: great / reviews.length,
    avgMistakes: mistakes / reviews.length,
    avgMissedWins: missedWins / reviews.length,
    avgAccuracy: avg(accs),
  } as ReviewInsights;
}

export function ratingOf(db: DB, userId: string, category: RatingCategory): number | null {
  return db.ratings[userId]?.[category]?.rating ?? null;
}

export function performanceByCategory(games: GameRecord[]): { category: string; games: number; wins: number; losses: number; draws: number; scorePct: number }[] {
  const cats = ['unlimited', 'bullet', 'blitz', 'rapid', 'classical', 'daily'];
  return cats
    .map((category) => {
      const gs = games.filter((g) => g.timeControl.category === category);
      const wins = gs.filter((g) => g.result === 'win').length;
      const losses = gs.filter((g) => g.result === 'loss').length;
      const draws = gs.filter((g) => g.result === 'draw').length;
      return { category, games: gs.length, wins, losses, draws, scorePct: gs.length ? ((wins + draws * 0.5) / gs.length) * 100 : 0 };
    })
    .filter((c) => c.games > 0);
}

export function colorPerformance(games: GameRecord[]): { color: 'White' | 'Black'; games: number; wins: number; losses: number; draws: number; scorePct: number }[] {
  return (['w', 'b'] as const).map((c) => {
    const gs = games.filter((g) => g.playerColor === c);
    const wins = gs.filter((g) => g.result === 'win').length;
    const losses = gs.filter((g) => g.result === 'loss').length;
    const draws = gs.filter((g) => g.result === 'draw').length;
    return { color: c === 'w' ? 'White' : 'Black', games: gs.length, wins, losses, draws, scorePct: gs.length ? ((wins + draws * 0.5) / gs.length) * 100 : 0 };
  });
}

export function dailyActivity(db: DB, userId: string, days = 14): { date: string; label: string; count: number }[] {
  const out: { date: string; label: string; count: number }[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    let count = db.games.filter((g) => g.userId === userId && g.createdAt.slice(0, 10) === key).length;
    count += db.puzzleAttempts.filter((p) => p.userId === userId && p.createdAt.slice(0, 10) === key).length;
    count += db.activityLog.filter((a) => a.userId === userId && a.createdAt.slice(0, 10) === key && (a.kind === 'review' || a.kind === 'lesson' || a.kind === 'endgame')).length;
    out.push({ date: key, label: labels[d.getDay()], count });
  }
  return out;
}

export function gameResultBreakdown(games: GameRecord[]) {
  const wins = games.filter((g) => g.result === 'win');
  const losses = games.filter((g) => g.result === 'loss');
  const draws = games.filter((g) => g.result === 'draw');
  return { wins, losses, draws };
}

export function terminationLabel(reason: string): string {
  const map: Record<string, string> = {
    checkmate: 'Checkmate',
    resignation: 'Resignation',
    timeout: 'Timeout',
    stalemate: 'Stalemate',
    repetition: 'Threefold repetition',
    'insufficient-material': 'Insufficient material',
    'fifty-move': 'Fifty-move rule',
    'agreement': 'Draw agreement',
    abandoned: 'Opponent left',
    'three-check': 'Three-check',
    'king-of-the-hill': 'King of the Hill',
    horde: 'Horde',
    'no-pieces': 'No pieces left',
    'promotion': 'Promotion reached',
  };
  return map[reason] ?? reason.charAt(0).toUpperCase() + reason.slice(1);
}

export interface ImprovementReport {
  headline: string;
  summary: string;
  strengths: string[];
  focus: { title: string; detail: string; link: string; cta: string }[];
  accuracyTrend: number | null;
}

export function buildImprovementReport(db: DB, userId: string): ImprovementReport {
  const games = getUserGames(db, userId);
  const s = summarizeGames(games);
  const ins = reviewInsights(db, userId, games);
  const strengths: string[] = [];
  const focus: ImprovementReport['focus'] = [];

  if (s.total === 0) {
    return {
      headline: 'Your improvement journey starts with one game',
      summary: 'Play a game against a bot or a friend. wzChess will save it, analyse every move, and build your personal report from real results.',
      strengths: [],
      focus: [
        { title: 'Play your first game', detail: 'Try Play Computer at a level that feels comfortable.', link: '/play/computer', cta: 'Play Computer' },
        { title: 'Solve the daily puzzle', detail: 'One tactical puzzle a day builds pattern recognition.', link: '/puzzles', cta: 'Open Puzzles' },
        { title: 'Take a beginner lesson', detail: 'Learn the core principles with interactive board demos.', link: '/lessons', cta: 'Browse Lessons' },
      ],
      accuracyTrend: null,
    };
  }

  if (s.winPct >= 55 && s.total >= 5) strengths.push(`You are scoring ${Math.round(s.scorePct)}% across ${s.total} games.`);
  if (ins.avgAccuracy !== null && ins.avgAccuracy >= 80) strengths.push(`Your average accuracy in reviewed games is ${Math.round(ins.avgAccuracy)}%.`);
  if (ins.avgBrilliant >= 0.4) strengths.push('You find tactical resources: your reviewed games average at least one brilliant move every 2–3 games.');
  if (s.currentStreak >= 3) strengths.push(`You are on a ${s.currentStreak}-game winning streak.`);

  if (s.total < 5) {
    focus.push({ title: 'Build a sample of games', detail: 'Play at least 5 games so the report can separate signal from noise.', link: '/play/computer', cta: 'Play a game' });
  }
  if (ins.reviewedGames < Math.min(3, s.total)) {
    focus.push({ title: 'Review your recent games', detail: 'Full game review is unlimited and free. Reviewing even two games exposes repeatable mistakes.', link: '/history', cta: 'Review games' });
  } else {
    if (ins.avgAccuracy !== null && ins.avgAccuracy < 75) {
      focus.push({ title: 'Slow down before tactical moves', detail: `Your reviewed accuracy is ${Math.round(ins.avgAccuracy)}%. In your next games, pause on every capture and check for checks, captures and threats.`, link: '/puzzles/train?category=best-move', cta: 'Train best moves' });
    }
    if (ins.blunderRate > 8 || ins.avgMistakes + ins.avgMissedWins >= 1.2) {
      focus.push({ title: 'Reduce one-move blunders', detail: `Roughly ${ins.blunderRate.toFixed(1)}% of your reviewed moves are blunders or missed wins. Practise your own mistakes and short tactical puzzles.`, link: '/mistakes', cta: 'Practise my mistakes' });
    }
    if (ins.phaseWeakness === 'opening') {
      focus.push({ title: 'Strengthen your opening plans', detail: 'Your opening accuracy is the lowest of the three phases. Learn the ideas behind two openings rather than memorising long lines.', link: '/openings', cta: 'Explore openings' });
    } else if (ins.phaseWeakness === 'middlegame') {
      focus.push({ title: 'Improve middlegame decisions', detail: 'Your middlegame accuracy trails your other phases. Use the Analysis Board to compare your move with the engine’s best plan.', link: '/analysis', cta: 'Open Analysis Board' });
    } else if (ins.phaseWeakness === 'endgame') {
      focus.push({ title: 'Convert and defend endgames', detail: 'Your endgame accuracy is your weakest phase. Practise fundamental endings against the engine with move-by-move feedback.', link: '/endgames', cta: 'Train endgames' });
    }
  }
  const weakest = weakestOpenings(games, 1)[0];
  if (weakest && weakest.scorePct < 45) {
    focus.push({ title: `Revisit the ${weakest.name}`, detail: `You score ${Math.round(weakest.scorePct)}% in this opening across ${weakest.games} games. Review the main ideas and try it in a practice game.`, link: '/opening-trainer', cta: 'Train openings' });
  }
  const pz = puzzleSummary(db, userId);
  if (pz.total === 0) {
    focus.push({ title: 'Add tactical training', detail: 'You have not solved any puzzles yet. A short set of 5 puzzles is a fast way to warm up.', link: '/puzzles', cta: 'Start puzzles' });
  } else if (pz.weakestCategory) {
    focus.push({ title: `Target ${labelPuzzleCategory(pz.weakestCategory)}`, detail: `That is your lowest-accuracy puzzle theme (${Math.round(pz.byCategory[pz.weakestCategory].accuracy)}% over ${pz.byCategory[pz.weakestCategory].attempts} attempts).`, link: `/puzzles/train?category=${pz.weakestCategory}`, cta: `Train ${labelPuzzleCategory(pz.weakestCategory)}` });
  }

  // Accuracy trend: newer half vs older half of reviewed games.
  let trend: number | null = null;
  const reviewed = games.filter((g) => db.reviews[g.id] && g.accuracy !== null);
  if (reviewed.length >= 4) {
    const half = Math.ceil(reviewed.length / 2);
    const newer = reviewed.slice(0, half).map((g) => g.accuracy as number);
    const older = reviewed.slice(half).map((g) => g.accuracy as number);
    trend = newer.reduce((a, b) => a + b, 0) / newer.length - older.reduce((a, b) => a + b, 0) / older.length;
  }

  const headline = focus[0]?.title ?? 'Keep building your chess habits';
  const summary = focus.length
    ? `Based on ${s.total} recorded game${s.total === 1 ? '' : 's'} and ${ins.reviewedGames} reviewed game${ins.reviewedGames === 1 ? '' : 's'}. Start with: ${focus[0].title.toLowerCase()}.`
    : 'Your recorded games look healthy. Keep reviewing and adding new positions to your repertoire.';

  return { headline, summary, strengths, focus: focus.slice(0, 3), accuracyTrend: trend };
}

// ---------- Puzzles ----------

export function labelPuzzleCategory(id: string): string {
  const map: Record<string, string> = {
    'mate-in-1': 'Mate in 1', 'mate-in-2': 'Mate in 2', 'mate-in-3': 'Mate in 3', 'best-move': 'Best move',
    fork: 'Forks', pin: 'Pins', skewer: 'Skewers', 'discovered-attack': 'Discovered attacks', deflection: 'Deflection',
    defensive: 'Defensive tactics', endgame: 'Endgame puzzles', opening: 'Opening tactics', sacrifice: 'Sacrifices',
    promotion: 'Promotion', advanced: 'Advanced combinations',
  };
  return map[id] ?? id;
}

export const PUZZLE_CATEGORIES = [
  'mate-in-1', 'mate-in-2', 'mate-in-3', 'best-move', 'fork', 'pin', 'skewer', 'discovered-attack',
  'deflection', 'defensive', 'endgame', 'opening', 'sacrifice', 'promotion', 'advanced',
] as const;

export interface PuzzleSummary {
  total: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  avgTimeMs: number | null;
  currentStreak: number;
  bestStreak: number;
  rating: number | null;
  ratingPeak: number | null;
  byCategory: Record<string, { attempts: number; correct: number; accuracy: number }>;
  weakestCategory: string | null;
}

export function puzzleSummary(db: DB, userId: string): PuzzleSummary {
  const attempts = db.puzzleAttempts.filter((a) => a.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const correct = attempts.filter((a) => a.success).length;
  let currentStreak = 0;
  for (const a of attempts) {
    if (a.success) currentStreak += 1;
    else break;
  }
  let bestStreak = 0;
  let run = 0;
  for (const a of [...attempts].reverse()) {
    if (a.success) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else run = 0;
  }
  const byCategory: Record<string, { attempts: number; correct: number; accuracy: number }> = {};
  for (const a of attempts) {
    const p = PUZZLE_BY_ID[a.puzzleId];
    if (!p) continue;
    for (const c of p.categories) {
      if (!byCategory[c]) byCategory[c] = { attempts: 0, correct: 0, accuracy: 0 };
      byCategory[c].attempts += 1;
      if (a.success) byCategory[c].correct += 1;
      byCategory[c].accuracy = (byCategory[c].correct / byCategory[c].attempts) * 100;
    }
  }
  const eligible = Object.entries(byCategory).filter(([, v]) => v.attempts >= 3).sort((a, b) => a[1].accuracy - b[1].accuracy);
  const rating = db.ratings[userId]?.puzzle?.rating ?? null;
  return {
    total: attempts.length,
    correct,
    incorrect: attempts.length - correct,
    accuracy: attempts.length ? (correct / attempts.length) * 100 : 0,
    avgTimeMs: attempts.length ? attempts.reduce((s, a) => s + a.timeMs, 0) / attempts.length : null,
    currentStreak,
    bestStreak,
    rating,
    ratingPeak: db.ratings[userId]?.puzzle?.peak ?? null,
    byCategory,
    weakestCategory: eligible[0]?.[0] ?? null,
  };
}

/** Deterministic daily puzzle index from the date. */
export function dailyPuzzle(date = new Date()): PuzzleData {
  const key = Number(date.toISOString().slice(0, 10).replace(/-/g, ''));
  return PUZZLES[key % PUZZLES.length];
}

/** Pick a personalised puzzle: from the user's saved mistakes as a starting position. */
export function mistakePracticeFromReview(review: ReviewSummary | undefined): number | null {
  if (!review) return null;
  return review.totalBlunders + review.totalMistakes + review.totalMissedWins;
}

export function getLevel(xp: number): { level: number; title: string; progress: number; nextXp: number } {
  const level = Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 70)) + 1);
  const currentFloor = 70 * (level - 1) ** 2;
  const nextFloor = 70 * level ** 2;
  const progress = Math.min(100, ((xp - currentFloor) / Math.max(1, nextFloor - currentFloor)) * 100);
  const titles = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King', 'Grandmaster'];
  return { level, title: titles[Math.min(titles.length - 1, Math.floor((level - 1) / 3))], progress, nextXp: nextFloor };
}

export function profileRatingLine(db: DB, user: UserProfile): string {
  const r = db.ratings[user.id];
  if (!r) return 'New player';
  const parts: string[] = [];
  if (r.blitz.rating) parts.push(`Blitz ${r.blitz.rating}`);
  if (r.rapid.rating) parts.push(`Rapid ${r.rapid.rating}`);
  if (!parts.length) parts.push('Unrated · practice games do not change chess ratings');
  return parts.join(' · ');
}
