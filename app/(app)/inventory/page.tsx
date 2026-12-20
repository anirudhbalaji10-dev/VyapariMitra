'use client';
import Empty from '@/components/Empty';
import Skeleton from '@/components/Skeleton';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { addProduct, adjustStock, csv, importProducts, inr, Product, updateProduct, useDB } from '@/lib/store';
import { useAuth } from '@/context/AuthProvider';
export default function Inventory() {
  const d = useDB(); const { user } = useAuth();
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [sort, setSort] = useState('name'); const [edit, setEdit] = useState<Product | 'new' | null>(null); const [err, setErr] = useState(''); const [imp, setImp] = useState(''); const [adj, setAdj] = useState<Record<string, string>>({});
  if (!d || !user) return <Skeleton />; const owner = user.role === 'owner';
  const act = d.products.filter((p) => !p.archived), cats = Array.from(new Set(act.map((p) => p.category)));
  const list = act.filter((p) => (p.name + p.sku + p.barcode).toLowerCase().includes(q.toLowerCase()) && (!cat || p.category === cat))
    .sort((a, b) => sort === 'price' ? a.pricePaise - b.pricePaise : sort === 'stock' ? a.stock - b.stock : a.name.localeCompare(b.name));
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) || '').trim(); const R = (k: string) => Math.round((parseFloat(g(k)) || 0) * 100);
    const v = { name: g('name'), sku: g('sku'), barcode: g('barcode'), category: g('category') || 'General', unit: g('unit'), costPaise: R('cost'), pricePaise: R('price'), gstBps: R('gst'), min: parseInt(g('min')) || 0, expiry: g('expiry') || undefined, loose: f.get('loose') === 'on' };
    if (!v.name || v.pricePaise <= 0) { setErr('Enter a name and a selling price above 0.'); return; }
    if (edit === 'new') addProduct({ ...v, stock: parseFloat(g('stock')) || 0 }, user!.name); else if (edit) updateProduct(edit.id, v);
    setEdit(null); setErr('');
  }
  function apply(p: Product) { try { adjustStock(p.id, parseFloat(adj[p.id] || ''), user!.name); setAdj({ ...adj, [p.id]: '' }); setErr(''); } catch (x) { setErr(x instanceof Error ? x.message : 'Could not adjust'); } }
  const e = edit && edit !== 'new' ? edit : null, F = (k: keyof Product) => e ? String(e[k] ?? '') : '';
  return <><div className="row"><div><h1>Inventory</h1><span className="mut">{owner ? 'Manage products and stock' : 'View-only for employees'}</span></div>{owner && <button className="btn" onClick={() => { setEdit('new'); setErr(''); }}>Add product</button>}{owner && <><Link className="btn sec" href="/stockcount">Stock count</Link><Link className="btn sec" href="/labels">Print labels</Link></>}</div>
    {err && <p className="err" role="alert">{err}</p>}
    {owner && <div className="card"><h2>Import products from a CSV file</h2><p className="mut">Columns: name and price are required. Optional: cost, stock, category, unit, gst, min, barcode, sku, expiry.</p><div className="row"><input type="file" accept=".csv,text/csv" onChange={(ev) => { const el = ev.target, f = el.files?.[0]; if (f) f.text().then((t) => { try { const r = importProducts(t, user!.name); setImp(`Added ${r.added} products.` + (r.skipped.length ? ' Skipped: ' + r.skipped.slice(0, 5).join('; ') + '.' : '')); } catch (x) { setImp(x instanceof Error ? x.message : 'Import failed'); } el.value = ''; }); }} /><button className="btn sec sm" onClick={() => csv([['name', 'price', 'cost', 'stock', 'category', 'unit', 'gst', 'min', 'barcode', 'sku', 'expiry'], ['Tea 250 g', '130', '105', '20', 'Beverages', '250 g', '5', '6', '8901234567890', 'TEA250', '']], 'products-template.csv')}>Download template</button></div>{imp && <p>{imp}</p>}</div>}
    {owner && edit && <form className="card" key={e ? e.id : 'new'} onSubmit={save}><h2>{e ? 'Edit product' : 'Add product'}</h2>
      <div className="row"><div><label>Name</label><input name="name" defaultValue={F('name')} required /></div><div><label>SKU</label><input name="sku" defaultValue={F('sku')} /></div><div><label>Barcode</label><input name="barcode" defaultValue={F('barcode')} /></div><div><label>Category</label><input name="category" defaultValue={F('category')} /></div><div><label>Unit</label><input name="unit" defaultValue={F('unit')} placeholder="1 kg" /></div></div>
      <div className="row"><div><label>Cost (₹)</label><input name="cost" type="number" step="0.01" min="0" defaultValue={e ? e.costPaise / 100 : ''} /></div><div><label>Selling price (₹)</label><input name="price" type="number" step="0.01" min="0" defaultValue={e ? e.pricePaise / 100 : ''} required /></div>
        <div><label>GST %</label><input name="gst" type="number" step="0.01" min="0" defaultValue={e ? e.gstBps / 100 : 0} /></div>{!e && <div><label>Opening stock</label><input name="stock" type="number" min="0" step="any" defaultValue={0} /></div>}<div><label>Alert at</label><input name="min" type="number" min="0" defaultValue={e ? e.min : 5} /></div><div><label>Expiry date</label><input name="expiry" type="date" defaultValue={F('expiry')} /></div><div><label>Sold by weight or volume</label><input name="loose" type="checkbox" defaultChecked={!!e?.loose} style={{ width: 'auto' }} /></div></div>
      <button className="btn">Save</button> <button type="button" className="link" onClick={() => setEdit(null)}>Cancel</button></form>}
    <div className="row"><div><label>Search</label><input value={q} onChange={(x) => setQ(x.target.value)} placeholder="Name, SKU or barcode" /></div><div><label>Category</label><select value={cat} onChange={(x) => setCat(x.target.value)}><option value="">All</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div><label>Sort by</label><select value={sort} onChange={(x) => setSort(x.target.value)}><option value="name">Name</option><option value="price">Price</option><option value="stock">Stock</option></select></div></div>
    <div className="card scroll"><table><thead><tr><th>Item</th><th>Category</th><th>Price</th>{owner && <th>Cost</th>}<th>Stock</th><th>Status</th>{owner && <th>Adjust (+/−)</th>}</tr></thead><tbody>
      {list.map((p) => <tr key={p.id}><td><b>{p.name}</b><br /><span className="mut">{p.sku} · {p.unit}{p.expiry ? ' · exp ' + p.expiry : ''}</span></td><td>{p.category}</td><td>{inr(p.pricePaise)}</td>{owner && <td>{inr(p.costPaise)}</td>}<td>{p.stock}</td>
        <td className={p.stock <= 0 ? 'red' : p.stock <= p.min ? 'amb' : ''}>{p.stock <= 0 ? 'Out of stock' : p.stock <= p.min ? 'Low' : 'OK'}</td>
        {owner && <td><div style={{ display: 'flex', gap: '.3rem' }}><input style={{ width: 70 }} type="number" step="any" aria-label={'Adjust ' + p.name} value={adj[p.id] || ''} onChange={(x) => setAdj({ ...adj, [p.id]: x.target.value })} /><button className="btn sm" onClick={() => apply(p)}>Apply</button>
          <button className="link" onClick={() => { setEdit(p); setErr(''); window.scrollTo(0, 0); }}>Edit</button><button className="link" onClick={() => { if (confirm('Archive ' + p.name + '? It will disappear from billing and the customer shop. Old bills are kept.')) updateProduct(p.id, { archived: true }); }}>Archive</button></div></td>}</tr>)}
      {!list.length && <tr><td colSpan={7}><Empty title={act.length ? 'No products match' : 'No products yet'} text={act.length ? 'Try a different search or category.' : owner ? 'Add your first product, or import a CSV file above.' : 'The owner has not added any products yet.'} /></td></tr>}</tbody></table></div>
    <div className="card"><h2>Recent stock movements</h2>{d.moves.slice(-12).reverse().map((m) => <div key={m.id}>{new Date(m.t).toLocaleString('en-IN')} · {m.name} · <b className={m.delta < 0 ? 'red' : ''}>{m.delta > 0 ? '+' : ''}{m.delta}</b> → {m.after} · {m.type}</div>)}{!d.moves.length && <p className="mut">No movements yet.</p>}</div></>;
}
