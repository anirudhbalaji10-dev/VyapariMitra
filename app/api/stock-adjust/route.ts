import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { handle, HttpError, requireRole, requireUser } from '@/lib/server';
const Body = z.object({ shopId: z.string().min(1), productId: z.string().min(1), delta: z.number().int().refine((n) => n !== 0, 'cannot be zero'),
  reason: z.enum(['opening_stock', 'correction', 'damaged', 'expired']), note: z.string().max(200).optional() });
export const POST = handle(async (req) => {
  const user = await requireUser(req); const b = Body.parse(await req.json());
  await requireRole(user.uid, b.shopId, ['owner', 'manager']);
  const db = adminDb(); const ref = db.doc(`shops/${b.shopId}/products/${b.productId}`);
  return db.runTransaction(async (tx) => {
    const s = await tx.get(ref); if (!s.exists) throw new HttpError(404, 'Product not found.');
    const after = s.data()!.stock + b.delta;
    if (after < 0) throw new HttpError(409, `Stock cannot go below zero. Current stock is ${s.data()!.stock}.`);
    const now = FieldValue.serverTimestamp();
    tx.update(ref, { stock: after, updatedAt: now });
    tx.set(db.collection(`shops/${b.shopId}/stock_movements`).doc(), { productId: b.productId, productName: s.data()!.name, type: 'adjustment', reason: b.reason, note: b.note ?? null, delta: b.delta, stockAfter: after, by: user.uid, createdAt: now });
    return { stock: after };
  });
});
