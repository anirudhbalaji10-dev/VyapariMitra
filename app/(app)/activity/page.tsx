'use client';
import { useState } from 'react';
import Skeleton from '@/components/Skeleton';
import Empty from '@/components/Empty';
import { useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
export default function Activity() {
  const d = useDB(); const { user } = useAuth(); const [who, setWho] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can view the activity log.</p>;
  const people = Array.from(new Set(d.audit.map((a) => a.by))), list = d.audit.filter((a) => !who || a.by === who).slice().reverse().slice(0, 300);
  return <><h1>Activity log</h1><p className="mut">Who changed what. Shows the latest 300 entries. Bills are in Sales history.</p>
    <div className="row"><div style={{ maxWidth: 240 }}><label>Person</label><select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{people.map((p) => <option key={p}>{p}</option>)}</select></div></div>
    {list.length ? <div className="card scroll"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>{list.map((a) => <tr key={a.id}><td>{new Date(a.t).toLocaleString('en-IN')}</td><td>{a.by}</td><td>{a.text}</td></tr>)}</tbody></table></div>
      : <Empty title="Nothing logged yet" text="Product, stock, payment, expense and settings changes will appear here." />}</>;
}
