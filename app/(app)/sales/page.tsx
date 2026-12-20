'use client';
import Empty from '@/components/Empty';
import Skeleton from '@/components/Skeleton';
import { useState } from 'react';
import { inr, refundSale, retQty, returnItems, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import Receipt from '@/components/Receipt';
export default function Sales() {
  const d = useDB(); const { user } = useAuth(); const [q, setQ] = useState(''); const [m, setM] = useState(''); const [vid, setVid] = useState(''); const [err, setErr] = useState(''); const [rq, setRq] = useState<Record<string, string>>({});
  if (!d || !user) return <Skeleton />; const v = d.sales.find((s) => s.id === vid);
  if (v) {
    const go = (f: () => void) => { try { f(); setErr(''); setRq({}); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not complete the return'); } };
    return <><Receipt s={v} />
      {user.role === 'owner' && !v.refunded && <div className="card noprint" style={{ maxWidth: 420, margin: '0 auto 1rem' }}><h2>Return items</h2>
        {v.items.map((i) => { const left = Math.round((i.qty - retQty(v, i.productId)) * 1000) / 1000; return <div className="line" key={i.productId} style={{ gridTemplateColumns: '1fr auto' }}><div>{i.name}<div className="mut">Sold {i.qty} · can return {left}</div></div>
          {left > 0 && <input style={{ width: 84 }} type="number" min="0" max={left} step="any" aria-label={'Return quantity of ' + i.name} value={rq[i.productId] || ''} onChange={(e) => setRq({ ...rq, [i.productId]: e.target.value })} />}</div>; })}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn full" style={{ marginTop: '.6rem' }} onClick={() => go(() => returnItems(v.id, Object.entries(rq).map(([productId, x]) => ({ productId, qty: parseFloat(x) || 0 })), user.name))}>Return selected items</button>
        <button className="link" onClick={() => go(() => refundSale(v.id, user.name))}>Refund the whole bill</button>
        <p className="mut">Returned items go back into stock. The refunded amount is taken off sales and profit, and any khata credit is reversed. The original bill is kept.</p></div>}
      <p className="center noprint"><button className="btn sec" onClick={() => { setVid(''); setErr(''); setRq({}); }}>Back to list</button></p></>;
  }
  const list = d.sales.filter((s) => (s.billNo + s.customer).toLowerCase().includes(q.toLowerCase()) && (!m || s.method === m));
  return <><h1>Sales history</h1><div className="row"><div><label>Search bill or customer</label><input value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <div><label>Payment</label><select value={m} onChange={(e) => setM(e.target.value)}><option value="">All</option>{['cash', 'upi', 'card', 'other', 'credit', 'order'].map((x) => <option key={x}>{x}</option>)}</select></div></div>
    <div className="card scroll"><table><thead><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Payment</th><th>Total</th><th>By</th><th></th></tr></thead><tbody>
      {list.map((s) => <tr key={s.id}><td>{s.billNo}</td><td>{new Date(s.t).toLocaleString('en-IN')}</td><td>{s.customer || '-'}</td><td>{s.method}</td><td><b>{inr(s.totalPaise)}</b> {s.refunded ? <span className="red">Refunded</span> : s.retPaise ? <span className="amb">Part-returned</span> : null}</td><td>{s.by}</td><td><button className="link" onClick={() => setVid(s.id)}>View</button></td></tr>)}
      {!list.length && <tr><td colSpan={7}><Empty title="No bills yet" text="Bills appear here after your first sale." href="/billing" label="Create a bill" /></td></tr>}</tbody></table></div></>;
}
