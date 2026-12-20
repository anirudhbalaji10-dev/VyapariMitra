'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, demoAllowed, firebaseReady } from '@/lib/firebase';
import { useAuth } from '@/context/AuthProvider';
export default function Login() {
  const { login, registerOwner, registerCustomer } = useAuth(); const r = useRouter();
  const [mode, setMode] = useState<'in' | 'owner' | 'customer'>('in'); const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) || '').trim(); setBusy(true); setErr(''); setMsg('');
    const email = g('email'), password = String(f.get('password'));
    const m = mode === 'in' ? await login(email, password) : mode === 'owner' ? await registerOwner({ email, password, ownerName: g('name'), shopName: g('shop'), phone: g('phone'), address: g('address') }) : await registerCustomer({ email, password, name: g('name'), phone: g('phone') });
    setBusy(false); if (m) { setErr(m); return; }
    let role = ''; try { role = JSON.parse(localStorage.getItem('vm-session') || '{}').role; } catch {} r.replace(role === 'customer' ? '/shop' : '/');
  }
  async function reset(form: HTMLFormElement | null) {
    const email = String(new FormData(form!).get('email') || '').trim(); if (!email) { setErr('Enter your email first.'); return; }
    try { await sendPasswordResetEmail(auth, email); setMsg('Password reset link sent. Check your email.'); setErr(''); } catch { setErr('Could not send the reset link.'); }
  }
  return <div className="login"><div className="hero"><h1>VyapariMitra</h1><p style={{ fontSize: '1.2rem', opacity: .9 }}>Your Smart Business Partner</p>
    <p style={{ opacity: .8 }}>Fast billing, live stock, khata and daily profit, all in one place for your shop.</p></div>
    <div className="formside"><form className="card" style={{ width: '100%', maxWidth: 400 }} onSubmit={submit}>
      <h2>{mode === 'in' ? 'Sign in' : mode === 'owner' ? 'Create your shop' : 'Customer sign up'}</h2>
      {!firebaseReady && <p className={demoAllowed ? 'mut' : 'err'} style={{ fontSize: '.85rem' }}>{demoAllowed ? 'Demo mode: Firebase is not set up, so the fixed demo accounts are used.' : 'This site is not set up yet: the Firebase settings are missing, so sign-in is switched off.'}</p>}
      {mode !== 'in' && <><label>Your name</label><input name="name" required />{mode === 'owner' && <><label style={{ marginTop: '.7rem' }}>Shop name</label><input name="shop" required /><label style={{ marginTop: '.7rem' }}>Shop address</label><input name="address" required /></>}
        <label style={{ marginTop: '.7rem' }}>Phone</label><input name="phone" type="tel" required minLength={8} /></>}
      <label style={{ marginTop: '.7rem' }}>Email</label><input name="email" type="email" required autoComplete="username" />
      <label style={{ marginTop: '.7rem' }}>Password</label><input name="password" type="password" required minLength={mode === 'in' ? 1 : 8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
      {err && <p className="err" role="alert">{err}</p>}{msg && <p style={{ color: 'var(--green)' }}>{msg}</p>}
      <button className="btn full" style={{ marginTop: '1rem' }} disabled={busy}>{busy ? 'Please wait' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      {firebaseReady && mode === 'in' && <button type="button" className="link" onClick={(e) => reset(e.currentTarget.form)}>Forgot password?</button>}
      {firebaseReady && <p className="mut" style={{ fontSize: '.9rem' }}>{mode !== 'in' ? <button type="button" className="link" onClick={() => setMode('in')}>Back to sign in</button> : <><button type="button" className="link" onClick={() => setMode('owner')}>I own a shop: create it</button><br /><button type="button" className="link" onClick={() => setMode('customer')}>I am a customer: sign up</button></>}</p>}
    </form></div></div>;
}
