'use client';
import Skeleton from '@/components/Skeleton';
import { FormEvent, useState } from 'react';
import { exportData, importData, saveSettings, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
import { firebaseReady } from '@/lib/firebase';
import { publishCatalog } from '@/lib/orders';
export default function SettingsPage() {
  const d = useDB(); const { user } = useAuth(); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can change settings.</p>; const s = d.settings;
  function save(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) || '').trim(); saveSettings({ ...s, shop: g('shop') || 'My Kirana Store', address: g('address'), phone: g('phone'), gstin: g('gstin').toUpperCase(), upi: g('upi'), accent: g('accent') }); setMsg('Saved. New receipts will use these details.'); setErr(''); }
  return <><h1>Settings</h1>
    <form className="card" key={s.shop + s.upi} onSubmit={save}><h2>Shop details (shown on receipts)</h2>
      <div className="row"><div><label>Shop name</label><input name="shop" defaultValue={s.shop} required /></div><div><label>Phone</label><input name="phone" defaultValue={s.phone} /></div></div>
      <div className="row"><div><label>Address</label><input name="address" defaultValue={s.address} /></div><div><label>GSTIN (optional)</label><input name="gstin" defaultValue={s.gstin} maxLength={15} /></div><div><label>UPI ID for QR (e.g. shop@upi)</label><input name="upi" defaultValue={s.upi} /></div><div className="desk"><label>Accent colour (desktop only)</label><input name="accent" type="color" defaultValue={s.accent || '#1F5A3A'} style={{ padding: 2 }} /></div></div>
      <button className="btn">Save</button></form>
    <div className="card"><h2>Receipt logo</h2>{s.logo && <p><img src={s.logo} alt="Your logo" height={60} /></p>}<div className="row"><input type="file" accept="image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 150000) { setErr('The logo must be under 150 KB.'); return; } const r = new FileReader(); r.onload = () => { saveSettings({ ...s, logo: String(r.result) }); setMsg('Logo saved.'); setErr(''); }; r.readAsDataURL(f); }} />{s.logo && <button className="btn sec sm" onClick={() => saveSettings({ ...s, logo: undefined })}>Remove logo</button>}</div></div>
    {firebaseReady && user.shopId && <div className="card"><h2>Online ordering</h2><p className="mut">Customers see the products from this device. Publish once, and later changes are sent automatically while the app is open here. Use the same device for billing and orders.</p><button className="btn" onClick={() => publishCatalog(user.shopId!, d).then(() => { try { localStorage.setItem('vm-publish', user.shopId!); } catch {} setMsg('Products published. Customers can order now.'); setErr(''); }).catch(() => setErr('Could not publish. Check your internet and that the Firestore rules are deployed.'))}>Publish my products</button></div>}
    <div className="card"><h2>Backup and restore</h2><p className="mut">Your data lives in this browser. Download a backup regularly. It covers products, bills, customers, expenses, purchases and settings, but not employee logins.</p>
      <button className="btn" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' })); a.download = 'vyaparimitra-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); }}>Download backup</button>
      <div style={{ marginTop: '1rem' }}><label>Restore from a backup file (replaces current data)</label><input type="file" accept="application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then((t) => { try { importData(t); setMsg('Backup restored.'); setErr(''); } catch (x) { setErr(x instanceof Error ? x.message : 'Restore failed'); } }); }} /></div></div>
    {msg && <p className="ok" style={{ color: 'var(--green)' }}>{msg}</p>}{err && <p className="err">{err}</p>}</>;
}
