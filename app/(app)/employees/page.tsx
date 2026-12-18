'use client';
import { FormEvent, useEffect, useState } from 'react';
import { getStaff, saveStaff, Staff, useAuth } from '@/context/AuthProvider';
export default function Employees() {
  const { user } = useAuth(); const [ls, setLs] = useState<Staff[]>([]); const [err, setErr] = useState(''); const [pw, setPw] = useState<Record<string, string>>({});
  useEffect(() => setLs(getStaff()), []);
  if (!user) return null; if (user.role !== 'owner') return <p>Only the owner can manage employees.</p>;
  const put = (n: Staff[]) => { setLs(n); saveStaff(n); };
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), em = String(f.get('email')).trim().toLowerCase(), p = String(f.get('pw'));
    if (p.length < 6) { setErr('Password needs at least 6 characters.'); return; } if (em === 'owner@vyaparimitra.in' || ls.some((x) => x.email === em)) { setErr('That email is already used.'); return; }
    put([...ls, { email: em, password: p, name: String(f.get('name')).trim(), active: true }]); setErr(''); e.currentTarget.reset();
  }
  return <><h1>Employees</h1><p className="mut">Employees can bill, view stock and manage customers. They cannot see costs or profit, or open purchases, expenses, reports and settings.</p>
    <form className="card row" onSubmit={add}><div><label>Name</label><input name="name" required /></div><div><label>Login email</label><input name="email" type="email" required /></div><div><label>Password</label><input name="pw" type="text" required /></div><button className="btn">Add employee</button></form>
    {err && <p className="err">{err}</p>}
    <div className="card scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>New password</th><th></th></tr></thead><tbody>
      {ls.map((s) => <tr key={s.email}><td><b>{s.name}</b></td><td>{s.email}</td><td className={s.active ? '' : 'red'}>{s.active ? 'Active' : 'Switched off'}</td>
        <td><div style={{ display: 'flex', gap: '.3rem' }}><input style={{ width: 120 }} aria-label={'New password for ' + s.name} value={pw[s.email] || ''} onChange={(e) => setPw({ ...pw, [s.email]: e.target.value })} /><button className="btn sm" onClick={() => { if ((pw[s.email] || '').length < 6) { setErr('Password needs at least 6 characters.'); return; } setErr(''); put(ls.map((x) => x.email === s.email ? { ...x, password: pw[s.email] } : x)); setPw({ ...pw, [s.email]: '' }); }}>Set</button></div></td>
        <td><button className="link" onClick={() => put(ls.map((x) => x.email === s.email ? { ...x, active: !x.active } : x))}>{s.active ? 'Switch off' : 'Switch on'}</button><button className="link" onClick={() => put(ls.filter((x) => x.email !== s.email))}>Remove</button></td></tr>)}
      {!ls.length && <tr><td colSpan={5} className="mut">No employees yet.</td></tr>}</tbody></table></div></>;
}
