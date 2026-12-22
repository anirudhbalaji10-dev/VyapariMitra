'use client';
import Empty from '@/components/Empty';
import Skeleton from '@/components/Skeleton';
import { FormEvent, useState } from 'react';
import { addExpense, deleteExpense, inr, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
const CATS = ['Rent', 'Electricity', 'Employee salary', 'Transport', 'Packaging', 'Maintenance', 'Other'];
export default function Expenses() {
  const d = useDB(); const { user } = useAuth(); const [err, setErr] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can manage expenses.</p>;
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0); const mo = d.expenses.filter((e) => e.t >= m0.getTime()), by: Record<string, number> = {}; mo.forEach((e) => { by[e.category] = (by[e.category] || 0) + e.amountPaise; });
  function add(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const a = Math.round((parseFloat(String(f.get('amt'))) || 0) * 100); if (a <= 0) { setErr('Enter an amount above 0.'); return; } setErr(''); addExpense({ category: String(f.get('cat')), amountPaise: a, note: String(f.get('note')).trim() }); e.currentTarget.reset(); }
  return <><h1>Expenses</h1><form className="card row" onSubmit={add}><div><label>Category</label><select name="cat">{CATS.map((c) => <option key={c}>{c}</option>)}</select></div><div><label>Amount (₹)</label><input name="amt" type="number" step="0.01" min="0" required /></div><div><label>Note</label><input name="note" /></div><button className="btn">Add expense</button></form>
    {err && <p className="err">{err}</p>}
    <div className="card"><h2>This month: {inr(mo.reduce((a, e) => a + e.amountPaise, 0))}</h2>{Object.entries(by).map(([c, v]) => <div key={c}>{c}: <b>{inr(v)}</b></div>)}{!mo.length && <p className="mut">No expenses this month.</p>}</div>
    <div className="card"><h2>History</h2>{d.expenses.map((e) => <div key={e.id}>{new Date(e.t).toLocaleDateString('en-IN')} · {e.category} · <b>{inr(e.amountPaise)}</b> {e.note && '· ' + e.note} <button className="btn sm danger" onClick={() => deleteExpense(e.id)}>Delete</button></div>)}{!d.expenses.length && <Empty title="No expenses yet" text="Record rent, electricity, salaries and other costs to see your real profit." />}</div></>;
}
