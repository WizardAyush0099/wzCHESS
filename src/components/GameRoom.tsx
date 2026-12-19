import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, Bot, Clock3, Flag, Handshake, Lightbulb, Loader2, Play, RefreshCw, RotateCcw, Undo2, WifiOff,
} from 'lucide-react';
import type { BotProfile, Color, GameRecord, GameSource, MoveRecord, TimeControl } from '../types';
import type { SkillPreset } from '../lib/engine';
import { asset } from '../lib/assets';
import { StockfishEngine, chooseEngineMove } from '../lib/engine';
import { useStockfish } from '../lib/useEngine';
import ChessBoard from './Board';
import { Avatar, Modal, Notice, EvalBar } from './ui';
import { START_FEN, cn, evalCp, fenWithTurn, formatClock, formatDuration, timeControlTitle, uid, whiteScore } from '../lib/chess';
import { pickLine } from '../data/bots';
import { detectOpening } from '../data/openings';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { DEFAULT_PREFERENCES } from '../lib/db';
import { saveGameRecord } from '../lib/services';
import { haptic, playSound } from '../lib/sounds';
import { terminationLabel } from '../lib/stats';

export type VariantId = 'standard' | 'three-check' | 'king-of-the-hill';

export interface GameRoomConfig {
  mode: 'computer' | 'bot' | 'local' | 'variant';
  variant: VariantId;
  bot?: BotProfile | null;
  skill?: SkillPreset | null;
  playerColor: Color;
  playerName: string;
  opponentName: string;
  opponentAvatar?: string | null;
  opponentEmoji?: string | null;
  opponentUserId?: string | null;
  botId?: string | null;
  baseFen?: string;
  openingMoves?: string[];
  timeControl: TimeControl;
  hintsDefault?: boolean;
  allowTakeback?: boolean;
  save?: boolean;
  contextLabel?: string;
  backTo?: string;
  backLabel?: string;
}

interface EndState {
  winner: Color | null;
  reason: string;
  result: 'win' | 'loss' | 'draw';
  gameId: string | null;
  accuracyText?: string;
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const KOTH = new Set(['d4', 'e4', 'd5', 'e5']);
const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function initGame(config: GameRoomConfig): Chess {
  const g = new Chess(config.baseFen ?? START_FEN);
  if (config.openingMoves?.length) {
    for (const san of config.openingMoves) {
      try {
        if (!g.move(san)) break;
      } catch {
        break;
      }
    }
  }
  return g;
}

function verboseMoves(g: Chess | null): Move[] {
  if (!g) return [];
  try {
    return g.history({ verbose: true }) as Move[];
  } catch {
    return [];
  }
}

function findKing(g: Chess, color: Color): string | null {
  for (const row of g.board()) for (const sq of row) if (sq && sq.type === 'k' && sq.color === color) return sq.square;
  return null;
}

function replayRecords(baseFen: string, g: Chess, times: Record<number, number>): MoveRecord[] {
  const c = new Chess(baseFen);
  const out: MoveRecord[] = [];
  g.history().forEach((san, idx) => {
    const fenBefore = c.fen();
    let m: Move | null = null;
    try {
      m = c.move(san);
    } catch {
      m = null;
    }
    if (!m) return;
    const ply = out.length + 1;
    out.push({
      ply, moveNumber: m.color === 'w' ? Math.ceil(ply / 2) : Math.floor(ply / 2), color: m.color, san: m.san,
      uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion,
      fenBefore, fenAfter: c.fen(), timeSpentMs: times[ply], clockMs: undefined,
    });
  });
  return out;
}

function PlayerStrip({
  name, subtitle, avatarSrc, emoji, color, clockMs, active, thinking, captured, materialDiff, pieceSet, timed, isEngine,
}: {
  name: string; subtitle?: string; avatarSrc?: string | null; emoji?: string | null; color: Color; clockMs: number; active: boolean; thinking: boolean;
  captured: { type: string; color: Color }[]; materialDiff: number; pieceSet: string; timed: boolean; isEngine: boolean;
}) {
  const low = timed && Number.isFinite(clockMs) && clockMs < 20000;
  return (
    <div className={cn('flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 transition-colors', active ? 'border-brand/60 bg-brandsoft/60' : 'border-line bg-surface')}>
      <div className="flex items-center gap-2.5 min-w-0">
        {emoji ? (
          <span className="w-10 h-10 rounded-full grid place-items-center text-[20px] border" style={{ background: 'var(--surface-2)', borderColor: 'var(--line)' }}>{emoji}</span>
        ) : (
          <Avatar name={name} src={avatarSrc ?? undefined} size={40} />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-[14px] truncate">{name}</span>
            {isEngine && <span className="badge badge-info !h-[19px] !px-1.5 !text-[9.5px]">ENGINE</span>}
          </div>
          <div className="flex items-center gap-2 min-h-[20px]">
            <div className="flex items-center -space-x-1.5">
              {captured.map((p, i) => (
                <img key={i} src={asset(`pieces/${pieceSet}/${p.color}${p.type.toUpperCase()}.svg`)} alt="" className="w-[17px] h-[17px] object-contain opacity-80" />
              ))}
            </div>
            {materialDiff > 0 && <span className="text-[11px] font-bold text-muted">+{materialDiff}</span>}
            {thinking && <span className="text-[11.5px] text-muted inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-brand pulse-dot" /> thinking…</span>}
            {subtitle && !thinking && <span className="text-[11.5px] text-muted truncate">{subtitle}</span>}
          </div>
        </div>
      </div>
      <div className={cn('flex items-center gap-2 flex-none rounded-xl px-3 py-1.5 border font-mono text-[17px] font-bold tabular-nums', active ? 'bg-surface border-brand/50' : 'bg-surface2 border-line text-muted', low && active && 'text-danger border-danger/50')}>
        {timed ? <><Clock3 size={14} className="opacity-60" />{formatClock(clockMs)}</> : <><Clock3 size={14} className="opacity-60" />∞</>}
      </div>
    </div>
  );
}

export default function GameRoom({ config }: { config: GameRoomConfig }) {
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const prefs = user ? db.preferences[user.id] ?? DEFAULT_PREFERENCES : DEFAULT_PREFERENCES;
  const { engineRef, status: engineStatus, generation, retry: retryEngine } = useStockfish();
  const isEngineMode = config.mode === 'computer' || config.mode === 'bot';
  const spokenBot = config.mode === 'bot' ? config.bot ?? null : null;
  const timed = config.timeControl.initialSeconds !== null;
  const initialMs = timed ? (config.timeControl.initialSeconds as number) * 1000 : Infinity;
  const incMs = config.timeControl.incrementSeconds * 1000;

  const gameRef = useRef<Chess | null>(null);
  if (!gameRef.current) gameRef.current = initGame(config);

  const [myColor, setMyColor] = useState<Color>(config.playerColor);
  const [fen, setFen] = useState(gameRef.current.fen());
  const [orientation, setOrientation] = useState<'white' | 'black'>(config.playerColor === 'b' ? 'black' : 'white');
  const [thinking, setThinking] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [endState, setEndState] = useState<EndState | null>(null);
  const [hint, setHint] = useState<{ uci: string; san: string } | null>(null);
  const [hintPending, setHintPending] = useState(false);
  const [botLine, setBotLine] = useState<string>(() => (config.bot ? pickLine(config.bot.intro) : ''));
  const [confirmResign, setConfirmResign] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [drawPending, setDrawPending] = useState(false);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [takebacksLeft, setTakebacksLeft] = useState(3);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const gameOverRef = useRef(false);
  const premoveRef = useRef<{ from: string; to: string; promotion?: string } | null>(null);
  const startedAtRef = useRef(Date.now());
  const timesRef = useRef<Record<number, number>>({});
  const lastMoveAtRef = useRef(Date.now());
  const finishRef = useRef<(winner: Color | null, reason: string) => void>(() => undefined);
  const clockRef = useRef({ w: initialMs, b: initialMs, active: gameRef.current!.turn() as Color, running: timed, last: performance.now() });
  const [clockDisplay, setClockDisplay] = useState({ w: initialMs, b: initialMs });

  const g = gameRef.current as Chess;
  const moves = verboseMoves(g);
  const lastVerbose = moves[moves.length - 1];
  const lastMove = lastVerbose ? { from: lastVerbose.from, to: lastVerbose.to } : null;
  const turn = g.turn() as Color;
  const isMyTurn = turn === myColor;
  const checks = useMemo(() => {
    let w = 0;
    let b = 0;
    for (const m of moves) if (m.san.includes('+')) m.color === 'w' ? (w += 1) : (b += 1);
    return { w, b };
  }, [fen]); // eslint-disable-line react-hooks/exhaustive-deps

  const capturedByWhite = moves.filter((m) => m.color === 'w' && m.captured).map((m) => ({ type: m.captured as string, color: 'b' as Color }));
  const capturedByBlack = moves.filter((m) => m.color === 'b' && m.captured).map((m) => ({ type: m.captured as string, color: 'w' as Color }));
  const whiteMaterial = capturedByWhite.reduce((s, p) => s + (PIECE_VALUE[p.type] ?? 0), 0);
  const blackMaterial = capturedByBlack.reduce((s, p) => s + (PIECE_VALUE[p.type] ?? 0), 0);
  const diff = whiteMaterial - blackMaterial;

  const whiteName = myColor === 'w' ? config.playerName : config.opponentName;
  const blackName = myColor === 'b' ? config.playerName : config.opponentName;
  const opponentColor = other(myColor);
  const engineProfile = config.bot?.engine ?? (config.skill ? { skill: config.skill.skill, depth: config.skill.depth, movetime: config.skill.movetime, randomness: 0, aggression: 0.4 } : null);

  const floorSec = config.timeControl.initialSeconds ?? 300;
  const sidebarHint = config.openingMoves?.length ? 'Opening practice' : config.variant !== 'standard' ? 'Variant rules active' : timed ? 'Unrated · clocks active' : 'Unrated · no clock';

  function playMoveSound(m: Move) {
    const kind = m.san.includes('#') ? 'end' : m.san.includes('+') ? 'check' : m.isKingsideCastle?.() || m.isQueensideCastle?.() ? 'castle' : m.captured ? 'capture' : 'move';
    playSound(kind, prefs.soundEnabled, prefs.soundVolume);
    haptic(12, prefs.haptic);
  }

  const settleClockForMove = useCallback((mover: Color) => {
    const c = clockRef.current;
    if (!Number.isFinite(c.w) && !Number.isFinite(c.b)) return;
    const now = performance.now();
    const elapsed = Math.min(now - c.last, 3_600_000);
    c.last = now;
    if (c.running) {
      c[mover] = Math.max(0, c[mover] - elapsed) + incMs;
      c.active = other(mover);
    }
    setClockDisplay({ w: c.w, b: c.b });
  }, [incMs]);

  function checkEndState(m: Move): { winner: Color | null; reason: string } | null {
    const gg = gameRef.current as Chess;
    if (gg.isCheckmate()) return { winner: m.color, reason: 'checkmate' };
    if (config.variant === 'three-check') {
      let count = 0;
      for (const h of verboseMoves(gg)) if (h.color === m.color && h.san.includes('+')) count += 1;
      if (count >= 3) return { winner: m.color, reason: 'three-check' };
    }
    if (config.variant === 'king-of-the-hill') {
      const king = findKing(gg, m.color);
      if (king && KOTH.has(king)) return { winner: m.color, reason: 'king-of-the-hill' };
    }
    if (gg.isStalemate()) return { winner: null, reason: 'stalemate' };
    if (gg.isThreefoldRepetition()) return { winner: null, reason: 'repetition' };
    if (gg.isInsufficientMaterial()) return { winner: null, reason: 'insufficient-material' };
    if (gg.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move' };
    return null;
  }

  function finishGame(winner: Color | null, reason: string) {
    if (gameOverRef.current) return;
    gameOverRef.current = true;
    clockRef.current.running = false;
    setClockDisplay({ w: clockRef.current.w, b: clockRef.current.b });
    setThinking(false);
    setPremove(null);
    premoveRef.current = null;
    const result: 'win' | 'loss' | 'draw' = winner === null ? 'draw' : winner === myColor ? 'win' : 'loss';
    const gg = gameRef.current as Chess;

    let gameId: string | null = null;
    const shouldSave = config.save !== false && Boolean(user);
    if (shouldSave && user) {
      gameId = uid('g');
      const records = replayRecords(config.baseFen ?? START_FEN, gg, timesRef.current);
      const opening = detectOpening(records.map((r) => r.san));
      const pgnResult = winner === null ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1';
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
      try {
        gg.setHeader('Event', config.contextLabel ?? 'wzChess game');
        gg.setHeader('Site', 'wzChess');
        gg.setHeader('Date', dateStr);
        gg.setHeader('White', whiteName);
        gg.setHeader('Black', blackName);
        gg.setHeader('Result', pgnResult);
        if (config.variant !== 'standard') gg.setHeader('Variant', config.variant);
        gg.setHeader('Termination', reason);
      } catch {
        // headers are optional for the archive
      }
      const source: GameSource = config.mode === 'bot' ? 'bot' : config.mode === 'computer' ? 'computer' : config.mode === 'local' ? 'local' : 'variant';
      const rec: GameRecord = {
        id: gameId, userId: user.id, source, variant: config.variant, botId: config.bot?.id ?? config.botId ?? null,
        opponentName: config.opponentName, opponentAvatar: config.opponentAvatar ?? null, opponentUserId: config.opponentUserId ?? null,
        playerColor: myColor, playerName: config.playerName, whiteName, blackName, playerRating: null, opponentRating: null,
        result, reason, pgn: gg.pgn(), startFen: config.baseFen ?? START_FEN, finalFen: gg.fen(), moves: records,
        timeControl: config.timeControl, rated: false, durationMs: Date.now() - startedAtRef.current, createdAt: new Date().toISOString(),
        openingName: opening?.name ?? null, openingEco: opening?.eco ?? null, accuracy: null, reviewed: false,
      };
      saveGameRecord(rec);
    }

    if (config.bot) {
      const end = result === 'draw' ? config.bot.reactions.endDraw : result === 'loss' ? config.bot.reactions.endWin : config.bot.reactions.endLoss;
      setBotLine(pickLine(end));
    }
    setEndState({ winner, reason, result, gameId });
    playSound('end', prefs.soundEnabled, prefs.soundVolume);

    if (gameId && prefs.autoReview && config.variant === 'standard') {
      window.setTimeout(() => navigate(`/review/${gameId}?auto=1`), 850);
    }
  }
  finishRef.current = finishGame;

  function applyMove(from: string, to: string, promotion?: string, opts: { timeSpentMs?: number } = {}): boolean {
    const gg = gameRef.current;
    if (!gg || gameOverRef.current) return false;
    const turnNow = gg.turn() as Color;
    if (turnNow !== clockRef.current.active) clockRef.current.active = turnNow;
    let m: Move | null = null;
    try {
      m = gg.move({ from, to, promotion });
    } catch {
      m = null;
    }
    if (!m) {
      playSound('illegal', prefs.soundEnabled, prefs.soundVolume);
      return false;
    }
    if (opts.timeSpentMs !== undefined) timesRef.current[moves.length + 1] = Math.max(0, Math.round(opts.timeSpentMs));
    settleClockForMove(turnNow);
    setHint(null);
    setPremove(null);
    premoveRef.current = null;
    setFen(gg.fen());
    playMoveSound(m);
    const ended = checkEndState(m);
    if (ended) {
      finishGame(ended.winner, ended.reason);
      return true;
    }
    if (gg.isGameOver()) {
      finishGame(gg.isCheckmate() ? other(gg.turn() as Color) : null, gg.isCheckmate() ? 'checkmate' : 'draw');
    }
    return true;
  }

  function handleBoardMove(from: string, to: string, promotion?: string): boolean {
    const gg = gameRef.current;
    if (!gg || gameOverRef.current) return false;
    if (isEngineMode && gg.turn() !== myColor) {
      if (!prefs.premoves) return false;
      premoveRef.current = { from, to, promotion };
      setPremove({ from, to });
      setStatusNote('Premove set. It will play automatically when it is your turn, if legal.');
      return true;
    }
    setStatusNote(null);
    return applyMove(from, to, promotion, { timeSpentMs: performance.now() - lastMoveAtRef.current });
  }

  // Apply a stored premove as soon as the engine has moved and it is our turn.
  useEffect(() => {
    const pm = premoveRef.current;
    if (!pm || endState) return;
    const gg = gameRef.current;
    if (!gg || gg.turn() !== myColor) return;
    premoveRef.current = null;
    setPremove(null);
    const timer = window.setTimeout(() => {
      if (!gameOverRef.current) applyMove(pm.from, pm.to, pm.promotion, { timeSpentMs: performance.now() - lastMoveAtRef.current });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [fen, endState, myColor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Engine moves.
  useEffect(() => {
    if (!isEngineMode || endState || !fen) return;
    const gg = gameRef.current;
    if (!gg || gg.isGameOver() || gg.turn() === myColor) return;
    if (engineError) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.status === 'error') {
      setEngineError(engine.lastError ?? 'The engine is unavailable.');
      return;
    }
    const expectedFen = gg.fen();
    let cancelled = false;
    const randomness = engineProfile?.randomness ?? 0;
    const opts = {
      depth: engineProfile?.depth ?? 8,
      skill: engineProfile?.skill ?? 10,
      movetime: engineProfile?.movetime,
      multiPV: randomness > 0.02 ? 3 : 1,
    };
    setThinking(true);
    const started = performance.now();
    engine.analyze(expectedFen, opts).then((res) => {
      if (cancelled || gameOverRef.current) return;
      if (gameRef.current?.fen() !== expectedFen) return;
      const chosen = chooseEngineMove(res, randomness);
      if (!chosen) {
        setThinking(false);
        return;
      }
      const delay = Math.max(0, 320 - (performance.now() - started));
      window.setTimeout(() => {
        if (cancelled || gameOverRef.current) return;
        if (gameRef.current?.fen() !== expectedFen) return;
        const beforeCount = verboseMoves(gameRef.current).length;
        const ok = applyMove(chosen.slice(0, 2), chosen.slice(2, 4), chosen[4] || undefined, { timeSpentMs: 0 });
        setThinking(false);
        if (ok && config.bot) {
          const after = verboseMoves(gameRef.current);
          const played = after[beforeCount];
          const top = res.lines[0];
          const botScore = top ? (top.scoreMate !== null ? (top.scoreMate >= 0 ? 1 : -1) * (1000 + Math.abs(top.scoreMate) * 100) : top.scoreCp ?? 0) : 0;
          if (played) {
            if (played.san.includes('+')) setBotLine(pickLine(config.bot.reactions.botCheck));
            else if (played.captured) setBotLine(pickLine(config.bot.reactions.botCapture));
            else if (botScore >= 350) setBotLine(pickLine(Math.random() < 0.45 ? config.bot.reactions.userBlunder : config.bot.reactions.winning));
            else if (botScore <= -250) setBotLine(pickLine(config.bot.reactions.losing));
            else if (Math.random() < 0.3) setBotLine(pickLine(config.bot.reactions.start));
          }
        }
      }, delay);
    }).catch((err: Error) => {
      if (cancelled) return;
      setThinking(false);
      setEngineError(err?.message || 'The engine could not complete its search.');
    });
    return () => {
      cancelled = true;
    };
  }, [fen, endState, myColor, engineError, generation]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clocks tick in a single interval. Ref-based so closures never go stale.
  useEffect(() => {
    const id = window.setInterval(() => {
      const c = clockRef.current;
      if (!c.running || (!Number.isFinite(c.w) && !Number.isFinite(c.b))) return;
      const now = performance.now();
      const elapsed = now - c.last;
      c.last = now;
      const active = c.active;
      c[active] = Math.max(0, c[active] - elapsed);
      setClockDisplay({ w: c.w, b: c.b });
      if (c[active] <= 0 && !gameOverRef.current) {
        c.running = false;
        finishRef.current(other(active), 'timeout');
      }
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  function resetGame(nextColor: Color) {
    const gg = initGame(config);
    gameRef.current = gg;
    gameOverRef.current = false;
    startedAtRef.current = Date.now();
    timesRef.current = {};
    premoveRef.current = null;
    setPremove(null);
    setMyColor(nextColor);
    setOrientation(nextColor === 'b' ? 'black' : 'white');
    setFen(gg.fen());
    setEndState(null);
    setThinking(false);
    setEngineError(null);
    setHint(null);
    setHintPending(false);
    setStatusNote(null);
    setConfirmResign(false);
    setConfirmDraw(false);
    setDrawPending(false);
    setTakebacksLeft(3);
    setBotLine(config.bot ? pickLine(config.bot.intro) : '');
    clockRef.current = { w: initialMs, b: initialMs, active: gg.turn() as Color, running: timed, last: performance.now() };
    setClockDisplay({ w: initialMs, b: initialMs });
    lastMoveAtRef.current = performance.now();
  }

  function rematch() {
    const canSwap = isEngineMode && !config.openingMoves?.length && config.variant === 'standard';
    resetGame(canSwap ? other(myColor) : myColor);
  }

  async function requestHint() {
    const gg = gameRef.current;
    const engine = engineRef.current;
    if (!gg || !engine || gameOverRef.current || hintPending) return;
    setHintPending(true);
    setStatusNote(null);
    try {
      const res = await engine.analyze(gg.fen(), { depth: 12, movetime: 400, multiPV: 1, skill: 20 });
      const uci = res.bestMove;
      if (uci && !gameOverRef.current) {
        const c = new Chess(gg.fen());
        let san = uci;
        try {
          const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
          if (m) san = m.san;
        } catch {
          // keep uci
        }
        setHint({ uci, san });
        setStatusNote(`Hint: ${san} is the engine’s top choice. The arrow shows the move.`);
      }
    } catch (err) {
      setEngineError((err as Error).message || 'Could not get a hint.');
    } finally {
      setHintPending(false);
    }
  }

  async function offerDraw() {
    if (gameOverRef.current || drawPending) return;
    if (!isEngineMode) {
      setConfirmDraw(true);
      return;
    }
    const gg = gameRef.current;
    const engine = engineRef.current;
    if (!gg || !engine) return;
    setDrawPending(true);
    try {
      const res = await engine.analyze(gg.fen(), { depth: 10, movetime: 260, multiPV: 1, skill: 20 });
      const top = res.lines[0];
      const score = top ? (top.scoreMate !== null ? (top.scoreMate >= 0 ? 2000 : -2000) : top.scoreCp ?? 0) : 0;
      if (gameOverRef.current) return;
      if (score <= -150) {
        finishGame(null, 'agreement');
      } else {
        setBotLine(config.bot ? pickLine([...config.bot.reactions.losing, 'A draw? I am not ready to shake hands yet.']) : 'The engine declines the draw offer. It still likes its position.');
        setStatusNote('Draw offer declined.');
      }
    } catch {
      setStatusNote('Could not evaluate the draw offer. Try again.');
    } finally {
      setDrawPending(false);
    }
  }

  function takeback() {
    const gg = gameRef.current;
    if (!gg || gameOverRef.current || thinking || takebacksLeft <= 0) return;
    const before = gg.history().length;
    if (before === 0) return;
    if (isEngineMode) {
      if (before < 2) return;
      gg.undo();
      gg.undo();
    } else {
      gg.undo();
    }
    if (config.openingMoves?.length && gg.history().length < config.openingMoves.length) return;
    gameOverRef.current = false;
    premoveRef.current = null;
    setPremove(null);
    clockRef.current.active = gg.turn() as Color;
    clockRef.current.running = timed;
    clockRef.current.last = performance.now();
    setClockDisplay({ w: clockRef.current.w, b: clockRef.current.b });
    setFen(gg.fen());
    setHint(null);
    setStatusNote(null);
    setTakebacksLeft((n) => n - 1);
    lastMoveAtRef.current = performance.now();
  }

  function confirmResignation() {
    const resigner = isEngineMode ? myColor : ((gameRef.current?.turn() as Color) ?? myColor);
    setConfirmResign(false);
    finishGame(other(resigner), 'resignation');
  }

  const engineNotReady = isEngineMode && (engineStatus === 'loading' || engineStatus === 'idle') && !engineError;
  const evEval = hint ? null : null;
  const showReviewButton = endState?.gameId && endState.reason !== 'checkmate' ? true : Boolean(endState?.gameId);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
      <div className="min-w-0 w-full max-w-[760px] mx-auto xl:mx-0">
        <div className="flex flex-col gap-2.5">
          <PlayerStrip
            name={orientation === 'white' ? blackName : whiteName}
            subtitle={orientation === 'white' ? (isEngineMode ? 'Stockfish · unrated' : 'Black') : (isEngineMode ? 'Stockfish · unrated' : 'White')}
            avatarSrc={orientation === 'white' ? (opponentColor === myColor ? undefined : config.opponentAvatar) : undefined}
            emoji={orientation === 'white' ? (myColor === 'w' ? undefined : config.opponentEmoji) : (myColor === 'b' ? undefined : config.opponentEmoji)}
            color={orientation === 'white' ? 'b' : 'w'}
            clockMs={orientation === 'white' ? clockDisplay.b : clockDisplay.w}
            active={!endState && turn === (orientation === 'white' ? 'b' : 'w')}
            thinking={thinking && orientation === 'white' && opponentColor === 'b' && turn === 'b' ? true : thinking && orientation === 'black' && opponentColor === 'w' && turn === 'w'}
            captured={orientation === 'white' ? capturedByBlack : capturedByWhite}
            materialDiff={orientation === 'white' ? Math.max(0, -diff) : Math.max(0, diff)}
            pieceSet={prefs.pieceSet}
            timed={timed}
            isEngine={isEngineMode && (orientation === 'white' ? opponentColor === 'b' : opponentColor === 'w')}
          />
          <div className="relative">
            <ChessBoard
              fen={fen}
              orientation={orientation}
              onMove={handleBoardMove}
              movableColor={isEngineMode ? myColor : 'both'}
              legalFen={isEngineMode && !isMyTurn && prefs.premoves && !endState && !g.inCheck() ? fenWithTurn(fen, myColor) : undefined}
              lastMove={lastMove}
              hintMove={hint?.uci ?? null}
              premove={premove}
              autoQueen={prefs.autoQueen}
              showCoordinates={prefs.showCoordinates}
              showLegalMoves={prefs.showLegalMoves}
              showLastMove
              pieceSet={prefs.pieceSet}
              boardTheme={prefs.boardTheme}
              animate={prefs.animations}
            />
            {(engineNotReady || thinking) && !endState && (
              <div className="absolute left-1/2 -translate-x-1/2 top-3 z-10 px-3 py-1.5 rounded-full bg-surface/95 border border-line shadow-md text-[11.5px] font-bold flex items-center gap-2 pointer-events-none">
                <Loader2 size={13} className="animate-spin text-brand" />
                {engineNotReady ? 'Loading Stockfish engine…' : `${config.opponentName} is thinking…`}
              </div>
            )}
          </div>
          <PlayerStrip
            name={orientation === 'white' ? whiteName : blackName}
            subtitle={orientation === 'white' ? (isEngineMode && myColor === 'w' ? 'You · unrated' : 'White') : (isEngineMode && myColor === 'b' ? 'You · unrated' : 'Black')}
            avatarSrc={orientation === 'white' ? (myColor === 'w' ? user?.avatarUrl : config.opponentAvatar) : (myColor === 'b' ? user?.avatarUrl : config.opponentAvatar)}
            emoji={orientation === 'white' ? (myColor === 'w' ? undefined : config.opponentEmoji) : (myColor === 'b' ? undefined : config.opponentEmoji)}
            color={orientation === 'white' ? 'w' : 'b'}
            clockMs={orientation === 'white' ? clockDisplay.w : clockDisplay.b}
            active={!endState && turn === (orientation === 'white' ? 'w' : 'b')}
            thinking={false}
            captured={orientation === 'white' ? capturedByWhite : capturedByBlack}
            materialDiff={orientation === 'white' ? Math.max(0, diff) : Math.max(0, -diff)}
            pieceSet={prefs.pieceSet}
            timed={timed}
            isEngine={false}
          />
        </div>
      </div>

      <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[760px] mx-auto xl:mx-0">
        {engineError && (
          <Notice tone="warn" icon={<WifiOff size={16} />} action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEngineError(null); retryEngine(); }}><RefreshCw size={13} /> Retry</button>}>
            <strong>Engine problem.</strong> {engineError} You can still use the board, but engine moves and hints need Stockfish.
          </Notice>
        )}
        {config.variant === 'three-check' && (
          <div className="panel px-4 py-3 flex items-center justify-between text-[12.5px]">
            <span className="font-extrabold">Three-check</span>
            <span className="text-muted">Checks given — White <b className="text-ink">{checks.w}/3</b> · Black <b className="text-ink">{checks.b}/3</b></span>
          </div>
        )}
        {config.variant === 'king-of-the-hill' && (
          <div className="panel px-4 py-3 text-[12.5px]"><b className="font-extrabold">King of the Hill:</b> <span className="text-muted">move your king to d4, e4, d5 or e5 to win instantly.</span></div>
        )}

        {spokenBot && (
          <div className="panel p-4">
            <div className="flex items-center gap-2.5 mb-2.5">
              <Avatar name={spokenBot.name} src={spokenBot.image || undefined} color={spokenBot.accent} size={32} />
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold truncate">{spokenBot.name}</div>
                <div className="text-[10.5px] text-muted font-bold uppercase tracking-wider">{spokenBot.title}</div>
              </div>
            </div>
            <div className="chat-bubble bot">{botLine || pickLine(spokenBot.intro)}</div>
          </div>
        )}

        {statusNote && <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] text-inksoft animate-fade-up">{statusNote}</div>}

        <div className="panel overflow-hidden">
          <div className="panel-head !py-3.5">
            <div>
              <div className="panel-title">Moves</div>
              <div className="text-[11.5px] text-muted mt-0.5">{sidebarHint}</div>
            </div>
            {hint && <span className="badge badge-brand">Hint: {hint.san}</span>}
          </div>
          <div className="max-h-[270px] overflow-y-auto">
            {moves.length === 0 ? (
              <div className="empty !py-8"><p>{isEngineMode && !isMyTurn ? 'The engine is making the first move…' : 'Make a move to start the game.'}</p></div>
            ) : (
              <div className="move-list py-1">
                {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => {
                  const w = moves[i * 2];
                  const b = moves[i * 2 + 1];
                  return (
                    <div key={i} className="move-row">
                      <span className="move-num">{i + 1}.</span>
                      <span className="move-cell !cursor-default">{w?.san}</span>
                      <span className="move-cell !cursor-default">{b?.san}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-secondary" onClick={requestHint} disabled={Boolean(endState) || hintPending || thinking || engineNotReady || Boolean(engineError)}><Lightbulb size={15} /> {hintPending ? 'Finding…' : 'Hint'}</button>
          <button type="button" className="btn btn-secondary" onClick={offerDraw} disabled={Boolean(endState) || drawPending || thinking}><Handshake size={15} /> {drawPending ? 'Offering…' : 'Offer draw'}</button>
          <button type="button" className="btn btn-secondary" onClick={takeback} disabled={Boolean(endState) || thinking || takebacksLeft <= 0 || moves.length < (isEngineMode ? 2 : 1)} title="Take back your last move"><Undo2 size={15} /> Takeback ({takebacksLeft})</button>
          <button type="button" className="btn btn-secondary" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}><ArrowLeftRight size={15} /> Flip board</button>
        </div>
        <button type="button" className="btn btn-danger w-full" onClick={() => setConfirmResign(true)} disabled={Boolean(endState)}><Flag size={15} /> Resign</button>

        <div className="flex items-center justify-between text-[11.5px] text-muted px-1">
          <span className="inline-flex items-center gap-1.5"><span className={cn('w-1.5 h-1.5 rounded-full', engineStatus === 'error' ? 'bg-danger' : engineStatus === 'searching' ? 'bg-gold pulse-dot' : engineStatus === 'ready' ? 'bg-brand' : 'bg-muted')} /> Stockfish 19 Lite · {engineStatus}</span>
          <span>{timeControlTitle(config.timeControl)}</span>
        </div>
      </aside>

      <Modal open={confirmResign} onClose={() => setConfirmResign(false)} title="Resign this game?" size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setConfirmResign(false)}>Keep playing</button><button type="button" className="btn btn-danger" onClick={confirmResignation}>Yes, resign</button></>}>
        <p className="text-[14px] text-inksoft">Resigning ends the game immediately and records a {isEngineMode ? 'loss' : `${turn === 'w' ? 'White' : 'Black'} loss`}. You can still review the game for free afterwards.</p>
      </Modal>

      <Modal open={confirmDraw} onClose={() => setConfirmDraw(false)} title="Agree to a draw?" size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setConfirmDraw(false)}>Decline</button><button type="button" className="btn btn-primary" onClick={() => { setConfirmDraw(false); finishGame(null, 'agreement'); }}>Accept draw</button></>}>
        <p className="text-[14px] text-inksoft">Both players must agree. Accepting ends the game as a draw.</p>
      </Modal>

      <Modal open={Boolean(endState) && !(prefs.autoReview && config.variant === 'standard' && endState?.gameId)} onClose={() => undefined} title={endState?.result === 'win' ? 'You won!' : endState?.result === 'loss' ? 'Game over' : 'Draw'} size="md"
        footer={
          <>
            {config.backTo && <Link to={config.backTo} className="btn btn-ghost">{config.backLabel ?? 'Back'}</Link>}
            <button type="button" className="btn btn-secondary" onClick={rematch}><RotateCcw size={15} /> Rematch</button>
            {endState?.gameId && <Link to={`/review/${endState.gameId}?auto=1`} className="btn btn-primary"><Play size={15} /> Review game — free</Link>}
          </>
        }>
        {endState && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className={cn('w-14 h-14 rounded-2xl grid place-items-center flex-none', endState.result === 'win' ? 'bg-brandsoft text-brandink' : endState.result === 'loss' ? 'bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger' : 'bg-surface2 text-muted')}>
                {endState.result === 'win' ? <Bot size={26} /> : <Flag size={24} />}
              </div>
              <div>
                <div className="text-[20px] font-extrabold tracking-tight">{endState.result === 'win' ? `${config.playerName} wins` : endState.result === 'loss' ? `${config.opponentName} wins` : 'Drawn game'}</div>
                <div className="text-[13px] text-muted mt-0.5">{terminationLabel(endState.reason)} · {whiteName} vs {blackName}</div>
              </div>
            </div>
            {config.variant === 'standard' && !endState.gameId && <Notice tone="neutral">This game was not saved because no account is signed in.</Notice>}
            {config.variant !== 'standard' && <Notice tone="neutral">Variant games are saved in your archive. Engine move-by-move review is available for standard chess only.</Notice>}
            <div className="rounded-2xl bg-surface2 border border-line px-4 py-3 text-[13px] text-inksoft">
              Every standard game is saved automatically. Full review, move classifications, brilliant moves and mistakes are always free and unlimited.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
