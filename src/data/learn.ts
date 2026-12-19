import rawPuzzles from './puzzles.json';
import { START_FEN } from '../lib/chess';

interface RawPuzzle { id: string; fen: string; moves: string[]; rating: number; themes: string[]; categories: string[]; gameUrl: string }
const PUZZLE_MAP: Record<string, RawPuzzle> = Object.fromEntries((rawPuzzles as RawPuzzle[]).map((p) => [p.id, p]));

export interface DemoStep {
  id: string;
  title: string;
  text: string;
  fen: string;
  moves: string[];
  format: 'san' | 'uci';
  question?: { prompt: string; options: string[]; answer: number; explain: string };
}

export interface Lesson {
  id: string;
  title: string;
  category: 'Basics' | 'Tactics' | 'Openings' | 'Endgames' | 'Strategy';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  minutes: number;
  summary: string;
  coachId: string;
  steps: DemoStep[];
}

function sanStep(id: string, title: string, text: string, moves: string[], fen = START_FEN, question?: DemoStep['question']): DemoStep {
  return { id, title, text, fen, moves, format: 'san', ...(question ? { question } : {}) };
}

function puzzleStep(id: string, title: string, text: string, plies?: number, question?: DemoStep['question']): DemoStep {
  const p = PUZZLE_MAP[id];
  if (!p) return sanStep(`missing-${id}`, title, text, [], START_FEN, question);
  const moves = plies ? p.moves.slice(0, plies) : p.moves.slice(0, Math.min(p.moves.length, 8));
  return { id, title, text, fen: p.fen, moves, format: 'uci', ...(question ? { question } : {}) };
}

export const LESSONS: Lesson[] = [
  {
    id: 'basics-board', title: 'The board, pieces and the plan', category: 'Basics', level: 'Beginner', minutes: 5, coachId: 'beginner',
    summary: 'Learn what every piece wants and the three opening rules that prevent most beginner losses.',
    steps: [
      sanStep('board-1', 'Start with the centre', 'Each side begins with 16 pieces. White moves first. The goal is checkmate: attack the enemy king so it cannot escape check. Fight for the four central squares (d4, e4, d5, e5) — pieces are strongest there.', []),
      sanStep('board-2', 'Develop your pieces', 'In the opening, move knights and bishops out quickly. Here White plays 1.e4, 2.Nf3 and 3.Bc4: three moves, three pieces developed, and the king is almost ready to castle.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']),
      sanStep('board-3', 'Castle early', 'Castling moves your king to safety and activates a rook in one move. White castles here after both sides develop. Try to castle within the first 10 moves.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'], START_FEN, {
        prompt: 'What is the main benefit of castling early?', options: ['It wins a pawn immediately', 'It makes the king safer and activates a rook', 'It puts the opponent in check'], answer: 1, explain: 'Castling tucks the king away and brings a rook toward the centre — two jobs in one move.',
      }),
    ],
  },
  {
    id: 'basics-checkmate', title: 'Check, checkmate and stalemate', category: 'Basics', level: 'Beginner', minutes: 6, coachId: 'beginner',
    summary: 'See the fastest checkmates in chess and learn the difference between mate and stalemate.',
    steps: [
      sanStep('mate-1', 'Fool’s mate', 'Check is an attack on the king. Checkmate is check with no legal escape. Here White weakens the kingside with f3 and g4, and Black delivers mate with Qh4#. Do not push the pawns in front of your castled king.', ['f3', 'e5', 'g4', 'Qh4#']),
      sanStep('mate-2', 'Scholar’s mate', 'White attacks f7 with Qh5 and Bc4. Black ignores the threat with Nf6?? and White mates with Qxf7#. The lesson: defend f7 (and f2 for White) — or simply develop a knight to f6 and block the queen.', ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']),
      puzzleStep('00CG5', 'Mate in one with a knight on g5', 'Black captures the knight with ...Bxf6, but that opens h7 for a classic mating attack. The knight on g5 protects h7, so Qxh7# is checkmate. Look for pieces that cover the escape squares around the king.', 2),
      sanStep('mate-4', 'Stalemate is not checkmate', 'Stalemate happens when the player to move is NOT in check but has no legal move. The game is a draw. When you are winning, always leave the opponent a legal move — or deliver checkmate first.', []),
    ],
  },
  {
    id: 'tactics-forks', title: 'Forks: one piece, two targets', category: 'Tactics', level: 'Beginner', minutes: 8, coachId: 'tactical',
    summary: 'Train your eye for forks — especially knight forks that attack the king and a loose piece at the same time.',
    steps: [
      puzzleStep('00TAb', 'Knight fork in the endgame', 'Black’s bishop moves to d5 (Bd5) and attacks the knight on c6 and the b? squares. Watch how the bishop and knight cooperate: the fork c6–e7 picks up the loose piece. Before every move, ask: which enemy pieces are undefended?', 4, {
        prompt: 'What is a fork?', options: ['A move that attacks two or more enemy pieces at once', 'A move that trades queens', 'A pawn moving two squares'], answer: 0, explain: 'A fork attacks two targets at once. The opponent can only save one.',
      }),
      puzzleStep('017xQ', 'Forking king and bishop', 'A fork becomes deadly when one target is the king, because the opponent must answer the check first. Here Black finds ...Kg6 and then the knight fork on e7 picks up the bishop on c8.', 4),
      puzzleStep('01243', 'Fork, skewer and deflection together', 'In this advanced example, ...Bd6 creates a fork on b? while discovering an attack on the queen. When you see a fork, check whether the opponent has an in-between move before you celebrate.', 4),
    ],
  },
  {
    id: 'tactics-pins', title: 'Pins and skewers', category: 'Tactics', level: 'Intermediate', minutes: 8, coachId: 'tactical',
    summary: 'Learn the difference between a pin and a skewer, and how to exploit them immediately.',
    steps: [
      puzzleStep('0162G', 'Pin along the c-file', 'A pin freezes a piece because moving it would expose something more valuable behind it. Here White’s rook and bishop combine along the c-file to win material.', 4),
      puzzleStep('0135c', 'Skewer: the king moves, the rook falls', 'In a skewer, the valuable piece is in front. Black’s rook checks the king on b3; when the king steps away, the rook on g2 is lost. Always check whether a check wins a piece behind the king.', 4, {
        prompt: 'What is the difference between a pin and a skewer?', options: ['A pin attacks a more valuable piece behind; a skewer attacks the more valuable piece in front', 'They are the same thing', 'A skewer only works with queens'], answer: 0, explain: 'In a pin, the less valuable piece is in front. In a skewer, the more valuable piece is in front and must move.',
      }),
      puzzleStep('01Nco', 'Skewer with check', 'Here the check forces the king away and the rook on e2 drops. Look for checks first: a forcing move often exposes a hanging piece.', 4),
    ],
  },
  {
    id: 'tactics-discovered', title: 'Discovered attacks and deflection', category: 'Tactics', level: 'Intermediate', minutes: 8, coachId: 'tactical',
    summary: 'Move one piece to unleash another. Then deflect a defender from its duty.',
    steps: [
      puzzleStep('00R2A', 'Discovered attack on the back rank', 'When you move a piece that was blocking your own bishop, rook or queen, the piece behind suddenly attacks. Here White’s king move discovers a lethal attack along the e-file and back rank.', 4),
      puzzleStep('00GBX', 'Discovered check and double attack', 'A discovered check is especially strong: the piece that moves can create a second threat while the check must be answered. Black’s ...Rg5 creates a discovered attack and forks pieces at the same time.', 4),
      puzzleStep('00M92', 'Deflection: remove the defender', 'Deflection means forcing a defending piece away from its post. Black’s ...Nxd3 removes the defender of g6, and ...Qh4# follows. When a mate is near, ask which defender is doing all the work.', 4),
    ],
  },
  {
    id: 'tactics-mates', title: 'Mating patterns every player should know', category: 'Tactics', level: 'Intermediate', minutes: 10, coachId: 'tactical',
    summary: 'Back-rank mate, sacrifice on f7, and the double-bishop mate. Pattern recognition wins games.',
    steps: [
      puzzleStep('00awK', 'Back-rank mate with a queen sacrifice', 'The enemy king is trapped behind its own pawns. ...Qxf8+? No — watch the move order: the rook and queen sacrifice on f8 drags the rook away, and the back rank collapses.', 4),
      puzzleStep('01244', 'Sacrifice on e1 to break through', 'A sound sacrifice removes the defender and forces mate. Bxa6! and then the rook on e8 cannot hold both threats. When your pieces swarm the king, calculate checks and captures first.', 4),
      puzzleStep('01XlK', 'Discovered double check', 'A double check forces the king to move, because no piece can block or capture both checking pieces. ...Bxh6 sets up a discovered double check and a forced mate.', 4),
      puzzleStep('00wUm', 'Queen sacrifice for a forced mate', 'Queen sacrifices are not magic — they are calculation. Here ...Rxf2 starts a forcing sequence that ends with the rook and queen mating on the back rank.', 6),
    ],
  },
  {
    id: 'opening-principles', title: 'Opening principles that always work', category: 'Openings', level: 'Beginner', minutes: 6, coachId: 'opening',
    summary: 'Control the centre, develop with threats, castle early, and connect your rooks.',
    steps: [
      sanStep('opening-1', 'Italian Game', 'Both sides claim the centre and develop knights and bishops toward it. White’s bishop on c4 eyes f7; Black’s bishop on c5 eyes f2. After c3 and d4, White builds a broad pawn centre.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+']),
      sanStep('opening-2', 'Ruy Lopez', 'Bb5 puts pressure on the knight that defends e5. Black plays ...a6 to ask the bishop a question. White retreats to a4 and castles. Notice how every move develops a piece or secures the king.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7']),
      sanStep('opening-3', 'Queen’s Gambit Declined', 'White offers the c-pawn to pull Black away from the centre. Black declines with ...e6 and keeps a firm foothold on d5. Both sides develop before deciding where the pawns belong.', ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7'], START_FEN, {
        prompt: 'How many pieces should you try to develop in the opening?', options: ['Just the queen', 'Knights and bishops first, then castle', 'Only rooks'], answer: 1, explain: 'Knights and bishops are the best opening pieces. Develop them toward the centre, then castle.',
      }),
    ],
  },
  {
    id: 'opening-italian', title: 'Italian Game: plans for both sides', category: 'Openings', level: 'Intermediate', minutes: 8, coachId: 'opening',
    summary: 'Learn the main ideas of the Giuoco Piano and the sharp Two Knights Defence.',
    steps: [
      sanStep('italian-1', 'Giuoco Piano main line', 'White plays c3 and d4 to build the ideal centre; Black develops with Nf6 and castles. If Black grabs the d4 pawn too early, White gets a strong attack. Aim for a harmonious setup, not memorised moves.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5']),
      sanStep('italian-2', 'Two Knights Defence', 'After ...Nf6, Black attacks e4 and invites 4.Ng5. White can play d3 for a quiet game or Ng5 for immediate pressure on f7. Know both plans before choosing.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5']),
      sanStep('italian-3', 'The Fried Liver motif', 'If Black plays ...Nxd5 instead of ...Na5, White gets a famous attack with Nxf7!. The king is dragged out and the rook on h8 is attacked. This is why Two Knights players must know theory.', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+']),
    ],
  },
  {
    id: 'opening-sicilian', title: 'Sicilian Defence: fighting for the win', category: 'Openings', level: 'Advanced', minutes: 10, coachId: 'opening',
    summary: 'Understand the Najdorf and Dragon: opposite-side castling, pawn breaks, and the race for the initiative.',
    steps: [
      sanStep('sicilian-1', 'Open Sicilian structure', 'Black trades the c-pawn for the d-pawn. White gets more central space; Black gets an open c-file and a queenside pawn majority. The game is unbalanced by design.', ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3']),
      sanStep('sicilian-2', 'Najdorf setup', '...a6 controls b5 and prepares ...e5 or ...b5. White often castles long and attacks with g4 and h4. Every tempo matters because both sides attack on opposite wings.', ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6']),
      sanStep('sicilian-3', 'Yugoslav Dragon', 'With ...g6 and ...Bg7, Black aims the bishop at d4 and the long diagonal. White castles long and pushes h4–h5. The player who is slower usually loses.', ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7', 'f3', 'O-O', 'Qd2', 'Nc6', 'O-O-O']),
      sanStep('sicilian-4', 'How to study it', 'Do not memorise 20 moves. Learn the first 8 moves, the typical pawn breaks (...b5, ...d5, ...e6) and one model game. Then train the lines in the Opening Trainer.', ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'g6'], START_FEN, {
        prompt: 'In the Open Sicilian, why does Black trade the c-pawn for the d-pawn?', options: ['To gain central space and open the c-file for counterplay', 'To force an immediate draw', 'To win the white queen'], answer: 0, explain: 'Black accepts a small space deficit to open the c-file and create unbalanced play — especially on the queenside.',
      }),
    ],
  },
  {
    id: 'opening-queens-gambit', title: 'Queen’s Gambit family and the London', category: 'Openings', level: 'Intermediate', minutes: 8, coachId: 'opening',
    summary: 'Compare the QGD, Slav and London setups, and learn when to play for a central break.',
    steps: [
      sanStep('qg-1', 'Queen’s Gambit Declined', 'Black holds d5 with ...e6. White develops with Bg5 and e3. The c8 bishop is Black’s classic problem piece — solve it with ...Nbd7 and ...dxc4 or ...c5 at the right moment.', ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7']),
      sanStep('qg-2', 'Slav Defence', 'Black supports d5 with ...c6 and keeps the c8 bishop’s diagonal open. ...Bf5 develops actively before ...e6. White often takes on d5 and builds with e4.', ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4']),
      sanStep('qg-3', 'London System setup', 'White places the dark-squared bishop on f4 outside the pawn chain, then plays e3, Bd3, Nbd2 and c3. The plan is a slow build-up or a kingside attack with Ne5 and f4.', ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3', 'Nc6', 'Nbd2', 'Bd6', 'Bg3', 'O-O']),
    ],
  },
  {
    id: 'endgame-queen-mate', title: 'Queen mate: the box method', category: 'Endgames', level: 'Beginner', minutes: 6, coachId: 'endgame',
    summary: 'A queen alone cannot mate — use it to shrink the king’s box, then bring your king.',
    steps: [
      { ...sanStep('end-q-1', 'Shrink the box', 'The queen cuts the black king off from the centre with a check on d5. Do not give checks at random: each queen move should make the box smaller. Watch how the queen pushes the king toward the edge while staying a knight’s move away.', ['a2d5', 'e4e3', 'd5d3', 'e3f4', 'd3e3', 'f4f5'], '8/8/8/8/4k3/8/Q7/4K3 w - - 0 1'), format: 'uci' },
      { ...sanStep('end-q-2', 'Bring the king', 'Once the king is on the edge, walk your own king closer. The queen protects the king and covers escape squares. Checkmate appears when the two kings and queen cooperate. This tablebase line keeps shrinking the box one check at a time.', ['a2d5', 'e4e3', 'd5d3', 'e3f4', 'd3e3', 'f4f5', 'e3e4', 'f5f6', 'e4e5', 'f6g6'], '8/8/8/8/4k3/8/Q7/4K3 w - - 0 1'), format: 'uci', question: {
        prompt: 'Why can’t a lone queen checkmate a lone king?', options: ['The queen is not strong enough', 'The enemy king can always move toward the queen unless your king helps', 'The fifty-move rule forbids it'], answer: 1, explain: 'The queen needs your king to protect it and cover escape squares. Always activate the king.',
      } },
    ],
  },
  {
    id: 'endgame-king-pawn', title: 'King and pawn: escort, do not push', category: 'Endgames', level: 'Beginner', minutes: 6, coachId: 'endgame',
    summary: 'A pawn cannot promote alone. Put your king in front, take the opposition, and only push when it is safe.',
    steps: [
      { ...sanStep('end-p-1', 'Use the king first', 'White’s pawn on e2 is far from promotion, but Black’s king is far away. Bring the king forward and keep it in front of the pawn. Pushing the pawn too early lets the defending king block it. Watch the king lead: Kd4, then the pawn follows.', ['e3d4', 'h1g1', 'e2e4', 'g1f1', 'e4e5', 'f1e1'], '8/8/8/8/8/4K3/4P3/7k w - - 0 1'), format: 'uci' },
      { ...sanStep('end-p-2', 'The key squares', 'If the attacking king reaches one of the three squares two ranks ahead of its pawn, the pawn promotes by force. That is why the escort matters more than speed. Follow the whole tablebase line to promotion.', ['e3d4', 'h1g1', 'e2e4', 'g1f1', 'e4e5', 'f1e1', 'e5e6', 'e1d1', 'e6e7', 'd1e1', 'e7e8q'], '8/8/8/8/8/4K3/4P3/7k w - - 0 1'), format: 'uci', question: {
        prompt: 'What should you usually do first in a king and pawn ending?', options: ['Push the pawn as fast as possible', 'Bring your king in front of the pawn', 'Trade rooks'], answer: 1, explain: 'The king leads. It takes the key squares and makes room for the pawn to advance safely.',
      } },
    ],
  },
  {
    id: 'endgame-lucena', title: 'Rook endings: Lucena and the bridge', category: 'Endgames', level: 'Advanced', minutes: 9, coachId: 'endgame',
    summary: 'The most important rook ending in chess: build a bridge to shelter your king from checks and promote.',
    steps: [
      { ...sanStep('end-l-1', 'The Lucena position', 'Black’s pawn on b7 is one square from promotion, but White’s rook captures it with check: Rxb7+! The black king must go to a8, and White’s king steps to c7 to support the rook. Cutting the king off is the core idea.', ['b1b7', 'b8a8', 'd8c7'], '1k1K4/1p6/8/8/8/8/8/1R6 w - - 0 1'), format: 'uci' },
      { ...sanStep('end-l-2', 'Build the bridge', 'In the full Lucena, the rook goes to the fourth rank and then blocks checks against its king — that is the bridge. In this simplified position, the rook first captures the dangerous pawn and then supports the king. Cutting the defending king off is always the first priority.', ['b1b7', 'b8a8', 'd8c7'], '1k1K4/1p6/8/8/8/8/8/1R6 w - - 0 1'), format: 'uci' },
    ],
  },
  {
    id: 'strategy-pawn-structures', title: 'Pawn chains and the French Advance', category: 'Strategy', level: 'Intermediate', minutes: 7, coachId: 'advanced',
    summary: 'Learn to read pawn structure: which bishop is good, where to attack, and which pawn break matters.',
    steps: [
      sanStep('strat-1', 'The French Advance chain', 'White’s pawns on d4 and e5 form a chain pointing at the kingside. Black must attack its base on d4 with ...c5. White’s light-squared bishop is blocked by its own pawns — a long-term problem.', ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Qb6', 'Be2', 'cxd4', 'cxd4', 'Nh6']),
      sanStep('strat-2', 'Good bishop, bad bishop', 'A bishop is “good” when its own pawns do not block it. Black’s light-squared bishop on c8 is the classic French problem piece. ...Bd7–...Bb5 or ...b6–...Ba6 solves it before ...e6 locks it in.', ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Bd7', 'Be2', 'Qb6'], START_FEN, {
        prompt: 'When is a bishop “bad”?', options: ['When it is on the back rank', 'When its own pawns block it, especially on the same colour squares', 'When it has no moves in one turn'], answer: 1, explain: 'A bishop is only as good as the diagonals its own pawns allow. Pawn chains on the same colour can turn a bishop into a tall pawn.',
      }),
    ],
  },
  {
    id: 'review-how-to', title: 'How to learn from every game', category: 'Strategy', level: 'Beginner', minutes: 5, coachId: 'review',
    summary: 'A simple 4-step review routine that turns mistakes into permanent improvements.',
    steps: [
      sanStep('review-1', 'Guess-then-check', 'After a game, try to remember the turning point. Which move changed the evaluation most? Then open Game Review and compare your guess with the classification and evaluation graph.', ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']),
      sanStep('review-2', 'Find the idea, not just the move', 'For every mistake, read why the engine preferred another move. Ask: was it a missed check, an undefended piece, a backward step, or a failure to stop a threat? This example punishes Black for ignoring the attack on f7.', ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'], START_FEN, {
        prompt: 'What is the best way to use a game review?', options: ['Memorise the engine’s first line for 20 moves', 'Identify the reason behind one or two key mistakes and practise that pattern', 'Only check the final result'], answer: 1, explain: 'Deep understanding of one or two mistakes beats memorising long engine lines. Then practise the pattern in puzzles or a new game.',
      }),
      sanStep('review-3', 'Practise your own mistakes', 'Everything you get wrong is saved in My Mistakes. Replay the position and try to find the best move yourself before revealing the solution. Repeat until the right idea feels natural.', []),
    ],
  },
];

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export interface Coach {
  id: string;
  name: string;
  title: string;
  expertise: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels';
  style: string;
  icon: string;
  accent: string;
  tagline: string;
  description: string;
  lessonIds: string[];
  demoLessonId: string;
  chatPrompts: { q: string; a: string; demoLessonId?: string }[];
  usesGameHistory?: boolean;
}

export const COACHES: Coach[] = [
  {
    id: 'beginner', name: 'Maya', title: 'Beginner Coach', expertise: 'Piece movement, rules, basic tactics, checkmates and opening principles',
    difficulty: 'Beginner', style: 'Patient and encouraging. One idea at a time.', icon: 'Sprout', accent: '#3fbf83',
    tagline: 'Learn the rules and the habits that prevent early losses.',
    description: 'Maya teaches from first principles: how pieces move, how to castle safely, and how to spot simple checkmates. Every explanation comes with a board you can rewind.',
    lessonIds: ['basics-board', 'basics-checkmate', 'endgame-queen-mate', 'endgame-king-pawn'],
    demoLessonId: 'basics-board',
    chatPrompts: [
      { q: 'How do I start a game?', a: 'Use the three opening rules: fight for the centre, develop knights and bishops, and castle early. Start with 1.e4 or 1.d4, bring out both knights, then tuck your king away. Watch the board — I will show a model opening.', demoLessonId: 'basics-board' },
      { q: 'What is checkmate?', a: 'Checkmate is when the king is attacked and has no legal way out: no escape square, no block, no capture of the attacker. Let me show you the fastest checkmate in chess so you recognise the pattern.', demoLessonId: 'basics-checkmate' },
      { q: 'Why did I lose my queen?', a: 'Usually a piece is lost for one of two reasons: it was undefended, or it was attacked and you did not move it. Before every move, scan the board for enemy checks, captures and threats. If your queen is attacked, give it a safe square or create a bigger threat.' },
      { q: 'How do I win with just a queen?', a: 'A queen cannot mate alone. Shrink the enemy king’s space, then bring your own king close. Let me demonstrate the box method.', demoLessonId: 'endgame-queen-mate' },
    ],
  },
  {
    id: 'tactical', name: 'Kabir', title: 'Tactical Coach', expertise: 'Forks, pins, skewers, discovered attacks, deflection, decoys, sacrifices',
    difficulty: 'Intermediate', style: 'Direct and pattern-focused. Checks, captures, threats.', icon: 'Zap', accent: '#e0a526',
    tagline: 'Train your eyes to see forcing moves first.',
    description: 'Kabir drills tactical motifs with real positions. He explains what each move attacks, what the opponent can do about it, and how to calculate two moves ahead.',
    lessonIds: ['tactics-forks', 'tactics-pins', 'tactics-discovered', 'tactics-mates'],
    demoLessonId: 'tactics-forks',
    chatPrompts: [
      { q: 'How do I find tactics in my games?', a: 'Use the forcing-move checklist on every turn: checks, captures, threats. Then look one move deeper: if I play this, what is the opponent’s best reply? Let me show a fork that wins material.', demoLessonId: 'tactics-forks' },
      { q: 'What is a pin?', a: 'A pin freezes a piece in front of something more valuable. If the piece moves, the thing behind it is exposed. Let me show a pin that wins a piece on the c-file.', demoLessonId: 'tactics-pins' },
      { q: 'When is a sacrifice sound?', a: 'A sacrifice is sound only when you calculate the forcing continuation and it leads to a clear gain — mate, a winning material edge, or a decisive promotion. If you cannot see the follow-up, it is usually a blunder. Watch this mating sacrifice.', demoLessonId: 'tactics-mates' },
      { q: 'Give me a training plan', a: 'Do 10 to 15 puzzles a day, mixing a theme you find hard with mixed puzzles. After each puzzle, say the motif out loud and check why the losing alternatives fail. Your Mistake-Based Training page is a good warm-up.' },
    ],
  },
  {
    id: 'opening', name: 'Elena', title: 'Opening Coach', expertise: 'Opening principles, traps, common variations and repertoire development',
    difficulty: 'Intermediate', style: 'Plan-first. Understand ideas before memorising moves.', icon: 'BookOpen', accent: '#6ba4e6',
    tagline: 'Build an opening repertoire you can actually remember.',
    description: 'Elena focuses on understanding: pawn structure, piece placement and typical plans. She helps you build a small, reliable White and Black repertoire and train it with spaced repetition.',
    lessonIds: ['opening-principles', 'opening-italian', 'opening-sicilian', 'opening-queens-gambit', 'strategy-pawn-structures'],
    demoLessonId: 'opening-principles',
    chatPrompts: [
      { q: 'Which opening should I learn first?', a: 'For White, learn 1.e4 with the Italian Game, or 1.d4 with the Queen’s Gambit. For Black, pick one reply to 1.e4 (Caro-Kann or Sicilian) and one to 1.d4 (Queen’s Gambit Declined or King’s Indian). Depth in two openings beats shallow knowledge of ten. Start with the core principles on the board.', demoLessonId: 'opening-principles' },
      { q: 'How deep should I memorise?', a: 'For club level, know the first 8–10 moves, the typical pawn breaks, and the main plans. If you reach move 10 and cannot remember the next move, stop and play chess using principles: develop, castle, improve your worst piece.' },
      { q: 'Show me a Black defence against 1.e4', a: 'The Sicilian fights for a win with ...c5. Be ready for open positions where you trade your c-pawn for White’s d-pawn. Watch the typical Najdorf setup with ...a6 and ...e5.', demoLessonId: 'opening-sicilian' },
      { q: 'How do I train my repertoire?', a: 'Open the Opening Trainer, choose White or Black, and practise one line at a time. Say the next move before you play it. When you get a move wrong, replay the line from the start. Three correct repetitions is a good sign it is sticking.' },
    ],
  },
  {
    id: 'endgame', name: 'Viktor', title: 'Endgame Coach', expertise: 'King and pawn endings, rook endings, queen endings, opposition, zugzwang, basic checkmates',
    difficulty: 'Advanced', style: 'Exact technique and clear rules of thumb.', icon: 'Castle', accent: '#d9a05b',
    tagline: 'Turn small advantages into wins, and lost positions into draws.',
    description: 'Viktor teaches endgames as repeatable techniques: the box method for queen mate, the key squares for pawn endings, and the Lucena bridge for rook endings. Every lesson ends in practice against the engine.',
    lessonIds: ['endgame-queen-mate', 'endgame-king-pawn', 'endgame-lucena'],
    demoLessonId: 'endgame-queen-mate',
    chatPrompts: [
      { q: 'Why do I keep drawing winning endgames?', a: 'Most club players move too fast when the position gets simple. Two habits fix this: activate your king, and improve your worst piece before pushing pawns. If you have a queen, make the box smaller; if you have a rook, cut the enemy king off. Let me show the queen mate technique.', demoLessonId: 'endgame-queen-mate' },
      { q: 'When should I push my passed pawn?', a: 'Only when it is safe. Put your king in front of the pawn, take the key squares, and push when the defending king cannot blockade it. Pushing too early just makes a target.', demoLessonId: 'endgame-king-pawn' },
      { q: 'Teach me the most important rook ending', a: 'The Lucena position. You have a rook and pawn against a rook, and the defending king is cut off. Build a bridge: put your rook on the fourth rank, then bring your king out. Watch the sequence on the board.', demoLessonId: 'endgame-lucena' },
      { q: 'How can I practise endgames?', a: 'Go to Endgame Trainer. Choose a technique, play the winning side against the engine, and read the feedback after every move. Start with Queen Mate and King and Pawn before the Lucena.' },
    ],
  },
  {
    id: 'advanced', name: 'Nadia', title: 'Advanced Coach', expertise: 'Positional play, strategic planning, pawn structures, calculation, prophylaxis, complex endgames',
    difficulty: 'Advanced', style: 'Socratic and strategic. Ask what changed in the position.', icon: 'Compass', accent: '#a48bea',
    tagline: 'Learn why strong players choose their plans.',
    description: 'Nadia helps you build a thinking framework: identify the weakness, compare plans, improve the worst-placed piece, and calculate forcing sequences accurately.',
    lessonIds: ['strategy-pawn-structures', 'tactics-discovered', 'tactics-mates', 'opening-sicilian'],
    demoLessonId: 'strategy-pawn-structures',
    chatPrompts: [
      { q: 'How do I make a middlegame plan?', a: 'Ask three questions. One: what is the main weakness in each camp? Two: which pieces are badly placed? Three: can I open a second front or fix the structure? Then choose the move that improves your worst piece while stopping the opponent’s best plan. Watch a French Advance structure for a concrete example.', demoLessonId: 'strategy-pawn-structures' },
      { q: 'What is prophylaxis?', a: 'Prophylaxis is stopping your opponent’s plan before it starts. Before you play your own idea, ask: what would the opponent play if it were their turn? If it is strong, prevent it. Often one quiet move like ...a6 or h3 is worth more than a premature attack.' },
      { q: 'How can I calculate better?', a: 'Calculate forcing moves first: checks, captures and threats. For each candidate, list the opponent’s best replies, then stop at a clear evaluation. When you find one good line, do not stop — look for a stronger one. Use the Analysis Board to compare your calculation with engine lines.' },
      { q: 'What should I study next?', a: 'Pick one model game each week. Play it through, cover the moves and guess them, then compare. Focus on the decisions, not the result. Combine that with 15 minutes of tactics daily and one reviewed game.' },
    ],
  },
  {
    id: 'review', name: 'Arjun', title: 'Game Review Coach', expertise: 'Reviews your games, identifies recurring mistakes, explains critical positions and suggests training',
    difficulty: 'All levels', style: 'Personal and data-driven. Uses your real games and review statistics.', icon: 'Search', accent: '#3fbf83',
    tagline: 'Your personal improvement report, built from your real games.',
    description: 'Arjun uses your actual recorded games and review statistics to find recurring weaknesses and turn them into a focused training plan. Grant permission by using Chat — no external data leaves your device in local mode.',
    lessonIds: ['review-how-to'],
    demoLessonId: 'review-how-to',
    chatPrompts: [
      { q: 'What should I work on next?', a: '__DYNAMIC_IMPROVEMENT__' },
      { q: 'How accurate am I?', a: '__DYNAMIC_ACCURACY__' },
      { q: 'Why do I keep blundering?', a: '__DYNAMIC_BLUNDERS__' },
      { q: 'Give me a weekly training plan', a: '__DYNAMIC_PLAN__' },
    ],
    usesGameHistory: true,
  },
];

export const COACH_BY_ID: Record<string, Coach> = Object.fromEntries(COACHES.map((c) => [c.id, c]));

export function lessonForCoach(coachId: string): Lesson[] {
  return LESSONS.filter((l) => l.coachId === coachId || COACH_BY_ID[coachId]?.lessonIds.includes(l.id));
}
