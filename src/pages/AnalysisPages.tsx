import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowLeft, ArrowRight, Bookmark, Check, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy, Download, Eraser,
  FlipVertical2, Info, Layers, Loader2, Pencil, Play, Plus, RefreshCw, RotateCcw, Save, Share2, Trash2, Upload, Wand2, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { asset } from '../lib/assets';
import { useDB } from '../lib/useDB';
import { useStockfish } from '../lib/useEngine';
import { lineWhiteScore } from '../lib/engine';
import type { EngineResult, SavedAnalysis } from '../types';
import {
  START_FEN, copyText, downloadText, evalToBarPercent, formatEval, formatDate, timeAgo, uid,
} from '../lib/chess';
import { ARROW_COLORS, getBoardTheme } from '../lib/themes';
import { detectOpening } from '../data/openings';
import { pvToSan } from '../lib/review';
import { mutateDB } from '../lib/db';
import ChessBoard, { type BoardArrow } from '../components/Board';
import { EvalBar, Field, Modal, Notice, PageHeader, Segmented, Spinner } from '../components/ui';

interface LineMove { san: string; uci: string; from: string; to: string; promotion?: string; fenBefore: string; fenAfter: string }

function buildRecords(startFen: string, sans: string[]): { moves: LineMove[]; error: string | null } {
  const c = new Chess(startFen);
  const moves: LineMove[] = [];
  for (const san of sans) {
    const fenBefore = c.fen();
    try {
      const m = c.move(san);
      if (!m) return { moves, error: `Illegal move: ${san}` };
      moves.push({ san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion, fenBefore, fenAfter: c.fen() });
    } catch {
      return { moves, error: `Could not play ${san}.` };
    }
  }
  return { moves, error: null };
}

export function AnalysisPage() {
  const { user } = useAuth();
  const db = useDB();
  const [params] = useSearchParams();
  const { engineRef, status: engineStatus, retry, generation } = useStockfish();
  const prefs = user ? db.preferences[user.id] : null;
  const arrowColor = ARROW_COLORS.find((a) => a.id === (prefs?.arrowColor ?? 'brand'))?.value ?? '#2e9e68';

  const initial = useMemo(() => {
    const gameId = params.get('game');
    const plyParam = Number(params.get('ply') ?? '0');
    const fenParam = params.get('fen');
    let startFen = START_FEN;
    let sans: string[] = [];
    let title = '';
    let comments: Record<string, string> = {};
    let arrows: BoardArrow[] = [];
    let fromCollection: string | null = null;
    if (gameId) {
      const g = db.games.find((x) => x.id === gameId && x.userId === user?.id);
      if (g) {
        startFen = g.startFen;
        const n = plyParam > 0 ? Math.min(plyParam, g.moves.length) : g.moves.length;
        sans = g.moves.slice(0, n).map((m) => m.san);
        title = `Game vs ${g.opponentName}${plyParam > 0 ? ` · after move ${plyParam}` : ''}`;
        const h = db.highlights.find((x) => x.gameId === gameId && x.ply === plyParam);
        if (h) { title = `${h.san} vs ${h.opponentName}`; comments = { [String(n)]: h.explanation }; arrows = [{ from: h.uci.slice(0, 2), to: h.uci.slice(2, 4), color: '#e0a526' }]; fromCollection = h.collectionId; }
      }
    } else if (fenParam) {
      try {
        const c = new Chess(fenParam);
        startFen = c.fen();
        title = 'Shared position';
      } catch {
        startFen = START_FEN;
      }
    }
    const built = buildRecords(startFen, sans);
    return { startFen, moves: built.moves, cursor: built.moves.length, comments, arrows, title, fromCollection };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [startFen, setStartFen] = useState(initial.startFen);
  const [moves, setMoves] = useState<LineMove[]>(initial.moves);
  const [cursor, setCursor] = useState(initial.cursor);
  const [comments, setComments] = useState<Record<string, string>>(initial.comments);
  const [manualArrows, setManualArrows] = useState<BoardArrow[]>(initial.arrows);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [depth, setDepth] = useState<number>(() => Math.max(8, Math.min(20, prefs?.analysisDepth ?? 14)));
  const [multiPV, setMultiPV] = useState<number>(() => Math.max(1, Math.min(4, prefs?.multiPV ?? 3)));
  const [analysis, setAnalysis] = useState<EngineResult | null>(null);
  const [engineLoading, setEngineLoading] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [tab, setTab] = useState<'moves' | 'tools' | 'saved'>('moves');
  const [arrowMode, setArrowMode] = useState(false);
  const [arrowFrom, setArrowFrom] = useState<string | null>(null);
  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);
  const [pgnInput, setPgnInput] = useState('');
  const [pgnError, setPgnError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState(initial.title || '');
  const [saveDesc, setSaveDesc] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editBoardFen, setEditBoardFen] = useState(START_FEN);
  const [editTurn, setEditTurn] = useState<'w' | 'b'>('w');
  const [editCastling, setEditCastling] = useState({ K: true, Q: true, k: true, q: true });
  const [editEp, setEditEp] = useState('');
  const [editPiece, setEditPiece] = useState('wQ');
  const [editError, setEditError] = useState<string | null>(null);
  const [moveEffect, setMoveEffect] = useState<{ kind: 'brilliant' | 'great'; square: string; key: number } | null>(null);

  const currentFen = cursor === 0 ? startFen : moves[cursor - 1]?.fenAfter ?? startFen;
  const currentMove = cursor > 0 ? moves[cursor - 1] : null;
  const opening = detectOpening(moves.slice(0, cursor).map((m) => m.san));
  const fresh = analysis && analysis.fen === currentFen ? analysis : null;
  const turn = currentFen.split(' ')[1] === 'b' ? 'b' as const : 'w' as const;
  const topLine = fresh?.lines[0];
  const topWhite = topLine ? lineWhiteScore(topLine, turn) : { cp: null, mate: null };
  const engineArrow: BoardArrow[] = useMemo(() => {
    const pv = topLine?.pv[0];
    if (!pv || editMode) return [];
    return [{ from: pv.slice(0, 2), to: pv.slice(2, 4), color: arrowColor }];
  }, [topLine, arrowColor, editMode]);
  const allArrows = editMode ? [] : [...manualArrows, ...engineArrow];

  useEffect(() => { setFenInput(currentFen); }, [currentFen]);
  useEffect(() => { if (notice) { const t = window.setTimeout(() => setNotice(null), 3200); return () => window.clearTimeout(t); } }, [notice]);

  // Live engine analysis on every position change.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || editMode) return;
    let cancelled = false;
    setEngineLoading(true);
    setEngineError(null);
    engine.analyze(currentFen, { depth, multiPV, skill: 20, movetime: 4000 }).then((res) => {
      if (cancelled || res.cancelled) return;
      setAnalysis(res);
      setEngineLoading(false);
    }).catch((err: Error) => {
      if (cancelled) return;
      setEngineError(err?.message || 'Engine analysis failed.');
      setEngineLoading(false);
    });
    return () => { cancelled = true; };
  }, [currentFen, depth, multiPV, editMode, generation]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (editMode || saveOpen) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setCursor((c) => Math.min(moves.length, c + 1)); }
      else if (e.key === 'Home') { e.preventDefault(); setCursor(0); }
      else if (e.key === 'End') { e.preventDefault(); setCursor(moves.length); }
      else if (e.key === 'f') setOrientation((o) => (o === 'white' ? 'black' : 'white'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moves.length, editMode, saveOpen]);

  function playMove(from: string, to: string, promotion?: string): boolean {
    if (editMode || arrowMode) return false;
    try {
      const c = new Chess(currentFen);
      const before = c.fen();
      const m = c.move({ from, to, promotion });
      if (!m) return false;
      const rec: LineMove = { san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion, fenBefore: before, fenAfter: c.fen() };
      // Special animation when the played move is the engine's top choice and is brilliant or great.
      const bestUci = fresh?.lines?.[0]?.pv?.[0] ?? null;
      if (bestUci && bestUci === rec.uci) {
        const mover = c.get(m.to as Square);
        const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
        let kind: 'brilliant' | 'great' | null = null;
        if (mover) {
          const attackers = (c.moves({ verbose: true }) as { to: string; captured?: string; piece: string }[]).filter((om) => om.to === m.to && om.captured);
          if (attackers.length > 0) {
            const capValue = Math.min(...attackers.map((a) => values[a.piece] ?? 0));
            if ((values[mover.type] ?? 0) > capValue) kind = 'brilliant';
          }
        }
        if (!kind && (m.captured || m.san.includes('+') || m.san.includes('#'))) kind = 'great';
        if (kind) {
          const key = Date.now();
          setMoveEffect({ kind, square: m.to, key });
          window.setTimeout(() => setMoveEffect((cur) => (cur && cur.key === key ? null : cur)), 2400);
        }
      }
      const nextMoves = [...moves.slice(0, cursor), rec];
      setMoves(nextMoves);
      setCursor(nextMoves.length);
      setManualArrows([]);
      return true;
    } catch {
      return false;
    }
  }

  function playUci(uci: string): boolean {
    return playMove(uci.slice(0, 2), uci.slice(2, 4), uci[4] || undefined);
  }

  function loadFen(fen: string) {
    setFenError(null);
    try {
      const c = new Chess(fen.trim());
      if (c.isGameOver()) {
        setFenError('That position is already finished (checkmate, stalemate or draw). Load a playable position.');
        return false;
      }
      setStartFen(c.fen()); setMoves([]); setCursor(0); setComments({}); setManualArrows([]); setSavedId(null);
      setAnalysis(null);
      return true;
    } catch {
      setFenError('That FEN is not a legal chess position.');
      return false;
    }
  }

  function loadPgnText(text: string) {
    setPgnError(null);
    try {
      const c = new Chess();
      c.loadPgn(text.trim());
      const headers = c.getHeaders();
      const fenHeader = headers.FEN;
      const start = fenHeader ? new Chess(fenHeader).fen() : START_FEN;
      const sans = c.history();
      if (!sans.length) { setPgnError('No moves were found in that PGN.'); return; }
      const built = buildRecords(start, sans);
      if (built.error) { setPgnError(built.error); return; }
      setStartFen(start); setMoves(built.moves); setCursor(built.moves.length); setComments({}); setManualArrows([]); setSavedId(null);
      const opening = detectOpening(sans);
      setNotice(opening ? `Loaded PGN: ${opening.name}` : 'PGN loaded.');
      setTab('moves');
    } catch (e) {
      setPgnError(`Could not read that PGN. ${(e as Error).message?.slice(0, 80) ?? ''}`);
    }
  }

  function exportPgn(): string {
    try {
      const c = new Chess(startFen);
      for (const m of moves) c.move(m.san);
      c.setHeader('Event', 'wzChess analysis');
      c.setHeader('Site', 'wzChess');
      c.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
      c.setHeader('White', 'Analysis');
      c.setHeader('Black', 'Analysis');
      c.setHeader('Result', '*');
      if (startFen !== START_FEN) { c.setHeader('SetUp', '1'); c.setHeader('FEN', startFen); }
      return c.pgn();
    } catch {
      return '';
    }
  }

  function copyPgn() {
    const pgn = exportPgn();
    if (!pgn) return setPgnError('Could not build a PGN for this line.');
    copyText(pgn).then(() => setNotice('PGN copied to clipboard.')).catch(() => setPgnError('Clipboard access failed.'));
  }

  function downloadPgn() {
    const pgn = exportPgn();
    if (pgn) downloadText('wzchess-analysis.pgn', pgn, 'application/x-chess-pgn');
  }

  function sharePosition() {
    const url = `${window.location.origin}/analysis?fen=${encodeURIComponent(currentFen)}`;
    copyText(url).then(() => setNotice('Position link copied. It opens this exact position in the Analysis Board.')).catch(() => setNotice('Could not copy the link.'));
  }

  function saveAnalysis() {
    if (!user) return;
    const title = saveTitle.trim() || opening?.name || 'Untitled analysis';
    const id = savedId ?? uid('sa');
    const record: SavedAnalysis = {
      id, userId: user.id, title, description: saveDesc.trim(), startFen, moves: moves.map((m) => m.san), comments,
      arrows: manualArrows.map((a) => ({ from: a.from, to: a.to, color: a.color ?? arrowColor })), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    mutateDB((draft) => {
      const idx = draft.savedAnalyses.findIndex((s) => s.id === id && s.userId === user.id);
      if (idx >= 0) draft.savedAnalyses[idx] = record;
      else draft.savedAnalyses.unshift(record);
    });
    setSavedId(id);
    setSaveOpen(false);
    setNotice('Analysis saved to your account.');
  }

  function loadSaved(s: SavedAnalysis) {
    const built = buildRecords(s.startFen, s.moves);
    setStartFen(s.startFen); setMoves(built.moves); setCursor(built.moves.length); setComments(s.comments ?? {});
    setManualArrows(s.arrows ?? []); setSavedId(s.id); setSaveTitle(s.title); setSaveDesc(s.description); setTab('moves');
    setEditMode(false); setArrowMode(false); setCursor(built.moves.length);
    setNotice(`Loaded saved analysis: ${s.title}`);
  }

  function deleteSaved(id: string) {
    mutateDB((draft) => { draft.savedAnalyses = draft.savedAnalyses.filter((s) => !(s.id === id && s.userId === user?.id)); });
    if (savedId === id) setSavedId(null);
  }

  function handleArrowClick(sq: string) {
    if (editMode) {
      const c = new Chess(editBoardFen, { skipValidation: true });
      if (editPiece === 'trash') c.remove(sq as Square);
      else {
        const color = editPiece[0] as 'w' | 'b';
        const type = editPiece[1].toLowerCase() as PieceSymbol;
        if (type === 'k') {
          for (const row of c.board()) for (const cell of row) if (cell && cell.type === 'k' && cell.color === color && cell.square !== sq) c.remove(cell.square as Square);
        }
        c.remove(sq as Square);
        try { c.put({ type, color }, sq as Square); } catch { /* ignore */ }
      }
      setEditBoardFen(c.fen());
      return;
    }
    if (!arrowFrom) { setArrowFrom(sq); return; }
    if (arrowFrom !== sq) setManualArrows((arr) => [...arr, { from: arrowFrom, to: sq, color: arrowColor }]);
    setArrowFrom(null);
  }

  function startEditor() {
    try {
      const c = new Chess(currentFen, { skipValidation: true });
      setEditBoardFen(c.fen());
    } catch { setEditBoardFen(currentFen); }
    const parts = currentFen.split(' ');
    setEditTurn(parts[1] === 'b' ? 'b' : 'w');
    const cast = parts[2] ?? '-';
    setEditCastling({ K: cast.includes('K'), Q: cast.includes('Q'), k: cast.includes('k'), q: cast.includes('q') });
    setEditEp(parts[3] && parts[3] !== '-' ? parts[3] : '');
    setEditPiece('wQ'); setEditError(null); setArrowMode(false); setArrowFrom(null); setEditMode(true);
  }

  function applyEditor() {
    setEditError(null);
    const board = editBoardFen.split(' ')[0];
    const cast = (editCastling.K ? 'K' : '') + (editCastling.Q ? 'Q' : '') + (editCastling.k ? 'k' : '') + (editCastling.q ? 'q' : '') || '-';
    const fen = `${board} ${editTurn} ${cast} ${editEp || '-'} 0 1`;
    try {
      const c = new Chess(fen);
      if (c.isGameOver()) { setEditError('That position is already over. Add legal moves or change the side to move.'); return; }
      setStartFen(c.fen()); setMoves([]); setCursor(0); setComments({}); setManualArrows([]); setSavedId(null); setAnalysis(null); setEditMode(false);
      setNotice('Position loaded into the board.');
    } catch {
      setEditError('Illegal position. Each side needs exactly one king, and the side not to move cannot be in check.');
    }
  }

  const movePairs = useMemo(() => {
    const rows: { n: number; w?: { m: LineMove; idx: number }; b?: { m: LineMove; idx: number } }[] = [];
    moves.forEach((m, i) => {
      const n = Math.floor(i / 2) + 1;
      let row = rows[n - 1];
      if (!row) { row = { n }; rows[n - 1] = row; }
      if (i % 2 === 0) row.w = { m, idx: i + 1 };
      else row.b = { m, idx: i + 1 };
    });
    return rows;
  }, [moves]);

  const savedList = user ? db.savedAnalyses.filter((s) => s.userId === user.id) : [];
  const theme = getBoardTheme(prefs?.boardTheme ?? 'wz-green');

  return (
    <div className="page">
      <PageHeader eyebrow="Analysis Board" title={initial.title || 'Explore any position.'} subtitle="Real Stockfish 19 analysis, three engine lines, arrows, comments, variations, FEN and PGN tools. Free and unlimited."
        actions={<>
          <button type="button" className="btn btn-secondary" onClick={sharePosition}><Share2 size={15} /> Share position</button>
          <button type="button" className="btn btn-primary" onClick={() => { setSaveTitle(saveTitle || initial.title || opening?.name || 'Untitled analysis'); setSaveOpen(true); }}><Save size={15} /> Save analysis</button>
        </>} />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink animate-fade-up flex items-center gap-2"><Check size={15} /> {notice}</div>}
      {engineError && <Notice tone="warn" icon={<Info size={16} />} action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEngineError(null); retry(); }}><RefreshCw size={13} /> Retry engine</button>}>Engine problem: {engineError}</Notice>}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        {/* Board column */}
        <div className="min-w-0 w-full max-w-[820px] mx-auto xl:mx-0">
          <div className="flex items-center justify-between gap-3 mb-2.5 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="badge badge-brand">{opening ? `${opening.eco} · ${opening.name}` : cursor === 0 ? 'Starting position' : 'Analysis position'}</span>
              <span className="badge">{cursor === 0 ? 'Start' : `Move ${Math.ceil(cursor / 2)}${cursor % 2 === 0 ? '…' : ''}`}</span>
              {arrowMode && <span className="badge badge-gold"><Wand2 size={11} /> Arrow mode: click from, then to</span>}
              {editMode && <span className="badge badge-info"><Pencil size={11} /> Position editor</span>}
            </div>
            <div className="flex items-center gap-1.5">
              {manualArrows.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setManualArrows([]); setArrowFrom(null); }}><Eraser size={14} /> Clear arrows</button>}
              <button type="button" className={`btn btn-sm ${arrowMode ? 'btn-soft' : 'btn-secondary'}`} onClick={() => { setArrowMode((v) => !v); setArrowFrom(null); setEditMode(false); }} disabled={editMode}><Wand2 size={14} /> {arrowMode ? 'Drawing arrows' : 'Draw arrows'}</button>
            </div>
          </div>

          <div className="flex gap-2.5 items-stretch">
            <div className="hidden sm:flex flex-col items-center gap-1.5 flex-none">
              <span className="text-[10px] font-extrabold text-muted">{formatEval(topWhite.cp, topWhite.mate)}</span>
              <EvalBar cp={topWhite.cp} mate={topWhite.mate} className="!w-[16px] flex-1" />
              <span className="text-[10px] font-bold text-muted">{orientation === 'white' ? 'White' : 'Black'} view</span>
            </div>
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={editMode ? editBoardFen : currentFen}
                orientation={orientation}
                onMove={editMode || arrowMode ? undefined : playMove}
                onSquareClick={editMode || arrowMode ? handleArrowClick : undefined}
                movableColor={editMode || arrowMode ? 'none' : 'both'}
                lastMove={!editMode && !arrowMode && currentMove ? { from: currentMove.from, to: currentMove.to } : null}
                arrows={allArrows}
                autoQueen={prefs?.autoQueen ?? false}
                showCoordinates={prefs?.showCoordinates ?? true}
                showLegalMoves={prefs?.showLegalMoves ?? true}
                pieceSet={prefs?.pieceSet ?? 'cburnett'}
                boardTheme={prefs?.boardTheme ?? 'wz-green'}
                animate={prefs?.animations ?? true}
                moveEffect={moveEffect}
              />
            </div>
          </div>

          {editMode ? (
            <div className="card card-pad mt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div><div className="font-extrabold text-[14px]">Position editor</div><div className="text-[12px] text-muted mt-0.5">Pick a piece, then click squares on the board. Pick the eraser to remove pieces.</div></div>
                <div className="flex gap-1.5"><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditBoardFen(START_FEN.split(' ')[0] + ' w - - 0 1'); setEditTurn('w'); setEditEp(''); setEditPiece('wQ'); }}><RotateCcw size={13} /> Reset pieces</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditBoardFen('8/8/8/8/8/8/8/8 w - - 0 1'); setEditPiece('wK'); }}><Eraser size={13} /> Clear board</button></div>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3.5">
                <button type="button" onClick={() => setEditPiece('trash')} className={`w-10 h-10 rounded-xl border grid place-items-center ${editPiece === 'trash' ? 'border-brand bg-brandsoft' : 'border-line bg-surface hover:bg-surface2'}`} title="Remove piece" aria-label="Remove piece"><Trash2 size={16} /></button>
                {(['w', 'b'] as const).flatMap((color) => ['k', 'q', 'r', 'b', 'n', 'p'].map((t) => {
                  const code = `${color}${t.toUpperCase()}`;
                  return <button key={code} type="button" onClick={() => setEditPiece(code)} className={`w-10 h-10 rounded-xl border grid place-items-center p-1 ${editPiece === code ? 'border-brand bg-brandsoft' : 'border-line bg-surface hover:bg-surface2'}`} title={`Place ${color === 'w' ? 'white' : 'black'} ${t}`} aria-label={code}><img src={asset(`pieces/${prefs?.pieceSet ?? 'cburnett'}/${color}${t.toUpperCase()}.svg`)} alt="" className="w-full h-full object-contain" /></button>;
                }))}
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div><div className="label">Side to move</div><Segmented value={editTurn} onChange={setEditTurn} options={[{ value: 'w', label: 'White' }, { value: 'b', label: 'Black' }]} /></div>
                <div><div className="label">Castling rights</div><div className="flex flex-wrap gap-x-3 gap-y-1 pt-1.5 text-[12.5px] font-semibold">{([['K', 'White O-O'], ['Q', 'White O-O-O'], ['k', 'Black O-O'], ['q', 'Black O-O-O']] as const).map(([k, label]) => <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={editCastling[k]} onChange={(e) => setEditCastling({ ...editCastling, [k]: e.target.checked })} className="accent-[var(--brand)]" /> {label}</label>)}</div></div>
                <div><div className="label">En passant square</div><select className="select" value={editEp} onChange={(e) => setEditEp(e.target.value)}><option value="">None</option>{['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].flatMap((f) => [`${f}3`, `${f}6`]).map((sq) => <option key={sq} value={sq}>{sq}</option>)}</select></div>
                <div className="flex items-end gap-2"><button type="button" className="btn btn-primary flex-1" onClick={applyEditor}><Check size={15} /> Apply position</button><button type="button" className="btn btn-secondary" onClick={() => { setEditMode(false); setEditError(null); }}>Cancel</button></div>
              </div>
              {editError && <div className="mt-3 text-[12.5px] font-semibold text-danger">{editError}</div>}
              <div className="mt-3 rounded-xl bg-surface2 border border-line px-3.5 py-2.5 font-mono text-[11.5px] text-muted break-all">{`${editBoardFen.split(' ')[0]} ${editTurn} ${((editCastling.K ? 'K' : '') + (editCastling.Q ? 'Q' : '') + (editCastling.k ? 'k' : '') + (editCastling.q ? 'q' : '')) || '-'} ${editEp || '-'} 0 1`}</div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                <div className="flex items-center gap-1">
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor(0)} disabled={cursor === 0} aria-label="First move"><ChevronFirst size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor((c) => Math.max(0, c - 1))} disabled={cursor === 0} aria-label="Previous move"><ChevronLeft size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor((c) => Math.min(moves.length, c + 1))} disabled={cursor === moves.length} aria-label="Next move"><ChevronRight size={17} /></button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={() => setCursor(moves.length)} disabled={cursor === moves.length} aria-label="Last move"><ChevronLast size={17} /></button>
                  <span className="mx-1.5 text-[12px] font-bold text-muted tabular-nums">{cursor}/{moves.length}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}><FlipVertical2 size={14} /> Flip</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={startEditor}><Pencil size={14} /> Edit position</button>
                </div>
              </div>
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] text-inksoft">
                <Info size={15} className="text-muted flex-none mt-0.5" />
                <div className="min-w-0 flex-1">
                  {cursor === 0 ? 'Starting position. Play a move on the board, click an engine line, or paste FEN/PGN in Tools.' : (
                    <><span className="font-mono font-bold">{Math.ceil(cursor / 2)}{cursor % 2 === 0 ? '...' : '.'} {currentMove?.san}</span>{comments[String(cursor)] ? <span className="text-muted"> — {comments[String(cursor)]}</span> : <span className="text-muted"> — add a comment in the Moves tab.</span>}</>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Mobile eval summary */}
          <div className="sm:hidden mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
            <span className="font-mono text-[13px] font-bold">{formatEval(topWhite.cp, topWhite.mate)}</span>
            <div className="flex-1"><EvalBar cp={topWhite.cp} mate={topWhite.mate} className="!h-[10px] !w-full" /></div>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[820px] mx-auto xl:mx-0">
          <div className="panel overflow-hidden">
            <div className="panel-head !py-3.5">
              <div className="flex items-center gap-2"><div className="panel-title">Stockfish 19 Lite</div><span className={`w-2 h-2 rounded-full ${engineStatus === 'ready' ? 'bg-brand' : engineStatus === 'searching' ? 'bg-gold pulse-dot' : engineStatus === 'error' ? 'bg-danger' : 'bg-muted'}`} /></div>
              <span className="badge">depth {fresh?.depth ?? 0} · {fresh?.lines.length ?? 0} line{(fresh?.lines.length ?? 0) === 1 ? '' : 's'}</span>
            </div>
            <div className="p-3.5">
              {engineStatus === 'loading' && !fresh && <Spinner label="Loading engine (1.8 MB WASM)…" />}
              {engineStatus !== 'error' && engineLoading && <div className="text-[11.5px] text-muted mb-2 flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> Searching deeper…</div>}
              {fresh && fresh.lines.length === 0 && <div className="text-[13px] text-muted rounded-xl bg-surface2 border border-line px-3.5 py-3">No legal moves. {new Chess(currentFen, { skipValidation: true }).isCheckmate() ? 'It is checkmate.' : 'The game is over.'}</div>}
              <div className="flex flex-col gap-1.5">
                {(fresh?.lines ?? []).map((line, i) => {
                  const ws = lineWhiteScore(line, turn);
                  const pvSan = pvToSan(currentFen, line.pv, 10);
                  const evalText = formatEval(ws.cp, ws.mate);
                  const whiteGood = (ws.mate ?? 0) > 0 || ((ws.mate ?? null) === null && (ws.cp ?? 0) >= 0);
                  return (
                    <button key={line.multipv} type="button" onClick={() => playUci(line.pv[0])} className="w-full text-left rounded-xl border border-line bg-surface px-3 py-2.5 hover:border-linestrong hover:bg-surface2 transition-colors group">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[12.5px] font-extrabold px-2 py-1 rounded-lg tabular-nums flex-none" style={{ background: whiteGood ? 'var(--surface-3)' : '#1c2320', color: whiteGood ? 'var(--ink)' : '#e9ece8', minWidth: 58, textAlign: 'center' }}>{evalText}</span>
                        <span className="font-mono text-[13px] font-bold flex-none">{pvSan[0]?.replace(/^\d+\.+\s*/, '') ?? '—'}</span>
                        <span className="text-[12px] text-muted truncate flex-1 font-mono">{pvSan.slice(1).join(' ')}</span>
                        {i === 0 && <Play size={13} className="text-muted opacity-0 group-hover:opacity-100 flex-none" />}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 mt-3.5 pt-3 border-t border-line">
                <label className="flex items-center gap-2 text-[11.5px] font-bold text-muted flex-1">Depth <input type="range" min={8} max={20} step={2} value={depth} onChange={(e) => setDepth(Number(e.target.value))} className="flex-1 accent-[var(--brand)]" /><span className="font-mono text-ink w-6 text-right">{depth}</span></label>
                <label className="flex items-center gap-2 text-[11.5px] font-bold text-muted">Lines <select className="select !py-1 !px-2 !w-auto !text-[12px]" value={multiPV} onChange={(e) => setMultiPV(Number(e.target.value))}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option><option value={4}>4</option></select></label>
              </div>
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="flex border-b border-line">
              {([['moves', 'Moves & comments'], ['tools', 'FEN · PGN'], ['saved', `Saved (${savedList.length})`]] as const).map(([key, label]) => (
                <button key={key} type="button" onClick={() => setTab(key)} className={`flex-1 px-3 py-3 text-[12.5px] font-extrabold transition-colors ${tab === key ? 'text-ink border-b-2 border-brand bg-surface2/50' : 'text-muted hover:text-ink'}`}>{label}</button>
              ))}
            </div>

            {tab === 'moves' && (
              <div>
                <div className="max-h-[290px] overflow-y-auto">
                  {moves.length === 0 ? (
                    <div className="empty !py-8"><p>No moves yet. Play on the board or click an engine line to begin your analysis.</p></div>
                  ) : (
                    <div className="move-list py-1">
                      <div className="move-row"><span className="move-num">#</span><span className="move-cell !cursor-default !text-[10.5px] !font-extrabold !text-muted !uppercase !tracking-wider">White</span><span className="move-cell !cursor-default !text-[10.5px] !font-extrabold !text-muted !uppercase !tracking-wider">Black</span></div>
                      {movePairs.map((row) => (
                        <div key={row.n} className="move-row">
                          <span className="move-num">{row.n}.</span>
                          <button type="button" className={`move-cell ${cursor === row.w?.idx ? 'active' : ''}`} onClick={() => row.w && setCursor(row.w.idx)}>{row.w?.m.san ?? ''}</button>
                          <button type="button" className={`move-cell ${cursor === row.b?.idx ? 'active' : ''}`} onClick={() => row.b && setCursor(row.b.idx)}>{row.b?.m.san ?? ''}</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="p-3.5 border-t border-line">
                  <Field label={`Comment on ${cursor === 0 ? 'starting position' : `move ${Math.ceil(cursor / 2)}${cursor % 2 === 0 ? '…' : ''} (${currentMove?.san})`}`}>
                    <textarea className="textarea !min-h-[74px] !text-[13px]" value={comments[String(cursor)] ?? ''} onChange={(e) => setComments({ ...comments, [String(cursor)]: e.target.value })} placeholder="Your plan, idea or question about this position…" maxLength={600} />
                  </Field>
                  {comments[String(cursor)] && <div className="hint">Saved locally when you save the analysis. Comments on earlier moves are kept in the same study.</div>}
                </div>
              </div>
            )}

            {tab === 'tools' && (
              <div className="p-4 flex flex-col gap-5">
                <div>
                  <div className="label">FEN — current position</div>
                  <textarea className="textarea font-mono !text-[11.5px] !min-h-[66px]" value={fenInput} onChange={(e) => setFenInput(e.target.value)} spellCheck={false} />
                  {fenError && <div className="text-[12px] font-semibold text-danger mt-1.5">{fenError}</div>}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { if (loadFen(fenInput)) setNotice('FEN loaded as a new analysis position.'); }}><Play size={13} /> Load FEN</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(currentFen).then(() => setNotice('FEN copied.')).catch(() => setFenError('Could not copy.'))}><Copy size={13} /> Copy</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFenInput(currentFen); setFenError(null); }}><RefreshCw size={13} /> Refresh</button>
                  </div>
                  <div className="hint">Load FEN resets the line and starts a new analysis from that position. Use it for any legal, unfinished position.</div>
                </div>
                <div className="divider" />
                <div>
                  <div className="label">PGN — import or export</div>
                  <textarea className="textarea font-mono !text-[11.5px] !min-h-[96px]" value={pgnInput} onChange={(e) => setPgnInput(e.target.value)} placeholder={'[Event "Club game"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …'} spellCheck={false} />
                  {pgnError && <div className="text-[12px] font-semibold text-danger mt-1.5">{pgnError}</div>}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => loadPgnText(pgnInput)}><Upload size={13} /> Import PGN</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={copyPgn}><Copy size={13} /> Copy line as PGN</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={downloadPgn}><Download size={13} /> Download PGN</button>
                  </div>
                  <div className="hint">Import replaces the current line. Copy/Download exports the current analysis line (comments are kept only inside saved wzChess analyses).</div>
                </div>
              </div>
            )}

            {tab === 'saved' && (
              <div className="p-3.5 flex flex-col gap-2.5">
                {savedList.length === 0 ? (
                  <div className="empty !py-7"><span className="empty-icon"><Bookmark size={19} /></span><h3>No saved analyses yet</h3><p>Press “Save analysis” to keep a position, line, comments and arrows. Saved studies are private to your account.</p></div>
                ) : savedList.map((s) => (
                  <div key={s.id} className={`rounded-xl border px-3.5 py-3 ${savedId === s.id ? 'border-brand/50 bg-brandsoft/50' : 'border-line bg-surface'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" className="text-left min-w-0 flex-1" onClick={() => loadSaved(s)}>
                        <div className="font-extrabold text-[13px] truncate">{s.title}</div>
                        <div className="text-[11.5px] text-muted mt-0.5 truncate">{s.moves.length} moves · {formatDate(s.updatedAt)}</div>
                        {s.description && <div className="text-[12px] text-inksoft mt-1 line-clamp-2">{s.description}</div>}
                      </button>
                      <button type="button" className="btn btn-ghost btn-icon btn-sm text-danger" onClick={() => deleteSaved(s.id)} aria-label={`Delete ${s.title}`}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-[11.5px] text-muted leading-relaxed flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-lg flex-none" style={{ background: theme.dark }} />
            <span>Keyboard: <b className="text-ink">← →</b> browse moves, <b className="text-ink">Home / End</b> jump to start or latest, <b className="text-ink">F</b> flip board. Click an engine move to play it; playing from an earlier position creates a new branch.</span>
          </div>
        </aside>
      </div>

      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save analysis" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setSaveOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={saveAnalysis}><Save size={15} /> Save to my studies</button></>}>
        <div className="flex flex-col gap-4">
          <Field label="Title"><input className="input" value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} placeholder="e.g. Sicilian idea after Bg5" maxLength={80} autoFocus /></Field>
          <Field label="Description (optional)"><textarea className="textarea" value={saveDesc} onChange={(e) => setSaveDesc(e.target.value)} placeholder="What are you studying here?" maxLength={400} /></Field>
          <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12px] text-muted">{moves.length} moves · {Object.values(comments).filter(Boolean).length} comments · {manualArrows.length} drawn arrows. {savedId ? 'This will update your saved study.' : 'A new study will be created.'}</div>
        </div>
      </Modal>
    </div>
  );
}
