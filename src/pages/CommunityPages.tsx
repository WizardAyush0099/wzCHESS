import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Bell, BellOff, CalendarDays, Check, ChevronRight, Clock3, Crown, Download, Eye, Flag, Info, Mail, MailOpen,
  MessageSquare, Plus, Search, Send, ShieldAlert, Swords, Trash2, Trophy, UserMinus, UserPlus, Users, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { mutateDB } from '../lib/db';
import { notify } from '../lib/notify';
import {
  deleteNotification, markAllNotificationsRead, markNotificationRead, reportUser, toggleBlock, isBlockedEitherWay,
} from '../lib/services';
import type { Club, NotificationType, TimeControl, Tournament, TournamentFormat, UserProfile } from '../types';
import { TIME_CONTROLS, formatDate, getTimeControl, roomCode, timeAgo, timeControlTitle, uid } from '../lib/chess';
import { Avatar, EmptyState, Field, Modal, Notice, PageHeader, ResultPill, Segmented, StatCard, Toggle } from '../components/ui';

function LocalModeNotice({ children }: { children?: React.ReactNode }) {
  return (
    <Notice tone="neutral" icon={<Info size={15} />}>
      <strong>Local mode:</strong> {children ?? 'Community features work between local accounts on this device. Cross-device friends, messaging, clubs and tournaments need the Supabase backend (schema included in supabase/schema.sql).'}
    </Notice>
  );
}

function userName(users: UserProfile[], id: string | null | undefined, fallback = 'Unknown player'): string {
  if (!id) return fallback;
  return users.find((u) => u.id === id)?.displayName ?? fallback;
}

/* ------------------------------ Leaderboards ------------------------------ */

type LBCategory = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'puzzle';

export function LeaderboardsPage() {
  const { user } = useAuth();
  const db = useDB();
  const [cat, setCat] = useState<LBCategory>('puzzle');
  if (!user) return null;

  const entries = db.users.map((u) => {
    const r = db.ratings[u.id];
    const entry = r ? r[cat] : null;
    const games = cat === 'puzzle' ? db.puzzleAttempts.filter((a) => a.userId === u.id).length : db.games.filter((g) => g.userId === u.id && g.timeControl.category === cat).length;
    return { u, rating: entry?.rating ?? null, peak: entry?.peak ?? null, games, rated: entry?.games ?? 0 };
  }).filter((e) => e.rating !== null).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.rated - a.rated);

  const labels: Record<LBCategory, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', classical: 'Classical', puzzle: 'Puzzles' };
  const ratedOnlineUnavailable = cat !== 'puzzle' && entries.every((e) => e.games === 0);

  return (
    <div className="page">
      <PageHeader eyebrow="Leaderboards" title="Who is on top?" subtitle="Puzzle ratings are real and update after every attempt. Chess ratings stay unrated until server-rated online play is enabled — practice games never change them." />
      <LocalModeNotice>Leaderboards list the local accounts stored in this browser. Global leaderboards need the Supabase backend.</LocalModeNotice>

      <div className="flex flex-wrap gap-1.5 mb-5">
        {(Object.keys(labels) as LBCategory[]).map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={`chip ${cat === c ? 'chip-active' : ''}`}>{labels[c]}</button>)}
      </div>

      {entries.length === 0 ? (
        <div className="card card-pad">
          <EmptyState icon={<Trophy size={22} />} title={cat === 'puzzle' ? 'No puzzle ratings yet' : `No ${labels[cat].toLowerCase()} ratings yet`} text={cat === 'puzzle' ? 'Every account starts with a provisional puzzle rating of 1200. Solve a puzzle to appear on the board.' : 'Chess ratings are intentionally “Unrated” until rated online games are served by the backend. Computer, Bot Arena and local games are practice and do not change ratings.'} action={<Link to={cat === 'puzzle' ? '/puzzles' : '/play/computer'} className="btn btn-primary btn-sm">{cat === 'puzzle' ? 'Solve a puzzle' : 'Play a practice game'}</Link>} />
        </div>
      ) : (
        <>
          {ratedOnlineUnavailable && <Notice tone="info" icon={<Info size={16} />}>The accounts below have no rated {labels[cat].toLowerCase()} games yet. Local records kept for reference. Rated chess starts only when server-validated online games are enabled.</Notice>}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead><tr className="text-[10.5px] uppercase tracking-wider text-muted border-b border-line bg-surface2/60"><th className="px-4 py-3 font-extrabold w-[70px]">Rank</th><th className="px-3 py-3 font-extrabold">Player</th><th className="px-3 py-3 font-extrabold text-right">Rating</th><th className="px-3 py-3 font-extrabold text-right">Peak</th><th className="px-3 py-3 font-extrabold text-right">{cat === 'puzzle' ? 'Attempts' : 'Games'}</th><th className="px-3 py-3 font-extrabold text-right">Rated {cat === 'puzzle' ? 'attempts' : 'games'}</th></tr></thead>
                <tbody>
                  {entries.map((e, i) => (
                    <tr key={e.u.id} className={`border-b border-line last:border-0 ${e.u.id === user.id ? 'bg-brandsoft/40' : 'hover:bg-surface2/40'} transition-colors`}>
                      <td className="px-4 py-3"><span className={`w-8 h-8 rounded-xl grid place-items-center font-mono font-extrabold text-[13px] ${i === 0 ? 'bg-gold/20 text-gold' : i === 1 ? 'bg-surface3 text-inksoft' : i === 2 ? 'bg-[#b5623c]/20 text-[#d58a62]' : 'text-muted'}`}>{i + 1}</span></td>
                      <td className="px-3 py-3"><Link to={`/profile/${e.u.username}`} className="flex items-center gap-3 group"><Avatar name={e.u.displayName} src={e.u.avatarUrl} color={e.u.avatarColor} size={36} /><span className="min-w-0"><span className="flex items-center gap-1.5 font-extrabold text-[13.5px] group-hover:text-brandink transition-colors"><span className="truncate">{e.u.displayName}</span>{e.u.title && <span className="badge badge-gold !text-[10px]">{e.u.title}</span>}{e.u.id === user.id && <span className="badge badge-brand !text-[10px]">You</span>}</span><span className="block text-[11.5px] text-muted">@{e.u.username}</span></span></Link></td>
                      <td className="px-3 py-3 text-right font-mono font-extrabold text-[16px]">{e.rating}</td>
                      <td className="px-3 py-3 text-right font-mono text-[12.5px] text-muted font-bold">{e.peak ?? '—'}</td>
                      <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold">{e.games}</td>
                      <td className="px-3 py-3 text-right font-mono text-[12.5px] text-muted">{e.rated}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="hint mt-3">{cat === 'puzzle' ? 'Puzzle ratings use an Elo-style update from real attempts. Provisional ratings move faster for the first 10 attempts.' : 'Chess rating categories start unrated. No numbers are invented for display.'}</p>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Friends ------------------------------ */

export function FriendsPage() {
  const { user, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3000); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;

  const me = user;
  const rels = db.friendships.filter((f) => f.requesterId === me.id || f.addresseeId === me.id);
  const friends = rels.filter((f) => f.status === 'accepted').map((f) => ({ f, other: db.users.find((u) => u.id === (f.requesterId === me.id ? f.addresseeId : f.requesterId)) })).filter((x): x is { f: typeof x.f; other: UserProfile } => Boolean(x.other));
  const incoming = rels.filter((f) => f.status === 'pending' && f.addresseeId === me.id);
  const outgoing = rels.filter((f) => f.status === 'pending' && f.requesterId === me.id);
  const blocked = db.blockedUsers.filter((b) => b.userId === me.id);
  const others = db.users.filter((u) => u.id !== me.id);
  const q = query.trim().toLowerCase().replace(/^@/, '');
  const matches = q ? db.users.filter((u) => u.id !== me.id && u.id !== 'guest' && u.username.toLowerCase().includes(q)).slice(0, 8) : [];

  function relation(u: UserProfile) {
    return rels.find((f) => (f.requesterId === me.id && f.addresseeId === u.id) || (f.requesterId === u.id && f.addresseeId === me.id));
  }

  function sendRequest(u: UserProfile) {
    if (isBlockedEitherWay(me.id, u.id)) { setNotice('You cannot send a friend request to a blocked player.'); return; }
    const existing = relation(u);
    if (existing?.status === 'accepted') { setNotice(`${u.displayName} is already your friend.`); return; }
    if (existing?.status === 'pending') { setNotice(existing.requesterId === me.id ? `A request to ${u.displayName} is already pending.` : `${u.displayName} has already sent you a request — accept it below.`); return; }
    mutateDB((draft) => {
      if (existing) { existing.status = 'pending'; existing.requesterId = me.id; existing.addresseeId = u.id; existing.createdAt = new Date().toISOString(); }
      else draft.friendships.push({ id: uid('fr'), requesterId: me.id, addresseeId: u.id, status: 'pending', createdAt: new Date().toISOString() });
      notify(draft, u.id, 'friend', `${me.displayName} sent you a friend request`, 'Open Friends to accept or decline.', '/friends');
    });
    setNotice(`Friend request sent to ${u.displayName}. They will see it in their notifications and Friends page.`);
  }

  function respond(id: string, accept: boolean, otherId: string) {
    mutateDB((draft) => {
      const f = draft.friendships.find((x) => x.id === id);
      if (!f) return;
      f.status = accept ? 'accepted' : 'declined';
      if (accept) notify(draft, otherId, 'friend', `${me.displayName} accepted your friend request`, 'You can now challenge each other and send messages.', '/friends');
    });
    setNotice(accept ? 'Friend request accepted.' : 'Friend request declined.');
  }

  function cancelRequest(id: string) {
    mutateDB((draft) => { draft.friendships = draft.friendships.filter((f) => f.id !== id); });
    setNotice('Friend request cancelled.');
  }

  function removeFriend(id: string, name: string) {
    mutateDB((draft) => { draft.friendships = draft.friendships.filter((f) => f.id !== id); });
    setNotice(`${name} was removed from your friends.`);
  }

  function challenge(u: UserProfile) {
    if (isGuest) {
      navigate('/sign-in');
      return;
    }
    const code = roomCode();
    const tcId = db.preferences[me.id]?.defaultTimeControl ?? '10+0';
    mutateDB((draft) => {
      draft.challenges.unshift({ id: uid('chl'), fromUserId: me.id, toUserId: u.id, roomCode: code, timeControlId: tcId, status: 'open', createdAt: new Date().toISOString() });
      notify(draft, u.id, 'challenge', `${me.displayName} challenged you`, `Private room ${code} · ${timeControlTitle(getTimeControl(tcId))}. Open Friends to accept.`, '/friends');
    });
    navigate(`/play/online/room/${code}?host=1&tc=${encodeURIComponent(tcId)}`);
  }

  function block(u: UserProfile, unblock = false) {
    if (unblock) { toggleBlock(me.id, u.id); setNotice(`${u.displayName} is unblocked.`); return; }
    toggleBlock(me.id, u.id);
    setNotice(`${u.displayName} is blocked. You will not see their messages or receive new challenges from them.`);
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Friends" title="Your chess circle." subtitle="Add local players, accept requests, challenge friends to a private room and send direct messages." />
      <LocalModeNotice>Accounts below exist in this browser. Challenge rooms open live in two tabs of this browser; internet play needs the backend.</LocalModeNotice>

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          <section className="card card-pad">
            <h2 className="text-[17px] font-extrabold tracking-tight">Add a friend</h2>
            <p className="text-[12.5px] text-muted mt-1">Search registered usernames and send a friend request.</p>
            <div className="relative mt-3"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search username, e.g. alex" aria-label="Search username" /></div>
            {q && (
              <div className="mt-3 flex flex-col divide-y divide-line rounded-xl border border-line overflow-hidden">
                {matches.length === 0 && <div className="px-3.5 py-3 text-[12.5px] text-muted">No registered username matches “{query.trim()}”. Check the spelling.</div>}
                {matches.map((u) => {
                  const rel = relation(u);
                  return (
                    <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} glyph={u.avatarGlyph} size={34} />
                      <div className="min-w-0 flex-1"><div className="font-bold text-[13px] truncate">{u.displayName}</div><div className="text-[11.5px] text-muted truncate">@{u.username}</div></div>
                      {!rel || rel.status === 'declined' ? (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => { sendRequest(u); setQuery(''); }}><UserPlus size={13} /> Add</button>
                      ) : rel.status === 'accepted' ? (
                        <span className="badge badge-brand">Friends</span>
                      ) : rel.requesterId === me.id ? (
                        <span className="badge">Request sent</span>
                      ) : (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => respond(rel.id, true, u.id)}>Accept</button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {incoming.length > 0 && (
            <section>
              <h2 className="text-[16px] font-extrabold tracking-tight mb-2.5">Friend requests <span className="text-muted">({incoming.length})</span></h2>
              <div className="flex flex-col gap-2.5">
                {incoming.map((f) => {
                  const u = db.users.find((x) => x.id === f.requesterId); if (!u) return null;
                  return (
                    <div key={f.id} className="card px-4 py-3 flex flex-wrap items-center gap-3">
                      <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={38} />
                      <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px] truncate">{u.displayName}</div><div className="text-[11.5px] text-muted">@{u.username} · {timeAgo(f.createdAt)}</div></div>
                      <div className="flex gap-1.5"><button type="button" className="btn btn-primary btn-sm" onClick={() => respond(f.id, true, u.id)}><Check size={13} /> Accept</button><button type="button" className="btn btn-secondary btn-sm" onClick={() => respond(f.id, false, u.id)}><X size={13} /> Decline</button></div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-[16px] font-extrabold tracking-tight mb-2.5">My friends <span className="text-muted">({friends.length})</span></h2>
            {friends.length === 0 ? (
              <div className="card card-pad"><EmptyState icon={<Users size={22} />} title="No friends yet" text="Send a request using a username or add someone from the local players list. Once accepted, you can challenge them or open a chat." /></div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {friends.map(({ f, other }) => {
                  const isBlocked = db.blockedUsers.some((b) => b.userId === me.id && b.blockedUserId === other.id);
                  const challengeOpen = db.challenges.some((c) => c.fromUserId === me.id && c.toUserId === other.id && c.status === 'open' && c.roomCode);
                  return (
                    <article key={f.id} className="card card-pad flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <Link to={`/profile/${other.username}`} className="flex-none"><Avatar name={other.displayName} src={other.avatarUrl} color={other.avatarColor} glyph={other.avatarGlyph} size={42} /></Link>
                        <Link to={`/profile/${other.username}`} className="min-w-0 flex-1 group"><div className="font-extrabold text-[14px] truncate group-hover:text-brandink transition-colors">{other.displayName}{other.title ? <span className="badge badge-gold ml-1.5 !text-[10px]">{other.title}</span> : null}</div><div className="text-[11.5px] text-muted truncate">@{other.username} · friends since {formatDate(f.createdAt)}</div></Link>
                        {isBlocked && <span className="badge"><ShieldAlert size={10} /> Blocked</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => challenge(other)} disabled={isBlocked}><Swords size={13} /> Challenge</button>
                        <Link to={`/messages?to=${other.id}`} className="btn btn-secondary btn-sm"><MessageSquare size={13} /> Message</Link>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { reportUser(me.id, other.id, other.displayName, 'Conduct', 'Reported from Friends page.'); setNotice('Report submitted to the local moderation queue.'); }}><Flag size={13} /> Report</button>
                        {isBlocked
                          ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => block(other, true)}>Unblock</button>
                          : <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => block(other)}><ShieldAlert size={13} /> Block</button>}
                        <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => removeFriend(f.id, other.displayName)}><UserMinus size={13} /> Remove</button>
                      </div>
                      {challengeOpen && <div className="text-[11.5px] text-muted">You have an open challenge with {other.displayName}. Open Play Online to create a new room or share the previous code.</div>}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {outgoing.length > 0 && (
            <section>
              <h2 className="text-[16px] font-extrabold tracking-tight mb-2.5">Sent requests <span className="text-muted">({outgoing.length})</span></h2>
              <div className="flex flex-col gap-2">
                {outgoing.map((f) => {
                  const u = db.users.find((x) => x.id === f.addresseeId); if (!u) return null;
                  return (
                    <div key={f.id} className="card px-4 py-3 flex flex-wrap items-center gap-3">
                      <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={34} />
                      <div className="min-w-0 flex-1"><div className="font-extrabold text-[13px] truncate">{u.displayName}</div><div className="text-[11.5px] text-muted">@{u.username} · sent {timeAgo(f.createdAt)}</div></div>
                      <span className="badge">Pending</span>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => cancelRequest(f.id)}>Cancel</button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {blocked.length > 0 && (
            <section>
              <h2 className="text-[16px] font-extrabold tracking-tight mb-2.5">Blocked players <span className="text-muted">({blocked.length})</span></h2>
              <div className="flex flex-col gap-2">
                {blocked.map((b) => {
                  const u = db.users.find((x) => x.id === b.blockedUserId); if (!u) return null;
                  return (
                    <div key={b.id} className="card px-4 py-3 flex flex-wrap items-center gap-3">
                      <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={32} />
                      <div className="min-w-0 flex-1"><div className="font-extrabold text-[13px] truncate">{u.displayName}</div><div className="text-[11.5px] text-muted">@{u.username} · blocked {timeAgo(b.createdAt)}</div></div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => block(u, true)}>Unblock</button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4 min-w-0">
          <div className="card card-pad">
            <div className="section-title mb-3">Players on this device <span className="text-muted font-bold">({others.length})</span></div>
            {others.length === 0 ? <p className="text-[12.5px] text-muted leading-relaxed">There are no other local accounts yet. Create a second account from Sign Up on this browser (sign out first) and both accounts will appear here.</p> : (
              <div className="flex flex-col divide-y divide-[var(--line)]">
                {others.map((u) => {
                  const rel = relation(u);
                  const isBlocked = isBlockedEitherWay(me.id, u.id);
                  return (
                    <div key={u.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
                      <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={32} />
                      <div className="min-w-0 flex-1"><Link to={`/profile/${u.username}`} className="block font-bold text-[12.5px] truncate hover:text-brandink">{u.displayName}</Link><div className="text-[11px] text-muted truncate">@{u.username}{rel?.status === 'accepted' ? ' · friend' : rel?.status === 'pending' ? ' · pending' : ''}</div></div>
                      {rel?.status === 'accepted' ? <span className="badge badge-brand"><Check size={10} /> Friends</span> : rel?.status === 'pending' ? <span className="badge">Pending</span> : <button type="button" className="btn btn-secondary btn-sm" onClick={() => sendRequest(u)} disabled={isBlocked}><UserPlus size={13} /> Add</button>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <Notice tone="neutral" icon={<Info size={15} />}>Friend requests, challenges and blocks are saved locally. Reports go to the local moderation queue on the Admin page. They are not sent to a remote server in local mode.</Notice>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Clubs ------------------------------ */

export function ClubsPage() {
  const { user } = useAuth();
  const db = useDB();
  const [openId, setOpenId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3000); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;
  const me = user;

  const membersOf = (clubId: string) => db.clubMembers.filter((m) => m.clubId === clubId);
  const myClubIds = new Set(db.clubMembers.filter((m) => m.userId === me.id).map((m) => m.clubId));
  const clubs = db.clubs.filter((c) => c.isPublic || myClubIds.has(c.id) || c.ownerId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const openClub: Club | null = openId ? db.clubs.find((c) => c.id === openId) ?? null : null;
  const openMembers = openClub ? membersOf(openClub.id) : [];
  const isOwner = Boolean(openClub && openClub.ownerId === me.id);
  const amMember = Boolean(openClub && openMembers.some((m) => m.userId === me.id));
  const addable = openClub ? db.users.filter((u) => !openMembers.some((m) => m.userId === u.id)) : [];

  function createClub(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    let base = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'club';
    let slug = base; let n = 1;
    while (db.clubs.some((c) => c.slug === slug)) { n += 1; slug = `${base}-${n}`; }
    const club: Club = { id: uid('club'), name: trimmed.slice(0, 48), slug, description: desc.trim().slice(0, 300), ownerId: me.id, isPublic, createdAt: new Date().toISOString() };
    mutateDB((draft) => {
      draft.clubs.unshift(club);
      draft.clubMembers.push({ id: uid('cm'), clubId: club.id, userId: me.id, role: 'owner', joinedAt: new Date().toISOString() });
    });
    setName(''); setDesc(''); setIsPublic(true); setCreateOpen(false); setOpenId(club.id); setNotice(`Club “${club.name}” created. You are the owner.`);
  }

  function joinClub(club: Club) {
    if (db.clubMembers.some((m) => m.clubId === club.id && m.userId === me.id)) return;
    mutateDB((draft) => { draft.clubMembers.push({ id: uid('cm'), clubId: club.id, userId: me.id, role: 'member', joinedAt: new Date().toISOString() }); });
    setNotice(`You joined ${club.name}.`);
  }

  function leaveClub(club: Club) {
    mutateDB((draft) => { draft.clubMembers = draft.clubMembers.filter((m) => !(m.clubId === club.id && m.userId === me.id)); });
    setNotice(`You left ${club.name}.`);
  }

  function addMember(club: Club, userId: string) {
    if (db.clubMembers.some((m) => m.clubId === club.id && m.userId === userId)) return;
    mutateDB((draft) => {
      draft.clubMembers.push({ id: uid('cm'), clubId: club.id, userId, role: 'member', joinedAt: new Date().toISOString() });
      notify(draft, userId, 'club', `You were added to ${club.name}`, `${me.displayName} added you to the club. Open Clubs to see the members.`, '/clubs');
    });
    setNotice(`${userName(db.users, userId)} was added to ${club.name}.`);
  }

  function removeMember(club: Club, userId: string) {
    mutateDB((draft) => { draft.clubMembers = draft.clubMembers.filter((m) => !(m.clubId === club.id && m.userId === userId)); });
    setNotice('Member removed from the club.');
  }

  function deleteClub(club: Club) {
    mutateDB((draft) => { draft.clubs = draft.clubs.filter((c) => c.id !== club.id); draft.clubMembers = draft.clubMembers.filter((m) => m.clubId !== club.id); });
    setDeleteOpen(false); setOpenId(null); setNotice(`Club “${club.name}” was deleted.`);
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Clubs" title="Find your people." subtitle="Create a club for your school, workplace or online friends. Members can be added by the owner, and everyone in the club shares a member list." actions={<button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={15} /> Create club</button>} />
      <LocalModeNotice>Clubs and memberships are stored locally among accounts in this browser. Private clubs are hidden from non-members on this device.</LocalModeNotice>

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      {clubs.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Users size={22} />} title="No clubs yet" text="Create the first club. Give it a name and a short description, then add players from this device or let them join if it is public." action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Plus size={14} /> Create club</button>} /></div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clubs.map((c) => {
            const members = membersOf(c.id);
            const joined = myClubIds.has(c.id);
            const owner = db.users.find((u) => u.id === c.ownerId);
            return (
              <article key={c.id} className="card card-pad flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="w-12 h-12 rounded-2xl bg-brandsoft text-brandink grid place-items-center flex-none"><Users size={22} /></span>
                  <div className="flex flex-wrap gap-1.5 justify-end"><span className="badge">{c.isPublic ? 'Public' : 'Private'}</span>{joined && <span className="badge badge-brand"><Check size={10} /> Member</span>}</div>
                </div>
                <div><h3 className="font-extrabold text-[16.5px] tracking-tight leading-snug">{c.name}</h3><p className="text-[12.5px] text-muted mt-1 leading-relaxed line-clamp-3">{c.description || 'No description yet.'}</p></div>
                <div className="text-[11.5px] text-muted">Owner: <b className="text-ink">{owner?.displayName ?? 'Unknown'}</b> · {members.length} member{members.length === 1 ? '' : 's'} · created {formatDate(c.createdAt)}</div>
                <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenId(c.id)}><Eye size={13} /> Open club</button>
                  {!joined && c.isPublic && <button type="button" className="btn btn-primary btn-sm" onClick={() => joinClub(c)}><UserPlus size={13} /> Join</button>}
                  {joined && c.ownerId !== me.id && <button type="button" className="btn btn-ghost btn-sm" onClick={() => leaveClub(c)}>Leave</button>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a club" size="md">
        <form onSubmit={createClub} className="flex flex-col gap-4">
          <Field label="Club name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} placeholder="e.g. Monday Night Chess" required autoFocus /></Field>
          <Field label="Description (optional)"><textarea className="textarea" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} placeholder="Who is the club for? When do you meet?" /></Field>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Public club</span><span className="block text-[12px] text-muted">Anyone with an account on this device can see it and join.</span></span><Toggle checked={isPublic} onChange={setIsPublic} /></label>
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={!name.trim()}><Plus size={15} /> Create club</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(openClub)} onClose={() => setOpenId(null)} title={openClub ? openClub.name : ''} size="lg"
        footer={openClub ? <><button type="button" className="btn btn-secondary" onClick={() => setOpenId(null)}>Close</button>{amMember && !isOwner && <button type="button" className="btn btn-secondary" onClick={() => leaveClub(openClub)}>Leave club</button>}{!amMember && openClub.isPublic && <button type="button" className="btn btn-primary" onClick={() => joinClub(openClub)}><UserPlus size={14} /> Join club</button>}</> : undefined}>
        {openClub && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2"><span className="badge">{openClub.isPublic ? 'Public club' : 'Private club'}</span><span className="badge">/{openClub.slug}</span><span className="badge badge-brand"><Users size={11} /> {openMembers.length} member{openMembers.length === 1 ? '' : 's'}</span></div>
            <p className="text-[13.5px] text-inksoft leading-relaxed">{openClub.description || 'This club has no description yet.'}</p>
            <div>
              <div className="label">Members</div>
              <div className="rounded-xl border border-line divide-y divide-[var(--line)]">
                {openMembers.map((m) => {
                  const u = db.users.find((x) => x.id === m.userId);
                  return (
                    <div key={m.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <Avatar name={u?.displayName ?? 'Player'} src={u?.avatarUrl} color={u?.avatarColor ?? '#1f925d'} size={32} />
                      <div className="min-w-0 flex-1"><div className="font-bold text-[13px] truncate">{u?.displayName ?? 'Unknown player'}{m.userId === me.id ? ' (you)' : ''}</div><div className="text-[11px] text-muted">@{u?.username ?? 'unknown'} · joined {formatDate(m.joinedAt)}</div></div>
                      {m.role === 'owner' ? <span className="badge badge-gold"><Crown size={10} /> Owner</span> : isOwner ? <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => removeMember(openClub, m.userId)}><UserMinus size={13} /> Remove</button> : <span className="badge">Member</span>}
                    </div>
                  );
                })}
              </div>
            </div>
            {isOwner && (
              <div>
                <div className="label">Add players from this device</div>
                {addable.length === 0 ? <div className="text-[12.5px] text-muted">Every local account is already a member.</div> : (
                  <div className="flex flex-col gap-1.5">{addable.map((u) => (
                    <div key={u.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3.5 py-2.5"><Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={30} /><div className="min-w-0 flex-1"><div className="font-bold text-[12.5px] truncate">{u.displayName}</div><div className="text-[11px] text-muted">@{u.username}</div></div><button type="button" className="btn btn-secondary btn-sm" onClick={() => addMember(openClub, u.id)}><UserPlus size={13} /> Add</button></div>
                  ))}</div>
                )}
              </div>
            )}
            {isOwner && <div className="flex justify-end border-t border-line pt-3"><button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => setDeleteOpen(true)}><Trash2 size={13} /> Delete club</button></div>}
          </div>
        )}
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete this club?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={() => openClub && deleteClub(openClub)}><Trash2 size={14} /> Delete club</button></>}>
        <p className="text-[14px] text-inksoft">“{openClub?.name}” and its membership list will be deleted for everyone on this device. This cannot be undone.</p>
      </Modal>
    </div>
  );
}

/* ------------------------------ Messages ------------------------------ */

export function MessagesPage() {
  const { user } = useAuth();
  const db = useDB();
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(params.get('to'));
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const to = params.get('to');
    if (to) setSelectedId(to);
  }, [params]);

  if (!user) return null;
  const me = user;
  const mine = db.messages.filter((m) => m.fromUserId === me.id || m.toUserId === me.id);
  const convMap = new Map<string, { otherId: string; last: typeof db.messages[number]; unread: number }>();
  for (const m of mine) {
    const otherId = m.fromUserId === me.id ? m.toUserId : m.fromUserId;
    const existing = convMap.get(otherId);
    if (!existing) convMap.set(otherId, { otherId, last: m, unread: m.toUserId === me.id && !m.read ? 1 : 0 });
    else {
      if (m.createdAt > existing.last.createdAt) existing.last = m;
      if (m.toUserId === me.id && !m.read) existing.unread += 1;
    }
  }
  const conversations = [...convMap.values()].filter((c) => db.users.some((u) => u.id === c.otherId)).sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
  const selected = selectedId && db.users.some((u) => u.id === selectedId) ? selectedId : null;
  const other = selected ? db.users.find((u) => u.id === selected) ?? null : null;
  const thread = selected ? mine.filter((m) => (m.fromUserId === me.id && m.toUserId === selected) || (m.fromUserId === selected && m.toUserId === me.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : [];
  const blocked = selected ? isBlockedEitherWay(me.id, selected) : false;

  const friends = db.friendships.filter((f) => f.status === 'accepted' && (f.requesterId === me.id || f.addresseeId === me.id)).map((f) => db.users.find((u) => u.id === (f.requesterId === me.id ? f.addresseeId : f.requesterId))).filter((u): u is UserProfile => Boolean(u));

  const unreadInThread = thread.filter((m) => m.toUserId === me.id && !m.read).length;
  useEffect(() => {
    if (!selected || unreadInThread === 0) return;
    mutateDB((draft) => {
      draft.messages.forEach((m) => { if (m.fromUserId === selected && m.toUserId === me.id) m.read = true; });
      draft.notifications.forEach((n) => { if (n.userId === me.id && n.type === 'message' && n.link === `/messages?to=${selected}`) n.read = true; });
    });
  }, [selected, unreadInThread, me.id]);

  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3000); return () => window.clearTimeout(t); }, [notice]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.replace(/\s+/g, ' ').trim().slice(0, 1000);
    if (!body || !selected || blocked) return;
    mutateDB((draft) => {
      draft.messages.push({ id: uid('msg'), fromUserId: me.id, toUserId: selected, body, read: false, createdAt: new Date().toISOString() });
      notify(draft, selected, 'message', `New message from ${me.displayName}`, body.length > 110 ? `${body.slice(0, 110)}…` : body, `/messages?to=${me.id}`);
    });
    setText('');
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Messages" title="Direct messages." subtitle="Private one-to-one conversations with your friends. Messages are saved to your local account and delivered instantly to the other account on this device." />
      <LocalModeNotice>Messages between local accounts on this browser. Cross-device delivery requires Supabase Realtime and the included schema.</LocalModeNotice>
      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
        <aside className="panel overflow-hidden min-w-0">
          <div className="panel-head !py-3.5"><div className="panel-title">Conversations</div><span className="badge">{conversations.length}</span></div>
          {conversations.length === 0 ? <div className="empty !py-8"><span className="empty-icon"><Mail size={18} /></span><p>No conversations yet. Start one with a friend from the list below.</p></div> : (
            <div className="p-2 flex flex-col gap-1.5 max-h-[380px] overflow-y-auto">
              {conversations.map((c) => {
                const u = db.users.find((x) => x.id === c.otherId)!;
                return (
                  <button key={c.otherId} type="button" onClick={() => setSelectedId(c.otherId)} className={`text-left rounded-xl border px-3 py-2.5 flex items-center gap-2.5 transition-colors ${selected === c.otherId ? 'border-brand/50 bg-brandsoft/50' : 'border-line bg-surface hover:bg-surface2'}`}>
                    <Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={36} />
                    <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="font-extrabold text-[13px] truncate">{u.displayName}</span>{c.unread > 0 && <span className="badge badge-brand !text-[10px]">{c.unread} new</span>}</span><span className="block text-[11.5px] text-muted truncate mt-0.5">{c.last.fromUserId === me.id ? 'You: ' : ''}{c.last.body}</span></span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="p-3.5 border-t border-line">
            <div className="label">Start a conversation</div>
            {friends.length === 0 ? <p className="text-[12.5px] text-muted leading-relaxed">Add a friend first on the <Link to="/friends" className="font-bold text-brandink underline">Friends page</Link>. You can only message accepted friends.</p> : (
              <div className="flex flex-wrap gap-1.5">{friends.map((u) => <button key={u.id} type="button" className="chip !text-[12px]" onClick={() => setSelectedId(u.id)}><MessageSquare size={12} /> {u.displayName}</button>)}</div>
            )}
          </div>
        </aside>

        <section className="panel overflow-hidden min-w-0">
          {!other ? (
            <div className="empty !py-16"><span className="empty-icon"><MessageSquare size={22} /></span><h3>Select a conversation</h3><p>Choose a friend from the list, or open their profile and press Message. All messages are plain text and stored with your account.</p></div>
          ) : (
            <>
              <div className="panel-head !py-3.5">
                <div className="flex items-center gap-2.5 min-w-0"><Avatar name={other.displayName} src={other.avatarUrl} color={other.avatarColor} size={34} /><div className="min-w-0"><Link to={`/profile/${other.username}`} className="font-extrabold text-[14px] hover:text-brandink truncate block">{other.displayName}</Link><div className="text-[11px] text-muted">@{other.username} · {friends.some((f) => f.id === other.id) ? 'Friend' : 'Not on your friends list'}</div></div></div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedId(null)}><X size={14} /> Close</button>
              </div>
              <div className="p-4 flex flex-col gap-2.5 min-h-[340px] max-h-[52vh] overflow-y-auto bg-surface2/35">
                {thread.length === 0 && <div className="text-center text-[12.5px] text-muted py-10">No messages yet. Say hello to {other.displayName}.</div>}
                {thread.map((m) => (
                  <div key={m.id} className={`chat-bubble !text-[13px] !py-2.5 !px-3.5 !max-w-[80%] ${m.fromUserId === me.id ? 'me' : 'bot'}`}>
                    <div>{m.body}</div>
                    <div className="text-[10px] opacity-55 mt-1 font-semibold">{formatDate(m.createdAt, true)}</div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-line">
                {blocked ? <Notice tone="warn" icon={<ShieldAlert size={15} />}>Messaging is disabled because one of you has blocked the other. Unblock from the Friends page to continue.</Notice> : (
                  <form onSubmit={send} className="flex items-center gap-2">
                    <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${other.displayName}…`} maxLength={1000} aria-label="Message text" />
                    <button type="submit" className="btn btn-primary" disabled={!text.trim()}><Send size={15} /> Send</button>
                  </form>
                )}
                <p className="hint mt-2">Messages are not end-to-end encrypted and are stored in this browser’s local data. Do not share passwords or sensitive personal information.</p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------ Notifications ------------------------------ */

const NOTIF_ICONS: Record<NotificationType, React.ReactNode> = {
  friend: <UserPlus size={15} />, challenge: <Swords size={15} />, tournament: <Trophy size={15} />, message: <MessageSquare size={15} />, club: <Users size={15} />,
  achievement: <Crown size={15} />, rating: <Trophy size={15} />, analysis: <Search size={15} />, system: <Bell size={15} />,
};

export function NotificationsPage() {
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [type, setType] = useState<'all' | NotificationType>('all');
  if (!user) return null;
  const all = db.notifications.filter((n) => n.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = all.filter((n) => !n.read);
  const list = all.filter((n) => (tab === 'all' || !n.read) && (type === 'all' || n.type === type));

  function open(id: string, link: string | null) {
    if (!user) return;
    markNotificationRead(user.id, id);
    if (link) navigate(link);
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Notifications" title="Stay up to date." subtitle="Friend requests, challenges, review results, tournament news, rating milestones and system messages — all in one place." actions={<button type="button" className="btn btn-secondary" onClick={() => user && markAllNotificationsRead(user.id)} disabled={unread.length === 0}><Check size={15} /> Mark all as read</button>} />
      <LocalModeNotice>Notifications are generated by real actions on this device: game reviews, puzzle rating milestones, achievements, friends, clubs, challenges and messages.</LocalModeNotice>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'all', label: `All (${all.length})` }, { value: 'unread', label: `Unread (${unread.length})` }]} />
        <select className="select !w-auto !py-2 !text-[12.5px]" value={type} onChange={(e) => setType(e.target.value as 'all' | NotificationType)} aria-label="Filter by type">
          <option value="all">All types</option>
          {(['friend', 'challenge', 'tournament', 'message', 'club', 'achievement', 'rating', 'analysis', 'system'] as NotificationType[]).map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={all.length === 0 ? <BellOff size={22} /> : <Check size={22} />} title={all.length === 0 ? 'No notifications yet' : tab === 'unread' ? 'You are all caught up' : 'No notifications match this filter'} text={all.length === 0 ? 'Play a game and review it, solve puzzles or add friends. Real activity will create notifications here.' : 'Try another tab or type filter.'} action={all.length === 0 ? <Link to="/play/computer" className="btn btn-primary btn-sm">Play a game</Link> : undefined} /></div>
      ) : (
        <div className="card overflow-hidden divide-y divide-[var(--line)]">
          {list.map((n) => (
            <div key={n.id} className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${n.read ? '' : 'bg-brandsoft/30'}`}>
              <span className={`w-9 h-9 rounded-xl grid place-items-center flex-none ${n.read ? 'bg-surface2 text-muted' : 'bg-brandsoft text-brandink'}`}>{NOTIF_ICONS[n.type] ?? <Bell size={15} />}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className={`text-[13.5px] ${n.read ? 'font-bold' : 'font-extrabold'}`}>{n.title}</span>{!n.read && <span className="w-2 h-2 rounded-full bg-brand flex-none" aria-label="Unread" />}<span className="badge !text-[10.5px] capitalize">{n.type}</span></div>
                <p className="text-[12.5px] text-muted mt-1 leading-relaxed">{n.body}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-[11px] text-muted">{timeAgo(n.createdAt)} · {formatDate(n.createdAt, true)}</span>
                  {n.link && <button type="button" className="btn btn-secondary btn-sm !py-1 !px-2.5 !text-[11.5px]" onClick={() => open(n.id, n.link)}>Open <ArrowRight size={12} /></button>}
                  {!n.read && <button type="button" className="btn btn-ghost btn-sm !py-1 !px-2.5 !text-[11.5px]" onClick={() => markNotificationRead(user.id, n.id)}><MailOpen size={12} /> Mark read</button>}
                  <button type="button" className="btn btn-ghost btn-sm !py-1 !px-2 !text-[11.5px] text-danger" onClick={() => deleteNotification(user.id, n.id)} aria-label="Delete notification"><Trash2 size={12} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Tournaments ------------------------------ */

function defaultStartLocal(): string {
  const d = new Date(Date.now() + 3600_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function TournamentsPage() {
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<'all' | Tournament['status']>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('arena');
  const [tcId, setTcId] = useState('5+3');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [startsAt, setStartsAt] = useState(defaultStartLocal);
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const visible = db.tournaments.filter((t) => t.isPublic || t.createdBy === user.id || db.tournamentPlayers.some((p) => p.tournamentId === t.id && p.userId === user.id));
  const list = visible.filter((t) => statusFilter === 'all' || t.status === statusFilter).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  function createTournament(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Give the tournament a name.'); return; }
    const tc: TimeControl = getTimeControl(tcId);
    const t: Tournament = {
      id: uid('trn'), name: name.trim().slice(0, 60), description: desc.trim().slice(0, 400), format, timeControl: tc, maxPlayers: Math.max(2, Math.min(64, Math.round(maxPlayers))),
      startsAt: new Date(startsAt).toISOString(), isPublic, createdBy: user!.id, clubId: null, status: 'upcoming', createdAt: new Date().toISOString(),
    };
    mutateDB((draft) => {
      draft.tournaments.unshift(t);
      draft.tournamentPlayers.push({ id: uid('tp'), tournamentId: t.id, userId: user!.id, score: 0, joinedAt: new Date().toISOString() });
    });
    setCreateOpen(false); setName(''); setDesc(''); setFormat('arena'); setTcId('5+3'); setMaxPlayers(8); setStartsAt(defaultStartLocal()); setIsPublic(true);
    navigate(`/tournaments/${t.id}`);
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Tournaments" title="Play with a purpose." subtitle="Create a club tournament, invite local players, generate pairings and record results on a live standings table." actions={<button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={15} /> Create tournament</button>} />
      <LocalModeNotice>Tournaments are organised among local accounts on this device. Pairings and results are real records, but games are not started automatically by a server and there are no rating changes. For public online tournaments, connect the Supabase backend.</LocalModeNotice>

      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        {(['all', 'upcoming', 'active', 'completed'] as const).map((s) => <button key={s} type="button" onClick={() => setStatusFilter(s)} className={`chip ${statusFilter === s ? 'chip-active' : ''} capitalize`}>{s === 'all' ? 'All tournaments' : s} <span className="opacity-60">{visible.filter((t) => s === 'all' || t.status === s).length}</span></button>)}
      </div>

      {list.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Trophy size={22} />} title={visible.length === 0 ? 'No tournaments yet' : `No ${statusFilter} tournaments`} text={visible.length === 0 ? 'Create a tournament for your friends or club. Choose a format and time control, then share the page. Players can join from their own local accounts.' : 'Try another status filter or create a new tournament.'} action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Plus size={14} /> Create tournament</button>} /></div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map((t) => {
            const players = db.tournamentPlayers.filter((p) => p.tournamentId === t.id);
            const joined = players.some((p) => p.userId === user.id);
            const rounds = db.tournamentRounds.filter((r) => r.tournamentId === t.id);
            const statusStyle = t.status === 'active' ? 'badge badge-brand' : t.status === 'completed' ? 'badge' : 'badge badge-gold';
            const leader = [...players].sort((a, b) => b.score - a.score)[0];
            return (
              <article key={t.id} className="card card-pad flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="w-12 h-12 rounded-2xl bg-surface2 border border-line grid place-items-center text-inksoft flex-none"><Trophy size={22} /></span>
                  <div className="flex flex-wrap gap-1.5 justify-end"><span className={statusStyle}>{t.status === 'upcoming' ? 'Upcoming' : t.status === 'active' ? 'Live' : 'Completed'}</span><span className="badge capitalize">{t.format.replace('-', ' ')}</span>{!t.isPublic && <span className="badge">Private</span>}</div>
                </div>
                <div><h3 className="font-extrabold text-[16.5px] tracking-tight leading-snug">{t.name}</h3><p className="text-[12.5px] text-muted mt-1 leading-relaxed line-clamp-2">{t.description || 'No description.'}</p></div>
                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div className="rounded-xl bg-surface2 border border-line px-3 py-2"><div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Starts</div><div className="font-bold mt-0.5">{formatDate(t.startsAt, true)}</div></div>
                  <div className="rounded-xl bg-surface2 border border-line px-3 py-2"><div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Time control</div><div className="font-bold mt-0.5">{timeControlTitle(t.timeControl)}</div></div>
                  <div className="rounded-xl bg-surface2 border border-line px-3 py-2"><div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Players</div><div className="font-bold mt-0.5">{players.length}/{t.maxPlayers}</div></div>
                  <div className="rounded-xl bg-surface2 border border-line px-3 py-2"><div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Rounds</div><div className="font-bold mt-0.5">{new Set(rounds.map((r) => r.roundNumber)).size}</div></div>
                </div>
                {t.status === 'completed' && leader && <div className="text-[12px] text-inksoft flex items-center gap-1.5"><Crown size={14} className="text-gold" /> Winner: <b>{userName(db.users, leader.userId)}</b> with {leader.score} point{leader.score === 1 ? '' : 's'}</div>}
                <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
                  <Link to={`/tournaments/${t.id}`} className="btn btn-primary btn-sm flex-1">Open tournament <ArrowRight size={13} /></Link>
                  {joined && <span className="badge badge-brand"><Check size={10} /> Joined</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a tournament" size="md">
        <form onSubmit={createTournament} className="flex flex-col gap-4">
          <Field label="Tournament name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Friday Blitz Cup" required autoFocus /></Field>
          <Field label="Description (optional)"><textarea className="textarea" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={400} placeholder="Format, schedule, who can join…" /></Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Format"><select className="select" value={format} onChange={(e) => setFormat(e.target.value as TournamentFormat)}><option value="arena">Arena</option><option value="swiss">Swiss</option><option value="round-robin">Round robin</option></select></Field>
            <Field label="Time control"><select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>{TIME_CONTROLS.map((t) => <option key={t.id} value={t.id}>{timeControlTitle(t)}</option>)}</select></Field>
            <Field label="Maximum players"><input className="input" type="number" min={2} max={64} value={maxPlayers} onChange={(e) => setMaxPlayers(Number(e.target.value))} /></Field>
            <Field label="Starts at"><input className="input" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required /></Field>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3 cursor-pointer"><span><span className="block font-extrabold text-[13px]">Public tournament</span><span className="block text-[12px] text-muted">Visible to every local account. Private tournaments are visible only to you and players who joined.</span></span><Toggle checked={isPublic} onChange={setIsPublic} /></label>
          {error && <div className="text-[12.5px] font-semibold text-danger">{error}</div>}
          <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12px] text-muted leading-relaxed">You will be added as a player and can generate pairings and record results from the tournament page. Starting the tournament and generating rounds is manual in local mode — nothing is simulated.</div>
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary"><Plus size={15} /> Create tournament</button></div>
        </form>
      </Modal>
    </div>
  );
}

export function TournamentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const db = useDB();
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3500); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;
  const t = db.tournaments.find((x) => x.id === id);
  if (!t) return <div className="page"><PageHeader eyebrow="Tournaments" title="Tournament not found" subtitle="This tournament does not exist or was removed." /><Link to="/tournaments" className="btn btn-primary self-start"><ArrowLeft size={15} /> All tournaments</Link></div>;

  const me = user;
  const tour: Tournament = t;
  const isOrganizer = t.createdBy === me.id;
  const players = db.tournamentPlayers.filter((p) => p.tournamentId === t.id).sort((a, b) => b.score - a.score || a.joinedAt.localeCompare(b.joinedAt));
  const joined = players.some((p) => p.userId === me.id);
  const rounds = db.tournamentRounds.filter((r) => r.tournamentId === t.id).sort((a, b) => a.roundNumber - b.roundNumber);
  const roundNumbers = Array.from(new Set(rounds.map((r) => r.roundNumber))).sort((a, b) => a - b);
  const creator = db.users.find((u) => u.id === t.createdBy);
  const statusStyle = t.status === 'active' ? 'badge badge-brand' : t.status === 'completed' ? 'badge' : 'badge badge-gold';

  function join() {
    if (joined) return;
    if (players.length >= tour.maxPlayers) { setNotice('This tournament is full.'); return; }
    if (tour.status === 'completed') { setNotice('This tournament is already completed.'); return; }
    mutateDB((draft) => { draft.tournamentPlayers.push({ id: uid('tp'), tournamentId: tour.id, userId: me.id, score: 0, joinedAt: new Date().toISOString() }); });
    setNotice('You joined the tournament.');
  }
  function withdraw() {
    if (!joined || tour.status === 'completed') return;
    if (rounds.some((r) => r.status === 'pending' && (r.whiteUserId === me.id || r.blackUserId === me.id))) { setNotice('You have an unreported pairing. Ask the organizer to record it before you withdraw.'); return; }
    mutateDB((draft) => { draft.tournamentPlayers = draft.tournamentPlayers.filter((p) => !(p.tournamentId === tour.id && p.userId === me.id)); });
    setNotice('You withdrew from the tournament.');
  }
  function setStatus(status: Tournament['status']) {
    mutateDB((draft) => { const x = draft.tournaments.find((y) => y.id === tour.id); if (x) x.status = status; });
    setNotice(status === 'active' ? 'Tournament started. Generate round 1 when players are ready.' : status === 'completed' ? 'Tournament completed. Final standings are saved.' : 'Tournament reopened.');
  }
  function generateRound() {
    if (players.length < 2) { setNotice('At least 2 players are needed to generate pairings.'); return; }
    if (tour.status === 'upcoming') { setNotice('Start the tournament first, then generate pairings.'); return; }
    if (tour.status === 'completed') { setNotice('Reopen the tournament before adding more rounds.'); return; }
    const nextRound = rounds.reduce((m, r) => Math.max(m, r.roundNumber), 0) + 1;
    const ordered = [...players].sort((a, b) => b.score - a.score || a.joinedAt.localeCompare(b.joinedAt));
    const pairs: { white: string | null; black: string | null; bye: boolean }[] = [];
    for (let i = 0; i + 1 < ordered.length; i += 2) pairs.push({ white: ordered[i].userId, black: ordered[i + 1].userId, bye: false });
    if (ordered.length % 2 === 1) pairs.push({ white: ordered[ordered.length - 1].userId, black: null, bye: true });
    mutateDB((draft) => {
      for (const pr of pairs) {
        draft.tournamentRounds.push({ id: uid('rnd'), tournamentId: tour.id, roundNumber: nextRound, whiteUserId: pr.white, blackUserId: pr.black, whiteScore: pr.bye ? 1 : null, blackScore: pr.bye ? 0 : null, status: pr.bye ? 'bye' : 'pending' });
        if (pr.bye && pr.white) { const tp = draft.tournamentPlayers.find((p) => p.tournamentId === tour.id && p.userId === pr.white); if (tp) tp.score += 1; }
      }
    });
    setNotice(`Round ${nextRound} generated with ${pairs.length} pairing${pairs.length === 1 ? '' : 's'}. Pairings are made by score order (Swiss-style).`);
  }
  function report(roundId: string, ws: 1 | 0.5 | 0, bs: 1 | 0.5 | 0) {
    mutateDB((draft) => {
      const r = draft.tournamentRounds.find((x) => x.id === roundId);
      if (!r || r.status !== 'pending' || !r.whiteUserId || !r.blackUserId) return;
      r.whiteScore = ws; r.blackScore = bs; r.status = 'reported';
      const wp = draft.tournamentPlayers.find((p) => p.tournamentId === tour.id && p.userId === r.whiteUserId);
      const bp = draft.tournamentPlayers.find((p) => p.tournamentId === tour.id && p.userId === r.blackUserId);
      if (wp) wp.score += ws;
      if (bp) bp.score += bs;
    });
    setNotice('Result recorded and standings updated.');
  }
  function deleteTournament() {
    mutateDB((draft) => { draft.tournaments = draft.tournaments.filter((x) => x.id !== tour.id); draft.tournamentPlayers = draft.tournamentPlayers.filter((p) => p.tournamentId !== tour.id); draft.tournamentRounds = draft.tournamentRounds.filter((r) => r.tournamentId !== tour.id); });
    setConfirmDelete(false);
    setNotice('Tournament deleted. Return to the tournaments list.');
  }
  const champion = t.status === 'completed' ? players[0] : null;
  const roundPts = (uidVal: string | null) => { const p = players.find((x) => x.userId === uidVal); return p?.score ?? 0; };

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/tournaments" className="btn btn-secondary btn-sm"><ArrowLeft size={14} /> All tournaments</Link>
        <div className="flex flex-wrap items-center gap-2"><span className={statusStyle}>{t.status === 'upcoming' ? 'Upcoming' : t.status === 'active' ? 'Live' : 'Completed'}</span><span className="badge capitalize">{t.format.replace('-', ' ')}</span><span className="badge">{timeControlTitle(t.timeControl)}</span>{!t.isPublic && <span className="badge">Private</span>}</div>
      </div>

      <div className="mt-3">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-brandink">Tournament · {formatDate(t.startsAt, true)}</div>
        <h1 className="font-display text-[clamp(24px,3vw,34px)] font-semibold leading-[1.08] tracking-tight mt-1">{t.name}</h1>
        <p className="text-[13.5px] text-muted mt-2 max-w-[72ch] leading-relaxed">{t.description || 'No description was added for this tournament.'}</p>
      </div>

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}
      {!t.isPublic && t.status === 'completed' && <div className="badge">Archived</div>}

      {champion && (
        <div className="card card-pad border-gold/40 bg-gold/5 flex flex-wrap items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-gold/20 text-gold grid place-items-center flex-none"><Trophy size={21} /></span>
          <div className="min-w-0 flex-1"><div className="font-extrabold text-[15px]">Champion: {userName(db.users, champion.userId)}</div><div className="text-[12.5px] text-muted mt-0.5">{champion.score} point{champion.score === 1 ? '' : 's'} from {roundNumbers.length} round{roundNumbers.length === 1 ? '' : 's'} · {players.length} player{players.length === 1 ? '' : 's'}</div></div>
        </div>
      )}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[17px] font-extrabold tracking-tight">Standings</h2>
              <span className="text-[12px] text-muted">Updated live when results are reported</span>
            </div>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[480px]">
                  <thead><tr className="text-[10.5px] uppercase tracking-wider text-muted border-b border-line bg-surface2/60"><th className="px-4 py-3 font-extrabold w-[64px]">#</th><th className="px-3 py-3 font-extrabold">Player</th><th className="px-3 py-3 font-extrabold text-right">Score</th><th className="px-3 py-3 font-extrabold text-right">Joined</th></tr></thead>
                  <tbody>
                    {players.map((p, i) => {
                      const u = db.users.find((x) => x.id === p.userId);
                      return (
                        <tr key={p.id} className={`border-b border-line last:border-0 ${p.userId === me.id ? 'bg-brandsoft/40' : ''}`}>
                          <td className="px-4 py-3 font-mono font-extrabold text-[13px] text-muted">{i + 1}</td>
                          <td className="px-3 py-3"><Link to={u ? `/profile/${u.username}` : '#'} className="flex items-center gap-2.5"><Avatar name={u?.displayName ?? 'Player'} src={u?.avatarUrl} color={u?.avatarColor ?? '#1f925d'} size={30} /><span className="font-extrabold text-[13px] truncate">{u?.displayName ?? 'Unknown player'}{p.userId === me.id ? ' (you)' : ''}</span>{p.userId === t.createdBy && <span className="badge badge-gold !text-[10px]">Organizer</span>}{i === 0 && t.status === 'completed' && players.length > 1 && <Crown size={13} className="text-gold" />}</Link></td>
                          <td className="px-3 py-3 text-right font-mono font-extrabold text-[15px]">{p.score % 1 === 0 ? p.score : p.score.toFixed(1)}</td>
                          <td className="px-3 py-3 text-right text-[11.5px] text-muted">{timeAgo(p.joinedAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {players.length === 0 && <div className="px-4 py-6 text-[13px] text-muted text-center">No players have joined yet.</div>}
            </div>
          </section>

          <section>
            <h2 className="text-[17px] font-extrabold tracking-tight mb-2.5">Pairings & results <span className="text-muted">({roundNumbers.length} round{roundNumbers.length === 1 ? '' : 's'})</span></h2>
            {roundNumbers.length === 0 ? (
              <div className="card card-pad"><EmptyState icon={<Swords size={21} />} title="No pairings yet" text={isOrganizer ? 'Start the tournament, then press “Generate next round”. Pairings are created from the current standings. Report each result to update the table.' : 'The organizer has not generated any pairings yet. Join the tournament and wait for the first round.'} /></div>
            ) : (
              <div className="flex flex-col gap-4">
                {roundNumbers.map((rn) => (
                  <div key={rn} className="panel overflow-hidden">
                    <div className="panel-head !py-3"><div className="panel-title">Round {rn}</div><span className="badge">{rounds.filter((r) => r.roundNumber === rn).length} pairing{rounds.filter((r) => r.roundNumber === rn).length === 1 ? '' : 's'}</span></div>
                    <div className="divide-y divide-[var(--line)]">
                      {rounds.filter((r) => r.roundNumber === rn).map((r) => {
                        const mine = r.whiteUserId === me.id || r.blackUserId === me.id;
                        return (
                          <div key={r.id} className={`px-4 py-3 ${mine ? 'bg-brandsoft/20' : ''}`}>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                              <div className="min-w-0 flex-1 basis-[260px]">
                                <div className="flex items-center gap-2 text-[13.5px] font-bold flex-wrap">
                                  <span className="truncate">{userName(db.users, r.whiteUserId)}</span>
                                  {r.status === 'pending' ? <span className="text-muted font-semibold text-[12px]">vs</span> : <span className="font-mono font-extrabold px-2 py-0.5 rounded-lg bg-surface2 border border-line text-[12.5px]">{r.whiteScore === 0.5 ? '½–½' : `${r.whiteScore ?? 0}–${r.blackScore ?? 0}`}</span>}
                                  {r.status !== 'bye' && <span className="truncate">{userName(db.users, r.blackUserId)}</span>}
                                  {r.status === 'bye' && <span className="badge">Bye · 1 point</span>}
                                </div>
                                <div className="text-[11.5px] text-muted mt-1 flex flex-wrap items-center gap-2">{r.status === 'pending' ? 'Awaiting result' : r.status === 'bye' ? 'No opponent this round' : 'Result reported'}{mine && <span className="badge badge-brand !text-[10px]">Your pairing</span>}<span>Table at pairing: {roundPts(r.whiteUserId) % 1 === 0 ? roundPts(r.whiteUserId) : roundPts(r.whiteUserId).toFixed(1)} vs {roundPts(r.blackUserId) % 1 === 0 ? roundPts(r.blackUserId) : roundPts(r.blackUserId).toFixed(1)}</span></div>
                              </div>
                              {r.status === 'pending' && isOrganizer && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted mr-1">Record</span>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => report(r.id, 1, 0)}>White wins</button>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => report(r.id, 0.5, 0.5)}>Draw</button>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => report(r.id, 0, 1)}>Black wins</button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4 min-w-0">
          <div className="card card-pad">
            <div className="section-title mb-3">Your entry</div>
            {joined ? (
              <><div className="text-[13px] text-inksoft leading-relaxed"><b className="text-ink">You are in.</b> Your score: <b className="font-mono">{players.find((p) => p.userId === me.id)?.score ?? 0}</b>. Play your pairings on the board or in a private room, then the organizer records each result.</div><div className="flex flex-wrap gap-1.5 mt-3"><Link to={`/play/online?room=`} className="btn btn-secondary btn-sm"><Swords size={13} /> Play online</Link><Link to="/play/computer" className="btn btn-secondary btn-sm">Practice game</Link>{t.status !== 'completed' && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={withdraw}>Withdraw</button>}</div></>
            ) : t.status === 'completed' ? (
              <div className="text-[13px] text-muted leading-relaxed">This tournament is completed. You can still view the standings and pairings.</div>
            ) : (
              <><div className="text-[13px] text-inksoft leading-relaxed">Join to enter the standings. {players.length >= t.maxPlayers ? 'The tournament is currently full.' : `${t.maxPlayers - players.length} place${t.maxPlayers - players.length === 1 ? '' : 's'} left.`}</div><button type="button" className="btn btn-primary w-full mt-3" onClick={join} disabled={players.length >= t.maxPlayers}><UserPlus size={15} /> {players.length >= t.maxPlayers ? 'Tournament full' : 'Join tournament'}</button></>
            )}
          </div>

          {isOrganizer && (
            <div className="card card-pad">
              <div className="section-title mb-2.5">Organizer controls</div>
              <div className="flex flex-col gap-2">
                {t.status === 'upcoming' && <button type="button" className="btn btn-primary" onClick={() => setStatus('active')}><Swords size={15} /> Start tournament</button>}
                {t.status === 'active' && <button type="button" className="btn btn-primary" onClick={generateRound}><Plus size={15} /> Generate next round</button>}
                {t.status === 'active' && <button type="button" className="btn btn-secondary" onClick={() => setStatus('completed')}><Trophy size={15} /> Complete tournament</button>}
                {t.status === 'completed' && <button type="button" className="btn btn-secondary" onClick={() => setStatus('active')}>Reopen tournament</button>}
                {t.status === 'upcoming' && <button type="button" className="btn btn-ghost text-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Delete tournament</button>}
                {t.status !== 'upcoming' && <p className="hint">Completed or live tournaments cannot be deleted here. Reopen, or ask the administrator on the Admin page for local data export.</p>}
              </div>
              <div className="divider my-3.5" />
              <div className="label">How pairings work here</div>
              <p className="text-[12px] text-muted leading-relaxed">Players are ordered by score (then join time) and paired top-half against next. An odd player receives a bye worth 1 point. Results are recorded manually by you on the pairings list, and scores are added to the standings. For Swiss/round-robin rules with colour balancing and repeat-opponent avoidance, use the full server backend.</p>
            </div>
          )}

          <div className="card card-pad">
            <div className="section-title mb-2.5">Details</div>
            <div className="flex flex-col gap-2.5 text-[12.5px]">
              <div className="flex justify-between gap-3"><span className="text-muted">Organizer</span><span className="font-bold truncate">{creator?.displayName ?? 'Unknown'}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted">Format</span><span className="font-bold capitalize">{t.format.replace('-', ' ')}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted">Time control</span><span className="font-bold">{timeControlTitle(t.timeControl)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted">Starts</span><span className="font-bold text-right">{formatDate(t.startsAt, true)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted">Players</span><span className="font-bold">{players.length}/{t.maxPlayers}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted">Rated</span><span className="badge">Unrated practice</span></div>
            </div>
            <p className="hint mt-3">Tournaments in local mode do not change chess ratings. Games are played separately through Play Online, Bot Arena or the local board.</p>
          </div>

          <div className="card card-pad">
            <div className="section-title mb-2.5">Invite players</div>
            <p className="text-[12.5px] text-muted leading-relaxed">Share this page’s address with players on this device. They can join from their own local account. Public tournaments also appear on the Tournaments page for every local account.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => { const url = `${window.location.origin}/tournaments/${t.id}`; navigator.clipboard?.writeText(url).then(() => setNotice('Tournament link copied.')).catch(() => setNotice('Could not copy the link.')); }}><Download size={13} /> Copy tournament link</button>
          </div>
        </aside>
      </div>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this tournament?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>Cancel</button><button type="button" className="btn btn-danger" onClick={deleteTournament}><Trash2 size={14} /> Delete tournament</button></>}>
        <p className="text-[14px] text-inksoft">All players, pairings and results for “{t.name}” will be permanently removed from this device.</p>
        <p className="mt-2 text-[13px]">This cannot be undone.</p>
      </Modal>
    </div>
  );
}

/* ------------------------------ Admin ------------------------------ */

export function AdminPage() {
  const { user } = useAuth();
  const db = useDB();
  const [tab, setTab] = useState<'reports' | 'users' | 'audit' | 'data'>('reports');
  const [reportFilter, setReportFilter] = useState<'open' | 'all'>('open');
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 3000); return () => window.clearTimeout(t); }, [notice]);
  if (!user) return null;
  const me = user;

  const reports = db.reports.filter((r) => reportFilter === 'all' || r.status === 'open').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const openCount = db.reports.filter((r) => r.status === 'open').length;
  const audit = [...db.adminAudit].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 60);

  function setReportStatus(id: string, status: 'reviewed' | 'dismissed') {
    mutateDB((draft) => {
      const r = draft.reports.find((x) => x.id === id);
      if (!r) return;
      r.status = status;
      draft.adminAudit.unshift({ id: uid('aud'), adminId: me.id, action: status === 'reviewed' ? 'Report marked reviewed' : 'Report dismissed', details: `${r.category} report about ${r.targetName}: ${r.details.slice(0, 160)}`, createdAt: new Date().toISOString() });
    });
    setNotice(status === 'reviewed' ? 'Report marked as reviewed.' : 'Report dismissed.');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `wzchess-local-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    mutateDB((draft) => { draft.adminAudit.unshift({ id: uid('aud'), adminId: me.id, action: 'Local data exported', details: 'Full local database exported as JSON by a signed-in account.', createdAt: new Date().toISOString() }); });
    setNotice('Local data exported as JSON. It contains account profiles and game records — keep it private.');
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Admin" title="Local owner console." subtitle="Review the local moderation queue, inspect accounts and activity, and export your local data. Built to pair with server-side role checks when Supabase is connected." />

      <Notice tone="warn" icon={<ShieldAlert size={16} />}><strong>Important — this is not a secure admin panel in local mode.</strong> There is no server, so any signed-in account on this browser can open this page. In production, restrict admin actions with a server-side role check and Row Level Security. Do not treat local data as private from other people using this browser profile.</Notice>

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Local accounts" value={db.users.length} sub="Profiles stored in this browser" icon={<Users size={17} />} accent="var(--brand)" />
        <StatCard label="Saved games" value={db.games.length} sub={`${Object.keys(db.reviews).length} have full reviews`} icon={<Swords size={17} />} accent="var(--info)" />
        <StatCard label="Open reports" value={openCount} sub={`${db.reports.length} report${db.reports.length === 1 ? '' : 's'} in total`} icon={<Flag size={17} />} accent="var(--gold)" />
        <StatCard label="Audit entries" value={db.adminAudit.length} sub="Actions taken from this page" icon={<Search size={17} />} accent="var(--brand)" />
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {([['reports', `Reports (${openCount} open)`], ['users', 'Accounts'], ['audit', 'Audit log'], ['data', 'Local data']] as const).map(([k, label]) => <button key={k} type="button" onClick={() => setTab(k)} className={`chip ${tab === k ? 'chip-active' : ''}`}>{label}</button>)}
      </div>

      {tab === 'reports' && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[17px] font-extrabold tracking-tight">Moderation queue</h2>
            <Segmented value={reportFilter} onChange={setReportFilter} options={[{ value: 'open', label: 'Open only' }, { value: 'all', label: 'All reports' }]} />
          </div>
          {reports.length === 0 ? (
            <div className="card card-pad"><EmptyState icon={<Flag size={22} />} title={reportFilter === 'open' ? 'No open reports' : 'No reports have been submitted'} text="Reports are created by the Report button on in-game rooms, the Mistakes page and the Friends page. They stay on this device and go into this queue only." /></div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {reports.map((r) => {
                const reporter = db.users.find((u) => u.id === r.reporterId);
                return (
                  <div key={r.id} className="card px-4 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><span className="badge badge-gold">{r.category}</span><span className={`badge ${r.status === 'open' ? 'badge-brand' : ''}`}>{r.status}</span><span className="text-[11.5px] text-muted">{formatDate(r.createdAt, true)}</span></div>
                        <div className="text-[13.5px] font-extrabold mt-1.5">Target: {r.targetName}{r.targetUserId ? <span className="text-muted font-semibold"> (local account)</span> : <span className="text-muted font-semibold"> (non-account player)</span>}</div>
                        <p className="text-[12.5px] text-inksoft mt-1 leading-relaxed">{r.details || 'No additional details were provided.'}</p>
                        <div className="text-[11.5px] text-muted mt-1">Reported by {reporter?.displayName ?? 'Unknown account'} (@{reporter?.username ?? 'unknown'})</div>
                      </div>
                      {r.status === 'open' && (
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setReportStatus(r.id, 'reviewed')}><Check size={13} /> Mark reviewed</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReportStatus(r.id, 'dismissed')}><X size={13} /> Dismiss</button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="hint mt-3">Marking a report reviewed or dismissed records an audit entry. It does not automatically ban or delete the reported player. For local accounts, use the Block button on the Friends page.</p>
        </section>
      )}

      {tab === 'users' && (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead><tr className="text-[10.5px] uppercase tracking-wider text-muted border-b border-line bg-surface2/60"><th className="px-4 py-3 font-extrabold">Account</th><th className="px-3 py-3 font-extrabold">Joined</th><th className="px-3 py-3 font-extrabold text-right">Games</th><th className="px-3 py-3 font-extrabold text-right">Puzzles</th><th className="px-3 py-3 font-extrabold text-right">Highlights</th><th className="px-3 py-3 font-extrabold text-right">XP</th><th className="px-3 py-3 font-extrabold text-right">Public</th></tr></thead>
              <tbody>
                {db.users.map((u) => (
                  <tr key={u.id} className="border-b border-line last:border-0 hover:bg-surface2/40">
                    <td className="px-4 py-3"><Link to={`/profile/${u.username}`} className="flex items-center gap-2.5 group"><Avatar name={u.displayName} src={u.avatarUrl} color={u.avatarColor} size={32} /><span className="min-w-0"><span className="block font-extrabold text-[13px] truncate group-hover:text-brandink">{u.displayName}{u.id === me.id ? ' (you)' : ''}</span><span className="block text-[11px] text-muted truncate">@{u.username} · {u.email}</span></span></Link></td>
                    <td className="px-3 py-3 text-[12px] text-muted">{formatDate(u.joinedAt)}</td>
                    <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold">{db.games.filter((g) => g.userId === u.id).length}</td>
                    <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold">{db.puzzleAttempts.filter((p) => p.userId === u.id).length}</td>
                    <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold">{db.highlights.filter((h) => h.userId === u.id).length}</td>
                    <td className="px-3 py-3 text-right font-mono text-[12.5px] font-bold">{u.xp ?? 0}</td>
                    <td className="px-3 py-3 text-right">{u.isPublic ? <span className="badge badge-brand">Public</span> : <span className="badge">Private</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'audit' && (
        <section className="card overflow-hidden">
          {audit.length === 0 ? <div className="p-6"><EmptyState icon={<Search size={22} />} title="No admin actions yet" text="Actions such as reviewing a report or exporting the local database are recorded here with the account that performed them." /></div> : (
            <div className="divide-y divide-[var(--line)]">
              {audit.map((a) => {
                const admin = db.users.find((u) => u.id === a.adminId);
                return <div key={a.id} className="flex items-start gap-3 px-4 py-3"><span className="w-8 h-8 rounded-xl bg-surface2 grid place-items-center text-muted flex-none"><ShieldAlert size={15} /></span><div className="min-w-0 flex-1"><div className="text-[13px] font-extrabold">{a.action}</div><div className="text-[12px] text-muted mt-0.5 leading-relaxed">{a.details}</div><div className="text-[11px] text-muted mt-1">by {admin?.displayName ?? 'Unknown account'} · {formatDate(a.createdAt, true)}</div></div></div>;
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'data' && (
        <section className="grid lg:grid-cols-2 gap-4">
          <div className="card card-pad">
            <div className="section-title mb-2.5">Export local database</div>
            <p className="text-[13px] text-muted leading-relaxed">Download a JSON copy of everything wzChess stores in this browser: accounts, preferences, games, reviews, highlights, mistakes, puzzles attempts, lessons, repertoires, messages and tournaments. The export includes personal data such as email addresses, so store it safely.</p>
            <button type="button" className="btn btn-primary mt-4" onClick={exportData}><Download size={15} /> Export JSON</button>
            <p className="hint mt-3">No data leaves your device unless you download it yourself. This action is added to the audit log.</p>
          </div>
          <div className="card card-pad">
            <div className="section-title mb-2.5">Storage facts</div>
            <div className="flex flex-col gap-2.5 text-[12.5px]">
              {[['Database key', 'wzchess_db_v1'], ['Auth accounts key', 'wzchess_auth_v1'], ['Session key', 'wzchess_session_v1'], ['Storage type', 'Browser localStorage (per browser profile)'], ['Engine', 'Stockfish 19 Lite WASM, runs locally in a Web Worker'], ['Server', 'None connected in local mode']].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span className="text-muted">{k}</span><span className="font-bold text-right break-all">{v}</span></div>)}
            </div>
            <div className="divider my-3.5" />
            <p className="text-[12px] text-muted leading-relaxed">Passwords for local accounts are stored only as salted hashes in this browser. This is a development convenience, not server-grade authentication. Connect Clerk for real sign-in. Deleting a single account is available from the account owner’s Settings page; clearing site data removes everything on this device.</p>
          </div>
        </section>
      )}
    </div>
  );
}
