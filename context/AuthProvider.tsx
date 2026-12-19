'use client';
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
// DEMO MODE: owner login is fixed; employee accounts are managed by the owner and kept in this browser.
const OWNER = { email: 'owner@vyaparimitra.in', password: 'Owner@123', name: 'Owner' };
const CUSTOMER = { email: 'customer@vyaparimitra.in', password: 'Customer@123', name: 'Customer' };
export type Staff = { email: string; password: string; name: string; active: boolean };
const DEF: Staff[] = [{ email: 'staff1@vyaparimitra.in', password: 'Staff1@123', name: 'Employee 1', active: true }, { email: 'staff2@vyaparimitra.in', password: 'Staff2@123', name: 'Employee 2', active: true }];
export function getStaff(): Staff[] { try { const s = localStorage.getItem('vm-staff'); if (s) return JSON.parse(s); } catch {} return DEF; }
export function saveStaff(s: Staff[]) { try { localStorage.setItem('vm-staff', JSON.stringify(s)); } catch {} }
export function getOwnerName(): string { try { return localStorage.getItem('vm-owner') || OWNER.name; } catch { return OWNER.name; } }
export function saveOwnerName(n: string) { try { localStorage.setItem('vm-owner', n); } catch {} }
export type Session = { email: string; name: string; role: 'owner' | 'employee' | 'customer' };
type Ctx = { user: Session | null; loading: boolean; login: (e: string, p: string) => string | null; logout: () => void; rename: (n: string) => void };
const C = createContext<Ctx>({ user: null, loading: true, login: () => null, logout: () => {}, rename: () => {} });
export const useAuth = () => useContext(C);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(null); const [loading, setLoading] = useState(true);
  useEffect(() => { try { const s = localStorage.getItem('vm-session'); if (s) setUser(JSON.parse(s)); } catch {} setLoading(false); }, []);
  const login = useCallback((email: string, password: string) => {
    const em = email.trim().toLowerCase(); let s: Session | null = null;
    if (em === OWNER.email && password === OWNER.password) s = { email: em, name: getOwnerName(), role: 'owner' };
    else { const a = getStaff().find((x) => x.email === em && x.password === password); if (a && !a.active) return 'This account is switched off. Ask the owner.'; if (a) s = { email: em, name: a.name, role: 'employee' }; }
    if (!s && em === CUSTOMER.email && password === CUSTOMER.password) s = { email: em, name: CUSTOMER.name, role: 'customer' };
    if (!s) return 'Wrong email or password.'; setUser(s); try { localStorage.setItem('vm-session', JSON.stringify(s)); } catch {} return null;
  }, []);
  const logout = useCallback(() => { setUser(null); try { localStorage.removeItem('vm-session'); } catch {} }, []);
  const rename = useCallback((name: string) => { setUser((u) => { if (!u) return u; const s = { ...u, name }; try { localStorage.setItem('vm-session', JSON.stringify(s)); } catch {} return s; }); }, []);
  return <C.Provider value={{ user, loading, login, logout, rename }}>{children}</C.Provider>;
}
