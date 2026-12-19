import { Chess, type Move } from 'chess.js';
import type {
  Classification, ClassificationCounts, Color, EngineLine, EngineResult, GameRecord, GameReview,
  MoveAnnotation, MoveRecord, PhaseAccuracy, ReviewSummary,
} from '../types';
import { StockfishEngine } from './engine';
import { detectOpening, isBookMove } from '../data/openings';
import { evalCp, evalToBarPercent, formatEval, winPercentFromCp, whiteScore } from './chess';

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function emptyCounts(): ClassificationCounts {
  return { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0, 'missed-win': 0, 'only-move': 0, forced: 0 };
}

export function uciToSan(fen: string, uci: string | null | undefined): string {
  if (!uci) return '';
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
    return m?.san ?? uci;
  } catch {
    return uci;
  }
}

/** Convert an engine PV (UCI) to SAN, stopping if a move is illegal. */
export function pvToSan(fen: string, pv: string[], maxPlies = 8): string[] {
  const out: string[] = [];
  try {
    const c = new Chess(fen);
    let turn: Color = c.turn();
    let moveNumber = Number(fen.split(' ')[5] ?? 1) || 1;
    for (const uci of pv.slice(0, maxPlies)) {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!m) break;
      let text = m.san;
      if (turn === 'w') text = `${moveNumber}. ${text}`;
      else if (out.length === 0) text = `${moveNumber}... ${text}`;
      out.push(text);
      if (turn === 'b') moveNumber += 1;
      turn = c.turn();
    }
  } catch {
    // ignore malformed lines
  }
  return out;
}

function terminalWhiteEval(chess: Chess): number {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -2000 : 2000;
  return 0;
}

function lineMoverScore(line: EngineLine | undefined, turn: Color, color: Color): number {
  if (!line) return 0;
  const ws = whiteScore(line.scoreCp, line.scoreMate, turn);
  return evalCp(ws.cp, ws.mate) * (color === 'w' ? 1 : -1);
}

function lineWhiteEval(line: EngineLine | undefined, turn: Color): number {
  if (!line) return 0;
  const ws = whiteScore(line.scoreCp, line.scoreMate, turn);
  return evalCp(ws.cp, ws.mate);
}

function accuracyFromSwing(beforeMover: number, afterMover: number): number {
  const wpBefore = winPercentFromCp(Math.max(-1000, Math.min(1000, beforeMover)));
  const wpAfter = winPercentFromCp(Math.max(-1000, Math.min(1000, afterMover)));
  const acc = 103.1668 * Math.exp(-0.04354 * (wpBefore - wpAfter)) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

function isSacrifice(fenAfter: string, moveTo: string): boolean {
  try {
    const c = new Chess(fenAfter);
    const caps = c.moves({ verbose: true }) as Move[];
    for (const m of caps) {
      if (!m.captured) continue;
      const capturedVal = PIECE_VALUES[m.captured] ?? 0;
      const attackerVal = PIECE_VALUES[m.piece] ?? 0;
      const net = capturedVal - attackerVal;
      if (net >= 2 && (m.to === moveTo || net >= 4)) return true;
      // Capturing the moved piece with a clearly cheaper attacker is also a sacrifice.
      if (m.to === moveTo && net >= 1 && (m.piece === 'p' || m.piece === 'n' || m.piece === 'b')) return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function phaseFor(ply: number, fenAfter: string): 'opening' | 'middlegame' | 'endgame' {
  if (ply <= 20) return 'opening';
  try {
    const board = new Chess(fenAfter).board();
    let nonPawn = 0;
    for (const row of board) for (const sq of row) if (sq && sq.type !== 'p' && sq.type !== 'k') nonPawn += PIECE_VALUES[sq.type] ?? 0;
    if (nonPawn <= 12) return 'endgame';
  } catch {
    // ignore
  }
  return ply >= 72 ? 'endgame' : 'middlegame';
}

function fmtPawns(v: number): string {
  return `${(Math.abs(v) / 100).toFixed(1)} pawns`;
}

function moveSide(color: Color): string {
  return color === 'w' ? 'White' : 'Black';
}

/**
 * Classify one move and produce a human-readable explanation.
 * All "before"/"after" values here are from the mover's perspective.
 */
export function classifyMove(input: {
  move: MoveRecord;
  fenBeforeChess: Chess;
  beforeLines: EngineLine[];
  afterLines: EngineLine[];
  afterIsTerminal: boolean;
  afterTerminalEval: number;
  sansBefore: string[];
  openingName: string | null;
}): MoveAnnotation {
  const { move, beforeLines, afterLines, sansBefore, openingName } = input;
  const beforeTurn = input.fenBeforeChess.turn();
  const afterTurn: Color = beforeTurn === 'w' ? 'b' : 'w';
  const sign = move.color === 'w' ? 1 : -1;

  const bestLine = beforeLines[0];
  const secondLine = beforeLines[1];
  const bestMove = bestLine?.pv[0] ?? '';
  const beforeMoverRaw = lineMoverScore(bestLine, beforeTurn, move.color);
  const beforeMover = Math.max(-2000, Math.min(2000, beforeMoverRaw));
  const afterMover = input.afterIsTerminal ? input.afterTerminalEval * sign : Math.max(-2000, Math.min(2000, lineMoverScore(afterLines[0], afterTurn, move.color)));
  const beforeWhite = lineWhiteEval(bestLine, beforeTurn);
  const afterWhite = input.afterIsTerminal ? input.afterTerminalEval : Math.max(-2000, Math.min(2000, lineWhiteEval(afterLines[0], afterTurn)));

  const playedBest = Boolean(bestMove) && move.uci.slice(0, 4) === bestMove.slice(0, 4) && (move.uci[4] ?? '') === (bestMove[4] ?? '');
  const cpLoss = Math.max(0, Math.round(beforeMover - afterMover));
  const accuracy = accuracyFromSwing(beforeMover, afterMover);
  const legalCount = input.fenBeforeChess.moves().length;
  const forced = legalCount === 1;
  const book = isBookMove(sansBefore, move.san);
  const secondBestMove = secondLine?.pv[0] ?? null;
  const secondMover = secondLine ? lineMoverScore(secondLine, beforeTurn, move.color) : null;
  const isOnlyMove = !forced && !book && playedBest && secondMover !== null && beforeMover - secondMover >= 140 && secondMover < beforeMover - 100;
  const sacrifice = isSacrifice(move.fenAfter, move.to);
  const mate = move.san.includes('#');
  const phase = phaseFor(move.ply, move.fenAfter);
  const opening = openingName ?? detectOpening(sansBefore)?.name ?? null;

  let classification: Classification;
  if (forced) classification = 'forced';
  else if (book) classification = 'book';
  else if (beforeMover >= 200 && afterMover < 120 && cpLoss >= 150) classification = 'missed-win';
  else if (playedBest && cpLoss <= 25 && afterMover >= 80 && ((sacrifice && !book) || (mate && sacrifice))) classification = 'brilliant';
  else if (cpLoss >= 300) classification = 'blunder';
  else if (cpLoss >= 150) classification = 'mistake';
  else if (cpLoss >= 50) classification = 'inaccuracy';
  else if (isOnlyMove) classification = 'only-move';
  else if (playedBest || cpLoss <= 8) {
    const isGreat = mate || (beforeMover <= -60 && afterMover >= 150) || (afterMover - beforeMover >= 250 && afterMover >= 150);
    classification = isGreat ? 'great' : 'best';
  } else if (cpLoss <= 20) classification = 'excellent';
  else classification = 'good';

  const bestSan = bestMove ? uciToSan(move.fenBefore, bestMove) : '';
  const bestPvSan = bestLine ? pvToSan(move.fenBefore, bestLine.pv, 8) : [];
  const alternativeLine = bestPvSan.join(' ');
  const side = moveSide(move.color);
  const bestEvalText = formatEval(bestLine?.scoreCp ?? null, bestLine?.scoreMate ?? null, beforeTurn === move.color ? 'white' : 'black');

  let explanation = '';
  const tacticHint = (() => {
    if (!bestSan) return '';
    try {
      const c = new Chess(move.fenBefore);
      const best = c.move({ from: bestMove.slice(0, 2), to: bestMove.slice(2, 4), promotion: bestMove[4] || undefined });
      if (!best) return '';
      if (best.san.includes('#')) return `The key idea was the mating move ${best.san}.`;
      if (best.captured) return `${best.san} wins material immediately.`;
      if (best.san.includes('+')) return `${best.san} gives check and forces a reply.`;
      if (best.san === 'O-O' || best.san === 'O-O-O') return `${best.san} tucks the king away safely.`;
      return `${best.san} was the precise move because it improves the worst-placed piece and limits counterplay.`;
    } catch {
      return '';
    }
  })();

  switch (classification) {
    case 'forced':
      if (cpLoss >= 150) explanation = `${move.san} was the only legal move, so the evaluation drop is not a choice. Still, note why the position became so constrained before this move.`;
      else explanation = `${move.san} was the only legal move. Nothing else was available, so it is classified as forced.`;
      break;
    case 'book':
      explanation = `${move.san} follows known opening theory${opening ? ` in the ${opening}` : ''}. It is a book move, so the engine’s preference does not affect your accuracy.`;
      break;
    case 'missed-win':
      explanation = `A big chance missed. ${move.san} lets a winning advantage slip: the evaluation falls from ${fmtPawns(beforeMover)} in your favour to ${fmtPawns(Math.max(0, afterMover))}${afterMover < 0 ? ' against you' : ''}. ${bestSan} was the move to play${alternativeLine ? `, with the line ${alternativeLine}` : ''}.`;
      break;
    case 'brilliant':
      explanation = mate
        ? `${move.san}!! is a brilliant finishing blow — checkmate, with a sacrifice along the way. The engine confirms it as the best move.`
        : `${move.san}!! is a sound sacrifice. The engine confirms it as the best move: despite giving material, ${side} keeps a decisive edge (${beforeMover >= 0 ? '+' : ''}${(afterMover / 100).toFixed(1)}). Key continuation: ${bestPvSan.slice(0, 5).join(' ')}${bestPvSan.length > 5 ? ' …' : ''}.`;
      break;
    case 'blunder':
      explanation = `${move.san}?? is a blunder, costing about ${fmtPawns(cpLoss)}. ${bestSan} was the move to play. ${tacticHint}${alternativeLine ? ` Main line: ${alternativeLine}.` : ''}`;
      break;
    case 'mistake':
      explanation = `${move.san}? is a mistake. It gives up roughly ${fmtPawns(cpLoss)} compared with ${bestSan}. ${tacticHint}${alternativeLine ? ` The engine’s plan runs ${alternativeLine}.` : ''}`;
      break;
    case 'inaccuracy':
      explanation = `${move.san}?! is a small inaccuracy. It loses about ${fmtPawns(cpLoss)} of evaluation, while ${bestSan} kept the position more precise${beforeWhite !== 0 ? ` (${bestEvalText === '0.00' ? 'level' : bestEvalText})` : ''}.`;
      break;
    case 'only-move':
      explanation = `${move.san}! was the only move to keep the position. The second-best move drops the evaluation by ${fmtPawns((beforeMover - (secondMover ?? beforeMover)))}. Continuation: ${bestPvSan.slice(0, 5).join(' ')}.`;
      break;
    case 'great':
      explanation = `${move.san}! is a great move. It changes the course of the game: the mover’s evaluation swings from ${(beforeMover / 100).toFixed(2)} to +${(afterMover / 100).toFixed(2)}. Main line: ${bestPvSan.slice(0, 5).join(' ')}${bestPvSan.length > 5 ? ' …' : ''}.`;
      break;
    case 'best':
      explanation = `Best move. ${move.san} matches the engine’s top choice.${bestPvSan.length > 1 ? ` Continuation: ${bestPvSan.slice(0, 5).join(' ')}${bestPvSan.length > 5 ? ' …' : ''}.` : ''}`;
      break;
    case 'excellent':
      explanation = `${move.san} is an excellent move, very close to the engine’s top choice ${bestSan}.`;
      break;
    default:
      explanation = `${move.san} is a reasonable move, but ${bestSan} was slightly stronger${alternativeLine ? `: ${alternativeLine}` : ''}.`;
      break;
  }

  // Add a short note about what a mistake allowed, when the drop is large.
  if ((classification === 'blunder' || classification === 'mistake') && afterMover <= -300) {
    explanation += ` After ${move.san}, ${side === 'White' ? 'Black' : 'White'} is winning by force.`;
  }

  return {
    ply: move.ply,
    moveNumber: move.moveNumber,
    color: move.color,
    san: move.san,
    uci: move.uci,
    fenBefore: move.fenBefore,
    fenAfter: move.fenAfter,
    evalBefore: beforeWhite,
    evalAfter: afterWhite,
    bestMove,
    bestSan,
    bestLine: bestPvSan,
    secondBestMove,
    secondBestEval: secondMover,
    playedBest,
    classification,
    cpLoss,
    accuracy: Math.round(accuracy * 10) / 10,
    explanation,
    phase,
    isSacrifice: sacrifice,
    timeSpentMs: move.timeSpentMs,
  };
}

function averageAccuracy(moves: MoveAnnotation[]): number {
  if (!moves.length) return 0;
  const total = moves.reduce((sum, m) => sum + m.accuracy, 0);
  return Math.round((total / moves.length) * 10) / 10;
}

function avgCpLoss(moves: MoveAnnotation[]): number {
  if (!moves.length) return 0;
  return Math.round(moves.reduce((s, m) => s + m.cpLoss, 0) / moves.length);
}

function accuracyToPerformance(accuracy: number): number {
  // A transparent, smooth estimate derived only from accuracy. It is not an official rating.
  const anchors: [number, number][] = [[35, 500], [50, 750], [65, 1050], [75, 1350], [82, 1650], [88, 1950], [93, 2250], [97, 2550], [100, 2800]];
  if (accuracy <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [x1, y1] = anchors[i - 1];
    const [x2, y2] = anchors[i];
    if (accuracy <= x2) return Math.round(y1 + ((accuracy - x1) / (x2 - x1)) * (y2 - y1));
  }
  return anchors[anchors.length - 1][1];
}

function phaseAcc(moves: MoveAnnotation[], color: Color, phase: 'opening' | 'middlegame' | 'endgame'): PhaseAccuracy {
  const ms = moves.filter((m) => m.color === color && m.phase === phase);
  if (!ms.length) return { accuracy: null, moves: 0 };
  return { accuracy: averageAccuracy(ms), moves: ms.length };
}

export function buildReviewSummary(moves: MoveAnnotation[], startEvalWhite: number): ReviewSummary {
  const whiteMoves = moves.filter((m) => m.color === 'w');
  const blackMoves = moves.filter((m) => m.color === 'b');
  const wc = emptyCounts();
  const bc = emptyCounts();
  moves.forEach((m) => {
    (m.color === 'w' ? wc : bc)[m.classification] += 1;
  });
  const whiteAccuracy = averageAccuracy(whiteMoves);
  const blackAccuracy = averageAccuracy(blackMoves);
  const graph = [{ ply: 0, eval: startEvalWhite }, ...moves.map((m) => ({ ply: m.ply, eval: m.evalAfter }))];
  return {
    whiteAccuracy,
    blackAccuracy,
    whiteAvgCpLoss: avgCpLoss(whiteMoves),
    blackAvgCpLoss: avgCpLoss(blackMoves),
    whiteEstimatedPerformance: whiteMoves.length ? accuracyToPerformance(whiteAccuracy) : null,
    blackEstimatedPerformance: blackMoves.length ? accuracyToPerformance(blackAccuracy) : null,
    whiteCounts: wc,
    blackCounts: bc,
    opening: { white: phaseAcc(moves, 'w', 'opening'), black: phaseAcc(moves, 'b', 'opening') },
    middlegame: { white: phaseAcc(moves, 'w', 'middlegame'), black: phaseAcc(moves, 'b', 'middlegame') },
    endgame: { white: phaseAcc(moves, 'w', 'endgame'), black: phaseAcc(moves, 'b', 'endgame') },
    evalGraph: graph,
    totalBrilliant: wc.brilliant + bc.brilliant,
    totalGreat: wc.great + bc.great,
    totalBlunders: wc.blunder + bc.blunder,
    totalMistakes: wc.mistake + bc.mistake,
    totalMissedWins: wc['missed-win'] + bc['missed-win'],
  };
}

export interface ReviewProgress {
  done: number;
  total: number;
  phase: 'engine' | 'classify' | 'done';
}

export interface RunReviewOptions {
  depth?: number;
  movetime?: number;
  onProgress?: (p: ReviewProgress) => void;
  engine?: StockfishEngine;
}

/**
 * Run a full, free game review. One MultiPV-2 analysis is made per position,
 * plus a final position. Engine work runs in a Web Worker.
 */
export async function runGameReview(game: GameRecord, options: RunReviewOptions = {}): Promise<GameReview> {
  if (game.variant !== 'standard') throw new Error('Engine review is available for standard chess games. Variant games can still be replayed.');
  const depth = Math.min(20, Math.max(6, options.depth ?? 12));
  const movetime = options.movetime ?? 320;
  const engine = options.engine ?? new StockfishEngine();
  const ownEngine = !options.engine;
  const total = game.moves.length + 1;
  const positions: { fen: string; terminal: boolean; terminalEval: number; result?: EngineResult }[] = [];

  // Build the list of positions. Terminal positions do not need an engine call.
  const fens: string[] = [game.startFen];
  game.moves.forEach((m) => fens.push(m.fenAfter));

  const results: (EngineResult | null)[] = [];
  try {
    for (let i = 0; i < fens.length; i++) {
      const fen = fens[i];
      const c = new Chess(fen);
      if (c.isGameOver()) {
        results.push(null);
        options.onProgress?.({ done: i + 1, total, phase: 'engine' });
        continue;
      }
      options.onProgress?.({ done: i, total, phase: 'engine' });
      const res = await engine.analyze(fen, { depth, movetime, multiPV: i === fens.length - 1 ? 1 : 2, skill: 20 });
      results.push(res);
      options.onProgress?.({ done: i + 1, total, phase: 'engine' });
    }
  } finally {
    if (ownEngine) engine.terminate();
  }

  options.onProgress?.({ done: total, total, phase: 'classify' });
  const sansSoFar: string[] = [];
  const annotations: MoveAnnotation[] = [];
  for (let i = 0; i < game.moves.length; i++) {
    const move = game.moves[i];
    const fenBefore = fens[i];
    const fenAfter = fens[i + 1];
    const beforeRes = results[i];
    const afterChess = new Chess(fenAfter);
    const afterTerminal = afterChess.isGameOver();
    const beforeChess = new Chess(fenBefore);
    const afterLines = results[i + 1]?.lines ?? [];
    const beforeLines = beforeRes?.lines ?? [];
    // If no multi-PV info was produced but a best move exists, synthesise a single line.
    const linesForMove = beforeLines.length ? beforeLines : beforeRes?.bestMove ? [{ multipv: 1, depth: beforeRes.depth, scoreCp: 0, scoreMate: null, pv: [beforeRes.bestMove] }] : [];
    const opening = detectOpening(sansSoFar);
    const ann = classifyMove({
      move,
      fenBeforeChess: beforeChess,
      beforeLines: linesForMove,
      afterLines,
      afterIsTerminal: afterTerminal,
      afterTerminalEval: afterTerminal ? terminalWhiteEval(afterChess) : 0,
      sansBefore: [...sansSoFar],
      openingName: opening?.name ?? null,
    });
    annotations.push(ann);
    sansSoFar.push(move.san);
  }

  const firstResult = results[0];
  const firstWhite = firstResult?.lines[0] ? lineWhiteEval(firstResult.lines[0], new Chess(fens[0]).turn()) : new Chess(fens[0]).isCheckmate() ? terminalWhiteEval(new Chess(fens[0])) : 0;
  const summary = buildReviewSummary(annotations, firstWhite);
  options.onProgress?.({ done: total, total, phase: 'done' });

  return {
    gameId: game.id,
    userId: game.userId,
    depth,
    engine: 'Stockfish 19 Lite (single-thread WASM)',
    createdAt: new Date().toISOString(),
    moves: annotations,
    summary,
  };
}

/** Convert a white-perspective evaluation number into a bar percentage (helper for review graph). */
export function evalBarFromCp(cp: number | null, mate: number | null): number {
  return evalToBarPercent(cp, mate);
}

/** Convert UCI moves to SAN for a list; used by UI helpers. */
export function sanLineFromUci(fen: string, uciMoves: string[]): string[] {
  return pvToSan(fen, uciMoves, uciMoves.length);
}
