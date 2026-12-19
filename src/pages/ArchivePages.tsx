import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowRight, BarChart3, Bookmark, BookmarkCheck, Check, ChevronRight, Clock3, Copy, Download, Eye, FolderPlus, Info, Lightbulb,
  Play, RefreshCw, RotateCcw, Search, Share2, Sparkles, Swords, Target, Trash2, Trophy, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { useStockfish } from '../lib/useEngine';
import { lineWhiteScore, type StockfishEngine } from '../lib/engine';
import type { Color, GameRecord, GameSource, Highlight, Mistake } from '../types';
import {
  copyText, downloadText, formatDate, formatDuration, timeAgo,
} from '../lib/chess';
import {
  DEFAULT_GAME_FILTER, allUserGames, filterGames, getUserGames, reviewInsights, summarizeGames, terminationLabel,
  type GameFilter,
} from '../lib/stats';
import { deleteGameRecord, updateHighlight, deleteHighlight, createCollection, deleteCollection, recordMistakeAttempt } from '../lib/services';
import ChessBoard from '../components/Board';
import { Avatar, ClassBadge, EmptyState, Field, Modal, Notice, PageHeader, ResultPill, SectionHeader, Segmented, Spinner, StatCard, Toggle } from '../components/ui';

const SOURCE_LABEL: Record<GameSource, string> = {
  computer: 'Computer', bot: 'Bot Arena', local: 'Local board', 'online-room': 'Private room', online: 'Online', variant: 'Variant', tournament: 'Tournament',
};

function accuracyColor(a: number | null): string {
  if (a === null) return 'var(--muted)';
  if (a >= 90) return 'var(--info)';
  if (a >= 80) return 'var(--brand)';
  if (a >= 70) return 'var(--gold)';
  return 'var(--danger)';
}

/* ------------------------------ Review index ------------------------------ */

export function ReviewIndexPage() {
  const { user } = useAuth();
  const db = useDB();
  if (!user) return null;
  const games = getUserGames(db, user.id);
  const reviewed = games.filter((g) => db.reviews[g.id]);
  const pending = games.filter((g) => !db.reviews[g.id]);
  const avgAcc = reviewed.length ? reviewed.reduce((s, g) => s + (g.accuracy ?? 0), 0) / reviewed.length : null;
  const highlights = db.highlights.filter((h) => h.userId === user.id).length;

  return (
    <div className="page">
      <PageHeader eyebrow="Game Review" title="Every move, explained." subtitle="Unlimited, free game review for every standard game you play. Real Stockfish 19 analysis, move classifications, accuracy, best lines and an evaluation graph." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <StatCard label="Games ready to review" value={pending.length} sub="New games since your last review" icon={<Search size={17} />} accent="var(--brand)" />
        <StatCard label="Reviewed games" value={reviewed.length} sub="Saved with full move analysis" icon={<BookmarkCheck size={17} />} accent="var(--info)" />
        <StatCard label="Average accuracy" value={avgAcc === null ? '—' : `${avgAcc.toFixed(1)}%`} sub="Across your reviewed games" icon={<BarChart3 size={17} />} accent="var(--gold)" />
        <StatCard label="Saved highlights" value={highlights} sub="Brilliant, great and best moves" icon={<Sparkles size={17} />} accent="var(--brand)" />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="flex flex-col gap-6">
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[17px] font-extrabold tracking-tight">Ready to review <span className="text-muted font-bold">({pending.length})</span></h2>
              {pending.length > 0 && <Link to={`/review/${pending[pending.length - 1].id}?auto=1`} className="btn btn-primary btn-sm"><Play size={13} /> Review oldest unanalysed</Link>}
            </div>
            {pending.length === 0 ? (
              <div className="card card-pad text-[13px] text-muted flex items-center gap-3"><Check size={17} className="text-brand flex-none" /> Every standard game in your archive has a full review. Play a new game to keep going.</div>
            ) : (
              <div className="card overflow-hidden divide-y divide-[var(--line)]">
                {pending.slice(0, 12).map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar name={g.opponentName} src={g.opponentAvatar} color={g.playerColor === 'w' ? '#2a332e' : '#3b463f'} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap"><span className="font-extrabold text-[13.5px] truncate">vs {g.opponentName}</span><ResultPill result={g.result} /><span className="badge">{SOURCE_LABEL[g.source]}</span></div>
                      <div className="text-[11.5px] text-muted mt-0.5 truncate">{g.openingName ?? 'Unknown opening'} · {formatDate(g.createdAt, true)} · {g.moves.length} moves</div>
                    </div>
                    <Link to={`/review/${g.id}?auto=1`} className="btn btn-primary btn-sm"><Search size={13} /> Review game — free</Link>
                    <Link to={`/analysis?game=${g.id}`} className="btn btn-secondary btn-sm">Analyse</Link>
                  </div>
                ))}
                {pending.length > 12 && <div className="px-4 py-2.5 text-[12px] text-muted">And {pending.length - 12} more in <Link to="/history" className="font-bold text-brandink underline">Game History</Link>.</div>}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-[17px] font-extrabold tracking-tight mb-3">Reviewed games <span className="text-muted font-bold">({reviewed.length})</span></h2>
            {reviewed.length === 0 ? (
              <div className="card card-pad"><EmptyState icon={<Search size={20} />} title="No reviewed games yet" text="Open any game above and press Review. The review runs on your device with the real Stockfish 19 engine and is saved instantly." action={games.length === 0 ? <Link to="/play/computer" className="btn btn-primary btn-sm">Play your first game</Link> : undefined} /></div>
            ) : (
              <div className="card overflow-hidden divide-y divide-[var(--line)]">
                {reviewed.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar name={g.opponentName} src={g.opponentAvatar} color={g.playerColor === 'w' ? '#2a332e' : '#3b463f'} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap"><span className="font-extrabold text-[13.5px] truncate">vs {g.opponentName}</span><ResultPill result={g.result} /><span className="badge">{SOURCE_LABEL[g.source]}</span></div>
                      <div className="text-[11.5px] text-muted mt-0.5 truncate">{g.openingName ?? 'Unknown opening'} · {terminationLabel(g.reason)} · {formatDate(g.createdAt, true)}</div>
                    </div>
                    <div className="text-right mr-1"><div className="font-mono font-extrabold text-[15px]" style={{ color: accuracyColor(g.accuracy) }}>{g.accuracy !== null ? `${g.accuracy.toFixed(1)}%` : '—'}</div><div className="text-[10.5px] text-muted font-bold uppercase tracking-wider">Your accuracy</div></div>
                    <Link to={`/review/${g.id}`} className="btn btn-secondary btn-sm">Open review <ChevronRight size={14} /></Link>
                    <Link to={`/analysis?game=${g.id}`} className="btn btn-ghost btn-sm">Analyse</Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card card-pad">
            <div className="section-title mb-3">What the review checks</div>
            <div className="flex flex-wrap gap-1.5">
              {['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder', 'missed-win', 'only-move', 'forced'].map((c) => <ClassBadge key={c} classification={c} size="sm" />)}
            </div>
            <p className="text-[12px] text-muted mt-3.5 leading-relaxed">Each move is compared with the engine’s best line. wzChess looks for sacrifices, only-moves, book theory and missed wins before it assigns a label. Every review is stored with an explanation, best line, accuracy and eval graph.</p>
          </div>
          <div className="card card-pad">
            <div className="section-title mb-2.5">Free, always</div>
            <ul className="flex flex-col gap-2 text-[12.5px] text-inksoft">
              {['Unlimited full game reviews', 'Brilliant and great move detection', 'Best-line explanations for every move', 'Eval graph and phase accuracy', 'Saved highlights and mistake practice', 'Self-analysis with the same engine'].map((t) => <li key={t} className="flex items-start gap-2"><Check size={14} className="text-brand flex-none mt-0.5" /> {t}</li>)}
            </ul>
          </div>
          <Notice tone="neutral" icon={<Info size={15} />}>Reviews run locally in your browser with Stockfish 19 Lite. A 40-move game can take 20–60 seconds. Keep this tab open until it finishes.</Notice>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ History ------------------------------ */

export function HistoryPage() {
  const { user } = useAuth();
  const db = useDB();
  const [filters, setFilters] = useState<GameFilter>({ ...DEFAULT_GAME_FILTER });
  const [deleteTarget, setDeleteTarget] = useState<GameRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  if (!user) return null;

  const all = allUserGames(db, user.id);
  const openings = Array.from(new Set(all.map((g) => g.openingName ?? 'Unknown'))).sort((a, b) => a.localeCompare(b));
  const games = filterGames(all, filters);
  const summary = summarizeGames(games);
  const activeFilters = Object.values(filters).filter((v) => v !== 'all').length;
  const hasVariants = all.some((g) => g.variant !== 'standard');

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);

  function set<K extends keyof GameFilter>(key: K, value: GameFilter[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function downloadGame(g: GameRecord) {
    const name = `wzchess-${g.opponentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${g.createdAt.slice(0, 10)}.pgn`;
    const pgn = g.pgn?.trim() ? g.pgn : `[Event "wzChess"]\n[Site "wzChess"]\n[Date "${g.createdAt.slice(0, 10).replace(/-/g, '.')}"]\n[White "${g.whiteName}"]\n[Black "${g.blackName}"]\n[Result "*"]\n\n*`;
    downloadText(name, pgn, 'application/x-chess-pgn');
    setNotice('PGN downloaded.');
  }

  function downloadAll() {
    if (!games.length) return;
    const pgn = games.map((g) => (g.pgn?.trim() ? g.pgn.trim() : `[Event "wzChess"]\n[White "${g.whiteName}"]\n[Black "${g.blackName}"]\n[Result "*"]\n\n*`)).join('\n\n');
    downloadText(`wzchess-archive-${games.length}-games.pgn`, pgn, 'application/x-chess-pgn');
    setNotice(`${games.length} games exported as PGN.`);
  }

  function shareGame(g: GameRecord) {
    const url = `${window.location.origin}/review/${g.id}`;
    copyText(url).then(() => setNotice('Review link copied. In local mode it opens only in this browser on this device.')).catch(() => setNotice('Could not copy the link.'));
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Game Archive" title="Your games, all in one place." subtitle="Every game you play on wzChess is saved here: computer, Bot Arena, local board, game review practice and private rooms. Filter, replay, analyse, share or export any game."
        actions={<button type="button" className="btn btn-secondary" onClick={downloadAll} disabled={!games.length}><Download size={15} /> Export shown as PGN</button>} />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="card p-4 mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 items-end">
          <Field label="Timeframe"><select className="select" value={filters.timeframe} onChange={(e) => set('timeframe', e.target.value as GameFilter['timeframe'])}><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></Field>
          <Field label="Result"><select className="select" value={filters.result} onChange={(e) => set('result', e.target.value as GameFilter['result'])}><option value="all">All results</option><option value="win">Wins</option><option value="draw">Draws</option><option value="loss">Losses</option></select></Field>
          <Field label="Time control"><select className="select" value={filters.category} onChange={(e) => set('category', e.target.value as GameFilter['category'])}><option value="all">All controls</option><option value="unlimited">Unlimited</option><option value="bullet">Bullet</option><option value="blitz">Blitz</option><option value="rapid">Rapid</option><option value="classical">Classical</option><option value="daily">Daily</option></select></Field>
          <Field label="Mode"><select className="select" value={filters.source} onChange={(e) => set('source', e.target.value as GameFilter['source'])}><option value="all">All modes</option><option value="online">Online & rooms</option><option value="bot">Bots & computer</option><option value="local">Local board</option></select></Field>
          <Field label="Colour"><select className="select" value={filters.color} onChange={(e) => set('color', e.target.value as GameFilter['color'])}><option value="all">Both colours</option><option value="w">As White</option><option value="b">As Black</option></select></Field>
          <Field label="Opening"><select className="select" value={filters.opening} onChange={(e) => set('opening', e.target.value)}><option value="all">All openings</option>{openings.map((o) => <option key={o} value={o}>{o}</option>)}</select></Field>
          <button type="button" className="btn btn-secondary" onClick={() => setFilters({ ...DEFAULT_GAME_FILTER })} disabled={!activeFilters}><RotateCcw size={14} /> Reset{activeFilters ? ` (${activeFilters})` : ''}</button>
        </div>
      </div>

      {all.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Swords size={22} />} title="No games in your archive yet" text="Play a game against the computer, a Bot Arena character, a friend on the local board or in a private room. Every finished game is saved here automatically." action={<><Link to="/play/computer" className="btn btn-primary btn-sm">Play Computer</Link><Link to="/play/bots" className="btn btn-secondary btn-sm">Bot Arena</Link></>} /></div>
      ) : games.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Search size={22} />} title="No games match these filters" text="Try a wider timeframe or reset the filters." action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilters({ ...DEFAULT_GAME_FILTER })}>Reset filters</button>} /></div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mb-3 text-[12.5px] text-muted">
            <span><b className="text-ink">{summary.total}</b> game{summary.total === 1 ? '' : 's'}</span>
            <span><b className="text-brandink">{summary.wins}</b> wins</span>
            <span><b className="text-ink">{summary.draws}</b> draws</span>
            <span><b className="text-danger">{summary.losses}</b> losses</span>
            <span>Score <b className="text-ink">{summary.scorePct.toFixed(0)}%</b></span>
            {summary.avgAccuracy !== null && <span>Avg accuracy <b className="text-ink">{summary.avgAccuracy.toFixed(1)}%</b></span>}
            {hasVariants && <span className="badge">Variant games are saved too — open them in the Analysis Board</span>}
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[980px]">
                <thead>
                  <tr className="text-[10.5px] uppercase tracking-wider text-muted border-b border-line bg-surface2/60">
                    <th className="px-4 py-3 font-extrabold">Opponent</th>
                    <th className="px-3 py-3 font-extrabold">Result</th>
                    <th className="px-3 py-3 font-extrabold">Mode</th>
                    <th className="px-3 py-3 font-extrabold">Time</th>
                    <th className="px-3 py-3 font-extrabold">Opening</th>
                    <th className="px-3 py-3 font-extrabold text-right">Moves</th>
                    <th className="px-3 py-3 font-extrabold text-right">Accuracy</th>
                    <th className="px-3 py-3 font-extrabold">Played</th>
                    <th className="px-4 py-3 font-extrabold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((g) => {
                    const reviewable = g.variant === 'standard';
                    const reviewLink = db.reviews[g.id] ? `/review/${g.id}` : `/review/${g.id}?auto=1`;
                    return (
                      <tr key={g.id} className="border-b border-line last:border-0 hover:bg-surface2/50 transition-colors align-middle">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={g.opponentName} src={g.opponentAvatar} color={g.playerColor === 'w' ? '#2a332e' : '#3b463f'} size={34} />
                            <div className="min-w-0">
                              <div className="font-extrabold text-[13px] truncate max-w-[190px]">{g.opponentName}{g.variant !== 'standard' ? <span className="badge ml-1.5">{g.variant}</span> : null}</div>
                              <div className="text-[11px] text-muted">{g.playerColor === 'w' ? 'White' : 'Black'}{g.rated ? ' · Rated' : ' · Unrated'} · {formatDuration(g.durationMs)}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3"><ResultPill result={g.result} /><div className="text-[10.5px] text-muted mt-1">{terminationLabel(g.reason)}</div></td>
                        <td className="px-3 py-3"><span className="badge">{SOURCE_LABEL[g.source]}</span></td>
                        <td className="px-3 py-3 text-[12.5px] font-bold whitespace-nowrap">{g.timeControl.category === 'unlimited' ? 'Unlimited' : g.timeControl.label}</td>
                        <td className="px-3 py-3"><div className="text-[12.5px] font-semibold max-w-[180px] truncate" title={g.openingName ?? 'Unknown opening'}>{g.openingName ?? 'Unknown opening'}</div>{g.openingEco && <div className="text-[10.5px] text-muted font-mono">{g.openingEco}</div>}</td>
                        <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold tabular-nums">{g.moves.length}</td>
                        <td className="px-3 py-3 text-right"><span className="font-mono font-extrabold text-[13px]" style={{ color: accuracyColor(g.accuracy) }}>{g.accuracy !== null ? `${g.accuracy.toFixed(1)}%` : '—'}</span>{!g.reviewed && reviewable && <div className="text-[10px] text-muted">not reviewed</div>}</td>
                        <td className="px-3 py-3 whitespace-nowrap"><div className="text-[12px] font-semibold">{formatDate(g.createdAt)}</div><div className="text-[10.5px] text-muted">{timeAgo(g.createdAt)}</div></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {reviewable ? <Link to={reviewLink} className="btn btn-primary btn-sm">{db.reviews[g.id] ? <><Eye size={13} /> Replay</> : <><Search size={13} /> Review</>}</Link> : null}
                            <Link to={`/analysis?game=${g.id}`} className="btn btn-secondary btn-sm" title="Open in Analysis Board">Analyse</Link>
                            <button type="button" className="btn btn-ghost btn-icon btn-sm" title="Copy review link" aria-label="Copy review link" onClick={() => shareGame(g)}><Copy size={14} /></button>
                            <button type="button" className="btn btn-ghost btn-icon btn-sm" title="Download PGN" aria-label="Download PGN" onClick={() => downloadGame(g)}><Download size={14} /></button>
                            <button type="button" className="btn btn-ghost btn-icon btn-sm text-danger" title="Delete game" aria-label="Delete game" onClick={() => setDeleteTarget(g)}><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="hint mt-3">Deleting a game also removes its review, saved highlights and saved mistakes. This cannot be undone.</p>
        </>
      )}

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete this game?" size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="btn btn-danger" onClick={() => { if (deleteTarget && user) { deleteGameRecord(user.id, deleteTarget.id); setNotice('Game deleted from your archive.'); } setDeleteTarget(null); }}><Trash2 size={14} /> Delete permanently</button></>}>
        {deleteTarget && <p className="text-[14px] text-inksoft">The game against <b>{deleteTarget.opponentName}</b> from {formatDate(deleteTarget.createdAt)} will be removed together with its review, highlights and mistakes. Other games are not affected.</p>}
      </Modal>
    </div>
  );
}

/* ------------------------------ Highlights ------------------------------ */

export function HighlightsPage() {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'none' | string>('all');
  const [classFilter, setClassFilter] = useState<'all' | 'brilliant' | 'great' | 'best'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showAfter, setShowAfter] = useState(true);
  const [newColOpen, setNewColOpen] = useState(false);
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [deleteColOpen, setDeleteColOpen] = useState(false);
  const [deleteHlOpen, setDeleteHlOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);

  if (!user) return null;
  const all = db.highlights.filter((h) => h.userId === user.id).sort((a, b) => b.playedAt.localeCompare(a.playedAt) || b.ply - a.ply);
  const collections = db.collections.filter((c) => c.userId === user.id);
  const filtered = all.filter((h) => {
    if (collectionFilter === 'none' && h.collectionId !== null) return false;
    if (collectionFilter !== 'all' && collectionFilter !== 'none' && h.collectionId !== collectionFilter) return false;
    if (classFilter !== 'all' && h.classification !== classFilter) return false;
    return true;
  });
  const selected = selectedId ? all.find((h) => h.id === selectedId) ?? null : null;
  const activeCollection = collectionFilter !== 'all' && collectionFilter !== 'none' ? collections.find((c) => c.id === collectionFilter) : null;
  const counts = {
    brilliant: all.filter((h) => h.classification === 'brilliant').length,
    great: all.filter((h) => h.classification === 'great').length,
    best: all.filter((h) => h.classification === 'best').length,
    noted: all.filter((h) => h.note.trim()).length,
  };

  function openHighlight(h: Highlight) {
    setSelectedId(h.id); setNoteDraft(h.note); setShowAfter(true);
  }

  function saveNote() {
    if (!selected) return;
    updateHighlight(user!.id, selected.id, { note: noteDraft.trim().slice(0, 600) });
    setNotice('Note saved.');
  }

  function moveToCollection(h: Highlight, collectionId: string) {
    updateHighlight(user!.id, h.id, { collectionId: collectionId || null });
    setNotice(collectionId ? 'Added to collection.' : 'Removed from collection.');
  }

  function createCol(e: React.FormEvent) {
    e.preventDefault();
    if (!colName.trim()) return;
    const col = createCollection(user!.id, colName.trim().slice(0, 40), colDesc.trim().slice(0, 160), '#1f925d');
    if (col) { setCollectionFilter(col.id); setNotice(`Collection “${col.name}” created.`); }
    setColName(''); setColDesc(''); setNewColOpen(false);
  }

  function exportCollection() {
    const gameIds = Array.from(new Set(filtered.map((h) => h.gameId)));
    const games = gameIds.map((id) => db.games.find((g) => g.id === id && g.userId === user!.id)).filter((g): g is GameRecord => Boolean(g));
    if (!games.length) { setNotice('No original games are available to export for these highlights.'); return; }
    const text = games.map((g) => `[Event "wzChess highlights — ${activeCollection?.name ?? (collectionFilter === 'all' ? 'All highlights' : 'Collection')}"]\n${(g.pgn ?? '').replace(/^\[Event "[^"]*"\]\n?/, '')}`.trim()).join('\n\n') + '\n';
    downloadText(`wzchess-highlights-${activeCollection ? activeCollection.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'all'}.pgn`, text, 'application/x-chess-pgn');
    setNotice(`Exported ${games.length} original game${games.length === 1 ? '' : 's'} as PGN.`);
  }

  function shareHighlight(h: Highlight) {
    const url = `${window.location.origin}/analysis?game=${h.gameId}&ply=${h.ply}`;
    copyText(url).then(() => setNotice('Highlight link copied.')).catch(() => setNotice('Could not copy the link.'));
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Highlights" title="Your best moves, saved forever." subtitle="Brilliant sacrifices, great ideas and decisive best moves from your reviewed games are collected here automatically. Add notes, organise them into collections and export the games as PGN."
        actions={<><button type="button" className="btn btn-secondary" onClick={() => setNewColOpen(true)}><FolderPlus size={15} /> New collection</button><button type="button" className="btn btn-primary" onClick={exportCollection} disabled={!filtered.length}><Download size={15} /> Export PGN</button></>} />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Saved highlights" value={all.length} sub="From your reviewed games" icon={<Sparkles size={17} />} accent="var(--info)" />
        <StatCard label="Brilliant moves" value={counts.brilliant} sub="Sacrifices and unique ideas" icon={<Lightbulb size={17} />} accent="var(--brand)" />
        <StatCard label="Great moves" value={counts.great} sub="Game-changing decisions" icon={<Trophy size={17} />} accent="var(--gold)" />
        <StatCard label="Collections" value={collections.length} sub={`${counts.noted} highlight${counts.noted === 1 ? '' : 's'} with personal notes`} icon={<Bookmark size={17} />} accent="var(--brand)" />
      </div>

      <div className="flex flex-col gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setCollectionFilter('all')} className={`chip ${collectionFilter === 'all' ? 'chip-active' : ''}`}>All highlights <span className="opacity-60">{all.length}</span></button>
          {collections.map((c) => <button key={c.id} type="button" onClick={() => setCollectionFilter(c.id)} className={`chip ${collectionFilter === c.id ? 'chip-active' : ''}`}><Bookmark size={12} /> {c.name} <span className="opacity-60">{all.filter((h) => h.collectionId === c.id).length}</span></button>)}
          <button type="button" onClick={() => setCollectionFilter('none')} className={`chip ${collectionFilter === 'none' ? 'chip-active' : ''}`}>Uncollected <span className="opacity-60">{all.filter((h) => !h.collectionId).length}</span></button>
          <button type="button" onClick={() => setNewColOpen(true)} className="chip border-dashed"><FolderPlus size={12} /> New collection</button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {([['all', 'All types'], ['brilliant', 'Brilliant'], ['great', 'Great'], ['best', 'Best']] as const).map(([k, label]) => <button key={k} type="button" onClick={() => setClassFilter(k)} className={`chip !text-[12px] ${classFilter === k ? 'chip-active' : ''}`}>{label}</button>)}
          </div>
          {activeCollection && (
            <div className="flex items-center gap-2 text-[12px] text-muted">
              <span><b className="text-ink">{activeCollection.name}</b>{activeCollection.description ? ` — ${activeCollection.description}` : ''}</span>
              <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => setDeleteColOpen(true)}><Trash2 size={13} /> Delete collection</button>
            </div>
          )}
        </div>
      </div>

      {all.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Sparkles size={22} />} title="No highlights yet" text="Highlights are created automatically when a game review finds a brilliant move, a great move, a winning best move or a sacrifice. Play a game, then open its free review." action={<><Link to="/play/computer" className="btn btn-primary btn-sm">Play a game</Link><Link to="/review" className="btn btn-secondary btn-sm">Open Game Review</Link></>} /></div>
      ) : filtered.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Bookmark size={22} />} title="Nothing in this view" text="No highlights match the selected collection and type. Try “All highlights” or another filter." action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setCollectionFilter('all'); setClassFilter('all'); }}>Show all highlights</button>} /></div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((h) => (
            <article key={h.id} className="card card-pad flex flex-col gap-3.5">
              <button type="button" onClick={() => openHighlight(h)} className="block w-full text-left rounded-xl overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--brand)]" aria-label={`Open highlight ${h.moveNumber}. ${h.san}`}>
                <ChessBoard fen={h.fenAfter} orientation={h.color === 'w' ? 'white' : 'black'} lastMove={{ from: h.uci.slice(0, 2), to: h.uci.slice(2, 4) }} arrows={[{ from: h.uci.slice(0, 2), to: h.uci.slice(2, 4), color: '#e0a526' }]} movableColor="none" showCoordinates={false} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={false} />
              </button>
              <div className="flex items-center justify-between gap-2">
                <ClassBadge classification={h.classification} />
                <span className="text-[11px] text-muted font-bold">{h.moveNumber}{h.color === 'w' ? '.' : '...'} {h.color === 'w' ? 'White' : 'Black'} · {formatDate(h.playedAt)}</span>
              </div>
              <div>
                <div className="font-display text-[22px] font-semibold leading-none tracking-tight">{h.san}</div>
                <div className="text-[12px] text-muted mt-1.5 truncate">vs {h.opponentName}{h.openingName ? ` · ${h.openingName}` : ''}</div>
              </div>
              <p className="text-[12.5px] text-inksoft leading-relaxed line-clamp-3">{h.explanation}</p>
              <div className="flex flex-wrap gap-1.5">
                {h.tags.slice(0, 4).map((t) => <span key={t} className="badge !text-[10.5px] capitalize">{t}</span>)}
                {h.collectionId && <span className="badge badge-brand !text-[10.5px]"><Bookmark size={10} /> {collections.find((c) => c.id === h.collectionId)?.name ?? 'Collection'}</span>}
              </div>
              {h.note && <div className="rounded-xl bg-surface2 border border-line px-3 py-2 text-[12px] text-inksoft italic line-clamp-2">“{h.note}”</div>}
              <div className="flex items-center gap-1.5 mt-auto pt-1">
                <button type="button" className="btn btn-primary btn-sm flex-1" onClick={() => openHighlight(h)}><Eye size={13} /> View</button>
                <Link to={`/analysis?game=${h.gameId}&ply=${h.ply}`} className="btn btn-secondary btn-sm" title="Open this position in the Analysis Board">Analyse</Link>
                <button type="button" className="btn btn-secondary btn-icon btn-sm" title="Copy highlight link" aria-label="Copy highlight link" onClick={() => shareHighlight(h)}><Share2 size={13} /></button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Highlight detail modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelectedId(null)} title={selected ? `${selected.moveNumber}${selected.color === 'w' ? '.' : '...'} ${selected.san} — ${selected.classification === 'best' ? 'Best move' : selected.classification} highlight` : ''} size="lg"
        footer={selected ? <><button type="button" className="btn btn-ghost text-danger mr-auto" onClick={() => setDeleteHlOpen(true)}><Trash2 size={14} /> Remove highlight</button><button type="button" className="btn btn-secondary" onClick={() => setSelectedId(null)}>Close</button><button type="button" className="btn btn-primary" onClick={saveNote}><Check size={14} /> Save note</button></> : undefined}>
        {selected && (
          <div className="grid md:grid-cols-[minmax(0,1fr)_260px] gap-4">
            <div>
              <ChessBoard fen={showAfter ? selected.fenAfter : selected.fenBefore} orientation={selected.color === 'w' ? 'white' : 'black'} lastMove={showAfter ? { from: selected.uci.slice(0, 2), to: selected.uci.slice(2, 4) } : null} arrows={!showAfter ? [{ from: selected.uci.slice(0, 2), to: selected.uci.slice(2, 4), color: '#e0a526' }] : []} movableColor="none" pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={false} />
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <button type="button" className={`btn btn-sm ${!showAfter ? 'btn-soft' : 'btn-secondary'}`} onClick={() => setShowAfter(false)}><Lightbulb size={13} /> Before — with arrow</button>
                <button type="button" className={`btn btn-sm ${showAfter ? 'btn-soft' : 'btn-secondary'}`} onClick={() => setShowAfter(true)}><Play size={13} /> After {selected.moveNumber}{selected.color === 'w' ? '.' : '...'} {selected.san}</button>
              </div>
            </div>
            <div className="flex flex-col gap-3.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2"><ClassBadge classification={selected.classification} /><span className="badge">{selected.color === 'w' ? 'White' : 'Black'} · move {selected.moveNumber}</span></div>
              <p className="text-[13px] text-inksoft leading-relaxed">{selected.explanation}</p>
              {selected.bestLine.length > 1 && (
                <div>
                  <div className="label">Engine’s main line</div>
                  <div className="rounded-xl bg-surface2 border border-line px-3 py-2.5 font-mono text-[12px] text-inksoft leading-relaxed break-words">{selected.bestLine.join(' ')}</div>
                </div>
              )}
              <div className="text-[12px] text-muted">vs <b className="text-ink">{selected.opponentName}</b>{selected.openingName ? ` · ${selected.openingName}` : ''} · {formatDate(selected.playedAt)}</div>
              <Field label="Add to collection">
                <select className="select" value={selected.collectionId ?? ''} onChange={(e) => { moveToCollection(selected, e.target.value); }}>
                  <option value="">No collection</option>
                  {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Personal note" hint="What did you see? What principle does this move show?">
                <textarea className="textarea !min-h-[92px] !text-[13px]" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} maxLength={600} placeholder="e.g. Deflection idea: the rook is overloaded…" />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                <Link to={`/analysis?game=${selected.gameId}&ply=${selected.ply}`} className="btn btn-primary btn-sm" onClick={() => setSelectedId(null)}><Target size={13} /> Open in Analysis Board</Link>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => shareHighlight(selected)}><Share2 size={13} /> Copy link</button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={deleteHlOpen} onClose={() => setDeleteHlOpen(false)} title="Remove this highlight?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteHlOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={() => { if (selected) { deleteHighlight(user.id, selected.id); setNotice('Highlight removed.'); } setDeleteHlOpen(false); setSelectedId(null); }}><Trash2 size={14} /> Remove</button></>}>
        <p className="text-[14px] text-inksoft">The highlight and its note will be removed. The original game and its review stay in your archive.</p>
      </Modal>

      <Modal open={deleteColOpen} onClose={() => setDeleteColOpen(false)} title="Delete this collection?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteColOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={() => { if (activeCollection) { deleteCollection(user.id, activeCollection.id); setNotice(`Collection “${activeCollection.name}” deleted. Highlights were kept.`); } setDeleteColOpen(false); setCollectionFilter('all'); }}><Trash2 size={14} /> Delete collection</button></>}>
        <p className="text-[14px] text-inksoft">Highlights inside <b>{activeCollection?.name}</b> are kept and become uncollected. Nothing is deleted except the collection itself.</p>
      </Modal>

      <Modal open={newColOpen} onClose={() => setNewColOpen(false)} title="New collection" size="sm">
        <form onSubmit={createCol} className="flex flex-col gap-4">
          <Field label="Name" hint="For example: “Attacking ideas”, “Endgame gems” or “Tournament wins”."><input className="input" value={colName} onChange={(e) => setColName(e.target.value)} maxLength={40} placeholder="Collection name" required autoFocus /></Field>
          <Field label="Description (optional)"><input className="input" value={colDesc} onChange={(e) => setColDesc(e.target.value)} maxLength={160} placeholder="What belongs in this collection?" /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setNewColOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary"><FolderPlus size={15} /> Create collection</button></div>
        </form>
      </Modal>
    </div>
  );
}

/* ------------------------------ Mistakes ------------------------------ */

const MISS_CLASSES: { id: Mistake['classification']; label: string }[] = [
  { id: 'blunder', label: 'Blunders' }, { id: 'mistake', label: 'Mistakes' }, { id: 'inaccuracy', label: 'Inaccuracies' }, { id: 'missed-win', label: 'Missed wins' },
];

async function waitForEngine(ref: React.MutableRefObject<StockfishEngine | null>, timeoutMs = 9000): Promise<StockfishEngine | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (ref.current) return ref.current;
    await new Promise((r) => setTimeout(r, 80));
  }
  return ref.current;
}

async function evalForMover(engine: StockfishEngine, fen: string, mover: Color): Promise<number> {
  const res = await engine.analyze(fen, { depth: 11, multiPV: 1, skill: 20, movetime: 1000 });
  const line = res.lines[0];
  if (!line) return 0;
  const ws = lineWhiteScore(line, res.turn);
  const sign = mover === 'w' ? 1 : -1;
  if (ws.mate !== null) return (ws.mate > 0 ? 1 : -1) * sign * 10000;
  return (ws.cp ?? 0) * sign;
}

function MistakeTrainer({ mistake, onClose, onNext }: { mistake: Mistake; onClose: () => void; onNext?: () => void }) {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const { engineRef, status, retry, generation } = useStockfish();
  const [phase, setPhase] = useState<'ready' | 'checking' | 'wrong' | 'solved'>('ready');
  const [feedback, setFeedback] = useState('');
  const [playedSan, setPlayedSan] = useState('');
  const [playedFen, setPlayedFen] = useState<string | null>(null);
  const [playedMove, setPlayedMove] = useState<{ from: string; to: string } | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [attempts, setAttempts] = useState(mistake.attempts);
  const [engineNote, setEngineNote] = useState<string | null>(null);
  const solvedRef = useRef(false);

  useEffect(() => {
    if (!playedSan) return;
    // Scroll feedback into view on small screens.
    // eslint-disable-next-line no-console
  }, [playedSan]);

  async function checkMove(playedUci: string, move: { from: string; to: string }, san: string, nextFen: string) {
    if (!user) return;
    setPlayedSan(san); setPlayedMove(move); setPlayedFen(nextFen); setPhase('checking'); setFeedback('');
    const isExactBest = playedUci === mistake.bestMove || playedUci.slice(0, 4) === mistake.bestMove.slice(0, 4) && mistake.bestMove.length === 4;
    if (isExactBest) {
      solvedRef.current = true;
      setAttempts((a) => a + 1);
      recordMistakeAttempt(user.id, mistake.id, true);
      setPhase('solved');
      setFeedback(`Correct! ${mistake.bestSan} is the engine’s top choice. It keeps your position on track.`);
      return;
    }
    const engine = await waitForEngine(engineRef);
    if (!engine) {
      setAttempts((a) => a + 1); recordMistakeAttempt(user.id, mistake.id, false);
      setEngineNote('The engine is not ready, so wzChess could not measure how close your move was. Only the exact best move is accepted right now.');
      setFeedback(`${playedSan} is not the engine’s first choice. The best move was ${mistake.bestSan}.`);
      setPhase('wrong');
      return;
    }
    try {
      const bestBoard = new Chess(mistake.fenBefore);
      const bm = bestBoard.move({ from: mistake.bestMove.slice(0, 2), to: mistake.bestMove.slice(2, 4), promotion: mistake.bestMove[4] || undefined });
      const bestFen = bestBoard.fen();
      const [userEv, bestEv] = await Promise.all([evalForMover(engine, nextFen, mistake.color), evalForMover(engine, bestFen, mistake.color)]);
      const loss = bestEv - userEv;
      setAttempts((a) => a + 1);
      if (loss <= 30) {
        solvedRef.current = true;
        recordMistakeAttempt(user.id, mistake.id, true);
        setPhase('solved');
        setFeedback(`Well found! ${playedSan} is practically as good as the engine’s ${mistake.bestSan}${bm ? ` (${bm.san})` : ''}. The evaluation is almost identical.`);
      } else {
        recordMistakeAttempt(user.id, mistake.id, false);
        const pawns = loss >= 9000 ? 'a forced loss' : `about ${(loss / 100).toFixed(2)} pawns`;
        setFeedback(`${playedSan} is not accurate enough here. It gives up ${pawns} compared with ${mistake.bestSan}. Try again, or show the solution to see the idea.`);
        setPhase('wrong');
      }
    } catch (e) {
      setEngineNote(`Engine check failed: ${(e as Error).message || 'unknown error'}.`);
      setAttempts((a) => a + 1); recordMistakeAttempt(user.id, mistake.id, false);
      setPhase('wrong');
      setFeedback(`${playedSan} is not the engine’s top move. The best move was ${mistake.bestSan}.`);
    }
  }

  function handleMove(from: string, to: string, promotion?: string): boolean {
    if (phase !== 'ready' || !user) return false;
    try {
      const c = new Chess(mistake.fenBefore);
      const m = c.move({ from, to, promotion });
      if (!m) return false;
      const uci = `${m.from}${m.to}${m.promotion ?? ''}`;
      void checkMove(uci, { from: m.from, to: m.to }, m.san, c.fen());
      return true;
    } catch {
      return false;
    }
  }

  function reset() {
    setPhase('ready'); setFeedback(''); setPlayedSan(''); setPlayedFen(null); setPlayedMove(null); setShowSolution(false);
  }

  const bestSquares = { from: mistake.bestMove.slice(0, 2), to: mistake.bestMove.slice(2, 4) };
  const displayFen = playedFen && (phase === 'wrong' || phase === 'solved') ? playedFen : mistake.fenBefore;
  const arrows = showSolution || phase === 'solved' ? [{ from: bestSquares.from, to: bestSquares.to, color: '#2e9e68' }] : [];
  const lastMove = playedFen && playedMove && (phase === 'wrong' || phase === 'solved') ? playedMove : showSolution ? bestSquares : null;
  const solverName = mistake.color === 'w' ? 'White' : 'Black';

  return (
    <>
      <div className="grid md:grid-cols-[minmax(0,1fr)_280px] gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <ClassBadge classification={mistake.classification} />
            <span className="badge">{solverName} to move</span>
            <span className="badge">Attempts this session: {Math.max(0, attempts - mistake.attempts)}</span>
          </div>
          <div className="relative">
            <ChessBoard fen={displayFen} orientation={mistake.color === 'w' ? 'white' : 'black'} onMove={phase === 'ready' ? handleMove : undefined} movableColor={phase === 'ready' ? mistake.color : 'none'} lastMove={lastMove} arrows={arrows} autoQueen={prefs?.autoQueen ?? false} showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={prefs?.showLegalMoves ?? true} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} />
            {phase === 'checking' && <div className="absolute inset-0 z-10 grid place-items-center bg-black/35 rounded-xl"><div className="rounded-2xl bg-surface border border-line px-4 py-3 shadow-xl flex items-center gap-2.5 text-[13px] font-bold"><Spinner label="" /> Checking your move with Stockfish…</div></div>}
          </div>
        </div>
        <div className="flex flex-col gap-3 min-w-0">
          <div>
            <div className="label">Your task</div>
            <p className="text-[13px] text-inksoft leading-relaxed">In the original game you played <b className="font-mono">{mistake.moveNumber}{mistake.color === 'w' ? '.' : '...'} {mistake.san}</b> ({mistake.classification === 'missed-win' ? 'missed win' : mistake.classification}, {Math.round(mistake.cpLoss)} centipawns lost). Find a move for {solverName} that is at least as good as the engine’s best move.</p>
          </div>
          {(status === 'error' || engineNote) && (
            <Notice tone="warn" icon={<Info size={15} />} action={status === 'error' ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEngineNote(null); retry(); }}><RefreshCw size={13} /> Retry engine</button> : undefined}>{engineNote ?? 'The engine could not load. You can still try to find the exact best move.'}</Notice>
          )}
          {phase === 'ready' && <div className="rounded-xl bg-surface2 border border-line px-3.5 py-3 text-[12.5px] text-inksoft leading-relaxed"><b className="text-ink">How it works:</b> play your move on the board. If it matches the engine’s best move, you solve it instantly. If it is different, Stockfish scores both moves and accepts anything within 0.30 pawns of the best.</div>}
          {phase === 'checking' && <div className="text-[13px] text-muted">Hold on while the engine evaluates {playedSan}…</div>}
          {(phase === 'solved' || phase === 'wrong') && (
            <div className={`rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed ${phase === 'solved' ? 'border-brand/50 bg-brandsoft text-brandink' : 'border-danger/40 bg-danger/10 text-ink'}`}>
              <div className="font-extrabold mb-1 flex items-center gap-1.5">{phase === 'solved' ? <><Check size={15} /> Solved</> : <><X size={15} /> Not quite</>}</div>
              {feedback}
              {phase === 'wrong' && !showSolution && <div className="mt-2 text-[12.5px] text-inksoft">Your move {playedSan} is shown on the board. Press “Try again” to return to the starting position.</div>}
              {showSolution && phase !== 'solved' && <div className="mt-2 text-[12.5px]">The engine’s move is <b className="font-mono">{mistake.bestSan}</b>{mistake.bestMove.length >= 4 ? ` (${mistake.bestMove.slice(0, 2)}–${mistake.bestMove.slice(2, 4)}${mistake.bestMove[4] ? '=' + mistake.bestMove[4].toUpperCase() : ''})` : ''}, shown by the green arrow.</div>}
            </div>
          )}
          {phase === 'ready' && showSolution && <div className="rounded-xl border border-brand/40 bg-brandsoft px-3.5 py-3 text-[13px] text-brandink"><b>The engine’s move:</b> <span className="font-mono font-bold">{mistake.bestSan}</span>. Play it on the board or press “Try again” to solve it from memory.</div>}
          {phase === 'ready' && !showSolution && (
            <div>
              <div className="label">Original game explanation</div>
              <p className="text-[12.5px] text-muted leading-relaxed">{mistake.explanation.replace(/^Played [^.]+\.\s*/, '')}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
            {(phase === 'wrong') && <button type="button" className="btn btn-primary btn-sm" onClick={reset}><RotateCcw size={13} /> Try again</button>}
            {phase === 'ready' && showSolution && <button type="button" className="btn btn-secondary btn-sm" onClick={reset}><RotateCcw size={13} /> Hide & retry from memory</button>}
            {phase === 'ready' && !showSolution && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowSolution(true)}><Lightbulb size={13} /> Show best move</button>}
            {(phase === 'solved' || phase === 'wrong' || showSolution) && !showSolution && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSolution(true)}><Lightbulb size={13} /> Show solution</button>}
            {phase === 'solved' && onNext && <button type="button" className="btn btn-primary btn-sm" onClick={onNext}>Next mistake <ChevronRight size={14} /></button>}
          </div>
          <Link to={`/analysis?fen=${encodeURIComponent(mistake.fenBefore)}`} className="btn btn-ghost btn-sm justify-start" onClick={onClose}><Target size={13} /> Open this position in Analysis Board</Link>
        </div>
      </div>
    </>
  );
}

export function MistakesPage() {
  const { user } = useAuth();
  const db = useDB();
  const [classFilter, setClassFilter] = useState<'all' | Mistake['classification']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved'>('all');
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  if (!user) return null;

  const all = db.mistakes.filter((m) => m.userId === user.id).sort((a, b) => b.playedAt.localeCompare(a.playedAt) || b.ply - a.ply);
  const filtered = all.filter((m) => {
    if (classFilter !== 'all' && m.classification !== classFilter) return false;
    if (statusFilter === 'unsolved' && m.solved) return false;
    if (statusFilter === 'solved' && !m.solved) return false;
    return true;
  });
  const shown = showAll ? filtered : filtered.slice(0, 40);
  const current = practiceId ? all.find((m) => m.id === practiceId) ?? null : null;
  const counts = {
    blunder: all.filter((m) => m.classification === 'blunder').length,
    mistake: all.filter((m) => m.classification === 'mistake').length,
    inaccuracy: all.filter((m) => m.classification === 'inaccuracy').length,
    'missed-win': all.filter((m) => m.classification === 'missed-win').length,
    solved: all.filter((m) => m.solved).length,
  };

  function nextMistake() {
    if (!current) return;
    const pool = filtered.filter((m) => m.id !== current.id);
    const next = pool.find((m) => !m.solved) ?? pool[0];
    if (next) setPracticeId(next.id);
    else setPracticeId(null);
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Mistake Trainer" title="Turn your blunders into points." subtitle="Every inaccuracy, mistake, blunder and missed win from your game reviews is saved here. Practise each position against the engine until you find the right idea — then meet it again in your next game." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Saved mistakes" value={all.length} sub="From your reviewed games" icon={<Target size={17} />} accent="var(--gold)" />
        <StatCard label="Blunders & missed wins" value={counts.blunder + counts['missed-win']} sub="The most expensive moves" icon={<Swords size={17} />} accent="var(--danger)" />
        <StatCard label="Mistakes & inaccuracies" value={counts.mistake + counts.inaccuracy} sub="Smaller slips worth fixing" icon={<Search size={17} />} accent="var(--info)" />
        <StatCard label="Practised & solved" value={`${counts.solved}/${all.length}`} sub="Positions you have mastered" icon={<Check size={17} />} accent="var(--brand)" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setClassFilter('all')} className={`chip ${classFilter === 'all' ? 'chip-active' : ''}`}>All <span className="opacity-60">{all.length}</span></button>
          {MISS_CLASSES.map((c) => <button key={c.id} type="button" onClick={() => setClassFilter(c.id)} className={`chip ${classFilter === c.id ? 'chip-active' : ''}`}>{c.label} <span className="opacity-60">{counts[c.id]}</span></button>)}
        </div>
        <Segmented value={statusFilter} onChange={setStatusFilter} options={[{ value: 'all', label: 'All' }, { value: 'unsolved', label: 'Still to solve' }, { value: 'solved', label: 'Solved' }]} />
      </div>

      {all.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Target size={22} />} title="No mistakes saved yet" text="Mistakes come from Game Review. Play a standard game, run the free review, and every inaccuracy, mistake, blunder and missed win will appear here for practice." action={<><Link to="/review" className="btn btn-primary btn-sm">Open Game Review</Link><Link to="/play/computer" className="btn btn-secondary btn-sm">Play a game</Link></>} /></div>
      ) : filtered.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Check size={22} />} title={statusFilter === 'solved' ? 'No solved mistakes in this view yet' : 'Nothing else to solve here'} text="Change the filters, or solve a mistake position to mark it as mastered." action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setClassFilter('all'); setStatusFilter('all'); }}>Show all mistakes</button>} /></div>
      ) : (
        <>
          <div className="flex flex-col gap-2.5">
            {shown.map((m) => (
              <div key={m.id} className="card px-4 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
                <div className="flex items-center gap-2 w-[128px] flex-none"><ClassBadge classification={m.classification} /><span className="text-[11px] text-muted font-bold">{Math.round(m.cpLoss)} cp</span></div>
                <div className="min-w-[132px]">
                  <div className="font-mono font-extrabold text-[14px]">{m.moveNumber}{m.color === 'w' ? '.' : '...'} {m.san}</div>
                  <div className="text-[11px] text-muted">{m.color === 'w' ? 'White' : 'Black'} · {formatDate(m.playedAt)}</div>
                </div>
                <div className="min-w-0 flex-1 basis-[220px]">
                  <div className="text-[12.5px] text-inksoft leading-relaxed line-clamp-2">{m.explanation.replace(/^Played [^.]+\.\s*/, 'The engine preferred ')}</div>
                  <div className="text-[11.5px] text-muted mt-1 truncate">vs {m.opponentName}{m.openingName ? ` · ${m.openingName}` : ''}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  {m.solved && <span className="badge badge-brand"><Check size={10} /> Solved{m.attempts > 0 ? ` · ${m.attempts} attempt${m.attempts === 1 ? '' : 's'}` : ''}</span>}
                  {!m.solved && m.attempts > 0 && <span className="badge">Tried {m.attempts}×</span>}
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setPracticeId(m.id)}><Play size={13} /> Practise</button>
                  <Link to={`/analysis?fen=${encodeURIComponent(m.fenBefore)}`} className="btn btn-secondary btn-sm">Analyse</Link>
                </div>
              </div>
            ))}
          </div>
          {filtered.length > shown.length && <div className="flex justify-center mt-4"><button type="button" className="btn btn-secondary" onClick={() => setShowAll(true)}>Show all {filtered.length} mistakes</button></div>}
        </>
      )}

      <Modal open={Boolean(current)} onClose={() => setPracticeId(null)} title={current ? `Mistake practice — move ${current.moveNumber}${current.color === 'w' ? '.' : '...'} vs ${current.opponentName}` : ''} size="lg" footer={<><button type="button" className="btn btn-secondary" onClick={() => setPracticeId(null)}>Close</button></>}>
        {current && <MistakeTrainer key={current.id} mistake={current} onClose={() => setPracticeId(null)} onNext={filtered.length > 1 ? nextMistake : undefined} />}
      </Modal>
    </div>
  );
}
