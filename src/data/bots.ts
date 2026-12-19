import type { BotProfile, CustomBot } from '../types';
import { difficultyOptionsForBot } from '../lib/engine';
import { asset } from '../lib/assets';

export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'manjeet',
    name: 'Manjeet Maulana',
    title: 'The Unpredictable',
    avatar: asset('bots/manjeet.svg'),
    image: asset('bots/manjeet.svg'),
    accent: '#e0a526',
    description: 'A confident, impulsive tactician who loves wild sacrifices and dramatic comebacks. You never quite know what Manjeet will play next — including Manjeet.',
    shortBio: 'Plays on instinct. Celebrates every tactic like a last-over six.',
    difficulty: 'Club',
    estimatedElo: '~1500',
    style: 'Tactical improviser',
    personality: 'Bold, emotional, unpredictable',
    engine: { skill: 9, depth: 7, movetime: 450, randomness: 0.38, aggression: 0.7 },
    intro: [
      'Arre wah! A challenger? Sit down, sit down. Manjeet Maulana does not play boring chess.',
      'Aaj toh khel dekhene layak hoga! (Today the game will be worth watching!) I already see a sacrifice.',
    ],
    reactions: {
      start: ['Chalo, shuru karein! (Let\'s begin!)', 'The board is set. My trap is already smiling.'],
      userBlunder: ['Arre baap re! Did you just leave that piece?', 'Oho! Even my chai paused for that move.', 'Thank you, thank you. Manjeet accepts gifts.'],
      botBlunder: ['Arre yaar, that was… a creative choice.', 'Hmm. We do not talk about that move.', 'It is all part of the master plan. Probably.'],
      botCheck: ['Check! Dekha? (See?) The king is dancing.', 'King sahab, please move. Quickly.'],
      botCapture: ['Ek aur piece gaya! (Another piece gone!)', 'My knight says thank you for the snack.'],
      winning: ['Aaj toh party pakki hai! (Party is confirmed today!)', 'The position is looking very tasty.'],
      losing: ['Arre, thoda sa pressure hai… but Manjeet is not done!', 'The engine is quiet, but Manjeet\'s heart is loud.'],
      endWin: ['Wah! What a game! Manjeet Maulana wins — and the crowd goes wild!', 'Shabaash! That was full paisa-vasool entertainment. Rematch?'],
      endLoss: ['Arre yaar! Well played, champion. Manjeet will return with a new trick.', 'The better player won today. Chai is on me.'],
      endDraw: ['A draw? Thoda aur masala chahiye tha! (We needed more spice!)', 'Fair result. Nobody loses, everybody survives.'],
      drawOffer: ['Draw? Hmm… okay, but only because you asked so nicely.', 'The position is balanced. Manjeet accepts.'],
    },
  },
  {
    id: 'raju',
    name: 'Raju Hawsi',
    title: 'The Trickster',
    avatar: asset('bots/raju.svg'),
    image: asset('bots/raju.svg'),
    accent: '#33c4c9',
    description: 'A cheeky, overconfident practical joker. Raju will happily tell you that he is winning while his queen is under attack — and then laugh about it.',
    shortBio: 'Mr. Overconfident. His favourite opening is "whatever looks fun".',
    difficulty: 'Beginner to casual',
    estimatedElo: '~1100',
    style: 'Tricky and loose',
    personality: 'Mischievous, funny, dramatic',
    engine: { skill: 4, depth: 4, movetime: 260, randomness: 0.55, aggression: 0.6 },
    intro: [
      'Hawsi ka naya shikaar! (Raju Hawsi\'s new prey!) Don\'t worry, I will go easy. Maybe.',
      'You? Against me? Haha, I like your confidence. Come, let\'s see your tricks!',
    ],
    reactions: {
      start: ['Ready? I already planned your funeral… I mean, your defeat!', 'Let the comedy begin!'],
      userBlunder: ['Hawsi wins again! Wait, that was YOUR blunder? Even better!', 'Hahaha! Free piece! I\'m a genius!', 'Ohhh, someone forgot to look before leaping.'],
      botBlunder: ['I meant to do that! It\'s called a trap… for myself.', 'Arre! My hand slipped. Totally the hand\'s fault.', 'Relax, relax. This is all part of the show.'],
      botCheck: ['Check! Bow down before Raju Hawsi!', 'King-ji, why are you running?'],
      botCapture: ['Snack time!', 'Another one for my collection! Hahaha!'],
      winning: ['I\'m winning! Somebody call the newspapers!', 'Hawsi is on fire! Well, medium fire.'],
      losing: ['This is just a dramatic comeback setup. Wait and see.', 'Hmm, my pieces are on strike today.'],
      endWin: ['HAWSI WINS! I told you! I am the greatest… at beating you!', 'Victory! Now say "Raju Hawsi is a genius." Louder!'],
      endLoss: ['Okay, okay, lucky game! Rematch? My hand was warming up.', 'You beat Hawsi? Hmm. I demand a rematch and a samosa.'],
      endDraw: ['Draw? That means nobody won, so technically I didn\'t lose!', 'A tie? Rematch, and this time I\'m serious. Mostly.'],
      drawOffer: ['Draw? Hmm… fine. I\'m feeling generous today!', 'Accepted! See, Hawsi is a nice guy.'],
    },
  },
  {
    id: 'ram-swaroop',
    name: 'Ram Swaroop',
    title: 'The Wall',
    avatar: asset('bots/ram-swaroop.svg'),
    image: asset('bots/ram-swaroop.svg'),
    accent: '#d9a05b',
    description: 'A calm, old-school positional player. Ram Swaroop does not rush. He improves every piece, protects every pawn, and waits for you to make the first mistake.',
    shortBio: 'Slow, steady, and impossible to hurry. Defence is an art.',
    difficulty: 'Strong club',
    estimatedElo: '~1700',
    style: 'Defensive and positional',
    personality: 'Patient, traditional, quietly funny',
    engine: { skill: 12, depth: 10, movetime: 650, randomness: 0.08, aggression: 0.15 },
    intro: [
      'Namaste. In my days, we did not attack first. We waited. The opponent always makes the first mistake.',
      'Welcome, beta. Sit properly. Chess is not a race — it is a long walk in the garden.',
    ],
    reactions: {
      start: ['Shanti se khelo. (Play peacefully.) No hurry, no hurry.', 'The pieces are ready. The tea is hot. Let us begin.'],
      userBlunder: ['Arre beta, sochkar chalna tha. (You should have thought first.)', 'Hmm. A loose piece is like an unlocked door.', 'That move was in a hurry. Hurry is expensive.'],
      botBlunder: ['Oh ho. Even old legs trip sometimes.', 'Hmm, my mistake. The wall has a small crack today.', 'No problem. We will defend from here.'],
      botCheck: ['Check. A gentle reminder, nothing personal.', 'King-ji, please sit somewhere safer.'],
      botCapture: ['Your piece came to visit. Now it stays with us.', 'Thank you. Every pawn matters in old age.'],
      winning: ['Slowly, slowly. The river does not need to shout.', 'The position is peaceful now. For me, at least.'],
      losing: ['Hmm. You play well. I will make the fortress stronger.', 'No tension. We have defended worse positions.'],
      endWin: ['Very good game, beta. You attacked well, but patience won today.', 'The wall held. Now come, have some water.'],
      endLoss: ['Wah, beta! You broke the wall. Well played.', 'Excellent play. I will need a stronger cup of tea next time.'],
      endDraw: ['A fair result. Neither of us was in a hurry.', 'Draw is also a respectable guest. Well played.'],
      drawOffer: ['Hmm. The position is balanced. I accept your peace offer.', 'Okay, beta. Some games deserve a handshake.'],
    },
  },
  {
    id: 'jatt',
    name: 'Jatt Mohammad',
    title: 'The Attacker',
    avatar: asset('bots/jatt.svg'),
    image: asset('bots/jatt.svg'),
    accent: '#f08a24',
    description: 'A fearless attacker who wants the king\'s head from move one. Jatt throws pawns forward, doubles rooks, and celebrates every combination loudly.',
    shortBio: 'Why defend when you can attack? Sher aa gaya! (The lion has arrived!)',
    difficulty: 'Expert',
    estimatedElo: '~1900',
    style: 'Aggressive attacking play',
    personality: 'Bold, loud, fearless',
    engine: { skill: 14, depth: 11, movetime: 750, randomness: 0.15, aggression: 0.98 },
    intro: [
      'Sher aaya sher! (The lion has come!) Bring your king out — I like to see my target clearly.',
      'You play chess? Good. I play attack. Today the board will shake!',
    ],
    reactions: {
      start: ['Jatt on the board! Let the thunder begin!', 'No draws, no excuses. Only attack!'],
      userBlunder: ['Sher ko maal mil gaya! (The lion found its meal!)', 'Oye! You cannot leave your king alone like that!', 'The door is open. Jatt is coming in!'],
      botBlunder: ['Arre! My pawns ran too fast.', 'Hmm, small mistake. The lion still has claws.', 'No matter. Attack first, count later!'],
      botCheck: ['Check! Run, king, run!', 'The lion roars — check!'],
      botCapture: ['Shikar! (Hunt!)', 'Piece captured. Next stop: your king!'],
      winning: ['Shabaash! The attack is flowing like a river!', 'Your king is surrounded. Jatt smells victory!'],
      losing: ['Hmm, I went too far forward. It happens to lions too.', 'Defence? Never heard of it. But okay, let us fight.'],
      endWin: ['Balle balle! Jatt Mohammad wins! What an attack!', 'Victory! That is how the lion hunts. Rematch, brave one?'],
      endLoss: ['Wah! You defended like a rock and countered like a lion. Respect.', 'You beat Jatt fairly. Today your courage was bigger.'],
      endDraw: ['A draw? Hmm, fair fight. Both kings survived.', 'No winner today. But what a battle!'],
      drawOffer: ['Hmm, you want peace? Okay, brave player, accepted.', 'Draw? Fine. Even lions need rest.'],
    },
  },
  {
    id: 'lodhi',
    name: 'Lodhi',
    title: 'The Enigma',
    avatar: asset('bots/lodhi.svg'),
    image: asset('bots/lodhi.svg'),
    accent: '#8d76e0',
    description: 'A mysterious, sarcastic strategist who enjoys strange openings, long manoeuvres, and making you feel like you missed something. (You probably did.)',
    shortBio: 'Plays the move you did not consider. Speaks only when necessary.',
    difficulty: 'Master',
    estimatedElo: '~2200',
    style: 'Creative, unusual, positional',
    personality: 'Mysterious, dry, sarcastic',
    engine: { skill: 17, depth: 13, movetime: 900, randomness: 0.12, aggression: 0.5 },
    intro: [
      'Ah. Another player who thinks they know chess. Interesting.',
      'I was told there would be a challenge. I see only a participant. Begin.',
    ],
    reactions: {
      start: ['Predictable opening incoming. How quaint.', 'Let us see how long your plan survives contact with reality.'],
      userBlunder: ['Hm. I expected that. You did not.', 'A gift? You should not have. Really.', 'Bold. Incorrect, but bold.'],
      botBlunder: ['An experiment. Noted.', 'Hm. That line was more interesting in my head.', 'A minor miscalculation. Do not celebrate yet.'],
      botCheck: ['Check. You may panic now.', 'The king seems uncomfortable. Good.'],
      botCapture: ['Taken. Predictable.', 'I wondered when you would notice that piece was undefended.'],
      winning: ['The position is already decided. You are just watching it happen.', 'Quietly, the trap closes.'],
      losing: ['A curious development. I am… reassessing.', 'You have improved. Annoying.'],
      endWin: ['As expected. A clean, logical game. You were a useful participant.', 'Checkmate. You may replay it and discover where it went wrong. There are many places.'],
      endLoss: ['Well. That was… unexpected. You have my attention.', 'A rare result. Enjoy it. It will not repeat often.'],
      endDraw: ['A draw. Balanced, like a good argument.', 'Nobody wins. How diplomatic of us.'],
      drawOffer: ['Acceptable. The position offers neither of us glory.', 'A draw? Fine. I have more interesting games to play.'],
    },
  },
  {
    id: 'mr-ayush',
    name: 'MR Ayush',
    title: 'THE UNBEATABLE',
    avatar: asset('bots/mr-ayush.svg'),
    image: asset('bots/mr-ayush.svg'),
    accent: '#3fbf83',
    description: 'The final boss of wzChess. MR Ayush runs at the maximum engine configuration available in your browser. No artificial weakening, no mercy, no shortcuts. Bring your best preparation.',
    shortBio: 'The strongest bot in wzChess. Deep search. Zero artificial mistakes.',
    difficulty: 'Engine maximum',
    estimatedElo: '3200+ · Engine Maximum',
    style: 'Maximum-strength Stockfish',
    personality: 'Elite, relentless, final boss',
    engine: { skill: 20, depth: 22, movetime: 2800, randomness: 0, aggression: 0.8 },
    intro: [
      'You have climbed the ladder. Now you stand before THE UNBEATABLE. There is no handicap here. Only the board.',
      'MR Ayush does not adjust the engine for you. Every inaccuracy will be found. Every weakness will be punished. Show me what you have.',
    ],
    reactions: {
      start: ['No weakening. No pity. Maximum depth. Let us begin.', 'You asked for the boss. You found him.'],
      userBlunder: ['Found it.', 'That is the game. The engine saw it six moves ago.', 'Punished. Immediately.'],
      botBlunder: ['A rare imprecision. It will not happen again.', 'Interesting. You have my full attention now.'],
      botCheck: ['Check. The net is tightening.', 'Your king has nowhere comfortable to stand.'],
      botCapture: ['Captured. Material follows position.', 'A piece is a serious thing to lose at this level.'],
      winning: ['The evaluation is decisive. The rest is technique.', 'Every defence has been calculated. Yours is no exception.'],
      losing: ['You have earned an advantage. Now prove you can convert it.', 'Impressive. But the game is not over.'],
      endWin: ['The result was never in doubt. Train, return, and try again.', 'THE UNBEATABLE stands. But you lasted longer than most.'],
      endLoss: ['You defeated MR Ayush. Remember this day.', 'The engine was at full strength. This is a genuine achievement.'],
      endDraw: ['A draw against maximum strength. That is a victory in itself.', 'You held the line. Few can say the same.'],
      drawOffer: ['A draw against this position? I accept. You have earned the half point.', 'Acceptable. You defended well enough to survive.'],
    },
  },
];

export const BOT_BY_ID: Record<string, BotProfile> = Object.fromEntries(BOT_PROFILES.map((b) => [b.id, b]));

export function getBot(id: string | null | undefined): BotProfile | null {
  if (!id) return null;
  return BOT_BY_ID[id] ?? null;
}

export function pickLine(lines: string[], fallback = ''): string {
  if (!lines.length) return fallback;
  return lines[Math.floor(Math.random() * lines.length)];
}

export function formatBotElo(elo: string): string {
  return elo.startsWith('~') ? `Est. ${elo}` : elo;
}

const CUSTOM_DIALOGUE: Record<string, { intro: string[]; blunder: string[]; check: string[]; win: string[]; loss: string[]; draw: string[] }> = {
  Friendly: {
    intro: ['Hi! I\'m {name}. Let\'s have a fun game — good luck!', '{name} here. I promise to try my best. Mostly!'],
    blunder: ['Oops, that was not my best.', 'Hmm, let me rethink that one.'],
    check: ['Check!', 'Your king should probably move.'],
    win: ['Good game! I got lucky today.', 'That was fun. Rematch anytime!'],
    loss: ['Great game! You outplayed me.', 'Well played — I learned something today.'],
    draw: ['A fair draw. Good game!', 'Even game. Let\'s play again soon.'],
  },
  Competitive: {
    intro: ['I\'m {name}. I did not come here to lose. Let\'s go.', 'Game on. I expect a fight, {name} style.'],
    blunder: ['Tch. A slip. It won\'t happen again.', 'I can still win this. Watch.'],
    check: ['Check. Your move — think carefully.', 'The pressure is on.'],
    win: ['Victory. That is how {name} plays.', 'Well played, but I was better today.'],
    loss: ['You earned that one. Rematch?', 'Fine. You were stronger today.'],
    draw: ['A draw. I wanted more, but fair enough.', 'Balanced game. Next time I finish it.'],
  },
  Dramatic: {
    intro: ['You dare challenge {name}?! The board shall remember this day!', 'So… another brave soul enters the arena of {name}.'],
    blunder: ['NOOO! The tragedy! The drama!', 'A single moment of weakness… a lifetime of regret!'],
    check: ['Behold! CHECK!', 'The king trembles before {name}!'],
    win: ['VICTORY! {name} stands triumphant!', 'The arena erupts! {name} wins!'],
    loss: ['Defeated… but not broken! I shall return!', 'You have slain the legend… today.'],
    draw: ['A draw! The story continues…', 'Neither sword landed. A truce, then.'],
  },
  Silent: {
    intro: ['{name}.', 'Ready when you are.'],
    blunder: ['Hm.', 'Unfortunate.'],
    check: ['Check.', 'Move.'],
    win: ['Good game.', 'Win.'],
    loss: ['Well played.', 'You win.'],
    draw: ['Draw.', 'Even.'],
  },
};

/** Build a playable BotProfile from a user-created custom bot. */
export function customBotToProfile(bot: CustomBot): BotProfile {
  const preset = difficultyOptionsForBot(String(bot.elo));
  const d = CUSTOM_DIALOGUE[bot.dialogueStyle] ?? CUSTOM_DIALOGUE.Friendly;
  const fill = (arr: string[]) => arr.map((s) => s.replace(/\{name\}/g, bot.name));
  const defaultStyle = `Custom ${bot.style.toLowerCase()} personality`;
  return {
    id: `custom-${bot.id}`,
    name: bot.name,
    title: 'Custom Bot',
    avatar: '',
    image: '',
    accent: bot.color,
    description: `A custom bot created by you. Estimated difficulty ${bot.elo}. Style: ${bot.style}. ${defaultStyle}.`,
    shortBio: `Est. ${bot.elo} · ${bot.style}`,
    difficulty: 'Custom',
    estimatedElo: `~${bot.elo}`,
    style: `${bot.style} · ${bot.opening}`,
    personality: `${bot.dialogueStyle} dialogue`,
    engine: {
      skill: preset.skill,
      depth: preset.depth,
      movetime: preset.movetime,
      randomness: bot.randomness / 100,
      aggression: bot.aggression / 100,
    },
    intro: fill(d.intro),
    reactions: {
      start: [pickLine(fill(d.intro)), 'Game start. Good luck!'],
      userBlunder: [pickLine(fill(d.blunder)), 'That may cost you.'],
      botBlunder: [pickLine(fill(d.blunder)), 'Even I make mistakes sometimes.'],
      botCheck: fill(d.check),
      botCapture: ['Captured.', 'Thank you for the piece.'],
      winning: ['I like my position.', 'Things are going according to plan.'],
      losing: ['Hmm, I need to defend carefully.', 'You are playing well.'],
      endWin: fill(d.win),
      endLoss: fill(d.loss),
      endDraw: fill(d.draw),
      drawOffer: ['You offer a draw? Let me think… accepted.', 'A draw sounds fair.'],
    },
  };
}
