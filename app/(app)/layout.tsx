'use client';
import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, BookUser, Boxes, History, LayoutDashboard, LogOut, Receipt, Settings, Sparkles, Truck, UserCog, Wallet } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { Lang, t } from '@/lib/i18n';
const NAV = [['/', 'dashboard', false, LayoutDashboard], ['/billing', 'billing', false, Receipt], ['/inventory', 'inventory', false, Boxes], ['/purchases', 'purchases', true, Truck], ['/customers', 'customers', false, BookUser], ['/sales', 'sales', false, History], ['/expenses', 'expenses', true, Wallet], ['/reports', 'reports', true, BarChart3], ['/ai', 'ai', true, Sparkles], ['/employees', 'employees', true, UserCog], ['/settings', 'settings', true, Settings]] as const;
export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth(); const r = useRouter(); const path = usePathname(); const [lang, setLang] = useState<Lang>('en');
  useEffect(() => { if (!loading && !user) r.replace('/login'); }, [loading, user, r]);
  useEffect(() => { try { const l = localStorage.getItem('vm-lang'); if (l === 'kn' || l === 'hi') setLang(l); } catch {} }, []);
  if (loading || !user) return <div className="auth"><p>Loading</p></div>;
  const owner = user.role === 'owner';
  return <div className="shell"><nav className="side" aria-label="Main"><div className="brand">VyapariMitra</div>
    {NAV.filter((n) => owner || !n[2]).map(([h, k, , Icon]) => <Link key={h} href={h} className={path === h ? 'on' : ''}><Icon size={18} />{t(lang, k)}</Link>)}
    <div className="who">{user.name} ({user.role})<br /><select aria-label="Language" value={lang} style={{ margin: '.4rem 0' }} onChange={(e) => { const l = e.target.value as Lang; setLang(l); try { localStorage.setItem('vm-lang', l); } catch {} }}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिन्दी</option></select>
      <br /><button className="link" style={{ color: '#fff', display: 'inline-flex', gap: '.3rem', alignItems: 'center' }} onClick={logout}><LogOut size={15} />{t(lang, 'signout')}</button></div></nav>
    <main className="content">{children}</main></div>;
}
