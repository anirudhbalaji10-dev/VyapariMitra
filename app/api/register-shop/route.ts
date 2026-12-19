import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { handle, requireUser } from '@/lib/server';
const Body = z.object({ ownerName: z.string().min(1).max(80), shopName: z.string().min(1).max(80), phone: z.string().min(8).max(15), address: z.string().min(1).max(300), language: z.enum(['en', 'kn', 'hi']) });
export const POST = handle(async (req) => {
  const user = await requireUser(req); const b = Body.parse(await req.json());
  const db = adminDb(); const u = db.doc(`users/${user.uid}`); const ex = await u.get(); if (ex.exists) return { shopId: ex.data()!.shopId };
  const shop = db.collection('shops').doc(); const batch = db.batch();
  batch.set(shop, { name: b.shopName, ownerUid: user.uid, createdAt: FieldValue.serverTimestamp() });
  batch.set(shop.collection('members').doc(user.uid), { role: 'owner', name: b.ownerName, email: user.email ?? '', active: true });
  batch.set(db.doc(`publicShops/${shop.id}`), { name: b.shopName, address: b.address, phone: b.phone, upi: '', products: [], updatedAt: Date.now() });
  batch.set(db.doc(`shops/${shop.id}/meta/settings`), { shop: b.shopName, address: b.address, phone: b.phone, gstin: '', upi: '' });
  batch.set(u, { role: 'owner', name: b.ownerName, email: user.email ?? '', phone: b.phone, language: b.language, shopId: shop.id, active: true });
  await batch.commit(); return { shopId: shop.id };
});
