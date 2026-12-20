import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, BookOpen, Bot, CalendarDays, Castle, ChevronRight, Compass, Dices, FlaskConical, GraduationCap, History, Home,
  LineChart, LogOut, Menu, MessageSquare, MonitorPlay, Puzzle, Search, Settings, Shield, ShoppingCart, Sparkles, Store,
  Swords, TriangleAlert, Trophy, User, Users, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { getLevel } from '../lib/stats';
import { getWallet } from '../lib/economy';
import { Avatar } from './ui';

interface NavItem { to: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; end?: boolean; badge?: boolean }
interface NavGroup { label: string; items: NavItem[] }

export const NAV_GROUPS: NavGroup[] = [
  { label: 'Play', items: [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/play', label: 'Play Chess', icon: Swords, end: true },
    { to: '/puzzles', label: 'Puzzles', icon: Puzzle },
    { to: '/analysis', label: 'Analysis Board', icon: FlaskConical },
  ] },
  { label: 'Improve', items: [
    { to: '/review', label: 'Game Review', icon: Search },
    { to: '/history', label: 'Game Archive', icon: History },
    { to: '/highlights', label: 'My Highlights', icon: Sparkles },
    { to: '/mistakes', label: 'My Mistakes', icon: TriangleAlert },
    { to: '/openings', label: 'Opening Explorer', icon: Compass },
    { to: '/opening-trainer', label: 'Opening Trainer', icon: GraduationCap },
    { to: '/endgames', label: 'Endgame Trainer', icon: Castle },
    { to: '/lessons', label: 'Lessons', icon: BookOpen },
    { to: '/coaches', label: 'AI Coaches', icon: Bot },
  ] },
  { label: 'Compete', items: [
    { to: '/tournaments', label: 'Tournaments', icon: Trophy },
    { to: '/leaderboards', label: 'Leaderboards', icon: BarChart3 },
    { to: '/variants', label: 'Chess Variants', icon: Dices },
  ] },
  { label: 'Community', items: [
    { to: '/friends', label: 'Friends', icon: Users },
    { to: '/clubs', label: 'Clubs', icon: Shield },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
  ] },
  { label: 'Rewards', items: [
    { to: '/events', label: 'Events & Missions', icon: CalendarDays },
    { to: '/shop', label: 'Shop', icon: Store },
    { to: '/cart', label: 'Cart', icon: ShoppingCart },
  ] },
  { label: 'Account', items: [
    { to: '/profile', label: 'My Profile', icon: User },
    { to: '/stats', label: 'Statistics', icon: LineChart },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] },
];

const TABS: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/puzzles', label: 'Puzzles', icon: Puzzle },
  { to: '/lessons', label: 'Learn', icon: GraduationCap },
  { to: '/review', label: 'Watch', icon: MonitorPlay },
];

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/dashboard" className="inline-flex items-center gap-2" aria-label="wzChess home">
      <span className="w-8 h-8 rounded-[8px] grid place-items-center font-extrabold text-[15px] bg-brand text-white flex-none tracking-tight">wz</span>
      {!compact && <span className="font-extrabold text-[18px] tracking-[-0.02em]">wzChess</span>}
    </Link>
  );
}

function SidebarLink({ item, unread, onClick }: { item: NavItem; unread?: number; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.end} onClick={onClick} className={({ isActive }) => `flex items-center gap-2.5 h-9 px-2.5 rounded-[8px] text-[13px] font-semibold transition-colors ${isActive ? 'bg-brandsoft text-brandink' : 'text-inksoft hover:bg-surface2 hover:text-ink'}`}>
      <Icon size={16} />
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge && unread ? <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-extrabold grid place-items-center">{unread > 99 ? '99+' : unread}</span> : null}
    </NavLink>
  );
}

export default function Layout() {
  const { user, signOut, isGuest } = useAuth();
  const db = useDB();
  const location = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const unread = user ? db.notifications.filter((n) => n.userId === user.id && !n.read).length : 0;
  const cartCount = user ? getWallet(db, user.id).cart.length : 0;

  useEffect(() => {
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  if (!user) return null;
  const level = getLevel(user.xp ?? 0);
  const isHome = location.pathname === '/dashboard';

  return (
    <div className="min-h-screen bg-app">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[224px] flex-col border-r border-line bg-surface z-40">
        <div className="h-14 px-4 flex items-center border-b border-line">
          <BrandMark />
        </div>
        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-4">
              <div className="section-title px-2.5 mb-1.5">{group.label}</div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <SidebarLink key={item.to} item={item} unread={unread} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="p-2.5 border-t border-line">
          <div className="flex items-center gap-2 rounded-[10px] px-2 py-2 hover:bg-surface2 transition-colors">
            <Link to="/profile" className="flex items-center gap-2.5 min-w-0 flex-1">
              <Avatar name={user.displayName} src={user.avatarUrl} color={user.avatarColor} glyph={user.avatarGlyph} size={34} />
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold truncate">{user.displayName}</div>
                <div className="text-[11px] text-muted truncate">{isGuest ? 'Guest · not signed in' : `Level ${level.level} · ${level.title}`}</div>
              </div>
            </Link>
            {!isGuest && <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={async () => { await signOut(); navigate('/dashboard'); }} aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>}
          </div>
        </div>
      </aside>

      {/* Mobile top bar (the home page has its own top bar) */}
      {!isHome && (
        <header className="lg:hidden sticky top-0 z-40 h-14 bg-surface border-b border-line flex items-center justify-between px-4">
          <BrandMark />
          <div className="flex items-center gap-1">
            <Link to="/cart" className="btn btn-ghost btn-icon btn-sm relative" aria-label="Cart">
              <ShoppingCart size={18} />
              {cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-brand text-white text-[9.5px] font-extrabold grid place-items-center">{cartCount}</span>}
            </Link>
            <Link to="/notifications" className="btn btn-ghost btn-icon btn-sm relative" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-danger text-white text-[9.5px] font-extrabold grid place-items-center">{unread > 9 ? '9+' : unread}</span>}
            </Link>
            <Link to="/profile" className="ml-1" aria-label="Profile"><Avatar name={user.displayName} src={user.avatarUrl} color={user.avatarColor} glyph={user.avatarGlyph} size={32} /></Link>
          </div>
        </header>
      )}

      <div className="lg:pl-[224px]">
        <main className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-4 sm:py-6 pb-[156px] lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom bar: Play button + five tabs */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]" aria-label="App navigation">
        <div className="px-3 pt-2.5">
          <Link to="/play" className="flex items-center justify-center h-11 rounded-[10px] bg-brand text-white font-extrabold text-[17px] tracking-tight active:opacity-90">Play</Link>
        </div>
        <div className="grid grid-cols-5 h-[58px] px-1">
          {TABS.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold ${isActive ? 'text-brand' : 'text-muted'}`}>
              <item.icon size={21} />
              {item.label}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMoreOpen(true)} className={`flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold ${moreOpen ? 'text-brand' : 'text-muted'}`} aria-label="More navigation">
            <Menu size={21} />
            More
          </button>
        </div>
      </nav>

      {/* Mobile More sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60" onMouseDown={(e) => { if (e.target === e.currentTarget) setMoreOpen(false); }}>
          <div className="animate-fade-up w-full max-h-[84vh] bg-surface rounded-t-2xl border-t border-line flex flex-col">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-line">
              <div className="font-extrabold text-[16px]">More</div>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setMoreOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto px-3 py-3 grid sm:grid-cols-2 gap-x-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label} className="mb-3.5">
                  <div className="section-title px-2 mb-1">{group.label}</div>
                  <div className="flex flex-col">
                    {group.items.map((item) => (
                      <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMoreOpen(false)} className={({ isActive }) => `flex items-center gap-2.5 h-10 px-2.5 rounded-[8px] text-[13.5px] font-semibold ${isActive ? 'bg-brandsoft text-brandink' : 'text-inksoft'}`}>
                        <item.icon size={16} /> {item.label} <ChevronRight size={13} className="ml-auto opacity-40" />
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
              <div className="mb-3.5">
                <NavLink to="/notifications" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 h-10 px-2.5 rounded-[8px] text-[13.5px] font-semibold text-inksoft"><Bell size={16} /> Notifications {unread > 0 && <span className="badge badge-danger ml-auto">{unread}</span>}</NavLink>
              </div>
            </div>
            {!isGuest && (
              <div className="p-3 border-t border-line">
                <button type="button" className="btn btn-secondary w-full" onClick={async () => { setMoreOpen(false); await signOut(); navigate('/dashboard'); }}><LogOut size={15} /> Sign out</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FullPageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="min-h-screen grid place-items-center bg-app">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-[10px] grid place-items-center font-extrabold text-[19px] bg-brand text-white">wz</div>
        <div className="text-[13px] text-muted inline-flex items-center gap-2"><span className="w-4 h-4 rounded-full border-2 border-line border-t-brand animate-spin" /> {label}</div>
      </div>
    </div>
  );
}

export function useUnreadCount() {
  const { user } = useAuth();
  const db = useDB();
  return user ? db.notifications.filter((n) => n.userId === user.id && !n.read).length : 0;
}

export { Menu };
