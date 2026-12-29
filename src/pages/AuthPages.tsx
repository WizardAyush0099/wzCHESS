import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { SignIn, SignUp } from '@clerk/clerk-react';
import {
  ArrowRight, BarChart3, Bot, Check, ChevronLeft, Copy, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Sparkles, Swords, Target, User, UserPlus, Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { BASE_URL } from '../lib/assets';
import { isEmail, sanitizeUsername } from '../lib/chess';
import { AVATAR_COLORS } from '../lib/themes';
import { Avatar, Field, Notice, Toggle } from '../components/ui';
import ChessBoard from '../components/Board';
import { BrandMark } from '../components/Layout';
import { updateProfileData } from '../lib/services';

const COUNTRIES = ['', 'India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Spain', 'Italy', 'Netherlands', 'Poland', 'Ukraine', 'Russia', 'Brazil', 'Argentina', 'Mexico', 'Nigeria', 'Kenya', 'South Africa', 'Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Pakistan', 'Bangladesh', 'Sri Lanka', 'Nepal', 'China', 'Japan', 'South Korea', 'Indonesia', 'Philippines', 'Vietnam', 'Turkey', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Ireland', 'Portugal', 'Greece', 'Romania', 'Czechia', 'Hungary', 'Other'];

const HERO_FEN = '4r1k1/5ppp/n1R2b2/1B3P2/2Q2p1P/pP2qP2/P1P5/1K5R w - - 0 98';

export function LandingPage() {
  const features = [
    { icon: Swords, title: 'Play real chess', text: 'Play the computer, six Bot Arena personalities, local friends, or private rooms. Full clocks, premoves, hints and takebacks.' },
    { icon: Sparkles, title: 'Unlimited free Game Review', text: 'Every move classified from Brilliant to Blunder, with plain-language explanations, accuracy, eval graph and critical moments.' },
    { icon: Zap, title: 'Real Stockfish analysis', text: 'Stockfish 19 Lite runs in a Web Worker. Multi-line analysis, arrows, variations, position editor, FEN and PGN import/export.' },
    { icon: Target, title: 'Puzzles that adapt to you', text: '253 verified Lichess puzzles across 15 motifs, Puzzle Rush, Puzzle Streak and practice built from your own mistakes.' },
    { icon: Bot, title: 'Coaches and lessons', text: 'Six specialist coaches, 15 interactive lessons, opening explorer and trainer, and a tablebase-checked endgame trainer.' },
    { icon: BarChart3, title: 'Your improvement, measured', text: 'Ratings, accuracy trends, opening records, blunder rate, achievements and a personal report built only from your real games.' },
  ];
  return (
    <div className="min-h-screen bg-app text-ink overflow-x-hidden">
      <header className="sticky top-0 z-40 border-b border-line bg-app/85 backdrop-blur">
        <div className="max-w-[1160px] mx-auto px-5 h-[64px] flex items-center justify-between">
          <BrandMark />
          <div className="flex items-center gap-2">
            <Link to="/sign-in" className="btn btn-ghost">Sign in</Link>
            <Link to="/sign-up" className="btn btn-primary btn-sm sm:!h-10 sm:!px-4">Start free <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative">
          <div className="absolute inset-0 pointer-events-none opacity-[0.55]" style={{ background: 'radial-gradient(650px 380px at 78% 8%, color-mix(in srgb, var(--brand) 18%, transparent), transparent 70%)' }} />
          <div className="relative max-w-[1160px] mx-auto px-5 pt-12 sm:pt-20 pb-14 grid lg:grid-cols-[1.05fr_.95fr] gap-10 lg:gap-14 items-center">
            <div>
              <span className="badge badge-brand mb-5 !h-7 !px-3"><span className="w-1.5 h-1.5 rounded-full bg-brand" /> Free game review. Free engine analysis. No paywall.</span>
              <h1 className="font-display font-semibold tracking-[-0.035em] leading-[0.98]" style={{ fontSize: 'clamp(2.7rem, 6vw, 4.6rem)' }}>
                Play chess.<br /><em className="text-brand not-italic sm:italic">Understand</em> every move.
              </h1>
              <p className="mt-5 text-[15.5px] sm:text-[17px] text-inksoft leading-relaxed max-w-[54ch]">
                wzChess is a complete chess workspace: play real games, review every move with Stockfish, collect your brilliant ideas, fix your mistakes, and train with coaches and puzzles that use your own games.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/sign-up" className="btn btn-primary btn-lg">Start playing free <ArrowRight size={17} /></Link>
                <Link to="/sign-in" className="btn btn-secondary btn-lg">I have an account</Link>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-brand" /> No credit card</span>
                <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-brand" /> Rated games from 800 Elo</span>
                <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-brand" /> Your data stays yours</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[480px]">
              <div className="card p-3.5 sm:p-4 rotate-[0.6deg] shadow-2xl" style={{ boxShadow: 'var(--shadow-lg)' }}>
                <div className="flex items-center justify-between px-1 pb-3">
                  <div>
                    <div className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Game Review · Move 49</div>
                    <div className="text-[14px] font-extrabold mt-0.5">White to move · finds Bxa6!</div>
                  </div>
                  <span className="badge badge-gold">Brilliant !!</span>
                </div>
                <ChessBoard fen={HERO_FEN} orientation="white" arrows={[{ from: 'b5', to: 'a6', color: '#e0a526' }]} showCoordinates pieceSet="cburnett" boardTheme="wz-green" className="!rounded-xl" />
                <div className="mt-3 rounded-xl bg-surface2 border border-line px-3.5 py-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11.5px] font-extrabold">Engine evaluation</span>
                    <span className="font-mono text-[12px] font-bold text-brand">+4.1 · White better</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface3 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: '82%' }} /></div>
                  <p className="text-[12px] text-muted mt-2 leading-relaxed">Bxa6! removes the defender of c7 and keeps the rook on c6 immune. The engine’s top choice — and a sound sacrifice of the bishop.</p>
                </div>
              </div>
              <div className="absolute -left-3 sm:-left-7 bottom-16 card px-3.5 py-2.5 hidden sm:flex items-center gap-2.5 -rotate-[2.5deg]" style={{ boxShadow: 'var(--shadow-md)' }}>
                <span className="w-8 h-8 rounded-xl bg-brandsoft text-brandink grid place-items-center"><Sparkles size={16} /></span>
                <div><div className="text-[11px] font-extrabold">Saved to highlights</div><div className="text-[10.5px] text-muted">Brilliant moves · free forever</div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-[1160px] mx-auto px-5 py-10 sm:py-14">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => (
              <div key={f.title} className="card card-pad card-hover">
                <span className="w-10 h-10 rounded-xl bg-brandsoft text-brandink grid place-items-center mb-4"><f.icon size={19} /></span>
                <h3 className="text-[16px] font-extrabold tracking-tight">{f.title}</h3>
                <p className="text-[13.5px] text-muted leading-relaxed mt-2">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="max-w-[1160px] mx-auto px-5 pb-16">
          <div className="card overflow-hidden grid lg:grid-cols-[1.1fr_.9fr]">
            <div className="p-7 sm:p-10">
              <div className="section-title mb-3">The wzChess promise</div>
              <h2 className="font-display font-semibold tracking-tight leading-[1.05]" style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.8rem)' }}>Everything you need to improve is free. Always.</h2>
              <p className="text-[14px] text-inksoft leading-relaxed mt-4 max-w-[52ch]">
                No locked game reviews. No “premium” engine lines. No limits on saved brilliant moves or mistakes. We believe every player deserves serious tools to get better.
              </p>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mt-6 text-[13px]">
                {['Online & computer chess', 'Full Game Review', 'Engine analysis & classifications', 'Brilliant moves & mistakes', 'Statistics & improvement reports', 'FEN / PGN import and export'].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2"><Check size={15} className="text-brand flex-none" /> {item}</span>
                ))}
              </div>
              <Link to="/sign-up" className="btn btn-primary btn-lg mt-7">Create your free account <ArrowRight size={16} /></Link>
            </div>
            <div className="bg-surface2 border-t lg:border-t-0 lg:border-l border-line p-7 sm:p-9 flex flex-col justify-center">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-brand text-white grid place-items-center"><ShieldCheck size={20} /></div>
                <div><div className="font-extrabold text-[14px]">Built honestly for this preview</div><div className="text-[12px] text-muted">What works today, and what needs keys</div></div>
              </div>
              <div className="space-y-3.5 text-[13px] leading-relaxed">
                <div><span className="font-extrabold text-brandink">Works now:</span> <span className="text-inksoft">local accounts, chess vs engine and bots, local two-player, private-room play between two tabs on this browser, Stockfish analysis/review, puzzles, lessons, coaches, openings, endgames and all stats.</span></div>
                <div><span className="font-extrabold">Needs credentials:</span> <span className="text-inksoft">Clerk sign-in and cloud sync with Supabase. The database schema, identity mapping and RLS policies are included in <code className="font-mono text-[12px]">supabase/schema.sql</code>.</span></div>
                <div><span className="font-extrabold">Not switched on:</span> <span className="text-inksoft">internet matchmaking, real-time server clocks and rated online games. Those pages say so plainly instead of faking opponents.</span></div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-[1160px] mx-auto px-5 py-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-muted">
          <BrandMark />
          <span>Play. Learn. Improve. · Puzzle data © Lichess (CC0) · Engine: Stockfish 19 (GPLv3)</span>
        </div>
      </footer>
    </div>
  );
}

function AuthShell({ children, title, subtitle, footer }: { children: ReactNode; title: string; subtitle: string; footer?: ReactNode }) {
  return (
    <div className="min-h-screen bg-app">
      <header className="h-14 border-b border-line bg-surface flex items-center px-4 sm:px-6">
        <BrandMark />
      </header>
      <main className="mx-auto w-full max-w-[420px] px-4 py-8 sm:py-12">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted hover:text-ink mb-6"><ChevronLeft size={15} /> Back to app</Link>
        <h1 className="text-[26px] font-extrabold tracking-tight leading-tight">{title}</h1>
        <p className="text-[13.5px] text-muted mt-2 mb-6">{subtitle}</p>
        <div className="card card-pad">
          {children}
        </div>
        {footer && <div className="mt-5 text-center text-[13px] text-muted">{footer}</div>}
      </main>
    </div>
  );
}

function LocalModeNotice() {
  return (
    <Notice tone="neutral" icon={<Lock size={15} />}>
      <strong>Local preview mode.</strong> Clerk is not configured, so this account is stored on this device only. Add <code className="font-mono text-[11.5px]">VITE_CLERK_PUBLISHABLE_KEY</code> to switch to secure Clerk authentication.
    </Notice>
  );
}

function PasswordInput({ value, onChange, placeholder = '••••••••', autoComplete = 'current-password', id }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} className="input !pr-11" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required minLength={8} />
      <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 btn btn-ghost btn-icon btn-sm" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
    </div>
  );
}

export function SignInPage() {
  const { mode, status, user, isGuest, signInLocal } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (!isGuest && status !== 'loading' && user) return <Navigate to={user.onboardingComplete ? '/dashboard' : '/onboarding'} replace />;

  if (mode === 'clerk') {
    return (
      <AuthShell title="Welcome back." subtitle="Sign in securely with Clerk to continue your chess improvement." footer={<>New to wzChess? <Link to="/sign-up" className="link">Create an account</Link></>}>
        <div className="flex justify-center"><SignIn fallbackRedirectUrl={BASE_URL} signUpUrl={`${BASE_URL}sign-up`} /></div>
      </AuthShell>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await signInLocal(identifier, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not sign in.');
      return;
    }
    navigate(from, { replace: true });
  }

  return (
    <AuthShell title="Welcome back." subtitle="Sign in to continue your games, reviews and training." footer={<>New to wzChess? <Link to="/sign-up" className="link">Create a free account</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <LocalModeNotice />
        {error && <Notice tone="warn">{error}</Notice>}
        <Field label="Email or username">
          <div className="relative"><User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input !pl-10" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or username" autoComplete="username" required /></div>
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={setPassword} />
        </Field>
        <div className="flex justify-end -mt-1"><Link to="/forgot-password" className="text-[12.5px] font-bold text-muted hover:text-ink">Forgot password?</Link></div>
        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} {!busy && <ArrowRight size={16} />}</button>
      </form>
    </AuthShell>
  );
}

export function SignUpPage() {
  const { mode, status, user, isGuest, signUpLocal } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isGuest && status !== 'loading' && user && !recoveryCode) return <Navigate to={user.onboardingComplete ? '/dashboard' : '/onboarding'} replace />;

  if (mode === 'clerk') {
    return (
      <AuthShell title="Create your account." subtitle="One free account for games, unlimited reviews, puzzles, coaching and stats." footer={<>Already have an account? <Link to="/sign-in" className="link">Sign in</Link></>}>
        <div className="flex justify-center"><SignUp fallbackRedirectUrl={`${BASE_URL}onboarding`} signInUrl={`${BASE_URL}sign-in`} /></div>
      </AuthShell>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = sanitizeUsername(username.trim());
    if (!isEmail(cleanEmail)) return setError('Enter a valid email address.');
    if (cleanUsername.length < 3) return setError('Username must be at least 3 characters (letters, numbers, underscore).');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    if (!agree) return setError('Please confirm that you understand how this preview stores your account.');
    setBusy(true);
    const res = await signUpLocal({ email: cleanEmail, username: cleanUsername, password });
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Could not create the account.');
    setRecoveryCode(res.recoveryCode ?? null);
  }

  if (recoveryCode) {
    return (
      <AuthShell title="Save your recovery code." subtitle="This code is the only way to reset your password in local preview mode. It is shown once.">
        <div className="card card-pad">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-10 h-10 rounded-xl bg-brandsoft text-brandink grid place-items-center"><KeyRound size={19} /></span>
            <div><div className="font-extrabold">Account created</div><div className="text-[12px] text-muted">Write this code down or store it safely.</div></div>
          </div>
          <div className="rounded-xl border border-dashed border-linestrong bg-surface2 px-4 py-4 font-mono text-[20px] font-bold tracking-[0.08em] text-center select-all">{recoveryCode}</div>
          <button type="button" className="btn btn-secondary w-full mt-3" onClick={() => { navigator.clipboard?.writeText(recoveryCode).catch(() => undefined); setCopied(true); }}>{copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy recovery code</>}</button>
          <button type="button" className="btn btn-primary btn-lg w-full mt-4" onClick={() => navigate('/onboarding', { replace: true })}>Continue to onboarding <ArrowRight size={16} /></button>
          <p className="text-[11.5px] text-muted mt-3 leading-relaxed">When Clerk is connected, password recovery is handled securely by Clerk instead.</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account." subtitle="Free forever for playing, unlimited game review, puzzles, coaching and statistics." footer={<>Already have an account? <Link to="/sign-in" className="link">Sign in</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <LocalModeNotice />
        {error && <Notice tone="warn">{error}</Notice>}
        <Field label="Email">
          <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input type="email" className="input !pl-10" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></div>
        </Field>
        <Field label="Username" hint="3–20 characters. Letters, numbers and underscore. Must be unique.">
          <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted text-[14px]">@</span><input className="input !pl-8" value={username} onChange={(e) => setUsername(sanitizeUsername(e.target.value))} placeholder="yourname" autoComplete="username" required /></div>
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Password"><PasswordInput value={password} onChange={setPassword} autoComplete="new-password" /></Field>
          <Field label="Confirm password"><PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" /></Field>
        </div>
        <label className="flex items-start gap-2.5 text-[12.5px] text-muted leading-relaxed cursor-pointer">
          <input type="checkbox" className="mt-0.5 accent-[var(--brand)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I understand that this local preview stores my account on this device. No data is sent to a server.</span>
        </label>
        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create free account'} {!busy && <ArrowRight size={16} />}</button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { mode, recoverLocal } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (mode === 'clerk') {
    return (
      <AuthShell title="Reset your password." subtitle="Clerk handles account recovery securely. Use the Forgot password link on the sign-in panel." footer={<Link to="/sign-in" className="link">Back to sign in</Link>}>
        <div className="flex justify-center"><SignIn fallbackRedirectUrl={BASE_URL} signUpUrl={`${BASE_URL}sign-up`} /></div>
      </AuthShell>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('New password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    const res = await recoverLocal(identifier, code, password);
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Recovery failed.');
    setDone(true);
  }

  return (
    <AuthShell title="Reset your password." subtitle="Use the WZ-XXXX-XXXX recovery code you received when you created your local account." footer={<Link to="/sign-in" className="link">Back to sign in</Link>}>
      {done ? (
        <div className="card card-pad text-center">
          <span className="w-12 h-12 mx-auto rounded-2xl bg-brandsoft text-brandink grid place-items-center mb-3"><Check size={22} /></span>
          <h2 className="text-[18px] font-extrabold">Password updated</h2>
          <p className="text-[13.5px] text-muted mt-1.5">You can now sign in with your new password.</p>
          <Link to="/sign-in" className="btn btn-primary w-full mt-5">Go to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <LocalModeNotice />
          {error && <Notice tone="warn">{error}</Notice>}
          <Field label="Email or username"><input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or username" required /></Field>
          <Field label="Recovery code" hint="Format: WZ-XXXX-XXXX (case-insensitive)."><input className="input font-mono uppercase tracking-wider" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WZ-XXXX-XXXX" required /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="New password"><PasswordInput value={password} onChange={setPassword} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" /></Field>
          </div>
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? 'Updating…' : 'Reset password'}</button>
        </form>
      )}
    </AuthShell>
  );
}

const EXPERIENCE = [
  { id: 'new', title: 'New to chess', text: 'I am learning the pieces and basic rules.' },
  { id: 'casual', title: 'Casual player', text: 'I play for fun and want to improve.' },
  { id: 'club', title: 'Club player', text: 'I play regularly and know tactics and openings.' },
  { id: 'advanced', title: 'Advanced', text: 'I study seriously and play tournaments.' },
] as const;
const STYLES = [
  { id: 'balanced', title: 'Balanced', text: 'Solid moves, take chances when they appear.' },
  { id: 'aggressive', title: 'Aggressive', text: 'Attack the king and sacrifice for the initiative.' },
  { id: 'positional', title: 'Positional', text: 'Build slowly, improve pieces, squeeze.' },
  { id: 'tactical', title: 'Tactical', text: 'Look for forcing lines and combinations.' },
] as const;

export function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [experience, setExperience] = useState(user?.experience ?? 'new');
  const [style, setStyle] = useState(user?.playingStyle ?? 'balanced');
  const [color, setColor] = useState(user?.avatarColor ?? AVATAR_COLORS[0]);
  const [bio, setBio] = useState(user?.bio ?? '');
  const [isPublic, setIsPublic] = useState(user?.isPublic ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    if (displayName.trim().length < 2) return setError('Display name must be at least 2 characters.');
    setBusy(true);
    const res = updateProfileData(user.id, {
      displayName: displayName.trim(), username: username.trim().toLowerCase(), country, experience, playingStyle: style,
      avatarColor: color, bio: bio.trim().slice(0, 240), isPublic, onboardingComplete: true,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Could not save your profile.');
    navigate('/dashboard', { replace: true });
  }

  return (
    <div className="min-h-screen bg-app">
      <header className="border-b border-line bg-app/85 backdrop-blur sticky top-0 z-20"><div className="max-w-[1080px] mx-auto px-5 h-[64px] flex items-center justify-between"><BrandMark /><span className="text-[12px] font-bold text-muted">Profile setup</span></div></header>
      <main className="max-w-[1080px] mx-auto px-5 py-8 sm:py-12">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-7 items-start">
          <form onSubmit={submit} className="card card-pad flex flex-col gap-6">
            <div>
              <div className="section-title mb-2">Welcome to wzChess</div>
              <h1 className="page-title">Set up your player profile.</h1>
              <p className="page-sub">This helps us personalise lessons and your improvement report. You can change everything later in Settings.</p>
            </div>
            {error && <Notice tone="warn">{error}</Notice>}
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Display name"><input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} required /></Field>
              <Field label="Username" hint="Unique. 3–20 lowercase letters, numbers or underscore."><div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">@</span><input className="input !pl-8" value={username} onChange={(e) => setUsername(sanitizeUsername(e.target.value))} required /></div></Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Country"><select className="select" value={country} onChange={(e) => setCountry(e.target.value)}>{COUNTRIES.map((c) => <option key={c} value={c}>{c || 'Prefer not to say'}</option>)}</select></Field>
              <Field label="Avatar colour"><div className="flex flex-wrap gap-2 pt-1.5">{AVATAR_COLORS.map((c) => <button key={c} type="button" onClick={() => setColor(c)} className={`w-8 h-8 rounded-full border-2 transition-transform ${color === c ? 'scale-110 border-ink' : 'border-transparent'}`} style={{ background: c }} aria-label={`Choose avatar colour ${c}`} />)}</div></Field>
            </div>
            <div>
              <div className="label">Chess experience</div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {EXPERIENCE.map((o) => (
                  <button key={o.id} type="button" onClick={() => setExperience(o.id)} className={`text-left rounded-2xl border p-3.5 transition-all ${experience === o.id ? 'border-brand bg-brandsoft' : 'border-line bg-surface hover:border-linestrong'}`}>
                    <div className="flex items-center justify-between"><span className="font-extrabold text-[13.5px]">{o.title}</span>{experience === o.id && <Check size={15} className="text-brand" />}</div>
                    <div className="text-[12px] text-muted mt-1 leading-snug">{o.text}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="label">Preferred playing style</div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {STYLES.map((o) => (
                  <button key={o.id} type="button" onClick={() => setStyle(o.id)} className={`text-left rounded-2xl border p-3.5 transition-all ${style === o.id ? 'border-brand bg-brandsoft' : 'border-line bg-surface hover:border-linestrong'}`}>
                    <div className="flex items-center justify-between"><span className="font-extrabold text-[13.5px]">{o.title}</span>{style === o.id && <Check size={15} className="text-brand" />}</div>
                    <div className="text-[12px] text-muted mt-1 leading-snug">{o.text}</div>
                  </button>
                ))}
              </div>
            </div>
            <Field label="Short bio (optional)"><textarea className="textarea" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={240} placeholder="A line about your chess journey…" /></Field>
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface2 px-4 py-3.5">
              <div><div className="font-extrabold text-[13.5px]">Public profile</div><div className="text-[12px] text-muted mt-0.5">When on, other players can see your username, ratings, bio and public highlights. Turn off to keep your profile private.</div></div>
              <Toggle checked={isPublic} onChange={setIsPublic} label="Public profile" />
            </div>
            <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto sm:self-start" disabled={busy}>{busy ? 'Saving…' : 'Finish setup and enter wzChess'} <ArrowRight size={16} /></button>
          </form>

          <aside className="card card-pad lg:sticky lg:top-24">
            <div className="section-title mb-4">Profile preview</div>
            <div className="flex items-center gap-3.5">
              <Avatar name={displayName || username || 'Player'} color={color} size={64} />
              <div className="min-w-0"><div className="font-extrabold text-[17px] truncate">{displayName || 'Your name'}</div><div className="text-[12.5px] text-muted">@{username || 'username'} · {country || 'Earth'}</div></div>
            </div>
            <p className="text-[13px] text-inksoft leading-relaxed mt-4 min-h-[40px]">{bio || 'Your bio will appear here.'}</p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="badge badge-brand">{EXPERIENCE.find((x) => x.id === experience)?.title}</span>
              <span className="badge">{STYLES.find((x) => x.id === style)?.title}</span>
              <span className="badge">{isPublic ? 'Public' : 'Private'}</span>
            </div>
            <div className="divider my-4" />
            <div className="text-[12px] text-muted leading-relaxed">After setup you can start a game immediately. Every completed standard game is saved and can be reviewed for free.</div>
          </aside>
        </div>
      </main>
    </div>
  );
}
