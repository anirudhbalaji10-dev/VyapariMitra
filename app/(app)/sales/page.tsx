'use client';
import { useState } from 'react';
import { inr, refundSale, Sale, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import Receipt from '@/components/Receipt';
export default function Sales() {
  const d = useDB(); const { user } = useAuth(); const [q, setQ] = useState(''); const [m, setM] = useState(''); const [v, setV] = useState<Sale | null>(null); const [err, setErr] = useState('');
  if (!d || !user) return null;
  if (v) return <><Receipt s={v} />{err && <p className="err">{err}</p>}<p className="center noprint"><button className="btn sec" onClick={() => setV(null)}>Back to list</button>{' '}
    {user.role === 'owner' && !v.refunded && <button className="btn" onClick={() => { try { refundSale(v.id, user.name); setV({ ...v, refunded: Date.now() }); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Refund failed'); } }}>Refund this bill</button>}</p>
    <p className="mut center noprint">A refund keeps the bill, puts the items back in stock and reverses any khata credit.</p></>;
  const list = d.sales.filter((s) => (s.billNo + s.customer).toLowerCase().includes(q.toLowerCase()) && (!m || s.method === m));
  return <><h1>Sales history</h1><div className="row"><div><label>Search bill or customer</label><input value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <div><label>Payment</label><select value={m} onChange={(e) => setM(e.target.value)}><option value="">All</option>{['cash', 'upi', 'card', 'other', 'credit'].map((x) => <option key={x}>{x}</option>)}</select></div></div>
    <div className="card scroll"><table><thead><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Payment</th><th>Total</th><th>By</th><th></th></tr></thead><tbody>
      {list.map((s) => <tr key={s.id}><td>{s.billNo}</td><td>{new Date(s.t).toLocaleString('en-IN')}</td><td>{s.customer || '-'}</td><td>{s.method}</td><td><b>{inr(s.totalPaise)}</b> {s.refunded && <span className="red">Refunded</span>}</td><td>{s.by}</td><td><button className="link" onClick={() => setV(s)}>View</button></td></tr>)}
      {!list.length && <tr><td colSpan={7} className="mut">No bills yet.</td></tr>}</tbody></table></div></>;
}
