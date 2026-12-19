import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, ChevronLeft, ChevronRight, ExternalLink, Info, Lightbulb, Plus, RefreshCw,
  RotateCcw, Search, Trash2, Trophy, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { mutateDB } from '../lib/db';
import { OPENINGS, OPENING_BY_ID, detectOpening, type Opening } from '../data/openings';
import type { Repertoire } from '../types';
import { START_FEN, uid } from '../lib/chess';
import ChessBoard from '../components/Board';
import { Field, Modal, Notice, PageHeader, ProgressBar, Segmented } from '../components/ui';

/* ------------------------------ Explorer ------------------------------ */

interface ExplorerMove { uci: string; san: string; white: number; draws: number; black: number; averageRating?: number | null }
interface ExplorerGame { id: string; winner: 'white' | 'black' | null; year?: number; white: { name: string; rating?: number }; black: { name: string; rating?: number } }
interface ExplorerData { white: number; draws: number; black: number; moves?: ExplorerMove[]; topGames?: ExplorerGame[]; opening?: { eco?: string; name?: string } | null }
type ExplorerState = { status: 'idle' | 'loading' } | { status: 'ok'; data: ExplorerData } | { status: 'error'; message: string };

function replayLine(line: string[]): { fens: string[]; fromTo: ({ from: string; to: string } | null)[]; sans: string[] } {
  const c = new Chess();
  const fens = [START_FEN];
  const fromTo: ({ from: string; to: string } | null)[] = [null];
  const sans: string[] = [];
  for (const raw of line) {
    let m = null;
    try { m = c.move(raw); } catch { m = null; }
    if (!m) break;
    sans.push(m.san);
    fens.push(c.fen());
    fromTo.push({ from: m.from, to: m.to });
  }
  return { fens, fromTo, sans };
}

export function OpeningsPage() {
  const { user } = useAuth();
  const db = useDB();
  const [params] = useSearchParams();
  const initialOpening = OPENING_BY_ID[params.get('opening') ?? ''] ?? OPENINGS[0];
  const [openingId, setOpeningId] = useState(initialOpening.id);
  const [line, setLine] = useState<string[]>(initialOpening.moves);
  const [cursor, setCursor] = useState(initialOpening.moves.length);
  const [query, setQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | 'white' | 'black'>('all');
  const [explorer, setExplorer] = useState<ExplorerState>({ status: 'idle' });
  const [refreshTick, setRefreshTick] = useState(0);
  const prefs = user ? db.preferences[user.id] : null;

  const replay = useMemo(() => replayLine(line), [line]);
  const safeCursor = Math.max(0, Math.min(cursor, replay.fens.length - 1));
  const displayFen = replay.fens[safeCursor];
  const lastMove = replay.fromTo[safeCursor];
  const sansAtCursor = replay.sans.slice(0, safeCursor);
  const opening = OPENING_BY_ID[openingId];
  const detected = detectOpening(sansAtCursor);
  const turn = displayFen.split(' ')[1] === 'b' ? 'b' : 'w';

  // Live Lichess masters database for the displayed position.
  useEffect(() => {
    const ctrl = new AbortController();
    setExplorer({ status: 'loading' });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(displayFen)}&topGames=4&moves=12`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`The Lichess masters API returned HTTP ${res.status}.`);
        const data = (await res.json()) as ExplorerData;
        if (!ctrl.signal.aborted) setExplorer({ status: 'ok', data });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        setExplorer({ status: 'error', message: (e as Error).message || 'Could not reach the live masters database.' });
      }
    }, 180);
    return () => { ctrl.abort(); window.clearTimeout(timer); };
  }, [displayFen, refreshTick]);

  // Local book continuations for the current SAN prefix.
  const bookMoves = useMemo(() => {
    const map = new Map<string, { san: string; openings: string[] }>();
    for (const o of OPENINGS) {
      if (o.moves.length <= sansAtCursor.length) continue;
      if (!sansAtCursor.every((s, i) => o.moves[i] === s)) continue;
      const san = o.moves[sansAtCursor.length];
      const existing = map.get(san);
      if (existing) { if (!existing.openings.includes(o.name)) existing.openings.push(o.name); }
      else map.set(san, { san, openings: [o.name] });
    }
    return [...map.values()].sort((a, b) => b.openings.length - a.openings.length);
  }, [sansAtCursor]);

  const filteredOpenings = OPENINGS.filter((o) => {
    if (sideFilter !== 'all' && o.side !== 'both' && o.side !== sideFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${o.name} ${o.eco} ${o.family} ${o.moves.join(' ')}`.toLowerCase().includes(q);
  });

  function selectOpening(o: Opening) {
    setOpeningId(o.id); setLine([...o.moves]); setCursor(o.moves.length);
  }

  function playSan(san: string): boolean {
    try {
      const c = new Chess(displayFen);
      const m = c.move(san);
      if (!m) return false;
      const next = [...replay.sans.slice(0, safeCursor), m.san];
      setLine(next); setCursor(next.length);
      return true;
    } catch { return false; }
  }

  function playUci(uci: string): boolean {
    try {
      const c = new Chess(displayFen);
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!m) return false;
      const next = [...replay.sans.slice(0, safeCursor), m.san];
      setLine(next); setCursor(next.length);
      return true;
    } catch { return false; }
  }

  function handleMove(from: string, to: string, promotion?: string): boolean {
    try {
      const c = new Chess(displayFen);
      const m = c.move({ from, to, promotion });
      if (!m) return false;
      const next = [...replay.sans.slice(0, safeCursor), m.san];
      setLine(next); setCursor(next.length);
      return true;
    } catch { return false; }
  }

  const data = explorer.status === 'ok' ? explorer.data : null;
  const total = data ? data.white + data.draws + data.black : 0;
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);
  const explorerMoves = data?.moves ?? [];

  return (
    <div className="page">
      <PageHeader eyebrow="Opening Explorer" title="Understand the openings you play." subtitle="43 real opening lines with ideas you can remember. Explore any position with live master statistics from the Lichess masters database and a local book of model continuations." />

      <div className="grid xl:grid-cols-[290px_minmax(0,1fr)] gap-5 items-start">
        {/* Opening library */}
        <aside className="panel overflow-hidden xl:sticky xl:top-4">
          <div className="panel-head !py-3.5"><div className="panel-title flex items-center gap-2"><BookOpen size={15} /> Opening library</div><span className="badge">{filteredOpenings.length}/{OPENINGS.length}</span></div>
          <div className="p-3.5 flex flex-col gap-2.5 border-b border-line">
            <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !py-2 !text-[12.5px] pl-8" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, ECO or moves…" aria-label="Search openings" /></div>
            <Segmented value={sideFilter} onChange={setSideFilter} options={[{ value: 'all', label: 'All' }, { value: 'white', label: 'For White' }, { value: 'black', label: 'For Black' }]} />
          </div>
          <div className="overflow-y-auto max-h-[330px] xl:max-h-[690px] p-2">
            {filteredOpenings.length === 0 && <div className="empty !py-6"><p>No openings match “{query}”. Try a name like “Sicilian” or an ECO code like “C50”.</p></div>}
            {filteredOpenings.map((o) => (
              <button key={o.id} type="button" onClick={() => selectOpening(o)} className={`w-full text-left rounded-xl px-3 py-2.5 flex items-start gap-2.5 transition-colors ${openingId === o.id && line.length === o.moves.length ? 'bg-brandsoft border border-brand/40' : 'border border-transparent hover:bg-surface2'}`}>
                <span className="badge !text-[10.5px] font-mono flex-none mt-0.5">{o.eco}</span>
                <span className="min-w-0 flex-1"><span className="block font-extrabold text-[12.5px] truncate">{o.name}</span><span className="block text-[11px] text-muted truncate">{o.family} · {o.side === 'both' ? 'Both sides' : o.side === 'white' ? 'White' : 'Black'} · {o.level}</span></span>
                <ChevronRight size={14} className="text-muted flex-none mt-0.5" />
              </button>
            ))}
          </div>
        </aside>

        {/* Main */}
        <div className="min-w-0 flex flex-col gap-4">
          {/* Selected opening summary */}
          {opening && (
            <div className="card card-pad">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5"><span className="badge badge-brand font-mono">{opening.eco}</span><span className="badge">{opening.family}</span><span className="badge">{opening.side === 'both' ? 'Both sides' : opening.side === 'white' ? 'White repertoire' : 'Black repertoire'}</span><span className="badge capitalize">{opening.level}</span></div>
                  <h2 className="font-display text-[26px] font-semibold leading-tight tracking-tight">{opening.name}</h2>
                  <p className="text-[13px] text-muted mt-1.5 max-w-[70ch] leading-relaxed">{opening.description}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectOpening(opening)}><RotateCcw size={13} /> Replay main line</button>
                  <Link to={`/opening-trainer?opening=${opening.id}`} className="btn btn-primary btn-sm"><GraduationCapIcon /> Train this opening</Link>
                </div>
              </div>
              <div className="mt-3.5 grid md:grid-cols-2 gap-3.5">
                <div><div className="label">Main ideas</div><ul className="flex flex-col gap-1.5">{opening.ideas.map((idea, i) => <li key={i} className="text-[12.5px] text-inksoft flex items-start gap-2"><Check size={14} className="text-brand flex-none mt-0.5" /> {idea}</li>)}</ul></div>
                <div><div className="label">Main line moves</div><div className="flex flex-wrap gap-1.5">{opening.moves.map((san, i) => <button key={i} type="button" onClick={() => { setLine([...opening.moves.slice(0, i + 1)]); setCursor(i + 1); }} className={`chip !text-[12px] font-mono`}>{i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}{san}</button>)}</div><p className="hint mt-2">Click a move to jump to that position. Play any legal move on the board to explore further.</p></div>
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-[minmax(0,1fr)_330px] gap-5 items-start">
            {/* Board */}
            <div className="min-w-0 w-full max-w-[700px] mx-auto lg:mx-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-brand">{detected ? `${detected.eco} · ${detected.name}` : safeCursor === 0 ? 'Starting position' : 'Exploration line'}</span>
                  <span className="badge">{turn === 'w' ? 'White' : 'Black'} to move</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCursor(0)} disabled={safeCursor === 0}>Start</button>
                  <Link to={`/analysis?fen=${encodeURIComponent(displayFen)}`} className="btn btn-secondary btn-sm">Analyse this position</Link>
                </div>
              </div>
              <ChessBoard fen={displayFen} orientation={safeCursor % 2 === 1 && safeCursor > 0 && prefs?.preferredColor === 'black' ? 'black' : 'white'} onMove={handleMove} lastMove={lastMove} autoQueen={prefs?.autoQueen ?? false} showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={prefs?.showLegalMoves ?? true} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} />
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                <div className="flex items-center gap-1">
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor(Math.max(0, safeCursor - 1))} disabled={safeCursor === 0} aria-label="Previous move"><ChevronLeft size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor(Math.min(replay.fens.length - 1, safeCursor + 1))} disabled={safeCursor >= replay.fens.length - 1} aria-label="Next move"><ChevronRight size={17} /></button>
                  <span className="text-[12px] font-bold text-muted ml-1.5 tabular-nums">Move {safeCursor} of {replay.fens.length - 1}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sansAtCursor.length === 0 ? <span className="text-[12px] text-muted">Play any legal move or pick an opening from the library.</span> : sansAtCursor.map((san, i) => <button key={i} type="button" onClick={() => setCursor(i + 1)} className={`chip !text-[11.5px] font-mono ${safeCursor === i + 1 ? 'chip-active' : ''}`}>{i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}{san}</button>)}
                </div>
              </div>
              <p className="hint mt-2">Board is free-play for both sides: move either colour to test ideas. The explorer and opening labels follow the position shown on the board. Use “Replay main line” to return to the selected opening.</p>
            </div>

            {/* Explorer */}
            <aside className="panel overflow-hidden min-w-0 w-full max-w-[700px] mx-auto lg:mx-0">
              <div className="panel-head !py-3.5">
                <div className="panel-title flex items-center gap-2"><BarChart3 size={15} /> Masters explorer</div>
                <span className="badge">Lichess · live</span>
              </div>
              <div className="p-3.5">
                {explorer.status === 'loading' && <div className="text-[12.5px] text-muted py-3 flex items-center gap-2"><RefreshCw size={13} className="animate-spin" /> Loading master statistics for this position…</div>}
                {explorer.status === 'error' && (
                  <Notice tone="warn" icon={<Info size={15} />} action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setRefreshTick((t) => t + 1)}><RefreshCw size={13} /> Retry</button>}>Live master data is unavailable ({explorer.message}). The local book below still works.</Notice>
                )}
                {explorer.status === 'ok' && data && (
                  total === 0 ? (
                    <div className="rounded-xl bg-surface2 border border-line px-3.5 py-3 text-[12.5px] text-muted leading-relaxed">No master games in the Lichess database reached this exact position{data.opening?.name ? ` (${data.opening.name})` : ''}. Explore a nearby position or use the local book below.</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-[11.5px] font-bold text-muted mb-1.5"><span>White {pct(data.white).toFixed(0)}%</span><span>Draw {pct(data.draws).toFixed(0)}%</span><span>Black {pct(data.black).toFixed(0)}%</span></div>
                      <div className="h-2.5 rounded-full overflow-hidden flex bg-surface2">
                        <div style={{ width: `${pct(data.white)}%`, background: '#e8ebe5' }} />
                        <div style={{ width: `${pct(data.draws)}%`, background: '#8b938d' }} />
                        <div style={{ width: `${pct(data.black)}%`, background: '#2a332e' }} />
                      </div>
                      <div className="text-[11.5px] text-muted mt-1.5">{total.toLocaleString()} master game{total === 1 ? '' : 's'}{data.opening?.name ? ` · ${data.opening.eco ? data.opening.eco + ' ' : ''}${data.opening.name}` : ''}</div>
                    </>
                  )
                )}
                {explorer.status === 'ok' && explorerMoves.length > 0 && (
                  <div className="mt-3.5">
                    <div className="label">Most played moves</div>
                    <div className="flex flex-col gap-1.5">
                      {explorerMoves.map((m) => {
                        const t = m.white + m.draws + m.black;
                        return (
                          <button key={m.uci} type="button" onClick={() => playUci(m.uci)} className="w-full text-left rounded-xl border border-line bg-surface px-3 py-2.5 hover:border-linestrong hover:bg-surface2 transition-colors group">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-extrabold text-[13px]">{m.san}</span>
                              <span className="text-[11px] text-muted">{t.toLocaleString()} game{t === 1 ? '' : 's'}{m.averageRating ? ` · avg ${Math.round(m.averageRating)}` : ''}</span>
                              <ArrowRight size={13} className="text-muted opacity-0 group-hover:opacity-100 flex-none" />
                            </div>
                            <div className="mt-1.5 h-1.5 rounded-full overflow-hidden flex bg-surface2">
                              <div style={{ width: `${t ? (m.white / t) * 100 : 0}%`, background: '#e8ebe5' }} />
                              <div style={{ width: `${t ? (m.draws / t) * 100 : 0}%`, background: '#8b938d' }} />
                              <div style={{ width: `${t ? (m.black / t) * 100 : 0}%`, background: '#2a332e' }} />
                            </div>
                            {t > 0 && <div className="flex justify-between text-[10.5px] text-muted mt-1 font-semibold"><span>{((m.white / t) * 100).toFixed(0)}%</span><span>{((m.draws / t) * 100).toFixed(0)}%</span><span>{((m.black / t) * 100).toFixed(0)}%</span></div>}
                          </button>
                        );
                      })}
                    </div>
                    <p className="hint mt-2">Click any move to play it on the board. Statistics are real counts from the public Lichess masters database (games by titled players rated 2200+).</p>
                  </div>
                )}
                {explorer.status === 'ok' && data?.topGames && data.topGames.length > 0 && (
                  <div className="mt-4">
                    <div className="label">Top master games from here</div>
                    <div className="flex flex-col gap-1.5">
                      {data.topGames.map((g) => (
                        <a key={g.id} href={`https://lichess.org/${g.id}`} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-surface px-3 py-2 flex items-center gap-2.5 hover:border-linestrong transition-colors">
                          <div className="min-w-0 flex-1"><div className="text-[12px] font-bold truncate">{g.white.name} <span className="text-muted font-semibold">({g.white.rating ?? '—'})</span></div><div className="text-[12px] font-bold truncate">{g.black.name} <span className="text-muted font-semibold">({g.black.rating ?? '—'})</span></div></div>
                          <div className="text-right flex-none"><div className="text-[11px] font-mono font-bold">{g.winner === 'white' ? '1–0' : g.winner === 'black' ? '0–1' : '½–½'}</div><div className="text-[10.5px] text-muted">{g.year ?? ''}</div></div>
                          <ExternalLink size={12} className="text-muted flex-none" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 pt-3.5 border-t border-line">
                  <div className="label">Local book continuations <span className="normal-case font-semibold">(wzChess opening library, not statistics)</span></div>
                  {bookMoves.length === 0 ? (
                    <div className="text-[12.5px] text-muted leading-relaxed">The position is outside the 43-line wzChess book. Use the masters explorer or the Analysis Board for deeper exploration.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {bookMoves.map((b) => (
                        <button key={b.san} type="button" onClick={() => playSan(b.san)} className="chip !text-[12px] font-mono" title={b.openings.join(', ')}>{b.san} <span className="opacity-60 font-sans">{b.openings.length}</span></button>
                      ))}
                    </div>
                  )}
                  <p className="hint mt-2">These moves appear in {bookMoves.length ? 'the local opening library' : 'no local lines'} for this position. The number counts library lines — it is not a game count.</p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

function GraduationCapIcon() {
  return <BookOpen size={14} />;
}

/* ------------------------------ Opening Trainer ------------------------------ */

function emptyProgress() {
  return { correct: 0, wrong: 0, lastPracticedAt: null as string | null };
}

export function OpeningTrainerPage() {
  const { user } = useAuth();
  const db = useDB();
  const [params] = useSearchParams();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newname, setNewname] = useState('');
  const [newside, setNewside] = useState<'white' | 'black'>('white');
  const [newLines, setNewLines] = useState<string[]>(['italian', 'scotch', 'vienna']);
  const [manageLines, setManageLines] = useState<string[]>([]);
  const [lineQuery, setLineQuery] = useState('');
  const [quizId, setQuizId] = useState<string | null>(null);
  const [fen, setFen] = useState(START_FEN);
  const [step, setStep] = useState(0);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const reps = user ? db.repertoires.filter((r) => r.userId === user.id) : [];
  const active: Repertoire | null = reps.find((r) => r.id === activeId) ?? reps[0] ?? null;

  useEffect(() => {
    if (activeId && !reps.some((r) => r.id === activeId)) { setActiveId(null); setQuizId(null); }
  }, [reps, activeId]);

  // Optional ?opening=id deep link: if the active repertoire contains it, start training that line once.
  const deepLinkRef = useRef(false);
  useEffect(() => {
    if (deepLinkRef.current || !active) return;
    const wanted = params.get('opening');
    if (wanted && active.openingIds.includes(wanted)) {
      deepLinkRef.current = true;
      startLine(wanted);
    }
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return null;

  const activeProgress = active?.progress ?? {};
  const totalCorrect = Object.values(activeProgress).reduce((s, p) => s + p.correct, 0);
  const totalWrong = Object.values(activeProgress).reduce((s, p) => s + p.wrong, 0);
  const accuracy = totalCorrect + totalWrong > 0 ? (totalCorrect / (totalCorrect + totalWrong)) * 100 : null;
  const quizOpening = quizId ? OPENING_BY_ID[quizId] : null;
  const quizProgress = quizId ? activeProgress[quizId] ?? emptyProgress() : emptyProgress();

  // Review order: never practised first, then least recently practised, then lowest accuracy.
  function reviewOrder(rep: Repertoire): string[] {
    const ids = rep.openingIds.filter((id) => OPENING_BY_ID[id]);
    return [...ids].sort((a, b) => {
      const pa = rep.progress[a] ?? emptyProgress();
      const pb = rep.progress[b] ?? emptyProgress();
      const ta = pa.lastPracticedAt ? new Date(pa.lastPracticedAt).getTime() : 0;
      const tb = pb.lastPracticedAt ? new Date(pb.lastPracticedAt).getTime() : 0;
      if (ta !== tb) return ta - tb;
      const accA = pa.correct + pa.wrong > 0 ? pa.correct / (pa.correct + pa.wrong) : -1;
      const accB = pb.correct + pb.wrong > 0 ? pb.correct / (pb.correct + pb.wrong) : -1;
      return accA - accB;
    });
  }

  function updateProgress(repId: string, openingId: string, field: 'correct' | 'wrong') {
    mutateDB((draft) => {
      const rep = draft.repertoires.find((r) => r.id === repId && r.userId === user!.id);
      if (!rep) return;
      const cur = rep.progress[openingId] ?? { correct: 0, wrong: 0, lastPracticedAt: null };
      cur[field] += 1;
      cur.lastPracticedAt = new Date().toISOString();
      rep.progress[openingId] = cur;
    });
  }

  function startLine(openingId: string) {
    const o = OPENING_BY_ID[openingId];
    if (!o || !active) return;
    const userSide = active.side;
    setQuizId(openingId); setSolved(false); setShowHint(false);
    setNoteDraft(active.notes?.[openingId] ?? '');
    const c = new Chess();
    let i = 0;
    let autoSans: string[] = [];
    // Auto-play opponent moves from the start until it is the user's turn.
    while (i < o.moves.length && ((i % 2 === 0) !== (userSide === 'white'))) {
      try { const m = c.move(o.moves[i]); if (!m) break; autoSans.push(m.san); } catch { break; }
      i += 1;
    }
    setFen(c.fen()); setStep(i); setLineHintSans(autoSans);
    const first = o.moves[i];
    setFeedback({ tone: 'info', text: i === 0 ? `You play ${userSide === 'white' ? 'White' : 'Black'}. Play the moves of the ${o.name} from the start.` : `Opponent played ${autoSans.join(' ')}. Your turn: find the ${o.name} move for ${userSide === 'white' ? 'White' : 'Black'}.` });
    if (i >= o.moves.length) finishLine(o);
  }
  const [hintSans, setLineHintSans] = useState<string[]>([]);

  function finishLine(o: Opening) {
    setSolved(true);
    setFeedback({ tone: 'ok', text: `Line complete! You played the ${o.name} correctly.${o.ideas[0] ? ` Remember the idea: ${o.ideas[0]}` : ''}` });
  }

  function handleMove(from: string, to: string, promotion?: string): boolean {
    if (!active || !quizOpening || solved) return false;
    const userSide = active.side;
    if ((step % 2 === 0) !== (userSide === 'white')) return false;
    const expected = quizOpening.moves[step];
    const c = new Chess(fen);
    let m;
    try { m = c.move({ from, to, promotion }); } catch { m = null; }
    if (!m) return false;
    if (m.san !== expected) {
      setFeedback({ tone: 'bad', text: `Not quite — ${m.san} is not the move in the ${quizOpening.name} line. Try again, or use “Show hint” for the next move.` });
      updateProgress(active.id, quizOpening.id, 'wrong');
      setShowHint(false);
      return true;
    }
    updateProgress(active.id, quizOpening.id, 'correct');
    let i = step + 1;
    const auto: string[] = [];
    // Opponent replies immediately.
    while (i < quizOpening.moves.length && ((i % 2 === 0) !== (userSide === 'white'))) {
      try { const reply = c.move(quizOpening.moves[i]); if (!reply) break; auto.push(reply.san); } catch { break; }
      i += 1;
    }
    setFen(c.fen()); setStep(i); setShowHint(false);
    setLineHintSans((prev) => [...prev, m.san, ...auto]);
    if (i >= quizOpening.moves.length) {
      finishLine(quizOpening);
    } else {
      setFeedback({ tone: 'ok', text: `Correct — ${m.san}.${auto.length ? ` Opponent replied ${auto.join(' ')}.` : ''} Your move: find the next ${userSide === 'white' ? 'White' : 'Black'} move.` });
    }
    return true;
  }

  function showAnswer() {
    if (!active || !quizOpening || solved) return;
    const userSide = active.side;
    if ((step % 2 === 0) !== (userSide === 'white')) return;
    const expected = quizOpening.moves[step];
    const c = new Chess(fen);
    let m;
    try { m = c.move(expected); } catch { m = null; }
    if (!m) return;
    updateProgress(active.id, quizOpening.id, 'wrong');
    let i = step + 1;
    const auto: string[] = [];
    while (i < quizOpening.moves.length && ((i % 2 === 0) !== (userSide === 'white'))) {
      try { const reply = c.move(quizOpening.moves[i]); if (!reply) break; auto.push(reply.san); } catch { break; }
      i += 1;
    }
    setFen(c.fen()); setStep(i); setShowHint(false);
    setLineHintSans((prev) => [...prev, m!.san, ...auto]);
    if (i >= quizOpening.moves.length) finishLine(quizOpening);
    else setFeedback({ tone: 'bad', text: `The book move was ${m.san}${auto.length ? `, then ${auto.join(' ')}` : ''}. Counted as a miss — try the rest of the line yourself.` });
  }

  function nextLine() {
    if (!active) return;
    const order = reviewOrder(active);
    const idx = quizId ? order.indexOf(quizId) : -1;
    const next = order[(idx + 1) % order.length];
    if (next && next !== quizId) startLine(next);
    else if (next) startLine(next);
  }

  function createRep(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !newname.trim()) return;
    const rep: Repertoire = { id: uid('rep'), userId: user.id, name: newname.trim().slice(0, 40), side: newside, openingIds: newLines.filter((id) => OPENING_BY_ID[id]), notes: {}, progress: {}, createdAt: new Date().toISOString() };
    mutateDB((draft) => { draft.repertoires.unshift(rep); });
    setActiveId(rep.id); setQuizId(null); setCreateOpen(false); setNewname('');
    setNotice(`Repertoire “${rep.name}” created with ${rep.openingIds.length} line${rep.openingIds.length === 1 ? '' : 's'}.`);
  }

  function openManage() {
    if (!active) return;
    setManageLines([...active.openingIds]); setLineQuery(''); setManageOpen(true);
  }

  function saveManage(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    mutateDB((draft) => {
      const rep = draft.repertoires.find((r) => r.id === active.id && r.userId === user!.id);
      if (rep) rep.openingIds = manageLines.filter((id) => OPENING_BY_ID[id]);
    });
    if (quizId && !manageLines.includes(quizId)) setQuizId(null);
    setManageOpen(false); setNotice('Repertoire lines updated.');
  }

  function deleteRep() {
    if (!active) return;
    mutateDB((draft) => { draft.repertoires = draft.repertoires.filter((r) => !(r.id === active.id && r.userId === user!.id)); });
    setDeleteOpen(false); setQuizId(null); setActiveId(null); setNotice('Repertoire deleted. Game history and lessons were not affected.');
  }

  function saveNote() {
    if (!active || !quizId) return;
    mutateDB((draft) => {
      const rep = draft.repertoires.find((r) => r.id === active.id && r.userId === user!.id);
      if (rep) { rep.notes = { ...(rep.notes ?? {}), [quizId]: noteDraft.trim().slice(0, 500) }; }
    });
    setNotice('Note saved to this line.');
  }

  const order = active ? reviewOrder(active) : [];
  const nextUp = order[0] ?? null;
  const linesForManage = OPENINGS.filter((o) => {
    const q = lineQuery.trim().toLowerCase();
    const sideOk = !active ? true : (o.side === 'both' || o.side === active.side);
    if (!sideOk) return false;
    if (!q) return true;
    return `${o.name} ${o.eco} ${o.family} ${o.moves.join(' ')}`.toLowerCase().includes(q);
  });
  const linesForCreate = OPENINGS.filter((o) => {
    const q = lineQuery.trim().toLowerCase();
    const sideOk = o.side === 'both' || o.side === newside;
    if (!sideOk) return false;
    if (!q) return true;
    return `${o.name} ${o.eco} ${o.family} ${o.moves.join(' ')}`.toLowerCase().includes(q);
  });

  let hintArrow: { from: string; to: string } | null = null;
  if (showHint && active && quizOpening && !solved && (step % 2 === 0) === (active.side === 'white')) {
    try { const m = new Chess(fen).move(quizOpening.moves[step]); if (m) hintArrow = { from: m.from, to: m.to }; } catch { hintArrow = null; }
  }
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const isUsersTurn = Boolean(active && quizOpening && !solved && turn === (active.side === 'white' ? 'w' : 'b'));
  const quizLen = quizOpening?.moves.length ?? 0;

  return (
    <div className="page">
      <PageHeader eyebrow="Opening Trainer" title="Build a repertoire you remember." subtitle="Create a White or Black repertoire from 43 model openings, then rehearse each line move by move. Correct moves build your score; mistakes send the line to the front of the review queue." />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      {reps.length === 0 ? (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
          <div className="card card-pad">
            <div className="flex items-start gap-3.5"><span className="w-12 h-12 rounded-2xl bg-brandsoft text-brandink grid place-items-center flex-none"><BookOpen size={23} /></span><div><h2 className="text-[19px] font-extrabold tracking-tight">Create your first repertoire</h2><p className="text-[13px] text-muted mt-1 leading-relaxed">Choose the colour you want to train and pick the lines you want to play. A small repertoire of 4–6 lines that you know deeply beats a long list you half-remember. You can add or remove lines at any time.</p></div></div>
            <button type="button" className="btn btn-primary btn-lg mt-5" onClick={() => { setNewside('white'); setNewLines(['italian', 'scotch', 'vienna']); setLineQuery(''); setCreateOpen(true); }}><Plus size={16} /> New repertoire</button>
          </div>
          <div className="card card-pad"><div className="section-title mb-2.5">How training works</div><ul className="flex flex-col gap-2.5 text-[12.5px] text-inksoft">{['You play your colour; the coach plays the opponent’s moves automatically.', 'Play each move from memory before using the hint.', 'A wrong move or “Show answer” counts as a miss and is saved to the line’s record.', 'Lines you have never practised — or practised longest ago — come first in the review queue.'].map((t) => <li key={t} className="flex items-start gap-2"><Check size={14} className="text-brand flex-none mt-0.5" /> {t}</li>)}</ul></div>
        </div>
      ) : (
        <div className="grid xl:grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
          {/* Sidebar */}
          <aside className="flex flex-col gap-3.5 min-w-0">
            <div className="panel overflow-hidden">
              <div className="panel-head !py-3.5"><div className="panel-title">My repertoires</div><button type="button" className="btn btn-primary btn-sm" onClick={() => { setNewside('white'); setNewLines([]); setLineQuery(''); setCreateOpen(true); }}><Plus size={13} /> New</button></div>
              <div className="p-2.5 flex flex-col gap-1.5">
                {reps.map((r) => {
                  const correct = Object.values(r.progress).reduce((s, p) => s + p.correct, 0);
                  const wrong = Object.values(r.progress).reduce((s, p) => s + p.wrong, 0);
                  return (
                    <button key={r.id} type="button" onClick={() => { setActiveId(r.id); setQuizId(null); }} className={`text-left rounded-xl border px-3.5 py-3 transition-colors ${active?.id === r.id ? 'border-brand/50 bg-brandsoft/50' : 'border-line bg-surface hover:bg-surface2'}`}>
                      <div className="flex items-center justify-between gap-2"><span className="font-extrabold text-[13.5px] truncate flex-1">{r.name}</span><span className="badge capitalize">{r.side}</span></div>
                      <div className="text-[11.5px] text-muted mt-1">{r.openingIds.length} line{r.openingIds.length === 1 ? '' : 's'} · {correct} correct · {wrong} missed</div>
                    </button>
                  );
                })}
              </div>
            </div>
            {active && (
              <div className="card card-pad">
                <div className="section-title mb-2">Repertoire stats</div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div><div className="font-mono font-extrabold text-[18px]">{totalCorrect}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider">Correct</div></div>
                  <div><div className="font-mono font-extrabold text-[18px] text-danger">{totalWrong}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider">Missed</div></div>
                  <div><div className="font-mono font-extrabold text-[18px]">{accuracy === null ? '—' : `${accuracy.toFixed(0)}%`}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider">Accuracy</div></div>
                </div>
                <div className="flex flex-wrap gap-1.5"><button type="button" className="btn btn-secondary btn-sm" onClick={openManage}><BookOpen size={13} /> Manage lines</button><button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => setDeleteOpen(true)}><Trash2 size={13} /> Delete</button></div>
              </div>
            )}
            {active && (
              <div className="panel overflow-hidden">
                <div className="panel-head !py-3.5"><div className="panel-title">Lines & review queue</div><span className="badge">{active.openingIds.length}</span></div>
                <div className="max-h-[420px] overflow-y-auto p-2 flex flex-col gap-1.5">
                  {order.map((id, i) => {
                    const o = OPENING_BY_ID[id];
                    const p = activeProgress[id] ?? emptyProgress();
                    const acc = p.correct + p.wrong > 0 ? (p.correct / (p.correct + p.wrong)) * 100 : null;
                    return (
                      <button key={id} type="button" onClick={() => startLine(id)} className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${quizId === id ? 'border-brand/50 bg-brandsoft/50' : 'border-line bg-surface hover:bg-surface2'}`}>
                        <div className="flex items-center gap-2"><span className="font-mono text-[10.5px] font-extrabold text-muted">{o.eco}</span><span className="font-bold text-[12.5px] truncate flex-1">{o.name}</span>{i === 0 && nextUp === id && <span className="badge badge-brand !text-[10px]">Next up</span>}</div>
                        <div className="text-[11px] text-muted mt-0.5 truncate">{o.moves.map((m, idx) => (idx % 2 === 0 ? `${idx / 2 + 1}.${m}` : m)).join(' ')}</div>
                        <div className="text-[10.5px] text-muted mt-0.5">{p.correct + p.wrong === 0 ? 'Not practised yet' : `${p.correct} correct · ${p.wrong} missed${acc !== null ? ` · ${acc.toFixed(0)}%` : ''}${p.lastPracticedAt ? ` · last ${new Date(p.lastPracticedAt).toLocaleDateString()}` : ''}`}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>

          {/* Main trainer */}
          <div className="min-w-0 w-full max-w-[900px] xl:mx-0">
            {!active ? null : !quizOpening ? (
              <div className="card card-pad">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><div className="text-[10.5px] font-extrabold uppercase tracking-wider text-brandink">Repertoire · {active.side === 'white' ? 'White' : 'Black'}</div><h2 className="font-display text-[26px] font-semibold leading-tight tracking-tight mt-1">{active.name}</h2><p className="text-[13px] text-muted mt-1.5 max-w-[62ch] leading-relaxed">Pick a line to train. The next line in your review queue is marked “Next up”. You play {active.side === 'white' ? 'White' : 'Black'}; the opponent’s replies are played for you.</p></div>
                  <button type="button" className="btn btn-primary" onClick={() => nextUp && startLine(nextUp)} disabled={!nextUp}><Lightbulb size={15} /> Train next line{nextUp ? `: ${OPENING_BY_ID[nextUp].name}` : ''}</button>
                </div>
                {!nextUp && <Notice tone="info" icon={<Info size={16} />}>This repertoire has no lines yet. Press “Manage lines” to add openings for {active.side === 'white' ? 'White' : 'Black'}.</Notice>}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-5">
                  {order.map((id, i) => {
                    const o = OPENING_BY_ID[id];
                    const p = activeProgress[id] ?? emptyProgress();
                    const totalDone = p.correct + p.wrong;
                    return (
                      <button key={id} type="button" onClick={() => startLine(id)} className="text-left card card-pad hover:border-linestrong transition-colors flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2"><span className="badge font-mono">{o.eco}</span>{i === 0 ? <span className="badge badge-brand">Next up</span> : totalDone > 0 && p.correct === 0 ? <span className="badge badge-gold">Needs work</span> : null}</div>
                        <div className="font-extrabold text-[14.5px] leading-snug">{o.name}</div>
                        <div className="text-[11.5px] text-muted font-mono truncate">{o.moves.map((m, idx) => (idx % 2 === 0 ? `${idx / 2 + 1}.${m}` : m)).join(' ')}</div>
                        <div className="mt-auto pt-1.5"><ProgressBar value={totalDone > 0 ? (p.correct / totalDone) * 100 : 0} /><div className="text-[11px] text-muted mt-1.5">{totalDone === 0 ? 'Not practised yet' : `${p.correct} correct · ${p.wrong} missed`}</div></div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="card p-4 mb-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-brandink">Training · {active.name} · you play {active.side === 'white' ? 'White' : 'Black'}</div>
                      <div className="font-extrabold text-[17px] tracking-tight mt-0.5 flex flex-wrap items-center gap-2">{quizOpening.name} <span className="badge font-mono">{quizOpening.eco}</span></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div><div className="font-mono text-[18px] font-extrabold leading-none">{Math.min(step, quizLen)}<span className="text-muted">/{quizLen}</span></div><div className="text-[10px] text-muted font-bold uppercase tracking-wider mt-1">Moves</div></div>
                      <div><div className="font-mono text-[18px] font-extrabold leading-none text-brandink">{quizProgress.correct}</div><div className="text-[10px] text-muted font-bold uppercase tracking-wider mt-1">Correct</div></div>
                      <div><div className="font-mono text-[18px] font-extrabold leading-none text-danger">{quizProgress.wrong}</div><div className="text-[10px] text-muted font-bold uppercase tracking-wider mt-1">Missed</div></div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => startLine(quizId!)}><RotateCcw size={13} /> Restart line</button>
                    </div>
                  </div>
                  <div className="mt-3"><ProgressBar value={(Math.min(step, quizLen) / Math.max(1, quizLen)) * 100} color={solved ? 'var(--brand)' : 'var(--info)'} /></div>
                </div>
                <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
                  <div className="min-w-0 w-full max-w-[680px] mx-auto lg:mx-0">
                    <ChessBoard fen={fen} orientation={active.side === 'black' ? 'black' : 'white'} onMove={isUsersTurn ? handleMove : undefined} movableColor={isUsersTurn ? (active.side === 'white' ? 'w' : 'b') : 'none'} lastMove={null} arrows={hintArrow ? [{ from: hintArrow.from, to: hintArrow.to, color: '#e0a526' }] : []} autoQueen={false} showCoordinates={prefsShow(db, user.id)} showLegalMoves={prefsLegal(db, user.id)} pieceSet={prefsPiece(db, user.id)} boardTheme={prefsBoard(db, user.id)} animate />
                    <div className="mt-2.5 text-[12px] text-muted flex items-start gap-2"><Info size={14} className="flex-none mt-0.5" /><span>{solved ? 'Line complete. Restart it, pick another line from the left, or write yourself a note.' : isUsersTurn ? `Your turn. Play the ${quizOpening.name} move for ${active.side === 'white' ? 'White' : 'Black'} from memory.` : 'Opponent is moving…'}</span></div>
                  </div>
                  <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[680px] mx-auto lg:mx-0">
                    {feedback && (
                      <div className={`rounded-2xl border px-3.5 py-3 text-[13px] leading-relaxed ${feedback.tone === 'ok' ? 'border-brand/50 bg-brandsoft text-brandink' : feedback.tone === 'bad' ? 'border-danger/40 bg-danger/10 text-ink' : 'border-line bg-surface2 text-inksoft'}`}>
                        {feedback.tone === 'ok' && <Check size={14} className="inline mr-1.5" />}{feedback.tone === 'bad' && <X size={14} className="inline mr-1.5" />}{feedback.text}
                      </div>
                    )}
                    {!solved ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHint(true)} disabled={!isUsersTurn || showHint}><Lightbulb size={13} /> {showHint ? 'Hint arrow shown' : 'Show hint'}</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={showAnswer} disabled={!isUsersTurn}>Show answer (counts as miss)</button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="btn btn-primary" onClick={nextLine} disabled={active.openingIds.length < 2}>Next line in queue <ArrowRight size={14} /></button>
                        <button type="button" className="btn btn-secondary" onClick={() => startLine(quizId!)}><RotateCcw size={14} /> Repeat this line</button>
                      </div>
                    )}
                    {hintSans.length > 0 && (
                      <div><div className="label">Line so far</div><div className="flex flex-wrap gap-1.5">{hintSans.map((san, i) => <span key={i} className="badge font-mono">{i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}{san}</span>)}</div></div>
                    )}
                    {quizOpening.ideas.length > 0 && (
                      <div><div className="label">Ideas to remember</div><ul className="flex flex-col gap-1.5 text-[12.5px] text-inksoft">{quizOpening.ideas.map((idea, i) => <li key={i} className="flex items-start gap-2"><Check size={14} className="text-brand flex-none mt-0.5" /> {idea}</li>)}</ul></div>
                    )}
                    <Field label="My note for this line" hint="Saved to this repertoire. Use it for your own plans or move-order reminders.">
                      <textarea className="textarea !min-h-[80px] !text-[13px]" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} maxLength={500} placeholder="e.g. After …a6, play Ba4 and castle quickly." />
                    </Field>
                    <button type="button" className="btn btn-secondary btn-sm self-start" onClick={saveNote}><Check size={13} /> Save note</button>
                    <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[11.5px] text-muted leading-relaxed"><b className="text-ink">Review scheduling:</b> lines never practised come first, then the line practised longest ago, then the lowest accuracy. Every correct move or miss updates the record immediately.</div>
                  </aside>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create repertoire modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New repertoire" size="lg">
        <form onSubmit={createRep} className="flex flex-col gap-4">
          <div className="grid sm:grid-cols-[minmax(0,1fr)_220px] gap-3">
            <Field label="Repertoire name"><input className="input" value={newname} onChange={(e) => setNewname(e.target.value)} maxLength={40} placeholder="e.g. White main repertoire" required autoFocus /></Field>
            <Field label="I want to play"><Segmented value={newside} onChange={(v) => { setNewside(v); setNewLines([]); setLineQuery(''); }} options={[{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }]} /></Field>
          </div>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2"><div className="label !mb-0">Choose lines <span className="normal-case font-semibold">({newLines.length} selected)</span></div><div className="relative w-[240px] max-w-full"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !py-1.5 !text-[12px] pl-8" value={lineQuery} onChange={(e) => setLineQuery(e.target.value)} placeholder="Filter openings…" /></div></div>
            <div className="max-h-[300px] overflow-y-auto rounded-xl border border-line divide-y divide-[var(--line)]">
              {linesForCreate.length === 0 && <div className="px-3.5 py-4 text-[12.5px] text-muted">No openings match this filter.</div>}
              {linesForCreate.map((o) => {
                const checked = newLines.includes(o.id);
                return (
                  <label key={o.id} className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-surface2 transition-colors">
                    <input type="checkbox" checked={checked} onChange={(e) => setNewLines((cur) => e.target.checked ? [...cur, o.id] : cur.filter((x) => x !== o.id))} className="accent-[var(--brand)] w-4 h-4 flex-none" />
                    <span className="badge font-mono flex-none">{o.eco}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold truncate">{o.name}</span><span className="block text-[11px] text-muted truncate">{o.family} · {o.side === 'both' ? 'both sides' : o.side} · {o.level}</span></span>
                    <span className="text-[11px] font-mono text-muted flex-none">{o.moves.length} plies</span>
                  </label>
                );
              })}
            </div>
            <p className="hint mt-2">Add at least one line. You can change the list later with “Manage lines”.</p>
          </div>
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={!newname.trim() || newLines.length === 0}><Plus size={15} /> Create repertoire</button></div>
        </form>
      </Modal>

      {/* Manage lines modal */}
      <Modal open={manageOpen} onClose={() => setManageOpen(false)} title={active ? `Manage lines — ${active.name}` : 'Manage lines'} size="lg">
        <form onSubmit={saveManage} className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12.5px] text-muted"><b className="text-ink">{manageLines.length}</b> line{manageLines.length === 1 ? '' : 's'} selected for {active?.side === 'black' ? 'Black' : 'White'}. Progress for removed lines is kept if you add them again.</div>
            <div className="relative w-[230px] max-w-full"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !py-1.5 !text-[12px] pl-8" value={lineQuery} onChange={(e) => setLineQuery(e.target.value)} placeholder="Filter openings…" /></div>
          </div>
          <div className="max-h-[380px] overflow-y-auto rounded-xl border border-line divide-y divide-[var(--line)]">
            {linesForManage.length === 0 && <div className="px-3.5 py-4 text-[12.5px] text-muted">No openings for this colour match the filter.</div>}
            {linesForManage.map((o) => {
              const checked = manageLines.includes(o.id);
              return (
                <label key={o.id} className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-surface2 transition-colors">
                  <input type="checkbox" checked={checked} onChange={(e) => setManageLines((cur) => e.target.checked ? [...cur, o.id] : cur.filter((x) => x !== o.id))} className="accent-[var(--brand)] w-4 h-4 flex-none" />
                  <span className="badge font-mono flex-none">{o.eco}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold truncate">{o.name}</span><span className="block text-[11px] text-muted truncate">{o.family} · {o.side === 'both' ? 'both sides' : o.side} · {o.level}</span></span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setManageOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary"><Check size={15} /> Save lines</button></div>
        </form>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete this repertoire?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={deleteRep}><Trash2 size={14} /> Delete repertoire</button></>}>
        <p className="text-[14px] text-inksoft">“{active?.name}” and its practice record and notes will be deleted. Your games, lessons and highlights are not affected.</p>
      </Modal>
    </div>
  );
}

// Preference helpers with safe defaults (kept outside components for clarity).
function prefsShow(db: ReturnType<typeof useDB>, userId: string) { return db.preferences[userId]?.showCoordinates ?? true; }
function prefsLegal(db: ReturnType<typeof useDB>, userId: string) { return db.preferences[userId]?.showLegalMoves ?? true; }
function prefsPiece(db: ReturnType<typeof useDB>, userId: string) { return db.preferences[userId]?.pieceSet ?? 'cburnett'; }
function prefsBoard(db: ReturnType<typeof useDB>, userId: string) { return db.preferences[userId]?.boardTheme ?? 'wz-green'; }
