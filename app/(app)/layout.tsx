'use client';
import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, ClipboardList, KeyRound, ScrollText, BarChart3, BookUser, Boxes, History, LayoutDashboard, LogOut, Moon, Receipt, Settings, Sparkles, Sun, Truck, UserCog, Wallet } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { Lang, t } from '@/lib/i18n';
import { setActor, useDB } from '@/lib/store';
import { publishCatalog, useOrders } from '@/lib/orders';
import { firebaseReady } from '@/lib/firebase';
import { startSync, stopSync, syncDetail, useSyncState } from '@/lib/sync';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
const NAV = [['/', 'dashboard', false, LayoutDashboard], ['/billing', 'billing', false, Receipt], ['/inventory', 'inventory', false, Boxes], ['/purchases', 'purchases', true, Truck], ['/suppliers', 'suppliers', true, Building2], ['/customers', 'customers', false, BookUser], ['/sales', 'sales', false, History], ['/orders', 'orders', false, ClipboardList], ['/expenses', 'expenses', true, Wallet], ['/reports', 'reports', true, BarChart3], ['/ai', 'ai', true, Sparkles], ['/employees', 'employees', true, UserCog], ['/settings', 'settings', true, Settings], ['/activity', 'activity', true, ScrollText], ['/account', 'account', false, KeyRound]] as const;
export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth(); const r = useRouter(); const path = usePathname(); const d = useDB(); const orders = useOrders('staff'); const sync = useSyncState();
  const [lang, setLang] = useState<Lang>('en'); const [dark, setDark] = useState(false); const [open, setOpen] = useState(false); const [big, setBig] = useState(false);
  useEffect(() => { if (!loading && !user) r.replace('/login'); else if (user?.role === 'customer') r.replace('/shop'); }, [loading, user, r]);
  useEffect(() => { try { const l = localStorage.getItem('vm-lang'); if (l === 'kn' || l === 'hi') setLang(l); if (localStorage.getItem('vm-theme') === 'dark') { setDark(true); document.documentElement.dataset.theme = 'dark'; } } catch {} }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { try { if (localStorage.getItem('vm-big')) { setBig(true); document.documentElement.dataset.big = '1'; } } catch {} }, []);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 861px)');
    const apply = () => { const el = document.documentElement; if (d?.settings.accent && mq.matches) el.style.setProperty('--green', d.settings.accent); else el.style.removeProperty('--green'); };
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply);
  }, [d?.settings.accent]);
  useEffect(() => { if (!firebaseReady || !user?.shopId || user.role === 'customer') return; startSync(user.shopId, user.role); return () => stopSync(); }, [user?.shopId, user?.role]);
  useEffect(() => { setActor(user?.name || ''); }, [user?.name]);
  const held: Record<string, number> = {}; orders.filter((o) => ['placed', 'preparing', 'ready'].includes(o.status)).forEach((o) => o.items.forEach((i) => { held[i.productId] = (held[i.productId] || 0) + i.qty; }));
  const sig = d ? JSON.stringify([d.settings.shop, d.settings.address, d.settings.phone, d.settings.upi, d.settings.hours, d.products.map((p) => [p.id, p.name, p.pricePaise, p.stock, p.archived, p.unit, p.category]), held]) : '';
  useEffect(() => {
    if (!firebaseReady || !d || !user?.shopId || user.role === 'customer') return; if (sync !== 'ready') return;
    const t = setTimeout(() => { publishCatalog(user.shopId!, d, held).catch(() => {}); }, 2500); return () => clearTimeout(t);
  }, [sig, user?.shopId, sync]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open]);
  if (loading || !user || user.role === 'customer') return <div className="auth"><p>Loading</p></div>;
  if (firebaseReady && !user.shopId) return <div className="auth"><div className="card center"><h2>No shop is linked to this account</h2><p className="mut">Sign out, then create a shop with "I own a shop: create it", or ask the shop owner to add you as an employee.</p><button className="btn" onClick={logout}>Sign out</button></div></div>;
  if (firebaseReady && sync !== 'ready') return <div className="auth"><div className="card center">{sync === 'error' ? <><h2>Could not load your shop data</h2><p className="mut">Check your internet connection and that the Firestore rules are deployed, then try again.</p><p className="err" style={{ textAlign: 'left', wordBreak: 'break-word' }}>Details: {syncDetail()}</p><button className="btn" onClick={() => location.reload()}>Try again</button> <button className="btn sm sec" onClick={logout}>Sign out</button></> : <><h2>Loading your shop data</h2><p className="mut">Syncing with the cloud. This should take a few seconds.</p><Skeleton /><button className="btn sm sec" onClick={logout}>Sign out</button></>}</div></div>;
  const toggleDark = () => { const n = !dark; setDark(n); document.documentElement.dataset.theme = n ? 'dark' : 'light'; try { localStorage.setItem('vm-theme', n ? 'dark' : 'light'); } catch {} };
  const toggleBig = () => { const n = !big; setBig(n); if (n) document.documentElement.dataset.big = '1'; else delete document.documentElement.dataset.big; try { localStorage.setItem('vm-big', n ? '1' : ''); } catch {} };
  const today = new Date().toISOString().slice(0, 10), bad: Record<string, number> = { '/inventory': (d?.products || []).filter((p) => !p.archived && (p.stock <= p.min || (p.expiry && p.expiry <= today))).length, '/customers': (d?.customers || []).filter((c) => c.balancePaise > 0).length, '/orders': orders.filter((o) => o.status === 'placed').length };
  const owner = user.role === 'owner', cur = NAV.find((n) => n[0] === path), lk = { color: '#fff', display: 'inline-flex', gap: '.3rem', alignItems: 'center' } as const;
  return <div className="shell">
    <header className="topbar"><button className="logobtn" aria-label="Open menu" aria-expanded={open} aria-controls="sidemenu" onClick={() => setOpen(true)}><img src="/icon.svg" alt="" width={40} height={40} /></button><span className="ttl">{cur ? t(lang, cur[1]) : 'VyapariMitra'}</span><button className="tbtn" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleDark}>{dark ? <Sun size={18} /> : <Moon size={18} />}<span>{dark ? 'Light' : 'Dark'}</span></button></header>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}
    <nav id="sidemenu" className={'side' + (open ? ' open' : '')} aria-label="Main"><div className="brand">VyapariMitra<button className="aa" title={big ? 'Switch to normal text' : 'Switch to large text'} aria-label={big ? 'Switch to normal text' : 'Switch to large text'} onClick={toggleBig}>Aa <small>{big ? 'Normal' : 'Large'}</small></button></div>
      {NAV.filter((n) => owner || !n[2]).map(([h, k, , Icon]) => <Link key={h} href={h} className={path === h ? 'on' : ''}><Icon size={18} />{t(lang, k)}{(bad[h] || 0) > 0 && <span className="badge">{bad[h]}</span>}</Link>)}
      <div className="who">{user.name} ({user.role})<br /><select aria-label="Language" value={lang} style={{ margin: '.4rem 0' }} onChange={(e) => { const l = e.target.value as Lang; setLang(l); try { localStorage.setItem('vm-lang', l); } catch {} window.dispatchEvent(new Event('vm-lang')); }}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिन्दी</option></select>
        <span className="dm-side"><br /><button className="link" style={lk} onClick={toggleDark}>{dark ? <Sun size={15} /> : <Moon size={15} />}{dark ? 'Light mode' : 'Dark mode'}</button></span>
        <br /><button className="link" style={lk} onClick={logout}><LogOut size={15} />{t(lang, 'signout')}</button></div></nav>
    <main className="content">{children}</main><Toast /></div>;
}
