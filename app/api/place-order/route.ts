import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { handle, HttpError, requireUser } from '@/lib/server';
const Body = z.object({ shopId: z.string().min(1), items: z.array(z.object({ productId: z.string(), qty: z.number().positive() })).min(1).max(100), mode: z.enum(['full', 'advance']), paidPaise: z.number().int().min(0), note: z.string().max(200).default(''), delivery: z.enum(['pickup', 'delivery']).default('pickup'), address: z.string().max(300).default('') });
export const POST = handle(async (req) => {
  const user = await requireUser(req), b = Body.parse(await req.json()), db = adminDb();
  if (b.delivery === 'delivery' && b.address.trim().length < 5) throw new HttpError(400, 'Enter your delivery address.');
  const me = await db.doc(`users/${user.uid}`).get(); if (me.data()?.role !== 'customer') throw new HttpError(403, 'Only customers can place orders.');
  const shop = await db.doc(`publicShops/${b.shopId}`).get(); if (!shop.exists) throw new HttpError(404, 'Shop not found.');
  const prods = (shop.data()!.products || []) as { id: string; name: string; pricePaise: number; stock: number; loose?: boolean }[]; let total = 0;
  const items = b.items.map((i) => {
    const p = prods.find((x) => x.id === i.productId); if (!p) throw new HttpError(400, 'An item is no longer available.');
    if (!p.loose && !Number.isInteger(i.qty)) throw new HttpError(400, 'Invalid quantity.'); if (p.stock < i.qty) throw new HttpError(409, `Only ${p.stock} of ${p.name} available.`);
    total += Math.round(p.pricePaise * i.qty); return { productId: p.id, name: p.name, qty: i.qty, unitPaise: p.pricePaise };
  });
  const min = Math.min(total, Math.ceil((total * 0.2) / 100) * 100), paid = b.mode === 'full' ? total : b.paidPaise;
  if (b.mode === 'advance' && (paid < min || paid > total)) throw new HttpError(400, 'The advance amount is not valid.');
  const ref = db.collection('orders').doc(), now = Date.now(), no = 'O-' + ref.id.slice(0, 5).toUpperCase();
  await ref.set({ no, shopId: b.shopId, shopName: shop.data()!.name, customerUid: user.uid, customerEmail: user.email ?? '', customerName: me.data()!.name, items, totalPaise: total, paidPaise: paid, verified: false, mode: b.mode, status: 'placed', history: [{ t: now, status: 'placed' }], note: b.note, delivery: b.delivery, address: b.address.trim(), t: now });
  return { id: ref.id, no };
});
