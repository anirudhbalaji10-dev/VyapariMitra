import { z } from 'zod';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { handle, HttpError, requireUser } from '@/lib/server';
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), name: z.string().min(1).max(80), email: z.string().email(), password: z.string().min(8).max(100) }),
  z.object({ action: z.literal('toggle'), uid: z.string().min(1), active: z.boolean() }),
  z.object({ action: z.literal('remove'), uid: z.string().min(1) }),
  z.object({ action: z.literal('discount'), uid: z.string().min(1), pct: z.number().min(0).max(100) }),
]);
export const POST = handle(async (req) => {
  const user = await requireUser(req), b = Body.parse(await req.json()), db = adminDb();
  const me = await db.doc(`users/${user.uid}`).get(); if (me.data()?.role !== 'owner') throw new HttpError(403, 'Only the owner can manage employees.');
  const shopId = me.data()!.shopId as string;
  if (b.action === 'create') {
    let uid = '';
    try { uid = (await adminAuth().createUser({ email: b.email, password: b.password, displayName: b.name })).uid; }
    catch (e) { throw new HttpError(400, (e as { code?: string }).code === 'auth/email-already-exists' ? 'That email already has an account.' : 'Could not create the account.'); }
    const batch = db.batch();
    batch.set(db.doc(`users/${uid}`), { role: 'employee', name: b.name, email: b.email, shopId, active: true, maxDiscountPct: 5 });
    batch.set(db.doc(`shops/${shopId}/members/${uid}`), { role: 'employee', name: b.name, email: b.email, active: true, maxDiscountPct: 5 });
    await batch.commit(); return { uid };
  }
  const m = await db.doc(`shops/${shopId}/members/${b.uid}`).get();
  if (!m.exists || m.data()!.role !== 'employee') throw new HttpError(404, 'Employee not found.');
  if (b.action === 'toggle') { await adminAuth().updateUser(b.uid, { disabled: !b.active }); await db.doc(`users/${b.uid}`).update({ active: b.active }); await m.ref.update({ active: b.active }); }
  else if (b.action === 'discount') { await db.doc(`users/${b.uid}`).update({ maxDiscountPct: b.pct }); await m.ref.update({ maxDiscountPct: b.pct }); }
  else { await adminAuth().deleteUser(b.uid); await db.doc(`users/${b.uid}`).delete(); await m.ref.delete(); }
  return { ok: true };
});
