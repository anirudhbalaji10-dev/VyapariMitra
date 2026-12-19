'use client';
import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, BookUser, Boxes, History, LayoutDashboard, LogOut, Moon, Receipt, Settings, Sparkles, Sun, Truck, UserCog, Wallet } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { Lang, t } from '@/lib/i18n';
const NAV = [['/', 'dashboard', false, LayoutDashboard], ['/billing', 'billing', false, Receipt], ['/inventory', 'inventory', false, Boxes], ['/purchases', 'purchases', true, Truck], ['/customers', 'customers', false, BookUser], ['/sales', 'sales', false, History], ['/expenses', 'expenses', true, Wallet], ['/reports', 'reports', true, BarChart3], ['/ai', 'ai', true, Sparkles], ['/employees', 'employees', true, UserCog], ['/settings', 'settings', true, Settings]] as const;
export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth(); const r = useRouter(); const path = usePathname();
  const [lang, setLang] = useState<Lang>('en'); const [dark, setDark] = useState(false); const [open, setOpen] = useState(false);
  useEffect(() => { if (!loading && !user) r.replace('/login'); }, [loading, user, r]);
  useEffect(() => { try { const l = localStorage.getItem('vm-lang'); if (l === 'kn' || l === 'hi') setLang(l); if (localStorage.getItem('vm-theme') === 'dark') { setDark(true); document.documentElement.dataset.theme = 'dark'; } } catch {} }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open]);
  if (loading || !user) return <div className="auth"><p>Loading</p></div>;
  const owner = user.role === 'owner', cur = NAV.find((n) => n[0] === path), lk = { color: '#fff', display: 'inline-flex', gap: '.3rem', alignItems: 'center' } as const;
  return <div className="shell">
    <header className="topbar"><button className="logobtn" aria-label="Open menu" aria-expanded={open} aria-controls="sidemenu" onClick={() => setOpen(true)}><img src="/icon.svg" alt="" width={40} height={40} /></button><span className="ttl">{cur ? t(lang, cur[1]) : 'VyapariMitra'}</span></header>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}
    <nav id="sidemenu" className={'side' + (open ? ' open' : '')} aria-label="Main"><div className="brand">VyapariMitra</div>
      {NAV.filter((n) => owner || !n[2]).map(([h, k, , Icon]) => <Link key={h} href={h} className={path === h ? 'on' : ''}><Icon size={18} />{t(lang, k)}</Link>)}
      <div className="who">{user.name} ({user.role})<br /><select aria-label="Language" value={lang} style={{ margin: '.4rem 0' }} onChange={(e) => { const l = e.target.value as Lang; setLang(l); try { localStorage.setItem('vm-lang', l); } catch {} window.dispatchEvent(new Event('vm-lang')); }}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिन्दी</option></select>
        <br /><button className="link" style={lk} onClick={() => { const n = !dark; setDark(n); document.documentElement.dataset.theme = n ? 'dark' : 'light'; try { localStorage.setItem('vm-theme', n ? 'dark' : 'light'); } catch {} }}>{dark ? <Sun size={15} /> : <Moon size={15} />}{dark ? 'Light mode' : 'Dark mode'}</button>
        <br /><button className="link" style={lk} onClick={logout}><LogOut size={15} />{t(lang, 'signout')}</button></div></nav>
    <main className="content">{children}</main></div>;
}
