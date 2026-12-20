import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3, BookOpen, CalendarDays, ChevronRight, Flame, Puzzle, ShoppingCart, Swords, UserPlus, Users,
} from 'lucide-react';
import type { UserProfile } from '../types';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { GUEST_USER_ID, defaultRatings, mutateDB } from '../lib/db';
import { getUserGames, puzzleSummary, summarizeGames } from '../lib/stats';
import { getTimeControl, roomCode, timeAgo, uid, timeControlTitle } from '../lib/chess';
import { notify } from '../lib/notify';
import { getWallet } from '../lib/economy';
import { LESSONS } from '../data/learn';
import { Avatar, KingLogo, ResultPill } from '../components/ui';

const RATING_TILES: { key: 'bullet' | 'blitz' | 'rapid' | 'classical'; label: string }[] = [
  { key: 'bullet', label: 'Bullet' },
  { key: 'blitz', label: 'Blitz' },
  { key: 'rapid', label: 'Rapid' },
  { key: 'classical', label: 'Classical' },
];

function isOnline(u: UserProfile): boolean {
  return Date.now() - new Date(u.lastSeenAt).getTime() < 5 * 60_000;
}

export default function DashboardPage() {
  const { user, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);
  if (!user) return null;

  const games = getUserGames(db, user.id);
  const summary = summarizeGames(games);
  const pz = puzzleSummary(db, user.id);
  const ratings = db.ratings[user.id] ?? defaultRatings();
  const lastGame = games[0];
  const wallet = getWallet(db, user.id);

  const completedLessons = new Set(db.coachProgress.filter((c) => c.userId === user.id && c.completed).map((c) => c.lessonId));
  const nextLesson = LESSONS.find((l) => !completedLessons.has(l.id));

  // Friends: accepted friends plus registered people you played recently.
  const myId = user.id;
  const rels = db.friendships.filter((f) => f.requesterId === myId || f.addresseeId === myId);
  const friendIds = new Set(rels.filter((f) => f.status === 'accepted').map((f) => (f.requesterId === myId ? f.addresseeId : f.requesterId)));
  const friendUsers = db.users.filter((u) => friendIds.has(u.id) && u.id !== GUEST_USER_ID);
  const recentUsers = games.map((g) => g.opponentUserId).filter((id): id is string => Boolean(id) && id !== myId)
    .map((id) => db.users.find((u) => u.id === id))
    .filter((u): u is UserProfile => Boolean(u && u.id !== GUEST_USER_ID));
  const friendCards: UserProfile[] = [];
  for (const u of [...recentUsers, ...friendUsers]) if (!friendCards.some((x) => x.id === u.id)) friendCards.push(u);
  const pendingRequests = db.friendships.filter((f) => f.addresseeId === myId && f.status === 'pending').length;

  const incoming = db.challenges.filter((c) => c.toUserId === myId && c.status === 'open').sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function challengeFriend(friend: UserProfile) {
    if (!user) return;
    if (isGuest) {
      navigate('/sign-in');
      return;
    }
    const tcId = db.preferences[user.id]?.defaultTimeControl ?? '10+0';
    const code = roomCode();
    const online = isOnline(friend);
    mutateDB((draft) => {
      draft.challenges.unshift({ id: uid('chl'), fromUserId: user.id, toUserId: friend.id, roomCode: code, timeControlId: tcId, status: 'open', createdAt: new Date().toISOString() });
      notify(draft, friend.id, 'challenge', `${user.displayName} challenged you`, `Private room ${code} · ${timeControlTitle(getTimeControl(tcId))}. Open Home to accept or decline.`, '/dashboard');
    });
    if (online) {
      navigate(`/play/online/room/${code}?host=1&tc=${encodeURIComponent(tcId)}`);
    } else {
      setNotice(`Invite sent to ${friend.displayName}. They will get a notification and can join room ${code}.`);
    }
  }

  function acceptChallenge(id: string, code: string, tcId: string) {
    if (isGuest) {
      navigate('/sign-in');
      return;
    }
    mutateDB((draft) => {
      const c = draft.challenges.find((x) => x.id === id);
      if (c) c.status = 'accepted';
    });
    navigate(`/play/online/room/${code}?join=1&tc=${encodeURIComponent(tcId)}`);
  }

  function rejectChallenge(id: string) {
    mutateDB((draft) => {
      const c = draft.challenges.find((x) => x.id === id);
      if (c) c.status = 'declined';
    });
  }

  return (
    <div className="page">
      {/* Home top bar */}
      <header className="-mx-4 sm:-mx-6 -mt-4 sm:-mt-6 sticky top-0 z-30 bg-app/95 backdrop-blur border-b border-line">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 h-14 px-3 sm:px-5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link to="/profile" aria-label="Your profile" className="flex-none"><Avatar name={user.displayName} src={user.avatarUrl} color={user.avatarColor} glyph={user.avatarGlyph} size={34} /></Link>
            <span className="inline-flex items-center gap-1 h-8 px-2 rounded-full bg-surface2 border border-line text-[12.5px] font-extrabold text-brandink" title="Current winning streak">
              <Flame size={14} className="text-[#e07a2b]" /> {summary.currentStreak}
            </span>
          </div>
          <Link to="/dashboard" className="flex items-center gap-1.5 min-w-0" aria-label="wzChess home">
            <KingLogo size={28} />
            <span className="font-extrabold text-[18px] tracking-[-0.02em] leading-none">wzChess</span>
          </Link>
          <div className="flex items-center justify-end gap-0.5">
            <Link to="/friends" className="relative btn btn-ghost btn-icon btn-sm" aria-label="Friends" title="Find and add friends">
              <Users size={19} />
              {pendingRequests > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-danger text-white text-[9.5px] font-extrabold grid place-items-center">{pendingRequests > 9 ? '9+' : pendingRequests}</span>}
            </Link>
            <Link to="/events" className="btn btn-ghost btn-icon btn-sm" aria-label="Events and missions" title="Events and missions"><CalendarDays size={19} /></Link>
            <Link to="/cart" className="relative btn btn-ghost btn-icon btn-sm" aria-label="Cart" title="Cart">
              <ShoppingCart size={19} />
              {wallet.cart.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-brand text-white text-[9.5px] font-extrabold grid place-items-center">{wallet.cart.length}</span>}
            </Link>
          </div>
        </div>
      </header>

      {incoming.map((c) => {
        const from = db.users.find((u) => u.id === c.fromUserId);
        return (
          <div key={c.id} className="card px-3.5 py-2.5 flex flex-wrap items-center gap-3 border-brand/40 bg-brandsoft/60 animate-fade-up">
            <Avatar name={from?.displayName ?? 'Player'} src={from?.avatarUrl} color={from?.avatarColor} glyph={from?.avatarGlyph} size={34} />
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-[13.5px] truncate">{from?.displayName ?? 'A player'} challenged you</div>
              <div className="text-[11.5px] text-muted truncate">{timeControlTitle(getTimeControl(c.timeControlId))} · room {c.roomCode}</div>
            </div>
            <div className="flex gap-1.5">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => acceptChallenge(c.id, c.roomCode, c.timeControlId)}><Swords size={13} /> Accept</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => rejectChallenge(c.id)}>Reject</button>
            </div>
          </div>
        );
      })}

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink animate-fade-up">{notice}</div>}

      {/* Slider: puzzles, recent game, lessons */}
      <div className="h-slider" aria-label="Puzzles, recent game and lessons">
        <Link to="/puzzles" className="card card-pad w-[230px] h-[136px] flex flex-col justify-between hover:border-linestrong transition-colors">
          <span className="w-10 h-10 rounded-xl bg-brandsoft text-brandink grid place-items-center"><Puzzle size={19} /></span>
          <div>
            <div className="font-extrabold text-[15px]">Puzzles</div>
            <div className="text-[12px] text-muted mt-0.5">Rating {pz.rating ?? 1200} · {pz.total} solved</div>
          </div>
        </Link>
        <Link to={lastGame ? (lastGame.variant === 'standard' ? `/review/${lastGame.id}${lastGame.reviewed ? '' : '?auto=1'}` : '/history') : '/play'} className="card card-pad w-[230px] h-[136px] flex flex-col justify-between hover:border-linestrong transition-colors">
          <span className="w-10 h-10 rounded-xl bg-surface2 text-inksoft grid place-items-center"><Swords size={19} /></span>
          {lastGame ? (
            <div>
              <div className="font-extrabold text-[15px] capitalize">Recent {lastGame.timeControl.category} game</div>
              <div className="text-[12px] text-muted mt-0.5 truncate">vs {lastGame.opponentName} · {lastGame.result === 'win' ? 'Win' : lastGame.result === 'loss' ? 'Loss' : 'Draw'} · {timeAgo(lastGame.createdAt)}</div>
            </div>
          ) : (
            <div>
              <div className="font-extrabold text-[15px]">Play your first game</div>
              <div className="text-[12px] text-muted mt-0.5">Bullet, Blitz, Rapid or Classical</div>
            </div>
          )}
        </Link>
        <Link to={nextLesson ? `/lessons/${nextLesson.id}` : '/lessons'} className="card card-pad w-[230px] h-[136px] flex flex-col justify-between hover:border-linestrong transition-colors">
          <span className="w-10 h-10 rounded-xl bg-surface2 text-inksoft grid place-items-center"><BookOpen size={19} /></span>
          <div>
            <div className="font-extrabold text-[15px] truncate">{nextLesson ? nextLesson.title : 'Lessons'}</div>
            <div className="text-[12px] text-muted mt-0.5">{nextLesson ? `${nextLesson.category} · ${nextLesson.minutes} min` : 'All lessons completed'}</div>
          </div>
        </Link>
      </div>

      {/* Square slider: ratings */}
      <div className="h-slider" aria-label="Your ratings">
        {RATING_TILES.map((r) => (
          <div key={r.key} className="card w-[112px] aspect-square p-3 flex flex-col justify-between">
            <div className="section-title">{r.label}</div>
            <div>
              <div className="display-num text-[26px] leading-none">{ratings[r.key].rating ?? '—'}</div>
              <div className="text-[10.5px] text-muted mt-1">{ratings[r.key].rating === null ? 'Unrated' : `${ratings[r.key].games} games`}</div>
            </div>
          </div>
        ))}
        <div className="card w-[112px] aspect-square p-3 flex flex-col justify-between">
          <div className="section-title">Puzzle</div>
          <div>
            <div className="display-num text-[26px] leading-none">{ratings.puzzle.rating ?? 1200}</div>
            <div className="text-[10.5px] text-muted mt-1">{ratings.puzzle.games} solved</div>
          </div>
        </div>
        <Link to="/stats" className="card w-[112px] aspect-square p-3 flex flex-col justify-between items-start bg-brandsoft border-brand/30 hover:border-brand transition-colors">
          <span className="w-8 h-8 rounded-lg bg-surface grid place-items-center text-brandink"><BarChart3 size={16} /></span>
          <div>
            <div className="font-extrabold text-[14px] text-brandink leading-tight">All stats</div>
            <div className="text-[10.5px] text-muted mt-1">{summary.total} games</div>
          </div>
        </Link>
      </div>

      {/* Rectangular slider: friends */}
      <section>
        <div className="flex items-end justify-between gap-3 mb-2">
          <h2 className="text-[16px] font-extrabold tracking-tight">Friends</h2>
          <Link to="/friends" className="inline-flex items-center gap-1 text-[12.5px] font-bold text-muted hover:text-ink"><UserPlus size={14} /> Find friends</Link>
        </div>
        <div className="h-slider" aria-label="Friends">
          {friendCards.length === 0 && (
            <Link to="/friends" className="card card-pad w-[250px] flex flex-col justify-between gap-3 hover:border-linestrong transition-colors">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-full bg-surface2 grid place-items-center text-muted"><Users size={22} /></span>
                <div><div className="font-extrabold text-[14px]">Add friends</div><div className="text-[11.5px] text-muted">Search usernames and send a request</div></div>
              </div>
              <span className="btn btn-secondary btn-sm w-full">Find friends</span>
            </Link>
          )}
          {friendCards.map((f) => {
            const online = isOnline(f);
            return (
              <div key={f.id} className="card card-pad w-[230px] flex flex-col items-center text-center gap-2">
                <div className="relative">
                  <Link to={`/profile/${f.username}`}><Avatar name={f.displayName} src={f.avatarUrl} color={f.avatarColor} glyph={f.avatarGlyph} size={58} /></Link>
                  <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-surface ${online ? 'bg-brand' : 'bg-muted'}`} title={online ? 'Online' : 'Offline'} />
                </div>
                <div className="min-w-0 w-full">
                  <div className="font-extrabold text-[13.5px] truncate">{f.displayName}</div>
                  <div className="text-[11.5px] text-muted truncate">@{f.username} · {online ? 'Online' : 'Offline'}</div>
                </div>
                <button type="button" className="btn btn-primary btn-sm w-full" onClick={() => challengeFriend(f)}><Swords size={13} /> Challenge</button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent matches */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">Recent matches</div>
          <Link to="/history" className="inline-flex items-center gap-1 text-[12.5px] font-bold text-muted hover:text-ink">View all <ChevronRight size={14} /></Link>
        </div>
        {games.length === 0 ? (
          <div className="px-4 py-6 text-center text-[13px] text-muted">
            No games yet. <Link to="/play" className="link">Start a game</Link> and your matches will appear here.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {games.slice(0, 6).map((g) => (
              <div key={g.id} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar name={g.opponentName} src={g.opponentAvatar ?? undefined} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[13.5px] truncate">{g.opponentName}</div>
                  <div className="text-[11.5px] text-muted truncate capitalize">{g.timeControl.category} · {timeAgo(g.createdAt)} · {g.moves.length} moves</div>
                </div>
                <ResultPill result={g.result} />
                {g.variant === 'standard' ? (
                  <Link to={`/review/${g.id}${g.reviewed ? '' : '?auto=1'}`} className="btn btn-secondary btn-sm hidden sm:inline-flex">{g.reviewed ? 'Open' : 'Review'}</Link>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
