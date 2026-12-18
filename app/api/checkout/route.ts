import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { handle, HttpError, requireRole, requireUser } from '@/lib/server';
// All money is integer paise. Product prices are MRP (GST-inclusive), the usual kirana practice.
const Body = z.object({
  shopId: z.string().min(1), requestId: z.string().uuid(), customerId: z.string().min(1).optional(),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'other', 'credit']),
  discountPaise: z.number().int().min(0).default(0),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().min(1).max(10000) })).min(1).max(100),
});
export const POST = handle(async (req) => {
  const user = await requireUser(req); const b = Body.parse(await req.json());
  await requireRole(user.uid, b.shopId, ['owner', 'manager', 'cashier']);
  if (b.paymentMethod === 'credit' && !b.customerId) throw new HttpError(400, 'Select a customer for a credit sale.');
  const db = adminDb(); const shop = db.doc(`shops/${b.shopId}`);
  const qtyBy = new Map<string, number>();
  b.items.forEach((i) => qtyBy.set(i.productId, (qtyBy.get(i.productId) || 0) + i.qty));
  return db.runTransaction(async (tx) => {
    const done = shop.collection('checkouts').doc(b.requestId);
    const prev = await tx.get(done);
    if (prev.exists) return { ...prev.data(), duplicate: true };   // same request sent twice: return the first result
    const counterRef = shop.collection('meta').doc('counters');
    const counter = await tx.get(counterRef);
    const pSnaps = await tx.getAll(...[...qtyBy.keys()].map((id) => shop.collection('products').doc(id)));
    const custRef = b.customerId ? shop.collection('customers').doc(b.customerId) : null;
    const cust = custRef ? await tx.get(custRef) : null;
    if (cust && !cust.exists) throw new HttpError(400, 'Customer not found.');
    let subtotal = 0;
    const lines = pSnaps.map((s) => {
      const p = s.data();
      if (!s.exists || !p || p.archived) throw new HttpError(400, 'An item in the bill is no longer available.');
      const qty = qtyBy.get(s.id)!;
      if (p.stock < qty) throw new HttpError(409, `Only ${p.stock} of ${p.name} left in stock.`);
      const total = p.pricePaise * qty; subtotal += total;
      return { ref: s.ref, id: s.id, name: p.name as string, qty, unit: p.pricePaise as number, cost: (p.costPaise || 0) as number, gst: (p.gstBps || 0) as number, total, stock: p.stock as number };
    });
    if (b.discountPaise > subtotal) throw new HttpError(400, 'Discount is more than the bill total.');
    let allocated = 0, tax = 0;
    const items = lines.map((l, i) => {
      const disc = i === lines.length - 1 ? b.discountPaise - allocated : Math.round(subtotal ? (b.discountPaise * l.total) / subtotal : 0);
      allocated += disc;
      const net = l.total - disc, t = Math.round((net * l.gst) / (10000 + l.gst)); tax += t;
      return { productId: l.id, name: l.name, qty: l.qty, unitPaise: l.unit, costPaise: l.cost, gstBps: l.gst, discountPaise: disc, netPaise: net, taxPaise: t };
    });
    const total = subtotal - b.discountPaise, billNo = (counter.data()?.bill || 0) + 1;
    const billLabel = `B-${String(billNo).padStart(6, '0')}`, saleRef = shop.collection('sales').doc(), now = FieldValue.serverTimestamp();
    tx.set(counterRef, { bill: billNo }, { merge: true });
    tx.set(saleRef, { billNo, billLabel, status: 'completed', items, subtotalPaise: subtotal, discountPaise: b.discountPaise, taxPaise: tax, totalPaise: total,
      payment: { method: b.paymentMethod, paidPaise: b.paymentMethod === 'credit' ? 0 : total }, customerId: b.customerId ?? null, customerName: cust?.data()?.name ?? null, cashierUid: user.uid, requestId: b.requestId, createdAt: now });
    for (const l of lines) {
      tx.update(l.ref, { stock: FieldValue.increment(-l.qty), updatedAt: now });
      tx.set(shop.collection('stock_movements').doc(), { productId: l.id, productName: l.name, type: 'sale', delta: -l.qty, stockAfter: l.stock - l.qty, saleId: saleRef.id, by: user.uid, createdAt: now });
    }
    if (custRef) { // credit given raises the balance; it is not revenue received
      if (b.paymentMethod === 'credit') {
        tx.update(custRef, { balancePaise: FieldValue.increment(total) });
        tx.set(shop.collection('ledger').doc(), { customerId: b.customerId, type: 'credit_given', amountPaise: total, saleId: saleRef.id, createdAt: now });
      }
    }
    const result = { saleId: saleRef.id, billLabel, totalPaise: total };
    tx.set(done, { ...result, createdAt: now });
    return result;
  });
});
