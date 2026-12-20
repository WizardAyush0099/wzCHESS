import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, Check, Clock3, Copy, Crown, Globe2, Info, Link2, MessageSquare, Play, RefreshCw, Send, ShieldAlert, Swords, Users, Wifi, WifiOff, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { mutateDB } from '../lib/db';
import { saveGameRecord, reportUser } from '../lib/services';
import { notify } from '../lib/notify';
import type { Color, GameRecord, MoveRecord, TimeControl } from '../types';
import { START_FEN, TIME_CONTROLS, copyText, formatClock, formatDuration, getTimeControl, roomCode, timeControlTitle, uid } from '../lib/chess';
import { detectOpening } from '../data/openings';
import ChessBoard from '../components/Board';
import { Avatar, Field, Modal, Notice, PageHeader, Segmented } from '../components/ui';
import { playSound } from '../lib/sounds';
import { terminationLabel } from '../lib/stats';

const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

const BAD_WORDS = ['idiot', 'stupid', 'moron', 'bastard', 'asshole', 'fuck', 'shit', 'bitch', 'nigger', 'retard'];
function cleanChat(text: string): string {
  let out = text.replace(/\s+/g, ' ').trim().slice(0, 240);
  for (const w of BAD_WORDS) {
    out = out.replace(new RegExp(`\\b${w}\\b`, 'gi'), '•••');
  }
  return out;
}

interface RoomClock { w: number; b: number; lastAt: number; active: Color; running: boolean }
interface RoomMessage { id: string; from: 'host' | 'guest' | 'system'; text: string; at: number }
interface RoomResult { winner: Color | null; reason: string }
interface RoomState {
  code: string;
  hostName: string;
  guestName: string | null;
  hostColor: Color;
  guestColor: Color;
  status: 'waiting' | 'playing' | 'ended';
  fen: string;
  history: { san: string; color: Color }[];
  lastMove: { from: string; to: string } | null;
  clocks: RoomClock;
  result: RoomResult | null;
  drawOffer: 'host' | 'guest' | null;
  rematchOffer: 'host' | 'guest' | null;
  messages: RoomMessage[];
  guestConnected: boolean;
  updatedAt: number;
}

function initialHostState(code: string, hostName: string, tc: TimeControl): RoomState {
  const hostColor: Color = Math.random() < 0.5 ? 'w' : 'b';
  const ms = tc.initialSeconds !== null ? tc.initialSeconds * 1000 : Infinity;
  return {
    code, hostName, guestName: null, hostColor, guestColor: other(hostColor), status: 'waiting', fen: START_FEN, history: [], lastMove: null,
    clocks: { w: ms, b: ms, lastAt: Date.now(), active: 'w', running: false }, result: null, drawOffer: null, rematchOffer: null,
    messages: [{ id: uid('msg'), from: 'system', text: 'Room created. Waiting for a friend to join…', at: Date.now() }],
    guestConnected: false, updatedAt: Date.now(),
  };
}

function liveClock(clocks: RoomClock, color: Color, now: number): number {
  if (!Number.isFinite(clocks.w) && !Number.isFinite(clocks.b)) return Infinity;
  if (!clocks.running) return clocks[color];
  const remaining = clocks[color] - (clocks.active === color ? Math.max(0, now - clocks.lastAt) : 0);
  return Math.max(0, remaining);
}

function advanceClock(clocks: RoomClock, mover: Color, incMs: number): RoomClock {
  if (!Number.isFinite(clocks.w) && !Number.isFinite(clocks.b)) return clocks;
  const now = Date.now();
  const next = { ...clocks, lastAt: now };
  if (clocks.running) {
    next[mover] = Math.max(0, clocks[mover] - Math.max(0, now - clocks.lastAt)) + incMs;
    next.active = other(mover);
  }
  return next;
}

function replayMoves(g: Chess): MoveRecord[] {
  const c = new Chess(START_FEN);
  const out: MoveRecord[] = [];
  g.history().forEach((san) => {
    const fenBefore = c.fen();
    let m = null;
    try { m = c.move(san); } catch { m = null; }
    if (!m) return;
    const ply = out.length + 1;
    out.push({ ply, moveNumber: Math.ceil(ply / 2), color: m.color, san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion, fenBefore, fenAfter: c.fen() });
  });
  return out;
}

/* ------------------------------ Lobby ------------------------------ */

export function OnlinePage() {
  const { user, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tcId, setTcId] = useState('5+3');
  const [joinCode, setJoinCode] = useState((params.get('room') ?? '').toUpperCase());
  const [joinName, setJoinName] = useState('');
  const [copied, setCopied] = useState(false);
  if (!user) return null;

  const friends = db.friendships
    .filter((f) => f.status === 'accepted' && (f.requesterId === user.id || f.addresseeId === user.id))
    .map((f) => db.users.find((u) => u.id === (f.requesterId === user.id ? f.addresseeId : f.requesterId)))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  function createRoom() {
    const code = roomCode();
    navigate(`/play/online/room/${code}?host=1&tc=${encodeURIComponent(tcId)}`);
  }

  function inviteFriend(friendId: string) {
    const code = roomCode();
    mutateDB((draft) => {
      draft.challenges.unshift({ id: uid('chl'), fromUserId: user!.id, toUserId: friendId, roomCode: code, timeControlId: tcId, status: 'open', createdAt: new Date().toISOString() });
      notify(draft, friendId, 'challenge', `${user!.displayName} challenged you`, `Private room ${code} · ${timeControlTitle(getTimeControl(tcId))}. Open Friends to accept.`, `/play/online/room/${code}?join=1`);
    });
    navigate(`/play/online/room/${code}?host=1&tc=${encodeURIComponent(tcId)}`);
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) return;
    const name = joinName.trim() || user!.displayName;
    navigate(`/play/online/room/${code}?join=1&name=${encodeURIComponent(name)}`);
  }

  const inviteUrl = `${window.location.origin}/play/online?room=`;

  if (isGuest) {
    return (
      <div className="page max-w-[560px]">
        <PageHeader eyebrow="Play Online" title="Sign in to play online." subtitle="Online games and friend challenges need an account, so results and rewards belong to you." />
        <div className="card card-pad flex flex-col gap-3 items-start">
          <p className="text-[13px] text-inksoft leading-relaxed">Create a free account or sign in from your profile. Local practice games against Stockfish and bots still work without an account.</p>
          <div className="flex flex-wrap gap-2"><Link to="/sign-in" className="btn btn-primary">Sign in</Link><Link to="/play" className="btn btn-secondary">Back to Play</Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Play Online" title="Play a real person." subtitle="Private rooms are live right now between two tabs in this browser. Real internet matchmaking, server-authoritative clocks and rated online games need the Supabase backend switched on." />

      {!supabaseConfigured ? (
        <Notice tone="warn" icon={<Info size={16} />}>
          <strong>Local preview mode — not internet multiplayer.</strong> No Supabase credentials are configured, so quick matchmaking and rated online play are disabled. Nothing here fakes an opponent. Private rooms use a direct browser channel (BroadcastChannel) and work only in two tabs of this same browser on this device. Both tabs share this browser’s login, so the second tab joins as a guest with its own display name.
        </Notice>
      ) : (
        <Notice tone="info" icon={<Info size={16} />}>
          <strong>Supabase keys detected.</strong> Database schema and RLS policies are included in <code className="font-mono text-[11.5px]">supabase/schema.sql</code>, but the server-authoritative move/clock service is not deployed in this build. Quick matchmaking and rated games remain disabled until that service is running. Local preview rooms work now.
        </Notice>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-5">
          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <span className="w-11 h-11 rounded-2xl bg-brandsoft text-brandink grid place-items-center flex-none"><Swords size={21} /></span>
                <div><h2 className="text-[18px] font-extrabold tracking-tight">Create a private room</h2><p className="text-[13px] text-muted mt-1 max-w-[52ch]">Choose a clock, get a 6-character room code, then share the invite link. Colours are assigned randomly when your friend joins.</p></div>
              </div>
              <span className="badge badge-brand">Live local preview</span>
            </div>
            <div className="mt-5 grid sm:grid-cols-[1fr_auto] gap-3 items-end">
              <Field label="Time control"><select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
              <button type="button" className="btn btn-primary btn-lg" onClick={createRoom}><Link2 size={16} /> Create room</button>
            </div>
            <div className="mt-4 rounded-xl bg-surface2 border border-line px-4 py-3 text-[12.5px] text-muted leading-relaxed">
              <b className="text-ink">How local rooms work:</b> the host tab validates every move, runs the clocks and updates the result. Keep the host tab open. If the guest refreshes, they reconnect automatically. If the host closes the tab, the room ends. Games are saved to the host’s archive and are unrated.
            </div>
          </section>

          <section className="card card-pad">
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-surface2 text-inksoft grid place-items-center flex-none"><Users size={21} /></span>
              <div><h2 className="text-[18px] font-extrabold tracking-tight">Join with a room code</h2><p className="text-[13px] text-muted mt-1">Open the invite link your friend sent, or enter their code here. You will play as a guest.</p></div>
            </div>
            <form onSubmit={join} className="mt-5 grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <Field label="Room code"><input className="input font-mono uppercase tracking-[0.18em] font-bold" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="ABC123" maxLength={6} required /></Field>
              <Field label="Your display name"><input className="input" value={joinName} onChange={(e) => setJoinName(e.target.value)} maxLength={24} placeholder="Guest player" /></Field>
              <button type="submit" className="btn btn-secondary btn-lg" disabled={joinCode.length < 4}>Join room <Play size={15} /></button>
            </form>
          </section>

          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <span className="w-11 h-11 rounded-2xl bg-surface2 text-inksoft grid place-items-center flex-none"><Globe2 size={21} /></span>
                <div><h2 className="text-[18px] font-extrabold tracking-tight">Quick matchmaking</h2><p className="text-[13px] text-muted mt-1 max-w-[56ch]">Find a random opponent near your rating with a chosen time control and rating range. This is deliberately disabled until server-authoritative matchmaking exists — wzChess will not fake an online queue.</p></div>
              </div>
              <span className="badge"><ShieldAlert size={11} /> Requires backend</span>
            </div>
            <div className="mt-4 grid sm:grid-cols-3 gap-2.5 opacity-60 pointer-events-none select-none" aria-disabled="true">
              <div className="rounded-xl border border-line px-3.5 py-3"><div className="label">Time control</div><div className="font-bold text-[13px]">{timeControlTitle(getTimeControl(tcId))}</div></div>
              <div className="rounded-xl border border-line px-3.5 py-3"><div className="label">Rating range</div><div className="font-bold text-[13px]">±200 · unrated available</div></div>
              <div className="rounded-xl border border-line px-3.5 py-3"><div className="label">Region</div><div className="font-bold text-[13px]">Automatic</div></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" disabled title="Needs the Supabase matchmaking service"><Swords size={15} /> Quick match (unavailable)</button>
              <Link to="/play/computer" className="btn btn-ghost">Play the computer instead</Link>
              <Link to="/play/bots" className="btn btn-ghost">Try Bot Arena</Link>
            </div>
          </section>

          {friends.length > 0 && (
            <section className="card card-pad">
              <h2 className="text-[16px] font-extrabold">Challenge a friend</h2>
              <p className="text-[12.5px] text-muted mt-1">Create a private room and send a local notification. Your friend joins with the room code or invite link.</p>
              <div className="mt-3.5 flex flex-col gap-2">
                {friends.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
                    <Avatar name={f.displayName} src={f.avatarUrl} color={f.avatarColor} size={34} />
                    <div className="min-w-0 flex-1"><div className="font-bold text-[13px] truncate">{f.displayName}</div><div className="text-[11.5px] text-muted">@{f.username}</div></div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => inviteFriend(f.id)}><Swords size={13} /> Invite</button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card card-pad">
            <div className="section-title mb-3">Rating categories</div>
            <div className="flex flex-col gap-2.5 text-[13px]">
              {['Bullet', 'Blitz', 'Rapid', 'Classical', 'Daily'].map((c) => (
                <div key={c} className="flex items-center justify-between"><span className="text-inksoft font-semibold">{c}</span><span className="badge">Unrated</span></div>
              ))}
            </div>
            <div className="divider my-4" />
            <p className="text-[12px] text-muted leading-relaxed">Online ratings start at 1200 with a provisional period when rated server play is enabled. Bot, computer and local-room games never change these ratings.</p>
          </div>
          <div className="card card-pad">
            <div className="flex items-center gap-2.5 mb-2"><span className="w-8 h-8 rounded-xl bg-surface2 grid place-items-center"><Link2 size={15} /></span></div>
            <div className="font-extrabold text-[13.5px]">Invite link format</div>
            <div className="mt-2 rounded-lg bg-surface2 border border-line px-3 py-2 font-mono text-[11.5px] text-muted break-all">{inviteUrl}ABCDEF</div>
            <button type="button" className="btn btn-secondary btn-sm w-full mt-3" onClick={() => { copyText(inviteUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy link prefix</>}</button>
            <p className="text-[11.5px] text-muted mt-2.5 leading-relaxed">The full link is generated on the next screen once a room code exists. It opens as a guest in a second tab of this browser.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Room ------------------------------ */

export function OnlineRoomPage() {
  const { code: rawCode } = useParams();
  const code = (rawCode ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const [params] = useSearchParams();
  const { user } = useAuth();
  const db = useDB();
  const [role, setRole] = useState<'host' | 'guest' | 'none'>(() => (params.get('host') === '1' ? 'host' : params.get('join') === '1' ? 'guest' : 'none'));
  const [guestName, setGuestName] = useState(() => params.get('name') || sessionStorage.getItem(`wzroom:${code}`) || '');
  const [joinEntry, setJoinEntry] = useState('');
  const [tcId] = useState(() => params.get('tc') ?? '5+3');
  const tc = getTimeControl(tcId);
  const incMs = tc.incrementSeconds * 1000;
  const channelRef = useRef<BroadcastChannel | null>(null);
  const gameRef = useRef(new Chess());
  const hostStateRef = useRef<RoomState | null>(null);
  const [room, setRoom] = useState<RoomState | null>(() => (role === 'host' && user ? initialHostState(code, user.displayName, tc) : null));
  // The host ref must hold the initial room state before the channel effect runs,
  // otherwise the first 'hello' from the guest is ignored and nobody joins.
  if (role === 'host' && user && !hostStateRef.current) hostStateRef.current = room;
  const [now, setNow] = useState(Date.now());
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [fullError, setFullError] = useState(false);
  const [hostLeft, setHostLeft] = useState(false);
  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const lastStateAtRef = useRef(0);
  const lastGuestSeenRef = useRef(0);
  const savedRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const hostApiRef = useRef<{ finish: (winner: Color | null, reason: string) => void } | null>(null);

  const prefs = user ? db.preferences[user.id] : null;
  const pieceSet = prefs?.pieceSet ?? 'cburnett';
  const boardTheme = prefs?.boardTheme ?? 'wz-green';
  const soundEnabled = prefs?.soundEnabled ?? true;
  const soundVolume = prefs?.soundVolume ?? 0.6;

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (role === 'guest' && guestName) sessionStorage.setItem(`wzroom:${code}`, guestName);
  }, [role, guestName, code]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [room?.messages.length]);

  function addMessage(state: RoomState, from: RoomMessage['from'], text: string): RoomState {
    return { ...state, messages: [...state.messages, { id: uid('msg'), from, text, at: Date.now() }].slice(-80), updatedAt: Date.now() };
  }

  function hostPublish(next: RoomState) {
    hostStateRef.current = next;
    setRoom(next);
    try { channelRef.current?.postMessage({ type: 'state', state: next }); } catch { /* channel closed */ }
  }

  function hostFinish(winner: Color | null, reason: string) {
    const st = hostStateRef.current;
    if (!st || st.status !== 'playing') return;
    let next: RoomState = { ...st, status: 'ended', result: { winner, reason }, clocks: { ...st.clocks, running: false }, drawOffer: null, rematchOffer: null, updatedAt: Date.now() };
    next = addMessage(next, 'system', winner === null ? `Draw by ${terminationLabel(reason).toLowerCase()}.` : `${winner === 'w' ? 'White' : 'Black'} wins by ${terminationLabel(reason).toLowerCase()}.`);
    hostPublish(next);
    playSound('end', soundEnabled, soundVolume);
    if (!savedRef.current && user) {
      savedRef.current = true;
      const moves = replayMoves(gameRef.current);
      const hostColor = next.hostColor;
      const whiteName = hostColor === 'w' ? next.hostName : next.guestName ?? 'Guest';
      const blackName = hostColor === 'b' ? next.hostName : next.guestName ?? 'Guest';
      const result: GameRecord['result'] = winner === null ? 'draw' : winner === hostColor ? 'win' : 'loss';
      const g = gameRef.current;
      const pgnResult = winner === null ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1';
      try {
        g.setHeader('Event', `wzChess private room ${code}`);
        g.setHeader('Site', 'wzChess · local preview room');
        g.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
        g.setHeader('White', whiteName);
        g.setHeader('Black', blackName);
        g.setHeader('Result', pgnResult);
        g.setHeader('Termination', reason);
      } catch { /* optional */ }
      const opening = detectOpening(moves.map((m) => m.san));
      const gameId = uid('g');
      const rec: GameRecord = {
        id: gameId, userId: user.id, source: 'online-room', variant: 'standard', botId: null, opponentName: next.guestName ?? 'Guest', opponentAvatar: null,
        opponentUserId: null, playerColor: hostColor, playerName: next.hostName, whiteName, blackName, playerRating: null, opponentRating: null,
        result, reason, pgn: g.pgn(), startFen: START_FEN, finalFen: g.fen(), moves, timeControl: tc, rated: false,
        durationMs: Date.now() - startedAtRef.current, createdAt: new Date().toISOString(), openingName: opening?.name ?? null, openingEco: opening?.eco ?? null,
        accuracy: null, reviewed: false,
      };
      saveGameRecord(rec);
      setSavedGameId(gameId);
    }
  }
  hostApiRef.current = { finish: hostFinish };

  function hostApplyMove(from: string, to: string, promotion?: string, actor: 'host' | 'guest' = 'host'): boolean {
    const st = hostStateRef.current;
    const g = gameRef.current;
    if (!st || st.status !== 'playing') return false;
    const expected = actor === 'host' ? st.hostColor : st.guestColor;
    if (g.turn() !== expected) return false;
    let m;
    try { m = g.move({ from, to, promotion }); } catch { m = null; }
    if (!m) return false;
    let next: RoomState = {
      ...st, fen: g.fen(), lastMove: { from: m.from, to: m.to }, history: [...st.history, { san: m.san, color: m.color }],
      clocks: advanceClock(st.clocks, m.color, incMs), updatedAt: Date.now(),
    };
    const soundKind = m.san.includes('#') ? 'end' : m.san.includes('+') ? 'check' : m.san.includes('x') ? 'capture' : (m.san === 'O-O' || m.san === 'O-O-O') ? 'castle' : 'move';
    playSound(soundKind, soundEnabled, soundVolume);
    let ended: RoomResult | null = null;
    if (g.isCheckmate()) ended = { winner: m.color, reason: 'checkmate' };
    else if (g.isStalemate()) ended = { winner: null, reason: 'stalemate' };
    else if (g.isThreefoldRepetition()) ended = { winner: null, reason: 'repetition' };
    else if (g.isInsufficientMaterial()) ended = { winner: null, reason: 'insufficient-material' };
    else if (g.isDrawByFiftyMoves()) ended = { winner: null, reason: 'fifty-move' };
    if (ended) {
      hostPublish(next);
      hostFinish(ended.winner, ended.reason);
    } else {
      hostPublish(next);
    }
    return true;
  }

  function hostReset() {
    const st = hostStateRef.current;
    if (!st) return;
    gameRef.current = new Chess();
    savedRef.current = false;
    setSavedGameId(null);
    startedAtRef.current = Date.now();
    const ms = tc.initialSeconds !== null ? tc.initialSeconds * 1000 : Infinity;
    const hostColor = other(st.hostColor);
    let next: RoomState = {
      ...st, hostColor, guestColor: other(hostColor), status: st.guestName ? 'playing' : 'waiting', fen: START_FEN, history: [], lastMove: null,
      clocks: { w: ms, b: ms, lastAt: Date.now(), active: 'w', running: Boolean(st.guestName) && ms !== Infinity }, result: null, drawOffer: null, rematchOffer: null, updatedAt: Date.now(),
    };
    next = addMessage(next, 'system', 'Rematch started. Colours swapped — White moves first.');
    hostPublish(next);
  }

  const hostHandleMessageRef = useRef<(msg: Record<string, unknown>) => void>(() => undefined);
  hostHandleMessageRef.current = (msg) => {
    if (role !== 'host') return;
    const st = hostStateRef.current;
    if (!st) return;
    const type = msg.type as string;
    if (type !== 'hello') lastGuestSeenRef.current = Date.now();
    else lastGuestSeenRef.current = Date.now();

    if (type === 'hello') {
      const name = cleanChat(String(msg.name ?? 'Guest')).slice(0, 24) || 'Guest';
      if (st.status === 'waiting') {
        const ms = tc.initialSeconds !== null ? tc.initialSeconds * 1000 : Infinity;
        let next: RoomState = {
          ...st, guestName: name, status: 'playing', guestConnected: true, updatedAt: Date.now(),
          clocks: { w: ms, b: ms, lastAt: Date.now(), active: 'w', running: ms !== Infinity },
        };
        next = addMessage(next, 'system', `${name} joined. Colours: ${next.hostColor === 'w' ? `${next.hostName} (host) is White, ${name} is Black` : `${name} is White, ${next.hostName} (host) is Black`}.`);
        startedAtRef.current = Date.now();
        hostPublish(next);
      } else if (st.guestName === name || st.guestName === null) {
        hostPublish({ ...st, guestConnected: true, updatedAt: Date.now() });
      }
      return;
    }
    if (type === 'bye') {
      if (st.status === 'playing') hostPublish(addMessage({ ...st, guestConnected: false }, 'system', `${st.guestName ?? 'Guest'} disconnected. Waiting for reconnection…`));
      else if (st.status === 'waiting') hostPublish({ ...st, guestConnected: false });
      return;
    }
    if (type === 'move') {
      if (st.status === 'playing' && st.guestConnected) hostApplyMove(String(msg.from ?? ''), String(msg.to ?? ''), msg.promotion ? String(msg.promotion) : undefined, 'guest');
      return;
    }
    if (type === 'resign') {
      if (st.status === 'playing') hostFinish(st.hostColor, 'resignation');
      return;
    }
    if (type === 'draw-offer') {
      if (st.status !== 'playing' || st.drawOffer) return;
      hostPublish(addMessage({ ...st, drawOffer: 'guest' }, 'system', `${st.guestName ?? 'Guest'} offers a draw.`));
      return;
    }
    if (type === 'draw-response') {
      if (!st.drawOffer) return;
      if (st.drawOffer !== 'host') return;
      if (msg.accept) hostFinish(null, 'agreement');
      else hostPublish(addMessage({ ...st, drawOffer: null }, 'system', `${st.guestName ?? 'Guest'} declined the draw offer.`));
      return;
    }
    if (type === 'rematch-request') {
      if (st.status !== 'ended' || st.rematchOffer) return;
      hostPublish(addMessage({ ...st, rematchOffer: 'guest' }, 'system', `${st.guestName ?? 'Guest'} would like a rematch.`));
      return;
    }
    if (type === 'rematch-response') {
      if (st.status !== 'ended' || st.rematchOffer !== 'host') return;
      if (msg.accept) hostReset();
      else hostPublish(addMessage({ ...st, rematchOffer: null }, 'system', `${st.guestName ?? 'Guest'} declined the rematch.`));
      return;
    }
    if (type === 'rematch-accept') {
      if (st.status === 'ended' && st.rematchOffer === 'guest') hostReset();
      return;
    }
    if (type === 'chat') {
      const text = cleanChat(String(msg.text ?? ''));
      if (!text) return;
      hostPublish(addMessage(st, 'guest', text));
      return;
    }
  };

  // Host channel setup + heartbeat + timeout watchdog.
  useEffect(() => {
    if (role !== 'host' || !user) return;
    if (typeof BroadcastChannel === 'undefined') {
      setChannelError('This browser does not support BroadcastChannel, so local preview rooms cannot run here.');
      return;
    }
    let channel: BroadcastChannel;
    try {
      channel = new BroadcastChannel(`wzchess-room-${code}`);
    } catch {
      setChannelError('Could not open a local room channel in this browser.');
      return;
    }
    channelRef.current = channel;
    channel.onmessage = (e) => {
      if (e.data?.type === 'hello') {
        // If a different guest arrives while a game is in progress, tell them the room is full (hello handler ignores them silently otherwise).
        const st = hostStateRef.current;
        if (st && st.status === 'playing' && e.data.name && st.guestName && e.data.name !== st.guestName) {
          channel.postMessage({ type: 'full' });
          return;
        }
      }
      hostHandleMessageRef.current(e.data ?? {});
    };
    if (hostStateRef.current) channel.postMessage({ type: 'state', state: hostStateRef.current });
    const hb = window.setInterval(() => {
      const st = hostStateRef.current;
      if (!st) return;
      // Refresh connection status from guest heartbeat.
      if (st.guestConnected && lastGuestSeenRef.current > 0 && Date.now() - lastGuestSeenRef.current > 6500 && st.status === 'playing') {
        hostPublish({ ...addMessage(st, 'system', `${st.guestName ?? 'Guest'} lost connection. Waiting for reconnection…`), guestConnected: false });
      } else {
        channel.postMessage({ type: 'state', state: st });
      }
      // Clock timeout watchdog.
      const cur = hostStateRef.current;
      if (cur && cur.status === 'playing' && cur.clocks.running) {
        const remaining = liveClock(cur.clocks, cur.clocks.active, Date.now());
        if (remaining <= 0) hostApiRef.current?.finish(other(cur.clocks.active), 'timeout');
      }
    }, 700);
    return () => {
      window.clearInterval(hb);
      try { channel.postMessage({ type: 'host-bye' }); } catch { /* ignore */ }
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [role, code, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const guestNameRef = useRef(guestName);
  guestNameRef.current = guestName || joinEntry || 'Guest';

  // Guest channel setup.
  useEffect(() => {
    if (role !== 'guest') return;
    if (typeof BroadcastChannel === 'undefined') {
      setChannelError('This browser does not support BroadcastChannel, so local preview rooms cannot run here.');
      return;
    }
    let channel: BroadcastChannel;
    try {
      channel = new BroadcastChannel(`wzchess-room-${code}`);
    } catch {
      setChannelError('Could not open a local room channel in this browser.');
      return;
    }
    channelRef.current = channel;
    channel.onmessage = (e) => {
      const data = e.data ?? {};
      if (data.type === 'state') {
        lastStateAtRef.current = Date.now();
        setHostLeft(false);
        setRoom(data.state as RoomState);
      } else if (data.type === 'full') {
        setFullError(true);
      } else if (data.type === 'host-bye') {
        setHostLeft(true);
      }
    };
    const hello = () => channel.postMessage({ type: 'hello', name: guestNameRef.current, code });
    hello();
    const hb = window.setInterval(hello, 1800);
    return () => {
      window.clearInterval(hb);
      try { channel.postMessage({ type: 'bye' }); } catch { /* ignore */ }
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [role, code]);

  const guestSendRef = useRef<(msg: Record<string, unknown>) => void>(() => undefined);
  guestSendRef.current = (msg) => {
    try { channelRef.current?.postMessage(msg); } catch { /* ignore */ }
  };

  if (!code) return <div className="page"><Notice tone="warn">Invalid room code.</Notice></div>;

  if (role === 'none') {
    return (
      <div className="page">
        <PageHeader eyebrow="Private room" title={`Join room ${code}`} subtitle="You were invited to a private game. Local preview rooms work between two tabs of the same browser." />
        <div className="card card-pad max-w-lg">
          {channelError && <Notice tone="warn">{channelError}</Notice>}
          <form onSubmit={(e) => { e.preventDefault(); if (joinEntry.trim().length >= 2) { setGuestName(joinEntry.trim().slice(0, 24)); sessionStorage.setItem(`wzroom:${code}`, joinEntry.trim().slice(0, 24)); setRole('guest'); } }} className="flex flex-col gap-4">
            <Field label="Your display name" hint="Shown to your opponent. 2–24 characters."><input className="input" value={joinEntry} onChange={(e) => setJoinEntry(e.target.value)} maxLength={24} placeholder="Guest player" required autoFocus /></Field>
            <button type="submit" className="btn btn-primary btn-lg"><Play size={16} /> Join room {code}</button>
            <Link to="/play/online" className="btn btn-ghost">Back to Play Online</Link>
          </form>
        </div>
      </div>
    );
  }

  if (channelError) return <div className="page"><Notice tone="warn">{channelError}</Notice><Link to="/play/online" className="btn btn-secondary self-start"><ArrowLeft size={15} /> Back to Play Online</Link></div>;

  const isHost = role === 'host';
  const myColor = isHost ? room?.hostColor : room?.guestColor;
  const orientation: 'white' | 'black' = myColor === 'b' ? 'black' : 'white';
  const turn = room ? (room.fen.split(' ')[1] as Color) : 'w';
  const isMyTurn = Boolean(room && myColor && room.status === 'playing' && turn === myColor);
  const hostConnected = !hostLeft && Date.now() - lastStateAtRef.current < 6000;
  const opponentName = isHost ? room?.guestName ?? 'Waiting for a guest' : room?.hostName ?? 'Host';
  const inviteLink = `${window.location.origin}/play/online/room/${code}?join=1&name=`;
  const cs = room?.clocks;

  function copy(value: string, label: string) {
    copyText(value).then(() => { setCopied(label); setTimeout(() => setCopied(null), 1600); }).catch(() => undefined);
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault();
    const text = cleanChat(chatText);
    if (!text || !room) return;
    setChatText('');
    if (isHost) {
      const st = hostStateRef.current;
      if (st) hostPublish(addMessage(st, 'host', text));
    } else {
      guestSendRef.current({ type: 'chat', text });
    }
  }

  function guestMove(from: string, to: string, promotion?: string): boolean {
    if (!room || !isMyTurn || !hostConnected) return false;
    guestSendRef.current({ type: 'move', from, to, promotion });
    return true;
  }

  function hostBoardMove(from: string, to: string, promotion?: string): boolean {
    if (!isMyTurn) return false;
    return hostApplyMove(from, to, promotion, 'host');
  }

  function onBoardMove(from: string, to: string, promotion?: string): boolean {
    return isHost ? hostBoardMove(from, to, promotion) : guestMove(from, to, promotion);
  }

  function hostChatOrSystem(text: string, as: 'host' | 'system' = 'system') {
    const st = hostStateRef.current;
    if (st) hostPublish(addMessage(st, as, text));
  }

  const resultText = room?.result ? (room.result.winner === null ? `Draw — ${terminationLabel(room.result.reason)}` : `${room.result.winner === 'w' ? 'White' : 'Black'} wins — ${terminationLabel(room.result.reason)}`) : '';
  const hostHasOfferedDraw = room?.drawOffer === 'host';
  const guestHasOfferedDraw = room?.drawOffer === 'guest';
  const rematchMine = (isHost && room?.rematchOffer === 'host') || (!isHost && room?.rematchOffer === 'guest');
  const rematchTheirs = (isHost && room?.rematchOffer === 'guest') || (!isHost && room?.rematchOffer === 'host');

  const topColor: Color = orientation === 'white' ? 'b' : 'w';
  const bottomColor: Color = orientation === 'white' ? 'w' : 'b';
  const nameFor = (c: Color) => (room ? (c === room.hostColor ? `${room.hostName} (host)` : `${room.guestName ?? 'Guest'}`) : '');
  const clockFor = (c: Color) => (cs ? liveClock(cs, c, now) : Infinity);

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/play/online" className="btn btn-secondary btn-sm"><ArrowLeft size={14} /> Leave room</Link>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="badge badge-brand">Local preview room</span>
          <span className="badge font-mono tracking-wider">ROOM {code}</span>
          <span className="badge">{timeControlTitle(tc)}</span>
          <span className="badge">Unrated</span>
        </div>
      </div>

      {fullError && <Notice tone="warn" icon={<Info size={16} />}>This room already has two players. Ask the host for a new room code.</Notice>}
      {!isHost && hostLeft && <Notice tone="warn" icon={<WifiOff size={16} />}>The host left or refreshed the host tab. This room is no longer available. Ask the host to create a new room.</Notice>}
      {!isHost && !hostLeft && !hostConnected && <Notice tone="warn" icon={<WifiOff size={16} />}>Trying to reach the host tab… Keep this tab open and wait a moment. If the host closed their tab, the room has ended.</Notice>}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="min-w-0 w-full max-w-[760px] mx-auto xl:mx-0 flex flex-col gap-2.5">
          {/* Opponent strip */}
          <div className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 ${room?.status === 'playing' && cs?.active === topColor ? 'border-brand/60 bg-brandsoft/60' : 'border-line bg-surface'}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={nameFor(topColor)} color={topColor === 'w' ? '#e8ebe5' : '#3b463f'} size={40} />
              <div className="min-w-0"><div className="font-extrabold text-[14px] truncate">{nameFor(topColor) || (topColor === 'w' ? 'White' : 'Black')}</div><div className="text-[11.5px] text-muted flex items-center gap-1.5">{topColor === 'w' ? 'White' : 'Black'} · {isHost ? (room?.guestConnected ? <><Wifi size={12} className="text-brand" /> connected</> : <><WifiOff size={12} /> {room?.status === 'waiting' ? 'not joined yet' : 'disconnected'}</>) : (hostConnected ? <><Wifi size={12} className="text-brand" /> host connected</> : <><WifiOff size={12} /> host offline</>)}</div></div>
            </div>
            <div className={`rounded-xl px-3 py-1.5 border font-mono text-[17px] font-bold tabular-nums ${cs?.active === topColor && room?.status === 'playing' ? 'bg-surface border-brand/50' : 'bg-surface2 border-line text-muted'} ${Number.isFinite(clockFor(topColor)) && clockFor(topColor) < 20000 && cs?.active === topColor && room?.status === 'playing' ? '!text-danger !border-danger/50' : ''}`}>{Number.isFinite(clockFor(topColor)) ? formatClock(clockFor(topColor)) : '∞'}</div>
          </div>

          <div className="relative">
            <ChessBoard
              fen={room?.fen ?? START_FEN}
              orientation={orientation}
              onMove={onBoardMove}
              movableColor={room?.status === 'playing' && (isHost || hostConnected) ? myColor ?? 'none' : 'none'}
              lastMove={room?.lastMove ?? null}
              autoQueen={prefs?.autoQueen ?? false}
              showCoordinates={prefs?.showCoordinates ?? true}
              showLegalMoves={prefs?.showLegalMoves ?? true}
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              animate={prefs?.animations ?? true}
            />
            {room?.status === 'waiting' && isHost && (
              <div className="absolute inset-0 z-10 grid place-items-center p-4 bg-black/55 backdrop-blur-[2px] rounded-xl">
                <div className="w-full max-w-sm rounded-2xl bg-surface border border-line p-5 text-center shadow-2xl animate-pop">
                  <div className="w-11 h-11 mx-auto rounded-2xl bg-brandsoft text-brandink grid place-items-center mb-3"><Users size={21} /></div>
                  <div className="font-display font-semibold text-[23px] leading-tight">Waiting for a friend…</div>
                  <p className="text-[12.5px] text-muted mt-1.5 leading-relaxed">Open the join link in a second tab of this browser. Keep this host tab open to run the game.</p>
                  <div className="mt-4 rounded-xl border border-dashed border-linestrong bg-surface2 px-4 py-3 font-mono text-[26px] font-bold tracking-[0.22em]">{code}</div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(code, 'code')}>{copied === 'code' ? <Check size={13} /> : <Copy size={13} />} {copied === 'code' ? 'Copied code' : 'Copy code'}</button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => copy(inviteLink, 'link')}>{copied === 'link' ? <Check size={13} /> : <Link2 size={13} />} {copied === 'link' ? 'Copied link' : 'Copy join link'}</button>
                  </div>
                  <div className="mt-3 text-left rounded-lg bg-surface2 border border-line px-3 py-2 font-mono text-[10.5px] text-muted break-all">{inviteLink}YOURNAME</div>
                  <p className="text-[11px] text-muted mt-2">A second tab that only opens the link will ask for a guest name. Both tabs share this browser login.</p>
                </div>
              </div>
            )}
            {!isHost && room?.status === 'waiting' && (
              <div className="absolute inset-0 z-10 grid place-items-center p-4 bg-black/55 backdrop-blur-[2px] rounded-xl"><div className="rounded-2xl bg-surface border border-line px-5 py-4 text-center shadow-2xl"><div className="font-extrabold text-[15px]">Waiting for the host to start…</div></div></div>
            )}
            {room?.status === 'ended' && (
              <div className="absolute inset-x-3 bottom-3 z-10 rounded-2xl bg-surface/95 backdrop-blur border border-line shadow-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-up">
                <div><div className="font-extrabold text-[15px]">{resultText}</div><div className="text-[11.5px] text-muted mt-0.5">{isHost ? (savedGameId ? 'Saved to your archive · review it for free.' : 'Saving game…') : 'The host can save and review this game.'}</div></div>
                <div className="flex flex-wrap gap-2">
                  {isHost && savedGameId && <Link to={`/review/${savedGameId}?auto=1`} className="btn btn-secondary btn-sm">Review game</Link>}
                  {rematchTheirs && <button type="button" className="btn btn-primary btn-sm" onClick={() => { if (isHost) hostReset(); else guestSendRef.current({ type: 'rematch-response', accept: true }); }}><RefreshCw size={13} /> Accept rematch</button>}
                  {rematchTheirs && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (isHost) hostPublish(addMessage({ ...room, rematchOffer: null }, 'system', 'Host declined the rematch.')); else guestSendRef.current({ type: 'rematch-response', accept: false }); }}>Decline</button>}
                  {rematchMine && <span className="badge">Rematch offered…</span>}
                  {!rematchMine && !rematchTheirs && <button type="button" className="btn btn-primary btn-sm" disabled={!isHost && !hostConnected} onClick={() => { if (isHost) hostPublish(addMessage({ ...room, rematchOffer: 'host' }, 'system', `${room.hostName} offers a rematch.`)); else guestSendRef.current({ type: 'rematch-request' }); }}><RefreshCw size={13} /> {isHost ? 'Offer rematch' : 'Request rematch'}</button>}
                </div>
              </div>
            )}
          </div>

          {/* Self strip */}
          <div className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 ${room?.status === 'playing' && cs?.active === bottomColor ? 'border-brand/60 bg-brandsoft/60' : 'border-line bg-surface'}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={nameFor(bottomColor)} color={bottomColor === 'w' ? '#e8ebe5' : '#3b463f'} size={40} />
              <div className="min-w-0"><div className="font-extrabold text-[14px] truncate">{nameFor(bottomColor) || (bottomColor === 'w' ? 'White' : 'Black')}{bottomColor === myColor ? ' (you)' : ''}</div><div className="text-[11.5px] text-muted">{bottomColor === 'w' ? 'White' : 'Black'}{room?.status === 'waiting' && isHost ? ' · waiting for opponent' : ''}</div></div>
            </div>
            <div className={`rounded-xl px-3 py-1.5 border font-mono text-[17px] font-bold tabular-nums flex items-center gap-2 ${cs?.active === bottomColor && room?.status === 'playing' ? 'bg-surface border-brand/50' : 'bg-surface2 border-line text-muted'} ${Number.isFinite(clockFor(bottomColor)) && clockFor(bottomColor) < 20000 && cs?.active === bottomColor && room?.status === 'playing' ? '!text-danger !border-danger/50' : ''}`}><Clock3 size={14} className="opacity-60" />{Number.isFinite(clockFor(bottomColor)) ? formatClock(clockFor(bottomColor)) : '∞'}</div>
          </div>
        </div>

        <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[760px] mx-auto xl:mx-0">
          <div className="panel p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-extrabold text-[13.5px]">{isHost ? 'You are the host' : 'You are the guest'}</div>
              {room?.status === 'playing' && <span className={`badge ${isMyTurn ? 'badge-brand' : ''}`}>{isMyTurn ? 'Your turn' : `${opponentName}'s turn`}</span>}
            </div>
            <p className="text-[12px] text-muted mt-1.5 leading-relaxed">{isHost ? 'Your tab validates every move and runs the clocks. Keep it open.' : 'Your moves are sent to the host tab, which validates them and returns the new position. Small delay is normal.'}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(window.location.origin + window.location.pathname + `?join=1&name=`, 'link')}><Link2 size={13} /> Copy invite link</button>
              {isHost && room?.status === 'waiting' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(code, 'code')}><Copy size={13} /> Copy code</button>}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmResign(true)} disabled={room?.status !== 'playing'}><X size={13} /> Resign</button>
              {room?.status === 'playing' && (
                isHost ? (
                  guestHasOfferedDraw ? (
                    <><button type="button" className="btn btn-primary btn-sm" onClick={() => hostFinish(null, 'agreement')}>Accept draw</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => hostChatOrSystem('Host declined the draw offer.')}>Decline</button></>
                  ) : hostHasOfferedDraw ? <span className="badge">Draw offered…</span> : <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const st = hostStateRef.current; if (st) hostPublish(addMessage({ ...st, drawOffer: 'host' }, 'system', `${st.hostName} offers a draw.`)); }}>Offer draw</button>
                ) : hostHasOfferedDraw ? (
                  <><button type="button" className="btn btn-primary btn-sm" onClick={() => guestSendRef.current({ type: 'draw-response', accept: true })}>Accept draw</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => guestSendRef.current({ type: 'draw-response', accept: false })}>Decline</button></>
                ) : guestHasOfferedDraw ? <span className="badge">Draw offered…</span> : <button type="button" className="btn btn-secondary btn-sm" onClick={() => guestSendRef.current({ type: 'draw-offer' })}>Offer draw</button>
              )}
            </div>
          </div>

          <div className="panel overflow-hidden flex flex-col" style={{ minHeight: 360 }}>
            <div className="panel-head !py-3.5">
              <div className="panel-title flex items-center gap-2"><MessageSquare size={15} /> Room chat</div>
              <button type="button" className="btn btn-ghost btn-sm" disabled={reported} onClick={() => { if (user) { reportUser(user.id, null, opponentName, 'In-game conduct', `Reported from private room ${code}.`); setReported(true); } }}><ShieldAlert size={13} /> {reported ? 'Reported' : 'Report player'}</button>
            </div>
            <div className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-2 max-h-[300px] min-h-[200px]">
              {(room?.messages ?? []).map((m) => (
                m.from === 'system' ? (
                  <div key={m.id} className="text-center text-[11px] text-muted py-0.5">{m.text}</div>
                ) : (
                  <div key={m.id} className={`chat-bubble !text-[12.5px] !py-2 !px-3 ${(isHost && m.from === 'host') || (!isHost && m.from === 'guest') ? 'me' : 'bot'}`}>{m.text}</div>
                )
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={sendChat} className="flex items-center gap-2 p-3 border-t border-line">
              <input className="input !py-2 !text-[13px]" value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={240} placeholder={room?.guestName || !isHost ? 'Say good luck…' : 'Chat opens when your guest joins…'} disabled={isHost && !room?.guestName} />
              <button type="submit" className="btn btn-primary btn-icon" disabled={!chatText.trim() || (isHost && !room?.guestName)} aria-label="Send message"><Send size={15} /></button>
            </form>
          </div>

          <Notice tone="neutral" icon={<Info size={15} />}>Local preview room: real-time between two tabs in this browser only. Chat is filtered for basic abuse. For internet play, Supabase realtime and server validation must be enabled.</Notice>
        </aside>
      </div>

      <Modal open={confirmResign} onClose={() => setConfirmResign(false)} title="Resign this game?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setConfirmResign(false)}>Keep playing</button><button type="button" className="btn btn-danger" onClick={() => { setConfirmResign(false); if (isHost) hostFinish(other(room!.hostColor), 'resignation'); else guestSendRef.current({ type: 'resign' }); }}>Yes, resign</button></>}>
        <p className="text-[14px] text-inksoft">Resigning ends the game immediately for both players. {isHost ? 'The game will be saved as a loss to your archive.' : 'The host tab records the result.'}</p>
      </Modal>
    </div>
  );
}
