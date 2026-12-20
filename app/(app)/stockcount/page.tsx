'use client';
import { useState } from 'react';
import Skeleton from '@/components/Skeleton';
import Empty from '@/components/Empty';
import { adjustStock, inr, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
export default function StockCount() {
  const d = useDB(); const { user } = useAuth(); const [c, setC] = useState<Record<string, string>>({}); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can count stock.</p>;
  const act = d.products.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name));
  const diffs = act.filter((p) => c[p.id] !== undefined && c[p.id] !== '' && parseFloat(c[p.id]) !== p.stock), gap = (id: string, s: number) => Math.round((parseFloat(c[id]) - s) * 1000) / 1000;
  const apply = () => { if (!diffs.length || !confirm(`Change the stock of ${diffs.length} item${diffs.length > 1 ? 's' : ''} to the counted numbers?`)) return; try { diffs.forEach((p) => adjustStock(p.id, gap(p.id, p.stock), user.name)); setMsg(`Updated ${diffs.length} items.`); setErr(''); setC({}); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not update'); } };
  return <><h1>Stock count</h1><p className="mut">Count what is on the shelf, type it in, and apply the differences. Each change is recorded with your name.</p>
    {act.length ? <><div className="card scroll"><table><thead><tr><th>Item</th><th>In the system</th><th>Counted</th><th>Difference</th><th>Value at cost</th></tr></thead><tbody>
      {act.map((p) => { const has = c[p.id] !== undefined && c[p.id] !== '', g = has ? gap(p.id, p.stock) : 0;
        return <tr key={p.id}><td><b>{p.name}</b><br /><span className="mut">{p.unit}</span></td><td>{p.stock}</td><td><input style={{ width: 90 }} type="number" step="any" min="0" aria-label={'Counted quantity of ' + p.name} value={c[p.id] ?? ''} onChange={(e) => setC({ ...c, [p.id]: e.target.value })} /></td>
          <td className={g < 0 ? 'red' : g > 0 ? 'up' : ''}>{has ? (g > 0 ? '+' : '') + g : ''}</td><td>{has && g ? inr(Math.round(g * p.costPaise)) : ''}</td></tr>; })}</tbody></table></div>
      {err && <p className="err" role="alert">{err}</p>}{msg && <p className="up">{msg}</p>}
      <button className="btn" disabled={!diffs.length} onClick={apply}>Apply {diffs.length} difference{diffs.length === 1 ? '' : 's'}</button></>
      : <Empty title="No products to count" text="Add products first." href="/inventory" label="Go to Inventory" />}</>;
}
