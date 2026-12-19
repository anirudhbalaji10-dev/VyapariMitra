'use client';
import Link from 'next/link';
import { useState } from 'react';
import { inr, keptItems, sCogs, sRev, sTax, useDB } from '@/lib/store';
import LineChart from '@/components/LineChart';
import { useAuth } from '@/context/AuthProvider';
export default function Dashboard() {
  const d = useDB(); const { user } = useAuth(); const [range, setRange] = useState(1);
  if (!d || !user) return null; const owner = user.role === 'owner';
  const day = (n: number) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - n); return x.getTime(); };
  const S = d.sales.filter((s) => !s.refunded && s.t >= day(range - 1));
  const sum = (f: (s: (typeof S)[number]) => number) => S.reduce((a, s) => a + f(s), 0);
  const prev = d.sales.filter((s) => !s.refunded && s.t >= day(2 * range - 1) && s.t < day(range - 1)).reduce((a, s) => a + sRev(s), 0); const rev = sum(sRev), gp = rev - sum(sTax) - sum(sCogs);
  const act = d.products.filter((p) => !p.archived), low = act.filter((p) => p.stock <= p.min);
  const by: Record<string, number> = {}; S.forEach((s) => keptItems(s).forEach((i) => { by[i.name] = (by[i.name] || 0) + i.qty; }));
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5), slow = act.filter((p) => !by[p.name]).slice(0, 5);
  const week = [6, 5, 4, 3, 2, 1, 0].map((n) => ({ l: new Date(day(n)).toLocaleDateString('en-IN', { weekday: 'short' }), v: d.sales.filter((s) => !s.refunded && s.t >= day(n) && s.t < day(n) + 864e5).reduce((a, s) => a + sRev(s), 0) }));
  const mx = Math.max(1, ...week.map((w) => w.v)), now = new Date().toISOString().slice(0, 10), lim = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), ex = act.filter((p) => p.expiry && p.expiry <= lim).sort((a, b) => (a.expiry! < b.expiry! ? -1 : 1));
  return <>
    <div className="row"><div><h1>Dashboard</h1><span className="mut">{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}, {user.name}</span></div>
      <div style={{ maxWidth: 180 }}><label>Period</label><select value={range} onChange={(e) => setRange(+e.target.value)}><option value={1}>Today</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></div>
      <Link className="btn" href="/billing">New bill</Link></div>
    {owner && (d.settings.shop === 'My Kirana Store' || !d.settings.upi || !d.sales.length) && <div className="card"><h2>Get your shop ready</h2>{([[d.settings.shop !== 'My Kirana Store', 'Add your shop name and address', '/settings'], [!!d.settings.upi, 'Add your UPI ID for payment QR codes', '/settings'], [d.products.some((p) => !p.archived), 'Add or import your products', '/inventory'], [d.sales.length > 0, 'Create your first bill', '/billing']] as [boolean, string, string][]).map(([ok, txt, href]) => <div key={txt}>{ok ? '✅' : '⬜'} {ok ? txt : <Link href={href}>{txt}</Link>}</div>)}</div>}
    {d.sales.length === 0 && <div className="card"><h2>Start with your first bill</h2><p>Your products are ready. Create a bill and these numbers will fill in from real sales.</p><Link className="btn" href="/billing">Create first bill</Link></div>}
    <div className="stats"><div className="stat"><span className="mut">Sales</span><b>{inr(rev)}</b><span className={rev >= prev ? 'up' : 'red'}>{rev >= prev ? '▲' : '▼'} {prev ? Math.abs(Math.round(((rev - prev) / prev) * 100)) + '%' : 'new'} vs previous period</span></div><div className="stat"><span className="mut">Bills</span><b>{S.length}</b></div>
      {owner && <div className="stat"><span className="mut">Estimated gross profit</span><b>{inr(gp)}</b></div>}
      <div className="stat"><span className="mut">Products</span><b>{act.length}</b></div><div className="stat"><span className="mut">Low or out of stock</span><b className={low.length ? 'red' : ''}>{low.length}</b></div>
      {owner && <div className="stat"><span className="mut">Inventory cost value</span><b>{inr(act.reduce((a, p) => a + p.costPaise * p.stock, 0))}</b></div>}</div>
    {owner && <p className="mut">Gross profit = sales without GST minus the cost of items sold. It is an estimate and ignores expenses.</p>}
    <div className="two"><div className="card"><h2>Last 7 days</h2><LineChart data={week} fmt={(v) => '₹' + Math.round(v / 100)} /></div>
      <div className="card"><h2>Stock alerts</h2>{low.length ? low.map((p) => <div key={p.id}>{p.name}: <b className={p.stock ? 'amb' : 'red'}>{p.stock ? p.stock + ' left' : 'Out of stock'}</b></div>) : <p className="mut">All items are above their alert level.</p>}</div></div>
    <div className="two"><div className="card"><h2>Best sellers</h2>{top.map(([n, c]) => <div key={n}>{n}: <b>{c}</b></div>)}{!top.length && <p className="mut">No sales in this period.</p>}</div>
      <div className="card"><h2>Slow moving</h2>{slow.map((p) => <div key={p.id}>{p.name}</div>)}{!slow.length && <p className="mut">Everything sold in this period.</p>}</div></div>
    <div className="card"><h2>Expiring within 30 days</h2>{ex.map((p) => <div key={p.id}>{p.name}: <b className={p.expiry! < now ? 'red' : 'amb'}>{p.expiry}{p.expiry! < now ? ' (expired)' : ''}</b></div>)}{!ex.length && <p className="mut">Nothing is close to expiry. Add expiry dates in Inventory.</p>}</div>
    <div className="card"><h2>Recent transactions</h2>{d.sales.slice(0, 5).map((s) => <div key={s.id}>{s.billNo} · {new Date(s.t).toLocaleString('en-IN')} · <b>{inr(s.totalPaise)}</b> · {s.method}</div>)}{!d.sales.length && <p className="mut">Nothing yet.</p>}</div></>;
}
