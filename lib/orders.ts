'use client';
import { useEffect, useState } from 'react';
import { arrayUnion, collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db as fdb, firebaseReady } from './firebase';
import { useAuth } from '@/context/AuthProvider';
import { checkout, confirmOrderPayment, DB, Hours, Order, Product, setOrderStatus, useDB } from './store';
export function useOrders(kind: 'staff' | 'customer'): Order[] {
  const { user } = useAuth(); const d = useDB(); const [o, set] = useState<Order[]>([]); const key = kind === 'staff' ? user?.shopId : user?.uid;
  useEffect(() => {
    if (!firebaseReady || !key) return;
    const q = query(collection(fdb, 'orders'), where(kind === 'staff' ? 'shopId' : 'customerUid', '==', key));
    return onSnapshot(q, (s) => set(s.docs.map((x) => ({ ...x.data(), id: x.id }) as Order).sort((a, b) => b.t - a.t)), () => set([]));
  }, [key, kind]);
  return firebaseReady ? o : d?.orders || [];
}
export async function updateOrder(o: Order, status: Order['status'], by: string) {
  if (!firebaseReady) { setOrderStatus(o.id, status, by); return; }
  if (o.status === 'completed' || o.status === 'cancelled') throw new Error('This order is already closed');
  const saleId = status === 'completed' ? checkout(o.items.map((i) => ({ id: i.productId, qty: i.qty })), 0, 'order', o.customerName, by, 100, undefined, Object.fromEntries(o.items.map((i) => [i.productId, i.unitPaise]))).id : null;
  await updateDoc(doc(fdb, 'orders', o.id), { status, history: arrayUnion({ t: Date.now(), status }), ...(saleId ? { saleId } : {}) });
}
export async function confirmPayment(o: Order) { if (!firebaseReady) { confirmOrderPayment(o.id); return; } await updateDoc(doc(fdb, 'orders', o.id), { verified: true }); }
export type ShopInfo = { id: string; name: string; address: string; phone: string; upi: string; hours?: Hours | null; products: Product[] };
export function useShops(): ShopInfo[] {
  const d = useDB(); const { user } = useAuth(); const [s, set] = useState<ShopInfo[]>([]);
  useEffect(() => {
    if (!firebaseReady || !user) return;
    return onSnapshot(collection(fdb, 'publicShops'), (q) => set(q.docs.map((x) => { const v = x.data(); return { id: x.id, name: v.name || 'Shop', address: v.address || '', phone: v.phone || '', upi: v.upi || '', hours: (v.hours as Hours | null) || null, products: ((v.products || []) as Partial<Product>[]).map((p) => ({ sku: '', barcode: '', costPaise: 0, gstBps: 0, min: 0, unit: '', category: 'General', ...p }) as Product) }; })), () => set([]));
  }, [user]);
  if (firebaseReady) return s;
  return d ? [{ id: 'local', name: d.settings.shop, address: d.settings.address, phone: d.settings.phone, upi: d.settings.upi, hours: d.settings.hours || null, products: d.products }] : [];
}
export async function cancelMyOrder(o: Order) {
  if (!firebaseReady) { setOrderStatus(o.id, 'cancelled', o.customerName); return; }
  if (o.status !== 'placed') throw new Error('The shop has already started this order');
  await updateDoc(doc(fdb, 'orders', o.id), { status: 'cancelled', history: arrayUnion({ t: Date.now(), status: 'cancelled' }) });
}
export async function publishCatalog(shopId: string, d: DB, held: Record<string, number> = {}) {
  await setDoc(doc(fdb, 'publicShops', shopId), { name: d.settings.shop, address: d.settings.address, phone: d.settings.phone, upi: d.settings.upi, hours: d.settings.hours || null, updatedAt: Date.now(),
    products: d.products.filter((p) => !p.archived).map((p) => ({ id: p.id, name: p.name, pricePaise: p.pricePaise, stock: Math.max(0, p.stock - (held[p.id] || 0)), unit: p.unit, category: p.category, loose: !!p.loose })) });
}
export function shopStatus(h?: Hours | null): { open: boolean; text: string } | null {
  if (!h) return null;
  const n = new Date(), mins = n.getHours() * 60 + n.getMinutes(), tm = (s: string) => { const [a, b] = s.split(':').map(Number); return a * 60 + (b || 0); };
  const fmt = (s: string) => { const [a, b] = s.split(':').map(Number); return new Date(2000, 0, 1, a, b || 0).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
  const open = !h.closed.includes(n.getDay()) && mins >= tm(h.open) && mins < tm(h.close);
  return open ? { open, text: 'Open now · closes ' + fmt(h.close) } : { open, text: 'Closed now · hours ' + fmt(h.open) + ' to ' + fmt(h.close) };
}
