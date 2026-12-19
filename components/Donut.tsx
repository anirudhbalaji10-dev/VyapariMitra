'use client';
const COL = ['#1F5A3A', '#F2B230', '#3E9B68', '#C8362B', '#6B7A70', '#2F6FB5'];
export default function Donut({ data }: { data: { l: string; v: number }[] }) {
  const tot = data.reduce((a, d) => a + d.v, 0); if (!tot) return <p className="mut">No sales in this period.</p>;
  let acc = 0; const R = 15.9155;
  return <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}><svg viewBox="0 0 42 42" width="140" height="140" role="img" aria-label="Share chart"><circle cx="21" cy="21" r={R} fill="none" stroke="var(--line)" strokeWidth="6" />
    {data.map((d, i) => { const p = (d.v / tot) * 100, el = <circle key={d.l} cx="21" cy="21" r={R} fill="none" stroke={COL[i % COL.length]} strokeWidth="6" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={25 - acc} />; acc += p; return el; })}</svg>
    <div>{data.map((d, i) => <div key={d.l}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: COL[i % COL.length], marginRight: 6 }} />{d.l} {Math.round((d.v / tot) * 100)}%</div>)}</div></div>;
}
