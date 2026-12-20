'use client';
import { FormEvent, useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { auth, firebaseReady } from '@/lib/firebase';
import { useAuth } from '@/context/AuthProvider';
export default function Account() {
  const { user } = useAuth(); const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!user) return null;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form), cur = String(f.get('cur')), nw = String(f.get('nw')), cf = String(f.get('cf')); setMsg(''); setErr('');
    if (nw.length < 8) { setErr('Use at least 8 characters.'); return; } if (nw !== cf) { setErr('The new passwords do not match.'); return; }
    setBusy(true);
    try { const u = auth.currentUser!; await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, cur)); await updatePassword(u, nw); setMsg('Password changed.'); form.reset(); }
    catch { setErr('The current password is wrong, or you need to sign in again first.'); }
    setBusy(false);
  }
  return <><h1>Your account</h1><div className="card"><p><b>{user.name}</b> · {user.role}<br /><span className="mut">{user.email}</span></p></div>
    {firebaseReady ? <form className="card" onSubmit={save} style={{ maxWidth: 420 }}><h2>Change password</h2>
      <label>Current password</label><input name="cur" type="password" required autoComplete="current-password" />
      <label style={{ marginTop: '.7rem' }}>New password (8+ characters)</label><input name="nw" type="password" required minLength={8} autoComplete="new-password" />
      <label style={{ marginTop: '.7rem' }}>Repeat new password</label><input name="cf" type="password" required minLength={8} autoComplete="new-password" />
      {err && <p className="err" role="alert">{err}</p>}{msg && <p className="up">{msg}</p>}<button className="btn" style={{ marginTop: '1rem' }} disabled={busy}>{busy ? 'Please wait' : 'Change password'}</button></form>
      : <div className="card"><p className="mut">Password changes work with real Firebase accounts. Demo accounts use fixed passwords.</p></div>}</>;
}
