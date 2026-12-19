import { Chess } from 'chess.js';
import { LESSONS } from '../src/data/learn.ts';
import { ENDGAME_POSITIONS } from '../src/data/endgames.ts';
let bad = 0;
for (const l of LESSONS) {
  for (const s of l.steps) {
    try {
      const c = new Chess(s.fen);
      for (const m of s.moves) {
        if (s.format === 'uci') c.move({ from: m.slice(0,2), to: m.slice(2,4), promotion: m[4] || undefined });
        else c.move(m);
      }
    } catch (e) { bad++; console.log('BAD LINE', l.id, s.id, s.fen, s.moves.join(' '), (e as Error).message); }
  }
}
for (const e of ENDGAME_POSITIONS) {
  try { const c = new Chess(e.fen); if (!c.moves().length) { bad++; console.log('NO MOVES', e.id); } } catch (err) { bad++; console.log('BAD FEN', e.id, (err as Error).message); }
}
console.log('lessons', LESSONS.length, 'steps', LESSONS.reduce((n,l)=>n+l.steps.length,0), 'endgames', ENDGAME_POSITIONS.length, 'bad', bad);
