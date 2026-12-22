'use client';
import { useState } from 'react';
import Skeleton from '@/components/Skeleton';
import Empty from '@/components/Empty';
import SearchBar from '@/components/SearchBar';
import { inr, refundSale, retQty, returnItems, sRev, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import Receipt from '@/components/Receipt';
const PAY: Record<string, string> = { cash: 'Cash', upi: 'UPI', card: 'Card', credit: 'Khata (credit)', order: 'Online order', other: 'Other' };
export default function Sales() {
  const d = useDB(); const { user } = useAuth(); const [q, setQ] = useState(''); const [m, setM] = useState(''); const [rg, setRg] = useState('all'); const [vid, setVid] = useState(''); const [err, setErr] = useState(''); const [rq, setRq] = useState<Record<string, string>>({});
  if (!d || !user) return <Skeleton />; const v = d.sales.find((s) => s.id === vid);
  if (v) {
    const go = (f: () => void) => { try { f(); setErr(''); setRq({}); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not complete the return'); } };
    return <><Receipt s={v} />
      {user.role === 'owner' && !v.refunded && <div className="card noprint" style={{ maxWidth: 420, margin: '0 auto 1rem' }}><h2>Return items</h2>
        {v.items.map((i) => { const left = Math.round((i.qty - retQty(v, i.productId)) * 1000) / 1000; return <div className="line" key={i.productId} style={{ gridTemplateColumns: '1fr auto' }}><div>{i.name}<div className="mut">Sold {i.qty} · can return {left}</div></div>
          {left > 0 && <input style={{ width: 84 }} type="number" min="0" max={left} step="any" aria-label={'Return quantity of ' + i.name} value={rq[i.productId] || ''} onChange={(e) => setRq({ ...rq, [i.productId]: e.target.value })} />}</div>; })}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn full" style={{ marginTop: '.6rem' }} onClick={() => go(() => returnItems(v.id, Object.entries(rq).map(([productId, x]) => ({ productId, qty: parseFloat(x) || 0 })), user.name))}>Return selected items</button>
        <button className="btn sm danger" onClick={() => { if (confirm('Refund the whole bill ' + v.billNo + '? The items go back into stock.')) go(() => refundSale(v.id, user.name)); }}>Refund the whole bill</button>
        <p className="mut">Returned items go back into stock. The refunded amount is taken off sales and profit, and any khata credit is reversed. The original bill is kept.</p></div>}
      <p className="center noprint"><button className="btn sec" onClick={() => { setVid(''); setErr(''); setRq({}); }}>Back to list</button></p></>;
  }
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const from = rg === 'all' ? 0 : t0.getTime() - (Number(rg) - 1) * 864e5;
  const list = d.sales.filter((s) => (s.billNo + s.customer).toLowerCase().includes(q.toLowerCase()) && (!m || s.method === m) && s.t >= from);
  const live = list.filter((s) => !s.refunded), total = live.reduce((a, s) => a + sRev(s), 0);
  return <><h1>Sales history</h1>
    <SearchBar value={q} onChange={setQ} placeholder="Search by bill number or customer" />
    <div className="chips"><span className="mut small flabel">When</span>{[['all', 'All time'], ['1', 'Today'], ['7', '7 days'], ['30', '30 days']].map(([k, l]) => <button key={k} className={'chip' + (rg === k ? ' on' : '')} onClick={() => setRg(k)}>{l}</button>)}</div>
    <div className="chips"><span className="mut small flabel">Payment</span><button className={'chip' + (!m ? ' on' : '')} onClick={() => setM('')}>All</button>{Object.entries(PAY).map(([k, l]) => <button key={k} className={'chip' + (m === k ? ' on' : '')} onClick={() => setM(k)}>{l}</button>)}</div>
    <div className="stats" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}><div className="stat"><span className="mut">Bills</span><b>{live.length}</b></div><div className="stat"><span className="mut">Sales (after returns)</span><b>{inr(total)}</b></div></div>
    {list.length ? <div className="card list">{list.map((s) => <button className="srow" key={s.id} onClick={() => setVid(s.id)}>
      <div><b>{s.billNo}</b> {s.refunded ? <span className="pill neg">Refunded</span> : s.retPaise ? <span className="pill warn">Part-returned</span> : null}
        <div className="mut small">{new Date(s.t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {s.customer || 'Walk-in'} · {s.items.length} item{s.items.length > 1 ? 's' : ''}</div></div>
      <div className="sr"><b>{inr(s.totalPaise)}</b><div><span className={'pill ' + (s.method === 'credit' ? 'warn' : 'pay')}>{PAY[s.method] || s.method}</span></div></div></button>)}</div>
      : d.sales.length ? <Empty title="No bills match" text="Try a different search, date or payment type." />
        : <Empty title="No bills yet" text="Bills appear here after your first sale." href="/billing" label="Create a bill" />}</>;
}
