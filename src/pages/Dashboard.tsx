import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, BookOpen, Bot, Brain, CalendarDays, ChevronRight, Clock3, Crown, Flame, History, Lightbulb, Play, Puzzle,
  Search, Sparkles, Swords, Target, TrendingUp, Trophy, UserRound, Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import {
  dailyActivity, dailyPuzzle, favouriteOpenings, getLevel, getUserGames, puzzleSummary, recentOpponents,
  reviewInsights, summarizeGames, buildImprovementReport, performanceByCategory, terminationLabel, PUZZLE_CATEGORIES, labelPuzzleCategory,
} from '../lib/stats';
import { getPuzzleStart } from '../lib/puzzle';
import { LESSONS } from '../data/learn';
import { ACHIEVEMENT_BY_ID } from '../lib/achievements';
import { BOT_BY_ID } from '../data/bots';
import { defaultRatings } from '../lib/db';
import { formatDate, formatDuration, timeAgo, formatClock } from '../lib/chess';
import ChessBoard from '../components/Board';
import { Avatar, ClassBadge, EmptyState, ProgressBar, SectionHeader, StatCard, TextLink } from '../components/ui';

const RATING_LABELS: { key: 'bullet' | 'blitz' | 'rapid' | 'classical'; label: string; icon: typeof Flame }[] = [
  { key: 'bullet', label: 'Bullet', icon: Zap },
  { key: 'blitz', label: 'Blitz', icon: Flame },
  { key: 'rapid', label: 'Rapid', icon: Clock3 },
  { key: 'classical', label: 'Classical', icon: Crown },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const db = useDB();
  if (!user) return null;
  const games = getUserGames(db, user.id);
  const summary = summarizeGames(games);
  const pz = puzzleSummary(db, user.id);
  const insights = reviewInsights(db, user.id, games);
  const report = buildImprovementReport(db, user.id);
  const activity = dailyActivity(db, user.id, 14);
  const opponents = recentOpponents(games, 5);
  const ratings = db.ratings[user.id] ?? defaultRatings();
  const level = getLevel(user.xp ?? 0);
  const isNew = summary.total === 0;
  const prefs = db.preferences[user.id];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const lastGame = games[0];
  const daily = dailyPuzzle();
  const dailyStart = getPuzzleStart(daily);
  const highlights = db.highlights.filter((h) => h.userId === user.id).sort((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, 3);
  const unlocked = db.unlockedAchievements.filter((a) => a.userId === user.id).sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
  const completedLessons = new Set(db.coachProgress.filter((c) => c.userId === user.id && c.completed).map((c) => c.lessonId));
  const recommended = LESSONS.filter((l) => !completedLessons.has(l.id)).slice(0, 3);
  const maxActivity = Math.max(1, ...activity.map((a) => a.count));
  const topOpenings = favouriteOpenings(games, 2);
  const byCategory = performanceByCategory(games);
  const last7 = games.filter((g) => Date.now() - new Date(g.createdAt).getTime() < 7 * 86_400_000);

  const quickActions = [
    { to: '/play/online', label: 'Play Online', icon: Swords, note: 'Private rooms & matchmaking' },
    { to: '/play/computer', label: 'Play Computer', icon: Bot, note: 'Real Stockfish · 10 levels' },
    { to: '/puzzles', label: 'Solve Puzzles', icon: Puzzle, note: 'Daily puzzle & training' },
    { to: '/analysis', label: 'Analyze a Game', icon: Brain, note: 'Engine, arrows, variations' },
    { to: lastGame ? `/review/${lastGame.id}?auto=1` : '/history', label: lastGame ? 'Review Last Game' : 'Game Review', icon: Search, note: lastGame ? `vs ${lastGame.opponentName}` : 'Unlimited & free' },
    { to: '/history', label: 'Game History', icon: History, note: `${games.length} saved game${games.length === 1 ? '' : 's'}` },
  ];

  return (
    <div className="page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11.5px] font-bold text-muted mb-2"><CalendarDays size={14} /> {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1 className="page-title">{greeting}, {user.displayName.split(' ')[0]}.</h1>
          <p className="page-sub">{isNew ? 'Your board is ready. Play a game, and wzChess will save it, review every move, and start building your improvement report.' : `You are Level ${level.level} · ${level.title}. ${summary.todayCount > 0 ? `${summary.todayCount} game${summary.todayCount === 1 ? '' : 's'} played today.` : 'A quick game is a good way to warm up today.'}`}</p>
        </div>
        <div className="flex items-center gap-2">
          {prefs?.theme === 'light' ? null : null}
          <Link to="/play" className="btn btn-primary btn-lg"><Play size={16} fill="currentColor" /> Quick Play</Link>
        </div>
      </div>

      {isNew && (
        <div className="card overflow-hidden grid md:grid-cols-[1.2fr_.8fr]">
          <div className="p-6 sm:p-8">
            <span className="badge badge-brand mb-3">Start here</span>
            <h2 className="font-display font-semibold text-[28px] sm:text-[34px] leading-[1.05] tracking-tight">Your first game unlocks the whole platform.</h2>
            <p className="text-[14px] text-inksoft leading-relaxed mt-3 max-w-[56ch]">Play the computer or one of our bots. When the game ends, wzChess saves it, runs a full Stockfish review, classifies every move, and saves your brilliant moves and mistakes automatically.</p>
            <div className="flex flex-wrap gap-2.5 mt-5">
              <Link to="/play/computer" className="btn btn-primary">Play the computer <ArrowRight size={15} /></Link>
              <Link to="/play/bots" className="btn btn-secondary">Enter Bot Arena</Link>
              <Link to="/puzzles" className="btn btn-secondary">Try today’s puzzle</Link>
            </div>
          </div>
          <div className="bg-surface2 border-t md:border-t-0 md:border-l border-line p-6 flex flex-col justify-center gap-4">
            {[
              { icon: Swords, title: '1. Play a real game', text: 'Legal moves, clocks, hints, takebacks, engine opponents.' },
              { icon: Search, title: '2. Get a free full review', text: 'Every move classified, explained and graphed.' },
              { icon: TrendingUp, title: '3. Train your weak spots', text: 'Mistakes, puzzles and coaches built from your games.' },
            ].map((s) => (
              <div key={s.title} className="flex items-start gap-3"><span className="w-9 h-9 rounded-xl bg-surface border border-line grid place-items-center flex-none"><s.icon size={17} className="text-brand" /></span><div><div className="font-extrabold text-[13.5px]">{s.title}</div><div className="text-[12.5px] text-muted leading-snug mt-0.5">{s.text}</div></div></div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {RATING_LABELS.map((r) => (
          <div key={r.key} className="stat-card !p-4">
            <div className="flex items-center justify-between"><span className="stat-label">{r.label}</span><r.icon size={15} className="text-muted" /></div>
            <div className="stat-value !text-[27px]">{ratings[r.key].rating ?? '—'}</div>
            <div className="stat-sub">{ratings[r.key].rating === null ? 'Unrated · play rated online' : `${ratings[r.key].games} rated games`}</div>
          </div>
        ))}
        <div className="stat-card !p-4">
          <div className="flex items-center justify-between"><span className="stat-label">Puzzle rating</span><Target size={15} className="text-muted" /></div>
          <div className="stat-value !text-[27px]">{pz.rating ?? 1200}</div>
          <div className="stat-sub">{pz.total > 0 ? `${Math.round(pz.accuracy)}% accuracy · ${pz.correct} solved` : 'Provisional · 1200 start'}</div>
        </div>
      </div>

      <div>
        <SectionHeader title="Quick actions" subtitle="Jump straight into what you need." />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {quickActions.map((a) => (
            <Link key={a.label} to={a.to} className="card card-hover p-4 flex items-center gap-3.5 group">
              <span className="w-10 h-10 rounded-xl bg-brandsoft text-brandink grid place-items-center flex-none"><a.icon size={18} /></span>
              <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px] truncate">{a.label}</div><div className="text-[11.5px] text-muted truncate mt-0.5">{a.note}</div></div>
              <ChevronRight size={16} className="text-muted opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all flex-none" />
            </Link>
          ))}
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {/* Board preview + form */}
          <div className="card overflow-hidden grid md:grid-cols-[1.05fr_.95fr]">
            <div className="p-4 sm:p-5 bg-surface2 border-b md:border-b-0 md:border-r border-line">
              <div className="flex items-center justify-between mb-3">
                <div><div className="section-title">Your board</div><div className="font-extrabold text-[14px] mt-0.5">{lastGame ? `Last game vs ${lastGame.opponentName}` : 'Ready when you are'}</div></div>
                {lastGame && <span className={`badge ${lastGame.result === 'win' ? 'badge-brand' : lastGame.result === 'loss' ? 'badge-danger' : ''}`}>{lastGame.result === 'win' ? 'Win' : lastGame.result === 'loss' ? 'Loss' : 'Draw'}</span>}
              </div>
              <ChessBoard fen={lastGame ? lastGame.finalFen : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'} orientation={lastGame?.playerColor === 'b' ? 'black' : 'white'} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} showCoordinates={prefs?.showCoordinates ?? true} />
            </div>
            <div className="p-5 sm:p-6 flex flex-col justify-center">
              {lastGame ? (
                <>
                  <div className="section-title mb-2">Continue where you left off</div>
                  <h3 className="text-[20px] font-extrabold tracking-tight leading-tight">{lastGame.whiteName} vs {lastGame.blackName}</h3>
                  <p className="text-[12.5px] text-muted mt-1.5">{timeAgo(lastGame.createdAt)} · {lastGame.timeControl.category} · {lastGame.moves.length} moves · {terminationLabel(lastGame.reason)}</p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {lastGame.variant === 'standard' ? (
                      <Link to={`/review/${lastGame.id}${lastGame.reviewed ? '' : '?auto=1'}`} className="btn btn-primary"><Search size={15} /> {lastGame.reviewed ? 'Open review' : 'Review game — free'}</Link>
                    ) : (
                      <span className="badge">Variant game · review replay</span>
                    )}
                    <Link to="/play/computer" className="btn btn-secondary"><Swords size={15} /> New game</Link>
                  </div>
                  {lastGame.accuracy !== null && <div className="text-[12px] text-muted mt-3">Your accuracy in this game: <b className="text-ink">{lastGame.accuracy.toFixed(1)}%</b></div>}
                </>
              ) : (
                <>
                  <div className="section-title mb-2">Start playing</div>
                  <h3 className="text-[20px] font-extrabold tracking-tight leading-tight">Choose your opponent.</h3>
                  <p className="text-[13px] text-muted mt-2 leading-relaxed">Practice against Stockfish at your level, challenge a Bot Arena character, or play a friend on this device. Bot and practice games are unrated.</p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <Link to="/play/computer" className="btn btn-primary"><Swords size={15} /> Play Computer</Link>
                    <Link to="/play/bots" className="btn btn-secondary"><Bot size={15} /> Bot Arena</Link>
                    <Link to="/play/local" className="btn btn-ghost">Two players</Link>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Games played" value={summary.total} sub={`${last7.length} in the last 7 days`} icon={<Swords size={16} />} />
            <StatCard label="Win rate" value={summary.total ? `${Math.round(summary.winPct)}%` : '—'} sub={`${summary.wins}W · ${summary.draws}D · ${summary.losses}L`} icon={<Trophy size={16} />} accent="#d79a2b" />
            <StatCard label="Current streak" value={summary.currentStreak > 0 ? `${summary.currentStreak}W` : '—'} sub={summary.bestStreak > 0 ? `Best: ${summary.bestStreak} wins in a row` : 'Win a game to start a streak'} icon={<Flame size={16} />} accent="#d77a2b" />
            <StatCard label="Average accuracy" value={summary.avgAccuracy === null ? '—' : `${summary.avgAccuracy.toFixed(1)}%`} sub={insights.reviewedGames > 0 ? `${insights.reviewedGames} reviewed games` : 'Review a game to measure it'} icon={<BarChart3 size={16} />} accent="#3a7bc4" />
          </div>

          {/* Recent games */}
          <div className="panel">
            <div className="panel-head">
              <div><div className="panel-title">Recent games</div><div className="text-[11.5px] text-muted mt-0.5">All your standard games are saved automatically.</div></div>
              <TextLink to="/history">View all</TextLink>
            </div>
            {games.length === 0 ? (
              <EmptyState icon={<Swords size={20} />} title="No games yet" text="Your finished games will appear here." action={<Link to="/play/computer" className="btn btn-primary btn-sm">Play your first game</Link>} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Opponent</th><th>Result</th><th className="hidden sm:table-cell">Opening</th><th className="hidden md:table-cell">Length</th><th className="text-right">Action</th></tr></thead>
                  <tbody>
                    {games.slice(0, 5).map((g) => (
                      <tr key={g.id}>
                        <td>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={g.opponentName} src={g.opponentAvatar ?? undefined} color={(g.botId && BOT_BY_ID[g.botId]?.accent) || undefined} size={32} />
                            <div className="min-w-0"><div className="font-bold text-[13px] truncate">{g.opponentName}</div><div className="text-[11px] text-muted">{timeAgo(g.createdAt)} · {g.timeControl.category}</div></div>
                          </div>
                        </td>
                        <td><span className={`badge ${g.result === 'win' ? 'badge-brand' : g.result === 'loss' ? 'badge-danger' : ''}`}>{g.result === 'win' ? 'Win' : g.result === 'loss' ? 'Loss' : 'Draw'}</span></td>
                        <td className="hidden sm:table-cell text-muted text-[12.5px] max-w-[210px] truncate">{g.openingName ?? '—'}</td>
                        <td className="hidden md:table-cell text-muted text-[12.5px]">{g.moves.length} moves{g.accuracy !== null ? ` · ${g.accuracy.toFixed(0)}%` : ''}</td>
                        <td className="text-right">
                          {g.variant === 'standard' ? <Link to={`/review/${g.id}${g.reviewed ? '' : '?auto=1'}`} className="btn btn-secondary btn-sm">{g.reviewed ? 'Open' : 'Review'}</Link> : <Link to="/history" className="btn btn-secondary btn-sm">View</Link>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Improvement + activity */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="panel p-5">
              <div className="flex items-center justify-between mb-3">
                <div><div className="panel-title">Personal improvement report</div><div className="text-[11.5px] text-muted mt-0.5">Built from your recorded games only</div></div>
                <span className="w-9 h-9 rounded-xl bg-brandsoft text-brandink grid place-items-center flex-none"><Lightbulb size={17} /></span>
              </div>
              <h3 className="text-[17px] font-extrabold tracking-tight leading-snug">{report.headline}</h3>
              <p className="text-[13px] text-inksoft leading-relaxed mt-2">{report.summary}</p>
              {report.accuracyTrend !== null && (
                <div className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-bold" style={{ color: report.accuracyTrend >= 0 ? 'var(--brand)' : 'var(--warn)' }}>
                  <TrendingUp size={14} style={{ transform: report.accuracyTrend < 0 ? 'scaleY(-1)' : undefined }} /> Accuracy trend: {report.accuracyTrend >= 0 ? '+' : ''}{report.accuracyTrend.toFixed(1)} points vs earlier games
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {report.focus.slice(0, 2).map((f) => (
                  <Link key={f.title} to={f.link} className="rounded-xl border border-line bg-surface2 px-3.5 py-3 hover:border-linestrong transition-colors flex items-center justify-between gap-3">
                    <div><div className="font-bold text-[13px]">{f.title}</div><div className="text-[11.5px] text-muted mt-0.5 line-clamp-2">{f.detail}</div></div>
                    <ChevronRight size={15} className="text-muted flex-none" />
                  </Link>
                ))}
              </div>
              <TextLink to="/stats" className="mt-3">Open full statistics</TextLink>
            </div>

            <div className="panel p-5">
              <div className="flex items-center justify-between mb-3"><div><div className="panel-title">Daily activity</div><div className="text-[11.5px] text-muted mt-0.5">Games, puzzles, reviews and lessons · last 14 days</div></div><span className="badge">{activity.reduce((s, a) => s + a.count, 0)} activities</span></div>
              <div className="flex items-end gap-1.5 h-[120px]">
                {activity.map((a) => (
                  <div key={a.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end" title={`${a.date}: ${a.count} activities`}>
                    <div className="w-full rounded-t-md transition-all duration-500" style={{ height: `${Math.max(4, (a.count / maxActivity) * 86)}px`, background: a.count > 0 ? 'var(--brand)' : 'var(--surface-3)', opacity: a.count > 0 ? 1 : 0.7 }} />
                    <span className="text-[9.5px] font-bold text-muted">{a.label}</span>
                  </div>
                ))}
              </div>
              <div className="divider my-4" />
              <div className="grid grid-cols-3 gap-3 text-center">
                <div><div className="font-display text-[24px] font-semibold">{summary.total ? Math.round(summary.scorePct) + '%' : '—'}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted mt-0.5">Score rate</div></div>
                <div><div className="font-display text-[24px] font-semibold">{insights.avgCpLoss === null ? '—' : (insights.avgCpLoss / 100).toFixed(2)}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted mt-0.5">Avg centipawn loss</div></div>
                <div><div className="font-display text-[24px] font-semibold">{insights.blunderRate ? insights.blunderRate.toFixed(1) + '%' : '—'}</div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted mt-0.5">Blunder rate</div></div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <aside className="flex flex-col gap-5 min-w-0">
          <div className="card overflow-hidden">
            <div className="panel-head !py-4">
              <div><div className="panel-title">Daily puzzle</div><div className="text-[11.5px] text-muted mt-0.5">Rated {daily.rating} · {daily.categories.map(labelPuzzleCategory).slice(0, 2).join(' · ')}</div></div>
              <span className="badge badge-brand"><Puzzle size={12} /> Today</span>
            </div>
            <div className="p-4">
              <ChessBoard fen={dailyStart.fen} orientation={dailyStart.playerColor === 'b' ? 'black' : 'white'} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} showCoordinates={prefs?.showCoordinates ?? true} />
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="text-[12.5px] text-muted">Opponent played <b className="text-ink font-mono">{dailyStart.setupSan}</b>. {dailyStart.playerColor === 'w' ? 'White' : 'Black'} to move.</div>
              </div>
              <Link to="/puzzles?daily=1" className="btn btn-primary w-full mt-3"><Play size={15} /> Solve today’s puzzle</Link>
            </div>
          </div>

          {recentOpponents(games, 4).length > 0 && (
            <div className="panel p-5">
              <div className="panel-title mb-3.5">Recent opponents</div>
              <div className="flex flex-col gap-3">
                {opponents.slice(0, 4).map((o) => (
                  <div key={o.name} className="flex items-center gap-3">
                    <Avatar name={o.name} src={o.avatar ?? undefined} color={(o.botId && BOT_BY_ID[o.botId]?.accent) || undefined} size={34} />
                    <div className="min-w-0 flex-1"><div className="font-bold text-[13px] truncate">{o.name}</div><div className="text-[11px] text-muted">{timeAgo(o.lastPlayed)} · {o.games} game{o.games === 1 ? '' : 's'}</div></div>
                    <div className="text-[11.5px] font-bold text-muted whitespace-nowrap"><span className="text-brand">{o.wins}W</span> · {o.draws}D · <span className="text-danger">{o.losses}L</span></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-3"><div className="panel-title">Recommended lessons</div><Link to="/lessons" className="text-[12px] font-bold text-muted hover:text-ink">All lessons</Link></div>
            <div className="flex flex-col gap-2.5">
              {recommended.map((l) => (
                <Link key={l.id} to={`/lessons/${l.id}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:border-linestrong hover:bg-surface2 transition-colors">
                  <span className="w-8 h-8 rounded-lg bg-surface2 grid place-items-center flex-none text-muted"><BookOpen size={15} /></span>
                  <div className="min-w-0 flex-1"><div className="font-bold text-[12.5px] truncate">{l.title}</div><div className="text-[11px] text-muted">{l.category} · {l.level} · {l.minutes} min</div></div>
                </Link>
              ))}
            </div>
          </div>

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-3"><div className="panel-title">Latest achievements</div><span className="text-[11.5px] text-muted">{unlocked.length}/{ACHIEVEMENT_BY_ID ? Object.keys(ACHIEVEMENT_BY_ID).length : 0}</span></div>
            {unlocked.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-[12.5px] text-muted leading-relaxed">No achievements yet. Your first game unlocks <b className="text-ink">First Move</b> and <b className="text-ink">First Victory</b> is one win away.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {unlocked.slice(0, 3).map((u) => {
                  const def = ACHIEVEMENT_BY_ID[u.achievementId];
                  if (!def) return null;
                  return (
                    <div key={u.id} className="flex items-center gap-3">
                      <span className={`w-9 h-9 rounded-xl grid place-items-center flex-none ${def.tier === 'gold' ? 'bg-[color-mix(in_srgb,var(--gold)_16%,transparent)] text-gold' : def.tier === 'silver' ? 'bg-surface2 text-inksoft' : 'bg-[color-mix(in_srgb,var(--warn)_13%,transparent)] text-warn'}`}><Trophy size={17} /></span>
                      <div className="min-w-0 flex-1"><div className="font-bold text-[13px] truncate">{def.name}</div><div className="text-[11px] text-muted truncate">{def.description}</div></div>
                      <span className="text-[11px] font-extrabold text-brand">+{def.xp}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <Link to="/profile" className="btn btn-secondary btn-sm w-full mt-3.5">View all achievements</Link>
          </div>

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-3"><div className="panel-title">Recently saved brilliant moves</div><Link to="/highlights" className="text-[12px] font-bold text-muted hover:text-ink">View all</Link></div>
            {highlights.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-[12.5px] text-muted leading-relaxed">When you play a brilliant or great move and review the game, it is saved here automatically.</div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {highlights.map((h) => (
                  <Link key={h.id} to={`/analysis?game=${h.gameId}&ply=${h.ply}`} className="rounded-xl border border-line px-3 py-2.5 hover:border-linestrong hover:bg-surface2 transition-colors">
                    <div className="flex items-center justify-between gap-2"><div className="font-mono font-bold text-[13px]">Move {h.moveNumber}: {h.san}</div><ClassBadge classification={h.classification} size="sm" /></div>
                    <div className="text-[11.5px] text-muted mt-1 truncate">vs {h.opponentName} · {timeAgo(h.playedAt)}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="panel p-5">
            <div className="panel-title mb-3">Performance snapshot</div>
            {byCategory.length === 0 ? (
              <p className="text-[12.5px] text-muted leading-relaxed">Play a few games to see your scoring rate by time control and colour.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {byCategory.slice(0, 4).map((c) => (
                  <div key={c.category}>
                    <div className="flex items-center justify-between text-[12px] mb-1"><span className="font-bold capitalize">{c.category}</span><span className="text-muted">{Math.round(c.scorePct)}% · {c.games} game{c.games === 1 ? '' : 's'}</span></div>
                    <ProgressBar value={c.scorePct} />
                  </div>
                ))}
              </div>
            )}
            {topOpenings.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{topOpenings.map((o) => <span key={o.name} className="badge">{o.name} · {Math.round(o.scorePct)}%</span>)}</div>}
          </div>
        </aside>
      </div>
    </div>
  );
}
