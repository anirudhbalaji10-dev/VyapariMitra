'use client';
import Skeleton from '@/components/Skeleton';
import { useState } from 'react';
import { DB, inr, keptItems, metrics, useDB } from '@/lib/store';
import { api } from '@/lib/api';
import { firebaseReady } from '@/lib/firebase';
import { useAuth } from '@/context/AuthProvider';
const day = (n: number) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - n); return x.getTime(); };
function answer(d: DB, q: string): string {
  const t = q.toLowerCase(), act = d.products.filter((p) => !p.archived), low = act.filter((p) => p.stock <= p.min);
  const sold = (from: number) => { const m: Record<string, number> = {}; d.sales.filter((s) => !s.refunded && s.t >= from).forEach((s) => keptItems(s).forEach((i) => { m[i.name] = (m[i.name] || 0) + i.qty; })); return m; };
  if (/why|decreas|drop|fell/.test(t)) { const a = metrics(d, day(6)), b = metrics(d, day(13), day(6)), out = act.filter((p) => p.stock <= 0).map((p) => p.name);
    return `Last 7 days: ${inr(a.rev)} from ${a.S.length} bill${a.S.length === 1 ? '' : 's'}. The 7 days before: ${inr(b.rev)} from ${b.S.length} bill${b.S.length === 1 ? '' : 's'}. ${a.rev < b.rev ? 'Sales are lower.' : 'Sales are not lower.'}${out.length ? ' Out of stock now: ' + out.join(', ') + '. Missing items can cost sales.' : ''}`; }
  if (/reorder|order|buy/.test(t)) return low.length ? 'Suggested reorder (to reach twice the alert level):\n' + low.map((p) => `• ${p.name}: ${p.stock} left, order about ${Math.max(p.min * 2 - p.stock, 1)}`).join('\n') : 'Nothing needs reordering right now.';
  if (/profit|margin/.test(t)) { const m = metrics(d, new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime());
    const thin = act.filter((p) => p.pricePaise > 0 && (p.pricePaise - p.costPaise) / p.pricePaise < 0.1).map((p) => p.name);
    return `This month: net sales ${inr(m.rev - m.tax)}, cost of goods ${inr(m.cogs)}, estimated gross profit ${inr(m.gp)}. After recorded expenses: ${inr(m.op)}.${thin.length ? '\nItems with under 10% margin: ' + thin.join(', ') + '.' : ''}`; }
  if (/credit|khata|owe|outstanding/.test(t)) { const c = d.customers.filter((x) => x.balancePaise > 0).sort((a, b) => b.balancePaise - a.balancePaise);
    return c.length ? `Outstanding credit: ${inr(c.reduce((a, x) => a + x.balancePaise, 0))}.\n` + c.slice(0, 5).map((x) => `• ${x.name}: ${inr(x.balancePaise)}`).join('\n') : 'No customer owes you anything right now.'; }
  if (/slow|not selling|dead/.test(t)) { const s = sold(day(29)), n = act.filter((p) => !s[p.name]).map((p) => p.name); return n.length ? 'No sales in the last 30 days: ' + n.join(', ') : 'Every product sold at least once in the last 30 days.'; }
  if (/top|best|most|sold/.test(t)) { const s = Object.entries(sold(day(6))).sort((a, b) => b[1] - a[1]).slice(0, 5); return s.length ? 'Best sellers, last 7 days:\n' + s.map(([n, c]) => `• ${n}: ${c}`).join('\n') : 'No sales in the last 7 days yet.'; }
  if (/low|running|stock/.test(t)) return low.length ? 'Low or out of stock:\n' + low.map((p) => `• ${p.name}: ${p.stock} left (alert at ${p.min})`).join('\n') : 'All items are above their alert level.';
  if (/sale|revenue|today/.test(t)) { const m = metrics(d, day(0)); return `Today: ${inr(m.rev)} from ${m.S.length} bill${m.S.length === 1 ? '' : 's'}.`; }
  return 'I can answer about today\'s sales, best sellers, low stock, reorders, slow items, gross profit, customer credit, and why sales changed.';
}
export default function AI() {
  const d = useDB(); const { user } = useAuth(); const [msgs, set] = useState<{ me: boolean; t: string }[]>([]); const [q, setQ] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can use Vyapari AI.</p>;
  const ask = async (x: string) => {
    if (!x.trim()) return; const base = [...msgs, { me: true, t: x }]; setQ('');
    if (!firebaseReady) { set([...base, { me: false, t: answer(d, x) }]); return; }
    set([...base, { me: false, t: 'Thinking…' }]); let t = '';
    try { t = (await api<{ answer: string }>('/api/ai', { question: x })).answer; } catch (e) { t = answer(d, x) + '\n\n(The AI service could not be reached: ' + (e instanceof Error ? e.message : 'error') + '. This is the basic answer.)'; }
    set([...base, { me: false, t }]);
  };
  return <><h1>Vyapari AI</h1><p className="mut">{firebaseReady ? 'Ask in English, Kannada or Hindi. Answers come from your real shop figures. If the AI service is not set up, you get a basic answer instead.' : 'Basic answers from fixed rules. Connect Firebase and an AI key for free-form questions.'}</p>
    <div className="row">{['What were my sales today?', 'Which products sold the most this week?', 'What should I reorder?', 'Which products are not selling?', 'What is my gross profit this month?', 'How much credit is outstanding?', 'Why did my sales decrease?'].map((s) => <button key={s} className="btn sec sm" onClick={() => ask(s)}>{s}</button>)}</div>
    <div className="card">{msgs.map((m, i) => <div key={i} className={'msg ' + (m.me ? 'me' : 'bot')}>{m.t}</div>)}{!msgs.length && <p className="mut">Ask a question or tap a suggestion.</p>}
      <form className="row" style={{ marginTop: '.8rem', marginBottom: 0 }} onSubmit={(e) => { e.preventDefault(); ask(q); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about your shop" aria-label="Question" /><button className="btn">Ask</button></form></div></>;
}
