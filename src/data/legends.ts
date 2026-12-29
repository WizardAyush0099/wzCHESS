import type { BotProfile } from '../types';
import type { Coach } from './learn';
import { COACH_LINES } from './coachTalk';

export interface LegendInfo {
  id: string;
  name: string;
  country: string;
  flag: string;
  years: string;
  peakElo: number;
  style: string;
  bio: string;
  engine: BotProfile['engine'];
  accent: string;
  lines: {
    intro: string[];
    blunder: string[];
    great: string[];
    botCheck: string[];
    botCapture: string[];
    chatter: string[];
    win: string[];
    loss: string[];
    draw: string[];
  };
}

/** Real-life chess legends. The engine is tuned to a similar strength and style. */
export const LEGENDS: LegendInfo[] = [
  {
    id: 'carlsen', name: 'Magnus Carlsen', country: 'Norway', flag: '🇳🇴', years: '2005–present', peakElo: 2882,
    style: 'Universal. Grinds every endgame, plays on forever.',
    bio: 'World Champion 2013–2023 and the highest-rated player in history. He squeezes tiny advantages and never gives up a drawish position.',
    engine: { skill: 20, depth: 16, movetime: 1200, randomness: 0.02, aggression: 0.45 }, accent: '#c8a64b',
    lines: {
      intro: ['Let us play. I will keep pressing until the very last pawn.', 'A game against you? Good. I love a long fight.'],
      blunder: ['Thank you. I will convert this slowly.', 'That mistake is enough. I do not let go of advantages.'],
      great: ['Good move. You made me think.', 'That was precise. Keep it up.'],
      botCheck: ['Check. Small steps win games.', 'Your king should move now.'],
      botCapture: ['I will take that piece and keep squeezing.', 'Material first, then technique.'],
      chatter: ['The position is slightly better for me. Slightly is enough.', 'Endgames are where I feel at home.', 'No rush. The pressure is growing.'],
      win: ['Good game. You made me work for it.', 'The grind worked today. Rematch?'],
      loss: ['Well played. You out-calculated me today.', 'A fair loss. I will come back sharper.'],
      draw: ['A draw. Fair result.', 'Balanced game. Good fight.'],
    },
  },
  {
    id: 'kasparov', name: 'Garry Kasparov', country: 'Russia', flag: '🇷🇺', years: '1978–2005', peakElo: 2851,
    style: 'Dynamic attacking chess. Sacrifices, initiative, pressure.',
    bio: 'World Champion 1985–2000 and world number one for 255 months. Famous for fierce attacks and deep opening preparation.',
    engine: { skill: 20, depth: 15, movetime: 1100, randomness: 0.08, aggression: 0.85 }, accent: '#d14a45',
    lines: {
      intro: ['Attack! That is the only way to play chess.', 'Sit down. Today we fight for the initiative.'],
      blunder: ['A mistake! Now the attack begins.', 'I saw that instantly. Your king is in danger.'],
      great: ['Strong! That is the Kasparov spirit.', 'Good move. You are not afraid of a fight.'],
      botCheck: ['Check! The attack comes first.', 'Your king must run. Keep running.'],
      botCapture: ['The piece is mine. Now for the king.', 'Material opens lines. Lines win games.'],
      chatter: ['Initiative is worth more than a pawn.', 'I prepared for this position years ago.', 'The board is on fire. I like it.'],
      win: ['A fine attack, as expected.', 'That is how you play for the win. Good game.'],
      loss: ['You played with courage. Respect.', 'A strong game. You deserved the point.'],
      draw: ['A draw. I wanted more, but fair.', 'Balanced. Next time the attack lands.'],
    },
  },
  {
    id: 'fischer', name: 'Bobby Fischer', country: 'USA', flag: '🇺🇸', years: '1955–1972', peakElo: 2785,
    style: 'Crystal-clear precision. No weaknesses, no mercy.',
    bio: 'World Champion 1972 and one of the most accurate players ever. He played simple, healthy chess and punished every mistake.',
    engine: { skill: 20, depth: 14, movetime: 1000, randomness: 0.04, aggression: 0.7 }, accent: '#3a7bc4',
    lines: {
      intro: ['Let us see if you can keep up with precise chess.', 'No tricks. Just good moves. Begin.'],
      blunder: ['That loses. The rest is technique.', 'A clear error. I will not miss it.'],
      great: ['Good. That is a real move.', 'Precise. I respect that.'],
      botCheck: ['Check. Your king has no peace.', 'The king must move. Think carefully.'],
      botCapture: ['I will take it. Every piece counts.', 'A free piece is a won game.'],
      chatter: ['The best move is usually the simple one.', 'One weakness is enough to lose a game.', 'I calculate until the position is clear.'],
      win: ['A clean win. Good game.', 'Precision wins again.'],
      loss: ['You were stronger today. Well played.', 'A deserved loss. I should have calculated deeper.'],
      draw: ['A draw. Neither of us made a real mistake.', 'Fair. Next time I will push harder.'],
    },
  },
  {
    id: 'tal', name: 'Mikhail Tal', country: 'Latvia', flag: '🇱🇻', years: '1949–1992', peakElo: 2705,
    style: 'The Magician from Riga. Wild sacrifices and unstoppable attacks.',
    bio: 'World Champion 1960, famous for fearless sacrifices and sharp attacking play. Many of his combinations were impossible to calculate fully.',
    engine: { skill: 17, depth: 12, movetime: 800, randomness: 0.32, aggression: 0.98 }, accent: '#8d76e0',
    lines: {
      intro: ['You want a quiet game? Too bad! I already feel a sacrifice coming.', 'Ah, the board is full of possibilities. Let us make it wild!'],
      blunder: ['A slip? Now I sacrifice everything and chase your king!', 'Thank you! The attack writes itself.'],
      great: ['Beautiful! You have the soul of an attacker.', 'A bold move. I did not expect it.'],
      botCheck: ['Check! The king is invited to the dance.', 'Your king is running. But where to?'],
      botCapture: ['Sacrifice accepted. Now comes the storm.', 'I take, I give, I attack!'],
      chatter: ['Who needs material when you have the initiative?', 'You do not have to be right. You have to be dangerous.', 'I do not calculate every line. I feel the fire.'],
      win: ['What a game! Did you enjoy the fireworks?', 'The Magician strikes again! Rematch, my friend.'],
      loss: ['Magnificent! You survived the storm and won.', 'A fine game. Today your magic was stronger.'],
      draw: ['A draw? Both kings survived the storm.', 'Peace today. Fire next time.'],
    },
  },
  {
    id: 'capablanca', name: 'José Raúl Capablanca', country: 'Cuba', flag: '🇨🇺', years: '1909–1942', peakElo: 2725,
    style: 'Effortless positional play. Endgame machine.',
    bio: 'World Champion 1921–1927. He made chess look simple: healthy pieces, safe king, and flawless endgame technique.',
    engine: { skill: 19, depth: 14, movetime: 1000, randomness: 0.03, aggression: 0.25 }, accent: '#d9a05b',
    lines: {
      intro: ['Chess is simple when every piece does its job. Shall we begin?', 'No need for drama. Small advantages are enough.'],
      blunder: ['That gives me a small edge. I will keep it to the end.', 'A slip. Now play simply and win the endgame.'],
      great: ['Very nice. Simple and strong.', 'An accurate move. Good judgement.'],
      botCheck: ['Check. The king should step aside.', 'A small check, a small step forward.'],
      botCapture: ['I will take the piece. Simplicity wins.', 'Thank you. Now the endgame is mine.'],
      chatter: ['Play the endgame first. The rest becomes easy.', 'A healthy position has no weak pawns.', 'Simplicity is the highest form of skill.'],
      win: ['A clean game. You have talent — keep studying the endgames.', 'Simple chess wins again. Good game.'],
      loss: ['Excellent play. You understood the position better than I did.', 'A deserved win. Well done.'],
      draw: ['A fair draw. Both of us played simply.', 'Even game. That is respectable.'],
    },
  },
  {
    id: 'anand', name: 'Viswanathan Anand', country: 'India', flag: '🇮🇳', years: '1984–present', peakElo: 2817,
    style: 'Lightning-fast calculation and sharp openings.',
    bio: 'World Champion 2000–2002 and 2007–2013. Known for speed, preparation and elegant attacking play.',
    engine: { skill: 20, depth: 14, movetime: 850, randomness: 0.06, aggression: 0.7 }, accent: '#3fbf83',
    lines: {
      intro: ['Namaste! Let us play a quick and sharp game.', 'I love fast chess. Let us see your ideas!'],
      blunder: ['Ah, that is a mistake. I will take the chance quickly.', 'Thank you — speed matters now.'],
      great: ['Very good! Fast and accurate.', 'That was a fine move. You made me pause.'],
      botCheck: ['Check! Speed is my friend.', 'Your king needs a safe square.'],
      botCapture: ['I will take it, quickly.', 'A piece is a piece. Now I keep the tempo.'],
      chatter: ['Tempo is everything in fast chess.', 'I check every forcing move first.', 'Good preparation makes the game easy.'],
      win: ['Good game! You have a sharp eye.', 'That was fun. Rematch?'],
      loss: ['Well played! You were faster today.', 'A good loss to learn from.'],
      draw: ['A draw. Good, sharp game.', 'Even result. Let us play again soon.'],
    },
  },
];

export function legendToProfile(l: LegendInfo): BotProfile {
  const r = l.lines;
  return {
    id: `legend-${l.id}`, name: l.name, title: `Chess Legend · Peak ${l.peakElo}`, avatar: '', image: '',
    accent: l.accent, description: l.bio, shortBio: `${l.style}`, difficulty: 'Legend',
    estimatedElo: `~${l.peakElo}`, style: l.style, personality: l.style, engine: l.engine, intro: r.intro,
    reactions: {
      start: r.intro, userBlunder: r.blunder, userCapture: ['A fair capture. Now it is my turn.', 'You took a piece. I accept the challenge.'],
      userCheck: ['Check! My king will move.', 'A good check. Let me defend.'],
      userGreat: r.great, chatter: r.chatter, botBlunder: ['A rare slip from me.', 'That was not precise. Punish it if you can.'],
      botCheck: r.botCheck, botCapture: r.botCapture, winning: r.chatter, losing: ['You are playing well. I need my best now.'],
      endWin: r.win, endLoss: r.loss, endDraw: r.draw,
      drawOffer: ['A draw? Accepted if you wish.', 'Fair enough. Let us share the point.'],
    },
  };
}

/* ------------------------------ Coach playable bots ------------------------------ */

const COACH_ENGINE: Record<string, BotProfile['engine']> = {
  beginner: { skill: 1, depth: 2, movetime: 200, randomness: 0.5, aggression: 0.3 },
  tactical: { skill: 9, depth: 8, movetime: 450, randomness: 0.15, aggression: 0.8 },
  opening: { skill: 8, depth: 7, movetime: 400, randomness: 0.1, aggression: 0.4 },
  endgame: { skill: 13, depth: 10, movetime: 650, randomness: 0.05, aggression: 0.2 },
  advanced: { skill: 15, depth: 12, movetime: 800, randomness: 0.05, aggression: 0.5 },
  review: { skill: 6, depth: 6, movetime: 350, randomness: 0.2, aggression: 0.4 },
};

const COACH_ELO: Record<string, number> = {
  beginner: 700, tactical: 1300, opening: 1400, endgame: 1700, advanced: 1900, review: 1100,
};

/** Turn a coach into a playable coach bot that teaches while you play. */
export function coachToProfile(coach: Coach): BotProfile {
  const lines = COACH_LINES[coach.id] ?? {};
  const take = (...keys: string[]) => keys.flatMap((k) => lines[k as keyof typeof lines] ?? []);
  const engine = COACH_ENGINE[coach.id] ?? COACH_ENGINE.review;
  const elo = COACH_ELO[coach.id] ?? 1100;
  return {
    id: `coach-${coach.id}`, name: `${coach.name} (Coach)`, title: coach.title, avatar: '', image: '',
    accent: coach.accent, description: coach.description, shortBio: coach.tagline, difficulty: coach.difficulty,
    estimatedElo: `~${elo}`, style: coach.style, personality: coach.style, engine, intro: lines.start ?? ['Let us play a game and learn together.'],
    reactions: {
      start: lines.start ?? ['Let us play a game and learn together.'],
      userBlunder: take('blunder', 'mistake', 'inaccuracy'),
      userCapture: ['A capture. Good — now check that your piece is safe.', 'You took a piece. Was there an even stronger move?'],
      userCheck: ['Check! A forcing move. Your opponent must answer it.', 'Good check. Look for the follow-up.'],
      userGreat: take('brilliant', 'great', 'best'),
      chatter: take('excellent', 'good', 'forced'),
      botBlunder: ['I made a slip there. Can you find the best reply?', 'That was not my best move. Try to punish it.'],
      botCheck: ['Check. Your king needs a safe square.', 'My move gives check. Stay calm and look for a reply.'],
      botCapture: ['I took the piece. Ask yourself: can you take back or create a threat?', 'Material changed. Recheck your plan.'],
      winning: take('inaccuracy', 'mistake'),
      losing: ['You are playing well! Keep the pressure on.', 'Good moves. Now convert your advantage carefully.'],
      endWin: lines.end ?? ['Good game! Let us review it together next.'],
      endLoss: lines.end ?? ['Well played! Let us review it together next.'],
      endDraw: lines.end ?? ['A fair draw. Let us review it together next.'],
      drawOffer: ['A draw? We can stop, or play on and learn more.', 'Accepted if you want to stop here.'],
    },
  };
}
