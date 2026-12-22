'use client';
import Empty from '@/components/Empty';
import Skeleton from '@/components/Skeleton';
import { useState } from 'react';
import { createPurchase, inr, markPurchasePaid, receivePurchase, reorderSuggestions, updatePurchase, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
type Ln = { productId: string; qty: number; costPaise: number };
export default function Purchases() {
  const d = useDB(); const { user } = useAuth();
  const [sup, setSup] = useState(''); const [inv, setInv] = useState(''); const [paid, setPaid] = useState(false); const [ls, setLs] = useState<Ln[]>([]);
  const [pid, setPid] = useState(''); const [eid, setEid] = useState(''); const [qty, setQty] = useState(''); const [cost, setCost] = useState(''); const [fs, setFs] = useState(''); const [err, setErr] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can manage purchases.</p>;
  const act = d.products.filter((p) => !p.archived), name = (id: string) => act.find((p) => p.id === id)?.name || '';
  const addLine = () => { const p = act.find((x) => x.id === pid), n = parseFloat(qty); if (!p || !(n > 0)) { setErr('Pick an item and a quantity.'); return; } setErr(''); setLs([...ls, { productId: p.id, qty: n, costPaise: cost ? Math.round(parseFloat(cost) * 100) : p.costPaise }]); setQty(''); setCost(''); };
  const sug = reorderSuggestions(d); const bySup: Record<string, number> = {}; d.purchases.forEach((p) => { bySup[p.supplier] = (bySup[p.supplier] || 0) + p.totalPaise; });
  const due: Record<string, number> = {}; d.purchases.filter((p) => p.status === 'received' && !p.paid).forEach((p) => { due[p.supplier] = (due[p.supplier] || 0) + p.totalPaise; });
  return <><h1>Purchases</h1><p className="mut">Stock is added only when you mark a purchase as received.</p>
    {sug.length > 0 && <div className="card"><h2>Suggested reorders</h2><p className="mut">Worked out from what really sold in the last 30 days, enough for about 17 days. Items at or below their alert level are always included.</p>
      <div className="scroll"><table><thead><tr><th>Item</th><th>Sells per day</th><th>Stock lasts</th><th>Suggest ordering</th></tr></thead><tbody>{sug.slice(0, 15).map((x) => <tr key={x.p.id}><td><b>{x.p.name}</b></td><td>{x.perDay ? x.perDay.toFixed(1) : 'not selling'}</td><td className={x.daysLeft < 4 ? 'red' : ''}>{x.daysLeft === Infinity ? '-' : x.daysLeft < 1 ? 'less than a day' : Math.round(x.daysLeft) + ' days'}</td><td><b>{x.qty}</b> {x.p.unit}</td></tr>)}</tbody></table></div></div>}
    <div className="card"><h2>New purchase</h2><div className="row"><div><label>Supplier</label><input value={sup} onChange={(e) => setSup(e.target.value)} /></div><div><label>Invoice no.</label><input value={inv} onChange={(e) => setInv(e.target.value)} /></div>
      <div><label>Payment</label><select value={paid ? 'p' : 'u'} onChange={(e) => setPaid(e.target.value === 'p')}><option value="u">Unpaid</option><option value="p">Paid</option></select></div></div>
    <div className="row"><div><label>Item</label><select value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Select</option>{act.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div><label>Quantity</label><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
      <div><label>Cost each (₹, optional)</label><input type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} /></div><button className="btn sec" onClick={addLine}>Add line</button>
      <button className="btn sec" onClick={() => setLs(sug.map((x) => ({ productId: x.p.id, qty: x.qty, costPaise: x.p.costPaise })))}>Fill with suggested items</button><a className="btn sec" target="_blank" rel="noreferrer" href={'https://wa.me/?text=' + encodeURIComponent('Order list from ' + d.settings.shop + ':\n' + sug.map((x) => `${x.p.name}: ${x.qty} ${x.p.unit}`).join('\n'))}>Send reorder list on WhatsApp</a></div>
    {ls.map((l, i) => <div key={i}>{name(l.productId)} × {l.qty} at {inr(l.costPaise)} <button className="btn sm danger" onClick={() => setLs(ls.filter((_, j) => j !== i))}>Remove</button></div>)}
    {err && <p className="err">{err}</p>}
    <p>Total: <b>{inr(ls.reduce((a, l) => a + l.qty * l.costPaise, 0))}</b></p>
    <button className="btn" onClick={() => { try { (eid ? (v: Parameters<typeof createPurchase>[0]) => updatePurchase(eid, v) : createPurchase)({ supplier: sup.trim(), invoice: inv.trim(), paid, items: ls.map((l) => ({ ...l, name: name(l.productId) })) }); setLs([]); setSup(''); setInv(''); setEid(''); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed'); } }}>{eid ? 'Save changes' : 'Save purchase order'}</button>{eid && <button className="btn sm sec" onClick={() => { setEid(''); setLs([]); setSup(''); setInv(''); }}>Cancel editing</button>}</div>
    <div className="row"><div><label>Filter by supplier</label><input value={fs} onChange={(e) => setFs(e.target.value)} /></div></div>
    {Object.keys(due).length > 0 && <div className="card"><h2>You owe suppliers</h2>{Object.entries(due).map(([s, v]) => <div key={s}>{s}: <b className="amb">{inr(v)}</b></div>)}</div>}{Object.keys(bySup).length > 0 && <p className="mut">Supplier totals: {Object.entries(bySup).map(([s, v]) => s + ' ' + inr(v)).join(' · ')}</p>}
    {d.purchases.filter((p) => p.supplier.toLowerCase().includes(fs.toLowerCase())).map((p) => <div className="card" key={p.id}><b>{p.supplier}</b> {p.invoice && '· ' + p.invoice} · {new Date(p.t).toLocaleDateString('en-IN')} · {inr(p.totalPaise)} · {p.paid ? 'Paid' : 'Unpaid'} · <b className={p.status === 'received' ? '' : 'amb'}>{p.status}</b>
      <div className="mut">{p.items.map((i) => i.name + ' × ' + i.qty).join(', ')}</div>{p.status === 'received' && !p.paid && <button className="btn sm sec" onClick={() => markPurchasePaid(p.id)}>Mark as paid</button>}{p.status === 'ordered' && <button className="btn sm sec" onClick={() => { setEid(p.id); setSup(p.supplier); setInv(p.invoice); setPaid(p.paid); setLs(p.items.map((i) => ({ productId: i.productId, qty: i.qty, costPaise: i.costPaise }))); window.scrollTo(0, 0); }}>Edit</button>}{p.status === 'ordered' && <button className="btn sm" onClick={() => { try { receivePurchase(p.id, user.name); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed'); } }}>Mark received and add stock</button>}</div>)}
    {!d.purchases.length && <Empty title="No purchases yet" text="Record what you buy from suppliers. Stock is added when you mark it received." />}</>;
}
