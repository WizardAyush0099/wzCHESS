import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, ArrowRight, BarChart3, Brain, CalendarDays, Check, ChevronRight, Clock3, Flame, Heart, Info, Lightbulb, Play, RefreshCw,
  Sparkles, Target, Timer, TrendingDown, TrendingUp, Trophy, X, Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { applyUci, getPuzzleStart, puzzlesByCategory, sanOfUci, sortForRush, PUZZLE_CATEGORIES, type PuzzleData } from '../lib/puzzle';
import { dailyPuzzle, labelPuzzleCategory, puzzleSummary } from '../lib/stats';
import { recordPuzzleAttempt } from '../lib/services';
import { formatDuration, timeAgo } from '../lib/chess';
import { playSound } from '../lib/sounds';
import ChessBoard from '../components/Board';
import { Field, Notice, PageHeader, ProgressBar, Segmented, StatCard } from '../components/ui';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildRushQueue(userRating: number): PuzzleData[] {
  const base = sortForRush(puzzlesByCategory('all'));
  const jittered = base.map((p) => ({ p, key: p.rating + (Math.random() * 160 - 80) })).sort((a, b) => a.key - b.key).map((x) => x.p);
  let start = jittered.findIndex((p) => p.rating >= userRating - 100);
  if (start < 0) start = 0;
  return [...jittered.slice(start), ...jittered.slice(0, start)];
}

function buildStreakQueue(userRating: number): PuzzleData[] {
  const base = sortForRush(puzzlesByCategory('all'));
  let start = base.findIndex((p) => p.rating >= Math.max(650, userRating - 150));
  if (start < 0) start = 0;
  return [...base.slice(start), ...base.slice(0, start)];
}

function modeLabel(mode: string): string {
  return mode === 'rush' ? 'Puzzle Rush' : mode === 'streak' ? 'Puzzle Streak' : mode === 'daily' ? 'Daily puzzle' : 'Training';
}

function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ------------------------------ Reusable puzzle solver ------------------------------ */

interface SolverProps {
  puzzle: PuzzleData;
  onResult?: (success: boolean, timeMs: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  practiceOnly?: boolean;
}

function PuzzleSolver({ puzzle, onResult, onNext, nextLabel = 'Next puzzle', practiceOnly = false }: SolverProps) {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const start = useMemo(() => getPuzzleStart(puzzle), [puzzle.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const solution = start.solution;
  const solutionSan = useMemo(() => {
    const c = new Chess(start.fen);
    const out: string[] = [];
    for (const uci of solution) {
      try {
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
        out.push(m?.san ?? uci);
      } catch { break; }
    }
    return out;
  }, [puzzle.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [fen, setFen] = useState(start.fen);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<'solving' | 'solved' | 'failed'>('solving');
  const [message, setMessage] = useState('');
  const [hint, setHint] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const startedAtRef = useRef(Date.now());
  const resultRef = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  const soundEnabled = prefs?.soundEnabled ?? true;
  const soundVolume = prefs?.soundVolume ?? 0.6;
  const playerColor = start.playerColor;
  const sideName = playerColor === 'w' ? 'White' : 'Black';
  const playerMoves = start.playerMoveCount;
  const moveIdx = Math.floor(step / 2) + 1;

  function finish(success: boolean, text: string) {
    if (resultRef.current) return;
    resultRef.current = true;
    if (!mountedRef.current) return;
    setStatus(success ? 'solved' : 'failed');
    setMessage(text);
    if (success) playSound('end', soundEnabled, soundVolume);
    onResultRef.current?.(success, Date.now() - startedAtRef.current);
  }

  function handleMove(from: string, to: string, promotion?: string): boolean {
    if (status !== 'solving') return false;
    const c = new Chess(fen);
    if (c.turn() !== playerColor) return false;
    let m;
    try { m = c.move({ from, to, promotion }); } catch { m = null; }
    if (!m) return false;
    const uci = `${m.from}${m.to}${m.promotion ?? ''}`;
    const expected = solution[step];
    setHint(false);
    if (!expected) return false;

    if (uci !== expected) {
      setFen(c.fen());
      setLastMove({ from: m.from, to: m.to });
      playSound(m.san.includes('x') ? 'capture' : 'move', soundEnabled, soundVolume);
      const bestSan = sanOfUci(fen, expected);
      finish(false, `Not quite — ${m.san} is not the solution. The best move was ${bestSan} (${expected.slice(0, 2)} to ${expected.slice(2, 4)}${expected[4] ? '=' + expected[4].toUpperCase() : ''}).`);
      return true;
    }

    // Player's move is correct. Play the opponent's reply if one remains.
    playSound(m.san.includes('x') ? 'capture' : m.san.includes('+') ? 'check' : 'move', soundEnabled, soundVolume);
    setFen(c.fen());
    setLastMove({ from: m.from, to: m.to });
    const nextIndex = step + 1;
    if (nextIndex >= solution.length) {
      setStep(solution.length);
      finish(true, `Solved! ${m.san} is the right idea.${solutionSan.length > 1 ? ` The full line: ${solutionSan.join(' ')}.` : ''}`);
      return true;
    }
    const reply = solution[nextIndex];
    const played = applyUci(c, reply);
    if (played === null) {
      // Safety: if the reply cannot be applied, treat the puzzle as solved at this point.
      setStep(nextIndex);
      finish(true, `Solved! ${m.san} is the right idea.`);
      return true;
    }
    setFen(c.fen());
    setLastMove({ from: reply.slice(0, 2), to: reply.slice(2, 4) });
    playSound(played.includes('x') ? 'capture' : played.includes('+') ? 'check' : 'move', soundEnabled, soundVolume);
    if (nextIndex + 1 >= solution.length) {
      setStep(solution.length);
      finish(true, `Solved! The line runs ${solutionSan.join(' ')}.`);
    } else {
      setStep(nextIndex + 1);
      setMessage('Correct! Keep going — find the next move.');
    }
    return true;
  }

  function reveal() {
    if (status !== 'solving') return;
    const c = new Chess(fen);
    for (let i = step; i < solution.length; i++) {
      try { c.move({ from: solution[i].slice(0, 2), to: solution[i].slice(2, 4), promotion: solution[i][4] || undefined }); } catch { break; }
    }
    setFen(c.fen());
    const last = solution[solution.length - 1];
    setLastMove(last ? { from: last.slice(0, 2), to: last.slice(2, 4) } : null);
    setHint(false);
    setStep(solution.length);
    finish(false, `Solution shown: ${solutionSan.join(' ')}. This puzzle is counted as not solved.`);
  }

  const expected = solution[step];
  const arrows = status === 'solving' && hint && expected ? [{ from: expected.slice(0, 2), to: expected.slice(2, 4), color: '#e0a526' }] : [];
  const solvedMoves = solutionSan.filter((_, i) => i % 2 === 0);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
      <div className="min-w-0 w-full max-w-[720px] mx-auto lg:mx-0">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-brand">{status === 'solved' ? 'Solved' : status === 'failed' ? 'Not solved' : 'Your move'}</span>
            <span className="badge">{sideName} to play</span>
            <span className="badge">Move {Math.min(moveIdx, playerMoves)} of {playerMoves}</span>
            <span className="badge">Puzzle {puzzle.rating}</span>
          </div>
          <span className="badge capitalize">{puzzle.themes.slice(0, 2).join(' · ').replace(/_/g, ' ')}</span>
        </div>
        <ChessBoard
          fen={fen}
          orientation={playerColor === 'w' ? 'white' : 'black'}
          onMove={status === 'solving' ? handleMove : undefined}
          movableColor={status === 'solving' ? playerColor : 'none'}
          lastMove={lastMove}
          arrows={arrows}
          autoQueen={prefs?.autoQueen ?? false}
          showCoordinates={prefs?.showCoordinates ?? true}
          showLegalMoves={prefs?.showLegalMoves ?? true}
          pieceSet={prefs?.pieceSet ?? 'cburnett'}
          boardTheme={prefs?.boardTheme ?? 'wz-green'}
          animate={prefs?.animations ?? true}
        />
        <div className="mt-2.5 text-[12px] text-muted flex items-start gap-2">
          <Info size={14} className="flex-none mt-0.5" />
          <span>{start.setupSan ? <>The opponent played <b className="font-mono text-ink">{start.setupSan}</b> to reach this position. </> : null}Find the best move for {sideName}.{solution.length > 1 ? ' The combination has several moves — keep finding the engine’s choice after each reply.' : ''}</span>
        </div>
      </div>

      <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[720px] mx-auto lg:mx-0">
        <div className="panel overflow-hidden">
          <div className="panel-head !py-3.5"><div className="panel-title flex items-center gap-2"><Target size={15} /> {practiceOnly ? 'Daily puzzle — practice' : 'Find the winning move'}</div>{status === 'solving' && <span className="badge badge-gold">Unlimited tries? No — solve it first time!</span>}</div>
          <div className="p-4 flex flex-col gap-3">
            {status === 'solving' && !message && <p className="text-[13px] text-inksoft leading-relaxed">Play a move on the board. If it is not the engine’s move, the puzzle ends — but you keep your rating change for the attempt. Use a hint only if you are stuck.</p>}
            {status === 'solving' && message && <div className="rounded-xl border border-brand/40 bg-brandsoft px-3.5 py-2.5 text-[13px] font-bold text-brandink">{message}</div>}
            {status === 'solved' && (
              <div className="rounded-xl border border-brand/50 bg-brandsoft px-3.5 py-3 text-[13px] leading-relaxed text-brandink">
                <div className="font-extrabold flex items-center gap-1.5 mb-1"><Check size={15} /> Puzzle solved</div>
                {message}
              </div>
            )}
            {status === 'failed' && (
              <div className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-3 text-[13px] leading-relaxed text-ink">
                <div className="font-extrabold flex items-center gap-1.5 mb-1"><X size={15} /> Puzzle not solved</div>
                {message}
                {solvedMoves.length > 0 && <div className="mt-2 text-[12.5px]"><b>You needed:</b> <span className="font-mono">{solutionSan.join(' ')}</span></div>}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {status === 'solving' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setHint(true)} disabled={hint || !expected}><Lightbulb size={13} /> {hint ? 'Hint shown' : 'Hint (show first move)'}</button>}
              {status === 'solving' && <button type="button" className="btn btn-ghost btn-sm" onClick={reveal}>Show solution</button>}
              {status !== 'solving' && onNext && <button type="button" className="btn btn-primary btn-sm" onClick={onNext}>{nextLabel} <ChevronRight size={14} /></button>}
            </div>
            {practiceOnly && status !== 'solving' && <div className="hint">Practice does not change your puzzle rating.</div>}
          </div>
        </div>
        <div className="panel overflow-hidden">
          <div className="panel-head !py-3.5"><div className="panel-title">Why this puzzle works</div></div>
          <div className="p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5">{puzzle.themes.slice(0, 6).map((t) => <span key={t} className="badge capitalize">{t.replace(/_/g, ' ')}</span>)}</div>
            <p className="text-[12.5px] text-muted leading-relaxed">This puzzle comes from a real Lichess game{puzzle.categories.length ? ` and is tagged ${puzzle.categories.map((c) => labelPuzzleCategory(c).toLowerCase()).join(', ')}` : ''}. After solving, replay the line in your head: see the first move, the opponent’s best reply, and the final idea.</p>
            {puzzle.gameUrl && <a href={puzzle.gameUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm self-start">Source game on Lichess <ArrowRight size={13} /></a>}
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------ Puzzle home ------------------------------ */

export function PuzzlesPage() {
  const { user } = useAuth();
  const db = useDB();
  const daily = dailyPuzzle();
  const [dailyResult, setDailyResult] = useState<{ success: boolean; delta: number } | null>(null);
  if (!user) return null;
  const summary = puzzleSummary(db, user.id);
  const today = new Date().toISOString().slice(0, 10);
  const attemptedToday = db.puzzleAttempts.find((a) => a.userId === user.id && a.mode === 'daily' && a.createdAt.slice(0, 10) === today);
  const recent = db.puzzleAttempts.filter((a) => a.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);

  function onDailyResult(success: boolean, timeMs: number) {
    if (attemptedToday || dailyResult) return;
    const att = recordPuzzleAttempt({ userId: user!.id, puzzleId: daily.id, puzzleRating: daily.rating, success, timeMs, mode: 'daily' });
    setDailyResult({ success, delta: att ? att.userRatingAfter - att.userRatingBefore : 0 });
  }

  const modes = [
    { to: '/puzzles/rush', icon: <Timer size={20} />, title: 'Puzzle Rush', desc: '3 minutes. 3 lives. Solve as many real puzzles as you can. Wrong moves and reveals cost a life.', meta: 'High intensity', accent: 'var(--gold)' },
    { to: '/puzzles/streak', icon: <Flame size={20} />, title: 'Puzzle Streak', desc: 'One mistake ends the run. The puzzles get harder as your streak grows — how far can you go?', meta: 'One life · rising difficulty', accent: 'var(--danger)' },
    { to: '/puzzles/train', icon: <Brain size={20} />, title: 'Category Training', desc: 'Choose a theme such as forks, pins, mating attacks or endgames and train with targeted puzzles.', meta: '15 themes', accent: 'var(--brand)' },
  ];

  return (
    <div className="page">
      <PageHeader eyebrow="Puzzles" title="Sharpen your tactical eye." subtitle="253 real puzzles from Lichess games, labelled by theme and rating. Your puzzle rating starts at 1200 and changes after every attempt. Free and unlimited." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <StatCard label="Puzzle rating" value={summary.rating ?? 1200} sub={summary.ratingPeak ? `Peak ${summary.ratingPeak} · ${summary.total} attempt${summary.total === 1 ? '' : 's'}` : 'Provisional rating'} icon={<Zap size={17} />} accent="var(--brand)" />
        <StatCard label="Accuracy" value={summary.total ? `${summary.accuracy.toFixed(0)}%` : '—'} sub={`${summary.correct} solved · ${summary.incorrect} missed`} icon={<Target size={17} />} accent="var(--info)" />
        <StatCard label="Current streak" value={summary.currentStreak} sub={`Best run: ${summary.bestStreak} in a row`} icon={<Flame size={17} />} accent="var(--gold)" />
        <StatCard label="Average time" value={summary.avgTimeMs !== null ? formatDuration(summary.avgTimeMs) : '—'} sub="Per puzzle attempt" icon={<Clock3 size={17} />} accent="var(--brand)" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-7">
        {modes.map((m) => (
          <Link key={m.to} to={m.to} className="card card-pad group flex flex-col gap-2.5 hover:border-linestrong transition-colors">
            <div className="flex items-center justify-between"><span className="w-11 h-11 rounded-2xl grid place-items-center text-white flex-none" style={{ background: m.accent }}>{m.icon}</span><ArrowRight size={16} className="text-muted group-hover:text-ink group-hover:translate-x-0.5 transition-all" /></div>
            <div><div className="font-extrabold text-[16.5px] tracking-tight">{m.title}</div><div className="text-[11px] font-bold uppercase tracking-wider text-muted mt-0.5">{m.meta}</div></div>
            <p className="text-[13px] text-muted leading-relaxed">{m.desc}</p>
            <span className="btn btn-secondary btn-sm self-start mt-1">Start {m.title.replace('Category ', '')}</span>
          </Link>
        ))}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[18px] font-extrabold tracking-tight flex items-center gap-2"><CalendarDays size={18} className="text-brand" /> Daily puzzle</h2>
            <span className="badge">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} · rating {daily.rating}</span>
          </div>
          {(attemptedToday || dailyResult) ? (
            <div className="card card-pad mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] text-inksoft"><b className="text-ink">Today’s daily is already recorded.</b> {dailyResult ? `${dailyResult.success ? 'Solved' : 'Not solved'} · puzzle rating ${dailyResult.delta >= 0 ? '+' : ''}${dailyResult.delta}.` : `Result: ${attemptedToday!.success ? 'solved' : 'not solved'} · rating ${attemptedToday!.userRatingAfter - attemptedToday!.userRatingBefore >= 0 ? '+' : ''}${attemptedToday!.userRatingAfter - attemptedToday!.userRatingBefore}.`} You can still replay it below for practice — practice does not change your rating.</div>
            </div>
          ) : (
            <div className="card card-pad mb-3.5 text-[13px] text-inksoft leading-relaxed"><b className="text-ink">One puzzle a day, chosen by the date.</b> Today’s puzzle is yours to solve. Your first completed attempt today sets your result and updates your puzzle rating; later tries are practice only.</div>
          )}
          <div className="card card-pad">
            <PuzzleSolver key={`daily-${daily.id}`} puzzle={daily} onResult={onDailyResult} practiceOnly={Boolean(attemptedToday || dailyResult)} />
          </div>
        </section>

        <aside className="flex flex-col gap-4 min-w-0">
          <div className="card card-pad">
            <div className="section-title mb-3 flex items-center gap-2"><BarChart3 size={15} /> Recent attempts</div>
            {recent.length === 0 ? <p className="text-[13px] text-muted leading-relaxed">No puzzle attempts yet. Solve today’s daily or start a Rush run — every attempt is recorded with your rating change and time.</p> : (
              <div className="flex flex-col divide-y divide-[var(--line)]">
                {recent.map((a) => {
                  const delta = a.userRatingAfter - a.userRatingBefore;
                  return (
                    <div key={a.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
                      <span className={`w-7 h-7 rounded-lg grid place-items-center flex-none ${a.success ? 'bg-brandsoft text-brandink' : 'bg-danger/10 text-danger'}`}>{a.success ? <Check size={14} /> : <X size={14} />}</span>
                      <div className="min-w-0 flex-1"><div className="text-[12.5px] font-bold truncate">{modeLabel(a.mode)} · {a.puzzleRating}</div><div className="text-[11px] text-muted">{timeAgo(a.createdAt)} · {formatDuration(a.timeMs)}</div></div>
                      <span className={`text-[12.5px] font-mono font-bold flex items-center gap-0.5 ${delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{delta >= 0 ? '+' : ''}{delta}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="card card-pad">
            <div className="section-title mb-2.5">About puzzle ratings</div>
            <p className="text-[12.5px] text-muted leading-relaxed">Each puzzle has a difficulty rating from the Lichess puzzle database. wzChess uses an Elo-style update: solving a hard puzzle raises your rating more than solving an easy one, and missing an easy puzzle costs more. Rush and Streak use a smaller K-factor so long runs do not distort your rating. Your puzzle rating is separate from chess ratings.</p>
          </div>
        </aside>
      </div>

      <section className="mt-7">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
          <div><h2 className="text-[18px] font-extrabold tracking-tight">Train by theme</h2><p className="text-[12.5px] text-muted mt-0.5">Pick a motif. Your accuracy per theme comes from your real attempts.</p></div>
          <Link to="/puzzles/train" className="btn btn-secondary btn-sm">Open full trainer <ArrowRight size={13} /></Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PUZZLE_CATEGORIES.map((cat) => {
            const count = puzzlesByCategory(cat).length;
            const stat = summary.byCategory[cat];
            return (
              <Link key={cat} to={`/puzzles/train?category=${cat}`} className="card px-4 py-3.5 flex items-center gap-3 hover:border-linestrong transition-colors">
                <span className="w-10 h-10 rounded-xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Target size={17} /></span>
                <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px] truncate">{labelPuzzleCategory(cat)}</div><div className="text-[11.5px] text-muted">{count} puzzle{count === 1 ? '' : 's'}{stat ? ` · ${stat.attempts} tried · ${stat.accuracy.toFixed(0)}%` : ' · not tried yet'}</div></div>
                <ChevronRight size={16} className="text-muted flex-none" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------ Puzzle Rush ------------------------------ */

export function PuzzleRushPage() {
  const { user } = useAuth();
  const db = useDB();
  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [queue, setQueue] = useState<PuzzleData[]>([]);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(3);
  const [solved, setSolved] = useState(0);
  const [failed, setFailed] = useState(0);
  const [delta, setDelta] = useState(0);
  const [timeLeft, setTimeLeft] = useState(180_000);
  const [best, setBest] = useState(() => Number(localStorage.getItem('wzchess_rush_best') || 0));
  const endAtRef = useRef(0);
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const livesRef = useRef(lives); livesRef.current = lives;
  const solvedRef = useRef(solved); solvedRef.current = solved;
  const startedAtRef = useRef(Date.now());

  const current = phase === 'playing' && queue.length ? queue[pos % queue.length] : null;

  useEffect(() => {
    if (phase !== 'playing') return;
    const tick = () => {
      const left = Math.max(0, endAtRef.current - Date.now());
      setTimeLeft(left);
      if (left <= 0 && phaseRef.current === 'playing') {
        phaseRef.current = 'ended';
        setPhase('ended');
      }
    };
    tick();
    const id = window.setInterval(tick, 120);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'ended') return;
    setBest((b) => {
      const nb = Math.max(b, solvedRef.current);
      try { localStorage.setItem('wzchess_rush_best', String(nb)); } catch { /* ignore */ }
      return nb;
    });
  }, [phase]);

  if (!user) return null;

  function startRun() {
    const rating = db.ratings[user!.id]?.puzzle.rating ?? 1200;
    setQueue(buildRushQueue(rating));
    setPos(0); setRounds(); setLives(3); setSolved(0); setFailed(0); setDelta(0); setTimeLeft(180_000);
    startedAtRef.current = Date.now();
    endAtRef.current = Date.now() + 180_000;
    phaseRef.current = 'playing';
    setPhase('playing');
  }
  function setRounds() { setRound((r) => r + 1); }

  function advance() {
    setPos((p) => p + 1);
    setRound((r) => r + 1);
  }

  function onResult(success: boolean, timeMs: number) {
    if (phaseRef.current !== 'playing' || !current) return;
    const att = recordPuzzleAttempt({ userId: user!.id, puzzleId: current.id, puzzleRating: current.rating, success, timeMs, mode: 'rush' });
    if (att) setDelta((d) => d + (att.userRatingAfter - att.userRatingBefore));
    if (success) {
      solvedRef.current += 1;
      setSolved((s) => s + 1);
      window.setTimeout(() => { if (phaseRef.current === 'playing') advance(); }, 700);
    } else {
      const left = livesRef.current - 1;
      livesRef.current = left;
      setLives(left);
      setFailed((f) => f + 1);
      window.setTimeout(() => {
        if (phaseRef.current !== 'playing') return;
        if (left <= 0) { phaseRef.current = 'ended'; setPhase('ended'); }
        else advance();
      }, 1200);
    }
  }

  const low = timeLeft < 30_000;
  const attempts = solved + failed;
  const sessionRating = db.ratings[user.id]?.puzzle.rating ?? 1200;

  return (
    <div className="page">
      <PageHeader eyebrow="Puzzle Rush" title="Three minutes. Three lives." subtitle="Solve as many real puzzles as you can before the clock runs out. A wrong move or “Show solution” costs one life. Rating changes are recorded for every attempt with a smaller K-factor." actions={<Link to="/puzzles" className="btn btn-secondary"><ArrowLeft size={15} /> All puzzles</Link>} />

      {phase === 'idle' && (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
          <div className="card card-pad">
            <div className="flex items-start gap-3.5"><span className="w-12 h-12 rounded-2xl bg-gold/15 text-gold grid place-items-center flex-none"><Timer size={23} /></span><div><h2 className="text-[19px] font-extrabold tracking-tight">Ready for Rush?</h2><p className="text-[13px] text-muted mt-1 leading-relaxed">You have <b className="text-ink">3 minutes</b> and <b className="text-ink">3 lives</b>. Puzzles start near your rating of {sessionRating} and get harder as you go. Each puzzle is a real combination: find every move of the winning line for your side. The run ends when the time is up or all lives are gone.</p></div></div>
            <div className="grid sm:grid-cols-3 gap-3 mt-5">
              {[{ icon: <Check size={16} />, t: 'Correct move', d: 'The opponent replies automatically and you continue the combination.' }, { icon: <X size={16} />, t: 'Wrong move', d: 'Lose one life. The next puzzle loads after a short pause.' }, { icon: <Lightbulb size={16} />, t: 'Hint or solution', d: 'A hint shows the first move for free. The full solution costs a life.' }].map((x) => <div key={x.t} className="rounded-xl border border-line bg-surface2 px-3.5 py-3"><div className="flex items-center gap-2 font-extrabold text-[13px]">{x.icon} {x.t}</div><div className="text-[12px] text-muted mt-1 leading-relaxed">{x.d}</div></div>)}
            </div>
            <button type="button" className="btn btn-primary btn-lg mt-5" onClick={startRun}><Play size={17} /> Start Puzzle Rush</button>
          </div>
          <div className="card card-pad"><div className="section-title mb-2.5">Best on this device</div><div className="flex items-end gap-2"><div className="font-display text-[44px] leading-none font-semibold">{best}</div><div className="text-[12.5px] text-muted pb-1">puzzle{best === 1 ? '' : 's'} solved in one Rush</div></div><p className="hint mt-2">This personal best is stored on this device only. Rush attempts and rating changes are saved to your account.</p></div>
        </div>
      )}

      {phase === 'playing' && current && (
        <>
          <div className="card p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
              <div className="flex items-center gap-3">
                <span className={`w-11 h-11 rounded-2xl grid place-items-center flex-none ${low ? 'bg-danger/15 text-danger' : 'bg-surface2 text-inksoft'}`}><Timer size={21} /></span>
                <div><div className={`font-mono text-[26px] font-extrabold leading-none tabular-nums ${low ? 'text-danger' : ''}`}>{fmtCountdown(timeLeft)}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Time left</div></div>
              </div>
              <div className="flex items-center gap-5">
                <div><div className="font-mono text-[24px] font-extrabold leading-none tabular-nums">{solved}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Solved</div></div>
                <div><div className="font-mono text-[24px] font-extrabold leading-none tabular-nums text-danger">{failed}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Missed</div></div>
                <div><div className="flex items-center gap-1 h-[26px]">{Array.from({ length: 3 }).map((_, i) => <Heart key={i} size={21} className={i < lives ? 'text-danger' : 'text-muted opacity-25'} fill={i < lives ? 'currentColor' : 'none'} />)}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Lives</div></div>
                <div><div className={`font-mono text-[24px] font-extrabold leading-none tabular-nums ${delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Rating</div></div>
              </div>
            </div>
            <div className="mt-3.5"><ProgressBar value={(timeLeft / 180_000) * 100} color={low ? 'var(--danger)' : 'var(--brand)'} /></div>
          </div>
          <PuzzleSolver key={`rush-${round}`} puzzle={current} onResult={onResult} />
        </>
      )}

      {phase === 'ended' && (
        <div className="max-w-xl mx-auto card card-pad text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gold/15 text-gold grid place-items-center mb-3"><Trophy size={26} /></div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Rush complete</div>
          <div className="font-display text-[52px] font-semibold leading-none mt-2">{solved}</div>
          <div className="text-[13px] text-muted mt-1.5">puzzle{solved === 1 ? '' : 's'} solved in {attempts ? `${Math.round((solved / attempts) * 100)}% accuracy` : 'this run'}</div>
          <div className="grid grid-cols-3 gap-2.5 mt-5">
            <div className="rounded-xl border border-line bg-surface2 px-3 py-3"><div className="font-mono font-extrabold text-[18px]">{failed}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-0.5">Missed</div></div>
            <div className="rounded-xl border border-line bg-surface2 px-3 py-3"><div className={`font-mono font-extrabold text-[18px] ${delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-0.5">Puzzle rating</div></div>
            <div className="rounded-xl border border-line bg-surface2 px-3 py-3"><div className="font-mono font-extrabold text-[18px]">{best}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-0.5">Best on device</div></div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            <button type="button" className="btn btn-primary btn-lg" onClick={startRun}><RefreshCw size={16} /> Play again</button>
            <Link to="/puzzles" className="btn btn-secondary btn-lg">All puzzles</Link>
            <Link to="/puzzles/streak" className="btn btn-secondary btn-lg"><Flame size={15} /> Try Streak</Link>
          </div>
          <p className="hint mt-4">Every attempt changed your puzzle rating, even in a short run. Your current rating is {sessionRating}.</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Puzzle Streak ------------------------------ */

export function PuzzleStreakPage() {
  const { user } = useAuth();
  const db = useDB();
  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [queue, setQueue] = useState<PuzzleData[]>([]);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [streak, setStreak] = useState(0);
  const [delta, setDelta] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem('wzchess_streak_best') || 0));
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const streakRef = useRef(streak); streakRef.current = streak;

  const current = phase === 'playing' && queue.length ? queue[pos % queue.length] : null;

  useEffect(() => {
    if (phase !== 'ended') return;
    setBest((b) => {
      const nb = Math.max(b, streakRef.current);
      try { localStorage.setItem('wzchess_streak_best', String(nb)); } catch { /* ignore */ }
      return nb;
    });
  }, [phase]);

  if (!user) return null;
  const summary = puzzleSummary(db, user.id);
  const overallBest = Math.max(best, summary.bestStreak);

  function startRun() {
    const rating = db.ratings[user!.id]?.puzzle.rating ?? 1200;
    setQueue(buildStreakQueue(rating));
    setPos(0); setRound((r) => r + 1); setStreak(0); setDelta(0);
    phaseRef.current = 'playing';
    setPhase('playing');
  }

  function onResult(success: boolean, timeMs: number) {
    if (phaseRef.current !== 'playing' || !current) return;
    const att = recordPuzzleAttempt({ userId: user!.id, puzzleId: current.id, puzzleRating: current.rating, success, timeMs, mode: 'streak' });
    if (att) setDelta((d) => d + (att.userRatingAfter - att.userRatingBefore));
    if (success) {
      streakRef.current += 1;
      setStreak((s) => s + 1);
      window.setTimeout(() => {
        if (phaseRef.current !== 'playing') return;
        setPos((p) => p + 1);
        setRound((r) => r + 1);
      }, 700);
    } else {
      window.setTimeout(() => {
        if (phaseRef.current !== 'playing') return;
        phaseRef.current = 'ended';
        setPhase('ended');
      }, 1300);
    }
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Puzzle Streak" title="One mistake ends the run." subtitle="Solve puzzles back to back without a single error. Every puzzle is harder than the last. One wrong move, one reveal, and the streak is over." actions={<Link to="/puzzles" className="btn btn-secondary"><ArrowLeft size={15} /> All puzzles</Link>} />

      {phase === 'idle' && (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
          <div className="card card-pad">
            <div className="flex items-start gap-3.5"><span className="w-12 h-12 rounded-2xl bg-danger/10 text-danger grid place-items-center flex-none"><Flame size={23} /></span><div><h2 className="text-[19px] font-extrabold tracking-tight">Start a streak</h2><p className="text-[13px] text-muted mt-1 leading-relaxed">You get <b className="text-ink">one life</b>. The first puzzle is near your current rating of {summary.rating ?? 1200}; each solved puzzle raises the difficulty. A wrong move or using “Show solution” ends the run immediately. Attempts still update your puzzle rating, so even a short streak counts.</p></div></div>
            <button type="button" className="btn btn-primary btn-lg mt-5" onClick={startRun}><Flame size={17} /> Start Puzzle Streak</button>
          </div>
          <div className="card card-pad"><div className="section-title mb-2.5">Your streaks</div><div className="grid grid-cols-2 gap-3"><div><div className="font-display text-[40px] leading-none font-semibold">{best}</div><div className="text-[11.5px] text-muted mt-1">Best Streak run on this device</div></div><div><div className="font-display text-[40px] leading-none font-semibold">{summary.bestStreak}</div><div className="text-[11.5px] text-muted mt-1">Best run in all puzzle modes</div></div></div><p className="hint mt-3">A run counts only for your account when every attempt is saved. “Best on this device” is stored locally in this browser.</p></div>
        </div>
      )}

      {phase === 'playing' && current && (
        <>
          <div className="card p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl bg-danger/10 text-danger grid place-items-center flex-none"><Flame size={22} /></span>
                <div><div className="font-mono text-[28px] font-extrabold leading-none tabular-nums">{streak}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Puzzle streak</div></div>
              </div>
              <div className="flex items-center gap-5">
                <div><div className="font-mono text-[20px] font-extrabold leading-none">{current.rating}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Puzzle difficulty</div></div>
                <div><div className={`font-mono text-[20px] font-extrabold leading-none ${delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Rating this run</div></div>
                <div><div className="flex items-center gap-1 h-[24px]"><Heart size={21} className="text-danger" fill="currentColor" /></div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">One life</div></div>
              </div>
            </div>
            {streak >= 5 && <div className="mt-3 rounded-xl bg-gold/10 border border-gold/30 px-3.5 py-2 text-[12.5px] font-bold text-ink flex items-center gap-2"><Sparkles size={14} className="text-gold" /> {streak} in a row — the puzzles are getting seriously tricky now.</div>}
          </div>
          <PuzzleSolver key={`streak-${round}`} puzzle={current} onResult={onResult} />
        </>
      )}

      {phase === 'ended' && (
        <div className="max-w-xl mx-auto card card-pad text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-danger/10 text-danger grid place-items-center mb-3"><Flame size={26} /></div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Streak ended</div>
          <div className="font-display text-[56px] font-semibold leading-none mt-2">{streak}</div>
          <div className="text-[13px] text-muted mt-1.5">puzzle{streak === 1 ? '' : 's'} solved in a row before the first miss</div>
          <div className="grid grid-cols-2 gap-2.5 mt-5 max-w-sm mx-auto">
            <div className="rounded-xl border border-line bg-surface2 px-3 py-3"><div className={`font-mono font-extrabold text-[18px] ${delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-0.5">Rating from this run</div></div>
            <div className="rounded-xl border border-line bg-surface2 px-3 py-3"><div className="font-mono font-extrabold text-[18px]">{overallBest}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-0.5">Best streak overall</div></div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            <button type="button" className="btn btn-primary btn-lg" onClick={startRun}><RefreshCw size={16} /> Try again</button>
            <Link to="/puzzles" className="btn btn-secondary btn-lg">All puzzles</Link>
            <Link to="/puzzles/rush" className="btn btn-secondary btn-lg"><Timer size={15} /> Try Rush</Link>
          </div>
          <p className="hint mt-4">Streaks reward consistency. Review every missed puzzle in <Link to="/puzzles" className="font-bold text-brandink underline">recent attempts</Link>, then try again.</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Puzzle training ------------------------------ */

type Band = 'adaptive' | 'easy' | 'medium' | 'hard' | 'expert';

function bandPool(category: string, band: Band, rating: number): PuzzleData[] {
  const base = puzzlesByCategory(category);
  let pool = base;
  if (band === 'adaptive') pool = base.filter((p) => Math.abs(p.rating - rating) <= 300);
  else if (band === 'easy') pool = base.filter((p) => p.rating <= 1200);
  else if (band === 'medium') pool = base.filter((p) => p.rating > 1200 && p.rating <= 1600);
  else if (band === 'hard') pool = base.filter((p) => p.rating > 1600 && p.rating <= 2000);
  else if (band === 'expert') pool = base.filter((p) => p.rating > 2000);
  return (pool.length ? pool : base);
}

export function PuzzleTrainPage() {
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const category = params.get('category') ?? 'all';
  const [band, setBand] = useState<Band>('adaptive');
  const [queue, setQueue] = useState<PuzzleData[]>([]);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [session, setSession] = useState({ total: 0, solved: 0, delta: 0 });
  const [lastResult, setLastResult] = useState<{ success: boolean; delta: number; rating: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lastIdRef = useRef<string | null>(null);

  if (!user) return null;
  const summary = puzzleSummary(db, user.id);
  const userRating = summary.rating ?? 1200;

  useEffect(() => {
    setSession({ total: 0, solved: 0, delta: 0 }); setLastResult(null);
  }, [category, band]);

  useEffect(() => {
    // Build a shuffled queue whenever the category/band/rating changes (rating is intentionally read from a ref-like snapshot on rebuild).
    const pool = bandPool(category, band, userRating);
    let q = shuffle(pool);
    if (q.length > 1 && q[0].id === lastIdRef.current) q = [...q.slice(1), q[0]];
    setQueue(q); setPos(0); setRound((r) => r + 1);
  }, [category, band]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = queue.length ? queue[pos % queue.length] : null;
  const poolCount = bandPool(category, band, userRating).length;
  const bandLabel: Record<Band, string> = { adaptive: 'Near my rating', easy: 'Easy (≤ 1200)', medium: 'Medium (1200–1600)', hard: 'Hard (1600–2000)', expert: 'Expert (2000+)' };

  function nextPuzzle() {
    if (!queue.length) return;
    if (pos + 1 >= queue.length) {
      const pool = bandPool(category, band, db.ratings[user!.id]?.puzzle.rating ?? 1200);
      let q = shuffle(pool);
      if (q.length > 1 && q[0].id === current?.id) q = [...q.slice(1), q[0]];
      setQueue(q); setPos(0);
    } else {
      setPos((p) => p + 1);
    }
    setRound((r) => r + 1);
  }

  function onResult(success: boolean, timeMs: number) {
    if (!current) return;
    const att = recordPuzzleAttempt({ userId: user!.id, puzzleId: current.id, puzzleRating: current.rating, success, timeMs, mode: 'train' });
    const d = att ? att.userRatingAfter - att.userRatingBefore : 0;
    setSession((s) => ({ total: s.total + 1, solved: s.solved + (success ? 1 : 0), delta: s.delta + d }));
    setLastResult({ success, delta: d, rating: current.rating });
    lastIdRef.current = current.id;
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Puzzle Training" title={category === 'all' ? 'Targeted puzzle training.' : `Train: ${labelPuzzleCategory(category)}`} subtitle="Choose a theme and difficulty. Each attempt is rated and tagged by category so your strengths and weaknesses are built from real results." actions={<Link to="/puzzles" className="btn btn-secondary"><ArrowLeft size={15} /> All puzzles</Link>} />

      <div className="card p-4 mb-4">
        <div className="label">Choose a theme</div>
        <div className="flex flex-wrap gap-1.5 mb-4">
          <button type="button" onClick={() => navigate('/puzzles/train')} className={`chip ${category === 'all' ? 'chip-active' : ''}`}>All themes</button>
          {PUZZLE_CATEGORIES.map((c) => <button key={c} type="button" onClick={() => navigate(`/puzzles/train?category=${c}`)} className={`chip ${category === c ? 'chip-active' : ''}`}>{labelPuzzleCategory(c)} <span className="opacity-60">{puzzlesByCategory(c).length}</span></button>)}
        </div>
        <div className="grid md:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end">
          <Field label="Difficulty"><Segmented value={band} onChange={setBand} options={[{ value: 'adaptive', label: 'Near my rating' }, { value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }, { value: 'expert', label: 'Expert' }]} /></Field>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pb-2">
            <div><div className="font-mono font-extrabold text-[18px] leading-none">{session.solved}<span className="text-muted">/{session.total}</span></div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">This session</div></div>
            <div><div className={`font-mono font-extrabold text-[18px] leading-none ${session.delta >= 0 ? 'text-brandink' : 'text-danger'}`}>{session.delta >= 0 ? '+' : ''}{session.delta}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Rating change</div></div>
            <div><div className="font-mono font-extrabold text-[18px] leading-none">{userRating}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider mt-1">Puzzle rating</div></div>
          </div>
        </div>
        <p className="hint mt-2.5">Difficulty band: {bandLabel[band]} · {poolCount} puzzle{poolCount === 1 ? '' : 's'} available in this selection{poolCount < 4 ? ' — a small pool, so puzzles may repeat sooner.' : '.'}</p>
      </div>

      {lastResult && (
        <div className={`rounded-xl border px-4 py-2.5 mb-4 text-[13px] font-semibold flex flex-wrap items-center gap-x-3 gap-y-1 ${lastResult.success ? 'border-brand/40 bg-brandsoft text-brandink' : 'border-danger/40 bg-danger/10 text-ink'}`}>
          <span>Last puzzle ({lastResult.rating}): {lastResult.success ? 'solved' : 'not solved'}</span>
          <span className="font-mono">rating {lastResult.delta >= 0 ? '+' : ''}{lastResult.delta}</span>
          <span className="text-muted font-normal">Press “Next puzzle” when you are ready.</span>
        </div>
      )}

      {!current ? (
        <Notice tone="warn" icon={<Info size={16} />}>No puzzles match this selection. Try “All themes” or a different difficulty.</Notice>
      ) : (
        <div className="card card-pad">
          <PuzzleSolver key={`train-${round}`} puzzle={current} onResult={onResult} onNext={nextPuzzle} nextLabel="Next puzzle" />
        </div>
      )}

      <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PUZZLE_CATEGORIES.slice(0, 8).map((c) => {
          const stat = summary.byCategory[c];
          return (
            <Link key={c} to={`/puzzles/train?category=${c}`} className={`card px-4 py-3 hover:border-linestrong transition-colors ${category === c ? 'border-brand/50' : ''}`}>
              <div className="font-extrabold text-[13px] truncate">{labelPuzzleCategory(c)}</div>
              <div className="text-[11.5px] text-muted mt-0.5">{stat ? `${stat.accuracy.toFixed(0)}% over ${stat.attempts} attempt${stat.attempts === 1 ? '' : 's'}` : `${puzzlesByCategory(c).length} puzzles · not tried yet`}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
