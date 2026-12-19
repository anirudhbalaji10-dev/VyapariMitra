'use client';
import { useState } from 'react';
import { csv, inr, keptItems, metrics, sRev, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import Donut from '@/components/Donut';
export default function Reports() {
  const d = useDB(); const { user } = useAuth(); const [range, setRange] = useState(7); const [cash, setCash] = useState('');
  if (!d || !user) return null; if (user.role !== 'owner') return <p>Only the owner can view reports.</p>;
  const f = new Date(); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() - range + 1); const from = f.getTime(), m = metrics(d, from);
  const prod: Record<string, [number, number]> = {}, cat: Record<string, number> = {};
  m.S.forEach((s) => keptItems(s).forEach((i) => { const c = d.products.find((p) => p.id === i.productId)?.category || 'General'; prod[i.name] = [(prod[i.name]?.[0] || 0) + i.qty, (prod[i.name]?.[1] || 0) + i.netPaise]; cat[c] = (cat[c] || 0) + i.netPaise; }));
  const pur = d.purchases.filter((p) => p.status === 'received' && p.t >= from).reduce((a, p) => a + p.totalPaise, 0), act = d.products.filter((p) => !p.archived);
  const emp: Record<string, [number, number]> = {}, pm: Record<string, number> = {}, pp: Record<string, number> = {}, gst: Record<number, [number, number]> = {};
  m.S.forEach((s) => { emp[s.by] = [(emp[s.by]?.[0] || 0) + 1, (emp[s.by]?.[1] || 0) + sRev(s)]; pm[s.method] = (pm[s.method] || 0) + sRev(s);
    keptItems(s).forEach((i) => { const tx = Math.round((i.netPaise * i.gstBps) / (10000 + i.gstBps)); pp[i.name] = (pp[i.name] || 0) + i.netPaise - tx - Math.round(i.costPaise * i.qty); if (i.gstBps) { const a = gst[i.gstBps] || [0, 0]; gst[i.gstBps] = [a[0] + i.netPaise - tx, a[1] + tx]; } }); });
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const cashToday = d.sales.filter((s) => !s.refunded && s.method === 'cash' && s.t >= t0.getTime()).reduce((a, s) => a + sRev(s), 0), counted = Math.round((parseFloat(cash) || 0) * 100); const R = ([l, v]: [string, number]) => <tr key={l}><td>{l}</td><td style={{ textAlign: 'right' }}>{inr(v)}</td></tr>;
  return <><div className="row"><h1>Reports</h1><div style={{ maxWidth: 180 }}><label>Period</label><select value={range} onChange={(e) => setRange(+e.target.value)}><option value={1}>Today</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></div></div>
    <div className="two"><div className="card"><h2>Profit summary</h2><table style={{ minWidth: 0 }}><tbody>{(([['Sales received (after discounts)', m.rev], ['GST included in sales', -m.tax], ['Net sales (without GST)', m.rev - m.tax], ['Cost of goods sold', -m.cogs], ['Gross profit', m.gp], ['Recorded expenses', -m.exp], ['Estimated operating profit', m.op]]) as [string, number][]).map(R)}</tbody></table>
      <p className="mut">Estimates. Costs use each product&apos;s current cost price, refunded bills are excluded, and only expenses you have recorded are counted.</p></div>
      <div className="card"><h2>Other figures</h2><table style={{ minWidth: 0 }}><tbody>{(([['Discounts given', m.disc], ['Purchases received', pur], ['Stock value at cost', act.reduce((a, p) => a + p.costPaise * p.stock, 0)], ['Customer credit outstanding', d.customers.reduce((a, c) => a + c.balancePaise, 0)]]) as [string, number][]).map(R)}</tbody></table>
        <p>Bills: <b>{m.S.length}</b></p></div></div>
    <div className="two"><div className="card"><h2>Sales by product</h2>{Object.entries(prod).sort((a, b) => b[1][1] - a[1][1]).map(([n, [q, v]]) => <div key={n}>{n}: {q} sold · <b>{inr(v)}</b></div>)}{!m.S.length && <p className="mut">No sales in this period.</p>}</div>
      <div className="card"><h2>Sales by category</h2>{Object.entries(cat).map(([c, v]) => <div key={c}>{c}: <b>{inr(v)}</b></div>)}{!m.S.length && <p className="mut">No sales in this period.</p>}</div></div>
    <div className="two"><div className="card"><h2>Sales by payment method</h2><Donut data={Object.entries(pm).map(([l, v]) => ({ l, v }))} /></div><div className="card"><h2>Sales by category</h2><Donut data={Object.entries(cat).map(([l, v]) => ({ l, v }))} /></div></div>
    <div className="two"><div className="card"><h2>Profit by product</h2>{Object.entries(pp).sort((a, b) => b[1] - a[1]).map(([n, v]) => <div key={n}>{n}: <b className={v < 0 ? 'red' : ''}>{inr(v)}</b></div>)}{!m.S.length && <p className="mut">No sales in this period.</p>}</div>
      <div className="card"><h2>Sales by employee</h2>{Object.entries(emp).map(([n, [c, v]]) => <div key={n}>{n}: {c} bills · <b>{inr(v)}</b></div>)}{!m.S.length && <p className="mut">No sales in this period.</p>}</div></div>
    <div className="card scroll"><h2>GST summary</h2><table><thead><tr><th>Rate</th><th>Taxable value</th><th>CGST</th><th>SGST</th></tr></thead><tbody>{Object.entries(gst).map(([r, [tv, tx]]) => <tr key={r}><td>{+r / 100}%</td><td>{inr(tv)}</td><td>{inr(Math.round(tx / 2))}</td><td>{inr(tx - Math.round(tx / 2))}</td></tr>)}{!Object.keys(gst).length && <tr><td colSpan={4} className="mut">No GST sales in this period.</td></tr>}</tbody></table>
      <button className="btn sec sm" onClick={() => csv([['Rate %', 'Taxable', 'CGST', 'SGST'], ...Object.entries(gst).map(([r, [tv, tx]]) => [+r / 100, tv / 100, Math.round(tx / 2) / 100, (tx - Math.round(tx / 2)) / 100])], 'gst-summary.csv')}>Download GST CSV</button></div>
    <div className="card"><h2>Download CSV</h2><div className="row">
      <button className="btn sec" onClick={() => csv([['Bill', 'Date', 'Customer', 'Payment', 'Total', 'Status'], ...d.sales.map((s) => [s.billNo, new Date(s.t).toISOString(), s.customer, s.method, s.totalPaise / 100, s.refunded ? 'refunded' : 'completed'])], 'sales.csv')}>Sales</button>
      <button className="btn sec" onClick={() => csv([['Name', 'SKU', 'Category', 'Cost', 'Price', 'Stock'], ...act.map((p) => [p.name, p.sku, p.category, p.costPaise / 100, p.pricePaise / 100, p.stock])], 'stock.csv')}>Stock</button>
      <button className="btn sec" onClick={() => csv([['Date', 'Category', 'Amount', 'Note'], ...d.expenses.map((e) => [new Date(e.t).toISOString(), e.category, e.amountPaise / 100, e.note])], 'expenses.csv')}>Expenses</button>
      <button className="btn sec" onClick={() => csv([['Customer', 'Phone', 'Outstanding'], ...d.customers.map((c) => [c.name, c.phone, c.balancePaise / 100])], 'credit.csv')}>Customer credit</button></div></div>
    <div className="card"><h2>Daily closing</h2><p className="mut">Cash sales today, refunds excluded: <b>{inr(cashToday)}</b></p><div className="row"><div><label>Cash counted in drawer (₹)</label><input type="number" min="0" value={cash} onChange={(e) => setCash(e.target.value)} /></div></div>{cash !== '' && <p>Difference: <b className={counted === cashToday ? '' : 'red'}>{inr(counted - cashToday)}</b> {counted === cashToday ? 'Matches.' : counted > cashToday ? 'Extra cash.' : 'Cash short.'}</p>}</div></>;
}
