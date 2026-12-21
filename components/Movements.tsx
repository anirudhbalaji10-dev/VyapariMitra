'use client';
import { useState } from 'react';
import Empty from './Empty';
import { Move } from '@/lib/store';
const kind = (t: string): [string, string] => t.startsWith('sale') ? ['Sale', 'sale'] : t.startsWith('purchase') ? ['Stock received', 'in'] : t.startsWith('return') || t.startsWith('refund') ? ['Customer return', 'in'] : t === 'opening stock' ? ['Opening stock', 'in'] : ['Manual change', 'adj'];
export default function Movements({ moves }: { moves: Move[] }) {
  const [f, setF] = useState('all'); const [n, setN] = useState(15);
  const list = moves.slice().reverse().map((m) => ({ m, k: kind(m.type) })).filter((x) => f === 'all' || x.k[1] === f);
  return <div className="card"><div className="row" style={{ marginBottom: '.4rem' }}><h2 style={{ margin: 0 }}>Recent stock movements</h2>
    <div className="chips" style={{ margin: 0 }}>{[['all', 'All'], ['sale', 'Sales'], ['in', 'Stock in'], ['adj', 'Manual changes']].map(([k, l]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => { setF(k); setN(15); }}>{l}</button>)}</div></div>
    {list.length ? <><div>{list.slice(0, n).map(({ m, k }) => { const ref = m.type.replace(/^(sale|purchase|return|refund)\s*/, '');
      return <div className="mvrow" key={m.id}><div><b>{m.name}</b><div className="mut small">{new Date(m.t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {k[0]}{ref && ref !== m.type ? ' · ' + ref : ''}{m.by ? ' · ' + m.by : ''}</div></div>
        <div className="mvnum"><span className={'pill ' + (m.delta < 0 ? 'neg' : 'pos')}>{m.delta > 0 ? '+' : '−'}{Math.abs(m.delta)}</span><div className="mut small">now {m.after}</div></div></div>; })}</div>
      {list.length > n && <button className="btn sec sm" style={{ marginTop: '.6rem' }} onClick={() => setN(n + 20)}>Show more ({list.length - n} older)</button>}</>
      : <Empty title="No stock movements" text="Sales, purchases and stock changes appear here." />}</div>;
}
