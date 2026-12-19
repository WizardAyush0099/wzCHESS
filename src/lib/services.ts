import type {
  Collection, Color, GameRecord, GameReview, Highlight, Mistake, Preferences, PuzzleAttempt, UserProfile,
} from '../types';
import { DEFAULT_PREFERENCES, mutateDB } from './db';
import { addXp, notify } from './notify';
import { checkAchievements } from './achievements';
import { uid } from './chess';
import { getDB } from './db';

export function saveGameRecord(game: GameRecord): void {
  mutateDB((draft) => {
    if (draft.games.some((g) => g.id === game.id)) return;
    draft.games.unshift(game);
    const xp = game.result === 'win' ? 12 : game.result === 'draw' ? 6 : 3;
    addXp(draft, game.userId, xp, 'game', `${game.result === 'win' ? 'Win' : game.result === 'draw' ? 'Draw' : 'Loss'} vs ${game.opponentName}`);
    if (game.variant === 'standard') checkAchievements(draft, game.userId);
  });
}

export function deleteGameRecord(userId: string, gameId: string): void {
  mutateDB((draft) => {
    const game = draft.games.find((g) => g.id === gameId && g.userId === userId);
    if (!game) return;
    draft.games = draft.games.filter((g) => g.id !== gameId);
    delete draft.reviews[gameId];
    draft.highlights = draft.highlights.filter((h) => !(h.gameId === gameId && h.userId === userId));
    draft.mistakes = draft.mistakes.filter((m) => !(m.gameId === gameId && m.userId === userId));
  });
}

function isHighlightWorthy(m: GameReview['moves'][number]): boolean {
  if (m.classification === 'brilliant' || m.classification === 'great') return true;
  if (m.classification === 'best') {
    if (m.san.includes('#')) return true;
    if (m.isSacrifice) return true;
    // A best move that swings a losing position into a winning one.
    if (m.evalBefore * (m.color === 'w' ? 1 : -1) <= -150 && m.evalAfter * (m.color === 'w' ? 1 : -1) >= 150) return true;
  }
  return false;
}

export function saveReview(review: GameReview): { newHighlights: number; newMistakes: number } {
  let newHighlights = 0;
  let newMistakes = 0;
  mutateDB((draft) => {
    const game = draft.games.find((g) => g.id === review.gameId);
    if (!game) return;
    const firstReview = !draft.reviews[game.id];
    draft.reviews[game.id] = review;
    game.reviewed = true;
    game.accuracy = Math.round((game.playerColor === 'w' ? review.summary.whiteAccuracy : review.summary.blackAccuracy) * 10) / 10;

    for (const m of review.moves) {
      if (isHighlightWorthy(m)) {
        const id = `${game.id}:h:${m.ply}`;
        if (!draft.highlights.some((h) => h.id === id)) {
          const tags: string[] = [m.classification];
          if (m.isSacrifice) tags.push('sacrifice');
          if (m.san.includes('#')) tags.push('checkmate');
          if (m.san.includes('+')) tags.push('check');
          if (m.classification === 'best') tags.push('tactical');
          if (m.phase === 'endgame') tags.push('endgame');
          const h: Highlight = {
            id, userId: game.userId, gameId: game.id, ply: m.ply, moveNumber: m.moveNumber, color: m.color,
            san: m.san, uci: m.uci, fenBefore: m.fenBefore, fenAfter: m.fenAfter, classification: m.classification,
            explanation: m.explanation, bestLine: m.bestLine, opponentName: game.opponentName,
            openingName: game.openingName, playedAt: game.createdAt, tags, note: '', collectionId: null,
          };
          draft.highlights.push(h);
          newHighlights += 1;
        }
      }
      if (m.classification === 'inaccuracy' || m.classification === 'mistake' || m.classification === 'blunder' || m.classification === 'missed-win') {
        const id = `${game.id}:m:${m.ply}`;
        if (!draft.mistakes.some((x) => x.id === id)) {
          const mistake: Mistake = {
            id, userId: game.userId, gameId: game.id, ply: m.ply, moveNumber: m.moveNumber, color: m.color,
            san: m.san, uci: m.uci, fenBefore: m.fenBefore, fenAfter: m.fenAfter, classification: m.classification,
            cpLoss: m.cpLoss, bestMove: m.bestMove, bestSan: m.bestSan, explanation: m.explanation,
            opponentName: game.opponentName, openingName: game.openingName, playedAt: game.createdAt, attempts: 0, solved: false,
          };
          draft.mistakes.push(mistake);
          newMistakes += 1;
        }
      }
    }

    if (firstReview) {
      addXp(draft, game.userId, 15, 'review', `Reviewed game vs ${game.opponentName}`);
      notify(
        draft, game.userId, 'analysis', 'Game review complete',
        `Accuracy: White ${review.summary.whiteAccuracy.toFixed(1)}% · Black ${review.summary.blackAccuracy.toFixed(1)}%. ${review.summary.totalBrilliant} brilliant, ${review.summary.totalBlunders} blunder${review.summary.totalBlunders === 1 ? '' : 's'} found.`,
        `/review/${game.id}`,
      );
    }
    checkAchievements(draft, game.userId);
  });
  return { newHighlights, newMistakes };
}

export function updateHighlight(userId: string, highlightId: string, patch: { note?: string; collectionId?: string | null }): void {
  mutateDB((draft) => {
    const h = draft.highlights.find((x) => x.id === highlightId && x.userId === userId);
    if (!h) return;
    if (patch.note !== undefined) h.note = patch.note;
    if (patch.collectionId !== undefined) h.collectionId = patch.collectionId;
  });
}

export function deleteHighlight(userId: string, highlightId: string): void {
  mutateDB((draft) => {
    draft.highlights = draft.highlights.filter((h) => !(h.id === highlightId && h.userId === userId));
  });
}

export function createCollection(userId: string, name: string, description = '', color = '#1f925d'): Collection | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const col: Collection = { id: uid('col'), userId, name: trimmed, description, color, createdAt: new Date().toISOString() };
  mutateDB((draft) => {
    draft.collections.push(col);
  });
  return col;
}

export function deleteCollection(userId: string, collectionId: string): void {
  mutateDB((draft) => {
    draft.collections = draft.collections.filter((c) => !(c.id === collectionId && c.userId === userId));
    draft.highlights.forEach((h) => {
      if (h.userId === userId && h.collectionId === collectionId) h.collectionId = null;
    });
  });
}

export function recordMistakeAttempt(userId: string, mistakeId: string, solved: boolean): void {
  mutateDB((draft) => {
    const m = draft.mistakes.find((x) => x.id === mistakeId && x.userId === userId);
    if (!m) return;
    m.attempts += 1;
    if (solved) m.solved = true;
    addXp(draft, userId, solved ? 10 : 2, 'mistake-practice', solved ? `Solved mistake from move ${m.moveNumber}` : `Practised mistake from move ${m.moveNumber}`);
  });
}

export function recordPuzzleAttempt(input: {
  userId: string;
  puzzleId: string;
  puzzleRating: number;
  success: boolean;
  timeMs: number;
  mode: string;
}): PuzzleAttempt | null {
  let created: PuzzleAttempt | null = null;
  mutateDB((draft) => {
    const ratings = draft.ratings[input.userId];
    if (!ratings) return;
    const before = ratings.puzzle.rating ?? 1200;
    const expected = 1 / (1 + 10 ** ((input.puzzleRating - before) / 400));
    const score = input.success ? 1 : 0;
    const k = input.mode === 'rush' || input.mode === 'streak' ? 16 : ratings.puzzle.games < 10 ? 40 : 24;
    const delta = Math.round(k * (score - expected));
    const after = Math.max(400, Math.min(3000, before + delta));
    ratings.puzzle.rating = after;
    ratings.puzzle.games += 1;
    ratings.puzzle.peak = Math.max(ratings.puzzle.peak ?? after, after);
    ratings.history.push({ date: new Date().toISOString(), rating: after, category: 'puzzle' });
    if (ratings.history.length > 500) ratings.history = ratings.history.slice(-500);
    created = {
      id: uid('pz'), userId: input.userId, puzzleId: input.puzzleId, puzzleRating: input.puzzleRating,
      userRatingBefore: before, userRatingAfter: after, success: input.success, timeMs: input.timeMs, mode: input.mode,
      createdAt: new Date().toISOString(),
    };
    draft.puzzleAttempts.unshift(created);
    if (draft.puzzleAttempts.length > 2000) draft.puzzleAttempts.length = 2000;
    addXp(draft, input.userId, input.success ? 10 : 2, 'puzzle', `${input.success ? 'Solved' : 'Missed'} puzzle (${input.puzzleRating})`);
    const prevPeak = before;
    if (before < 1400 && after >= 1400) {
      notify(draft, input.userId, 'rating', 'New puzzle rating milestone', `You crossed 1400 in puzzles. Current puzzle rating: ${after}.`, '/stats');
    }
    void prevPeak;
    checkAchievements(draft, input.userId);
  });
  return created;
}

/** Record one lesson step as complete. Returns true when the lesson just became complete. */
export function completeCoachStep(userId: string, coachId: string, lessonId: string, stepId: string, totalSteps: number): boolean {
  let newlyCompleted = false;
  mutateDB((draft) => {
    let p = draft.coachProgress.find((x) => x.userId === userId && x.coachId === coachId && x.lessonId === lessonId);
    if (!p) {
      p = { id: uid('cp'), userId, coachId, lessonId, completedSteps: [], completed: false, lastActiveAt: new Date().toISOString() };
      draft.coachProgress.push(p);
    }
    const isNew = !p.completedSteps.includes(stepId);
    if (isNew) {
      p.completedSteps.push(stepId);
      addXp(draft, userId, 5, 'lesson', `Lesson step completed (${lessonId})`);
      if (!p.completed && p.completedSteps.length >= totalSteps) {
        p.completed = true;
        newlyCompleted = true;
        addXp(draft, userId, 20, 'lesson', `Completed lesson: ${lessonId}`);
        notify(draft, userId, 'system', 'Lesson complete', `You completed ${lessonId.replace(/-/g, ' ')}. +20 XP`, '/lessons');
      }
    }
    p.lastActiveAt = new Date().toISOString();
    checkAchievements(draft, userId);
  });
  return newlyCompleted;
}

export function markNotificationRead(userId: string, id: string): void {
  mutateDB((draft) => {
    const n = draft.notifications.find((x) => x.id === id && x.userId === userId);
    if (n) n.read = true;
  });
}

export function markAllNotificationsRead(userId: string): void {
  mutateDB((draft) => {
    draft.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
  });
}

export function deleteNotification(userId: string, id: string): void {
  mutateDB((draft) => {
    draft.notifications = draft.notifications.filter((n) => !(n.id === id && n.userId === userId));
  });
}

export function updateProfileData(userId: string, patch: Partial<Pick<UserProfile, 'displayName' | 'username' | 'bio' | 'country' | 'experience' | 'playingStyle' | 'isPublic' | 'avatarUrl' | 'avatarColor' | 'coverUrl' | 'onboardingComplete' | 'title'>>): { ok: boolean; error?: string } {
  let error: string | undefined;
  mutateDB((draft) => {
    const user = draft.users.find((u) => u.id === userId);
    if (!user) {
      error = 'Profile not found.';
      return;
    }
    if (patch.username !== undefined && patch.username !== user.username) {
      const wanted = patch.username.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(wanted)) {
        error = 'Username must be 3–20 characters: letters, numbers or underscore.';
        return;
      }
      if (draft.users.some((u) => u.id !== userId && u.username.toLowerCase() === wanted)) {
        error = 'That username is already taken.';
        return;
      }
      user.username = wanted;
    }
    const allowed = ['displayName', 'bio', 'country', 'experience', 'playingStyle', 'isPublic', 'avatarUrl', 'avatarColor', 'coverUrl', 'onboardingComplete', 'title'] as const;
    for (const key of allowed) {
      const value = patch[key];
      if (value !== undefined) (user as unknown as Record<string, unknown>)[key] = value;
    }
  });
  return error ? { ok: false, error } : { ok: true };
}

export function updatePreferencesData(userId: string, patch: Partial<Preferences>): void {
  mutateDB((draft) => {
    const current = draft.preferences[userId] ?? structuredClone(DEFAULT_PREFERENCES);
    draft.preferences[userId] = { ...current, ...patch, notifications: { ...current.notifications, ...(patch.notifications ?? {}) } };
  });
}

export function resetProgressData(userId: string): void {
  mutateDB((draft) => {
    draft.games = draft.games.filter((g) => g.userId !== userId);
    draft.puzzleAttempts = draft.puzzleAttempts.filter((p) => p.userId !== userId);
    draft.highlights = draft.highlights.filter((h) => h.userId !== userId);
    draft.mistakes = draft.mistakes.filter((m) => m.userId !== userId);
    draft.coachProgress = draft.coachProgress.filter((c) => c.userId !== userId);
    draft.notifications = draft.notifications.filter((n) => n.userId !== userId);
    for (const id of Object.keys(draft.reviews)) {
      if (draft.reviews[id].userId === userId) delete draft.reviews[id];
    }
  });
}

export function deleteAccountData(user: UserProfile): void {
  mutateDB((draft) => {
    draft.users = draft.users.filter((u) => u.id !== user.id);
    delete draft.preferences[user.id];
    delete draft.ratings[user.id];
    draft.games = draft.games.filter((g) => g.userId !== user.id);
    draft.highlights = draft.highlights.filter((h) => h.userId !== user.id);
    draft.mistakes = draft.mistakes.filter((m) => m.userId !== user.id);
    draft.puzzleAttempts = draft.puzzleAttempts.filter((p) => p.userId !== user.id);
    draft.notifications = draft.notifications.filter((n) => n.userId !== user.id);
    draft.messages = draft.messages.filter((m) => m.fromUserId !== user.id && m.toUserId !== user.id);
    draft.coachProgress = draft.coachProgress.filter((c) => c.userId !== user.id);
    draft.repertoires = draft.repertoires.filter((r) => r.userId !== user.id);
    draft.friendships = draft.friendships.filter((f) => f.requesterId !== user.id && f.addresseeId !== user.id);
    draft.clubMembers = draft.clubMembers.filter((c) => c.userId !== user.id);
    draft.blockedUsers = draft.blockedUsers.filter((b) => b.userId !== user.id && b.blockedUserId !== user.id);
  });
}

/** Convenience selector used in several pages. */
export function currentPrefs(userId: string | undefined): Preferences {
  if (!userId) return DEFAULT_PREFERENCES;
  return getDB().preferences[userId] ?? DEFAULT_PREFERENCES;
}

export function reportUser(reporterId: string, targetUserId: string | null, targetName: string, category: string, details: string): void {
  mutateDB((draft) => {
    draft.reports.unshift({
      id: uid('rep'), reporterId, targetUserId, targetName, category, details, status: 'open', createdAt: new Date().toISOString(),
    });
    notify(draft, reporterId, 'system', 'Report received', 'Thank you. Our moderation team will review this report.', null);
  });
}

export function toggleBlock(userId: string, blockedUserId: string): boolean {
  let blocked = false;
  mutateDB((draft) => {
    const existing = draft.blockedUsers.find((b) => b.userId === userId && b.blockedUserId === blockedUserId);
    if (existing) {
      draft.blockedUsers = draft.blockedUsers.filter((b) => b.id !== existing.id);
    } else {
      draft.blockedUsers.push({ id: uid('blk'), userId, blockedUserId, createdAt: new Date().toISOString() });
      blocked = true;
    }
  });
  return blocked;
}

export function isBlockedEitherWay(userId: string, otherId: string): boolean {
  return getDB().blockedUsers.some((b) => (b.userId === userId && b.blockedUserId === otherId) || (b.userId === otherId && b.blockedUserId === userId));
}

export function colorsForUser(color: Color) {
  return color === 'w' ? { white: 'You', black: 'Opponent' } : { white: 'Opponent', black: 'You' };
}
