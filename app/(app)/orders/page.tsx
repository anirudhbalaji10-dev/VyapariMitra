'use client';
import Empty from '@/components/Empty';
import Skeleton from '@/components/Skeleton';
import { useState } from 'react';
import { inr, Order, ORDER_LABEL, useDB } from '@/lib/store';
import { confirmPayment, updateOrder, useOrders } from '@/lib/orders';
import { useAuth } from '@/context/AuthProvider';
const NEXT: Record<string, [Order['status'], string] | undefined> = { placed: ['preparing', 'Start preparing'], preparing: ['ready', 'Mark ready'], ready: ['completed', 'Mark done (handed over)'] };
export default function Orders() {
  const d = useDB(); const { user } = useAuth(); const [err, setErr] = useState(''); const [f, setF] = useState('open'); const orders = useOrders('staff');
  if (!d || !user) return <Skeleton />;
  const list = orders.filter((o) => f === 'all' || (o.status !== 'completed' && o.status !== 'cancelled'));
  const go = async (fn: () => void | Promise<void>) => { try { await fn(); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not update the order'); } };
  return <><h1>Customer orders</h1><p className="mut">Marking an order done creates the bill and takes the items out of stock.</p>
    <div className="row"><div style={{ maxWidth: 220 }}><label>Show</label><select value={f} onChange={(e) => setF(e.target.value)}><option value="open">Open orders</option><option value="all">All orders</option></select></div></div>
    {err && <p className="err" role="alert">{err}</p>}
    {list.map((o) => { const nx = NEXT[o.status], open = o.status !== 'completed' && o.status !== 'cancelled';
      return <div className="card" key={o.id}><b>{o.no}</b> · {o.customerName} · {new Date(o.t).toLocaleString('en-IN')} · <b className={o.status === 'cancelled' ? 'red' : o.status === 'ready' ? '' : 'amb'}>{ORDER_LABEL[o.status]}</b>
        <div className="mut">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</div>{o.note && <div>Note: {o.note}</div>}<div>{o.delivery === 'delivery' ? 'Home delivery to: ' + (o.address || '') : 'Pickup at the shop'}</div>
        <p>Total <b>{inr(o.totalPaise)}</b> · Paid online <b>{inr(o.paidPaise)}</b> {o.verified ? '(confirmed)' : <span className="amb">(not yet confirmed)</span>} · Balance to collect <b>{inr(o.totalPaise - o.paidPaise)}</b></p>
        {open && <div className="row" style={{ marginBottom: 0 }}>{nx && <button className="btn sm" onClick={() => go(() => updateOrder(o, nx[0], user.name))}>{nx[1]}</button>}
          {!o.verified && <button className="btn sm sec" onClick={() => go(() => confirmPayment(o))}>Confirm payment received</button>}
          {o.status !== 'ready' && <button className="btn sm danger" onClick={() => go(() => updateOrder(o, 'cancelled', user.name))}>Reject order</button>}</div>}</div>; })}
    {!list.length && <Empty title="No orders yet" text="Orders placed by customers appear here." />}</>;
}
