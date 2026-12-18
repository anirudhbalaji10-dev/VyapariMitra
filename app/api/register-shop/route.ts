import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { handle, requireUser } from '@/lib/server';
const Body = z.object({ ownerName: z.string().min(1).max(80), shopName: z.string().min(1).max(80), phone: z.string().min(8).max(15), address: z.string().min(1).max(300), language: z.enum(['en', 'kn', 'hi']) });
export const POST = handle(async (req) => {
  const user = await requireUser(req); const b = Body.parse(await req.json());
  const db = adminDb(); const u = db.doc(`users/${user.uid}`);
  const ex = await u.get(); if (ex.exists) return { shopId: ex.data()!.defaultShopId };
  const shop = db.collection('shops').doc(); const batch = db.batch();
  batch.set(shop, { name: b.shopName, address: b.address, phone: b.phone, ownerUid: user.uid, createdAt: FieldValue.serverTimestamp() });
  batch.set(shop.collection('members').doc(user.uid), { role: 'owner', createdAt: FieldValue.serverTimestamp() });
  batch.set(shop.collection('meta').doc('counters'), { bill: 0 });
  batch.set(u, { ownerName: b.ownerName, phone: b.phone, language: b.language, email: user.email ?? null, defaultShopId: shop.id });
  await batch.commit();
  return { shopId: shop.id };
});
