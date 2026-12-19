import type { EngineLine, EngineResult } from '../types';
import { asset } from './assets';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'searching' | 'error';

export interface AnalyzeOptions {
  depth?: number;
  movetime?: number;
  skill?: number;
  multiPV?: number;
}

interface PendingRequest {
  fen: string;
  turn: 'w' | 'b';
  opts: Required<Pick<AnalyzeOptions, 'depth' | 'multiPV' | 'skill'>> & { movetime?: number };
  resolve: (result: EngineResult) => void;
  reject: (error: Error) => void;
  lines: Map<number, EngineLine>;
  depthReached: number;
  cancelled: boolean;
}

const ENGINE_URL = asset('engine/stockfish-19-lite-single.js');

/**
 * A small, strict UCI client for the bundled Stockfish 19 Lite (single-thread WASM) worker.
 * The engine runs off the main UI thread. All scores are from the side-to-move perspective.
 */
export class StockfishEngine {
  private worker: Worker | null = null;
  private bootPromise: Promise<void> | null = null;
  private bootResolve: (() => void) | null = null;
  private bootReject: ((e: Error) => void) | null = null;
  private uciOk = false;
  private queue: PendingRequest[] = [];
  private current: PendingRequest | null = null;
  private terminated = false;
  status: EngineStatus = 'idle';
  onStatus: ((status: EngineStatus) => void) | null = null;
  lastError: string | null = null;

  constructor() {
    this.start();
  }

  private setStatus(status: EngineStatus) {
    this.status = status;
    this.onStatus?.(status);
  }

  private start() {
    this.setStatus('loading');
    try {
      this.worker = new Worker(ENGINE_URL);
    } catch (e) {
      this.lastError = 'Could not start the engine worker.';
      this.setStatus('error');
      return;
    }
    this.worker.onmessage = (event: MessageEvent) => {
      const data = event.data;
      const text = typeof data === 'string' ? data : typeof data?.data === 'string' ? data.data : '';
      if (text) this.handleLine(text);
    };
    this.worker.onerror = () => {
      this.lastError = 'The engine failed to load. Check that /engine/stockfish-19-lite-single.wasm is reachable.';
      this.setStatus('error');
      const err = new Error(this.lastError);
      this.bootReject?.(err);
      if (this.current) {
        this.current.reject(err);
        this.current = null;
      }
      for (const req of this.queue) req.reject(err);
      this.queue = [];
    };
    this.bootPromise = new Promise<void>((resolve, reject) => {
      this.bootResolve = resolve;
      this.bootReject = reject;
    });
    // Avoid an unhandled rejection if the worker fails before anyone awaits.
    this.bootPromise.catch(() => undefined);
    this.send('uci');
    window.setTimeout(() => {
      if (!this.uciOk && !this.terminated) {
        this.lastError = 'The chess engine took too long to start.';
        this.bootReject?.(new Error(this.lastError));
        this.setStatus('error');
      }
    }, 20000);
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  private handleLine(line: string) {
    if (line === 'uciok') {
      this.uciOk = true;
      this.send('setoption name Hash value 32');
      this.send('isready');
      return;
    }
    if (line === 'readyok') {
      if (this.status === 'loading') this.setStatus('ready');
      this.bootResolve?.();
      this.pump();
      return;
    }
    if (line.startsWith('info ')) {
      this.handleInfo(line);
      return;
    }
    if (line.startsWith('bestmove')) {
      this.finishCurrent(line);
    }
  }

  private handleInfo(line: string) {
    if (!this.current || !line.includes(' pv ')) return;
    if (line.includes('lowerbound') || line.includes('upperbound')) return;
    const tokens = line.split(/\s+/);
    let depth = 0;
    let multipv = 1;
    let scoreCp: number | null = null;
    let scoreMate: number | null = null;
    let pv: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === 'depth') depth = Number(tokens[i + 1]) || depth;
      else if (t === 'multipv') multipv = Number(tokens[i + 1]) || multipv;
      else if (t === 'score') {
        const kind = tokens[i + 1];
        const value = Number(tokens[i + 2]);
        if (kind === 'cp' && Number.isFinite(value)) scoreCp = value;
        else if (kind === 'mate' && Number.isFinite(value)) scoreMate = value;
      } else if (t === 'pv') {
        pv = tokens.slice(i + 1).filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) || m === 'e1g1' || m === 'e1c1' || m === 'e8g8' || m === 'e8c8');
        break;
      }
    }
    if (!pv.length) return;
    const req = this.current;
    req.lines.set(multipv, { multipv, depth, scoreCp, scoreMate, pv });
    if (depth > req.depthReached) req.depthReached = depth;
  }

  private finishCurrent(line: string) {
    const req = this.current;
    if (!req) return;
    this.current = null;
    const match = line.match(/^bestmove\s+(\S+)/);
    const best = match?.[1] && match[1] !== '(none)' ? match[1] : null;
    const lines = [...req.lines.values()].sort((a, b) => a.multipv - b.multipv);
    req.resolve({
      fen: req.fen,
      turn: req.turn,
      depth: req.depthReached,
      lines,
      bestMove: best,
      cancelled: req.cancelled,
    });
    if (this.queue.length) this.pump();
    else if (this.status !== 'error' && this.status !== 'loading') this.setStatus('ready');
  }

  private pump() {
    if (this.current || this.terminated || !this.uciOk) return;
    const req = this.queue.shift();
    if (!req) return;
    this.current = req;
    this.setStatus('searching');
    this.send(`setoption name MultiPV value ${req.opts.multiPV}`);
    this.send(`setoption name Skill Level value ${req.opts.skill}`);
    this.send(`position fen ${req.fen}`);
    if (req.opts.movetime) {
      this.send(`go depth ${req.opts.depth} movetime ${req.opts.movetime}`);
    } else {
      this.send(`go depth ${req.opts.depth}`);
    }
  }

  /**
   * Analyse a position. Calling this again cancels the active search (the cancelled
   * promise resolves with cancelled: true) so live analysis always follows the board.
   */
  analyze(fen: string, options: AnalyzeOptions = {}): Promise<EngineResult> {
    if (this.terminated) return Promise.reject(new Error('Engine terminated'));
    if (this.status === 'error') return Promise.reject(new Error(this.lastError ?? 'Engine unavailable'));
    const req: PendingRequest = {
      fen,
      turn: fen.split(' ')[1] === 'b' ? 'b' : 'w',
      opts: {
        depth: options.depth ?? 12,
        multiPV: Math.max(1, Math.min(5, options.multiPV ?? 1)),
        skill: Math.max(0, Math.min(20, options.skill ?? 20)),
        ...(options.movetime ? { movetime: options.movetime } : {}),
      },
      resolve: () => undefined,
      reject: () => undefined,
      lines: new Map(),
      depthReached: 0,
      cancelled: false,
    };
    // Keep only the newest queued request; it represents what the board needs now.
    for (const queued of this.queue) queued.resolve({ fen: queued.fen, turn: queued.turn, depth: 0, lines: [], bestMove: null, cancelled: true });
    this.queue = [];
    const promise = new Promise<EngineResult>((resolve, reject) => {
      req.resolve = resolve;
      req.reject = reject;
    });
    this.queue.push(req);
    if (this.status === 'ready') this.pump();
    else if (this.current) {
      // Signal the running search to stop; the queued request starts on bestmove.
      const active = this.current;
      if (!active.cancelled) {
        active.cancelled = true;
        this.send('stop');
      }
    }
    return promise;
  }

  /** Cancel active search without starting a new one. */
  stop() {
    if (this.current && !this.current.cancelled) {
      this.current.cancelled = true;
      this.send('stop');
    }
    for (const queued of this.queue) queued.resolve({ fen: queued.fen, turn: queued.turn, depth: 0, lines: [], bestMove: null, cancelled: true });
    this.queue = [];
  }

  terminate() {
    this.terminated = true;
    this.stop();
    this.worker?.terminate();
    this.worker = null;
  }
}

/** Convert an engine line score (side-to-move) to White's perspective. */
export function lineWhiteScore(line: EngineLine, turn: 'w' | 'b'): { cp: number | null; mate: number | null } {
  const sign = turn === 'w' ? 1 : -1;
  return {
    cp: line.scoreCp === null ? null : line.scoreCp * sign,
    mate: line.scoreMate === null ? null : line.scoreMate * sign,
  };
}

/**
 * Pick a move from multi-PV lines, adding controlled randomness for weaker or
 * "human-like" bots. Strong bots (randomness 0) always play the engine's best move.
 */
export function chooseEngineMove(result: EngineResult, randomness = 0): string | null {
  const lines = result.lines.filter((l) => l.pv.length > 0);
  if (!lines.length) return result.bestMove;
  if (randomness <= 0 || lines.length === 1) return result.bestMove ?? lines[0].pv[0];
  const top = lines[0];
  const topScore = top.scoreMate !== null ? Math.sign(top.scoreMate) * 100000 : top.scoreCp ?? 0;
  const tolerance = 40 + randomness * 120;
  const candidates = lines.filter((l) => {
    const s = l.scoreMate !== null ? Math.sign(l.scoreMate) * 100000 : l.scoreCp ?? 0;
    return topScore - s <= tolerance;
  });
  if (candidates.length <= 1) return result.bestMove ?? top.pv[0];
  const weights = candidates.map((_, i) => 0.72 ** i);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i].pv[0];
  }
  return result.bestMove ?? top.pv[0];
}

export interface SkillPreset {
  level: number;
  label: string;
  elo: string;
  skill: number;
  depth: number;
  movetime?: number;
  description: string;
}

/** Difficulty presets. Elo labels are estimates, not official ratings. */
export const SKILL_LEVELS: SkillPreset[] = [
  { level: 1, label: 'Level 1 · Novice', elo: '~600–800', skill: 0, depth: 1, movetime: 120, description: 'Very forgiving. Good for learning how pieces move.' },
  { level: 2, label: 'Level 2 · Beginner', elo: '~800–1000', skill: 1, depth: 2, movetime: 180, description: 'Makes simple plans and misses advanced tactics.' },
  { level: 3, label: 'Level 3 · Casual', elo: '~1000–1200', skill: 3, depth: 3, movetime: 260, description: 'Punishes loose pieces but allows chances.' },
  { level: 4, label: 'Level 4 · Club novice', elo: '~1200–1400', skill: 5, depth: 5, movetime: 350, description: 'Solid tactical awareness with occasional slips.' },
  { level: 5, label: 'Level 5 · Club player', elo: '~1400–1600', skill: 8, depth: 7, movetime: 450, description: 'A tough sparring partner for improving players.' },
  { level: 6, label: 'Level 6 · Strong club', elo: '~1600–1850', skill: 11, depth: 9, movetime: 600, description: 'Punishes most inaccuracies and converts advantages.' },
  { level: 7, label: 'Level 7 · Expert', elo: '~1850–2100', skill: 14, depth: 11, movetime: 800, description: 'Very accurate. You need a real plan to beat it.' },
  { level: 8, label: 'Level 8 · Master', elo: '~2100–2400', skill: 17, depth: 13, movetime: 1000, description: 'Deep tactics and strong positional play.' },
  { level: 9, label: 'Level 9 · Grandmaster', elo: '~2400–2700', skill: 20, depth: 16, movetime: 1400, description: 'Full-strength engine play at short thinking time.' },
  { level: 10, label: 'Level 10 · Maximum', elo: '2700+', skill: 20, depth: 20, movetime: 2200, description: 'The deepest search available in this browser.' },
];

export function difficultyOptionsForBot(elo: string): { skill: number; depth: number; movetime: number } {
  const n = Number(elo.replace(/[^0-9]/g, '').slice(0, 4));
  if (elo.includes('3200') || elo.includes('Maximum')) return { skill: 20, depth: 22, movetime: 2800 };
  if (!Number.isFinite(n) || n < 600) return { skill: 2, depth: 2, movetime: 200 };
  const idx = Math.max(0, Math.min(SKILL_LEVELS.length - 1, Math.round((n - 700) / 220)));
  const p = SKILL_LEVELS[idx];
  return { skill: p.skill, depth: p.depth, movetime: p.movetime ?? 400 };
}
