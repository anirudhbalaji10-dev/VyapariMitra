'use client';
import Skeleton from '@/components/Skeleton';
import { useEffect, useRef, useState } from 'react';
import { checkout, inr, refundSale, Sale, useDB } from '@/lib/store';
import { toast } from '@/lib/toast';
import { useAuth } from '@/context/AuthProvider';
import Receipt from '@/components/Receipt';
import Scanner from '@/components/Scanner';
import SearchBar from '@/components/SearchBar';
const EMO: Record<string, string> = { Grocery: '🌾', Beverages: '☕', Snacks: '🍪', Dairy: '🥛', 'Personal care': '🧼', Household: '🧽' };
const hue = (s: string) => ([...s].reduce((a, c) => a + c.charCodeAt(0), 0) * 37) % 360;
type Held = { t: number; cart: Record<string, number>; cust: string; disc: string };
export default function Billing() {
  const d = useDB(); const { user } = useAuth(); const sr = useRef<HTMLInputElement>(null); const payRef = useRef<() => void>(() => {});
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [cart, setCart] = useState<Record<string, number>>({}); const [disc, setDisc] = useState(''); const [cust, setCust] = useState('');
  const [method, setMethod] = useState('cash'); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Sale | null>(null);
  const [round, setRound] = useState(false); const [cash, setCash] = useState(''); const [held, setHeld] = useState<Held[]>([]);
  useEffect(() => { try { setHeld(JSON.parse(localStorage.getItem('vm-held') || '[]')); } catch {} }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'F2') { e.preventDefault(); sr.current?.focus(); } if (e.key === 'F9') { e.preventDefault(); payRef.current(); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  if (!d || !user) return <Skeleton />;
  if (done) {
    payRef.current = () => {};
    return <><div className="tick" aria-hidden>✓</div><p className="center"><b>Sale saved</b></p><Receipt s={done} />{err && <p className="err">{err}</p>}
      <p className="center noprint"><button className="btn" onClick={() => setDone(null)}>New bill</button>{' '}{Date.now() - done.t < 600000 && <button className="btn sec" onClick={() => { try { refundSale(done.id, user.name); toast('Bill ' + done.billNo + ' undone'); setDone(null); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not undo'); } }}>Undo this bill</button>}</p></>;
  }
  const saveHeld = (h: Held[]) => { setHeld(h); try { localStorage.setItem('vm-held', JSON.stringify(h)); } catch {} };
  const prods = d.products.filter((p) => !p.archived), ql = q.toLowerCase(), cats = Array.from(new Set(['Grocery', 'Beverages', 'Snacks', 'Dairy', 'Personal care', 'Household', ...prods.map((p) => p.category)]));
  const cnt: Record<string, number> = {}; d.sales.forEach((s) => s.items.forEach((i) => { cnt[i.productId] = (cnt[i.productId] || 0) + i.qty; }));
  const fav = prods.filter((p) => cnt[p.id] && p.stock > 0).sort((a, b) => cnt[b.id] - cnt[a.id]).slice(0, 8);
  const list = prods.filter((p) => (p.name + p.sku + p.barcode).toLowerCase().includes(ql) && (!cat || p.category === cat));
  const add = (id: string, by = 1) => {
    const p = prods.find((x) => x.id === id); if (!p) return; const n = (cart[id] || 0) + by;
    if (n > p.stock) { setErr(`Only ${p.stock} of ${p.name} in stock`); return; } setErr('');
    const c = { ...cart }; if (n <= 0) delete c[id]; else c[id] = n; setCart(c);
  };
  const lines = Object.entries(cart).map(([id, qty]) => ({ p: prods.find((x) => x.id === id)!, qty })).filter((l) => l.p), paying = lines.filter((l) => l.qty > 0);
  const rm = (id: string) => { const c = { ...cart }; delete c[id]; setCart(c); };
  const setLoose = (id: string, v: number) => { const p = prods.find((x) => x.id === id); if (!p) return; if (v > p.stock) { setErr(`Only ${p.stock} ${p.unit} of ${p.name} in stock`); return; } setErr(''); setCart({ ...cart, [id]: isNaN(v) ? 0 : v }); };
  const sub = paying.reduce((a, l) => a + Math.round(l.p.pricePaise * l.qty), 0), dp = Math.round((parseFloat(disc) || 0) * 100), ro = round ? Math.max(0, sub - dp) % 100 : 0;
  const total = Math.max(0, sub - dp - ro), maxPct = user.role === 'owner' ? 100 : (user.maxDisc ?? 5), given = Math.round((parseFloat(cash) || 0) * 100);
  function pay() {
    if (busy || !paying.length) return; setBusy(true);
    try { const s = checkout(paying.map((l) => ({ id: l.p.id, qty: l.qty })), dp + ro, method, '', user!.name, maxPct, cust || undefined); setDone(s); setCart({}); setDisc(''); setCust(''); setCash(''); setRound(false); setErr(''); toast('Sale saved: ' + inr(s.totalPaise)); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not save the bill'); }
    setBusy(false);
  }
  payRef.current = pay;
  const hold = () => { if (!paying.length) return; saveHeld([...held, { t: Date.now(), cart, cust, disc }]); setCart({}); setDisc(''); setCust(''); toast('Bill put on hold'); };
  const resume = (i: number) => { if (paying.length) { setErr('Hold or finish the current bill first.'); return; } const h = held[i]; setCart(h.cart); setCust(h.cust); setDisc(h.disc); saveHeld(held.filter((_, j) => j !== i)); };
  return <><h1>Billing</h1><p className="mut desk">Search, scan, or type a barcode and press Enter. F2 searches and F9 completes the sale.</p>
    {held.length > 0 && <div className="row">{held.map((h, i) => <span key={h.t}><button className="btn sec sm" onClick={() => resume(i)}>Resume bill {i + 1} ({Object.keys(h.cart).length} items)</button><button className="btn sm sec" aria-label="Delete held bill" onClick={() => saveHeld(held.filter((_, j) => j !== i))}>×</button></span>)}</div>}
    <div className="pos"><div><SearchBar inputRef={sr} autoFocus placeholder="Search by name, SKU or barcode" value={q} onChange={setQ}
      onKeyDown={(e) => { if (e.key === 'Enter') { const m = prods.find((p) => p.barcode === q.trim() || p.sku.toLowerCase() === ql.trim()); if (m) { add(m.id); setQ(''); } } }} />
      <div style={{ margin: '.6rem 0' }}><label>Category</label><select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All</option>{cats.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      {!q && !cat && fav.length > 0 && <div className="chips">{fav.map((p) => <button key={p.id} className="chip fav" onClick={() => add(p.id)}>★ {p.name}</button>)}</div>}
      <Scanner onCode={(c) => { const m = prods.find((p) => p.barcode === c || p.sku.toLowerCase() === c.toLowerCase()); if (m) add(m.id); else setErr('No product with barcode ' + c); }} />
      <div className="tiles" style={{ marginTop: '.8rem' }}>{list.map((p) => <button key={p.id} className="tile" disabled={p.stock <= 0} style={{ borderLeft: `4px solid hsl(${hue(p.category)} 55% 45%)` }} onClick={() => add(p.id)}><span style={{ fontSize: '1.3rem' }}>{EMO[p.category] || '🛒'}</span><b>{p.name}</b><span className="mut">{p.unit}</span>
        <span className={p.stock <= p.min ? 'red' : 'mut'} style={{ fontSize: '.85rem' }}>{p.stock <= 0 ? 'Out of stock' : p.stock + ' left'}</span><b style={{ marginTop: 'auto' }}>{inr(p.pricePaise)}</b></button>)}
        {!list.length && <p className="mut">{prods.length ? 'No items match.' : 'No products yet. Add them in Inventory, or import a CSV file.'}</p>}</div></div>
      <aside className="card" id="bill"><h2>Current bill</h2>{lines.map((l) => <div className="line" key={l.p.id}><div>{l.p.name}<div className="mut">{inr(l.p.pricePaise)}</div></div>
        {l.p.loose ? <div className="qty"><input style={{ width: 84 }} type="number" min="0" step="0.001" aria-label={'Quantity of ' + l.p.name} value={l.qty || ''} onChange={(e) => setLoose(l.p.id, parseFloat(e.target.value))} /><span className="mut">{l.p.unit}</span><button aria-label="Remove item" onClick={() => rm(l.p.id)}>×</button></div>
          : <div className="qty"><button aria-label="Remove one" onClick={() => add(l.p.id, -1)}>−</button>{l.qty}<button aria-label="Add one" onClick={() => add(l.p.id)}>+</button></div>}<b>{inr(Math.round(l.p.pricePaise * l.qty))}</b></div>)}
        {!lines.length && <p className="mut">Tap an item to start the bill.</p>}
        <div style={{ marginTop: '.7rem' }}><label>Discount (₹){user.role !== 'owner' && ` (your limit: ${user.maxDisc ?? 5}%)`}</label><input type="number" min="0" step="0.5" value={disc} onChange={(e) => setDisc(e.target.value)} /></div>
        <div style={{ marginTop: '.5rem' }}><label>Customer (needed for credit)</label><select value={cust} onChange={(e) => setCust(e.target.value)}><option value="">Walk-in customer</option>{d.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="pay">{['cash', 'upi', 'card', 'other', 'credit'].map((m) => <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m}</button>)}</div>
        <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={round} onChange={(e) => setRound(e.target.checked)} />Round off to the rupee</label>
        {ro > 0 && <div className="mut">Round off: − {inr(ro)}</div>}
        <div className="tot"><span>Total</span><span className="big">{inr(total)}</span></div>
        {method === 'cash' && total > 0 && <div><label>Cash received (₹)</label><input type="number" min="0" value={cash} onChange={(e) => setCash(e.target.value)} />
          <div className="chips">{[100, 200, 500, 2000].map((n) => <button key={n} className="chip" onClick={() => setCash(String(n))}>₹{n}</button>)}<button className="chip" onClick={() => setCash(String(total / 100))}>Exact</button></div>
          {given > 0 && <p><b className={given >= total ? '' : 'red'}>{given >= total ? 'Change to give: ' + inr(given - total) : 'Short by ' + inr(total - given)}</b></p>}</div>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn full" disabled={!paying.length || busy} onClick={pay}>Complete sale</button>
        <button className="btn sec full" style={{ marginTop: '.5rem' }} disabled={!paying.length} onClick={hold}>Hold this bill</button></aside></div>
    {paying.length > 0 && <button className="cartbar" onClick={() => document.getElementById('bill')?.scrollIntoView({ behavior: 'smooth' })}><span>{paying.length} item{paying.length > 1 ? 's' : ''}</span><b>{inr(total)}</b><span>View bill ↓</span></button>}</>;
}
