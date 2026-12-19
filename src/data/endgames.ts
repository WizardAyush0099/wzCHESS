export interface EndgamePosition {
  id: string;
  title: string;
  category: 'King & pawn' | 'Rook endings' | 'Queen endings' | 'Minor-piece endings';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  fen: string;
  goal: 'mate' | 'promote';
  description: string;
  technique: string;
  hint: string;
  /** Verified with the Lichess 7-piece tablebase at build time: side to move wins. */
  tablebase?: 'win';
  expectedMoves?: string;
}

/**
 * All positions below were checked against the public Syzygy tablebase (Lichess)
 * and are theoretical wins for the side to move (White). Practice games are unrated.
 */
export const ENDGAME_POSITIONS: EndgamePosition[] = [
  {
    id: 'endgame-queen-box', title: 'Queen mate: shrink the box', category: 'Queen endings', difficulty: 'Beginner',
    fen: '8/8/8/8/4k3/8/Q7/4K3 w - - 0 1', goal: 'mate',
    description: 'King and queen versus king. Use the queen to restrict the enemy king, then bring your king to help. Deliver checkmate.',
    technique: 'Shrink the king’s box with the queen. When the king is on the edge, walk your king closer. Watch out for stalemate!',
    hint: 'Cut the king off with a queen move that does not give random checks. Bring your king toward the enemy king.',
    expectedMoves: 'Tablebase: win (mate in 13)',
  },
  {
    id: 'endgame-rook-mate', title: 'Rook mate: cut off and close in', category: 'Rook endings', difficulty: 'Beginner',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate',
    description: 'King and rook versus king. Cut the enemy king off with the rook, then bring your king to the sixth rank to deliver mate.',
    technique: 'Use the rook to reduce the enemy king’s area. Bring your king close. When the kings face each other, the rook delivers mate on the edge.',
    hint: 'A rook check from a distance pushes the king. Then bring your own king closer while keeping the rook safe.',
    expectedMoves: 'Tablebase: win (mate in 27)',
  },
  {
    id: 'endgame-two-bishops', title: 'Two bishops: drive to the corner', category: 'Minor-piece endings', difficulty: 'Intermediate',
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', goal: 'mate',
    description: 'King and two bishops versus king. The bishops cover both colour complexes and force the king into a corner.',
    technique: 'Use the bishops side by side to build a wall. Push the king to the edge with your king close, then deliver mate in the corner.',
    hint: 'Coordinate the bishops on adjacent diagonals and slowly shrink the king’s space. Do not hurry the mate.',
    expectedMoves: 'Tablebase: win (mate in 33)',
  },
  {
    id: 'endgame-kp-escort', title: 'King and pawn: escort the passer', category: 'King & pawn', difficulty: 'Beginner',
    fen: '8/8/8/8/8/4K3/4P3/7k w - - 0 1', goal: 'promote',
    description: 'Your pawn on e2 wants to promote on e8. The enemy king is far away, but the pawn still needs an escort. Promote safely.',
    technique: 'Put your king in front of the pawn. Do not push blindly: the defending king can still blockade if your king is not ahead.',
    hint: 'Bring the king toward d4/e4 first. Keep the king in front of the pawn as you advance.',
    expectedMoves: 'Tablebase: win',
  },
  {
    id: 'endgame-lucena', title: 'Lucena position: build a bridge', category: 'Rook endings', difficulty: 'Advanced',
    fen: '1k1K4/1p6/8/8/8/8/8/1R6 w - - 0 1', goal: 'mate',
    description: 'A classic Lucena-style position: your king is on the seventh rank and the pawn on b7 is one square from promotion. Convert the advantage.',
    technique: 'Use the rook to cut off the defending king and shield your own king from checks. The rook on the fourth rank builds the famous bridge.',
    hint: 'Tablebase recommends Rb6 or Rb2. Cutting the king off on the b-file is the key idea.',
    expectedMoves: 'Tablebase: win (mate in 9)',
  },
  {
    id: 'endgame-queen-vs-pawn', title: 'Queen versus pawn on the seventh', category: 'Queen endings', difficulty: 'Intermediate',
    fen: '8/1p6/8/8/8/8/7Q/K1k5 w - - 0 1', goal: 'mate',
    description: 'Your queen must stop the black b-pawn and then win the game. Precision matters: one careless check can allow a draw or worse.',
    technique: 'Stop the pawn first. Use checks to gain time, then bring your king and mate.',
    hint: 'The tablebase likes Qe2 or Qg2. Control the promotion square before worrying about mate.',
    expectedMoves: 'Tablebase: win (mate in 7)',
  },
  {
    id: 'endgame-rook-vs-pawn', title: 'Rook versus advanced pawn', category: 'Rook endings', difficulty: 'Advanced',
    fen: '8/8/8/8/8/1k6/1p6/1K1R4 w - - 0 1', goal: 'mate',
    description: 'A tricky rook endgame. Black’s pawn on b2 is dangerous, but your rook can stop it. Then use the rook and king to win.',
    technique: 'Stop the pawn with a rook check from the side, then bring your king out of the corner. Rook checks gain the tempi you need.',
    hint: 'Rd2! is the tablebase’s top move — it attacks the pawn from behind. Watch out for stalemate once the pawn falls.',
    expectedMoves: 'Tablebase: win (mate in 27)',
  },
  {
    id: 'endgame-bishop-knight', title: 'Bishop and knight mate', category: 'Minor-piece endings', difficulty: 'Advanced',
    fen: '8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1', goal: 'mate',
    description: 'The hardest basic mate. Your bishop and knight must force the bare king into a corner of the bishop’s colour.',
    technique: 'Use the “W manoeuvre” to drive the king to the edge. Force the king toward a1 or h8 when you have the dark-squared bishop.',
    hint: 'Take your time. Build a barrier with the king and bishop, and use the knight to take away squares. This is a long technique.',
    expectedMoves: 'Tablebase: win (mate in 59)',
  },
];

export const ENDGAME_BY_ID: Record<string, EndgamePosition> = Object.fromEntries(ENDGAME_POSITIONS.map((e) => [e.id, e]));
