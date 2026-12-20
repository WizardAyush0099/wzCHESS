import { useEffect, type ReactNode } from 'react';
import { X, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { initials } from '../lib/chess';

export function Avatar({ name, src, color, glyph, size = 36, className = '' }: { name: string; src?: string | null; color?: string; glyph?: string | null; size?: number; className?: string }) {
  if (src) {
    return <img src={src} alt={name} className={`avatar ${className}`} style={{ width: size, height: size, objectFit: 'cover' }} />;
  }
  return (
    <span className={`avatar-fallback avatar ${className}`} style={{ width: size, height: size, fontSize: glyph ? Math.max(13, size * 0.5) : Math.max(11, size * 0.36), background: color ? `${color}22` : undefined, color: color ?? undefined, borderColor: color ? `${color}55` : undefined }} aria-hidden="true">
      {glyph || initials(name)}
    </span>
  );
}

/** Half-white, half-black king mark used on the home top bar. */
export function KingLogo({ size = 30 }: { size?: number }) {
  const shape = (
    <>
      <path d="M16 3v7M12.8 6.2h6.4" />
      <path d="M11.5 24c-1.2-5.2-.4-8.4 1.8-10.6L11 9.2l3.6 2L16 8l1.4 3.2 3.6-2-2.3 4.2c2.2 2.2 3 5.4 1.8 10.6z" />
      <path d="M9.5 24h13v3.2h-13zM8 27.2h16V30H8z" />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="flex-none">
      <g fill="#f5f5f5" stroke="#141414" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">{shape}</g>
      <g clipPath="url(#kinglogo-right)" fill="#141414" stroke="#f5f5f5" strokeWidth="0.9" strokeLinejoin="round" strokeLinecap="round">{shape}</g>
      <defs><clipPath id="kinglogo-right"><rect x="16" y="0" width="16" height="32" /></clipPath></defs>
    </svg>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="section-title mb-2">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-3">
      <div>
        <h2 className="text-[17px] font-extrabold tracking-tight">{title}</h2>
        {subtitle && <p className="text-[12.5px] text-muted mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  const width = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl';
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/60 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`animate-pop w-full ${width} bg-surface border border-line rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col`} role="dialog" aria-modal="true" aria-label={title ?? 'Dialog'}>
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-line">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close dialog"><X size={17} /></button>
        </div>
        <div className="px-5 sm:px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 sm:px-6 py-4 border-t border-line flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, className = '' }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`inline-flex p-1 rounded-xl bg-surface2 border border-line gap-1 overflow-x-auto no-scrollbar max-w-full ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`px-3 py-1.5 rounded-lg text-[12.5px] font-bold whitespace-nowrap transition-colors ${value === o.value ? 'bg-surface text-ink shadow-sm border border-line' : 'text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative w-11 h-6 rounded-full transition-colors flex-none border ${checked ? 'bg-brand border-brand' : 'bg-surface3 border-line'}`}>
      <span className={`absolute top-0.5 w-[18px] h-[18px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[21px]' : 'translate-x-0.5'}`} style={{ left: 0 }} />
    </button>
  );
}

export function Notice({ children, tone = 'info', icon, action }: { children: ReactNode; tone?: 'info' | 'success' | 'warn' | 'neutral'; icon?: ReactNode; action?: ReactNode }) {
  const styles: Record<string, string> = {
    info: 'bg-[color-mix(in_srgb,var(--info)_9%,transparent)] border-[color-mix(in_srgb,var(--info)_28%,transparent)] text-inksoft',
    success: 'bg-brandsoft border-[color-mix(in_srgb,var(--brand)_28%,transparent)] text-inksoft',
    warn: 'bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_32%,transparent)] text-inksoft',
    neutral: 'bg-surface2 border-line text-inksoft',
  };
  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-[13px] leading-relaxed ${styles[tone]}`}>
      {icon && <span className="mt-0.5 flex-none opacity-80">{icon}</span>}
      <div className="flex-1 min-w-0">{children}</div>
      {action && <div className="flex-none">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, icon, accent }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; accent?: string }) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-2">
        <div className="stat-label">{label}</div>
        {icon && <span className="w-8 h-8 rounded-xl grid place-items-center bg-surface2 text-muted flex-none" style={accent ? { background: `${accent}1c`, color: accent } : undefined}>{icon}</span>}
      </div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function EvalBar({ cp, mate, className = '' }: { cp: number | null; mate: number | null; className?: string }) {
  let pct: number;
  if (mate !== null) pct = mate > 0 ? 100 : 0;
  else pct = Math.max(4, Math.min(96, 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-800, Math.min(800, cp ?? 0)))) - 1)));
  const label = mate !== null ? `M${Math.abs(mate)}` : `${(cp ?? 0) >= 0 ? '+' : ''}${((cp ?? 0) / 100).toFixed(1)}`;
  return (
    <div className={`eval-bar ${className}`} title={`Engine evaluation: ${label} (White's perspective)`}>
      <div className="eval-bar-fill" style={{ height: `${pct}%` }} />
    </div>
  );
}

export const CLASS_META: Record<string, { label: string; short: string; color: string; bg: string; desc: string }> = {
  brilliant: { label: 'Brilliant', short: '!!', color: '#12a594', bg: 'rgba(18,165,148,.14)', desc: 'A sound sacrifice or forcing idea that the engine confirms as best.' },
  great: { label: 'Great', short: '!', color: '#2f7fd1', bg: 'rgba(47,127,209,.14)', desc: 'A strong move that changes the course of the game.' },
  best: { label: 'Best', short: '★', color: '#1f925d', bg: 'rgba(31,146,93,.14)', desc: 'Matches the engine’s top choice.' },
  excellent: { label: 'Excellent', short: '✓', color: '#4f8d65', bg: 'rgba(79,141,101,.12)', desc: 'Very close to the engine’s top choice.' },
  good: { label: 'Good', short: '·', color: '#76857c', bg: 'rgba(118,133,124,.12)', desc: 'A reasonable move, slightly below the best.' },
  book: { label: 'Book', short: '📖', color: '#8a7a5b', bg: 'rgba(138,122,91,.14)', desc: 'A known opening move.' },
  inaccuracy: { label: 'Inaccuracy', short: '?!', color: '#c4912f', bg: 'rgba(196,145,47,.15)', desc: 'A small loss of evaluation.' },
  mistake: { label: 'Mistake', short: '?', color: '#d77a2b', bg: 'rgba(215,122,43,.15)', desc: 'A clear error that gives up a meaningful advantage.' },
  blunder: { label: 'Blunder', short: '??', color: '#d14a45', bg: 'rgba(209,74,69,.15)', desc: 'A serious error that changes the result.' },
  'missed-win': { label: 'Missed win', short: '⌁', color: '#c0392b', bg: 'rgba(192,57,43,.15)', desc: 'A winning chance was available but slipped away.' },
  'only-move': { label: 'Only move', short: '!', color: '#2f7fd1', bg: 'rgba(47,127,209,.14)', desc: 'The only move that keeps the position.' },
  forced: { label: 'Forced', short: '→', color: '#76857c', bg: 'rgba(118,133,124,.12)', desc: 'The only legal move.' },
};

export function ClassBadge({ classification, size = 'md' }: { classification: string; size?: 'sm' | 'md' }) {
  const meta = CLASS_META[classification] ?? CLASS_META.good;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-extrabold whitespace-nowrap ${size === 'sm' ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'}`} style={{ color: meta.color, background: meta.bg }}>
      <span>{meta.short}</span>
      {meta.label}
    </span>
  );
}

export function ResultPill({ result }: { result: 'win' | 'loss' | 'draw' }) {
  const map = { win: ['Win', 'badge-brand'], loss: ['Loss', 'badge-danger'], draw: ['Draw', 'badge'] } as const;
  return <span className={`badge ${map[result][1]}`}>{map[result][0]}</span>;
}

export function ProgressBar({ value, color, className = '' }: { value: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 rounded-full bg-surface3 overflow-hidden ${className}`}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color ?? 'var(--brand)' }} />
    </div>
  );
}

export function TextLink({ to, children, className = '' }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={`link inline-flex items-center gap-1 text-[13px] ${className}`}>
      {children} <ArrowUpRight size={13} />
    </Link>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-muted">
      <span className="w-4 h-4 rounded-full border-2 border-line border-t-brand animate-spin" />
      {label}
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}
