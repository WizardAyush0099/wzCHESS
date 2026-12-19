import type { TimeControl } from '../types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const HORDE_FEN = 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/4K3 w kq - 0 1';

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'unlimited', label: 'Unlimited', category: 'unlimited', initialSeconds: null, incrementSeconds: 0 },
  { id: '1+0', label: '1 + 0', category: 'bullet', initialSeconds: 60, incrementSeconds: 0 },
  { id: '2+1', label: '2 + 1', category: 'bullet', initialSeconds: 120, incrementSeconds: 1 },
  { id: '3+0', label: '3 + 0', category: 'blitz', initialSeconds: 180, incrementSeconds: 0 },
  { id: '3+2', label: '3 + 2', category: 'blitz', initialSeconds: 180, incrementSeconds: 2 },
  { id: '5+0', label: '5 + 0', category: 'blitz', initialSeconds: 300, incrementSeconds: 0 },
  { id: '5+3', label: '5 + 3', category: 'blitz', initialSeconds: 300, incrementSeconds: 3 },
  { id: '10+0', label: '10 + 0', category: 'rapid', initialSeconds: 600, incrementSeconds: 0 },
  { id: '10+5', label: '10 + 5', category: 'rapid', initialSeconds: 600, incrementSeconds: 5 },
  { id: '15+10', label: '15 + 10', category: 'rapid', initialSeconds: 900, incrementSeconds: 10 },
  { id: '30+0', label: '30 + 0', category: 'classical', initialSeconds: 1800, incrementSeconds: 0 },
];

export function getTimeControl(id: string): TimeControl {
  return TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS[3];
}

export function customTimeControl(minutes: number, incrementSeconds: number): TimeControl {
  const sec = Math.max(1, Math.round(minutes * 60));
  const category: TimeControl['category'] = sec < 180 ? 'bullet' : sec < 600 ? 'blitz' : sec < 1800 ? 'rapid' : 'classical';
  return {
    id: `custom-${sec}-${incrementSeconds}`,
    label: `${Math.round((sec / 60) * 10) / 10} + ${incrementSeconds}`,
    category,
    initialSeconds: sec,
    incrementSeconds,
  };
}

export function timeControlTitle(tc: TimeControl): string {
  if (tc.category === 'unlimited') return 'Unlimited';
  const name = tc.category.charAt(0).toUpperCase() + tc.category.slice(1);
  return `${tc.label} ${name}`;
}

export function formatClock(ms: number): string {
  if (!Number.isFinite(ms)) return '∞';
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.ceil(clamped / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  if (clamped < 20000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return '0s';
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function uid(prefix = ''): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${id}` : id;
}

export function roomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  if (!Number.isFinite(t)) return '';
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDate(iso: string, withTime = false): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Convert a UCI score (side-to-move perspective) to White's perspective. */
export function whiteScore(scoreCp: number | null, scoreMate: number | null, turn: 'w' | 'b'): { cp: number | null; mate: number | null } {
  const sign = turn === 'w' ? 1 : -1;
  return {
    cp: scoreCp === null ? null : scoreCp * sign,
    mate: scoreMate === null ? null : scoreMate * sign,
  };
}

/** Convert an evaluation to a clamped centipawn number for charts and display. */
export function evalCp(cp: number | null, mate: number | null): number {
  if (mate !== null) {
    const magnitude = Math.min(12, Math.abs(mate));
    return (mate >= 0 ? 1 : -1) * (1000 + magnitude * 100);
  }
  return Math.max(-1000, Math.min(1000, cp ?? 0));
}

/** White win expectancy from a White-perspective centipawn score. */
export function winPercentFromCp(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function evalToBarPercent(cp: number | null, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 100 : 0;
  return Math.max(3, Math.min(97, winPercentFromCp(evalCp(cp, mate))));
}

export function formatEval(cp: number | null, mate: number | null, perspective: 'white' | 'black' = 'white'): string {
  const sign = perspective === 'white' ? 1 : -1;
  if (mate !== null) {
    const m = mate * sign;
    return `${m > 0 ? '+' : '-'}M${Math.abs(m)}`;
  }
  const v = ((cp ?? 0) * sign) / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

export function evalLabel(cp: number | null, mate: number | null): string {
  if (mate !== null) {
    if (mate === 0) return 'Checkmate';
    return mate > 0 ? 'Forced mate for White' : 'Forced mate for Black';
  }
  const v = (cp ?? 0) / 100;
  if (Math.abs(v) < 0.4) return 'Equal position';
  return v > 0 ? `White is better by ${v.toFixed(1)}` : `Black is better by ${Math.abs(v).toFixed(1)}`;
}

export function fenWithTurn(fen: string, color: 'w' | 'b'): string {
  const parts = fen.split(' ');
  if (parts.length < 2) return fen;
  parts[1] = color;
  parts[3] = '-';
  return parts.join(' ');
}

export function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text: string) {
  const el = document.createElement('textarea');
  el.value = text;
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  try {
    document.execCommand('copy');
  } catch {
    // ignore
  }
  document.body.removeChild(el);
}

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function sanitizeUsername(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
}

export function nowIso(): string {
  return new Date().toISOString();
}
