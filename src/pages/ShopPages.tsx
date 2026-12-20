import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Check, Coins, Gem, Minus, ShoppingCart, Sparkles, Swords, Trophy, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { getBoardTheme } from '../lib/themes';
import {
  DAILY_MISSIONS, SHOP_ITEMS, SHOP_ITEM_BY_ID, addToCart, checkoutCart, claimMission, equipItem, getWallet, missionClaimedToday,
  missionProgress, removeFromCart, type ShopItem,
} from '../lib/economy';
import { formatDate, todayKey } from '../lib/chess';
import { Avatar, PageHeader, ProgressBar } from '../components/ui';

function BoardPreview({ themeId }: { themeId: string }) {
  const t = getBoardTheme(themeId);
  return (
    <div className="grid grid-cols-4 rounded-lg overflow-hidden h-16 w-full border border-line">
      {Array.from({ length: 16 }).map((_, i) => (
        <div key={i} style={{ background: (Math.floor(i / 4) + i) % 2 === 0 ? t.light : t.dark }} />
      ))}
    </div>
  );
}

function PriceTag({ item }: { item: ShopItem }) {
  return (
    <span className={`inline-flex items-center gap-1 font-extrabold text-[13px] ${item.currency === 'gold' ? 'text-gold' : 'text-info'}`}>
      {item.currency === 'gold' ? <Coins size={14} /> : <Gem size={14} />} {item.price} {item.currency === 'gold' ? 'gold' : 'diamonds'}
    </span>
  );
}

/* ------------------------------ Shop ------------------------------ */

export function ShopPage() {
  const { user } = useAuth();
  const db = useDB();
  const [tab, setTab] = useState<'all' | 'board' | 'avatar'>('all');
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);
  if (!user) return null;

  const wallet = getWallet(db, user.id);
  const prefs = db.preferences[user.id];
  const items = SHOP_ITEMS.filter((i) => tab === 'all' || i.kind === tab);

  function equipped(item: ShopItem): boolean {
    if (item.kind === 'board') return prefs?.boardTheme === item.boardTheme;
    return user!.avatarGlyph === item.avatarGlyph;
  }

  function add(item: ShopItem) {
    const res = addToCart(user!.id, item.id);
    setNotice(res.ok ? `${item.name} added to your cart.` : res.error ?? 'Could not add the item.');
  }

  function equip(item: ShopItem) {
    const res = equipItem(user!.id, item.id);
    setNotice(res.ok ? `${item.name} is now equipped.` : res.error ?? 'Could not equip the item.');
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Shop" title="Skins and profile icons." subtitle="Earn gold from missions. Spend gold on boards and icons. Diamonds will be sold in top-ups later and unlock prime items." actions={
        <div className="flex items-center gap-2">
          <span className="chip"><Coins size={14} className="text-gold" /> {wallet.gold} gold</span>
          <span className="chip"><Gem size={14} className="text-info" /> {wallet.diamonds} diamonds</span>
          <Link to="/cart" className="btn btn-primary"><ShoppingCart size={15} /> Cart {wallet.cart.length > 0 ? `(${wallet.cart.length})` : ''}</Link>
        </div>
      } />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      <div className="flex flex-wrap items-center gap-2">
        {([['all', 'All items'], ['board', 'Chess boards'], ['avatar', 'Profile icons']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`chip ${tab === id ? 'chip-active' : ''}`}>{label}</button>
        ))}
        <Link to="/events" className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted hover:text-ink"><CalendarDays size={14} /> Earn gold from missions</Link>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((item) => {
          const owned = wallet.owned.includes(item.id);
          const inCart = wallet.cart.includes(item.id);
          return (
            <article key={item.id} className={`card card-pad flex flex-col gap-3 ${item.prime ? 'border-[color-mix(in_srgb,var(--info)_35%,var(--line))]' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-[15px] font-extrabold tracking-tight truncate">{item.name}</h2>
                    {item.prime && <span className="badge badge-info"><Sparkles size={10} /> Prime</span>}
                  </div>
                  <p className="text-[12px] text-muted mt-1 leading-relaxed">{item.description}</p>
                </div>
                <PriceTag item={item} />
              </div>
              {item.kind === 'board' && item.boardTheme ? (
                <BoardPreview themeId={item.boardTheme} />
              ) : (
                <div className="h-16 grid place-items-center rounded-lg bg-surface2 border border-line">
                  <Avatar name={item.name} color={item.avatarColor} glyph={item.avatarGlyph} size={46} />
                </div>
              )}
              <div className="flex items-center gap-2">
                {owned ? (
                  <>
                    <span className="badge badge-brand"><Check size={11} /> Owned</span>
                    {equipped(item)
                      ? <span className="badge ml-auto">Equipped</span>
                      : <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => equip(item)}>Equip</button>}
                  </>
                ) : inCart ? (
                  <>
                    <span className="badge badge-info">In cart</span>
                    <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => removeFromCart(user.id, item.id)}><Minus size={13} /> Remove</button>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm w-full" onClick={() => add(item)}><ShoppingCart size={14} /> Add to cart</button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="panel p-4 text-[12.5px] text-muted leading-relaxed flex items-start gap-2.5">
        <Gem size={16} className="text-info flex-none mt-0.5" />
        <span><b className="text-ink">Diamonds and top-ups:</b> diamond top-ups are not open yet. No payment is taken here. Prime boards and icons will unlock when diamond top-ups arrive, or when a mission gives diamonds in a future event.</span>
      </div>
    </div>
  );
}

/* ------------------------------ Cart ------------------------------ */

export function CartPage() {
  const { user } = useAuth();
  const db = useDB();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const wallet = getWallet(db, user.id);
  const items = wallet.cart.map((id) => SHOP_ITEM_BY_ID[id]).filter((i): i is ShopItem => Boolean(i));
  const goldTotal = items.filter((i) => i.currency === 'gold').reduce((s, i) => s + i.price, 0);
  const diamondTotal = items.filter((i) => i.currency === 'diamonds').reduce((s, i) => s + i.price, 0);
  const canAfford = wallet.gold >= goldTotal && wallet.diamonds >= diamondTotal;

  function checkout() {
    setError(null);
    setNotice(null);
    const res = checkoutCart(user!.id);
    if (!res.ok) {
      setError(res.error ?? 'Could not complete the order.');
      return;
    }
    setNotice(`Bought ${res.bought} item${res.bought === 1 ? '' : 's'}. Open the Shop to equip them.`);
  }

  return (
    <div className="page max-w-[820px]">
      <PageHeader eyebrow="Cart" title="Your cart." subtitle="Review your items, then pay with gold or diamonds. Items are added to your collection instantly." actions={
        <Link to="/shop" className="btn btn-secondary">Back to shop</Link>
      } />

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink animate-fade-up">{notice} <Link to="/shop" className="underline">Open Shop</Link></div>}
      {error && <div className="rounded-xl border border-danger/40 bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-4 py-2.5 text-[13px] font-semibold text-danger animate-fade-up">{error}</div>}

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="stat-card"><div className="stat-label">Gold</div><div className="stat-value !text-[24px] inline-flex items-center gap-1.5"><Coins size={18} className="text-gold" /> {wallet.gold}</div></div>
        <div className="stat-card"><div className="stat-label">Diamonds</div><div className="stat-value !text-[24px] inline-flex items-center gap-1.5"><Gem size={18} className="text-info" /> {wallet.diamonds}</div></div>
        <div className="stat-card"><div className="stat-label">Items in cart</div><div className="stat-value !text-[24px]">{items.length}</div></div>
      </div>

      {items.length === 0 ? (
        <div className="panel p-6 text-center text-[13px] text-muted">
          Your cart is empty. <Link to="/shop" className="link">Visit the shop</Link> to add boards and profile icons.
        </div>
      ) : (
        <div className="panel">
          <div className="divide-y divide-line">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                {item.kind === 'board' && item.boardTheme ? (
                  <div className="w-16 flex-none"><BoardPreview themeId={item.boardTheme} /></div>
                ) : (
                  <Avatar name={item.name} color={item.avatarColor} glyph={item.avatarGlyph} size={40} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-[13.5px] flex items-center gap-1.5">{item.name}{item.prime && <span className="badge badge-info">Prime</span>}</div>
                  <PriceTag item={item} />
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeFromCart(user.id, item.id)}><Minus size={13} /> Remove</button>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-4 py-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[13px] font-bold"><span className="text-muted">Gold total</span><span className="inline-flex items-center gap-1.5"><Coins size={14} className="text-gold" /> {goldTotal}</span></div>
            <div className="flex items-center justify-between text-[13px] font-bold"><span className="text-muted">Diamonds total</span><span className="inline-flex items-center gap-1.5"><Gem size={14} className="text-info" /> {diamondTotal}</span></div>
            {!canAfford && (
              <div className="rounded-xl bg-surface2 border border-line px-3.5 py-2.5 text-[12.5px] text-muted leading-relaxed">
                {wallet.gold < goldTotal && <>You need <b className="text-ink">{goldTotal - wallet.gold} more gold</b>. Complete daily missions to earn gold. </>}
                {wallet.diamonds < diamondTotal && <>You need <b className="text-ink">{diamondTotal - wallet.diamonds} more diamonds</b>. Diamond top-ups are not open yet.</>}
              </div>
            )}
            <button type="button" className="btn btn-primary btn-lg" onClick={checkout} disabled={!canAfford}><ShoppingCart size={16} /> Checkout</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Events & missions ------------------------------ */

export function EventsPage() {
  const { user, isGuest } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);
  if (!user) return null;

  const wallet = getWallet(db, user.id);
  const today = todayKey();
  const tournaments = db.tournaments.filter((t) => t.status !== 'completed').sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  function claim(missionId: string, title: string) {
    setNotice(null);
    setError(null);
    if (isGuest) {
      navigate('/sign-in');
      return;
    }
    const res = claimMission(user!.id, missionId);
    if (!res.ok) {
      setError(res.error ?? 'Could not claim the reward.');
      return;
    }
    setNotice(`${title} complete. +${res.reward} gold added to your wallet.`);
  }

  return (
    <div className="page max-w-[920px]">
      <PageHeader eyebrow="Calendar" title="Events and missions." subtitle="Finish real missions to earn gold. Gold buys boards and profile icons in the Shop. Claiming rewards needs a signed-in account." actions={
        <div className="flex items-center gap-2">
          <span className="chip"><Coins size={14} className="text-gold" /> {wallet.gold} gold</span>
          <span className="chip"><Gem size={14} className="text-info" /> {wallet.diamonds} diamonds</span>
          <Link to="/shop" className="btn btn-primary"><Sparkles size={15} /> Shop</Link>
        </div>
      } />

      {isGuest && (
        <div className="rounded-xl border border-line bg-surface2 px-4 py-3 text-[13px] text-inksoft flex flex-wrap items-center gap-3">
          <span className="flex-1 min-w-[200px]">You are playing as a guest. Create an account or sign in to claim mission rewards and play online games.</span>
          <Link to="/sign-in" className="btn btn-primary btn-sm">Sign in</Link>
        </div>
      )}
      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink animate-fade-up">{notice}</div>}
      {error && <div className="rounded-xl border border-danger/40 bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-4 py-2.5 text-[13px] font-semibold text-danger animate-fade-up">{error}</div>}

      <section>
        <div className="flex items-end justify-between gap-3 mb-2.5">
          <div>
            <h2 className="text-[16px] font-extrabold tracking-tight">Daily missions</h2>
            <div className="text-[12px] text-muted">Reset every day (UTC). Today is {today}.</div>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {DAILY_MISSIONS.map((m) => {
            const progress = missionProgress(db, user.id, m);
            const claimed = missionClaimedToday(wallet, m.id);
            const done = progress >= m.target;
            return (
              <article key={m.id} className="card card-pad flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-[14px]">{m.title}</h3>
                    <p className="text-[12px] text-muted mt-0.5">{m.detail}</p>
                  </div>
                  <span className="badge badge-gold flex-none"><Coins size={11} /> +{m.reward}</span>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-muted mb-1"><span>Progress</span><span>{Math.min(progress, m.target)} / {m.target}</span></div>
                  <ProgressBar value={(Math.min(progress, m.target) / m.target) * 100} color={done ? 'var(--gold)' : undefined} />
                </div>
                {claimed ? (
                  <span className="badge badge-brand self-start"><Check size={11} /> Claimed today</span>
                ) : isGuest ? (
                  <Link to="/sign-in" className="btn btn-secondary btn-sm self-start"><UserRound size={13} /> Sign in to claim</Link>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm self-start" onClick={() => claim(m.id, m.title)} disabled={!done}>
                    {done ? `Claim +${m.reward} gold` : 'Not complete yet'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-[16px] font-extrabold tracking-tight mb-2.5">Events</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <Link to="/puzzles?daily=1" className="card card-pad flex items-center gap-3.5 hover:border-linestrong transition-colors">
            <span className="w-10 h-10 rounded-xl bg-brandsoft text-brandink grid place-items-center flex-none"><CalendarDays size={18} /></span>
            <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px]">Daily puzzle</div><div className="text-[12px] text-muted">One new rated puzzle every day.</div></div>
          </Link>
          <Link to="/puzzles/rush" className="card card-pad flex items-center gap-3.5 hover:border-linestrong transition-colors">
            <span className="w-10 h-10 rounded-xl bg-surface2 text-inksoft grid place-items-center flex-none"><Swords size={18} /></span>
            <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px]">Puzzle Rush</div><div className="text-[12px] text-muted">Solve as many puzzles as you can in a row.</div></div>
          </Link>
          <Link to="/puzzles/streak" className="card card-pad flex items-center gap-3.5 hover:border-linestrong transition-colors">
            <span className="w-10 h-10 rounded-xl bg-surface2 text-inksoft grid place-items-center flex-none"><Sparkles size={18} /></span>
            <div className="min-w-0 flex-1"><div className="font-extrabold text-[13.5px]">Puzzle Streak</div><div className="text-[12px] text-muted">Keep your streak alive. One wrong move ends the run.</div></div>
          </Link>
          {tournaments.map((t) => (
            <Link key={t.id} to={`/tournaments/${t.id}`} className="card card-pad flex items-center gap-3.5 hover:border-linestrong transition-colors">
              <span className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--gold)_16%,transparent)] text-gold grid place-items-center flex-none"><Trophy size={18} /></span>
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-[13.5px] truncate">{t.name}</div>
                <div className="text-[12px] text-muted truncate">{t.format} · starts {formatDate(t.startsAt)} · {t.status}</div>
              </div>
            </Link>
          ))}
        </div>
        {tournaments.length === 0 && (
          <p className="text-[12.5px] text-muted mt-2.5">No tournaments are scheduled right now. <Link to="/tournaments" className="link">Create one</Link> for your club or friends.</p>
        )}
      </section>
    </div>
  );
}
