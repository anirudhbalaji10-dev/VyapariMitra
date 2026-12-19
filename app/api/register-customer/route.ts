import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { handle, requireUser } from '@/lib/server';
const Body = z.object({ name: z.string().min(1).max(80), phone: z.string().min(8).max(15) });
export const POST = handle(async (req) => {
  const user = await requireUser(req); const b = Body.parse(await req.json()); const u = adminDb().doc(`users/${user.uid}`);
  if ((await u.get()).exists) return { ok: true };
  await u.set({ role: 'customer', name: b.name, email: user.email ?? '', phone: b.phone, active: true }); return { ok: true };
});
