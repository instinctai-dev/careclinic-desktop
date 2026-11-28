/** Two-series smooth area chart, laid out right-to-left (first label at the right, y-axis on the right). */
export interface AreaSeries { name: string; color: string; values: number[] }

const W = 480, H = 220, PAD = { l: 14, r: 38, t: 14, b: 30 };

function niceMax(v: number): number {
  if (v <= 5) return 5;
  const step = v <= 20 ? 5 : v <= 100 ? 20 : v <= 500 ? 100 : 500;
  return Math.ceil(v / step) * step;
}

function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

export function AreaChart({ labels, series }: { labels: string[]; series: AreaSeries[] }) {
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const n = labels.length;
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const x = (i: number) => W - PAD.r - (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const y = (v: number) => PAD.t + ih * (1 - v / max);
  const ticks = [0, 1, 2, 3, 4].map((k) => Math.round((max * k) / 4));
  const every = n > 14 ? Math.ceil(n / 10) : 1;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="إحصائيات العيادة">
      <defs>
        {series.map((s, i) => (
          <linearGradient key={i} id={`ag${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.color} stopOpacity="0.28" /><stop offset="100%" stopColor={s.color} stopOpacity="0.02" />
          </linearGradient>
        ))}
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="3 4" />
          <text x={W - PAD.r + 8} y={y(t) + 4} textAnchor="start">{t}</text>
        </g>
      ))}
      {labels.map((l, i) => (i % every === 0 ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{l}</text> : null))}
      {series.map((s, si) => {
        const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
        const line = smooth(pts);
        return (
          <g key={si}>
            {line && <path d={`${line} L${pts[pts.length - 1][0]},${y(0)} L${pts[0][0]},${y(0)} Z`} fill={`url(#ag${si})`} />}
            <path d={line} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" />
            {n <= 14 && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.4" fill="var(--surface)" stroke={s.color} strokeWidth="2" />)}
          </g>
        );
      })}
    </svg>
  );
}
