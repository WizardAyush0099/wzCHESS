import { useId } from 'react';
import { winPercentFromCp } from '../lib/chess';

export interface ChartPoint {
  label: string;
  value: number;
}

export function LineChart({ data, color = 'var(--brand)', height = 190, valueFormatter = (v: number) => `${v}`, emptyText = 'Not enough data yet', yMin, yMax }: {
  data: ChartPoint[];
  color?: string;
  height?: number;
  valueFormatter?: (v: number) => string;
  emptyText?: string;
  yMin?: number;
  yMax?: number;
}) {
  const gid = useId().replace(/:/g, '');
  const valid = data.filter((d) => Number.isFinite(d.value));
  if (valid.length < 2) {
    return <div className="h-[160px] grid place-items-center text-[13px] text-muted rounded-xl bg-surface2 border border-dashed border-line">{emptyText}</div>;
  }
  const W = 600;
  const H = height;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const values = valid.map((d) => d.value);
  const lo = yMin ?? Math.min(...values);
  const hi = yMax ?? Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) => padL + (i / (valid.length - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - lo) / span) * (H - padT - padB);
  const line = valid.map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(' ');
  const area = `${line} L ${x(valid.length - 1).toFixed(1)} ${H - padB} L ${x(0).toFixed(1)} ${H - padB} Z`;
  const ticks = [hi, lo + span * 0.5, lo];
  const labelIdx = [0, Math.floor((valid.length - 1) / 2), valid.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" strokeDasharray={i === 1 ? '3 4' : undefined} />
          <text x={padL - 8} y={y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--muted)">{valueFormatter(Math.round(t))}</text>
        </g>
      ))}
      <path d={area} fill={`url(#fill-${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {valid.length <= 24 && valid.map((d, i) => (
        <circle key={i} cx={x(i)} cy={y(d.value)} r="3.2" fill="var(--surface)" stroke={color} strokeWidth="2" />
      ))}
      {labelIdx.map((i) => (
        <text key={i} x={x(i)} y={H - 7} textAnchor={i === 0 ? 'start' : i === valid.length - 1 ? 'end' : 'middle'} fontSize="10.5" fill="var(--muted)">{valid[i].label}</text>
      ))}
    </svg>
  );
}

export function EvalGraph({ data, height = 180, className = '' }: { data: { ply: number; eval: number }[]; height?: number; className?: string }) {
  const gid = useId().replace(/:/g, '');
  if (data.length < 2) return null;
  const W = 600;
  const H = height;
  const pad = 8;
  const maxPly = Math.max(...data.map((d) => d.ply), 1);
  const px = (ply: number) => pad + (ply / maxPly) * (W - pad * 2);
  const py = (ev: number) => {
    // White advantage is up. Clamp for readability.
    const pct = ev >= 1500 ? 100 : ev <= -1500 ? 0 : Math.max(2, Math.min(98, winPercentFromCp(ev)));
    return pad + (1 - pct / 100) * (H - pad * 2);
  };
  const pts = data.map((d) => `${px(d.ply).toFixed(1)},${py(d.eval).toFixed(1)}`).join(' ');
  const area = `M ${pad},${H / 2} L ${data.map((d) => `${px(d.ply).toFixed(1)},${py(d.eval).toFixed(1)}`).join(' L ')} L ${W - pad},${H / 2} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`w-full h-auto block rounded-xl ${className}`} role="img" aria-label="Evaluation graph: white advantage above the centre line, black below">
      <defs>
        <linearGradient id={`evalfill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e9ece6" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#9aa59d" stopOpacity="0.35" />
          <stop offset="52%" stopColor="#1b2420" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#161c19" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={H} rx="12" fill="#5d675f" opacity="0.35" />
      <rect x="0" y="0" width={W} height={H / 2} rx="12" fill="#e9ece6" opacity="0.1" />
      <path d={area} fill={`url(#evalfill-${gid})`} />
      <line x1={pad} x2={W - pad} y1={H / 2} y2={H / 2} stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
      <polyline points={pts} fill="none" stroke="#f5d36b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AccuracyRing({ value, label, color = 'var(--brand)', size = 108 }: { value: number | null; label: string; color?: string; size?: number }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} className="transition-all duration-700" />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="display-num font-semibold" style={{ fontSize: size * 0.27 }}>{value === null ? '—' : value.toFixed(1)}</span>
        </div>
      </div>
      <span className="text-[12px] font-bold text-muted">{label}</span>
    </div>
  );
}

export function MiniBarChart({ data }: { data: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2 h-32">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <div className="text-[11px] font-bold text-muted">{d.value}</div>
          <div className="w-full rounded-t-lg transition-all duration-500" style={{ height: `${Math.max(3, (d.value / max) * 82)}px`, background: d.color ?? 'var(--brand)', opacity: d.value === 0 ? 0.22 : 1 }} />
          <div className="text-[10.5px] text-muted truncate w-full text-center">{d.label}</div>
        </div>
      ))}
    </div>
  );
}
