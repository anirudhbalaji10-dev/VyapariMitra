import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { adminAuth, adminDb } from './firebase-admin';
export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
export async function requireUser(req: NextRequest) {
  const h = req.headers.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!t) throw new HttpError(401, 'Sign in to continue.');
  try { return await adminAuth().verifyIdToken(t); } catch { throw new HttpError(401, 'Your session expired. Sign in again.'); }
}
export async function requireRole(uid: string, shopId: string, roles: string[]) {
  const s = await adminDb().doc(`shops/${shopId}/members/${uid}`).get();
  if (!s.exists || !roles.includes(s.data()!.role)) throw new HttpError(403, 'You do not have access to this shop.');
}
export function handle(fn: (req: NextRequest) => Promise<unknown>) {
  return async (req: NextRequest) => {
    try { return NextResponse.json(await fn(req)); }
    catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: 'Check the form: ' + e.issues[0]?.path.join('.') + ' ' + e.issues[0]?.message }, { status: 400 });
      if (e instanceof Error && e.message === 'FIREBASE_ADMIN_NOT_CONFIGURED') return NextResponse.json({ error: 'Server is not set up yet. Add the Firebase admin variables.' }, { status: 503 });
      console.error(e);
      return NextResponse.json({ error: 'Could not complete that. Nothing was saved.' }, { status: 500 });
    }
  };
}
