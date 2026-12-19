'use client';
export default function LineChart({ data, fmt }: { data: { l: string; v: number }[]; fmt: (v: number) => string }) {
  const W = 420, H = 170, L = 48, R = 14, B = 26, T = 10, mx = Math.max(1, ...data.map((d) => d.v));
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, data.length - 1), y = (v: number) => H - B - (v / mx) * (H - B - T);
  const pts = data.map((d, i) => `${x(i)},${y(d.v)}`).join(' ');
  return <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sales for the last 7 days" style={{ width: '100%' }}>
    {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={y(mx * f)} y2={y(mx * f)} stroke="var(--line)" /><text x={L - 5} y={y(mx * f) + 3} textAnchor="end" fontSize="9" fill="var(--mut)">{fmt(Math.round(mx * f))}</text></g>)}
    <polygon points={`${L},${H - B} ${pts} ${x(data.length - 1)},${H - B}`} fill="var(--green)" opacity=".13" />
    <polyline points={pts} fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinejoin="round" />
    {data.map((d, i) => <g key={i}><circle cx={x(i)} cy={y(d.v)} r="4" fill="var(--green)"><title>{d.l}: {fmt(d.v)}</title></circle><text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--mut)">{d.l}</text></g>)}</svg>;
}
