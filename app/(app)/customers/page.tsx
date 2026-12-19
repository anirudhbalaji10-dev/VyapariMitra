'use client';
import { FormEvent, useState } from 'react';
import { addCustomer, inr, recordPayment, updateCustomer, useDB } from '@/lib/store';
const L: Record<string, string> = { credit_given: 'Credit given', payment_received: 'Payment received', credit_reversed: 'Credit reversed (refund)' };
export default function Customers() {
  const d = useDB(); const [sel, setSel] = useState(''); const [amt, setAmt] = useState(''); const [err, setErr] = useState(''); const [ed, setEd] = useState('');
  if (!d) return null; const c = d.customers.find((x) => x.id === sel), ec = d.customers.find((x) => x.id === ed);
  function add(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const n = String(f.get('name')).trim(); if (!n) return; const v = { name: n, phone: String(f.get('phone')).trim(), address: String(f.get('address')).trim() }; if (ed) { updateCustomer(ed, v); setEd(''); } else addCustomer(v); e.currentTarget.reset(); }
  return <><h1>Customers and khata</h1><p className="mut">Total credit outstanding: <b>{inr(d.customers.reduce((a, x) => a + x.balancePaise, 0))}</b>. Credit is money owed to you, not sales received.</p>
    <form className="card row" key={ed} onSubmit={add}><div><label>Name</label><input name="name" required defaultValue={ec?.name} /></div><div><label>Phone</label><input name="phone" type="tel" defaultValue={ec?.phone} /></div><div><label>Address</label><input name="address" defaultValue={ec?.address} /></div><button className="btn">{ec ? 'Save changes' : 'Add customer'}</button>{ec && <button type="button" className="link" onClick={() => setEd('')}>Cancel</button>}</form>
    <div className="card scroll"><table><thead><tr><th>Customer</th><th>Phone</th><th>Outstanding</th><th></th></tr></thead><tbody>
      {d.customers.map((x) => <tr key={x.id}><td><b>{x.name}</b></td><td>{x.phone || '-'}</td><td className={x.balancePaise > 0 ? 'amb' : ''}>{inr(x.balancePaise)}</td><td><button className="link" onClick={() => { setSel(x.id); setErr(''); }}>Open ledger</button><button className="link" onClick={() => { setEd(x.id); window.scrollTo(0, 0); }}>Edit</button></td></tr>)}
      {!d.customers.length && <tr><td colSpan={4} className="mut">No customers yet. Add one to sell on credit.</td></tr>}</tbody></table></div>
    {c && <div className="card"><h2>{c.name}: ledger</h2><p>Outstanding: <b>{inr(c.balancePaise)}</b></p>{c.phone && c.balancePaise > 0 && <p><a className="btn sec sm" target="_blank" rel="noreferrer" href={'https://wa.me/91' + c.phone.replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(`Namaste ${c.name}, your pending balance at ${d.settings.shop} is ${inr(c.balancePaise)}. Please pay when convenient. Thank you.`)}>Send WhatsApp reminder</a></p>}
      <div className="row"><div><label>Payment received (₹)</label><input type="number" min="0" step="0.5" value={amt} onChange={(e) => setAmt(e.target.value)} /></div>
        <button className="btn" onClick={() => { try { recordPayment(c.id, Math.round((parseFloat(amt) || 0) * 100)); setAmt(''); setErr(''); } catch (x) { setErr(x instanceof Error ? x.message : 'Failed'); } }}>Record payment</button></div>
      {err && <p className="err">{err}</p>}
      {d.ledger.filter((l) => l.customerId === c.id).reverse().map((l) => <div key={l.id}>{new Date(l.t).toLocaleString('en-IN')} · {L[l.type] || l.type} · <b>{inr(l.amountPaise)}</b> {l.ref && '· ' + l.ref}</div>)}
      <h2 style={{ marginTop: '1rem' }}>Purchase history</h2>{d.sales.filter((s) => s.customerId === c.id).map((s) => <div key={s.id}>{s.billNo} · {inr(s.totalPaise)} · {s.method}{s.refunded ? ' · refunded' : ''}</div>)}</div>}</>;
}
