'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';
export default function Login() {
  const { login } = useAuth(); const r = useRouter(); const [err, setErr] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const m = login(String(f.get('email')), String(f.get('password'))); if (m) setErr(m); else { let role = ''; try { role = JSON.parse(localStorage.getItem('vm-session') || '{}').role; } catch {} r.replace(role === 'customer' ? '/shop' : '/'); } }
  return <div className="login"><div className="hero"><h1>VyapariMitra</h1><p style={{ fontSize: '1.2rem', opacity: .9 }}>Your Smart Business Partner</p>
    <p style={{ opacity: .8 }}>Fast billing, live stock, khata and daily profit, all in one place for your shop.</p></div>
    <div className="formside"><form className="card" style={{ width: '100%', maxWidth: 380 }} onSubmit={submit}><h2>Sign in</h2><label>Email</label><input name="email" type="email" required autoComplete="username" />
      <label style={{ marginTop: '.7rem' }}>Password</label><input name="password" type="password" required autoComplete="current-password" />
      {err && <p className="err" role="alert">{err}</p>}<button className="btn full" style={{ marginTop: '1rem' }}>Sign in</button>
      <p className="mut" style={{ fontSize: '.85rem' }}>Data is saved in this browser only.</p></form></div></div>;
}
