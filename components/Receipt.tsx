'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { inr, Sale, useDB } from '@/lib/store';
export default function Receipt({ s }: { s: Sale }) {
  const d = useDB(); const [qr, setQr] = useState(''); const st = d?.settings;
  useEffect(() => {
    if (st?.upi && s.method === 'upi' && !s.refunded) QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(st.upi)}&pn=${encodeURIComponent(st.shop)}&am=${(s.totalPaise / 100).toFixed(2)}&cu=INR&tn=${s.billNo}`, { width: 170, margin: 1 }).then(setQr).catch(() => setQr(''));
    else setQr('');
  }, [st?.upi, st?.shop, s]);
  if (!st) return null;
  const g: Record<number, [number, number]> = {};
  s.items.forEach((i) => { if (i.gstBps) { const t = Math.round((i.netPaise * i.gstBps) / (10000 + i.gstBps)), a = g[i.gstBps] || [0, 0]; g[i.gstBps] = [a[0] + i.netPaise - t, a[1] + t]; } });
  const ph = d?.customers.find((c) => c.id === s.customerId)?.phone.replace(/\D/g, '').slice(-10);
  const wa = (ph ? 'https://wa.me/91' + ph : 'https://wa.me/') + '?text=' + encodeURIComponent(`${st.shop}\nBill ${s.billNo}\n${s.items.map((i) => `${i.name} x ${i.qty}`).join(', ')}\nTotal: ${inr(s.totalPaise)}\nThank you, visit again!`);
  return <div className="card receipt">{st.logo && <p className="center" style={{ margin: 0 }}><img src={st.logo} alt="" height={48} /></p>}<h2 className="center" style={{ marginBottom: 0 }}>{st.shop}</h2>
    <p className="mut center" style={{ margin: 0, fontSize: '.85rem' }}>{st.address}{st.phone && ' · ' + st.phone}{st.gstin && <><br />GSTIN: {st.gstin}</>}</p>
    {s.refunded && <p className="err center"><b>REFUNDED</b></p>}{!!s.retPaise && !s.refunded && <p className="err center">Partly returned: {inr(s.retPaise)} refunded</p>}
    <p className="mut center">{st.gstin ? 'Tax invoice ' : ''}{s.billNo} · {new Date(s.t).toLocaleString('en-IN')}{s.customer ? ' · ' + s.customer : ''}</p>
    <table><tbody>{s.items.map((i) => <tr key={i.productId}><td>{i.name}<br /><span className="mut">{i.qty} × {inr(i.unitPaise)}{i.hsn ? ' · HSN ' + i.hsn : ''}</span></td><td style={{ textAlign: 'right' }}>{inr(Math.round(i.unitPaise * i.qty))}</td></tr>)}</tbody></table>
    <div className="tot"><span>Subtotal</span><span>{inr(s.subtotalPaise)}</span></div>
    {s.discountPaise > 0 && <div className="tot"><span>Discount</span><span>− {inr(s.discountPaise)}</span></div>}
    <div className="tot"><b>Total</b><b className="big">{inr(s.totalPaise)}</b></div>
    {Object.entries(g).map(([r, [tx, t]]) => <div key={r} className="mut" style={{ fontSize: '.85rem' }}>GST {+r / 100}%: taxable {inr(tx)} · CGST {inr(Math.round(t / 2))} · SGST {inr(t - Math.round(t / 2))}</div>)}
    <p className="mut">Prices include GST of {inr(s.taxPaise)}. Paid by {s.method}. Served by {s.by}.</p>
    {qr && <p className="center"><img src={qr} alt="UPI QR code" width={170} height={170} /><br /><span className="mut">Scan to pay {inr(s.totalPaise)}</span></p>}
    <button className="btn sec full noprint" onClick={() => window.print()}>Print or save as PDF</button>
    <button className="btn sec full noprint" style={{ marginTop: '.5rem' }} onClick={() => { const st = document.createElement('style'); st.textContent = '@page{size:58mm auto;margin:2mm}.receipt{width:54mm!important;max-width:54mm!important;font-size:11px!important}'; document.head.appendChild(st); window.addEventListener('afterprint', () => st.remove(), { once: true }); window.print(); }}>Print 58 mm thermal</button>
    <a className="btn full noprint" style={{ marginTop: '.5rem', textAlign: 'center' }} href={wa} target="_blank" rel="noreferrer">Share on WhatsApp</a></div>;
}
