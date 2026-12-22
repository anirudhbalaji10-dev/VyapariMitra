'use client';
import { FormEvent, useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db as fdb, firebaseReady } from '@/lib/firebase';
import { api } from '@/lib/api';
import { getOwnerName, getStaff, saveOwnerName, saveStaff, Staff, useAuth } from '@/context/AuthProvider';
function LocalEmployees() {
  const { user, rename } = useAuth(); const [nm, setNm] = useState<Record<string, string>>({}); const [on, setOn] = useState(''); const [ls, setLs] = useState<Staff[]>([]); const [err, setErr] = useState(''); const [pw, setPw] = useState<Record<string, string>>({});
  useEffect(() => { setLs(getStaff()); setOn(getOwnerName()); }, []);
  if (!user) return null; if (user.role !== 'owner') return <p>Only the owner can manage employees.</p>;
  const put = (n: Staff[]) => { setLs(n); saveStaff(n); };
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), em = String(f.get('email')).trim().toLowerCase(), p = String(f.get('pw'));
    if (p.length < 6) { setErr('Password needs at least 6 characters.'); return; } if (em === 'owner@vyaparimitra.in' || ls.some((x) => x.email === em)) { setErr('That email is already used.'); return; }
    put([...ls, { email: em, password: p, name: String(f.get('name')).trim(), active: true }]); setErr(''); e.currentTarget.reset();
  }
  return <><h1>Employees</h1><p className="mut">Employees can bill, view stock and manage customers. They cannot see costs or profit, or open purchases, expenses, reports and settings.</p>
    <div className="card row"><div><label>Owner name (shown in the menu and on bills)</label><input value={on} onChange={(e) => setOn(e.target.value)} /></div><button className="btn" onClick={() => { const n = on.trim(); if (!n) { setErr('Enter the owner name.'); return; } saveOwnerName(n); rename(n); setErr(''); }}>Save owner name</button></div>
    <p className="mut">Edit an employee&apos;s name in the table below and press Save. Bills already made keep the name used at the time.</p>
    <form className="card row" onSubmit={add}><div><label>Name</label><input name="name" required /></div><div><label>Login email</label><input name="email" type="email" required /></div><div><label>Password</label><input name="pw" type="text" required /></div><button className="btn">Add employee</button></form>
    {err && <p className="err">{err}</p>}
    <div className="card scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>New password</th><th></th></tr></thead><tbody>
      {ls.map((s) => <tr key={s.email}><td><div style={{ display: 'flex', gap: '.3rem' }}><input style={{ width: 150 }} aria-label={'Name of ' + s.email} value={nm[s.email] ?? s.name} onChange={(e) => setNm({ ...nm, [s.email]: e.target.value })} />{nm[s.email] !== undefined && nm[s.email].trim() !== '' && nm[s.email].trim() !== s.name && <button className="btn sm" onClick={() => { put(ls.map((x) => x.email === s.email ? { ...x, name: nm[s.email].trim() } : x)); const c = { ...nm }; delete c[s.email]; setNm(c); }}>Save</button>}</div></td><td>{s.email}</td><td className={s.active ? '' : 'red'}>{s.active ? 'Active' : 'Switched off'}</td>
        <td><div style={{ display: 'flex', gap: '.3rem' }}><input style={{ width: 120 }} aria-label={'New password for ' + s.name} value={pw[s.email] || ''} onChange={(e) => setPw({ ...pw, [s.email]: e.target.value })} /><button className="btn sm" onClick={() => { if ((pw[s.email] || '').length < 6) { setErr('Password needs at least 6 characters.'); return; } setErr(''); put(ls.map((x) => x.email === s.email ? { ...x, password: pw[s.email] } : x)); setPw({ ...pw, [s.email]: '' }); }}>Set</button></div></td>
        <td><button className="btn sm sec" onClick={() => put(ls.map((x) => x.email === s.email ? { ...x, active: !x.active } : x))}>{s.active ? 'Switch off' : 'Switch on'}</button><button className="btn sm danger" onClick={() => { if (confirm('Remove ' + s.name + '? They will no longer be able to sign in.')) put(ls.filter((x) => x.email !== s.email)); }}>Remove</button></td></tr>)}
      {!ls.length && <tr><td colSpan={5} className="mut">No employees yet.</td></tr>}</tbody></table></div></>;
}

type Emp = { uid: string; name: string; email: string; active: boolean; maxDisc?: number };
function FbEmployees() {
  const { user } = useAuth(); const [ls, setLs] = useState<Emp[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!user?.shopId) return; return onSnapshot(collection(fdb, `shops/${user.shopId}/members`), (s) => setLs(s.docs.filter((x) => x.data().role === 'employee').map((x) => ({ uid: x.id, name: x.data().name, email: x.data().email, active: x.data().active !== false, maxDisc: x.data().maxDiscountPct })))); }, [user?.shopId]);
  if (!user) return null; if (user.role !== 'owner') return <p>Only the owner can manage employees.</p>;
  const act = async (body: object) => { setBusy(true); try { await api('/api/employees', body); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed'); } setBusy(false); };
  return <><h1>Employees</h1><p className="mut">Each employee signs in with their own email and password. They can use "Forgot password?" on the sign-in page to reset it.</p>
    <form className="card row" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), el = e.currentTarget; act({ action: 'create', name: String(f.get('name')).trim(), email: String(f.get('email')).trim(), password: String(f.get('pw')) }).then(() => el.reset()); }}>
      <div><label>Name</label><input name="name" required /></div><div><label>Login email</label><input name="email" type="email" required /></div><div><label>Password (8+ characters)</label><input name="pw" type="text" required minLength={8} /></div><button className="btn" disabled={busy}>Add employee</button></form>
    {err && <p className="err">{err}</p>}
    <div className="card scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Max discount %</th><th>Status</th><th></th></tr></thead><tbody>
      {ls.map((s) => <tr key={s.uid}><td><b>{s.name}</b></td><td>{s.email}</td><td><input type="number" min="0" max="100" style={{ width: 70 }} aria-label={'Maximum discount for ' + s.name} defaultValue={s.maxDisc ?? 5} onBlur={(e) => { const v = Number(e.target.value); if (v !== (s.maxDisc ?? 5) && v >= 0 && v <= 100) act({ action: 'discount', uid: s.uid, pct: v }); }} /></td><td className={s.active ? '' : 'red'}>{s.active ? 'Active' : 'Switched off'}</td>
        <td><button className="btn sm sec" disabled={busy} onClick={() => act({ action: 'toggle', uid: s.uid, active: !s.active })}>{s.active ? 'Switch off' : 'Switch on'}</button><button className="btn sm danger" disabled={busy} onClick={() => { if (confirm('Remove ' + s.name + '? Their login is deleted and cannot be undone.')) act({ action: 'remove', uid: s.uid }); }}>Remove</button></td></tr>)}
      {!ls.length && <tr><td colSpan={4} className="mut">No employees yet.</td></tr>}</tbody></table></div></>;
}
export default function Employees() { return firebaseReady ? <FbEmployees /> : <LocalEmployees />; }
