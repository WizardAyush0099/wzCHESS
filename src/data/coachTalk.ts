import type { Classification } from '../types';

type CoachEvent = 'start' | 'end' | Classification;

/**
 * Legendary lines each coach says while a game is replayed move by move.
 * Every line is picked deterministically from the move, so stepping back and
 * forward always shows the same comment for the same move.
 */
export const COACH_LINES: Record<string, Partial<Record<CoachEvent, string[]>>> = {
  beginner: {
    start: [
      'Welcome to the board! Let us replay this game together, one move at a time.',
      'Take a deep breath. We will look at every move and learn something small from it.',
    ],
    brilliant: [
      'Oh, that is a beauty! A sacrifice that works — you should be proud of this one.',
      'Look at that! A brilliant idea, and the engine agrees.',
    ],
    great: ['That is a strong move. It changes the game in a good way.', 'Well done! This is the kind of move that wins games.'],
    best: ['Perfect. That is exactly the move the engine wanted.', 'Top choice! Your piece is doing the right job here.'],
    book: ['This is a known opening move. Good, you are following solid rules.', 'A book move — you are developing like a pro.'],
    inaccuracy: ['A small slip. Not a disaster — just a little piece of the plan was missed.', 'Close! A slightly better move was available here.'],
    mistake: ['This one gives away a safe position. Look at what the opponent can do next.', 'A mistake, but mistakes are how we learn. Check the board again.'],
    blunder: ['Ouch. This move loses material or the game. It happens — let us see why.', 'A big slip. Do not worry: the lesson here is easy to remember.'],
    'missed-win': ['You had a winning move here! Take a second look at the board.', 'A big chance went past. The winning idea was right there.'],
    'only-move': ['Only one move keeps you safe here. Good eyes if you found it.', 'Just one move works in this spot. That is a useful pattern to know.'],
    excellent: ['Very nice! Almost the best move on the board.', 'Good thinking — this move keeps everything safe.'],
    good: ['A sensible move. Nothing wrong with it, though there was a little more.', 'Solid choice. It keeps the game going.'],
    forced: ['Only one legal move here, so no choice at all. That is fine.', 'Forced move — nothing to worry about.'],
    end: [
      'What a good game to study! Remember one lesson from it and you are already better.',
      'Great job finishing the review. Every game teaches us something new.',
    ],
  },
  tactical: {
    start: [
      'Let us hunt. Checks, captures, threats — we will find every tactic in this game.',
      'Tactics time! Watch the forcing moves and the mistakes around them.',
    ],
    brilliant: [
      'Now THAT is a sacrifice! The engine confirms it — pure tactical fire.',
      'Brilliant! Give up material, take the game. This is why we calculate.',
    ],
    great: ['Boom! A forcing move that changes everything. Great find.', 'Strong! This is exactly how you punish a loose piece.'],
    best: ['Correct. Top engine move — sharp and precise.', 'Best move. No hesitation on this one.'],
    book: ['Theory. Fine, but do not switch off — tactics hide right after the book ends.', 'A known opening move. Now get ready for the real fight.'],
    inaccuracy: ['Small miss. One forcing move was stronger — check the checks first.', 'Slightly soft. Always scan captures before you settle.'],
    mistake: ['There it is — a tactical miss. A strong reply was waiting.', 'Mistake. The opponent had a forcing idea and this move allowed it.'],
    blunder: ['Blunder! A piece or a game just slipped. The tactic was right in front of us.', 'Ouch! That is the kind of move a forcing-move checklist catches.'],
    'missed-win': ['A winning tactic was on the board! Look at the checks and captures again.', 'You had the kill shot here. Missing it is painful but memorable.'],
    'only-move': ['Only move! Sharp calculation — everything else loses.', 'One move only, and it is not obvious. Great pattern recognition.'],
    excellent: ['Strong and practical. Almost the very best.', 'Very close to perfection. Keep that calculation going.'],
    good: ['Reasonable move. Next time look for a forcing option first.', 'Not bad. It works, but sharper tools were on the table.'],
    forced: ['Forced move. No calculation needed here.', 'Only one legal move — move on.'],
    end: [
      'Good review. Save the blunders, drill the tactics, and come back stronger.',
      'That is how you improve: find the forcing moves and cut the errors.',
    ],
  },
  opening: {
    start: [
      'Let us look at the opening first — where the plan starts and the pieces find their homes.',
      'Every game tells a story from move one. Let us read the opening together.',
    ],
    brilliant: ['A brilliant idea, and it grows straight out of the opening principles.', 'Magnificent! That sacrifice fits the position like a glove.'],
    great: ['A strong move that follows the logic of the opening. Well played.', 'Excellent judgement — this move improves your position at the right time.'],
    best: ['The engine approves. This fits the plan perfectly.', 'Top move — your pieces are working together here.'],
    book: ['Known theory! You are following a solid opening line.', 'This is a book move from a respected opening. Nice memory.'],
    inaccuracy: ['A small drift from the plan. Develop or castle before you attack.', 'Slightly off-principle — a developing move was stronger.'],
    mistake: ['This breaks the opening rules. Pieces need help, not pawn adventures.', 'A mistake. Remember: fight for the centre and castle early.'],
    blunder: ['A serious slip in the opening. Check what the opponent threatens before moving.', 'Ouch — this lets the opponent take over the centre and the game.'],
    'missed-win': ['There was a big chance here! The position was asking for a decisive idea.', 'A winning opportunity was missed — look at the pieces you could improve.'],
    'only-move': ['Only one move keeps the structure healthy here. Sharp.', 'Just one move holds the plan together. Good eye.'],
    excellent: ['Very good — it fits the opening plan nicely.', 'Strong choice. Your pieces are happy.'],
    good: ['A normal developing move. It is fine, though there was a sharper plan.', 'Reasonable. Keep asking what each piece wants.'],
    forced: ['Forced move. The position made the choice for you.', 'Only one legal move here.'],
    end: [
      'A very instructive game. Review the opening lines and try them in the Opening Trainer.',
      'Good replay. Take one opening idea from this game into your next one.',
    ],
  },
  endgame: {
    start: [
      'Let us examine this game with an endgame eye — precision first, then everything else.',
      'Review time. We will look for exact technique and missed chances.',
    ],
    brilliant: ['A precise sacrifice that works to the last detail. Excellent calculation.', 'Brilliant — the kind of move that turns a difficult position into a win.'],
    great: ['Strong and exact. That is how endgames are won.', 'Very good! The position rewarded your technique.'],
    best: ['Correct. The engine and good technique agree.', 'Best move — precise play.'],
    book: ['Opening theory. The real work begins when the pieces come off.', 'A known move. Remember, the endgame is where the points are.'],
    inaccuracy: ['A small loss of precision. Activate the king or improve your worst piece instead.', 'Slightly imprecise — exact play was available.'],
    mistake: ['A mistake. In the endgame, one slip decides everything.', 'This gives up the advantage. Slow down and check every king move.'],
    blunder: ['A blunder. In the endgame there is no time to recover from this.', 'Serious error. Calculate twice before you move a piece away.'],
    'missed-win': ['A winning technique was right here. You must convert these positions.', 'A chance missed. Remember the key idea: king first, pawns second.'],
    'only-move': ['Only move. That is exact endgame play.', 'One move keeps the win. Perfect technique.'],
    excellent: ['Good technique — very close to the best.', 'Almost exact. Keep it simple and precise.'],
    good: ['A reasonable move, but more precise play existed.', 'Acceptable, though the endgame rewards accuracy.'],
    forced: ['Only one legal move. Nothing to decide.', 'Forced. The board chose for you.'],
    end: ['A useful review. Practise this ending in the Endgame Trainer.', 'Good game to study. Precision in the endgame turns draws into wins.'],
  },
  advanced: {
    start: [
      'Let us read this game in layers: structure, plans, and the moment the balance changed.',
      'A good review asks why, not only what. Let us begin with move one.',
    ],
    brilliant: ['A remarkable idea — it looks like a sacrifice, but it is pure strategy.', 'Brilliant. That move solves three problems at once.'],
    great: ['A purposeful move. It improves the worst piece and answers the threat.', 'Strong. The position changed because of this decision.'],
    best: ['The most consistent move. It follows the logic of the position.', 'Engine-approved and strategically sound.'],
    book: ['A principled opening move. The plan matters more than the memory.', 'Theory — now ask what the position is asking of your pieces.'],
    inaccuracy: ['A small loss of harmony. The pieces were slightly better coordinated elsewhere.', 'Slightly passive — a more active plan was available.'],
    mistake: ['This weakens a structure or leaves a piece offside. What was the opponent threatening?', 'A mistake. The position needed a quieter, more precise idea here.'],
    blunder: ['A serious misjudgement. The tactical reality did not match the plan.', 'Blunder — this is why we check forcing replies before committing.'],
    'missed-win': ['A decisive idea was available. You had the advantage and let it go.', 'A winning chance missed. Compare the position now with the best line.'],
    'only-move': ['Only move! A fine example of precise, forced calculation.', 'Just one move maintains the balance. Good perception.'],
    excellent: ['Very good — almost optimal, and easy to understand.', 'A strong, logical move.'],
    good: ['A natural move, though a deeper plan existed.', 'Solid, but ask whether you improved your worst piece first.'],
    forced: ['Forced. The choice was made earlier.', 'Only one legal move here.'],
    end: ['A rich game to study. Pick one strategic idea and test it in your next game.', 'Good review. Remember: plans grow from structures.'],
  },
  review: {
    start: [
      'Let us go through the game together. The engine classifies every move; I will help you read the story.',
      'Time to review. Watch the turning points: the best moves and the moments that decided it.',
    ],
    brilliant: [
      'A brilliant move — a sound sacrifice the engine confirms as best. This goes to your highlights.',
      'Brilliant! This is the kind of move that stays in the memory. Saved to your highlights.',
    ],
    great: ['A great move — it swings the evaluation in your favour.', 'Excellent! This changed the course of the game.'],
    best: ['Best move. Clean and precise.', 'The engine’s top choice. Keep doing this.'],
    book: ['A book move from the opening. Nothing to worry about here.', 'Known theory. Your accuracy is not affected by this move.'],
    inaccuracy: ['A small inaccuracy. It costs a little evaluation, but it is easy to fix.', 'Slightly imprecise — the engine had a sharper move.'],
    mistake: ['A mistake. This is one of the moves saved to your Mistake Trainer for practice.', 'This move gives up a real advantage. Let us practise the better move.'],
    blunder: ['A blunder. This is the kind of move that decides games — and it is saved for you to practise.', 'A big error. Do not feel bad: fix it once in the Mistake Trainer and it is yours.'],
    'missed-win': ['You had a winning chance here. These count too — let us practise the finishing move.', 'A missed win. The opportunity was real; the best line shows the way.'],
    'only-move': ['Only move — the engine confirms nothing else holds the position.', 'A precise, unique move. Strong calculation.'],
    excellent: ['An excellent move, very close to the engine’s best.', 'Strong and clean. Your accuracy thanks you.'],
    good: ['A reasonable move, slightly below the best.', 'Solid, with a little room to improve.'],
    forced: ['The only legal move, so it is not counted as a choice.', 'Forced move — no accuracy penalty here.'],
    end: [
      'That is the full review. Your mistakes are saved for practice and your highlights are ready to revisit.',
      'Review complete. Play another game and I will compare your progress.',
    ],
  },
};

/** Pick the coach who fits this move best. */
export function coachForMove(classification: string, phase: string): string {
  if (classification === 'book') return 'opening';
  if (classification === 'brilliant' || classification === 'great' || classification === 'only-move') return 'tactical';
  if (classification === 'blunder' || classification === 'mistake' || classification === 'inaccuracy' || classification === 'missed-win') return 'review';
  if (phase === 'endgame') return 'endgame';
  if (phase === 'opening') return 'beginner';
  return 'advanced';
}

/** One coach line for an event. The same seed always returns the same line. */
export function coachLine(coachId: string, event: CoachEvent, seed = 0): string {
  const coach = COACH_LINES[coachId] ?? COACH_LINES.review;
  const lines = coach[event] ?? coach.good ?? coach.best ?? coach.start ?? [];
  if (!lines.length) return '';
  const idx = Math.abs(Math.floor(seed)) % lines.length;
  return lines[idx];
}
