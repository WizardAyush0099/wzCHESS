import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, ArrowRight, Bot, Check, ChevronDown, ChevronRight, Clock3, Crown, Dices, FlaskConical, Globe2, Info, Lock, Play, Plus,
  Settings2, Shield, Swords, Target, Trash2, Trophy, Users, Wand2, Zap,
} from 'lucide-react';
import type { CustomBot, TimeControl } from '../types';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { mutateDB } from '../lib/db';
import { START_FEN, TIME_CONTROLS, customTimeControl, getTimeControl, timeControlTitle, uid } from '../lib/chess';
import { SKILL_LEVELS, difficultyOptionsForBot } from '../lib/engine';
import { BOT_PROFILES, customBotToProfile, formatBotElo, pickLine } from '../data/bots';
import { OPENINGS, OPENING_BY_ID } from '../data/openings';
import GameRoom, { type GameRoomConfig, type VariantId } from '../components/GameRoom';
import ChessBoard from '../components/Board';
import { Avatar, Field, Modal, Notice, PageHeader, Segmented, Toggle } from '../components/ui';

/* ------------------------------ Play hub ------------------------------ */

function playRowLabel(tc: TimeControl): string {
  if (tc.category === 'unlimited') return 'Unlimited';
  const mins = Math.round((tc.initialSeconds ?? 0) / 60);
  return tc.incrementSeconds > 0 ? `${mins} + ${tc.incrementSeconds} min` : `${mins} min`;
}

export function PlayHubPage() {
  const { user, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const prefs = user ? db.preferences[user.id] : null;
  const defaultTc = prefs?.defaultTimeControl && TIME_CONTROLS.some((t) => t.id === prefs.defaultTimeControl) ? prefs.defaultTimeControl : '10+0';
  const [tcId, setTcId] = useState(defaultTc);
  const [expanded, setExpanded] = useState(false);
  const [started, setStarted] = useState<{ config: GameRoomConfig; key: number } | null>(null);
  if (!user) return null;

  function startGame() {
    if (!user) return;
    const tc = getTimeControl(tcId);
    const preset = SKILL_LEVELS[3];
    const pref = prefs?.preferredColor ?? 'random';
    const myColor: 'w' | 'b' = pref === 'white' ? 'w' : pref === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
    setStarted({
      key: Date.now(),
      config: {
        mode: 'computer', variant: 'standard', skill: preset, playerColor: myColor, playerName: user.displayName,
        opponentName: `Stockfish · ${preset.label.replace(/^Level \d+ · /, '')}`, opponentAvatar: null, timeControl: tc,
        hintsDefault: false, save: true, contextLabel: `Quick Game · ${timeControlTitle(tc)}`, backTo: '/play', backLabel: 'New game',
      },
    });
  }

  function openOnline() {
    if (isGuest) {
      navigate('/sign-in');
      return;
    }
    navigate('/play/online');
  }

  if (started) {
    return (
      <div className="page">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStarted(null)}><ArrowLeft size={14} /> New game</button>
          <div className="text-[12px] text-muted">Quick game · unrated · saved automatically</div>
        </div>
        <GameRoom key={started.key} config={started.config} />
      </div>
    );
  }

  const rows = [
    { label: 'Tournaments', emoji: '🏆', onClick: () => navigate('/tournaments') },
    { label: 'Play a Friend', emoji: '👥', onClick: openOnline },
    { label: 'Play Bots', emoji: '🤖', onClick: () => navigate('/play/bots') },
    { label: 'Play Coach', emoji: '🧑‍🏫', onClick: () => navigate('/coaches') },
  ];
  const extraRows = [
    { label: 'Custom Game', emoji: '⚙️', onClick: () => navigate('/play/computer') },
    { label: 'Play in Person', emoji: '📱', onClick: () => navigate('/play/local') },
  ];
  const rowClass = 'w-full h-14 rounded-xl bg-surface2 border border-line hover:border-linestrong font-extrabold text-[18px] tracking-tight flex items-center justify-center gap-2.5 transition-colors';

  return (
    <div className="max-w-[440px] mx-auto flex flex-col gap-2.5 py-1">
      <div className="flex items-center gap-2 px-1 mb-2">
        <button type="button" className="btn btn-ghost btn-icon btn-sm -ml-1" onClick={() => navigate('/dashboard')} aria-label="Back to home"><ArrowLeft size={20} /></button>
        <h1 className="text-[20px] font-extrabold tracking-tight flex items-center gap-2"><span aria-hidden="true">♟️</span> New Game</h1>
      </div>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[20px] pointer-events-none" aria-hidden="true">⏱️</span>
        <select aria-label="Time control" value={tcId} onChange={(e) => setTcId(e.target.value)} className="w-full h-14 rounded-xl bg-surface2 border border-line pl-12 pr-10 text-center appearance-none font-extrabold text-[19px] text-ink cursor-pointer focus:border-brand outline-none">
          {TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{playRowLabel(t)} · {t.category}</option>)}
        </select>
        <ChevronDown size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      </div>
      <button type="button" onClick={startGame} className="w-full h-14 rounded-xl bg-brand hover:bg-brandstrong text-white font-extrabold text-[20px] tracking-tight transition-colors">Start Game</button>
      <div className="h-1.5" />
      {rows.map((r) => (
        <button key={r.label} type="button" onClick={r.onClick} className={rowClass}>
          <span aria-hidden="true" className="text-[20px] leading-none">{r.emoji}</span> {r.label}
        </button>
      ))}
      <button type="button" onClick={() => setExpanded((v) => !v)} aria-label={expanded ? 'Show fewer options' : 'Show more options'} aria-expanded={expanded} className="h-9 grid place-items-center text-muted hover:text-ink transition-colors">
        <ChevronDown size={22} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      {expanded && extraRows.map((r) => (
        <button key={r.label} type="button" onClick={r.onClick} className={rowClass}>
          <span aria-hidden="true" className="text-[20px] leading-none">{r.emoji}</span> {r.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Play Computer ------------------------------ */

function lineForColor(moves: string[], color: 'w' | 'b'): string[] {
  let n = moves.length;
  if (color === 'w' && n % 2 === 1) n -= 1;
  if (color === 'b' && n % 2 === 0) n -= 1;
  return moves.slice(0, Math.max(0, n));
}

export function PlayComputerPage() {
  const { user } = useAuth();
  const db = useDB();
  const [params] = useSearchParams();
  const prefs = user ? db.preferences[user.id] : null;
  const openingParam = params.get('opening');
  const openingDefault = openingParam && OPENING_BY_ID[openingParam] ? openingParam : 'italian';
  const [level, setLevel] = useState(4);
  const [color, setColor] = useState<'white' | 'black' | 'random'>(prefs?.preferredColor ?? 'random');
  const [tcId, setTcId] = useState(prefs?.defaultTimeControl && TIME_CONTROLS.some((t) => t.id === prefs.defaultTimeControl) ? prefs.defaultTimeControl : '10+0');
  const [customTc, setCustomTc] = useState(false);
  const [customMinutes, setCustomMinutes] = useState(10);
  const [customIncrement, setCustomIncrement] = useState(5);
  const [positionType, setPositionType] = useState<'standard' | 'opening' | 'fen'>(openingParam ? 'opening' : 'standard');
  const [openingId, setOpeningId] = useState(openingDefault);
  const [fenInput, setFenInput] = useState('');
  const [hints, setHints] = useState(true);
  const [adaptive, setAdaptive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState<{ config: GameRoomConfig; key: number } | null>(null);
  if (!user) return null;

  const opening = OPENING_BY_ID[openingId];
  const fenCheck = useMemo(() => {
    if (positionType !== 'fen') return { valid: true, fen: START_FEN, error: null as string | null };
    const raw = fenInput.trim();
    if (!raw) return { valid: false, fen: START_FEN, error: 'Paste a FEN to use a custom position.' };
    try {
      const c = new Chess(raw);
      if (c.isGameOver()) return { valid: false, fen: c.fen(), error: 'That position is already over (checkmate, stalemate or draw).' };
      return { valid: true, fen: c.fen(), error: null };
    } catch {
      return { valid: false, fen: START_FEN, error: 'That FEN is not a legal chess position.' };
    }
  }, [positionType, fenInput]);

  const previewColor: 'w' | 'b' = color === 'white' ? 'w' : color === 'black' ? 'b' : 'w';
  const previewFen = useMemo(() => {
    if (positionType === 'fen' && fenCheck.valid) return fenCheck.fen;
    if (positionType === 'opening' && opening) {
      try {
        const c = new Chess(START_FEN);
        for (const m of lineForColor(opening.moves, previewColor)) c.move(m);
        return c.fen();
      } catch {
        return START_FEN;
      }
    }
    return START_FEN;
  }, [positionType, fenCheck, opening, previewColor]);

  function start() {
    if (!user) return;
    setError(null);
    let myColor: 'w' | 'b' = color === 'white' ? 'w' : color === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
    let baseFen = START_FEN;
    let openingMoves: string[] | undefined;
    if (positionType === 'fen') {
      if (!fenCheck.valid) return setError(fenCheck.error);
      baseFen = fenCheck.fen;
    } else if (positionType === 'opening' && opening) {
      openingMoves = lineForColor(opening.moves, myColor);
    }
    // Adaptive difficulty uses only real recorded games against bots/computer.
    let effectiveLevel = level;
    let adaptationNote = '';
    if (adaptive) {
      const recent = db.games.filter((g) => g.userId === user.id && (g.source === 'computer' || g.source === 'bot') && g.variant === 'standard').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
      if (recent.length === 3 && recent.every((g) => g.result === 'win') && level < 10) {
        effectiveLevel = level + 1;
        adaptationNote = 'Increased one level after 3 wins in a row.';
      } else if (recent.length === 3 && recent.every((g) => g.result === 'loss') && level > 1) {
        effectiveLevel = level - 1;
        adaptationNote = 'Reduced one level after 3 losses in a row.';
      }
    }
    const preset = SKILL_LEVELS[effectiveLevel - 1];
    const timeControl: TimeControl = customTc ? customTimeControl(Math.max(1, customMinutes), Math.max(0, customIncrement)) : getTimeControl(tcId);
    const config: GameRoomConfig = {
      mode: 'computer', variant: 'standard', skill: preset, playerColor: myColor, playerName: user.displayName,
      opponentName: `Stockfish · ${preset.label.replace(/^Level \d+ · /, '')}`, opponentAvatar: null, timeControl,
      hintsDefault: hints, save: true, contextLabel: `Play Computer · Level ${effectiveLevel}`, backTo: '/play/computer', backLabel: 'New setup',
    };
    if (adaptationNote) setError(null);
    setStarted({ config, key: Date.now() });
  }

  if (started) {
    return (
      <div className="page">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStarted(null)}><ArrowLeft size={14} /> Change setup</button>
          <div className="text-[12px] text-muted">Practice game · unrated · saved automatically</div>
        </div>
        <GameRoom key={started.key} config={started.config} />
      </div>
    );
  }

  const preset = SKILL_LEVELS[level - 1];
  return (
    <div className="page">
      <PageHeader eyebrow="Play Computer" title="Face Stockfish at your level." subtitle="Real Stockfish 19 Lite runs in a Web Worker in your browser. Strength levels are estimated difficulty, not official FIDE ratings. Practice games never change your chess ratings." actions={<Link to="/play/bots" className="btn btn-secondary"><Bot size={15} /> Prefer personality? Try Bot Arena</Link>} />
      {error && <Notice tone="warn">{error}</Notice>}
      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-4">
          <section className="card card-pad">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div><h2 className="text-[16px] font-extrabold">Opponent strength</h2><p className="text-[12.5px] text-muted mt-0.5">Level {level} of 10 · estimated strength {preset.elo}</p></div>
              <span className="badge badge-brand">Skill {preset.skill}/20 · depth {preset.depth}</span>
            </div>
            <input type="range" min={1} max={10} step={1} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="w-full accent-[var(--brand)]" aria-label="Opponent level" />
            <div className="flex justify-between text-[10.5px] font-bold text-muted mt-1 px-0.5"><span>1 · Novice</span><span>5 · Club</span><span>10 · Maximum</span></div>
            <div className="mt-3 rounded-xl bg-surface2 border border-line px-4 py-3 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-surface border border-line grid place-items-center flex-none"><Bot size={17} className="text-brand" /></span>
              <div><div className="font-extrabold text-[13.5px]">{preset.label}</div><div className="text-[12.5px] text-muted mt-0.5">{preset.description}</div></div>
            </div>
            <div className="mt-4 rounded-xl border border-line px-4 py-3 flex items-center justify-between gap-3">
              <div><div className="font-bold text-[13px]">Adaptive difficulty</div><div className="text-[12px] text-muted mt-0.5">After 3 straight wins, play one level higher next game. After 3 straight losses, one level lower.</div></div>
              <Toggle checked={adaptive} onChange={setAdaptive} label="Adaptive difficulty" />
            </div>
          </section>

          <section className="card card-pad grid sm:grid-cols-2 gap-5">
            <div>
              <div className="label">Your colour</div>
              <Segmented value={color} onChange={setColor} options={[{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }, { value: 'random', label: 'Random' }]} className="w-full" />
              <p className="hint">Random colour is chosen fairly when the game starts.</p>
            </div>
            <div>
              <div className="label">Time control</div>
              <select className="select" value={customTc ? 'custom' : tcId} onChange={(e) => { if (e.target.value === 'custom') setCustomTc(true); else { setCustomTc(false); setTcId(e.target.value); } }}>
                {TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}
                <option value="custom">Custom time control…</option>
              </select>
              {customTc && (
                <div className="grid grid-cols-2 gap-2 mt-2.5">
                  <label className="text-[11.5px] font-bold text-muted">Minutes<input type="number" min={1} max={180} className="input mt-1" value={customMinutes} onChange={(e) => setCustomMinutes(Number(e.target.value))} /></label>
                  <label className="text-[11.5px] font-bold text-muted">Increment (s)<input type="number" min={0} max={60} className="input mt-1" value={customIncrement} onChange={(e) => setCustomIncrement(Number(e.target.value))} /></label>
                </div>
              )}
              <p className="hint">Unlimited has no clock. Increment is added after every move.</p>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="text-[16px] font-extrabold">Starting position</h2>
            <p className="text-[12.5px] text-muted mt-0.5 mb-4">Start from the standard position, practise an opening, or build any legal position with a FEN.</p>
            <Segmented value={positionType} onChange={setPositionType} options={[{ value: 'standard', label: 'Standard' }, { value: 'opening', label: 'Opening' }, { value: 'fen', label: 'Custom FEN' }]} />
            {positionType === 'opening' && (
              <div className="mt-4 flex flex-col gap-3">
                <Field label="Opening to practise" hint="You play the opening line for your chosen colour, then continue against Stockfish.">
                  <select className="select" value={openingId} onChange={(e) => setOpeningId(e.target.value)}>
                    {OPENINGS.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.eco}) · {o.side === 'black' ? 'for Black' : o.side === 'white' ? 'for White' : 'either side'}</option>)}
                  </select>
                </Field>
                {opening && <div className="rounded-xl bg-surface2 border border-line px-4 py-3 text-[12.5px] text-inksoft leading-relaxed"><b>{opening.name}</b> — {opening.description}</div>}
              </div>
            )}
            {positionType === 'fen' && (
              <div className="mt-4 flex flex-col gap-2.5">
                <Field label="FEN position" hint="Side to move, castling rights, en passant square and move counters are read from the FEN. If it is Black to move, Stockfish moves first.">
                  <textarea className={`textarea font-mono !text-[12.5px] ${fenCheck.valid ? '' : '!border-danger'}`} value={fenInput} onChange={(e) => setFenInput(e.target.value)} placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" rows={2} />
                </Field>
                {fenCheck.error && <div className="text-[12px] text-danger font-semibold">{fenCheck.error}</div>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFenInput('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 3 4')}>Italian position</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFenInput('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1')}>King + pawn endgame</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFenInput('')}>Clear</button>
                </div>
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-[13px] font-semibold text-inksoft cursor-pointer"><input type="checkbox" checked={hints} onChange={(e) => setHints(e.target.checked)} className="accent-[var(--brand)] w-4 h-4" /> Enable move hints during the game</label>
            <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={positionType === 'fen' && !fenCheck.valid}><Play size={16} fill="currentColor" /> Start game</button>
          </div>
        </div>

        <aside className="card card-pad xl:sticky xl:top-6">
          <div className="section-title mb-3">Starting position preview</div>
          <ChessBoard fen={previewFen} orientation={previewColor === 'w' ? 'white' : 'black'} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} showCoordinates={prefs?.showCoordinates ?? true} />
          <div className="mt-4 flex flex-col gap-2 text-[12.5px]">
            <div className="flex items-center justify-between"><span className="text-muted">Opponent</span><span className="font-bold">Stockfish · Level {level}</span></div>
            <div className="flex items-center justify-between"><span className="text-muted">Strength</span><span className="font-bold">{preset.elo} estimate</span></div>
            <div className="flex items-center justify-between"><span className="text-muted">Clock</span><span className="font-bold">{customTc ? `${customMinutes} + ${customIncrement}` : timeControlTitle(getTimeControl(tcId))}</span></div>
            <div className="flex items-center justify-between"><span className="text-muted">Rated</span><span className="font-bold">No · practice game</span></div>
          </div>
          <div className="divider my-4" />
          <div className="flex items-start gap-2.5 text-[12px] text-muted leading-relaxed"><Info size={15} className="flex-none mt-0.5" /><span>The game is saved to your archive when it ends. Full Stockfish review is free and unlimited. MR Ayush in Bot Arena uses a stronger, deeper configuration than level 10.</span></div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Bot Arena ------------------------------ */

const EMOJI_AVATARS = ['🤖', '🦁', '🐉', '🦊', '🦉', '🐺', '👑', '🥷', '🧙', '🤡', '🐯', '🦈', '🐼', '🦅', '♟️', '⚡'];
const BOT_COLORS = ['#1f925d', '#e0a526', '#3a7bc4', '#7a5bc7', '#d14a45', '#0f8b8d', '#b5623c', '#d77a2b'];
const DIALOGUE_STYLES = ['Friendly', 'Competitive', 'Dramatic', 'Silent'] as const;
const BOT_STYLES = ['Balanced', 'Aggressive', 'Defensive', 'Positional', 'Tactical', 'Tricky'] as const;
const BOT_OPENINGS = ['Any opening', '1.e4 focus', '1.d4 focus', '1.c4 focus', '1.Nf3 focus', 'Sicilian setups', 'Caro-Kann setups'];

function emptyBotForm(): Omit<CustomBot, 'id' | 'userId' | 'createdAt'> {
  return { name: '', avatar: '🤖', color: BOT_COLORS[0], elo: 1400, style: 'Balanced', aggression: 55, defense: 55, tactical: 55, randomness: 30, opening: 'Any opening', dialogueStyle: 'Friendly' };
}

function BotPortrait({ bot, size = 64 }: { bot: { image?: string; avatar?: string; accent?: string; name: string }; size?: number }) {
  if (bot.image) return <img src={bot.image} alt={bot.name} className="rounded-2xl object-cover flex-none" style={{ width: size, height: size, background: 'var(--surface-2)' }} />;
  return <span className="rounded-2xl grid place-items-center flex-none border" style={{ width: size, height: size, fontSize: size * 0.48, background: `${bot.accent ?? '#1f925d'}1c`, borderColor: `${bot.accent ?? '#1f925d'}44` }}>{bot.avatar ?? '🤖'}</span>;
}

export function BotArenaPage() {
  const { user } = useAuth();
  const db = useDB();
  const [challenge, setChallenge] = useState<{ profile: ReturnType<typeof customBotToProfile>; emoji: string | null } | null>(null);
  const [challengeColor, setChallengeColor] = useState<'white' | 'black' | 'random'>('random');
  const [challengeTc, setChallengeTc] = useState('10+0');
  const [started, setStarted] = useState<{ config: GameRoomConfig; key: number } | null>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [form, setForm] = useState(emptyBotForm());
  const [formError, setFormError] = useState<string | null>(null);
  if (!user) return null;

  const customBots = db.customBots.filter((b) => b.userId === user.id);
  const mrAyush = BOT_PROFILES.find((b) => b.id === 'mr-ayush')!;
  const others = BOT_PROFILES.filter((b) => b.id !== 'mr-ayush');

  function beginChallenge() {
    if (!challenge || !user) return;
    const bot = challenge.profile;
    const myColor: 'w' | 'b' = challengeColor === 'white' ? 'w' : challengeColor === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
    const config: GameRoomConfig = {
      mode: 'bot', variant: 'standard', bot, playerColor: myColor, playerName: user.displayName, opponentName: bot.name,
      opponentAvatar: bot.image || null, opponentEmoji: bot.image ? null : challenge.emoji ?? bot.avatar ?? null,
      botId: bot.id, timeControl: getTimeControl(challengeTc), hintsDefault: false, save: true, contextLabel: `Bot Arena · ${bot.name}`,
      backTo: '/play/bots', backLabel: 'Back to Arena',
    };
    setChallenge(null);
    setStarted({ config, key: Date.now() });
  }

  function saveCustomBot() {
    setFormError(null);
    if (form.name.trim().length < 2) return setFormError('Give your bot a name with at least 2 characters.');
    if (customBots.length >= 20) return setFormError('You can keep up to 20 custom bots.');
    const bot: CustomBot = { ...form, name: form.name.trim().slice(0, 28), id: uid('cb'), userId: user!.id, createdAt: new Date().toISOString() };
    mutateDB((draft) => { draft.customBots.unshift(bot); });
    setCreatorOpen(false);
    setForm(emptyBotForm());
  }

  if (started) {
    return (
      <div className="page">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStarted(null)}><ArrowLeft size={14} /> Back to Bot Arena</button>
          <div className="text-[12px] text-muted">Bot game · unrated · saved automatically</div>
        </div>
        <GameRoom key={started.key} config={started.config} />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader eyebrow="wzChess Bot Arena" title="Pick your opponent. Mind their personality." subtitle="Six characters, six styles, one final boss. Bot ratings are estimated difficulty levels, not official FIDE ratings. Bot games are unrated and saved to your archive." actions={<button type="button" className="btn btn-primary" onClick={() => setCreatorOpen(true)}><Plus size={16} /> Create a bot</button>} />

      {/* MR Ayush feature */}
      <section className="card overflow-hidden">
        <div className="p-4 sm:p-6 grid lg:grid-cols-[1.15fr_.85fr] gap-5 items-center">
          <div>
            <div className="badge badge-brand mb-3"><Crown size={12} /> Final boss · Engine Maximum</div>
            <div className="flex items-center gap-4">
              <img src={mrAyush.image} alt="MR Ayush" className="w-20 h-20 sm:w-24 sm:h-24 rounded-[12px] object-cover border border-line" />
              <div>
                <div className="font-extrabold text-[26px] sm:text-[34px] leading-none tracking-tight">MR Ayush</div>
                <div className="text-[12px] font-extrabold tracking-[0.12em] text-brand mt-2">THE UNBEATABLE</div>
              </div>
            </div>
            <p className="text-[13.5px] text-inksoft leading-relaxed mt-3 max-w-[58ch]">{mrAyush.description}</p>
            <div className="flex flex-wrap gap-1.5 mt-3 text-[11.5px] font-bold">
              <span className="badge">Estimated: {mrAyush.estimatedElo}</span>
              <span className="badge">Skill 20/20 · depth 22 · 2.8s search</span>
              <span className="badge">No weakening · no takeback handicap</span>
            </div>
          </div>
          <div className="rounded-[10px] p-4 bg-surface2 border border-line">
            <div className="section-title mb-2">MR Ayush says</div>
            <p className="text-[13.5px] leading-relaxed">“{mrAyush.intro[0]}”</p>
            <button type="button" className="btn btn-primary w-full mt-4" onClick={() => { setChallenge({ profile: mrAyush, emoji: null }); setChallengeColor('random'); setChallengeTc('10+0'); }}><Swords size={16} /> Challenge MR Ayush</button>
            <div className="text-[11px] text-muted mt-2.5 text-center">Genuine maximum settings of the bundled Stockfish build. No artificial mistakes.</div>
          </div>
        </div>
      </section>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {others.map((bot) => (
          <article key={bot.id} className="card card-hover overflow-hidden flex flex-col">
            <div className="p-5 flex-1">
              <div className="flex items-start gap-3.5">
                <BotPortrait bot={bot} size={68} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap"><h3 className="text-[17px] font-extrabold tracking-tight">{bot.name}</h3><span className="badge" style={{ color: bot.accent, borderColor: `${bot.accent}55`, background: `${bot.accent}14` }}>{bot.estimatedElo}</span></div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] mt-1" style={{ color: bot.accent }}>{bot.title}</div>
                  <div className="text-[12px] text-muted mt-1">{bot.style} · {bot.difficulty}</div>
                </div>
              </div>
              <p className="text-[13px] text-inksoft leading-relaxed mt-3.5">{bot.description}</p>
              <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5 mt-3.5 text-[12.5px] text-muted italic leading-relaxed">“{bot.intro[0]}”</div>
            </div>
            <div className="px-5 pb-5 flex items-center gap-2">
              <button type="button" className="btn btn-primary flex-1" onClick={() => { setChallenge({ profile: bot, emoji: null }); setChallengeColor('random'); setChallengeTc('10+0'); }}><Play size={15} /> Play {bot.name.split(' ')[0]}</button>
              <span className="text-[11px] text-muted whitespace-nowrap">{bot.shortBio.split('.')[0]}</span>
            </div>
          </article>
        ))}
      </div>

      {/* Custom bots */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div><h2 className="text-[17px] font-extrabold tracking-tight">Your custom bots</h2><p className="text-[12.5px] text-muted mt-0.5">Build an opponent with its own name, avatar, style, strength and dialogue. Saved to your account and playable anytime.</p></div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreatorOpen(true)}><Wand2 size={14} /> New custom bot</button>
        </div>
        {customBots.length === 0 ? (
          <button type="button" onClick={() => setCreatorOpen(true)} className="w-full rounded-2xl border border-dashed border-linestrong bg-surface/50 hover:bg-surface transition-colors p-7 text-center">
            <span className="w-11 h-11 mx-auto rounded-2xl bg-brandsoft text-brandink grid place-items-center mb-3"><Plus size={20} /></span>
            <div className="font-extrabold text-[14px]">Create your first bot</div>
            <div className="text-[12.5px] text-muted mt-1">Choose an emoji avatar, estimated Elo, aggression, randomness and dialogue style.</div>
          </button>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {customBots.map((cb) => {
              const profile = customBotToProfile(cb);
              return (
                <article key={cb.id} className="card p-4 flex items-center gap-3.5">
                  <BotPortrait bot={{ avatar: cb.avatar, accent: cb.color, name: cb.name }} size={56} />
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-[14.5px] truncate">{cb.name}</div>
                    <div className="text-[12px] text-muted mt-0.5">Est. ~{cb.elo} · {cb.style} · {cb.dialogueStyle}</div>
                    <div className="text-[11px] text-muted mt-0.5 truncate">{cb.opening} · randomness {cb.randomness}%</div>
                    <div className="flex gap-1.5 mt-2">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => { setChallenge({ profile, emoji: cb.avatar }); setChallengeColor('random'); setChallengeTc('10+0'); }}><Play size={13} /> Play</button>
                      <button type="button" className="btn btn-ghost btn-icon btn-sm text-danger" onClick={() => mutateDB((draft) => { draft.customBots = draft.customBots.filter((b) => b.id !== cb.id); })} aria-label={`Delete ${cb.name}`}><Trash2 size={14} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Challenge modal */}
      <Modal open={Boolean(challenge)} onClose={() => setChallenge(null)} title={challenge ? `Challenge ${challenge.profile.name}` : ''} size="md"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setChallenge(null)}>Cancel</button><button type="button" className="btn btn-primary" onClick={beginChallenge}><Swords size={15} /> Start game</button></>}>
        {challenge && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3.5">
              {challenge.profile.image ? <img src={challenge.profile.image} alt={challenge.profile.name} className="w-16 h-16 rounded-2xl object-cover" /> : <BotPortrait bot={{ avatar: challenge.emoji ?? challenge.profile.avatar, accent: challenge.profile.accent, name: challenge.profile.name }} size={64} />}
              <div><div className="font-extrabold text-[18px]">{challenge.profile.name} <span className="text-[12px] font-bold text-muted">· Est. {challenge.profile.estimatedElo}</span></div><div className="text-[12.5px] text-muted mt-0.5">{challenge.profile.style}</div><div className="text-[11.5px] text-muted mt-0.5">Skill {challenge.profile.engine.skill}/20 · depth {challenge.profile.engine.depth} · {challenge.profile.engine.movetime}ms{challenge.profile.engine.skill === 20 && challenge.profile.engine.depth >= 22 ? ' · MAXIMUM' : ''}</div></div>
            </div>
            <div className="chat-bubble bot">{pickLine(challenge.profile.intro)}</div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><div className="label">Your colour</div><Segmented value={challengeColor} onChange={setChallengeColor} options={[{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }, { value: 'random', label: 'Random' }]} /></div>
              <Field label="Time control"><select className="select" value={challengeTc} onChange={(e) => setChallengeTc(e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
            </div>
            <Notice tone="neutral" icon={<Info size={15} />}>Bot games are unrated and never affect your chess ratings. Takebacks are limited to 3 per game. Every finished game is saved and can be reviewed for free.</Notice>
          </div>
        )}
      </Modal>

      {/* Custom bot creator */}
      <Modal open={creatorOpen} onClose={() => setCreatorOpen(false)} title="Create a custom bot" size="lg"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setCreatorOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={saveCustomBot}><Check size={15} /> Save bot</button></>}>
        <div className="flex flex-col gap-4">
          {formError && <Notice tone="warn">{formError}</Notice>}
          <div className="grid sm:grid-cols-[1fr_auto] gap-4 items-end">
            <Field label="Bot name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={28} placeholder="e.g. Captain Fork" /></Field>
            <div><div className="label">Avatar</div><div className="flex items-center gap-2"><BotPortrait bot={{ avatar: form.avatar, accent: form.color, name: form.name || 'Bot' }} size={44} /><div className="flex flex-wrap gap-1 max-w-[250px]">{EMOJI_AVATARS.map((e) => <button key={e} type="button" onClick={() => setForm({ ...form, avatar: e })} className={`w-7 h-7 rounded-lg grid place-items-center text-[15px] border ${form.avatar === e ? 'border-brand bg-brandsoft' : 'border-line hover:bg-surface2'}`} aria-label={`Avatar ${e}`}>{e}</button>)}</div></div></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Estimated difficulty (Elo)" hint="Estimated difficulty, not an official FIDE rating. Higher Elo also deepens the engine search."><div className="flex items-center gap-3"><input type="range" min={600} max={2900} step={50} value={form.elo} onChange={(e) => setForm({ ...form, elo: Number(e.target.value) })} className="flex-1 accent-[var(--brand)]" /><span className="font-mono font-bold w-12 text-right">{form.elo}</span></div></Field>
            <Field label="Colour"><div className="flex flex-wrap gap-2 pt-1.5">{BOT_COLORS.map((c) => <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} className={`w-7 h-7 rounded-full border-2 ${form.color === c ? 'border-ink scale-110' : 'border-transparent'}`} style={{ background: c }} aria-label={`Bot accent ${c}`} />)}</div></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Playing personality"><select className="select" value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })}>{BOT_STYLES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Opening preference"><select className="select" value={form.opening} onChange={(e) => setForm({ ...form, opening: e.target.value })}>{BOT_OPENINGS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3.5">
            {([
              ['aggression', 'Aggression — how eagerly it attacks and sacrifices'],
              ['defense', 'Defensive tendency — how much it values safety'],
              ['tactical', 'Tactical preference — forcing lines and complications'],
              ['randomness', 'Randomness — lower plays the top engine move more often'],
            ] as const).map(([key, label]) => (
              <div key={key}><div className="flex justify-between text-[12px] font-bold text-inksoft mb-1"><span>{label.split(' — ')[0]}</span><span className="font-mono">{form[key]}%</span></div><input type="range" min={0} max={100} value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} className="w-full accent-[var(--brand)]" aria-label={label} /><div className="text-[11px] text-muted mt-0.5">{label.split(' — ')[1]}</div></div>
            ))}
          </div>
          <Field label="Dialogue style"><Segmented value={form.dialogueStyle as (typeof DIALOGUE_STYLES)[number]} onChange={(v) => setForm({ ...form, dialogueStyle: v })} options={DIALOGUE_STYLES.map((s) => ({ value: s, label: s }))} /></Field>
          <div className="rounded-xl bg-surface2 border border-line px-4 py-3 text-[12.5px] text-muted leading-relaxed flex items-start gap-2.5"><Info size={15} className="flex-none mt-0.5" /><span>Engine mapping: estimated {form.elo} → Stockfish skill {difficultyOptionsForBot(String(form.elo)).skill}/20, depth {difficultyOptionsForBot(String(form.elo)).depth}, with {form.randomness}% multi-line randomness. The bot uses real Stockfish moves, not scripted responses.</span></div>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------ Local pass & play ------------------------------ */

export function LocalPlayPage() {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const [opponentName, setOpponentName] = useState('Friend');
  const [tcId, setTcId] = useState('10+0');
  const [started, setStarted] = useState<{ config: GameRoomConfig; key: number } | null>(null);
  if (!user) return null;

  function start() {
    const config: GameRoomConfig = {
      mode: 'local', variant: 'standard', playerColor: 'w', playerName: user!.displayName, opponentName: opponentName.trim() || 'Friend',
      opponentAvatar: null, timeControl: getTimeControl(tcId), hintsDefault: true, save: true, contextLabel: 'Local two-player',
      backTo: '/play/local', backLabel: 'New local game',
    };
    setStarted({ config, key: Date.now() });
  }

  if (started) {
    return (
      <div className="page">
        <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setStarted(null)}><ArrowLeft size={14} /> New local game</button><div className="text-[12px] text-muted">Pass & play · both sides share this screen · saved from White’s perspective</div></div>
        <GameRoom key={started.key} config={started.config} />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Local game" title="Two players, one board." subtitle="Share this device with a friend. White is your account; Black is your guest. Take turns, chat about the game, and review it together afterwards." />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="card card-pad flex flex-col gap-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="White (you)"><input className="input" value={user.displayName} readOnly /></Field>
            <Field label="Black (your guest)"><input className="input" value={opponentName} onChange={(e) => setOpponentName(e.target.value)} maxLength={28} placeholder="Friend's name" /></Field>
          </div>
          <Field label="Time control"><select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
          <label className="inline-flex items-center gap-2.5 text-[13px] text-inksoft font-semibold"><input type="checkbox" defaultChecked disabled className="accent-[var(--brand)] w-4 h-4" /> Hints, takebacks and draw agreement are available from the side panel</label>
          <button type="button" className="btn btn-primary btn-lg sm:self-start" onClick={start}><Users size={16} /> Start local game</button>
          <Notice tone="neutral" icon={<Info size={15} />}>Prefer to play on separate devices? Open Play Online and create a private room. It works between two tabs on this browser; internet play needs Supabase configured.</Notice>
        </div>
        <aside className="card card-pad">
          <div className="section-title mb-3">Board preview</div>
          <ChessBoard fen={START_FEN} orientation="white" pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} showCoordinates={prefs?.showCoordinates ?? true} />
          <p className="text-[12.5px] text-muted leading-relaxed mt-3.5">Games are recorded as standard, unrated games from White’s perspective. Your guest does not need an account.</p>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Variants ------------------------------ */

const VARIANTS: { id: VariantId | string; name: string; tagline: string; description: string; playable: boolean; icon: typeof Crown; accent: string; rules: string[] }[] = [
  { id: 'king-of-the-hill', name: 'King of the Hill', tagline: 'March your king to the middle.', description: 'All standard chess rules apply, but there is a second way to win: move your king to d4, e4, d5 or e5 and the game ends immediately in your favour.', playable: true, icon: Crown, accent: '#d79a2b', rules: ['Standard legal moves and checks still apply', 'Move your king onto d4, e4, d5 or e5 to win instantly', 'Checkmate still wins as usual', 'Variant games are unrated and saved separately'] },
  { id: 'three-check', name: 'Three-check', tagline: 'Give three checks to win.', description: 'Check the enemy king three times and you win the game immediately. Checkmate still ends the game at once.', playable: true, icon: Zap, accent: '#3a7bc4', rules: ['Each check you give counts toward your total', 'The third check wins the game on the spot', 'Checkmate still wins immediately', 'Variant games are unrated and saved separately'] },
  { id: 'chess960', name: 'Chess960 / Fischer Random', tagline: 'Random back rank, same spirit.', description: 'Back-rank pieces are shuffled with the king between the rooks and bishops on opposite colours. This build does not yet implement Chess960 castling correctly, so it is not offered to avoid wrong rules.', playable: false, icon: Dices, accent: '#7a5bc7', rules: [] },
  { id: 'atomic', name: 'Atomic Chess', tagline: 'Every capture explodes.', description: 'Captures explode and remove nearby pieces, including kings. Needs a dedicated variant rules engine. Not available yet.', playable: false, icon: Zap, accent: '#d14a45', rules: [] },
  { id: 'crazyhouse', name: 'Crazyhouse', tagline: 'Captured pieces join your army.', description: 'Captured pieces can be dropped back onto the board. Needs drop-move support, a variant engine and server validation. Not available yet.', playable: false, icon: Plus, accent: '#0f8b8d', rules: [] },
  { id: 'horde', name: 'Horde', tagline: 'Thirty-six pawns against an army.', description: 'White commands a horde of pawns with no king. Needs variant win conditions and testing. Not available yet.', playable: false, icon: Users, accent: '#d77a2b', rules: [] },
  { id: 'racing-kings', name: 'Racing Kings', tagline: 'First king to the eighth rank wins.', description: 'Checks are forbidden and kings race to promote. Needs custom legality rules and search. Not available yet.', playable: false, icon: Target, accent: '#4f8d65', rules: [] },
  { id: 'bughouse', name: 'Bughouse', tagline: 'Two boards, two teammates, real time.', description: 'Requires four players, two boards and a real-time server. Not available in this preview.', playable: false, icon: Users, accent: '#8a7a5b', rules: [] },
  { id: 'four-player', name: 'Four-player chess', tagline: 'Four armies, one cross-shaped board.', description: 'Needs a different board geometry, turn order and server multiplayer. Not available yet.', playable: false, icon: Globe2, accent: '#3a7bc4', rules: [] },
];

export function VariantsPage() {
  const { user } = useAuth();
  const db = useDB();
  const { variantId } = useParams();
  const navigate = useNavigate();
  const prefs = user ? db.preferences[user.id] : null;
  const initial = VARIANTS.find((v) => v.id === variantId && v.playable)?.id as VariantId | undefined;
  const [selected, setSelected] = useState<VariantId | null>(initial ?? null);
  const [color, setColor] = useState<'white' | 'black' | 'random'>('random');
  const [tcId, setTcId] = useState('10+0');
  const [started, setStarted] = useState<{ config: GameRoomConfig; key: number } | null>(null);
  if (!user) return null;
  const variant = VARIANTS.find((v) => v.id === selected);
  const playable = VARIANTS.filter((v) => v.playable);
  const upcoming = VARIANTS.filter((v) => !v.playable);

  function start() {
    if (!selected || !variant) return;
    const myColor: 'w' | 'b' = color === 'white' ? 'w' : color === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
    const config: GameRoomConfig = {
      mode: 'variant', variant: selected, skill: SKILL_LEVELS[5], playerColor: myColor, playerName: user!.displayName,
      opponentName: 'Variant Sparring Engine', opponentAvatar: null, timeControl: getTimeControl(tcId), hintsDefault: true, save: true,
      contextLabel: `${variant.name} (variant)`, backTo: '/variants', backLabel: 'Variants',
    };
    setStarted({ config, key: Date.now() });
  }

  if (started) {
    return (
      <div className="page">
        <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setStarted(null)}><ArrowLeft size={14} /> Back to Variants</button><div className="text-[12px] text-muted">Variant game · unrated · saved separately from standard chess</div></div>
        <GameRoom key={started.key} config={started.config} />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Chess Variants" title="Different rules. Same board." subtitle="Variant games are saved with their own variant label and never mix with standard chess statistics or ratings. We only offer variants whose rules this build enforces correctly." />
      {selected && variant && (
        <section className="card card-pad border-brand/40">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="w-12 h-12 rounded-2xl grid place-items-center flex-none" style={{ background: `${variant.accent}1c`, color: variant.accent }}><variant.icon size={23} /></span>
              <div><h2 className="text-[22px] font-extrabold tracking-tight">{variant.name}</h2><p className="text-[13px] text-muted mt-0.5">{variant.tagline}</p></div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); if (variantId) navigate('/variants'); }}>Close setup</button>
          </div>
          <div className="grid lg:grid-cols-[1fr_340px] gap-6 mt-5 items-start">
            <div>
              <p className="text-[13.5px] text-inksoft leading-relaxed">{variant.description}</p>
              <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2 mt-4">
                {variant.rules.map((r) => <div key={r} className="flex items-start gap-2 text-[13px]"><Check size={15} className="text-brand flex-none mt-0.5" /> {r}</div>)}
              </div>
              <div className="mt-5 grid sm:grid-cols-2 gap-4 max-w-xl">
                <div><div className="label">Your colour</div><Segmented value={color} onChange={setColor} options={[{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }, { value: 'random', label: 'Random' }]} /></div>
                <Field label="Time control"><select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
              </div>
              <button type="button" className="btn btn-primary btn-lg mt-4" onClick={start}><Play size={16} fill="currentColor" /> Start {variant.name}</button>
              <p className="text-[11.5px] text-muted mt-2.5 leading-relaxed max-w-xl">The sparring engine is Stockfish making legal moves; it is not specifically tuned for variant win conditions, unlike MR Ayush or the standard computer levels. Perfect for learning the rules and having fun.</p>
            </div>
            <div className="rounded-2xl bg-surface2 border border-line p-3.5">
              <div className="section-title mb-2.5">Starting board</div>
              <ChessBoard fen={START_FEN} orientation={color === 'black' ? 'black' : 'white'} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} showCoordinates={prefs?.showCoordinates ?? true} />
            </div>
          </div>
        </section>
      )}

      <div>
        <h2 className="text-[17px] font-extrabold tracking-tight mb-3">Playable now</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {playable.map((v) => (
            <article key={v.id} className="card card-hover p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <span className="w-11 h-11 rounded-2xl grid place-items-center flex-none" style={{ background: `${v.accent}1c`, color: v.accent }}><v.icon size={21} /></span>
                <span className="badge badge-brand">Playable</span>
              </div>
              <h3 className="text-[18px] font-extrabold tracking-tight mt-3">{v.name}</h3>
              <div className="text-[12px] font-bold text-muted mt-0.5">{v.tagline}</div>
              <p className="text-[13px] text-inksoft leading-relaxed mt-2.5 flex-1">{v.description}</p>
              <button type="button" className={`btn mt-4 ${selected === v.id ? 'btn-soft' : 'btn-secondary'}`} onClick={() => { setSelected(v.id as VariantId); if (variantId) navigate(`/variants/${v.id}`, { replace: true }); document.querySelector('main')?.scrollTo({ top: 0 }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{selected === v.id ? 'Setting up…' : `Play ${v.name}`} <ArrowRight size={15} /></button>
            </article>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-[17px] font-extrabold tracking-tight mb-1">Not available in this build</h2>
        <p className="text-[12.5px] text-muted mb-3">We would rather tell you than show a button that does not work. Each of these needs a correct variant rules engine and, for some, real-time servers.</p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {upcoming.map((v) => (
            <article key={v.id} className="panel p-4 opacity-90">
              <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-xl bg-surface2 grid place-items-center text-muted"><v.icon size={16} /></span><h3 className="font-extrabold text-[13.5px]">{v.name}</h3></div><span className="badge"><Lock size={10} /> Planned</span></div>
              <p className="text-[12.5px] text-muted leading-relaxed mt-2.5">{v.description}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
