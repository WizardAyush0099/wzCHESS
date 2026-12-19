import type { DB } from '../types';
import { puzzleSummary, summarizeGames, getUserGames, reviewInsights } from './stats';
import { addXp, notify } from './notify';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
  xp: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-game', name: 'First Move', description: 'Complete your first standard game on wzChess.', icon: 'Flag', tier: 'bronze', xp: 25 },
  { id: 'first-victory', name: 'First Victory', description: 'Win your first standard game.', icon: 'Trophy', tier: 'bronze', xp: 40 },
  { id: 'first-checkmate', name: 'First Checkmate', description: 'Win a game by checkmate.', icon: 'Crown', tier: 'bronze', xp: 50 },
  { id: 'first-review', name: 'Serious Student', description: 'Run a full game review on one of your games.', icon: 'Search', tier: 'bronze', xp: 40 },
  { id: 'brilliant-player', name: 'Brilliant Player', description: 'Save your first brilliant move.', icon: 'Sparkles', tier: 'silver', xp: 80 },
  { id: 'tactical-genius', name: 'Tactical Genius', description: 'Solve 10 puzzles correctly.', icon: 'Zap', tier: 'silver', xp: 80 },
  { id: 'blunder-recovery', name: 'Blunder Recovery', description: 'Win a reviewed game in which you made a blunder.', icon: 'HeartPulse', tier: 'silver', xp: 90 },
  { id: 'ten-game-streak', name: '10-Game Streak', description: 'Win 10 standard games in a row.', icon: 'Flame', tier: 'gold', xp: 150 },
  { id: 'hundred-games', name: 'Centurion', description: 'Play 100 standard games.', icon: 'Swords', tier: 'gold', xp: 200 },
  { id: 'puzzle-master', name: 'Puzzle Master', description: 'Reach a 1400 puzzle rating with 25 correct puzzles.', icon: 'Puzzle', tier: 'silver', xp: 100 },
  { id: 'opening-expert', name: 'Opening Expert', description: 'Complete two opening lessons or master three repertoire moves.', icon: 'BookOpen', tier: 'silver', xp: 90 },
  { id: 'endgame-specialist', name: 'Endgame Specialist', description: 'Complete two endgame training positions.', icon: 'Castle', tier: 'silver', xp: 90 },
  { id: 'bot-slayer', name: 'Bot Slayer', description: 'Defeat a wzChess bot other than MR Ayush.', icon: 'Bot', tier: 'silver', xp: 80 },
  { id: 'mr-ayush-challenger', name: 'MR Ayush Challenger', description: 'Face MR Ayush, THE UNBEATABLE, in a game.', icon: 'Skull', tier: 'gold', xp: 120 },
  { id: 'tournament-champion', name: 'Tournament Champion', description: 'Finish first in a wzChess tournament.', icon: 'Medal', tier: 'gold', xp: 180 },
  { id: 'club-member', name: 'Club Player', description: 'Join or create a club.', icon: 'Users', tier: 'bronze', xp: 35 },
  { id: 'social-circle', name: 'Good Company', description: 'Add your first friend.', icon: 'UserPlus', tier: 'bronze', xp: 35 },
];

export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/**
 * Evaluate all achievement conditions against recorded data and unlock new ones.
 * Call inside a mutateDB draft. Returns newly unlocked achievement ids.
 */
export function checkAchievements(draft: DB, userId: string): string[] {
  const already = new Set(draft.unlockedAchievements.filter((a) => a.userId === userId).map((a) => a.achievementId));
  const games = getUserGames(draft, userId);
  const summary = summarizeGames(games);
  const pz = puzzleSummary(draft, userId);
  const insights = reviewInsights(draft, userId, games);
  const progress = draft.coachProgress.filter((p) => p.userId === userId && p.completed);
  const repMastered = draft.repertoires.filter((r) => r.userId === userId).some((r) => Object.values(r.progress).some((v) => v.correct >= 3));
  const unlocked: string[] = [];

  const unlock = (id: string, condition: boolean) => {
    if (!condition || already.has(id)) return;
    const def = ACHIEVEMENT_BY_ID[id];
    if (!def) return;
    draft.unlockedAchievements.push({ id: `${userId}:${id}`, userId, achievementId: id, unlockedAt: new Date().toISOString() });
    already.add(id);
    addXp(draft, userId, def.xp, 'achievement', `Achievement unlocked: ${def.name}`);
    notify(draft, userId, 'achievement', `Achievement unlocked: ${def.name}`, `${def.description} +${def.xp} XP`, '/profile');
    unlocked.push(id);
  };

  unlock('first-game', games.length >= 1);
  unlock('first-victory', games.some((g) => g.result === 'win'));
  unlock('first-checkmate', games.some((g) => g.result === 'win' && g.reason === 'checkmate'));
  unlock('first-review', games.some((g) => draft.reviews[g.id]?.userId === userId));
  unlock('brilliant-player', draft.highlights.some((h) => h.userId === userId && h.classification === 'brilliant'));
  unlock('tactical-genius', pz.correct >= 10);
  unlock('blunder-recovery', games.some((g) => g.result === 'win' && draft.mistakes.some((m) => m.userId === userId && m.gameId === g.id && m.classification === 'blunder')));
  unlock('ten-game-streak', summary.currentStreak >= 10 || summary.bestStreak >= 10);
  unlock('hundred-games', games.length >= 100);
  unlock('puzzle-master', pz.correct >= 25 && (pz.rating ?? 0) >= 1400);
  unlock('opening-expert', progress.filter((p) => p.lessonId.startsWith('opening')).length >= 2 || repMastered);
  unlock('endgame-specialist', progress.filter((p) => p.lessonId.startsWith('endgame')).length >= 2);
  unlock('bot-slayer', games.some((g) => g.result === 'win' && (g.source === 'bot' || g.source === 'computer') && g.botId !== 'mr-ayush'));
  unlock('mr-ayush-challenger', games.some((g) => g.botId === 'mr-ayush'));
  unlock('tournament-champion', draft.activityLog.some((a) => a.userId === userId && a.kind === 'tournament-champion'));
  unlock('club-member', draft.clubMembers.some((m) => m.userId === userId));
  unlock('social-circle', draft.friendships.some((f) => f.status === 'accepted' && (f.requesterId === userId || f.addresseeId === userId)));
  // Keep referenced so future heuristic changes do not silently drift from UI metrics.
  void insights;
  return unlocked;
}
