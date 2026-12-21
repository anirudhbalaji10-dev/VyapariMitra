'use client';
import { useEffect, useState } from 'react';
export const SHOP = 'My Kirana Store';
export const inr = (p: number) => (p < 0 ? '−' : '') + '₹' + (Math.abs(p) / 100).toLocaleString('en-IN', { minimumFractionDigits: Math.abs(p) % 100 ? 2 : 0, maximumFractionDigits: 2 });
export type Product = { id: string; name: string; sku: string; barcode: string; category: string; unit: string; costPaise: number; pricePaise: number; gstBps: number; stock: number; min: number; expiry?: string; loose?: boolean; hsn?: string; archived?: boolean };
export type SaleItem = { productId: string; name: string; qty: number; unitPaise: number; costPaise: number; gstBps: number; discountPaise: number; netPaise: number; hsn?: string };
export type Sale = { id: string; billNo: string; t: number; items: SaleItem[]; subtotalPaise: number; discountPaise: number; taxPaise: number; totalPaise: number; method: string; customer: string; customerId?: string; refunded?: number; returns?: { t: number; by: string; lines: { productId: string; qty: number; amountPaise: number }[] }[]; retPaise?: number; retTax?: number; retCogs?: number; by: string };
export type Move = { id: string; t: number; productId: string; name: string; delta: number; after: number; type: string; by: string };
export type DB = { n: number; products: Product[]; sales: Sale[]; moves: Move[]; customers: Customer[]; ledger: Ledger[]; expenses: Expense[]; purchases: Purchase[]; settings: Settings; orders: Order[]; audit: Audit[] };
const KEY = 'vm-local-v1';
const seedDemo = (): DB => ({ n: 1, sales: [], moves: [], customers: [], ledger: [], expenses: [], purchases: [], orders: [], audit: [], settings: { ...DEFAULTS }, products: ([
  ['Basmati rice', 'Grocery', '1 kg', 95, 120, 0, 40, 10], ['Toor dal', 'Grocery', '1 kg', 120, 145, 0, 28, 8], ['Sunflower oil', 'Grocery', '1 L', 140, 165, 500, 6, 8],
  ['Iodised salt', 'Grocery', '1 kg', 20, 28, 0, 50, 12], ['Sugar', 'Grocery', '1 kg', 40, 46, 0, 35, 10], ['Masala tea', 'Beverages', '250 g', 105, 130, 500, 14, 6],
  ['Glucose biscuits', 'Snacks', 'pack', 8, 10, 1800, 3, 15], ['Salted butter', 'Dairy', '100 g', 50, 58, 1200, 12, 5], ['Toned milk', 'Dairy', '500 ml', 25, 28, 0, 24, 10],
  ['Bath soap', 'Personal care', '75 g', 32, 42, 1800, 30, 8], ['Dishwash bar', 'Household', '200 g', 14, 20, 1800, 0, 6]] as [string, string, string, number, number, number, number, number][])
  .map((a, i) => ({ id: 'p' + (i + 1), name: a[0], sku: 'SKU' + String(i + 1).padStart(3, '0'), barcode: '890100' + String(i + 1).padStart(4, '0'), category: a[1], unit: a[2], costPaise: a[3] * 100, pricePaise: a[4] * 100, gstBps: a[5], stock: a[6], min: a[7] })) });
let hook: (() => void) | null = null;
let db: DB | null = null; const subs = new Set<() => void>();
function read(): DB {
  if (db) return db;
  try { const s = localStorage.getItem(KEY); if (s) { db = JSON.parse(s) as DB; db.customers ??= []; db.ledger ??= []; db.expenses ??= []; db.purchases ??= []; db.settings ??= { ...DEFAULTS }; db.orders ??= []; db.audit ??= []; return db; } } catch {}
  db = seed(); write(); return db;
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} subs.forEach((f) => f()); }
function write() { persist(); hook?.(); }
export function useDB() {
  const [d, set] = useState<DB | null>(null);
  useEffect(() => { const f = () => set({ ...read() }); const s = (e: StorageEvent) => { if (e.key === KEY) { db = null; f(); } }; f(); subs.add(f); window.addEventListener('storage', s); return () => { subs.delete(f); window.removeEventListener('storage', s); }; }, []);
  return d;
}
const mv = (p: Product, delta: number, type: string, by: string): Move => ({ id: Math.random().toString(36).slice(2), t: Date.now(), productId: p.id, name: p.name, delta, after: p.stock, type, by });
export function addProduct(v: Omit<Product, 'id' | 'archived'>, by: string) {
  const d = read(); const p: Product = { ...v, id: 'p' + Date.now().toString(36) }; d.products.push(p); log('Added product ' + p.name);
  if (p.stock > 0) d.moves.push(mv(p, p.stock, 'opening stock', by)); write();
}
export function updateProduct(id: string, v: Partial<Omit<Product, 'id' | 'stock'>>) { const p = read().products.find((x) => x.id === id); if (p) { log((v.archived ? 'Archived product ' : 'Edited product ') + p.name + (v.pricePaise !== undefined && v.pricePaise !== p.pricePaise ? ` (price ${inr(p.pricePaise)} to ${inr(v.pricePaise)})` : '')); Object.assign(p, v); write(); } }
export function adjustStock(id: string, delta: number, by: string) {
  const p = read().products.find((x) => x.id === id); if (!p) throw new Error('Product not found');
  if (!Number.isFinite(delta) || delta === 0 || (!p.loose && !Number.isInteger(delta))) throw new Error('Enter a whole number, not zero');
  if (p.stock + delta < 0) throw new Error(`Stock cannot go below zero. Current stock is ${p.stock}.`);
  p.stock = Math.round((p.stock + delta) * 1000) / 1000; log(`Stock of ${p.name} changed by ${delta} (now ${p.stock})`); read().moves.push(mv(p, delta, 'adjustment', by)); write();
}
export function checkout(cart: { id: string; qty: number }[], discountPaise: number, method: string, customer: string, by: string, maxDiscPct: number, customerId?: string, over?: Record<string, number>): Sale {
  const d = read(); let sub = 0; const cu = customerId ? d.customers.find((c) => c.id === customerId) : undefined; if (method === 'credit' && !cu) throw new Error('Select a customer for a credit sale');
  const ls = cart.map((c) => {
    const p = d.products.find((x) => x.id === c.id);
    if (!p || p.archived) throw new Error('An item is no longer available');
    if (!(c.qty > 0) || (!p.loose && !Number.isInteger(c.qty))) throw new Error('Invalid quantity');
    if (p.stock < c.qty) throw new Error(`Only ${p.stock} of ${p.name} in stock`);
    sub += Math.round((over?.[p.id] ?? p.pricePaise) * c.qty); return { p, qty: c.qty };
  });
  if (!ls.length) throw new Error('The bill is empty');
  if (discountPaise < 0 || discountPaise > sub) throw new Error('Discount cannot be more than the bill total');
  if (discountPaise > (sub * maxDiscPct) / 100) throw new Error(`Your discount limit is ${maxDiscPct}% of the bill`);
  let alloc = 0, tax = 0;
  const items: SaleItem[] = ls.map(({ p, qty }, i) => {
    const pp = over?.[p.id] ?? p.pricePaise, t = Math.round(pp * qty), disc = i === ls.length - 1 ? discountPaise - alloc : Math.round((discountPaise * t) / sub);
    alloc += disc; const net = t - disc; tax += Math.round((net * p.gstBps) / (10000 + p.gstBps));
    return { productId: p.id, name: p.name, qty, unitPaise: pp, costPaise: 0, hsn: p.hsn || '', gstBps: p.gstBps, discountPaise: disc, netPaise: net };
  });
  if (method === 'credit' && cu?.creditLimitPaise && cu.balancePaise + (sub - discountPaise) > cu.creditLimitPaise) throw new Error(`This would cross the credit limit of ${inr(cu.creditLimitPaise)}. Current balance is ${inr(cu.balancePaise)}.`);
  const no = d.n++;
  const sale: Sale = { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), billNo: invoiceNo(d.settings, no, Date.now()), t: Date.now(), items, subtotalPaise: sub, discountPaise, taxPaise: tax, totalPaise: sub - discountPaise, method, customer: cu ? cu.name : customer, customerId: cu?.id, by };
  ls.forEach(({ p, qty }) => { p.stock = Math.round((p.stock - qty) * 1000) / 1000; d.moves.push(mv(p, -qty, 'sale ' + sale.billNo, by)); });
  if (method === 'credit' && cu) { cu.balancePaise += sale.totalPaise; d.ledger.push({ id: rid(), t: Date.now(), customerId: cu.id, type: 'credit_given', amountPaise: sale.totalPaise, ref: sale.billNo }); }
  d.sales.unshift(sale); write(); return sale;
}
export type Customer = { id: string; name: string; phone: string; address: string; balancePaise: number; creditLimitPaise?: number };
export type Ledger = { id: string; t: number; customerId: string; type: string; amountPaise: number; ref: string; reversed?: boolean };
export type Expense = { id: string; t: number; category: string; amountPaise: number; note: string };
export type Purchase = { id: string; t: number; supplier: string; invoice: string; items: { productId: string; name: string; qty: number; costPaise: number }[]; totalPaise: number; paid: boolean; status: 'ordered' | 'received' };
const rid = () => Math.random().toString(36).slice(2);
export function addCustomer(v: { name: string; phone: string; address: string; creditLimitPaise?: number }) { read().customers.push({ ...v, id: rid(), balancePaise: 0 }); write(); }
export function recordPayment(id: string, amt: number) {
  const c = read().customers.find((x) => x.id === id); if (!c) throw new Error('Customer not found');
  if (amt <= 0 || amt > c.balancePaise) throw new Error(`Enter an amount up to ${inr(c.balancePaise)}`);
  c.balancePaise -= amt; log('Payment ' + inr(amt) + ' received from ' + c.name); read().ledger.push({ id: rid(), t: Date.now(), customerId: id, type: 'payment_received', amountPaise: amt, ref: '' }); write();
}
export function addExpense(v: Omit<Expense, 'id' | 't'>) { read().expenses.unshift({ ...v, id: rid(), t: Date.now() }); log('Added expense: ' + v.category + ' ' + inr(v.amountPaise)); write(); }
export function createPurchase(v: { supplier: string; invoice: string; paid: boolean; items: Purchase['items'] }) {
  if (!v.supplier) throw new Error('Enter the supplier name'); if (!v.items.length) throw new Error('Add at least one item');
  read().purchases.unshift({ ...v, id: rid(), t: Date.now(), status: 'ordered', totalPaise: v.items.reduce((a, i) => a + i.qty * i.costPaise, 0) }); log('Created purchase from ' + v.supplier); write();
}
export function receivePurchase(id: string, by: string) {
  const d = read(); const pu = d.purchases.find((x) => x.id === id); if (!pu || pu.status === 'received') throw new Error('Already received');
  pu.items.forEach((i) => { const p = d.products.find((x) => x.id === i.productId); if (p) { p.stock = Math.round((p.stock + i.qty) * 1000) / 1000; p.costPaise = i.costPaise; d.moves.push(mv(p, i.qty, 'purchase ' + (pu.invoice || pu.id.slice(0, 4)), by)); } });
  pu.status = 'received'; log('Received purchase from ' + pu.supplier); write();
}
export function metrics(d: DB, from: number, to = Infinity) {
  const S = d.sales.filter((s) => !s.refunded && s.t >= from && s.t < to), sum = (f: (s: Sale) => number) => S.reduce((a, s) => a + f(s), 0);
  const rev = sum(sRev), tax = sum(sTax), disc = sum((s) => s.discountPaise), cogs = sum(sCogs);
  const exp = d.expenses.filter((e) => e.t >= from && e.t < to).reduce((a, e) => a + e.amountPaise, 0), gp = rev - tax - cogs;
  return { S, rev, tax, disc, cogs, gp, exp, op: gp - exp };
}
export function csv(rows: (string | number)[][], name: string) {
  const t = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = name; a.click();
}
export type Settings = { shop: string; address: string; phone: string; gstin: string; upi: string; accent?: string; logo?: string; suppliers?: Record<string, { phone: string }>; hours?: Hours; invoicePrefix?: string; invoiceFy?: boolean };
const DEFAULTS: Settings = { shop: SHOP, address: '', phone: '', gstin: '', upi: '' };
export function saveSettings(s: Settings) { read().settings = s; log('Changed shop settings'); write(); }
export const exportData = () => JSON.stringify(read());
export function importData(j: string) {
  let o: DB; try { o = JSON.parse(j); } catch { throw new Error('That file is not a valid backup'); }
  if (!o || !Array.isArray(o.products) || !Array.isArray(o.sales)) throw new Error('That file is not a VyapariMitra backup');
  o.customers ??= []; o.ledger ??= []; o.expenses ??= []; o.purchases ??= []; o.moves ??= []; o.settings ??= { ...DEFAULTS }; o.orders ??= []; o.audit ??= []; db = o; write();
}
export function deleteExpense(id: string) { const d = read(); d.expenses = d.expenses.filter((e) => e.id !== id); log('Deleted an expense'); write(); }
export function updateCustomer(id: string, v: { name: string; phone: string; address: string; creditLimitPaise?: number }) { const c = read().customers.find((x) => x.id === id); if (c) { Object.assign(c, v); write(); } }
export const retQty = (s: Sale, pid: string) => (s.returns || []).reduce((a, r) => a + r.lines.filter((l) => l.productId === pid).reduce((b, l) => b + l.qty, 0), 0);
export const sRev = (s: Sale) => s.totalPaise - (s.retPaise || 0);
export const sTax = (s: Sale) => s.taxPaise - (s.retTax || 0);
export const sCogs = (s: Sale) => s.items.reduce((b, i) => b + costOf(i) * (i.qty - retQty(s, i.productId)), 0);
export const keptItems = (s: Sale) => s.items.map((i) => { const a = (s.returns || []).reduce((x, r) => x + r.lines.filter((l) => l.productId === i.productId).reduce((y, l) => y + l.amountPaise, 0), 0); return { ...i, qty: Math.round((i.qty - retQty(s, i.productId)) * 1000) / 1000, netPaise: i.netPaise - a }; }).filter((i) => i.qty > 0);
export function returnItems(id: string, lines: { productId: string; qty: number }[], by: string) {
  const d = read(); const s = d.sales.find((x) => x.id === id); if (!s || s.refunded) throw new Error('This bill cannot be returned');
  const got = lines.filter((l) => l.qty > 0); if (!got.length) throw new Error('Enter a quantity to return');
  let amt = 0, tax = 0, cogs = 0; const out: { productId: string; qty: number; amountPaise: number }[] = [];
  got.forEach((l) => {
    const i = s.items.find((x) => x.productId === l.productId); if (!i) throw new Error('Item not on this bill');
    const done = retQty(s, i.productId), left = Math.round((i.qty - done) * 1000) / 1000;
    if (l.qty > left) throw new Error(`Only ${left} of ${i.name} can still be returned`);
    const a = Math.round((i.netPaise * (done + l.qty)) / i.qty) - Math.round((i.netPaise * done) / i.qty);
    amt += a; tax += Math.round((a * i.gstBps) / (10000 + i.gstBps)); cogs += Math.round(i.costPaise * l.qty); out.push({ productId: i.productId, qty: l.qty, amountPaise: a });
  });
  out.forEach((o) => { const p = d.products.find((x) => x.id === o.productId); if (p) { p.stock = Math.round((p.stock + o.qty) * 1000) / 1000; d.moves.push(mv(p, o.qty, 'return ' + s.billNo, by)); } });
  (s.returns ??= []).push({ t: Date.now(), by, lines: out });
  s.retPaise = (s.retPaise || 0) + amt; s.retTax = (s.retTax || 0) + tax; s.retCogs = (s.retCogs || 0) + cogs;
  const c = s.customerId ? d.customers.find((x) => x.id === s.customerId) : undefined;
  if (c && s.method === 'credit') { c.balancePaise -= amt; d.ledger.push({ id: rid(), t: Date.now(), customerId: c.id, type: 'credit_reversed', amountPaise: amt, ref: s.billNo }); }
  if (s.items.every((i) => retQty(s, i.productId) >= i.qty - 1e-9)) s.refunded = Date.now();
  log('Returned items on ' + s.billNo + ' (' + inr(amt) + ')'); write();
}
export function refundSale(id: string, by: string) {
  const s = read().sales.find((x) => x.id === id); if (!s) throw new Error('Bill not found');
  returnItems(id, s.items.map((i) => ({ productId: i.productId, qty: Math.round((i.qty - retQty(s, i.productId)) * 1000) / 1000 })), by);
}
export function markPurchasePaid(id: string) { const p = read().purchases.find((x) => x.id === id); if (p) { p.paid = true; write(); } }
function parseCSV(t: string): string[][] {
  const rows: string[][] = []; let r: string[] = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; rows.push(r); r = []; } else c += ch; }
  if (c || r.length) { r.push(c); rows.push(r); } return rows.filter((x) => x.some((y) => y.trim()));
}
export function importProducts(text: string, by: string) {
  const rows = parseCSV(text); if (rows.length < 2) throw new Error('The file has no product rows');
  const h = rows[0].map((x) => x.trim().toLowerCase()), g = (r: string[], k: string) => (r[h.indexOf(k)] || '').trim();
  if (h.indexOf('name') < 0 || h.indexOf('price') < 0) throw new Error('The first row must have at least these columns: name, price');
  const d = read(); let added = 0; const skipped: string[] = [];
  rows.slice(1).forEach((r, i) => {
    const name = g(r, 'name'), price = Math.round((parseFloat(g(r, 'price')) || 0) * 100);
    if (!name || price <= 0) { skipped.push('row ' + (i + 2) + ' needs a name and price'); return; }
    if (d.products.some((p) => !p.archived && (p.name.toLowerCase() === name.toLowerCase() || (!!g(r, 'barcode') && p.barcode === g(r, 'barcode'))))) { skipped.push(name + ' already exists'); return; }
    addProduct({ name, sku: g(r, 'sku'), barcode: g(r, 'barcode'), category: g(r, 'category') || 'General', unit: g(r, 'unit'), costPaise: Math.round((parseFloat(g(r, 'cost')) || 0) * 100), pricePaise: price, gstBps: Math.round((parseFloat(g(r, 'gst')) || 0) * 100), stock: parseFloat(g(r, 'stock')) || 0, min: parseInt(g(r, 'min')) || 5, expiry: g(r, 'expiry') || undefined, hsn: g(r, 'hsn') || undefined }, by); added++;
  });
  log('Imported ' + added + ' products from CSV'); write(); return { added, skipped };
}
export type Order = { id: string; no: string; t: number; customerEmail: string; customerName: string; items: { productId: string; name: string; qty: number; unitPaise: number }[]; totalPaise: number; paidPaise: number; verified: boolean; mode: 'full' | 'advance'; status: 'placed' | 'preparing' | 'ready' | 'completed' | 'cancelled'; history: { t: number; status: string }[]; note: string; delivery?: 'pickup' | 'delivery'; address?: string; shopId?: string; saleId?: string };
export const ORDER_LABEL: Record<string, string> = { placed: 'Order placed', preparing: 'Being prepared', ready: 'Ready for pickup', completed: 'Done', cancelled: 'Cancelled' };
export function placeOrder(v: { email: string; name: string; cart: { id: string; qty: number }[]; mode: 'full' | 'advance'; paidPaise: number; note: string; delivery?: 'pickup' | 'delivery'; address?: string }): Order {
  const d = read(); let total = 0;
  const items = v.cart.map((c) => {
    const p = d.products.find((x) => x.id === c.id); if (!p || p.archived) throw new Error('An item is no longer available');
    if (!(c.qty > 0) || (!p.loose && !Number.isInteger(c.qty))) throw new Error('Invalid quantity');
    if (p.stock < c.qty) throw new Error(`Only ${p.stock} of ${p.name} in stock`);
    total += Math.round(p.pricePaise * c.qty); return { productId: p.id, name: p.name, qty: c.qty, unitPaise: p.pricePaise };
  });
  if (!items.length) throw new Error('Your cart is empty');
  const min = Math.min(total, Math.ceil((total * 0.2) / 100) * 100), paid = v.mode === 'full' ? total : v.paidPaise;
  if (v.mode === 'advance' && (paid < min || paid > total)) throw new Error(`The advance must be between ${inr(min)} and ${inr(total)}`);
  const o: Order = { id: 'o' + Date.now().toString(36), no: 'O-' + String(d.orders.length + 1).padStart(4, '0'), t: Date.now(), customerEmail: v.email, customerName: v.name, items, totalPaise: total, paidPaise: paid, verified: false, mode: v.mode, status: 'placed', history: [{ t: Date.now(), status: 'placed' }], note: v.note, delivery: v.delivery || 'pickup', address: v.address || '' };
  d.orders.unshift(o); write(); return o;
}
export function setOrderStatus(id: string, status: Order['status'], by: string) {
  const d = read(); const o = d.orders.find((x) => x.id === id); if (!o) throw new Error('Order not found');
  if (o.status === 'completed' || o.status === 'cancelled') throw new Error('This order is already closed');
  if (status === 'completed') o.saleId = checkout(o.items.map((i) => ({ id: i.productId, qty: i.qty })), 0, 'order', o.customerName, by, 100, undefined, Object.fromEntries(o.items.map((i) => [i.productId, i.unitPaise]))).id;
  o.status = status; o.history.push({ t: Date.now(), status }); write();
}
export function confirmOrderPayment(id: string) { const o = read().orders.find((x) => x.id === id); if (o) { o.verified = true; write(); } }
// ---- cloud sync support (used by lib/sync.ts) ----
export type Col = 'products' | 'sales' | 'moves' | 'customers' | 'ledger' | 'expenses' | 'purchases' | 'audit';
export const setWriteHook = (f: (() => void) | null) => { hook = f; };
export const snapshotDB = () => read();
export function resetLocal() { db = { ...seed(), products: [] }; persist(); }
const sortCol = (d: DB, c: Col) => { const a = d[c] as unknown as { t: number }[]; if (c === 'sales' || c === 'expenses' || c === 'purchases') a.sort((x, y) => y.t - x.t); else if (c === 'moves' || c === 'ledger' || c === 'audit') a.sort((x, y) => x.t - y.t); };
export function applyRemote(col: Col, id: string, data: Record<string, unknown> | null) {
  const d = read(), arr = d[col] as unknown as { id: string }[], i = arr.findIndex((x) => x.id === id);
  if (data === null) { if (i >= 0) arr.splice(i, 1); } else if (i >= 0) arr[i] = data as never; else arr.push(data as never);
  sortCol(d, col); persist();
}
export function replaceAll(r: Record<Col, Record<string, unknown>[]>, settings?: Settings, n?: number) {
  const d = read(), o = d as unknown as Record<string, unknown>;
  (Object.keys(r) as Col[]).forEach((c) => { o[c] = r[c]; sortCol(d, c); });
  if (settings) d.settings = { ...DEFAULTS, ...settings };
  d.n = Math.max(n || 1, 1 + Math.max(0, ...d.sales.map((s) => parseInt(String(s.billNo).match(/(\d+)$/)?.[1] || '0', 10)))); persist();
}
export function applyMeta(v: { settings?: Settings; n?: number }) { const d = read(); if (v.settings) d.settings = { ...DEFAULTS, ...v.settings }; if (v.n && v.n > d.n) d.n = v.n; persist(); }
// A new shop starts with no products, bills or customers. Everything is added by the owner.
const seed = (): DB => ({ ...seedDemo(), products: [] });
export type Audit = { id: string; t: number; by: string; text: string };
let actor = '';
export const setActor = (n: string) => { actor = n; };
function log(text: string) { read().audit.push({ id: rid(), t: Date.now(), by: actor || 'System', text }); }
// Cost prices are not stored on bills any more, so profit always uses the current cost price.
export const costOf = (i: SaleItem) => i.costPaise || read().products.find((p) => p.id === i.productId)?.costPaise || 0;
export function updatePurchase(id: string, v: { supplier: string; invoice: string; paid: boolean; items: Purchase['items'] }) {
  const p = read().purchases.find((x) => x.id === id); if (!p || p.status !== 'ordered') throw new Error('Only purchases that are not yet received can be edited');
  if (!v.supplier) throw new Error('Enter the supplier name'); if (!v.items.length) throw new Error('Add at least one item');
  Object.assign(p, v, { totalPaise: v.items.reduce((a, i) => a + i.qty * i.costPaise, 0) }); log('Edited purchase from ' + v.supplier); write();
}
export function reversePayment(lid: string) {
  const d = read(), l = d.ledger.find((x) => x.id === lid); if (!l || l.type !== 'payment_received' || l.reversed) throw new Error('This payment cannot be reversed');
  const c = d.customers.find((x) => x.id === l.customerId); if (!c) throw new Error('Customer not found');
  c.balancePaise += l.amountPaise; l.reversed = true; log('Reversed a payment of ' + inr(l.amountPaise) + ' from ' + c.name);
  d.ledger.push({ id: rid(), t: Date.now(), customerId: c.id, type: 'payment_reversed', amountPaise: l.amountPaise, ref: lid }); write();
}
export function scrubCosts() { let n = 0; read().sales.forEach((s) => s.items.forEach((i) => { if (i.costPaise) { i.costPaise = 0; n++; } })); if (n) persist(); return n; }
export function applyCost(id: string, cost: number) { const p = read().products.find((x) => x.id === id); if (p && p.costPaise !== cost) { p.costPaise = cost; persist(); } }
export type Hours = { open: string; close: string; closed: number[] };
// Financial year tag, April to March, e.g. 26-27
export function fyTag(t: number) { const x = new Date(t), y = x.getMonth() >= 3 ? x.getFullYear() : x.getFullYear() - 1; return String(y).slice(2) + '-' + String(y + 1).slice(2); }
// Invoice numbers stay within the 16 character limit GST allows: prefix + optional FY + 6 digits
function invoiceNo(s: Settings, no: number, t: number) { const pre = (s.invoicePrefix || 'B-').slice(0, s.invoiceFy ? 4 : 10); return pre + (s.invoiceFy ? fyTag(t) + '/' : '') + String(no).padStart(6, '0'); }
// Reorder suggestions from how fast each item really sells (last 30 days), enough for about 17 days
export function reorderSuggestions(d: DB, days = 30, cover = 17) {
  const from = Date.now() - days * 864e5, sold: Record<string, number> = {};
  d.sales.filter((s) => !s.refunded && s.t >= from).forEach((s) => keptItems(s).forEach((i) => { sold[i.productId] = (sold[i.productId] || 0) + i.qty; }));
  return d.products.filter((p) => !p.archived).map((p) => {
    const perDay = (sold[p.id] || 0) / days, daysLeft = perDay > 0 ? p.stock / perDay : Infinity, need = Math.ceil(perDay * cover - p.stock), qty = Math.max(0, need, p.stock <= p.min ? p.min * 2 - p.stock : 0);
    return { p, perDay, daysLeft, qty };
  }).filter((x) => x.qty > 0).sort((a, b) => a.daysLeft - b.daysLeft);
}
