'use client';
import { useState } from 'react';
import { checkout, inr, Sale, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import Receipt from '@/components/Receipt';
import Scanner from '@/components/Scanner';
export default function Billing() {
  const d = useDB(); const { user } = useAuth();
  const [q, setQ] = useState(''); const [cart, setCart] = useState<Record<string, number>>({}); const [disc, setDisc] = useState(''); const [cust, setCust] = useState('');
  const [method, setMethod] = useState('cash'); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Sale | null>(null);
  if (!d || !user) return null;
  if (done) return <><Receipt s={done} /><p className="center noprint"><button className="btn" onClick={() => setDone(null)}>New bill</button></p></>;
  const prods = d.products.filter((p) => !p.archived), ql = q.toLowerCase();
  const list = prods.filter((p) => (p.name + p.sku + p.barcode).toLowerCase().includes(ql));
  const add = (id: string, by = 1) => {
    const p = prods.find((x) => x.id === id); if (!p) return; const n = (cart[id] || 0) + by;
    if (n > p.stock) { setErr(`Only ${p.stock} of ${p.name} in stock`); return; } setErr('');
    const c = { ...cart }; if (n <= 0) delete c[id]; else c[id] = n; setCart(c);
  };
  const lines = Object.entries(cart).map(([id, qty]) => ({ p: prods.find((x) => x.id === id)!, qty })).filter((l) => l.p);
  const paying = lines.filter((l) => l.qty > 0);
  const rm = (id: string) => { const c = { ...cart }; delete c[id]; setCart(c); };
  const setLoose = (id: string, v: number) => { const p = prods.find((x) => x.id === id); if (!p) return; if (v > p.stock) { setErr(`Only ${p.stock} ${p.unit} of ${p.name} in stock`); return; } setErr(''); setCart({ ...cart, [id]: isNaN(v) ? 0 : v }); };
  const sub = lines.reduce((a, l) => a + Math.round(l.p.pricePaise * l.qty), 0), dp = Math.round((parseFloat(disc) || 0) * 100), maxPct = user.role === 'owner' ? 100 : 5;
  function pay() {
    if (busy) return; setBusy(true);
    try { setDone(checkout(paying.map((l) => ({ id: l.p.id, qty: l.qty })), dp, method, '', user!.name, maxPct, cust || undefined)); setCart({}); setDisc(''); setCust(''); setErr(''); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not save the bill'); }
    setBusy(false);
  }
  return <><h1>Billing</h1><p className="mut">Search, or type or scan a barcode and press Enter.</p>
    <div className="pos"><div><input autoFocus placeholder="Search by name, SKU or barcode" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') { const m = prods.find((p) => p.barcode === q.trim() || p.sku.toLowerCase() === ql.trim()); if (m) { add(m.id); setQ(''); } } }} />
      <div style={{ marginTop: '.6rem' }}><Scanner onCode={(c) => { const m = prods.find((p) => p.barcode === c || p.sku.toLowerCase() === c.toLowerCase()); if (m) add(m.id); else setErr('No product with barcode ' + c); }} /></div><div className="tiles" style={{ marginTop: '.8rem' }}>{list.map((p) => <button key={p.id} className="tile" disabled={p.stock <= 0} onClick={() => add(p.id)}><b>{p.name}</b><span className="mut">{p.unit}</span>
        <span className={p.stock <= p.min ? 'red' : 'mut'} style={{ fontSize: '.85rem' }}>{p.stock <= 0 ? 'Out of stock' : p.stock + ' left'}</span><b style={{ marginTop: 'auto' }}>{inr(p.pricePaise)}</b></button>)}
        {!list.length && <p className="mut">No items match.</p>}</div></div>
      <aside className="card" id="bill"><h2>Current bill</h2>{lines.map((l) => <div className="line" key={l.p.id}><div>{l.p.name}<div className="mut">{inr(l.p.pricePaise)}</div></div>
        {l.p.loose ? <div className="qty"><input style={{ width: 84 }} type="number" min="0" step="0.001" aria-label={'Quantity of ' + l.p.name} value={l.qty || ''} onChange={(e) => setLoose(l.p.id, parseFloat(e.target.value))} /><span className="mut">{l.p.unit}</span><button aria-label="Remove item" onClick={() => rm(l.p.id)}>×</button></div> : <div className="qty"><button aria-label="Remove one" onClick={() => add(l.p.id, -1)}>−</button>{l.qty}<button aria-label="Add one" onClick={() => add(l.p.id)}>+</button></div>}<b>{inr(Math.round(l.p.pricePaise * l.qty))}</b></div>)}
        {!lines.length && <p className="mut">Tap an item to start the bill.</p>}
        <div style={{ marginTop: '.7rem' }}><label>Discount (₹){user.role !== 'owner' && ' (employees: up to 5%)'}</label><input type="number" min="0" step="0.5" value={disc} onChange={(e) => setDisc(e.target.value)} /></div>
        <div style={{ marginTop: '.5rem' }}><label>Customer (needed for credit)</label><select value={cust} onChange={(e) => setCust(e.target.value)}><option value="">Walk-in customer</option>{d.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="pay">{['cash', 'upi', 'card', 'other', 'credit'].map((m) => <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m}</button>)}</div>
        <div className="tot"><span>Total</span><span className="big">{inr(Math.max(0, sub - dp))}</span></div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn full" disabled={!paying.length || busy} onClick={pay}>Complete sale</button></aside></div>{paying.length > 0 && <button className="cartbar" onClick={() => document.getElementById('bill')?.scrollIntoView({ behavior: 'smooth' })}><span>{paying.length} item{paying.length > 1 ? 's' : ''}</span><b>{inr(Math.max(0, sub - dp))}</b><span>View bill ↓</span></button>}</>;
}
