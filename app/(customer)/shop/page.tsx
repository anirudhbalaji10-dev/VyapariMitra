'use client';
import Empty from '@/components/Empty';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { ArrowLeftRight, ClipboardList, LogOut, Store } from 'lucide-react';
import { inr, Order, ORDER_LABEL, placeOrder, useDB } from '@/lib/store';
import { cancelMyOrder, shopStatus, useOrders, useShops } from '@/lib/orders';
import { api } from '@/lib/api';
import { firebaseReady } from '@/lib/firebase';
import { useAuth } from '@/context/AuthProvider';
import { toast } from '@/lib/toast';
import Toast from '@/components/Toast';
import SearchBar from '@/components/SearchBar';
const STEPS = ['placed', 'preparing', 'ready', 'completed'];
export default function Shop() {
  const d = useDB(); const { user, loading, logout } = useAuth(); const r = useRouter();
  const [tab, setTab] = useState<'shop' | 'orders'>('shop'); const [sid, setSid] = useState(''); const [deliv, setDeliv] = useState<'pickup' | 'delivery'>('pickup'); const [addr, setAddr] = useState(''); const [q, setQ] = useState(''); const [cat, setCat] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({}); const [mode, setMode] = useState<'full' | 'advance'>('full'); const [adv, setAdv] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [qr, setQr] = useState('');
  useEffect(() => { if (!loading && (!user || user.role !== 'customer')) r.replace(user ? '/' : '/login'); }, [loading, user, r]);
  useEffect(() => { try { const a = localStorage.getItem('vm-addr'); if (a) setAddr(a); } catch {} }, []);
  const shops = useShops(), orders = useOrders('customer'), shopSel = shops.find((s) => s.id === sid); const prods = (shopSel?.products || []).filter((p) => !p.archived);
  const lines = Object.entries(cart).map(([id, qty]) => ({ p: prods.find((x) => x.id === id)!, qty })).filter((l) => l.p && l.qty > 0);
  const total = lines.reduce((a, l) => a + Math.round(l.p.pricePaise * l.qty), 0), minAdv = Math.min(total, Math.ceil((total * 0.2) / 100) * 100);
  const advP = Math.round((parseFloat(adv) || 0) * 100), paid = mode === 'full' ? total : advP, valid = lines.length > 0 && (mode === 'full' || (advP >= minAdv && advP <= total)) && (deliv === 'pickup' || addr.trim().length >= 5);
  const upi = shopSel?.upi, shop = shopSel?.name;
  useEffect(() => { if (upi && valid && paid > 0) QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(shop || '')}&am=${(paid / 100).toFixed(2)}&cu=INR&tn=Order`, { width: 170, margin: 1 }).then(setQr).catch(() => setQr('')); else setQr(''); }, [upi, shop, paid, valid]);
  if (!d || !user || user.role !== 'customer') return null;
  const st = { shop: shopSel?.name || '', address: shopSel?.address || '', phone: shopSel?.phone || '' }, mine = orders.filter((o) => o.customerEmail === user.email), openN = mine.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length;
  const cats = Array.from(new Set(prods.map((p) => p.category))), list = prods.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) && (!cat || p.category === cat)).sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0));
  const add = (id: string, by = 1) => { const p = prods.find((x) => x.id === id); if (!p) return; const n = (cart[id] || 0) + by; if (n > p.stock) { setErr(`Only ${p.stock} of ${p.name} available`); return; } setErr(''); const c = { ...cart }; if (n <= 0) delete c[id]; else c[id] = n; setCart(c); };
  const again = (o: Order) => {
    const sh = shops.find((s) => s.id === (o.shopId || 'local')); if (!sh) { toast('That shop is not available now'); return; }
    const c: Record<string, number> = {}; let skipped = 0;
    o.items.forEach((i) => { const p = sh.products.find((x) => x.id === i.productId); if (p && p.stock > 0) c[p.id] = Math.min(i.qty, p.stock); else skipped++; });
    setSid(sh.id); setCart(c); setTab('shop'); toast(skipped ? `Items added. ${skipped} not available now.` : 'Items added to your cart');
  };
  const setLoose = (id: string, v: number) => { const p = prods.find((x) => x.id === id); if (!p) return; if (v > p.stock) { setErr(`Only ${p.stock} ${p.unit} available`); return; } setErr(''); setCart({ ...cart, [id]: isNaN(v) ? 0 : v }); };
  async function place() {
    try {
      const items = lines.map((l) => ({ id: l.p.id, qty: l.qty }));
      if (firebaseReady) { const o = await api<{ no: string }>('/api/place-order', { shopId: sid, items: items.map((i) => ({ productId: i.id, qty: i.qty })), mode, paidPaise: paid, note: note.trim(), delivery: deliv, address: addr.trim() }); toast('Order ' + o.no + ' placed'); }
      else { const o = placeOrder({ email: user!.email, name: user!.name, cart: items, mode, paidPaise: paid, note: note.trim(), delivery: deliv, address: addr.trim() }); toast('Order ' + o.no + ' placed'); }
      try { if (addr.trim()) localStorage.setItem('vm-addr', addr.trim()); } catch {}
      setCart({}); setNote(''); setAdv(''); setErr(''); setTab('orders');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not place the order'); }
  }
  return <><header className="chead"><div className="cbrand"><img src="/icon.svg" alt="" width={34} height={34} /><b>VyapariMitra</b></div><nav className="cnav" aria-label="Customer menu">
    <button className={'cbtn' + (tab === 'shop' ? ' on' : '')} onClick={() => setTab('shop')}><Store size={20} /><span>Shop</span></button>
    <button className={'cbtn' + (tab === 'orders' ? ' on' : '')} onClick={() => setTab('orders')}><ClipboardList size={20} /><span>My orders</span>{openN > 0 && <i className="cdot">{openN}</i>}</button>
    <button className="cbtn" onClick={logout}><LogOut size={20} /><span>Sign out</span></button></nav></header>
    <div className="cwrap">
    {tab === 'orders' && <><h1>My orders</h1>{mine.map((o) => <div className="card" key={o.id}><b>{o.no}</b> · {new Date(o.t).toLocaleString('en-IN')} · {st.shop}
      {o.status === 'cancelled' ? <p className="err">Cancelled by the shop. If you paid an advance, the shop will refund it.</p> : <div className="steps">{STEPS.map((s) => <span key={s} className={'step' + (STEPS.indexOf(s) <= STEPS.indexOf(o.status) ? ' on' : '')}>{ORDER_LABEL[s]}</span>)}</div>}
      <div className="mut">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</div>
      <p>Total <b>{inr(o.totalPaise)}</b> · Paid <b>{inr(o.paidPaise)}</b> · To pay at pickup <b>{inr(o.totalPaise - o.paidPaise)}</b>{o.verified ? ' · Payment confirmed by shop' : ' · Waiting for the shop to confirm payment'}</p><button className="btn sm sec" onClick={() => again(o)}>Order again</button>{o.status === 'placed' && <button className="btn sm danger" onClick={() => { if (confirm('Cancel this order? Ask the shop to refund any advance you paid.')) cancelMyOrder(o).then(() => toast('Order cancelled')).catch((e) => toast(e instanceof Error ? e.message : 'Could not cancel')); }}>Cancel this order</button>}</div>)}
      {!mine.length && <Empty title="No orders yet" text="Pick a shop and place your first order." />}</>}
    {tab === 'shop' && !sid && <><h1>Choose a kirana shop</h1>{shops.map((s) => <div className="card" key={s.id}><h2>{s.name}</h2><p className="mut">{s.address || 'Address not added'}{s.phone && ' · ' + s.phone}</p><p className="mut">{s.products.length} items available</p>{(() => { const x = shopStatus(s.hours); return x && <p className={x.open ? 'up' : 'amb'}><b>{x.text}</b></p>; })()}<button className="btn" onClick={() => setSid(s.id)}>Order from this shop</button></div>)}{!shops.length && <p className="mut">No shops are taking online orders yet.</p>}</>}
    {tab === 'shop' && !!sid && <><div className="shopbar"><span><Store size={18} style={{ verticalAlign: '-3px' }} /> <b>{st.shop}</b></span><button className="cbtn2" onClick={() => setSid('')}><ArrowLeftRight size={16} />Change shop</button></div>
      {(() => { const x = shopStatus(shopSel?.hours); return x && <p className={x.open ? 'up' : 'amb'} style={{ marginTop: '-.5rem' }}>{x.text}{!x.open && '. You can still order. The shop will see it when it opens.'}</p>; })()}
      <div className="pos"><div><SearchBar value={q} onChange={setQ} placeholder="Search items in this shop" /><div className="row" style={{ marginTop: '.7rem' }}><div><label>Category</label><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></div></div>
        <div className="tiles">{list.map((p) => <button key={p.id} className={'tile' + (p.stock <= 0 ? ' soldout' : '')} disabled={p.stock <= 0} onClick={() => add(p.id)}><b>{p.name}</b><span className="mut">{p.unit}</span>{p.stock <= 0 ? <span className="pill neg" style={{ alignSelf: 'flex-start' }}>Out of stock</span> : p.stock <= 5 ? <span className="pill warn" style={{ alignSelf: 'flex-start' }}>Only {p.stock} left</span> : <span className="small up">In stock</span>}<b style={{ marginTop: 'auto' }}>{inr(p.pricePaise)}</b></button>)}</div></div>
        <aside className="card" id="bill"><h2>Your cart</h2>{lines.map((l) => <div className="line" key={l.p.id}><div>{l.p.name}<div className="mut">{inr(l.p.pricePaise)}</div></div>
          {l.p.loose ? <div className="qty"><input style={{ width: 84 }} type="number" min="0" step="0.001" aria-label={'Quantity of ' + l.p.name} value={l.qty || ''} onChange={(e) => setLoose(l.p.id, parseFloat(e.target.value))} /><span className="mut">{l.p.unit}</span></div>
            : <div className="qty"><button aria-label="Remove one" onClick={() => add(l.p.id, -1)}>−</button>{l.qty}<button aria-label="Add one" onClick={() => add(l.p.id)}>+</button></div>}<b>{inr(Math.round(l.p.pricePaise * l.qty))}</b></div>)}
          {!lines.length && <p className="mut">Tap an item to add it.</p>}<div className="tot"><span>Total</span><span className="big">{inr(total)}</span></div>
          {lines.length > 0 && <><div className="pay" style={{ gridTemplateColumns: '1fr 1fr' }}><button className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}>Pay in full</button><button className={mode === 'advance' ? 'on' : ''} onClick={() => setMode('advance')}>Pay advance</button></div>
            {mode === 'advance' && <div><label>Advance amount (₹). Minimum {inr(minAdv)}</label><input type="number" min="0" value={adv} onChange={(e) => setAdv(e.target.value)} /><p className="mut">Balance to pay at pickup: {inr(Math.max(0, total - advP))}</p></div>}
            <div className="pay" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '.5rem' }}><button className={deliv === 'pickup' ? 'on' : ''} onClick={() => setDeliv('pickup')}>Pickup</button><button className={deliv === 'delivery' ? 'on' : ''} onClick={() => setDeliv('delivery')}>Delivery</button></div>{deliv === 'delivery' && <div><label>Delivery address</label><input value={addr} onChange={(e) => setAddr(e.target.value)} /></div>}
            <div style={{ marginTop: '.5rem' }}><label>Note for the shop (optional)</label><input value={note} onChange={(e) => setNote(e.target.value)} /></div>
            {valid && qr && <p className="center"><img src={qr} alt="UPI QR code" width={170} height={170} /><br /><span className="mut">Scan to pay {inr(paid)}</span></p>}
            <p className="mut" style={{ fontSize: '.85rem' }}>Demo: payment is not checked automatically. Tap the button after you have paid. The shop confirms it.</p></>}
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn full" disabled={!valid} onClick={place}>{valid ? `I have paid ${inr(paid)}. Place order` : 'Place order'}</button></aside></div>
      {lines.length > 0 && <button className="cartbar" onClick={() => document.getElementById('bill')?.scrollIntoView({ behavior: 'smooth' })}><span>{lines.length} item{lines.length > 1 ? 's' : ''}</span><b>{inr(total)}</b><span>View cart ↓</span></button>}</>}
    </div><Toast /></>;
}
