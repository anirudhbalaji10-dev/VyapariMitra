'use client';
import Skeleton from '@/components/Skeleton';
import Empty from '@/components/Empty';
import { inr, saveSettings, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
export default function Suppliers() {
  const d = useDB(); const { user } = useAuth();
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can view suppliers.</p>;
  const info = d.settings.suppliers || {}, names = Array.from(new Set(d.purchases.map((p) => p.supplier)));
  return <><h1>Suppliers</h1><p className="mut">Suppliers appear here after you record a purchase. Add a phone number to message them on WhatsApp.</p>
    {names.length ? <div className="card scroll"><table><thead><tr><th>Supplier</th><th>Purchases</th><th>Total bought</th><th>You owe</th><th>Last purchase</th><th>Phone</th><th></th></tr></thead><tbody>
      {names.map((n) => { const ps = d.purchases.filter((p) => p.supplier === n), owe = ps.filter((p) => p.status === 'received' && !p.paid).reduce((a, p) => a + p.totalPaise, 0), ph = info[n]?.phone || '';
        return <tr key={n}><td><b>{n}</b></td><td>{ps.length}</td><td>{inr(ps.reduce((a, p) => a + p.totalPaise, 0))}</td><td className={owe ? 'amb' : ''}>{inr(owe)}</td><td>{new Date(Math.max(...ps.map((p) => p.t))).toLocaleDateString('en-IN')}</td>
          <td><input style={{ width: 130 }} defaultValue={ph} aria-label={'Phone of ' + n} onBlur={(e) => { const v = e.target.value.trim(); if (v !== ph) saveSettings({ ...d.settings, suppliers: { ...info, [n]: { phone: v } } }); }} /></td>
          <td>{ph && <a className="btn sm" target="_blank" rel="noreferrer" href={'https://wa.me/91' + ph.replace(/\D/g, '').slice(-10)}>WhatsApp</a>}</td></tr>; })}</tbody></table></div>
      : <Empty title="No suppliers yet" text="Record a purchase and the supplier is listed here." href="/purchases" label="Record a purchase" />}</>;
}
