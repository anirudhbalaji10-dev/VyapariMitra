'use client';
import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import Skeleton from '@/components/Skeleton';
import Empty from '@/components/Empty';
import { inr, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
function Bar({ v }: { v: string }) { const r = useRef<SVGSVGElement>(null); useEffect(() => { try { if (r.current) JsBarcode(r.current, v, { format: 'CODE128', height: 36, fontSize: 11, margin: 0, displayValue: true }); } catch {} }, [v]); return <svg ref={r} />; }
export default function Labels() {
  const d = useDB(); const { user } = useAuth(); const [sel, setSel] = useState<Record<string, boolean>>({}); const [copies, setCopies] = useState('1');
  if (!d || !user) return <Skeleton />; if (user.role !== 'owner') return <p>Only the owner can print labels.</p>;
  const act = d.products.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)), chosen = act.filter((p) => sel[p.id]), n = Math.min(50, Math.max(1, parseInt(copies) || 1));
  if (!act.length) return <><h1>Barcode labels</h1><Empty title="No products yet" text="Add products first, then print labels for the shelf." href="/inventory" label="Go to Inventory" /></>;
  return <><div className="noprint"><h1>Barcode labels</h1><p className="mut">Pick products and print stickers. The barcode is the product&apos;s barcode, or its SKU if it has none.</p>
    <div className="row"><div style={{ maxWidth: 160 }}><label>Copies of each</label><input type="number" min="1" max="50" value={copies} onChange={(e) => setCopies(e.target.value)} /></div>
      <button className="btn sec" onClick={() => setSel(Object.fromEntries(act.map((p) => [p.id, true])))}>Select all</button><button className="btn sec" onClick={() => setSel({})}>Clear</button><button className="btn" disabled={!chosen.length} onClick={() => window.print()}>Print {chosen.length * n} labels</button></div>
    <div className="card">{act.map((p) => <label key={p.id} style={{ display: 'flex', gap: '.5rem', alignItems: 'center', color: 'var(--ink)', fontSize: '1rem' }}><input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={!!sel[p.id]} onChange={(e) => setSel({ ...sel, [p.id]: e.target.checked })} />{p.name} <span className="mut">{p.barcode || p.sku || 'no code'}</span></label>)}</div></div>
    {chosen.length > 0 && <div className="receipt labels">{chosen.flatMap((p) => Array.from({ length: n }, (_, i) => <div className="lbl" key={p.id + i}><b>{p.name}</b><div>{inr(p.pricePaise)} {p.unit && '· ' + p.unit}</div><Bar v={p.barcode || p.sku || p.id} /></div>))}</div>}</>;
}
