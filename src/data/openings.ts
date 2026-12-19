export interface Opening {
  id: string;
  eco: string;
  name: string;
  family: string;
  side: 'white' | 'black' | 'both';
  moves: string[];
  description: string;
  ideas: string[];
  level: 'beginner' | 'intermediate' | 'advanced';
}

export const OPENINGS: Opening[] = [
  {
    id: 'italian', eco: 'C50', name: 'Italian Game', family: 'King\'s Pawn', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    description: 'White develops the bishop to an active diagonal and aims the knife at f7. One of the oldest and most principled openings.',
    ideas: ['Control the centre with e4 and d4', 'Castle quickly and build a pawn duo', 'Watch the f7 square and the b3–f7 diagonal'],
    level: 'beginner',
  },
  {
    id: 'giuoco-piano', eco: 'C50', name: 'Giuoco Piano', family: 'Italian Game', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    description: 'Black mirrors White with a classical bishop move. The quiet name hides rich attacking play with c3 and d4.',
    ideas: ['Play c3 and d4 to build a big centre', 'Develop the knight to c3 before pushing d4', 'Do not chase early tactics on f7 without development'],
    level: 'beginner',
  },
  {
    id: 'two-knights', eco: 'C55', name: 'Two Knights Defence', family: 'Italian Game', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
    description: 'Black attacks e4 and invites the sharp 4.Ng5. A fighting choice that demands accuracy from both sides.',
    ideas: ['White can play d3 for a calm game or Ng5 for complications', 'Black should develop quickly and contest the centre', 'Know the Fried Liver motifs if you allow Ng5'],
    level: 'intermediate',
  },
  {
    id: 'ruy-lopez', eco: 'C60', name: 'Ruy Lopez', family: 'King\'s Pawn', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    description: 'The Spanish Game. White pressures the knight on c6 that defends e5, asking long-term questions.',
    ideas: ['White builds a lasting space advantage', 'Black often plays a6 to put the question to the bishop', 'Fight for the d4 and e5 squares'],
    level: 'intermediate',
  },
  {
    id: 'ruy-morphy', eco: 'C78', name: 'Ruy Lopez: Morphy Defence', family: 'Ruy Lopez', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
    description: 'Black asks the bishop to declare its intentions. The main battleground of classical chess for over a century.',
    ideas: ['White retreats to a4 or takes on c6', 'Black gains queenside space with b5', 'Develop pieces before opening the centre'],
    level: 'intermediate',
  },
  {
    id: 'ruy-berlin', eco: 'C65', name: 'Ruy Lopez: Berlin Defence', family: 'Ruy Lopez', side: 'black',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
    description: 'Black counterattacks e4 at once. Famous for its rock-solid endgames at the highest level.',
    ideas: ['Black accepts an early queen trade for a safe position', 'White tries to keep the pieces on and use the bishop pair', 'Active king and good structure matter in the endgame'],
    level: 'advanced',
  },
  {
    id: 'scotch', eco: 'C45', name: 'Scotch Game', family: 'King\'s Pawn', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    description: 'White strikes in the centre immediately. Clear, open positions with natural development.',
    ideas: ['White gets open lines and rapid development', 'Black should trade or challenge the advanced pawn', 'The c-file and central files become key'],
    level: 'beginner',
  },
  {
    id: 'vienna', eco: 'C25', name: 'Vienna Game', family: 'King\'s Pawn', side: 'white',
    moves: ['e4', 'e5', 'Nc3'],
    description: 'White develops a knight before committing to a plan. Flexible and often leads to lively attacks with f4.',
    ideas: ['Play f4 to attack the centre and kingside', 'Develop with Nf3 and Bc4', 'Watch for tactical chances against f7'],
    level: 'intermediate',
  },
  {
    id: 'king-gambit', eco: 'C30', name: 'King\'s Gambit', family: 'King\'s Pawn', side: 'white',
    moves: ['e4', 'e5', 'f4'],
    description: 'A romantic sacrifice of a pawn for open lines and a fast attack. Dangerous in club play.',
    ideas: ['White gets the f-file and a central majority', 'Develop quickly and castle', 'Black should give back material at the right time'],
    level: 'intermediate',
  },
  {
    id: 'four-knights', eco: 'C47', name: 'Four Knights Game', family: 'King\'s Pawn', side: 'both',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'],
    description: 'Both sides develop knights symmetrically. A sound, classical opening with room for either player to sharpen the game.',
    ideas: ['Play Bb5 or Bc4 to develop the bishop', 'Castle early', 'Avoid unnecessary pawn moves without a plan'],
    level: 'beginner',
  },
  {
    id: 'petrov', eco: 'C42', name: 'Petrov Defence', family: 'King\'s Pawn', side: 'black',
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
    description: 'Black counters e4 instead of defending e5. Symmetrical but tactically demanding.',
    ideas: ['Black copies for now but must be ready for sharp lines', 'White can try the quiet d3 or the aggressive Nxe5', 'Symmetry does not mean a draw'],
    level: 'intermediate',
  },
  {
    id: 'philidor', eco: 'C41', name: 'Philidor Defence', family: 'King\'s Pawn', side: 'black',
    moves: ['e4', 'e5', 'Nf3', 'd6'],
    description: 'Black supports e5 solidly with d6, accepting a passive but resilient position.',
    ideas: ['Black develops the knight to d7 or f6', 'White can push d4 for space', 'Defend carefully and avoid cramped pieces'],
    level: 'intermediate',
  },
  {
    id: 'sicilian', eco: 'B20', name: 'Sicilian Defence', family: 'Sicilian', side: 'black',
    moves: ['e4', 'c5'],
    description: 'The most ambitious answer to e4. Black trades a flank pawn for central influence and plays for a win.',
    ideas: ['Black attacks the d4 square and gains the open c-file', 'White often gains space with d4', 'Sharp, unbalanced positions are the norm'],
    level: 'intermediate',
  },
  {
    id: 'sicilian-najdorf', eco: 'B90', name: 'Sicilian Defence: Najdorf', family: 'Sicilian', side: 'black',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    description: 'The Rolls-Royce of the Sicilian. Black controls b5, prepares e5, and keeps every piece flexible.',
    ideas: ['Black aims for ...e5 or ...b5', 'White often castles long and attacks with g4', 'Small development choices matter enormously'],
    level: 'advanced',
  },
  {
    id: 'sicilian-dragon', eco: 'B70', name: 'Sicilian Defence: Dragon', family: 'Sicilian', side: 'black',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
    description: 'Black fianchettoes the bishop onto the long diagonal. A race between Black\'s queenside play and White\'s kingside attack.',
    ideas: ['Black targets the long diagonal and the c-file', 'White often castles long with h4–h5', 'Do not lose tempi in a sharp race'],
    level: 'advanced',
  },
  {
    id: 'sicilian-accelerated', eco: 'B34', name: 'Accelerated Dragon', family: 'Sicilian', side: 'black',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'g6'],
    description: 'Black fianchettoes quickly and delays d6 to speed up development.',
    ideas: ['Black pressures d4 and aims for d5 in one move', 'White may play c4 to stop the freeing break', 'Keep the bishop on g7 active'],
    level: 'advanced',
  },
  {
    id: 'sicilian-closed', eco: 'B23', name: 'Closed Sicilian', family: 'Sicilian', side: 'white',
    moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3'],
    description: 'White avoids open theory and builds a kingside attack behind a fianchettoed bishop.',
    ideas: ['White plays Bg2, d3 and f4', 'Black can strike back with ...b5 or ...d5', 'Keep the king safe before pushing pawns'],
    level: 'beginner',
  },
  {
    id: 'french', eco: 'C00', name: 'French Defence', family: 'French', side: 'black',
    moves: ['e4', 'e6'],
    description: 'Black builds a firm pawn chain and prepares d5 to challenge the centre. A counterattacking choice.',
    ideas: ['Black hits e4 with d5', 'White often gains space with e5', 'Pay attention to the light-squared bishop'],
    level: 'intermediate',
  },
  {
    id: 'french-advance', eco: 'C02', name: 'French Defence: Advance', family: 'French', side: 'black',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5'],
    description: 'White closes the centre and grabs space. Black attacks the pawn chain base with c5.',
    ideas: ['Black plays c5 and Nc6 to pressure d4', 'White defends d4 and attacks on the kingside', 'The bad bishop on c8 is a long-term theme'],
    level: 'intermediate',
  },
  {
    id: 'french-winawer', eco: 'C15', name: 'French Defence: Winawer', family: 'French', side: 'black',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'],
    description: 'Black gives up the bishop pair to wreck White\'s queenside structure. Sharp and strategically rich.',
    ideas: ['Black trades the bishop for the knight', 'White often castles long and attacks on the kingside', 'Pawn structure dictates the plans'],
    level: 'advanced',
  },
  {
    id: 'caro-kann', eco: 'B10', name: 'Caro-Kann Defence', family: 'Caro-Kann', side: 'black',
    moves: ['e4', 'c6'],
    description: 'Black prepares d5 with solid support. A reliable, structure-oriented defence.',
    ideas: ['Black meets e4 with d5', 'Try to develop the light-squared bishop before ...e6', 'White aims for a small space advantage'],
    level: 'intermediate',
  },
  {
    id: 'caro-advance', eco: 'B12', name: 'Caro-Kann: Advance', family: 'Caro-Kann', side: 'black',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5'],
    description: 'Black develops the light-squared bishop actively outside the pawn chain.',
    ideas: ['Black plays e6 and c5 to attack the centre', 'White supports d4 with c3 or Nf3', 'Bishop on f5 is a key defensive piece'],
    level: 'intermediate',
  },
  {
    id: 'scandinavian', eco: 'B01', name: 'Scandinavian Defence', family: 'Other', side: 'black',
    moves: ['e4', 'd5'],
    description: 'Black challenges e4 at once. Simple development and clear plans, but the queen can lose time.',
    ideas: ['Black takes on e4 and retreats the queen sensibly', 'White gains time by attacking the queen', 'Develop every piece before launching an attack'],
    level: 'beginner',
  },
  {
    id: 'alekhine', eco: 'B02', name: 'Alekhine Defence', family: 'Other', side: 'black',
    moves: ['e4', 'Nf6'],
    description: 'Black invites White to chase the knight with pawns. Provocative and hypermodern.',
    ideas: ['Black attacks the overextended pawns later', 'White should not chase too far without development', 'Use the whole board, not just one flank'],
    level: 'advanced',
  },
  {
    id: 'pirc', eco: 'B07', name: 'Pirc Defence', family: 'Other', side: 'black',
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'],
    description: 'Black lets White build a broad centre, then strikes it with fianchettoed pieces and pawn breaks.',
    ideas: ['Black aims for ...c5 or ...e5', 'White tries to use the space without overextending', 'Keep the king safe behind the fianchetto'],
    level: 'intermediate',
  },
  {
    id: 'modern', eco: 'B06', name: 'Modern Defence', family: 'Other', side: 'black',
    moves: ['e4', 'g6'],
    description: 'A flexible hypermodern system where Black fianchettoes immediately and decides on a pawn structure later.',
    ideas: ['Black can transpose to Pirc or King\'s Indian setups', 'White grabs space with d4', 'Be ready to strike the centre at the right moment'],
    level: 'advanced',
  },
  {
    id: 'queens-gambit', eco: 'D06', name: 'Queen\'s Gambit', family: 'Queen\'s Pawn', side: 'both',
    moves: ['d4', 'd5', 'c4'],
    description: 'White offers a wing pawn to deflect Black from the centre. A cornerstone of classical chess.',
    ideas: ['White wants a big centre and open lines', 'Black can accept and give the pawn back later', 'Develop before trying to hold extra material'],
    level: 'beginner',
  },
  {
    id: 'qgd', eco: 'D30', name: 'Queen\'s Gambit Declined', family: 'Queen\'s Gambit', side: 'both',
    moves: ['d4', 'd5', 'c4', 'e6'],
    description: 'Black keeps the centre solid. A reliable, strategic fight with rich middlegame plans.',
    ideas: ['Black develops with Nf6, Be7 and castles', 'White often plays cxd5 or builds with Nc3', 'The c8 bishop is the classical problem piece'],
    level: 'intermediate',
  },
  {
    id: 'qga', eco: 'D20', name: 'Queen\'s Gambit Accepted', family: 'Queen\'s Gambit', side: 'both',
    moves: ['d4', 'd5', 'c4', 'dxc4'],
    description: 'Black accepts the pawn but cannot keep it easily. White gets a free hand in the centre.',
    ideas: ['White recaptures and controls the centre', 'Black develops quickly and hits d4 with c5', 'Do not waste time clinging to the c4 pawn'],
    level: 'intermediate',
  },
  {
    id: 'slav', eco: 'D10', name: 'Slav Defence', family: 'Queen\'s Gambit', side: 'black',
    moves: ['d4', 'd5', 'c4', 'c6'],
    description: 'Black supports d5 with a pawn while keeping the c8 bishop\'s diagonal open.',
    ideas: ['Black can develop the bishop to f5', 'White may play cxd5 followed by e4', 'Solid structure, active piece play'],
    level: 'intermediate',
  },
  {
    id: 'london', eco: 'D02', name: 'London System', family: 'Queen\'s Pawn', side: 'white',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    description: 'White develops the dark-squared bishop outside the pawn chain and builds a reliable setup.',
    ideas: ['Play e3, Bd3, c3 and Nbd2', 'Aim for a kingside attack with Ne5 and f4', 'Do not play mechanically on autopilot'],
    level: 'beginner',
  },
  {
    id: 'kings-indian', eco: 'E60', name: 'King\'s Indian Defence', family: 'Indian', side: 'black',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'],
    description: 'Black concedes space, then attacks the centre with pieces and pawn breaks. Dynamic and ambitious.',
    ideas: ['Black plays e5 or c5 to hit the centre', 'White often pushes d5 and attacks on the queenside', 'Kingside attacks are a recurring theme'],
    level: 'advanced',
  },
  {
    id: 'nimzo-indian', eco: 'E20', name: 'Nimzo-Indian Defence', family: 'Indian', side: 'black',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    description: 'Black pins the knight and fights for e4 with pieces. One of the most respected defences to d4.',
    ideas: ['Black may trade bishop for knight to double White\'s pawns', 'White often takes on c4 or plays Qc2', 'Control e4 and develop quickly'],
    level: 'advanced',
  },
  {
    id: 'queens-indian', eco: 'E12', name: 'Queen\'s Indian Defence', family: 'Indian', side: 'black',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'],
    description: 'Black fianchettoes the bishop to control the long diagonal and the e4 square.',
    ideas: ['Black pressures e4 from b7', 'White may play g3 and Bg2', 'Space on the queenside versus piece pressure'],
    level: 'advanced',
  },
  {
    id: 'grunfeld', eco: 'D80', name: 'Grünfeld Defence', family: 'Indian', side: 'black',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'],
    description: 'Black strikes at the centre immediately, inviting White to build a huge pawn centre that becomes a target.',
    ideas: ['Black attacks d4 with pieces and c5', 'White must use the centre actively', 'Precision is required on every move'],
    level: 'advanced',
  },
  {
    id: 'dutch', eco: 'A80', name: 'Dutch Defence', family: 'Other', side: 'black',
    moves: ['d4', 'f5'],
    description: 'Black fights for e4 from move one. Unbalanced and aggressive, with the Leningrad and Stonewall as main setups.',
    ideas: ['Black aims for e5 and kingside play', 'White may fianchetto and attack the weakened king', 'Handle the holes around the king with care'],
    level: 'advanced',
  },
  {
    id: 'benoni', eco: 'A60', name: 'Modern Benoni', family: 'Indian', side: 'black',
    moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6'],
    description: 'Black accepts a space disadvantage for active piece play and a queenside pawn majority.',
    ideas: ['Black plays exd5 and attacks with b5', 'White builds a kingside majority', 'The d4 knight and e5 break are key ideas'],
    level: 'advanced',
  },
  {
    id: 'catalan', eco: 'E00', name: 'Catalan Opening', family: 'Queen\'s Pawn', side: 'white',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2'],
    description: 'White combines Queen\'s Gambit structure with a fianchettoed bishop that presses on the long diagonal.',
    ideas: ['White applies long-term pressure on d5', 'Keep the bishop active and castle short', 'Be patient; the advantage can be small but lasting'],
    level: 'advanced',
  },
  {
    id: 'trompowsky', eco: 'A45', name: 'Trompowsky Attack', family: 'Indian', side: 'white',
    moves: ['d4', 'Nf6', 'Bg5'],
    description: 'White develops the bishop to g5 immediately and avoids heavy theory.',
    ideas: ['White is ready to trade on f6 and double Black\'s pawns', 'Develop normally and fight for the centre', 'A practical weapon for club players'],
    level: 'intermediate',
  },
  {
    id: 'english', eco: 'A10', name: 'English Opening', family: 'Flank', side: 'both',
    moves: ['c4'],
    description: 'White fights for d5 from the flank. Flexible, transpositional and often strategically complex.',
    ideas: ['White fianchettoes and pressures d5', 'Black can respond symmetrically with c5', 'Plans often mirror the Sicilian with colours reversed'],
    level: 'intermediate',
  },
  {
    id: 'english-sym', eco: 'A30', name: 'English: Symmetrical Variation', family: 'Flank', side: 'both',
    moves: ['c4', 'c5'],
    description: 'Black mirrors White. The game often revolves around the d4 and d5 squares and slow manoeuvring.',
    ideas: ['Develop with Nf3, g3 and Bg2', 'Fight for the central dark squares', 'Avoid early symmetry in pawn structure if you want winning chances'],
    level: 'intermediate',
  },
  {
    id: 'reti', eco: 'A09', name: 'Réti Opening', family: 'Flank', side: 'white',
    moves: ['Nf3', 'd5', 'c4'],
    description: 'White attacks d5 from the flank and delays committing the central pawns.',
    ideas: ['Pressure d5 and aim for a fianchetto', 'Keep the centre flexible', 'Castle early and avoid overextension'],
    level: 'intermediate',
  },
  {
    id: 'colle', eco: 'D05', name: 'Colle System', family: 'Queen\'s Pawn', side: 'white',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'e3'],
    description: 'White builds a compact triangle and aims for the freeing e4 break or a kingside attack with Bd3 and c3.',
    ideas: ['Develop with Bd3, c3 and Nbd2', 'Play e4 at the right moment', 'A reliable system for players who like clear plans'],
    level: 'beginner',
  },
];

export const OPENING_BY_ID: Record<string, Opening> = Object.fromEntries(OPENINGS.map((o) => [o.id, o]));

function norm(san: string): string {
  return san.replace(/[+#!?]+$/g, '');
}

/** Find the deepest opening line that matches the played moves. */
export function detectOpening(sans: string[]): Opening | null {
  const played = sans.map(norm);
  let best: Opening | null = null;
  for (const o of OPENINGS) {
    if (o.moves.length > played.length) continue;
    if (o.moves.every((m, i) => norm(m) === played[i])) {
      if (!best || o.moves.length > best.moves.length) best = o;
    }
  }
  return best;
}

/** Book moves for the current position, if it follows a known opening line. */
export function bookMovesFor(sans: string[]): string[] {
  const played = sans.map(norm);
  const out = new Set<string>();
  for (const o of OPENINGS) {
    if (o.moves.length <= played.length) continue;
    if (o.moves.slice(0, played.length).every((m, i) => norm(m) === played[i])) {
      out.add(o.moves[played.length]);
    }
  }
  return [...out];
}

export function isBookMove(sansBefore: string[], san: string): boolean {
  if (sansBefore.length >= 20) return false;
  return bookMovesFor(sansBefore).some((m) => norm(m) === norm(san));
}
