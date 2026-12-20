'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db as fdb, demoAllowed, firebaseReady } from '@/lib/firebase';
import { api } from '@/lib/api';
// Without Firebase keys the app runs in DEMO MODE with fixed accounts kept in this browser.
const OWNER = { email: 'owner@vyaparimitra.in', password: 'Owner@123', name: 'Owner' };
const CUSTOMER = { email: 'customer@vyaparimitra.in', password: 'Customer@123', name: 'Customer' };
export type Staff = { email: string; password: string; name: string; active: boolean };
const DEF: Staff[] = [{ email: 'staff1@vyaparimitra.in', password: 'Staff1@123', name: 'Employee 1', active: true }, { email: 'staff2@vyaparimitra.in', password: 'Staff2@123', name: 'Employee 2', active: true }];
export function getStaff(): Staff[] { try { const s = localStorage.getItem('vm-staff'); if (s) return JSON.parse(s); } catch {} return DEF; }
export function saveStaff(s: Staff[]) { try { localStorage.setItem('vm-staff', JSON.stringify(s)); } catch {} }
export function getOwnerName(): string { try { return localStorage.getItem('vm-owner') || OWNER.name; } catch { return OWNER.name; } }
export function saveOwnerName(n: string) { try { localStorage.setItem('vm-owner', n); } catch {} }
export type Session = { email: string; name: string; role: 'owner' | 'employee' | 'customer'; shopId?: string; uid?: string; maxDisc?: number };
type Reg = { email: string; password: string };
type Ctx = { user: Session | null; loading: boolean; login: (e: string, p: string) => Promise<string | null>; logout: () => void; rename: (n: string) => void;
  registerOwner: (v: Reg & { ownerName: string; shopName: string; phone: string; address: string }) => Promise<string | null>; registerCustomer: (v: Reg & { name: string; phone: string }) => Promise<string | null> };
const C = createContext<Ctx>({ user: null, loading: true, login: async () => null, logout: () => {}, rename: () => {}, registerOwner: async () => null, registerCustomer: async () => null });
export const useAuth = () => useContext(C);
const msg = (e: unknown) => { const c = (e as { code?: string }).code || '';
  return c.includes('email-already') ? 'That email already has an account. Sign in, or use another email.' : c.includes('weak-password') ? 'Use a password of at least 8 characters.'
    : /invalid-credential|wrong-password|user-not-found/.test(c) ? 'Wrong email or password.' : c.includes('too-many') ? 'Too many attempts. Try again later.' : e instanceof Error && !c ? e.message : 'Something went wrong. Check your internet and try again.'; };
async function profile(u: User): Promise<Session | null> {
  const s = await getDoc(doc(fdb, 'users', u.uid)), v = s.data(); if (!s.exists() || !v || v.active === false) return null;
  return { email: u.email || '', name: v.name, role: v.role as Session['role'], shopId: v.shopId, uid: u.uid, maxDisc: v.maxDiscountPct };
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(null); const [loading, setLoading] = useState(true); const reg = useRef(false);
  const keep = useCallback((s: Session) => { setUser(s); try { localStorage.setItem('vm-session', JSON.stringify(s)); } catch {} }, []);
  useEffect(() => {
    if (!firebaseReady) { if (demoAllowed) { try { const s = localStorage.getItem('vm-session'); if (s) setUser(JSON.parse(s)); } catch {} } setLoading(false); return; }
    return onAuthStateChanged(auth, async (u) => {
      if (reg.current) return; if (!u) { setUser(null); setLoading(false); return; }
      try { const s = await profile(u); if (s) keep(s); else { await signOut(auth); setUser(null); } } catch { setUser(null); }
      setLoading(false);
    });
  }, [keep]);
  const login = useCallback(async (email: string, password: string) => {
    if (firebaseReady) {
      try { const c = await signInWithEmailAndPassword(auth, email.trim(), password), s = await profile(c.user);
        if (!s) { await signOut(auth); return 'This account has no shop profile, or it was switched off. Create a new account, or ask the owner.'; } keep(s); return null; } catch (e) { return msg(e); }
    }
    if (!demoAllowed) return 'This site is not set up yet. Ask the owner to finish the Firebase setup.';
    const em = email.trim().toLowerCase(); let s: Session | null = null;
    if (em === OWNER.email && password === OWNER.password) s = { email: em, name: getOwnerName(), role: 'owner' };
    else { const a = getStaff().find((x) => x.email === em && x.password === password); if (a && !a.active) return 'This account is switched off. Ask the owner.'; if (a) s = { email: em, name: a.name, role: 'employee' }; }
    if (!s && em === CUSTOMER.email && password === CUSTOMER.password) s = { email: em, name: CUSTOMER.name, role: 'customer' };
    if (!s) return 'Wrong email or password.'; keep(s); return null;
  }, [keep]);
  const register = useCallback(async (v: Reg, path: string, body: object) => {
    if (!firebaseReady) return 'Creating accounts needs Firebase to be set up.'; reg.current = true;
    try { await createUserWithEmailAndPassword(auth, v.email.trim(), v.password);
      try { await api(path, body); } catch (e) { await auth.currentUser?.delete().catch(() => {}); throw e; }
      const s = await profile(auth.currentUser!); if (!s) throw new Error('Could not create the profile.'); keep(s); return null; }
    catch (e) { return msg(e); } finally { reg.current = false; }
  }, [keep]);
  const logout = useCallback(() => { setUser(null); try { localStorage.removeItem('vm-session'); } catch {} if (firebaseReady) signOut(auth); }, []);
  const rename = useCallback((name: string) => { setUser((u) => { if (!u) return u; const s = { ...u, name }; try { localStorage.setItem('vm-session', JSON.stringify(s)); } catch {} return s; }); }, []);
  const registerOwner: Ctx['registerOwner'] = (v) => register(v, '/api/register-shop', { ownerName: v.ownerName, shopName: v.shopName, phone: v.phone, address: v.address, language: 'en' });
  const registerCustomer: Ctx['registerCustomer'] = (v) => register(v, '/api/register-customer', { name: v.name, phone: v.phone });
  return <C.Provider value={{ user, loading, login, logout, rename, registerOwner, registerCustomer }}>{children}</C.Provider>;
}
