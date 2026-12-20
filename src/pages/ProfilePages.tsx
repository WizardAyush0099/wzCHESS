import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award, BarChart3, BookOpen, Bot, Brain, CalendarDays, Castle, Check, Clock3, Crown, Download, Eye, Flag, Flame, HeartPulse, Info, LogOut,
  Medal, MessageSquare, Palette, Pencil, Puzzle, RefreshCw, RotateCcw, Search, Settings, Shield, Skull, Sparkles, Swords, Target, Trash2, TrendingUp,
  Trophy, UserPlus, Users, Volume2, X, Zap, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { asset } from '../lib/assets';
import { useDB } from '../lib/useDB';
import { mutateDB, removeLocalAccount, DEFAULT_PREFERENCES } from '../lib/db';
import { notify } from '../lib/notify';
import {
  deleteAccountData, resetProgressData, updatePreferencesData, updateProfileData, reportUser, toggleBlock, isBlockedEitherWay,
} from '../lib/services';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID } from '../lib/achievements';
import {
  DEFAULT_GAME_FILTER, PUZZLE_CATEGORIES, buildImprovementReport, colorPerformance, dailyActivity, filterGames, getLevel, getUserGames, labelPuzzleCategory, type GameFilter,
  openingStats, performanceByCategory, puzzleSummary, reviewInsights, summarizeGames, terminationLabel, weakestOpenings,
} from '../lib/stats';
import { AVATAR_COLORS, BOARD_THEMES, PIECE_SETS, themeOwned } from '../lib/themes';
import { getWallet } from '../lib/economy';
import { TIME_CONTROLS, downloadText, formatDate, formatDuration, timeAgo, timeControlTitle, uid } from '../lib/chess';
import { playSound } from '../lib/sounds';
import type { TimeControl } from '../types';
import ChessBoard from '../components/Board';
import { LineChart, MiniBarChart, AccuracyRing } from '../components/charts';
import { Avatar, EmptyState, Field, Modal, Notice, PageHeader, ProgressBar, ResultPill, Segmented, StatCard, Toggle } from '../components/ui';

const ACH_ICONS: Record<string, LucideIcon> = {
  Flag, Trophy, Crown, Search, Sparkles, Zap, HeartPulse, Flame, Swords, Puzzle, BookOpen, Castle, Bot, Skull, Medal, Users, UserPlus,
};
const TIER_STYLE: Record<string, string> = { bronze: '#b5623c', silver: '#8f9aa3', gold: '#d79a2b', legend: '#9a6fe0' };

/* ============================== Profile ============================== */

export function ProfilePage() {
  const { username } = useParams();
  const { user, mode, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ displayName: '', username: '', bio: '', country: '', experience: 'casual' as 'new' | 'casual' | 'club' | 'advanced', playingStyle: 'balanced' as 'balanced' | 'aggressive' | 'positional' | 'tactical', title: '', isPublic: true, avatarColor: AVATAR_COLORS[0] });
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3500); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;
  const me = user;

  const target = username ? db.users.find((u) => u.username.toLowerCase() === username.toLowerCase()) : me;
  const isSelf = Boolean(target && target.id === me.id);

  if (!target) {
    return <div className="page"><PageHeader eyebrow="Profile" title="Player not found" subtitle="No account on this device has that username." /><Link to="/profile" className="btn btn-primary self-start">Go to my profile</Link></div>;
  }
  if (!isSelf && !target.isPublic) {
    return (
      <div className="page">
        <PageHeader eyebrow="Profile" title={`@${target.username}`} subtitle="This profile is private." />
        <div className="card card-pad max-w-lg"><div className="flex items-center gap-3"><Avatar name={target.displayName} src={target.avatarUrl} color={target.avatarColor} size={48} /><div><div className="font-extrabold text-[16px]">{target.displayName}</div><div className="text-[12px] text-muted">Joined {formatDate(target.joinedAt)}</div></div></div><p className="text-[13px] text-muted mt-3 leading-relaxed">This player has chosen to keep their games, accuracy and puzzle statistics private. You can still send them a friend request from the <Link to="/friends" className="font-bold text-brandink underline">Friends page</Link>.</p></div>
      </div>
    );
  }

  const isSelfViewing = isSelf;
  const games = getUserGames(db, target.id);
  const summary = summarizeGames(games);
  const pz = puzzleSummary(db, target.id);
  const ins = reviewInsights(db, target.id, games);
  const ratings = db.ratings[target.id];
  const level = getLevel(target.xp ?? 0);
  const highlights = db.highlights.filter((h) => h.userId === target.id).length;
  const unlocked = new Map(db.unlockedAchievements.filter((a) => a.userId === target.id).map((a) => [a.achievementId, a.unlockedAt]));
  const isBlocked = !isSelf && isBlockedEitherWay(me.id, target.id);
  const friendship = !isSelf ? db.friendships.find((f) => (f.requesterId === me.id && f.addresseeId === target.id) || (f.requesterId === target.id && f.addresseeId === me.id)) : undefined;
  const ratingRows = [
    { key: 'bullet', label: 'Bullet' }, { key: 'blitz', label: 'Blitz' }, { key: 'rapid', label: 'Rapid' }, { key: 'classical', label: 'Classical' }, { key: 'daily', label: 'Daily' },
  ] as const;

  function openEdit() {
    if (!me) return;
    setForm({ displayName: me.displayName, username: me.username, bio: me.bio ?? '', country: me.country ?? '', experience: me.experience ?? 'casual', playingStyle: me.playingStyle ?? 'balanced', title: me.title ?? '', isPublic: me.isPublic, avatarColor: me.avatarColor || AVATAR_COLORS[0] });
    setFormError(null); setEditOpen(true);
  }

  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    setFormError(null);
    if (form.displayName.trim().length < 2) { setFormError('Display name must be at least 2 characters.'); return; }
    const res = updateProfileData(me.id, {
      displayName: form.displayName.trim().slice(0, 32), username: form.username.trim().toLowerCase(), bio: form.bio.trim().slice(0, 300), country: form.country.trim().slice(0, 40),
      experience: form.experience, playingStyle: form.playingStyle, title: form.title.trim() ? form.title.trim().slice(0, 24) : null, isPublic: form.isPublic, avatarColor: form.avatarColor,
    });
    if (!res.ok) { setFormError(res.error ?? 'Could not save the profile.'); return; }
    setEditOpen(false); setNotice('Profile saved.');
    if (username) navigate(`/profile/${form.username.trim().toLowerCase()}`);
  }

  function addFriend() {
    if (!me || !target || isSelf) return;
    if (friendship?.status === 'accepted') { setNotice('Already friends.'); return; }
    if (friendship?.status === 'pending') { setNotice('A friend request is already pending between you.'); return; }
    mutateDB((draft) => {
      const existing = draft.friendships.find((f) => (f.requesterId === me.id && f.addresseeId === target.id) || (f.requesterId === target.id && f.addresseeId === me.id));
      if (existing) { existing.status = 'pending'; existing.requesterId = me.id; existing.addresseeId = target.id; existing.createdAt = new Date().toISOString(); }
      else draft.friendships.push({ id: uid('fr'), requesterId: me.id, addresseeId: target.id, status: 'pending', createdAt: new Date().toISOString() });
      notify(draft, target.id, 'friend', `${me.displayName} sent you a friend request`, 'Open Friends to accept or decline.', '/friends');
    });
    setNotice(`Friend request sent to ${target.displayName}.`);
  }

  function blockToggle() {
    if (!me || !target || isSelf) return;
    const nowBlocked = toggleBlock(me.id, target.id);
    setNotice(nowBlocked ? `${target.displayName} is blocked.` : `${target.displayName} is unblocked.`);
  }

  return (
    <div className="page">
      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      {isSelfViewing && isGuest && (
        <div className="card card-pad flex flex-col sm:flex-row sm:items-center gap-4 border-brand/40">
          <div className="flex-1 min-w-0">
            <h2 className="text-[16px] font-extrabold tracking-tight">Sign in to keep your progress</h2>
            <p className="text-[12.5px] text-muted mt-1 leading-relaxed">You are using wzChess as a guest. Sign in or create a free account to save your games, ratings, reviews and settings to a profile.</p>
          </div>
          <div className="flex gap-2 flex-none">
            <Link to="/sign-in" className="btn btn-secondary">Sign in</Link>
            <Link to="/sign-up" className="btn btn-primary"><UserPlus size={15} /> Create account</Link>
          </div>
        </div>
      )}

      <div className="card overflow-hidden mb-5">
        <div className="h-20 sm:h-24 border-b border-line" style={{ background: 'var(--surface-2)' }} />
        <div className="px-4 sm:px-6 pb-5">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-10 sm:-mt-12">
            <div className="flex items-end gap-3.5 min-w-0">
              <div className="rounded-3xl ring-4 ring-[var(--surface)] overflow-hidden flex-none"><Avatar name={target.displayName} src={target.avatarUrl} color={target.avatarColor} size={86} /></div>
              <div className="pb-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[clamp(23px,3vw,30px)] font-semibold leading-none tracking-tight truncate">{target.displayName}</h1>
                  {target.title && <span className="badge badge-gold"><Crown size={11} /> {target.title}</span>}
                  {isSelf && <span className="badge badge-brand">You</span>}
                </div>
                <div className="text-[12.5px] text-muted mt-1.5">@{target.username}{target.country ? ` · ${target.country}` : ''} · Joined {formatDate(target.joinedAt)}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {isSelfViewing ? (
                <><button type="button" className="btn btn-primary btn-sm" onClick={openEdit}><Pencil size={13} /> Edit profile</button><Link to="/settings" className="btn btn-secondary btn-sm"><Settings size={13} /> Settings</Link>{!username && <Link to={`/profile/${target.username}`} className="btn btn-ghost btn-sm"><Eye size={13} /> View public profile</Link>}</>
              ) : (
                <>
                  {friendship?.status === 'accepted' ? <Link to={`/messages?to=${target.id}`} className="btn btn-primary btn-sm"><MessageSquare size={13} /> Message</Link> : <button type="button" className="btn btn-primary btn-sm" onClick={addFriend} disabled={isBlocked}><UserPlus size={13} /> {friendship?.status === 'pending' ? 'Request pending' : 'Add friend'}</button>}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={blockToggle}><Shield size={13} /> {isBlocked ? 'Unblock' : 'Block'}</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { reportUser(me.id, target.id, target.displayName, 'Profile conduct', 'Reported from profile page.'); setNotice('Report submitted to the local moderation queue.'); }}><Flag size={13} /> Report</button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4">
            <div>
              <p className="text-[13.5px] text-inksoft leading-relaxed max-w-[72ch]">{target.bio || (isSelf ? 'You have not written a bio yet. Press “Edit profile” to add one.' : 'This player has not written a bio yet.')}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <span className="badge capitalize"><TrendingUp size={11} /> {target.playingStyle} player</span>
                <span className="badge capitalize">{target.experience === 'new' ? 'New to chess' : target.experience === 'casual' ? 'Casual player' : target.experience === 'club' ? 'Club player' : 'Advanced player'}</span>
                <span className="badge">Level {level.level} · {level.title}</span>
                {target.isPublic ? <span className="badge"><Eye size={11} /> Public profile</span> : <span className="badge">Private profile</span>}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface2 px-4 py-3">
              <div className="flex items-center justify-between text-[12px] font-bold"><span>{level.title} · Level {level.level}</span><span className="font-mono text-muted">{target.xp ?? 0} XP</span></div>
              <div className="mt-2"><ProgressBar value={level.progress} /></div>
              <div className="text-[11px] text-muted mt-1.5">{Math.max(0, level.nextXp - (target.xp ?? 0))} XP to level {level.level + 1}. Earned from real games, puzzles, reviews, lessons and achievements.</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Puzzle rating" value={pz.rating ?? 1200} sub={pz.total ? `${pz.total} attempt${pz.total === 1 ? '' : 's'} · ${pz.accuracy.toFixed(0)}% accuracy` : 'No puzzle attempts yet'} icon={<Puzzle size={17} />} accent="var(--brand)" />
        <StatCard label="Standard games" value={summary.total} sub={`${summary.wins}W · ${summary.draws}D · ${summary.losses}L`} icon={<Swords size={17} />} accent="var(--info)" />
        <StatCard label="Average accuracy" value={ins.avgAccuracy === null ? '—' : `${ins.avgAccuracy.toFixed(1)}%`} sub={ins.reviewedGames ? `${ins.reviewedGames} reviewed game${ins.reviewedGames === 1 ? '' : 's'}` : 'Review a game to measure it'} icon={<BarChart3 size={17} />} accent="var(--gold)" />
        <StatCard label="Best puzzle streak" value={pz.bestStreak} sub={`Current streak ${pz.currentStreak}`} icon={<Flame size={17} />} accent="var(--brand)" />
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          <section>
            <h2 className="text-[17px] font-extrabold tracking-tight mb-2.5">Ratings</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {ratingRows.map((r) => {
                const e = ratings?.[r.key];
                return (
                  <div key={r.key} className="card px-4 py-3.5">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted">{r.label}</div>
                    <div className="font-display text-[26px] font-semibold leading-none mt-1.5">{e?.rating ?? 'Unrated'}</div>
                    <div className="text-[11px] text-muted mt-1.5">{e?.rating ? `Peak ${e.peak ?? e.rating} · ${e.games} rated games` : 'Rated online play not enabled'}</div>
                  </div>
                );
              })}
              <div className="card px-4 py-3.5 border-brand/40 bg-brandsoft/30">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-brandink">Puzzles</div>
                <div className="font-display text-[26px] font-semibold leading-none mt-1.5">{pz.rating ?? 1200}</div>
                <div className="text-[11px] text-muted mt-1.5">Peak {pz.ratingPeak ?? pz.rating ?? 1200} · {pz.total} attempt{pz.total === 1 ? '' : 's'}</div>
              </div>
            </div>
            <p className="hint mt-2.5">Chess ratings remain unrated until server-validated online play is enabled. Puzzle ratings are live and change after every attempt.</p>
          </section>

          <section>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[17px] font-extrabold tracking-tight">Recent games</h2>
              {isSelfViewing && <Link to="/history" className="btn btn-ghost btn-sm">Full archive <TrendingUp size={13} /></Link>}
            </div>
            {games.length === 0 ? (
              <div className="card card-pad"><EmptyState icon={<Swords size={22} />} title="No standard games yet" text={isSelfViewing ? 'Play the computer, a Bot Arena character or a friend. Every finished game appears here and can be reviewed for free.' : 'This player has not finished a standard game yet.'} action={isSelfViewing ? <Link to="/play/computer" className="btn btn-primary btn-sm">Play a game</Link> : undefined} /></div>
            ) : (
              <div className="card overflow-hidden divide-y divide-[var(--line)]">
                {games.slice(0, 6).map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar name={g.opponentName} src={g.opponentAvatar} color={g.playerColor === 'w' ? '#2a332e' : '#3b463f'} size={34} />
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-extrabold text-[13px] truncate">vs {g.opponentName}</span><ResultPill result={g.result} /></div><div className="text-[11.5px] text-muted mt-0.5 truncate">{g.openingName ?? 'Unknown opening'} · {formatDate(g.createdAt)} · {g.moves.length} moves</div></div>
                    {g.accuracy !== null && <span className="font-mono font-extrabold text-[13px]">{g.accuracy.toFixed(1)}%</span>}
                    {isSelfViewing && <Link to={db.reviews[g.id] ? `/review/${g.id}` : `/review/${g.id}?auto=1`} className="btn btn-secondary btn-sm">{db.reviews[g.id] ? 'Replay' : 'Review'}</Link>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="flex flex-wrap items-end justify-between gap-2 mb-2.5">
              <h2 className="text-[17px] font-extrabold tracking-tight">Achievements <span className="text-muted">({unlocked.size}/{ACHIEVEMENTS.length})</span></h2>
              {isSelfViewing && highlights > 0 && <Link to="/highlights" className="btn btn-ghost btn-sm"><Sparkles size={13} /> {highlights} saved highlight{highlights === 1 ? '' : 's'}</Link>}
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((a) => {
                const got = unlocked.has(a.id);
                const Icon = ACH_ICONS[a.icon] ?? Trophy;
                const when = unlocked.get(a.id);
                return (
                  <div key={a.id} className={`rounded-2xl border px-3.5 py-3 flex items-start gap-3 ${got ? 'border-line bg-surface' : 'border-line bg-surface2/40 opacity-65'}`}>
                    <span className="w-10 h-10 rounded-xl grid place-items-center flex-none" style={{ background: got ? `${TIER_STYLE[a.tier]}22` : 'var(--surface-3)', color: got ? TIER_STYLE[a.tier] : 'var(--muted)' }}><Icon size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-extrabold text-[13px]">{a.name}</span><span className="badge !text-[10px] capitalize">{a.tier}</span>{got && <span className="badge badge-brand !text-[10px]"><Check size={9} /> Unlocked</span>}</div>
                      <div className="text-[12px] text-muted mt-0.5 leading-relaxed">{a.description}</div>
                      <div className="text-[10.5px] text-muted mt-1 font-semibold">{got ? `${when ? formatDate(when) : ''} · +${a.xp} XP earned` : `Reward: +${a.xp} XP`}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-4 min-w-0">
          <div className="card card-pad">
            <div className="section-title mb-3">At a glance</div>
            <div className="flex flex-col gap-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><Trophy size={14} /> Win rate</span><span className="font-bold">{summary.total ? `${summary.winPct.toFixed(0)}%` : '—'}</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><Flame size={14} /> Current win streak</span><span className="font-bold">{summary.currentStreak}</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><Clock3 size={14} /> Average game length</span><span className="font-bold">{summary.avgMoves !== null ? `${Math.round(summary.avgMoves)} moves` : '—'}</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><Diamond /> Average duration</span><span className="font-bold">{summary.avgDurationMs !== null ? formatDuration(summary.avgDurationMs) : '—'}</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><Puzzle size={14} /> Puzzle accuracy</span><span className="font-bold">{pz.total ? `${pz.accuracy.toFixed(0)}%` : '—'}</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-muted flex items-center gap-2"><BookOpen size={14} /> Lessons completed</span><span className="font-bold">{db.coachProgress.filter((p) => p.userId === target.id && p.completed).length}</span></div>
            </div>
          </div>

          {isSelfViewing && (
            <div className="card card-pad">
              <div className="section-title mb-2.5">Quick links</div>
              <div className="flex flex-col gap-1.5">
                {[{ to: '/stats', label: 'Statistics & Insights', icon: <BarChart3 size={14} /> }, { to: '/highlights', label: 'Saved brilliant moves', icon: <Sparkles size={14} /> }, { to: '/mistakes', label: 'My mistakes', icon: <Target size={14} /> }, { to: '/review', label: 'Game Review', icon: <Search size={14} /> }, { to: '/history', label: 'Game History', icon: <Clock3 size={14} /> }].map((l) => <Link key={l.to} to={l.to} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex items-center gap-2.5 text-[12.5px] font-bold hover:border-linestrong transition-colors"><span className="text-muted">{l.icon}</span><span className="flex-1">{l.label}</span><TrendingUp size={13} className="text-muted" /></Link>)}
              </div>
            </div>
          )}

          <Notice tone="neutral" icon={<Info size={15} />}>{mode === 'local' ? 'Local account: your profile is stored in this browser only. Another person using this browser profile can read it.' : 'Signed in with Clerk. Your profile maps to your Clerk identity.'} {isSelfViewing ? 'Set your profile to private in Edit profile to hide your statistics from other local accounts.' : ''}</Notice>
        </aside>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile" size="lg">
        <form onSubmit={saveProfile} className="flex flex-col gap-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Display name"><input className="input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} maxLength={32} required /></Field>
            <Field label="Username" hint="3–20 characters: lowercase letters, numbers and underscore."><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} maxLength={20} required /></Field>
          </div>
          <Field label="Bio (optional)"><textarea className="textarea" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={300} placeholder="Tell other players about your chess journey…" /></Field>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Country (optional)"><input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} maxLength={40} placeholder="e.g. India" /></Field>
            <Field label="Experience"><select className="select" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value as typeof form.experience })}><option value="new">New to chess</option><option value="casual">Casual player</option><option value="club">Club player</option><option value="advanced">Advanced player</option></select></Field>
            <Field label="Playing style"><select className="select" value={form.playingStyle} onChange={(e) => setForm({ ...form, playingStyle: e.target.value as typeof form.playingStyle })}><option value="balanced">Balanced</option><option value="aggressive">Aggressive</option><option value="positional">Positional</option><option value="tactical">Tactical</option></select></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Title (optional)" hint="A short label such as “Club Champion”. Leave empty to remove."><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={24} placeholder="No title" /></Field>
            <div><div className="label">Avatar colour</div><div className="flex flex-wrap gap-2 pt-1">{AVATAR_COLORS.map((c) => <button key={c} type="button" onClick={() => setForm({ ...form, avatarColor: c })} className={`w-8 h-8 rounded-full border-2 transition-transform ${form.avatarColor === c ? 'border-[var(--ink)] scale-110' : 'border-transparent'}`} style={{ background: c }} aria-label={`Avatar colour ${c}`} />)}</div></div>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Public profile</span><span className="block text-[12px] text-muted">Other local accounts can see your profile, ratings and public game statistics. Turn off to hide them.</span></span><Toggle checked={form.isPublic} onChange={(v) => setForm({ ...form, isPublic: v })} /></label>
          {formError && <div className="text-[12.5px] font-semibold text-danger">{formError}</div>}
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setEditOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary"><Check size={15} /> Save profile</button></div>
        </form>
      </Modal>
    </div>
  );
}

function Diamond() {
  return <span className="w-3.5 h-3.5 rotate-45 rounded-[3px] border-2 border-current inline-block" aria-hidden="true" />;
}

/* ============================== Stats & Insights ============================== */

export function StatsPage() {
  const { user } = useAuth();
  const db = useDB();
  const [timeframe, setTimeframe] = useState<GameFilter['timeframe']>('all');
  if (!user) return null;
  const allGames = getUserGames(db, user.id);
  const filter: GameFilter = { ...DEFAULT_GAME_FILTER, timeframe };
  const games = filterGames(allGames, filter);
  const summary = summarizeGames(games);
  const ins = reviewInsights(db, user.id, games);
  const pz = puzzleSummary(db, user.id);
  const report = buildImprovementReport(db, user.id);
  const activities = dailyActivity(db, user.id, 14);
  const resultCats = ['unlimited', 'bullet', 'blitz', 'rapid', 'classical', 'daily'];
  const byCategory = performanceByCategory(games);
  const byColor = colorPerformance(games);
  const openings = openingStats(games);
  const weakest = weakestOpenings(games, 3);
  const ratingHistory = (db.ratings[user.id]?.history ?? []).filter((h) => h.category === 'puzzle').slice(-30);

  const accTrend = allGames.filter((g) => g.accuracy !== null && new Date(g.createdAt).getTime() >= (timeframe === 'all' ? 0 : Date.now() - Number(timeframe) * 86_400_000) && db.reviews[g.id]).slice().reverse().map((g) => ({ label: new Date(g.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: g.accuracy as number }));
  const ratingPoints = ratingHistory.map((p) => ({ label: new Date(p.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: p.rating }));
  const activityPoints = activities.map((a) => ({ label: a.label, value: a.count }));
  const terminationCounts = new Map<string, number>();
  for (const g of games) terminationCounts.set(g.reason, (terminationCounts.get(g.reason) ?? 0) + 1);
  const terminations = [...terminationCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([reason, value]) => ({ label: terminationLabel(reason).replace('Threefold repetition', 'Repetition').replace('Insufficient material', 'Insufficient').replace('Draw agreement', 'Agreement').replace('Fifty-move rule', 'Fifty-move').replace('Opponent left', 'Abandon'), value }));
  const puzzleCats = PUZZLE_CATEGORIES.map((c) => ({ id: c, label: labelPuzzleCategory(c), ...(pz.byCategory[c] ?? { attempts: 0, correct: 0, accuracy: 0 }) })).filter((c) => c.attempts > 0).sort((a, b) => a.accuracy - b.accuracy);
  const un = (v: number | null | undefined, suffix = '%') => (v === null || v === undefined ? '—' : `${v.toFixed(1)}${suffix}`);

  const timeframeOptions: { value: GameFilter['timeframe']; label: string }[] = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All time' }];

  return (
    <div className="page">
      <PageHeader eyebrow="Statistics & Insights" title="Understand your game." subtitle="Real numbers from your saved games, reviews and puzzle attempts. No invented benchmarks or fake comparisons." actions={<Segmented value={timeframe} onChange={setTimeframe} options={timeframeOptions} />} />

      {allGames.length === 0 && pz.total === 0 ? (
        <div className="card card-pad"><EmptyState icon={<BarChart3 size={24} />} title="No statistics yet" text="Play a standard game or solve a puzzle. This page fills with real numbers as soon as you have activity: results, accuracy trends, openings, phases and puzzle themes." action={<><Link to="/play/computer" className="btn btn-primary btn-sm">Play a game</Link><Link to="/puzzles" className="btn btn-secondary btn-sm">Solve puzzles</Link></>} /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
            <StatCard label="Games played" value={summary.total} sub={`${summary.wins} wins · ${summary.draws} draws · ${summary.losses} losses`} icon={<Swords size={17} />} accent="var(--brand)" />
            <StatCard label="Score" value={summary.total ? `${summary.scorePct.toFixed(0)}%` : '—'} sub="Wins count 1, draws ½" icon={<Trophy size={17} />} accent="var(--info)" />
            <StatCard label="Average accuracy" value={ins.avgAccuracy === null ? '—' : `${ins.avgAccuracy.toFixed(1)}%`} sub={ins.reviewedGames ? `${ins.reviewedGames} reviewed in range` : 'No reviewed games in range'} icon={<BarChart3 size={17} />} accent="var(--gold)" />
            <StatCard label="Puzzle rating" value={pz.rating ?? 1200} sub={pz.total ? `${pz.accuracy.toFixed(0)}% accuracy over ${pz.total} attempt${pz.total === 1 ? '' : 's'}` : 'No attempts yet — starts at 1200'} icon={<Puzzle size={17} />} accent="var(--brand)" />
          </div>

          <div className="grid lg:grid-cols-3 gap-4 mb-5">
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-1"><div className="section-title">Win / draw / loss</div><span className="badge">In range</span></div>
              {summary.total === 0 ? <div className="chart-empty">No games in this timeframe.</div> : (
                <>
                  <div className="flex h-3 rounded-full overflow-hidden bg-surface2 mt-3"><div style={{ width: `${summary.winPct}%`, background: 'var(--brand)' }} /><div style={{ width: `${(summary.draws / summary.total) * 100}%`, background: 'var(--muted)' }} /><div style={{ width: `${(summary.losses / summary.total) * 100}%`, background: 'var(--danger)' }} /></div>
                  <div className="grid grid-cols-3 gap-2 mt-3.5 text-center">
                    <div><div className="font-mono font-extrabold text-[19px] text-brandink">{summary.wins}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Wins · {summary.total ? ((summary.wins / summary.total) * 100).toFixed(0) : 0}%</div></div>
                    <div><div className="font-mono font-extrabold text-[19px]">{summary.draws}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Draws · {summary.total ? ((summary.draws / summary.total) * 100).toFixed(0) : 0}%</div></div>
                    <div><div className="font-mono font-extrabold text-[19px] text-danger">{summary.losses}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Losses · {summary.total ? ((summary.losses / summary.total) * 100).toFixed(0) : 0}%</div></div>
                  </div>
                  <div className="divider my-3.5" />
                  <div className="flex flex-col gap-1.5 text-[12.5px]"><div className="flex justify-between"><span className="text-muted">Current win streak</span><b>{summary.currentStreak}</b></div><div className="flex justify-between"><span className="text-muted">Best win streak</span><b>{summary.bestStreak}</b></div><div className="flex justify-between"><span className="text-muted">Average game length</span><b>{summary.avgMoves !== null ? `${Math.round(summary.avgMoves)} moves` : '—'}</b></div><div className="flex justify-between"><span className="text-muted">Average duration</span><b>{summary.avgDurationMs !== null ? formatDuration(summary.avgDurationMs) : '—'}</b></div></div>
                </>
              )}
            </div>
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-1"><div className="section-title">Accuracy trend</div><span className="badge">Reviewed games</span></div>
              <LineChart data={accTrend} height={170} yMin={0} yMax={100} valueFormatter={(v) => `${v}%`} emptyText="Review games to see your accuracy trend here" />
              <p className="hint mt-2">Your accuracy in reviewed games in this timeframe, oldest to newest. Only reviewed games have an accuracy value.</p>
            </div>
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-1"><div className="section-title">Puzzle rating history</div><span className="badge">All time</span></div>
              <LineChart data={ratingPoints} height={170} valueFormatter={(v) => `${v}`} emptyText="Your puzzle rating chart appears after two rated attempts" />
              <p className="hint mt-2">Last {ratingHistory.length} puzzle rating changes. Chess rating history stays empty until rated online games are enabled.</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mb-5">
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-2"><div className="section-title">Daily activity · last 14 days</div><span className="badge">Games + puzzles + study</span></div>
              <MiniBarChart data={activityPoints} />
              <p className="hint mt-2">Each bar counts games, puzzle attempts, reviews and lesson steps completed on that day.</p>
            </div>
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-2"><div className="section-title">How games ended</div><span className="badge">In range</span></div>
              {terminations.length === 0 ? <div className="chart-empty">No finished games in this timeframe.</div> : <MiniBarChart data={terminations.map((t) => ({ ...t, color: t.label === 'Checkmate' ? 'var(--brand)' : 'var(--info)' }))} />}
              <p className="hint mt-2">Terminations come directly from saved game records: checkmate, resignation, timeout, draws and more.</p>
            </div>
          </div>

          <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start mb-5">
            <div className="flex flex-col gap-4 min-w-0">
              <section className="card card-pad">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><div className="section-title flex items-center gap-2"><BarChart3 size={15} /> Review insights</div><span className="badge">{ins.reviewedGames} reviewed game{ins.reviewedGames === 1 ? '' : 's'} in range</span></div>
                {ins.reviewedGames === 0 ? (
                  <EmptyState icon={<Search size={21} />} title="No reviewed games in this timeframe" text="Open a standard game and run the free review. Accuracy by phase, blunder rate and brilliant-move averages will appear here from real analysis." action={<Link to="/review" className="btn btn-primary btn-sm">Open Game Review</Link>} />
                ) : (
                  <>
                    <div className="grid sm:grid-cols-[auto_minmax(0,1fr)] gap-5 items-center">
                      <div className="flex flex-col items-center gap-1.5"><AccuracyRing value={ins.avgAccuracy} label="Average accuracy" size={120} /><div className="text-[11.5px] text-muted">Avg loss {(ins.avgCpLoss ?? 0).toFixed(0)} cp · {ins.blunderRate.toFixed(1)}% blunders</div></div>
                      <div className="flex flex-col gap-3 min-w-0">
                        {([['Opening', ins.openingAccuracy], ['Middlegame', ins.middlegameAccuracy], ['Endgame', ins.endgameAccuracy]] as const).map(([label, val]) => (
                          <div key={label}><div className="flex items-center justify-between text-[12px] font-bold mb-1"><span>{label}{ins.phaseWeakness === label.toLowerCase() && <span className="badge badge-gold ml-2 !text-[10px]">Weakest phase</span>}</span><span className="font-mono">{un(val)}</span></div><ProgressBar value={val ?? 0} color={ins.phaseWeakness === label.toLowerCase() ? 'var(--gold)' : 'var(--brand)'} /></div>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                      {[{ l: 'Blunder rate', v: `${ins.blunderRate.toFixed(1)}%` }, { l: 'Inaccuracy rate', v: `${ins.inaccuracyRate.toFixed(1)}%` }, { l: 'Mistakes / game', v: ins.avgMistakes.toFixed(1) }, { l: 'Missed wins / game', v: ins.avgMissedWins.toFixed(1) }, { l: 'Brilliant / game', v: ins.avgBrilliant.toFixed(2) }, { l: 'Great / game', v: ins.avgGreat.toFixed(2) }].map((x) => <div key={x.l} className="rounded-xl border border-line bg-surface2 px-3 py-2.5"><div className="font-mono font-extrabold text-[16px]">{x.v}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted mt-0.5">{x.l}</div></div>)}
                    </div>
                    <p className="hint mt-3">These figures cover only your moves in reviewed games in the selected timeframe. Phase accuracy is based on the move number and material left, not on guesswork. Use Mistake Trainer to practise the exact positions where you lost the most evaluation.</p>
                  </>
                )}
              </section>

              <section className="card card-pad">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><div className="section-title">Openings</div><span className="badge">{openings.length} different opening{openings.length === 1 ? '' : 's'}</span></div>
                {openings.length === 0 ? <div className="chart-empty">Play standard games to build your opening record.</div> : (
                  <>
                    <div className="flex flex-col gap-2.5">
                      {openings.slice(0, 7).map((o) => (
                        <div key={o.name} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_150px_54px] gap-x-3 gap-y-1 items-center">
                          <div className="min-w-0"><div className="font-bold text-[13px] truncate">{o.eco && <span className="font-mono text-[11px] text-muted mr-1.5">{o.eco}</span>}{o.name}</div><div className="text-[11px] text-muted">{o.games} game{o.games === 1 ? '' : 's'} · {o.wins}W {o.draws}D {o.losses}L</div></div>
                          <div className="hidden sm:block"><ProgressBar value={o.scorePct} color={o.scorePct >= 50 ? 'var(--brand)' : 'var(--gold)'} /></div>
                          <div className="text-right font-mono font-extrabold text-[13px]">{o.scorePct.toFixed(0)}%</div>
                        </div>
                      ))}
                    </div>
                    {weakest.length > 0 && <div className="mt-3.5 rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12.5px] text-inksoft"><b className="text-ink">Needs attention:</b> {weakest.map((w, i) => <span key={w.name}>{i > 0 ? ' · ' : ''}{w.name} ({w.scorePct.toFixed(0)}% in {w.games})</span>)}. Only openings with at least 2 games are listed.</div>}
                    <p className="hint mt-2.5">Score % = (wins + half of draws) ÷ games. Small samples are noisy — treat 1–2 games as a hint, not a verdict.</p>
                  </>
                )}
              </section>

              <section className="card card-pad">
                <div className="section-title mb-3">Results by time control and colour</div>
                {byCategory.length === 0 ? <div className="chart-empty">No games in this timeframe.</div> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[440px]">
                      <thead><tr className="text-[10.5px] uppercase tracking-wider text-muted border-b border-line"><th className="py-2 pr-3 font-extrabold">Control</th><th className="py-2 px-3 font-extrabold text-right">Games</th><th className="py-2 px-3 font-extrabold text-right">W</th><th className="py-2 px-3 font-extrabold text-right">D</th><th className="py-2 px-3 font-extrabold text-right">L</th><th className="py-2 pl-3 font-extrabold">Score</th></tr></thead>
                      <tbody>
                        {resultCats.filter((c) => byCategory.some((b) => b.category === c)).map((c) => { const b = byCategory.find((x) => x.category === c)!; return <tr key={c} className="border-b border-line last:border-0"><td className="py-2.5 pr-3 font-bold text-[13px] capitalize">{c}</td><td className="py-2.5 px-3 text-right font-mono font-bold">{b.games}</td><td className="py-2.5 px-3 text-right font-mono text-brandink font-bold">{b.wins}</td><td className="py-2.5 px-3 text-right font-mono">{b.draws}</td><td className="py-2.5 px-3 text-right font-mono text-danger">{b.losses}</td><td className="py-2.5 pl-3"><div className="flex items-center gap-2"><div className="flex-1 min-w-[70px]"><ProgressBar value={b.scorePct} /></div><span className="font-mono text-[12px] font-bold w-9 text-right">{b.scorePct.toFixed(0)}%</span></div></td></tr>; })}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-3 mt-4">
                  {byColor.map((c) => (
                    <div key={c.color} className="rounded-xl border border-line bg-surface2 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2 mb-1.5"><span className="font-extrabold text-[13px]">{c.color}</span><span className="font-mono font-extrabold text-[14px]">{c.games ? `${c.scorePct.toFixed(0)}%` : '—'}</span></div>
                      <ProgressBar value={c.scorePct} color={c.color === 'White' ? 'var(--ink)' : 'var(--brand)'} />
                      <div className="text-[11.5px] text-muted mt-1.5">{c.games} game{c.games === 1 ? '' : 's'} · {c.wins}W {c.draws}D {c.losses}L</div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="flex flex-col gap-4 min-w-0">
              <section className="card card-pad">
                <div className="section-title mb-3">Improvement report</div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-brandink">Your current focus</div>
                <h3 className="font-extrabold text-[17px] tracking-tight leading-snug mt-1">{report.headline}</h3>
                <p className="text-[13px] text-muted mt-1.5 leading-relaxed">{report.summary}</p>
                {report.accuracyTrend !== null && <div className={`mt-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] font-semibold flex items-center gap-2 ${report.accuracyTrend >= 0 ? 'border-brand/40 bg-brandsoft text-brandink' : 'border-gold/40 bg-gold/10 text-ink'}`}>{report.accuracyTrend >= 0 ? <TrendingUp size={15} /> : <TrendingDown />} Accuracy trend: {report.accuracyTrend >= 0 ? '+' : ''}{report.accuracyTrend.toFixed(1)} points comparing your newer reviewed half with the older half.</div>}
                {report.strengths.length > 0 && <div className="mt-3.5"><div className="label">What is working</div><ul className="flex flex-col gap-1.5">{report.strengths.map((s) => <li key={s} className="text-[12.5px] text-inksoft flex items-start gap-2"><Check size={14} className="text-brand flex-none mt-0.5" /> {s}</li>)}</ul></div>}
                <div className="mt-4 flex flex-col gap-2.5">
                  {report.focus.map((f, i) => (
                    <div key={i} className="rounded-xl border border-line bg-surface2 px-3.5 py-3">
                      <div className="font-extrabold text-[13px] leading-snug">{i + 1}. {f.title}</div>
                      <p className="text-[12px] text-muted mt-1 leading-relaxed">{f.detail}</p>
                      <Link to={f.link} className="btn btn-secondary btn-sm mt-2.5">{f.cta} <TrendingUp size={12} /></Link>
                    </div>
                  ))}
                </div>
                <p className="hint mt-3">The report uses all your recorded games, reviews and puzzle attempts, not only the selected timeframe.</p>
                <Link to="/coaches/review" className="btn btn-primary w-full mt-3"><MessageSquare size={14} /> Discuss this with Arjun, your review coach</Link>
              </section>

              <section className="card card-pad">
                <div className="section-title mb-3">Puzzle performance</div>
                <div className="grid grid-cols-2 gap-2.5 mb-3">
                  {[{ l: 'Rating', v: pz.rating ?? 1200 }, { l: 'Peak', v: pz.ratingPeak ?? '—' }, { l: 'Accuracy', v: pz.total ? `${pz.accuracy.toFixed(0)}%` : '—' }, { l: 'Avg time', v: pz.avgTimeMs !== null ? formatDuration(pz.avgTimeMs) : '—' }].map((x) => <div key={x.l} className="rounded-xl border border-line bg-surface2 px-3 py-2.5"><div className="font-mono font-extrabold text-[18px]">{x.v}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted mt-0.5">{x.l}</div></div>)}
                </div>
                <div className="flex flex-col gap-1.5 text-[12.5px] mb-3"><div className="flex justify-between"><span className="text-muted">Attempts</span><b>{pz.total} ({pz.correct} solved)</b></div><div className="flex justify-between"><span className="text-muted">Best streak (all modes)</span><b>{pz.bestStreak}</b></div><div className="flex justify-between"><span className="text-muted">Current streak</span><b>{pz.currentStreak}</b></div></div>
                {puzzleCats.length === 0 ? <p className="text-[12.5px] text-muted leading-relaxed">Solve a few tagged puzzles and your accuracy by theme will appear here. Themes with at least 3 attempts are used to pick your weakest category.</p> : (
                  <div className="flex flex-col gap-2">
                    {puzzleCats.map((c) => (
                      <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 items-center">
                        <div className="min-w-0"><div className="font-bold text-[12.5px] truncate">{c.label}{pz.weakestCategory === c.id && <span className="badge badge-gold ml-1.5 !text-[10px]">Weakest</span>}</div><div className="text-[11px] text-muted">{c.correct}/{c.attempts} correct</div></div>
                        <span className="font-mono font-extrabold text-[12.5px]">{c.accuracy.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                )}
                {pz.weakestCategory && <Link to={`/puzzles/train?category=${pz.weakestCategory}`} className="btn btn-primary btn-sm w-full mt-3"><Target size={13} /> Train {labelPuzzleCategory(pz.weakestCategory)}</Link>}
              </section>

              <Notice tone="neutral" icon={<Info size={15} />}>All numbers on this page come from actions saved in your account. Empty states stay empty until real data exists. Estimated performance in game review is a rough guide based on accuracy — it is not an official rating.</Notice>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function TrendingDown() {
  return <TrendingUp size={15} className="rotate-180" />;
}

/* ============================== Settings ============================== */

export function SettingsPage() {
  const { user, mode, signOut, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3000); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;
  const me = user;
  const prefs = db.preferences[me.id] ?? DEFAULT_PREFERENCES;

  function setPref<K extends keyof typeof prefs>(key: K, value: (typeof prefs)[K]) {
    updatePreferencesData(me.id, { [key]: value } as Partial<typeof prefs>);
  }
  function setNotif(key: keyof typeof prefs.notifications, value: boolean) {
    updatePreferencesData(me.id, { notifications: { ...prefs.notifications, [key]: value } });
  }

  function exportMine() {
    const myGameIds = new Set(db.games.filter((g) => g.userId === me.id).map((g) => g.id));
    const data = {
      exportedAt: new Date().toISOString(), note: 'wzChess local data export for one account',
      profile: me, preferences: prefs, ratings: db.ratings[me.id] ?? null,
      games: db.games.filter((g) => g.userId === me.id), reviews: Object.fromEntries(Object.entries(db.reviews).filter(([id]) => myGameIds.has(id))),
      highlights: db.highlights.filter((h) => h.userId === me.id), mistakes: db.mistakes.filter((m) => m.userId === me.id), collections: db.collections.filter((c) => c.userId === me.id),
      savedAnalyses: db.savedAnalyses.filter((s) => s.userId === me.id), customBots: db.customBots.filter((b) => b.userId === me.id), puzzleAttempts: db.puzzleAttempts.filter((p) => p.userId === me.id),
      coachProgress: db.coachProgress.filter((c) => c.userId === me.id), repertoires: db.repertoires.filter((r) => r.userId === me.id),
      friendships: db.friendships.filter((f) => f.requesterId === me.id || f.addresseeId === me.id), notifications: db.notifications.filter((n) => n.userId === me.id),
      messages: db.messages.filter((m) => m.fromUserId === me.id || m.toUserId === me.id), tournamentEntries: db.tournamentPlayers.filter((p) => p.userId === me.id),
      achievements: db.unlockedAchievements.filter((a) => a.userId === me.id), activityLog: db.activityLog.filter((a) => a.userId === me.id),
    };
    downloadText(`wzchess-my-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
    setNotice('Your data was exported as a JSON file.');
  }

  function doReset() {
    resetProgressData(me.id);
    setResetOpen(false);
    setNotice('Progress cleared: games, reviews, highlights, mistakes, puzzle attempts, lesson progress and notifications were removed.');
  }

  async function doDelete() {
    if (deleteText.trim().toUpperCase() !== 'DELETE') return;
    if (mode === 'local') removeLocalAccount(me.id);
    deleteAccountData(me);
    setDeleteOpen(false);
    await signOut();
    navigate('/');
  }

  const soundPreview = () => playSound('move', true, prefs.soundVolume);

  return (
    <div className="page max-w-[980px]">
      <PageHeader eyebrow="Settings" title="Make wzChess yours." subtitle="Board themes, piece sets, sound, analysis depth, play defaults, notifications and privacy. Every change is saved to your account automatically." actions={<span className="badge badge-brand"><Check size={11} /> Saved automatically</span>} />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="flex flex-col gap-5">
        {/* Account */}
        <section className="card card-pad">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Users size={18} /></span>
            <div className="min-w-0 flex-1"><h2 className="text-[17px] font-extrabold tracking-tight">Account</h2><p className="text-[12.5px] text-muted mt-0.5">{isGuest ? 'Browsing as a guest. Sign in from your profile to keep your progress.' : <>Signed in {mode === 'local' ? 'with a local account on this device' : 'with Clerk'}.</>}</p></div>
            <Link to="/profile" className="btn btn-secondary btn-sm"><Pencil size={13} /> Edit profile</Link>
          </div>
          <div className="grid sm:grid-cols-3 gap-3.5 mt-4">
            <Field label="Display name"><input className="input" value={me.displayName} readOnly disabled /></Field>
            <Field label="Username"><input className="input" value={`@${me.username}`} readOnly disabled /></Field>
            <Field label="Email"><input className="input" value={me.email} readOnly disabled /></Field>
          </div>
          <div className="mt-3 rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12px] text-muted leading-relaxed">Edit your name, username, bio, title, avatar colour and profile visibility from <Link to="/profile" className="font-bold text-brandink underline">your profile</Link>. {mode === 'local' ? 'Email and password changes are handled by Clerk when it is connected; in local mode, use Forgot password with your recovery code.' : 'Manage your email address and password in the Clerk account panel.'}</div>
        </section>

        {/* Board & pieces */}
        <section className="card card-pad">
          <div className="flex items-start gap-3.5 mb-4">
            <span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Palette size={18} /></span>
            <div><h2 className="text-[17px] font-extrabold tracking-tight">Board & pieces</h2><p className="text-[12.5px] text-muted mt-0.5">Pick a look and test it on the live preview. The same board is used in games, puzzles, lessons and review.</p></div>
          </div>
          <div className="grid lg:grid-cols-[minmax(0,1fr)_290px] gap-5 items-start">
            <div className="flex flex-col gap-4 min-w-0">
              <div>
                <div className="label">Appearance</div>
                <Segmented value={prefs.theme} onChange={(v) => setPref('theme', v)} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} />
              </div>
              <div>
                <div className="label">Board theme</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BOARD_THEMES.map((t) => {
                    const locked = !themeOwned(t.id, getWallet(db, me.id).owned);
                    return (
                      <button key={t.id} type="button" onClick={() => (locked ? navigate('/shop') : setPref('boardTheme', t.id))} className={`relative rounded-xl border-2 p-2 text-left transition-all ${prefs.boardTheme === t.id ? 'border-brand bg-brandsoft/40' : 'border-line bg-surface hover:border-linestrong'}`} title={locked ? 'Buy this board in the Shop' : t.name}>
                        <div className="grid grid-cols-4 rounded-lg overflow-hidden h-7 mb-1.5"><div style={{ background: t.light }} /><div style={{ background: t.dark }} /><div style={{ background: t.light }} /><div style={{ background: t.dark }} /><div style={{ background: t.dark }} /><div style={{ background: t.light }} /><div style={{ background: t.dark }} /><div style={{ background: t.light }} /></div>
                        <div className="text-[11.5px] font-bold truncate">{t.name}</div>
                        {locked && <span className="absolute top-1.5 right-1.5 badge badge-gold !h-[16px] !text-[9px] !px-1.5">Shop</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="label">Piece set</div>
                <div className="grid grid-cols-3 gap-2">
                  {PIECE_SETS.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPref('pieceSet', p.id)} className={`rounded-xl border-2 px-2.5 py-2.5 text-left transition-all ${prefs.pieceSet === p.id ? 'border-brand bg-brandsoft/40' : 'border-line bg-surface hover:border-linestrong'}`}>
                      <div className="flex items-center justify-center gap-1 mb-1.5">{(['wK', 'wQ', 'wN', 'bK'] as const).map((pc) => <img key={pc} src={asset(`pieces/${p.id}/${pc}.svg`)} alt="" className="w-7 h-7 object-contain" />)}</div>
                      <div className="text-[12px] font-extrabold">{p.name}</div><div className="text-[10.5px] text-muted leading-snug mt-0.5">{p.description}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-x-5 gap-y-3">
                {([['showCoordinates', 'Show board coordinates', 'Files a–h and ranks 1–8 around the board.'], ['showLegalMoves', 'Highlight legal moves', 'Dots for empty squares and rings for captures.'], ['animations', 'Animate piece moves', 'Short slide animation when pieces move.'], ['autoQueen', 'Always promote to queen', 'Skip the promotion menu. Knights, bishops and rooks can still be chosen in the Analysis Board editor.'], ['premoves', 'Allow premoves', 'Queue a move while the opponent is thinking (computer and local games).']] as const).map(([key, label, desc]) => (
                  <label key={key} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">{label}</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">{desc}</span></span><Toggle checked={Boolean(prefs[key])} onChange={(v) => setPref(key, v)} /></label>
                ))}
              </div>
            </div>
            <div className="w-full max-w-[290px] mx-auto lg:mx-0 lg:sticky lg:top-4">
              <div className="label">Live preview</div>
              <ChessBoard fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5" orientation="white" movableColor="none" lastMove={{ from: 'f1', to: 'c4' }} pieceSet={prefs.pieceSet} boardTheme={prefs.boardTheme} showCoordinates={prefs.showCoordinates} showLegalMoves={prefs.showLegalMoves} animate={prefs.animations} />
              <p className="hint mt-2">A sample Italian Game position with the selected theme, pieces and coordinate setting.</p>
            </div>
          </div>
        </section>

        {/* Play defaults & sound */}
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <section className="card card-pad">
            <div className="flex items-start gap-3.5 mb-4"><span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Swords size={18} /></span><div><h2 className="text-[17px] font-extrabold tracking-tight">Play defaults</h2><p className="text-[12.5px] text-muted mt-0.5">Used when you open Play Computer, Bot Arena or create a room.</p></div></div>
            <div className="flex flex-col gap-3.5">
              <Field label="Default time control"><select className="select" value={prefs.defaultTimeControl} onChange={(e) => setPref('defaultTimeControl', e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
              <Field label="Preferred colour"><Segmented value={prefs.preferredColor} onChange={(v) => setPref('preferredColor', v)} options={[{ value: 'random', label: 'Random' }, { value: 'white', label: 'White' }, { value: 'black', label: 'Black' }]} /></Field>
              <label className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Auto-open game review</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">After a standard game ends, start the free review automatically. Turn this off to review manually from Game History.</span></span><Toggle checked={prefs.autoReview} onChange={(v) => setPref('autoReview', v)} /></label>
              <label className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Confirm before resigning</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">Show a confirmation dialog before a resignation is sent.</span></span><Toggle checked={prefs.confirmResign} onChange={(v) => setPref('confirmResign', v)} /></label>
            </div>
          </section>

          <section className="card card-pad">
            <div className="flex items-start gap-3.5 mb-4"><span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Volume2 size={18} /></span><div><h2 className="text-[17px] font-extrabold tracking-tight">Sound</h2><p className="text-[12.5px] text-muted mt-0.5">Move, capture, castle, check and game-end sounds are generated in your browser. No audio files are downloaded.</p></div></div>
            <div className="flex flex-col gap-3.5">
              <label className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Sound effects</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">Play sounds for moves, captures, checks and game endings.</span></span><Toggle checked={prefs.soundEnabled} onChange={(v) => setPref('soundEnabled', v)} /></label>
              <div>
                <div className="flex items-center justify-between mb-1.5"><span className="label !mb-0">Volume</span><span className="font-mono text-[12px] font-bold">{Math.round(prefs.soundVolume * 100)}%</span></div>
                <div className="flex items-center gap-3"><input type="range" min={0} max={1} step={0.05} value={prefs.soundVolume} onChange={(e) => setPref('soundVolume', Number(e.target.value))} className="flex-1 accent-[var(--brand)]" aria-label="Sound volume" /><button type="button" className="btn btn-secondary btn-sm" onClick={soundPreview} disabled={!prefs.soundEnabled}><Volume2 size={13} /> Test sound</button></div>
                <p className="hint mt-2">Browsers need one click or tap on the page before audio can start. The test button also unlocks audio for the session.</p>
              </div>
            </div>
          </section>
        </div>

        {/* Analysis */}
        <section className="card card-pad">
          <div className="flex items-start gap-3.5 mb-4"><span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Brain size={18} /></span><div><h2 className="text-[17px] font-extrabold tracking-tight">Analysis & review</h2><p className="text-[12.5px] text-muted mt-0.5">Defaults for the Analysis Board and Game Review. Deeper settings take more time per position. All engine work runs locally with Stockfish 19 Lite.</p></div></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5"><span className="label !mb-0">Analysis depth</span><span className="font-mono text-[12px] font-bold">depth {prefs.analysisDepth}</span></div>
              <input type="range" min={8} max={20} step={2} value={Math.max(8, Math.min(20, prefs.analysisDepth))} onChange={(e) => setPref('analysisDepth', Number(e.target.value))} className="w-full accent-[var(--brand)]" aria-label="Analysis depth" />
              <p className="hint mt-1.5">Used by the default depth selector in the Analysis Board. Higher depth is stronger but slower; depth 14 is a good balance.</p>
            </div>
            <div>
              <Field label="Engine lines shown"><Segmented value={String(Math.max(1, Math.min(4, prefs.multiPV))) as '1' | '2' | '3' | '4'} onChange={(v) => setPref('multiPV', Number(v))} options={[{ value: '1', label: '1 line' }, { value: '2', label: '2 lines' }, { value: '3', label: '3 lines' }, { value: '4', label: '4 lines' }]} /></Field>
              <p className="hint mt-2">More lines give you alternatives to compare, but each search spends its time across all lines. The Analysis Board has its own depth and lines selectors.</p>
            </div>
            <label className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer sm:col-span-2"><span><span className="block font-extrabold text-[13px]">Show evaluation bar</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">Default for game modes that display the engine evaluation bar. Practice and game modes may override this to avoid giving hints.</span></span><Toggle checked={prefs.showEvalBar} onChange={(v) => setPref('showEvalBar', v)} /></label>
          </div>
        </section>

        {/* Notifications */}
        <section className="card card-pad">
          <div className="flex items-start gap-3.5 mb-4"><span className="w-10 h-10 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Award size={18} /></span><div><h2 className="text-[17px] font-extrabold tracking-tight">Notifications</h2><p className="text-[12.5px] text-muted mt-0.5">Choose which real events create notifications. In-app notifications are always listed on the Notifications page; these switches control which kinds are generated for you.</p></div></div>
          <div className="grid sm:grid-cols-2 gap-x-5 gap-y-3">
            {([['inApp', 'In-app notifications', 'Master switch for in-app notification items.'], ['email', 'Email notifications', 'Requires an email backend (not connected in local mode).'], ['friends', 'Friend requests', 'When someone sends you a friend request.'], ['tournaments', 'Tournament updates', 'Pairings, results and club news.'], ['messages', 'Direct messages', 'When a friend sends you a message.'], ['achievements', 'Achievements & ratings', 'When you unlock an achievement or reach a puzzle milestone.'], ['analysis', 'Review & analysis updates', 'When a game review or review-related notice is ready.']] as const).map(([key, label, desc]) => (
              <label key={key} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">{label}</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">{desc}</span></span><Toggle checked={prefs.notifications[key]} onChange={(v) => setNotif(key, v)} /></label>
            ))}
          </div>
          <p className="hint mt-3">Local mode has no email service, so email notifications remain off in practice. This preference is saved for when the backend is connected.</p>
        </section>

        {/* Data & privacy */}
        <section className="card card-pad border-danger/30">
          <div className="flex items-start gap-3.5 mb-4"><span className="w-10 h-10 rounded-2xl bg-danger/10 border border-danger/30 grid place-items-center text-danger flex-none"><Shield size={18} /></span><div><h2 className="text-[17px] font-extrabold tracking-tight">Data & privacy</h2><p className="text-[12.5px] text-muted mt-0.5">Your data lives in this browser profile in local mode. Export it, clear selected progress or delete your account.</p></div></div>
          <label className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer mb-4"><span><span className="block font-extrabold text-[13px]">Public profile</span><span className="block text-[11.5px] text-muted mt-0.5 leading-relaxed">Allow other local accounts to see your profile, ratings and statistics. You can also change this in Edit profile.</span></span><Toggle checked={me.isPublic} onChange={(v) => updateProfileData(me.id, { isPublic: v })} /></label>
          <div className="grid md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-line bg-surface2 px-3.5 py-3.5 flex flex-col">
              <div className="font-extrabold text-[13.5px] flex items-center gap-2"><Download size={15} /> Export my data</div>
              <p className="text-[12px] text-muted mt-1.5 leading-relaxed flex-1">Download a JSON copy of your profile, settings, games, reviews, highlights, puzzles, lessons, repertoires and messages.</p>
              <button type="button" className="btn btn-secondary btn-sm mt-3 self-start" onClick={exportMine}><Download size={13} /> Export JSON</button>
            </div>
            <div className="rounded-xl border border-line bg-surface2 px-3.5 py-3.5 flex flex-col">
              <div className="font-extrabold text-[13.5px] flex items-center gap-2"><RotateCcw size={15} /> Reset progress</div>
              <p className="text-[12px] text-muted mt-1.5 leading-relaxed flex-1">Delete your games, reviews, highlights, mistakes, puzzle attempts, lesson progress and notifications. Your profile, XP, ratings, repertoires, friends and messages are kept.</p>
              <button type="button" className="btn btn-secondary btn-sm mt-3 self-start" onClick={() => setResetOpen(true)}><RotateCcw size={13} /> Reset progress</button>
            </div>
            <div className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-3.5 flex flex-col">
              <div className="font-extrabold text-[13.5px] flex items-center gap-2 text-danger"><Trash2 size={15} /> Delete account</div>
              <p className="text-[12px] text-muted mt-1.5 leading-relaxed flex-1">Permanently delete your wzChess profile and personal data from this browser. Games, reviews, messages and settings on this device are removed.</p>
              <button type="button" className="btn btn-danger btn-sm mt-3 self-start" onClick={() => { setDeleteText(''); setDeleteOpen(true); }}><Trash2 size={13} /> Delete account</button>
            </div>
          </div>
          <p className="hint mt-3">{mode === 'local' ? 'Deleting a local account also removes its local sign-in record. Other local accounts on this device are not affected.' : 'With Clerk connected, this removes your wzChess profile stored locally in this browser. Delete the Clerk account itself in Clerk’s account panel.'}</p>
        </section>
      </div>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Reset your progress?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setResetOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={doReset}><RotateCcw size={14} /> Clear progress</button></>}>
        <p className="text-[14px] text-inksoft">This removes your saved games, reviews, highlights, mistakes, puzzle attempts, lesson progress and notifications. Your profile, XP, puzzle rating, repertoires, friends and messages stay.</p>
        <p className="text-[13px] text-muted mt-2">This cannot be undone. Export your data first if you want a copy.</p>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" disabled={deleteText.trim().toUpperCase() !== 'DELETE'} onClick={() => void doDelete()}><Trash2 size={14} /> Delete account permanently</button></>}>
        <p className="text-[14px] text-inksoft">This permanently deletes your profile, settings, games, reviews, highlights, mistakes, puzzle attempts, lessons, repertoires, notifications, messages and club memberships from this browser. {mode === 'local' ? 'Your local sign-in record is removed too.' : 'Your Clerk login itself must be deleted in Clerk.'}</p>
        <p className="text-[13px] text-muted mt-2">You will be signed out immediately. This cannot be undone.</p>
        <div className="mt-3.5"><Field label="Confirm deletion — type DELETE"><input className="input" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" autoComplete="off" /></Field></div>
      </Modal>
    </div>
  );
}
