import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Clock3, Copy, Download,
  Info, Lightbulb, Loader2, MessageSquare, Pause, Play, RefreshCw, RotateCcw, Search, Share2, Sparkles, Target, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { useStockfish } from '../lib/useEngine';
import { runGameReview, pvToSan, type ReviewProgress } from '../lib/review';
import { saveReview } from '../lib/services';
import type { Color, GameRecord, GameReview, MoveAnnotation, Classification } from '../types';
import {
  copyText, downloadText, formatDate, formatDuration, formatEval, timeControlTitle,
} from '../lib/chess';
import { terminationLabel } from '../lib/stats';
import ChessBoard from '../components/Board';
import { AccuracyRing, EvalGraph } from '../components/charts';
import { Avatar, CLASS_META, ClassBadge, Field, Modal, Notice, PageHeader, ProgressBar, ResultPill, Segmented, Spinner } from '../components/ui';
import { COACH_BY_ID } from '../data/learn';
import { coachForMove, coachLine } from '../data/coachTalk';

const ALL_CLASSES: Classification[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder', 'missed-win', 'only-move', 'forced'];
const BAD_CLASSES: Classification[] = ['inaccuracy', 'mistake', 'blunder', 'missed-win'];
const BADGE_CLASSES: Classification[] = ['brilliant', 'great', 'best', 'book', 'inaccuracy', 'mistake', 'blunder', 'missed-win', 'only-move'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function classColor(c: Classification): string {
  return CLASS_META[c]?.color ?? 'var(--ink)';
}

function RetryTrainer({ move }: { move: MoveAnnotation }) {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const [solved, setSolved] = useState(false);
  const [tries, setTries] = useState(0);
  const [message, setMessage] = useState('');
  const [hint, setHint] = useState(false);
  const [solvedFen, setSolvedFen] = useState<string | null>(null);

  const bestFrom = move.bestMove.slice(0, 2);
  const bestTo = move.bestMove.slice(2, 4);
  const side = move.color === 'w' ? 'White' : 'Black';

  function tryMove(from: string, to: string, promotion?: string): boolean {
    if (solved) return false;
    try {
      const c = new Chess(move.fenBefore);
      const m = c.move({ from, to, promotion });
      if (!m) return false;
      const uci = `${m.from}${m.to}${m.promotion ?? ''}`;
      if (uci === move.bestMove || (move.bestMove.length === 4 && uci.slice(0, 4) === move.bestMove)) {
        setSolved(true); setSolvedFen(c.fen()); setMessage(`Correct! ${m.san} is the engine’s top move.${move.bestLine.length > 1 ? ` Main line: ${move.bestLine.slice(0, 5).join(' ')}` : ''}`);
      } else {
        setTries((t) => t + 1);
        setMessage(`${m.san} is not the engine’s top choice here. ${tries >= 1 ? `The best move starts with ${bestFrom}.` : 'Look for a stronger idea and try again.'}`);
      }
      return true;
    } catch {
      return false;
    }
  }

  return (
    <div className="grid md:grid-cols-[minmax(0,1fr)_270px] gap-4">
      <ChessBoard fen={solved && solvedFen ? solvedFen : move.fenBefore} orientation={move.color === 'w' ? 'white' : 'black'} onMove={solved ? undefined : tryMove} movableColor={solved ? 'none' : move.color} arrows={hint || solved ? [{ from: bestFrom, to: bestTo, color: '#2e9e68' }] : []} lastMove={solved ? { from: bestFrom, to: bestTo } : null} autoQueen={prefs?.autoQueen ?? false} showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={prefs?.showLegalMoves ?? true} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} />
      <div className="flex flex-col gap-3 min-w-0">
        <div><div className="label">Find a better move</div><p className="text-[13px] text-inksoft leading-relaxed">In the game, {side.toLowerCase()} played <b className="font-mono">{move.moveNumber}{move.color === 'w' ? '.' : '...'} {move.san}</b> ({CLASS_META[move.classification]?.label.toLowerCase() ?? move.classification}, {Math.round(move.cpLoss)} centipawns lost). Find the engine’s top move in this position.</p></div>
        <div className="rounded-xl bg-surface2 border border-line px-3.5 py-3 text-[12.5px] text-inksoft leading-relaxed"><b className="text-ink">What was the idea?</b> {move.explanation}</div>
        {message && <div className={`rounded-xl border px-3.5 py-3 text-[13px] font-semibold leading-relaxed ${solved ? 'border-brand/50 bg-brandsoft text-brandink' : 'border-gold/50 bg-gold/10'}`}>{solved ? <Check size={14} className="inline mr-1.5" /> : null}{message}</div>}
        {!solved && <div className="flex flex-wrap gap-1.5"><button type="button" className="btn btn-secondary btn-sm" onClick={() => { setHint(true); setMessage(`Hint: the engine wants a move from ${bestFrom} to ${bestTo}.`); }}><Lightbulb size={13} /> Show hint</button>{tries > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTries(0); setMessage(''); }}><RotateCcw size={13} /> Reset tries</button>}</div>}
        {solved && <div className="rounded-xl border border-brand/40 bg-brandsoft px-3.5 py-3 text-[12.5px] text-brandink"><b>Full engine line:</b> <span className="font-mono">{move.bestLine.join(' ') || move.bestSan}</span></div>}
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const { gameId } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const db = useDB();
  const { engineRef, status: engineStatus, retry, generation } = useStockfish();
  const [review, setReview] = useState<GameReview | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ReviewProgress | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [quality, setQuality] = useState<'standard' | 'deep'>('standard');
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [savedCounts, setSavedCounts] = useState<{ highlights: number; mistakes: number } | null>(null);
  const [retryMove, setRetryMove] = useState<MoveAnnotation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [prevGameId, setPrevGameId] = useState(gameId);
  const runIdRef = useRef(0);
  const autoStartedRef = useRef(false);
  const autoPlayedRef = useRef(false);
  const reviewRef = useRef<HTMLDivElement | null>(null);

  const game: GameRecord | undefined = user ? db.games.find((g) => g.id === gameId && g.userId === user.id) : undefined;
  const prefs = user ? db.preferences[user.id] : null;

  // Reset when navigating to another game.
  if (prevGameId !== gameId) {
    setPrevGameId(gameId);
    setReview(null); setRunning(false); setProgress(null); setRunError(null); setPly(0); setSavedCounts(null); setRetryMove(null);
    autoStartedRef.current = false; autoPlayedRef.current = false; setPlaying(false); runIdRef.current += 1;
  }

  // Load an existing saved review.
  useEffect(() => {
    if (!gameId || review || running) return;
    const existing = db.reviews[gameId];
    if (existing && existing.userId === user?.id) setReview(existing);
  }, [gameId, db.reviews, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (params.get('auto') !== '1' || !game || game.variant !== 'standard') return;
    if (review || running || autoStartedRef.current) return;
    if (db.reviews[game.id] && !runError) return;
    autoStartedRef.current = true;
    const t = window.setTimeout(() => { void startReview(false); }, 220);
    return () => window.clearTimeout(t);
  }, [game?.id, params, review, running, engineStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-play the game as soon as a review is ready (loaded or newly run).
  useEffect(() => {
    if (!review || autoPlayedRef.current) return;
    autoPlayedRef.current = true;
    setPly(0);
    setPlaying(true);
  }, [review]);

  // Step through the moves automatically while auto-play is on.
  useEffect(() => {
    if (!playing || !review) return;
    const totalMoves = review.moves.length;
    if (ply >= totalMoves) { setPlaying(false); return; }
    const t = window.setTimeout(() => setPly((p) => Math.min(totalMoves, p + 1)), 950);
    return () => window.clearTimeout(t);
  }, [playing, ply, review]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (retryMove) return;
      const max = review?.moves.length ?? 0;
      setPlaying(false);
      if (e.key === 'ArrowLeft') { e.preventDefault(); setPly((p) => Math.max(0, p - 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setPly((p) => Math.min(max, p + 1)); }
      else if (e.key === 'Home') { e.preventDefault(); setPly(0); }
      else if (e.key === 'End') { e.preventDefault(); setPly(max); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [review, retryMove]);

  async function startReview(force: boolean) {
    if (!game || !user || running) return;
    if (!force && review) return;
    const runId = ++runIdRef.current;
    setRunning(true); setRunError(null); setProgress(null); setSavedCounts(null); setRetryMove(null); setPly(0);
    setPlaying(false); autoPlayedRef.current = false;
    try {
      let engine = engineRef.current;
      for (let i = 0; i < 120 && !engine; i++) { await sleep(60); engine = engineRef.current; }
      if (!engine) throw new Error('The Stockfish engine is not ready. Use “Retry engine” and start the review again.');
      const depth = quality === 'deep' ? 15 : 12;
      const movetime = quality === 'deep' ? 520 : 300;
      const result = await runGameReview(game, {
        engine, depth, movetime,
        onProgress: (p) => { if (runIdRef.current === runId) setProgress(p); },
      });
      if (runIdRef.current !== runId) return;
      const saved = saveReview(result);
      setReview(result);
      setSavedCounts({ highlights: saved.newHighlights, mistakes: saved.newMistakes });
      setRunning(false);
      setProgress({ done: result.moves.length + 1, total: result.moves.length + 1, phase: 'done' });
      reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      if (runIdRef.current !== runId) return;
      setRunning(false);
      setRunError((e as Error)?.message || 'The review could not finish.');
    }
  }

  const moves = review?.moves ?? [];
  const current: MoveAnnotation | null = ply > 0 ? moves[ply - 1] ?? null : null;
  const boardFen = ply === 0 ? game?.startFen ?? '' : moves[ply - 1]?.fenAfter ?? game?.finalFen ?? '';
  const lastMove = current ? { from: current.uci.slice(0, 2), to: current.uci.slice(2, 4) } : null;
  const arrows = current && current.bestMove.length >= 4 ? [{ from: current.bestMove.slice(0, 2), to: current.bestMove.slice(2, 4), color: '#2e9e68' }] : [];
  const opening = useMemo(() => (moves.length ? game?.openingName : null), [moves.length, game?.openingName]);
  const badgeMeta = current && BADGE_CLASSES.includes(current.classification) ? CLASS_META[current.classification] : null;
  const squareBadge = current && badgeMeta ? { square: current.uci.slice(2, 4), symbol: badgeMeta.short, color: badgeMeta.color, background: badgeMeta.bg } : null;
  const coachNote = useMemo(() => {
    if (!review) return null;
    const ms = review.moves;
    if (ply <= 0) return { coachId: 'review', text: coachLine('review', 'start', 0) };
    if (ply >= ms.length) return { coachId: 'review', text: coachLine('review', 'end', 0) };
    const m = ms[ply - 1];
    const coachId = coachForMove(m.classification, m.phase);
    return { coachId, text: coachLine(coachId, m.classification, m.ply) };
  }, [review, ply]);
  const noteCoach = coachNote ? COACH_BY_ID[coachNote.coachId] : null;

  if (!user) return null;
  if (!game) {
    return (
      <div className="page">
        <PageHeader eyebrow="Game Review" title="Game not found" subtitle="This game is not in your archive. It may have been deleted, or it belongs to another account." />
        <div className="card card-pad flex flex-wrap gap-2"><Link to="/review" className="btn btn-primary"><Search size={15} /> Back to Game Review</Link><Link to="/history" className="btn btn-secondary">Game History</Link><Link to="/play/computer" className="btn btn-secondary">Play a game</Link></div>
      </div>
    );
  }
  if (game.variant !== 'standard') {
    return (
      <div className="page">
        <PageHeader eyebrow="Game Review" title={`${game.variant.replace(/-/g, ' ')} game vs ${game.opponentName}`} subtitle="Engine move-by-move review is available for standard chess. Variant games can still be replayed and studied in the Analysis Board." />
        <Notice tone="info" icon={<Info size={16} />}>This game was played with variant rules ({game.variant}). Stockfish does not evaluate these rules correctly, so wzChess does not run the standard review on it. The full move list and PGN are saved in your archive.</Notice>
        <div className="flex flex-wrap gap-2"><Link to={`/analysis?game=${game.id}`} className="btn btn-primary"><Target size={15} /> Open in Analysis Board</Link><Link to="/history" className="btn btn-secondary"><ArrowLeft size={15} /> Game History</Link><Link to="/variants" className="btn btn-secondary">Play a variant</Link></div>
      </div>
    );
  }

  const total = game.moves.length + 1;
  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;
  const phaseText = progress?.phase === 'classify' ? 'Classifying every move and writing explanations…' : progress?.phase === 'done' ? 'Review complete' : `Analysing position ${Math.min(progress?.done ?? 0, total)} of ${total} with Stockfish 19…`;

  const playerSide: Color = game.playerColor;
  const meta = [
    { key: 'w' as Color, name: game.whiteName, acc: review?.summary.whiteAccuracy, isYou: playerSide === 'w', counts: review?.summary.whiteCounts, cpLoss: review?.summary.whiteAvgCpLoss, perf: review?.summary.whiteEstimatedPerformance },
    { key: 'b' as Color, name: game.blackName, acc: review?.summary.blackAccuracy, isYou: playerSide === 'b', counts: review?.summary.blackCounts, cpLoss: review?.summary.blackAvgCpLoss, perf: review?.summary.blackEstimatedPerformance },
  ];

  const movePairs = moves.reduce<{ n: number; w?: MoveAnnotation; b?: MoveAnnotation }[]>((rows, m) => {
    const n = m.moveNumber;
    let row = rows.find((r) => r.n === n);
    if (!row) { row = { n }; rows.push(row); }
    if (m.color === 'w') row.w = m; else row.b = m;
    rows.sort((a, b) => a.n - b.n);
    return rows;
  }, []);

  function copyPgn() {
    downloadText(`wzchess-review-${game!.opponentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pgn`, game!.pgn || '', 'application/x-chess-pgn');
    setNotice('PGN downloaded.');
  }

  function copyReviewLink() {
    copyText(`${window.location.origin}/review/${game!.id}`).then(() => setNotice('Review link copied.')).catch(() => setNotice('Could not copy the link.'));
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Game Review" title={`vs ${game.opponentName}`}
        subtitle={<span className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><span>{formatDate(game.createdAt, true)}</span><span>·</span><span>{timeControlTitle(game.timeControl)}</span><span>·</span><span>{terminationLabel(game.reason)}</span><span>·</span><span>{game.moves.length} moves</span>{opening && <><span>·</span><span>{opening}</span></>}</span>}
        actions={<><button type="button" className="btn btn-secondary" onClick={copyPgn}><Download size={15} /> PGN</button><button type="button" className="btn btn-secondary" onClick={copyReviewLink}><Share2 size={15} /> Share</button><Link to={`/analysis?game=${game.id}`} className="btn btn-primary"><Target size={15} /> Open in Analysis</Link></>} />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      {/* Running / start panel */}
      {running && (
        <div className="card card-pad mb-5 border-brand/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-brandsoft text-brandink grid place-items-center flex-none"><Loader2 size={21} className="animate-spin" /></span>
              <div><div className="font-extrabold text-[16px]">Reviewing your game</div><div className="text-[13px] text-muted mt-0.5">{phaseText}</div></div>
            </div>
            <div className="text-right"><div className="font-mono font-extrabold text-[22px] text-brandink">{progress?.phase === 'classify' ? '—' : `${pct}%`}</div><div className="text-[11px] text-muted font-bold">{quality === 'deep' ? 'Deep review · depth 15' : 'Standard review · depth 12'}</div></div>
          </div>
          <div className="mt-4"><ProgressBar value={progress?.phase === 'classify' ? 100 : pct} color="var(--brand)" /></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-muted">
            <span className="flex items-center gap-1.5"><Check size={13} className={progress && progress.done > 0 ? 'text-brand' : 'opacity-30'} /> Engine analysis of every position</span>
            <span className="flex items-center gap-1.5"><Check size={13} className={progress?.phase === 'classify' || progress?.phase === 'done' ? 'text-brand' : 'opacity-30'} /> Move classification & explanations</span>
            <span className="flex items-center gap-1.5"><Check size={13} className={progress?.phase === 'done' ? 'text-brand' : 'opacity-30'} /> Save review, highlights & mistakes</span>
          </div>
          <p className="hint mt-3">This runs on your device. Keep this tab open. The analysis uses one Stockfish search per position; longer games take more time.</p>
        </div>
      )}

      {runError && !running && (
        <Notice tone="warn" icon={<Info size={16} />} action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setRunError(null); retry(); autoStartedRef.current = false; void startReview(true); }}><RefreshCw size={13} /> Retry review</button>}>The review could not finish: {runError}</Notice>
      )}

      {!review && !running && !runError && (
        <div className="card card-pad mb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 max-w-[620px]">
              <span className="w-11 h-11 rounded-2xl bg-brandsoft text-brandink grid place-items-center flex-none"><Search size={21} /></span>
              <div><h2 className="text-[18px] font-extrabold tracking-tight">Run a free, full game review</h2><p className="text-[13px] text-muted mt-1 leading-relaxed">Stockfish 19 analyses every position and classifies each move. You get accuracy for both players, an evaluation graph, best lines, detailed explanations, saved highlights and mistake practice. It is unlimited and free — your game is already saved in the archive.</p></div>
            </div>
            <div className="flex flex-col gap-2.5 items-stretch min-w-[210px]">
              <Field label="Review quality"><Segmented value={quality} onChange={setQuality} options={[{ value: 'standard', label: 'Standard' }, { value: 'deep', label: 'Deep (slower)' }]} /></Field>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void startReview(true)} disabled={engineStatus === 'error'}><Sparkles size={16} /> Start game review</button>
              {engineStatus === 'error' && <button type="button" className="btn btn-secondary btn-sm" onClick={retry}><RefreshCw size={13} /> Retry engine</button>}
            </div>
          </div>
        </div>
      )}

      {review && (
        <div ref={reviewRef} className="scroll-mt-4">
          {savedCounts && (
            <div className="card card-pad mb-5 border-brand/40 bg-brandsoft/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-brand text-white grid place-items-center flex-none"><Check size={19} /></span>
                <div><div className="font-extrabold text-[14.5px]">Review saved — {review.engine} at depth {review.depth}</div><div className="text-[12.5px] text-muted mt-0.5">{savedCounts.highlights} new highlight{savedCounts.highlights === 1 ? '' : 's'} saved · {savedCounts.mistakes} new mistake{savedCounts.mistakes === 1 ? '' : 's'} ready to practise</div></div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {savedCounts.highlights > 0 && <Link to="/highlights" className="btn btn-secondary btn-sm"><Sparkles size={13} /> View highlights</Link>}
                {savedCounts.mistakes > 0 && <Link to="/mistakes" className="btn btn-primary btn-sm"><Target size={13} /> Practise mistakes</Link>}
              </div>
            </div>
          )}

          <div className="grid xl:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
            {/* LEFT: board + annotation + moves */}
            <div className="min-w-0 w-full max-w-[840px] mx-auto xl:mx-0 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <ResultPill result={game.result} />
                  <span className="badge">{game.playerColor === 'w' ? 'You played White' : 'You played Black'}</span>
                  <span className="badge">{formatDuration(game.durationMs)}</span>
                  {playing && <span className="badge badge-brand"><Play size={10} /> Auto-playing</span>}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => { setPlaying(false); setPly(0); }} disabled={ply === 0} aria-label="Starting position"><ChevronFirst size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => { setPlaying(false); setPly((p) => Math.max(0, p - 1)); }} disabled={ply === 0} aria-label="Previous move"><ChevronLeft size={17} /></button>
                  <button type="button" className="btn btn-primary btn-icon mx-0.5" onClick={() => { if (ply >= moves.length) { setPly(0); setPlaying(true); } else setPlaying((p) => !p); }} aria-label={playing ? 'Pause auto-play' : 'Play moves automatically'} title={playing ? 'Pause' : 'Auto-play'}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
                  <span className="mx-1.5 text-[12px] font-bold text-muted tabular-nums">{ply}/{moves.length}</span>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => { setPlaying(false); setPly((p) => Math.min(moves.length, p + 1)); }} disabled={ply === moves.length} aria-label="Next move"><ChevronRight size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => { setPlaying(false); setPly(moves.length); }} disabled={ply === moves.length} aria-label="Final position"><ChevronLast size={17} /></button>
                </div>
              </div>

              <ChessBoard fen={boardFen} orientation={game.playerColor === 'w' ? 'white' : 'black'} lastMove={lastMove} arrows={arrows} squareBadge={squareBadge} movableColor="none" autoQueen={prefs?.autoQueen ?? false} showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={prefs?.showLegalMoves ?? true} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} moveEffect={current && (current.classification === 'brilliant' || current.classification === 'great') ? { kind: current.classification, square: current.uci.slice(2, 4), key: current.ply } : null} />

              {/* Current move detail */}
              {ply === 0 ? (
                <div className="rounded-2xl border border-line bg-surface px-4 py-3.5 text-[13px] text-inksoft flex items-start gap-2.5">
                  <Info size={16} className="text-muted flex-none mt-0.5" />
                  <span><b className="text-ink">Starting position.</b> Use the arrows, the move list or the evaluation graph to step through the game. Every move has a classification, an explanation and the engine’s best line. The green arrow shows the engine’s preferred move for the selected position.</span>
                </div>
              ) : current && (
                <div className="card card-pad">
                  <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
                    <ClassBadge classification={current.classification} />
                    <span className="font-mono font-extrabold text-[16px]">{current.moveNumber}{current.color === 'w' ? '.' : '...'} {current.san}</span>
                    <span className="badge">{current.phase}</span>
                    <span className="badge">{current.color === 'w' ? 'White' : 'Black'}{current.color === playerSide ? ' · you' : ''}</span>
                    <span className="badge">Accuracy {current.accuracy.toFixed(1)}%</span>
                    {current.cpLoss > 0 && <span className="badge">{Math.round(current.cpLoss)} cp lost</span>}
                    {current.isSacrifice && <span className="badge badge-gold"><Sparkles size={10} /> Sacrifice</span>}
                  </div>
                  <p className="text-[13.5px] text-inksoft leading-relaxed">{current.explanation}</p>
                  <div className="grid sm:grid-cols-2 gap-3 mt-3.5">
                    <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5">
                      <div className="label !mb-1">Engine’s best move</div>
                      <div className="flex items-center gap-2 flex-wrap"><span className="font-mono font-extrabold text-[14px]">{current.bestSan}</span><span className="text-[11.5px] text-muted font-mono">{current.bestMove.slice(0, 2)}→{current.bestMove.slice(2, 4)}{current.bestMove[4] ? `=${current.bestMove[4].toUpperCase()}` : ''}</span>{current.playedBest && <span className="badge badge-brand"><Check size={10} /> You played it</span>}</div>
                      {current.bestLine.length > 0 && <div className="text-[12px] text-muted font-mono mt-1.5 leading-relaxed break-words">{current.bestLine.slice(0, 6).join(' ')}{current.bestLine.length > 6 ? ' …' : ''}</div>}
                    </div>
                    <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5">
                      <div className="label !mb-1">Evaluation (White’s view)</div>
                      <div className="flex items-center gap-2.5"><span className="font-mono font-extrabold text-[14px]">{formatEval(current.evalBefore, null)} → {formatEval(current.evalAfter, null)}</span></div>
                      <div className="text-[11.5px] text-muted mt-1.5">Before → after {current.san}. Positive values favour White, negative values favour Black.</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    {BAD_CLASSES.includes(current.classification) && <button type="button" className="btn btn-primary btn-sm" onClick={() => setRetryMove(current)}><RotateCcw size={13} /> Find a better move</button>}
                    <Link to={`/analysis?game=${game.id}&ply=${ply}`} className="btn btn-secondary btn-sm"><Target size={13} /> Open in Analysis Board</Link>
                    {current.color === playerSide && current.classification === 'brilliant' && <Link to="/highlights" className="btn btn-ghost btn-sm"><Sparkles size={13} /> Saved to highlights</Link>}
                    {current.color === playerSide && BAD_CLASSES.includes(current.classification) && <Link to="/mistakes" className="btn btn-ghost btn-sm"><Target size={13} /> Saved to mistakes</Link>}
                  </div>
                </div>
              )}

              {/* Move list */}
              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title">Move list</div><span className="badge">{moves.length} moves · click any move to replay</span></div>
                <div className="max-h-[330px] overflow-y-auto">
                  <div className="move-list py-1">
                    <div className="move-row"><span className="move-num">#</span><span className="move-cell !cursor-default !text-[10.5px] !font-extrabold !text-muted !uppercase !tracking-wider">White</span><span className="move-cell !cursor-default !text-[10.5px] !font-extrabold !text-muted !uppercase !tracking-wider">Black</span></div>
                    {movePairs.map((row) => (
                      <div key={row.n} className="move-row">
                        <span className="move-num">{row.n}.</span>
                        {(['w', 'b'] as const).map((side) => {
                          const m = side === 'w' ? row.w : row.b;
                          if (!m) return <span key={side} className="move-cell !cursor-default opacity-40">—</span>;
                          const idx = m.ply;
                          return (
                            <button key={side} type="button" className={`move-cell !flex items-center gap-1.5 ${ply === idx ? 'active' : ''}`} onClick={() => { setPlaying(false); setPly(idx); }} title={CLASS_META[m.classification]?.label}>
                              <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ background: classColor(m.classification) }} />
                              <span className="font-mono font-bold">{m.san}</span>
                              <span className="ml-auto text-[10px] font-extrabold" style={{ color: classColor(m.classification) }}>{CLASS_META[m.classification]?.short}</span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: coach, summary, graph, accuracy, phases */}
            <aside className="flex flex-col gap-4 min-w-0 w-full max-w-[840px] mx-auto xl:mx-0">
              {coachNote && noteCoach && (
                <div className="panel overflow-hidden">
                  <div className="panel-head !py-3.5">
                    <div className="panel-title flex items-center gap-2"><MessageSquare size={15} /> Coach commentary</div>
                    {playing ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPlaying(false)}><Pause size={12} /> Pause</button>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { if (ply >= moves.length) setPly(0); setPlaying(true); }}><Play size={12} /> Auto-play</button>
                    )}
                  </div>
                  <div className="p-4 flex items-start gap-3">
                    <Avatar name={noteCoach.name} color={noteCoach.accent} size={40} />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-extrabold">{noteCoach.name} · {noteCoach.title}</div>
                      <div key={`${ply}-${coachNote.coachId}`} className="chat-bubble bot mt-1.5 !max-w-full animate-fade-up">{coachNote.text}</div>
                    </div>
                  </div>
                </div>
              )}
              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title flex items-center gap-2"><BarChart3 size={15} /> Accuracy</div><span className="badge">depth {review.depth}</span></div>
                <div className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    {meta.map((p) => (
                      <div key={p.key} className={`rounded-2xl border px-3 py-3.5 flex flex-col items-center text-center ${p.isYou ? 'border-brand/50 bg-brandsoft/40' : 'border-line bg-surface'}`}>
                        <AccuracyRing value={p.acc ?? null} label={`${p.name}${p.isYou ? ' (you)' : ''}`} color={p.key === 'w' ? 'var(--ink)' : 'var(--brand)'} size={104} />
                        <div className="mt-2 text-[11.5px] text-muted leading-relaxed">Avg loss <b className="text-ink">{p.cpLoss ?? 0} cp</b><br />Est. performance <b className="text-ink">{p.perf ?? '—'}</b></div>
                      </div>
                    ))}
                  </div>
                  <p className="hint mt-3">Accuracy measures how much each move gave up compared with the engine’s best line. Estimated performance is a rough guide based on accuracy only — it is not an official rating.</p>
                </div>
              </div>

              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title flex items-center gap-2"><BarChart3 size={15} /> Evaluation graph</div><span className="badge">White ↑ · Black ↓</span></div>
                <div className="p-3.5">
                  <EvalGraph data={review.summary.evalGraph} height={170} />
                  <p className="hint mt-2">Each point is the engine evaluation after that move, from White’s perspective. Steep drops show turning points. Hover the graph to read the evaluation.</p>
                </div>
              </div>

              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title">Move classifications</div><span className="badge">{review.summary.totalBrilliant} brilliant · {review.summary.totalBlunders} blunder{review.summary.totalBlunders === 1 ? '' : 's'}</span></div>
                <div className="p-3.5">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-2 items-center">
                    <span className="text-[10.5px] font-extrabold text-muted uppercase tracking-wider">Classification</span>
                    <span className="text-[10.5px] font-extrabold text-muted uppercase tracking-wider text-right">White</span>
                    <span className="text-[10.5px] font-extrabold text-muted uppercase tracking-wider text-right">Black</span>
                    {ALL_CLASSES.filter((c) => (review.summary.whiteCounts[c] + review.summary.blackCounts[c]) > 0).map((c) => (
                      <div key={c} className="contents">
                        <div className="flex items-center gap-2"><ClassBadge classification={c} size="sm" /><span className="text-[11px] text-muted hidden sm:inline">{CLASS_META[c]?.desc}</span></div>
                        <span className={`text-right font-mono text-[13px] font-bold tabular-nums ${review.summary.whiteCounts[c] > 0 ? 'text-ink' : 'text-muted opacity-50'}`}>{review.summary.whiteCounts[c]}</span>
                        <span className={`text-right font-mono text-[13px] font-bold tabular-nums ${review.summary.blackCounts[c] > 0 ? 'text-ink' : 'text-muted opacity-50'}`}>{review.summary.blackCounts[c]}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3.5 rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12px] text-muted leading-relaxed">Your totals as {game.playerColor === 'w' ? 'White' : 'Black'}: <b className="text-ink">{BAD_CLASSES.reduce((s, c) => s + (game.playerColor === 'w' ? review.summary.whiteCounts[c] : review.summary.blackCounts[c]), 0)}</b> inaccuracies, mistakes, blunders or missed wins · <b className="text-brandink">{game.playerColor === 'w' ? review.summary.whiteCounts.brilliant + review.summary.whiteCounts.great : review.summary.blackCounts.brilliant + review.summary.blackCounts.great}</b> brilliant or great moves.</div>
                </div>
              </div>

              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title">Accuracy by phase</div><span className="badge">Opening · Middlegame · Endgame</span></div>
                <div className="p-3.5 flex flex-col gap-3">
                  {(['opening', 'middlegame', 'endgame'] as const).map((phase) => {
                    const w = review.summary[phase].white; const b = review.summary[phase].black;
                    return (
                      <div key={phase}>
                        <div className="flex items-center justify-between text-[12px] font-extrabold capitalize mb-1"><span>{phase}</span><span className="text-muted font-bold">White {w.accuracy !== null ? `${w.accuracy.toFixed(1)}%` : '—'} ({w.moves}) · Black {b.accuracy !== null ? `${b.accuracy.toFixed(1)}%` : '—'} ({b.moves})</span></div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <ProgressBar value={w.accuracy ?? 0} color="var(--ink)" />
                          <ProgressBar value={b.accuracy ?? 0} color="var(--brand)" />
                        </div>
                      </div>
                    );
                  })}
                  <p className="hint">Phase accuracy uses only the moves you made in each part of the game. Empty phases mean no moves were classed there.</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { autoStartedRef.current = true; void startReview(true); }} disabled={running}><RefreshCw size={13} /> Re-analyse ({quality === 'deep' ? 'deep' : 'standard'})</button>
                <Link to="/history" className="btn btn-ghost btn-sm"><ArrowLeft size={13} /> Game History</Link>
                <Link to="/review" className="btn btn-ghost btn-sm">All reviews</Link>
              </div>
            </aside>
          </div>
        </div>
      )}

      <Modal open={Boolean(retryMove)} onClose={() => setRetryMove(null)} title={retryMove ? `Find a better move than ${retryMove.san}` : ''} size="lg" footer={<button type="button" className="btn btn-secondary" onClick={() => setRetryMove(null)}>Close</button>}>
        {retryMove && <RetryTrainer key={`${retryMove.ply}`} move={retryMove} />}
      </Modal>
    </div>
  );
}
