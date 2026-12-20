import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { handle, HttpError, requireUser } from '@/lib/server';
const Body = z.object({ question: z.string().min(2).max(500) });
export const maxDuration = 25;
const hits = new Map<string, number[]>();
type It = { productId: string; name: string; qty: number; costPaise?: number };
type Sale = { t: number; totalPaise: number; taxPaise?: number; retPaise?: number; retTax?: number; refunded?: number; items: It[]; returns?: { lines: { productId: string; qty: number }[] }[] };
export const POST = handle(async (req) => {
  const user = await requireUser(req), { question } = Body.parse(await req.json());
  const gKey = process.env.GEMINI_API_KEY, aKey = process.env.ANTHROPIC_API_KEY; if (!gKey && !aKey) throw new HttpError(503, 'The AI key is not set up on the server.');
  const now = Date.now(), recent = (hits.get(user.uid) || []).filter((t) => now - t < 60000);
  if (recent.length >= 8) throw new HttpError(429, 'Please wait a minute before asking again.'); hits.set(user.uid, [...recent, now]);
  const db = adminDb(), me = (await db.doc(`users/${user.uid}`).get()).data();
  if (me?.role !== 'owner') throw new HttpError(403, 'Only the owner can use Vyapari AI.');
  const base = `shops/${me.shopId}`, day = 864e5, ts = Math.floor((now + 19800000) / day) * day - 19800000; // start of today in India
  const [sa, pr, co, cu, ex] = await Promise.all([db.collection(`${base}/sales`).where('t', '>=', ts - 60 * day).get(), db.collection(`${base}/products`).get(), db.collection(`${base}/costs`).get(), db.collection(`${base}/customers`).get(), db.collection(`${base}/expenses`).where('t', '>=', ts - 31 * day).get()]);
  const cost: Record<string, number> = {}; co.docs.forEach((c) => { cost[c.id] = Number(c.data().costPaise) || 0; });
  const S = sa.docs.map((d) => d.data() as Sale).filter((s) => !s.refunded);
  const agg = (from: number, to: number) => { let rev = 0, tax = 0, cogs = 0, bills = 0; const q: Record<string, number> = {};
    S.filter((s) => s.t >= from && s.t < to).forEach((s) => { bills++; rev += s.totalPaise - (s.retPaise || 0); tax += (s.taxPaise || 0) - (s.retTax || 0);
      s.items.forEach((i) => { const r = (s.returns || []).reduce((a, x) => a + x.lines.filter((l) => l.productId === i.productId).reduce((b, l) => b + l.qty, 0), 0), kept = i.qty - r;
        cogs += (i.costPaise || cost[i.productId] || 0) * kept; if (kept > 0) q[i.name] = (q[i.name] || 0) + kept; }); });
    return { salesRupees: Math.round(rev / 100), bills, grossProfitRupees: Math.round((rev - tax - cogs) / 100), q }; };
  const l30 = agg(ts - 29 * day, ts + day), strip = (a: ReturnType<typeof agg>) => ({ salesRupees: a.salesRupees, bills: a.bills, grossProfitRupees: a.grossProfitRupees });
  const P = pr.docs.map((d) => d.data()).filter((p) => !p.archived), owed = cu.docs.map((d) => Number(d.data().balancePaise) || 0).filter((b) => b > 0), exp: Record<string, number> = {};
  ex.docs.forEach((e) => { const v = e.data(); exp[v.category] = (exp[v.category] || 0) + Math.round(v.amountPaise / 100); });
  const ctx = { today: strip(agg(ts, ts + day)), yesterday: strip(agg(ts - day, ts)), last7Days: strip(agg(ts - 6 * day, ts + day)), previous7Days: strip(agg(ts - 13 * day, ts - 6 * day)), last30Days: strip(l30),
    topSellers30Days: Object.entries(l30.q).sort((a, b) => b[1] - a[1]).slice(0, 10), notSoldIn30Days: P.filter((p) => !l30.q[p.name]).map((p) => p.name).slice(0, 15),
    lowStock: P.filter((p) => p.stock > 0 && p.stock <= p.min).map((p) => `${p.name}: ${p.stock} left`), outOfStock: P.filter((p) => p.stock <= 0).map((p) => p.name),
    customerCreditOutstandingRupees: Math.round(owed.reduce((a, b) => a + b, 0) / 100), customersOwing: owed.length, expensesLast31DaysRupees: exp };
  const system = 'You are Vyapari AI, a business assistant for an Indian kirana shop owner. Answer ONLY from the JSON figures provided. Never invent numbers. If the data needed is missing, say so. Gross profit does not include expenses. Reply in the same language as the question (English, Kannada or Hindi) in short, simple sentences. You cannot change any data, so never claim to have done an action.';
  const prompt = `Shop figures (amounts in rupees):\n${JSON.stringify(ctx)}\n\nQuestion: ${question}`;
  if (gKey) { // Google Gemini (used when GEMINI_API_KEY is set). Retries when Google is busy and can fall back to other models.
    const first = process.env.AI_MODEL; if (!first) throw new HttpError(503, 'Set AI_MODEL to a Gemini model name on the server.');
    const models = [first, ...(process.env.AI_MODEL_FALLBACK || '').split(',').map((s) => s.trim()).filter(Boolean)]; let last = '';
    for (const m of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': gKey },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 1500 } }) });
        if (r.ok) { const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
          return { answer: (j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').trim() || 'I could not find an answer.' }; }
        let why = ''; try { why = ((await r.json()) as { error?: { message?: string } }).error?.message || ''; } catch {}
        last = `Google said (${r.status}) for ${m}: ${why.slice(0, 160) || 'no details'}`;
        if (![429, 500, 503].includes(r.status)) throw new HttpError(502, last); // wrong key or model: retrying will not help
        await new Promise((res) => setTimeout(res, 800));
      }
    }
    throw new HttpError(502, last + ' Google is busy. Try again in a minute.');
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': aKey!, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 600, system, messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) { let why = ''; try { why = ((await r.json()) as { error?: { message?: string } }).error?.message || ''; } catch {} throw new HttpError(502, `The AI service said (${r.status}): ${why.slice(0, 220) || 'no details'}`); }
  const j = (await r.json()) as { content?: { text?: string }[] }; return { answer: (j.content || []).map((c) => c.text || '').join('').trim() || 'I could not find an answer.' };
});
