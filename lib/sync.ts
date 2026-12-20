'use client';
import { useEffect, useState } from 'react';
import { collection, deleteField, doc, DocumentReference, increment, onSnapshot, writeBatch } from 'firebase/firestore';
import { db as fdb } from './firebase';
import { applyCost, applyMeta, applyRemote, Col, replaceAll, resetLocal, scrubCosts, setWriteHook, Settings, snapshotDB } from './store';
type St = 'off' | 'loading' | 'ready' | 'error'; type Rec = Record<string, unknown>;
let detail = '';
export const syncDetail = () => detail;
let state: St = 'off', stop: (() => void) | null = null; const ls = new Set<() => void>();
const setState = (s: St) => { state = s; ls.forEach((f) => f()); };
export function useSyncState(): St { const [s, set] = useState<St>(state); useEffect(() => { const f = () => set(state); ls.add(f); f(); return () => { ls.delete(f); }; }, []); return s; }
const COLS: Col[] = ['products', 'sales', 'moves', 'customers', 'ledger', 'expenses', 'purchases', 'audit'];
const OWNER_ONLY: Col[] = ['expenses', 'purchases', 'audit']; // employees never download these
const INC: Partial<Record<Col, string>> = { products: 'stock', customers: 'balancePaise' }; // numbers two devices change at once are merged with increments
const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const strip = (o: Rec) => { const r = { ...o }; delete r.costPaise; return r; }; // cost prices live in their own owner-only collection
const view = (c: Col, o: Rec) => (c === 'products' ? strip(o) : o);
export function stopSync() { if (stop) stop(); stop = null; setState('off'); }
export function startSync(shopId: string, role: string) {
  if (stop) return; detail = ''; setState('loading');
  const owner = role === 'owner', readCols = owner ? COLS : COLS.filter((c) => !OWNER_ONLY.includes(c));
  const base = `shops/${shopId}`, synced: Record<string, string> = {}, unsubs: (() => void)[] = [], first: Promise<void>[] = [], inflight = new Set<string>();
  const costMap: Record<string, number> = {}, legacy: Record<string, number> = {}, cleanup = new Set<string>();
  const remote = {} as Record<Col, Rec[]>; let deferred: Record<string, [Col, string, Rec]> = {}, rSettings: Settings | undefined, rN = 0, live = false, dead = false, flushing = false, again = false, timer: ReturnType<typeof setTimeout> | undefined;
  COLS.forEach((c) => { remote[c] = []; });
  try { const own = localStorage.getItem('vm-local-shop'); if (own !== shopId) resetLocal(); localStorage.setItem('vm-local-shop', shopId); } catch {}
  const fail = (e?: unknown) => { if (e) detail = ((e as { code?: string }).code || 'error') + ': ' + ((e as { message?: string }).message || ''); if (!dead && state !== 'ready') setState('error'); };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, 300); };
  const take = (c: Col, id: string, data: Rec) => {
    const key = c + '/' + id, prevJ = synced[key], f = INC[c]; synced[key] = canon(data);
    const cur = (snapshotDB()[c] as unknown as Rec[]).find((x) => x.id === id);
    if (cur && prevJ && canon(view(c, cur)) !== prevJ) { const m: Rec = { ...data, ...cur }; if (f) m[f] = Number(cur[f]) + (Number(data[f]) - Number((JSON.parse(prevJ) as Rec)[f])); applyRemote(c, id, m); } // a local change is not sent yet: keep it and add the other device's change
    else applyRemote(c, id, c === 'products' ? { ...data, costPaise: owner ? (costMap[id] ?? legacy[id] ?? (cur?.costPaise as number | undefined) ?? 0) : 0 } : data);
  };
  readCols.forEach((c) => { first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(collection(fdb, `${base}/${c}`), (snap) => {
    snap.docChanges().forEach((ch) => {
      const id = ch.doc.id, key = c + '/' + id; if (ch.doc.metadata.hasPendingWrites) return;
      if (ch.type === 'removed') { delete synced[key]; if (live) applyRemote(c, id, null); return; }
      const data = { ...ch.doc.data(), id } as Rec;
      if (c === 'products' && 'costPaise' in data) { legacy[id] = Number(data.costPaise) || 0; delete data.costPaise; if (owner) cleanup.add(id); } // older versions stored the cost on the product: move it
      if (!live) { synced[key] = canon(data); remote[c] = remote[c].filter((x) => x.id !== id).concat(data); } else if (inflight.has(key)) deferred[key] = [c, id, data]; else take(c, id, data);
    }); res();
  }, (e) => { fail(e); res(); })); })); });
  if (owner) first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(collection(fdb, `${base}/costs`), (snap) => {
    snap.docChanges().forEach((ch) => { const id = ch.doc.id, k = 'costs/' + id; if (ch.doc.metadata.hasPendingWrites) return;
      if (ch.type === 'removed') { delete costMap[id]; delete synced[k]; return; }
      const v = Number(ch.doc.data().costPaise) || 0; costMap[id] = v; synced[k] = String(v); if (live && !inflight.has(k)) applyCost(id, v); }); res();
  }, (e) => { fail(e); res(); })); }));
  first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(doc(fdb, `${base}/meta/settings`), (s) => {
    if (!s.metadata.hasPendingWrites) { const v = s.data() as Settings | undefined; if (v) { synced['meta/settings'] = canon(v); if (!live) rSettings = v; else if (!inflight.has('meta/settings')) applyMeta({ settings: v }); } } res();
  }, (e) => { fail(e); res(); })); }));
  first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(doc(fdb, `${base}/counters/main`), (s) => {
    if (!s.metadata.hasPendingWrites) { const n = Number(s.data()?.n) || 0; synced['counters/main'] = String(n); if (!live) rN = n; else if (!inflight.has('counters/main')) applyMeta({ n }); } res();
  }, (e) => { fail(e); res(); })); }));
  const flush = async () => {
    if (dead || !live) return; if (flushing) { again = true; return; } flushing = true;
    try {
      const d = snapshotDB(), ops: { ref: DocumentReference; data?: Rec }[] = [], done: [string, string][] = [], cleaned = [...cleanup];
      cleaned.forEach((id) => ops.push({ ref: doc(fdb, `${base}/products/${id}`), data: { costPaise: deleteField() } }));
      COLS.forEach((c) => { const seen = new Set<string>();
        (d[c] as unknown as Rec[]).forEach((o) => {
          const id = String(o.id), key = c + '/' + id, j = canon(view(c, o)); seen.add(key);
          if (c === 'products' && !owner) { // employees may only change stock of existing products
            if (!synced[key]) return; const dl = Number(o.stock) - Number((JSON.parse(synced[key]) as Rec).stock);
            if (dl) { ops.push({ ref: doc(fdb, `${base}/${c}/${id}`), data: { stock: increment(dl) } }); done.push([key, j]); } return;
          }
          if (synced[key] !== j) { const data = JSON.parse(j) as Rec, f = INC[c]; if (f && synced[key]) data[f] = increment(Number(o[f]) - Number((JSON.parse(synced[key]) as Rec)[f]));
            ops.push({ ref: doc(fdb, `${base}/${c}/${id}`), data }); done.push([key, j]); }
          if (c === 'products') { const ck = 'costs/' + id, cj = String(Number(o.costPaise) || 0); if (synced[ck] !== cj) { ops.push({ ref: doc(fdb, `${base}/${ck}`), data: { costPaise: Number(cj) } }); done.push([ck, cj]); } }
        });
        if (c === 'expenses' && owner) Object.keys(synced).filter((k) => k.startsWith('expenses/') && !seen.has(k)).forEach((k) => { ops.push({ ref: doc(fdb, `${base}/${k}`) }); done.push([k, '']); }); });
      const sj = canon(d.settings); if (owner && synced['meta/settings'] !== sj) { ops.push({ ref: doc(fdb, `${base}/meta/settings`), data: JSON.parse(sj) }); done.push(['meta/settings', sj]); }
      if (synced['counters/main'] !== String(d.n)) { ops.push({ ref: doc(fdb, `${base}/counters/main`), data: { n: d.n } }); done.push(['counters/main', String(d.n)]); }
      if (ops.length) {
        done.forEach(([k]) => inflight.add(k));
        try { for (let i = 0; i < ops.length; i += 400) { const b = writeBatch(fdb); ops.slice(i, i + 400).forEach((o) => (o.data ? b.set(o.ref, o.data, { merge: true }) : b.delete(o.ref))); await b.commit(); }
          done.forEach(([k, j]) => { if (j) synced[k] = j; else delete synced[k]; }); cleaned.forEach((id) => cleanup.delete(id)); } catch { timer = setTimeout(flush, 5000); }
        inflight.clear(); const df = deferred; deferred = {}; Object.values(df).forEach(([c, id, data]) => take(c, id, data));
      }
    } finally { flushing = false; if (again) { again = false; flush(); } }
  };
  const timeout = setTimeout(() => fail(new Error('Timed out after 12 seconds waiting for Firestore.')), 12000);
  Promise.all(first).then(() => {
    if (dead || state === 'error') return; clearTimeout(timeout);
    remote.products = remote.products.map((p) => ({ ...p, costPaise: owner ? (costMap[String(p.id)] ?? legacy[String(p.id)] ?? 0) : 0 }));
    const empty = COLS.every((c) => !remote[c].length) && !rSettings;
    if (!empty) replaceAll(remote, rSettings, rN); // the cloud is the source of truth
    live = true; setWriteHook(schedule); if (empty || cleanup.size || (owner && scrubCosts())) schedule(); setState('ready');
  });
  stop = () => { dead = true; clearTimeout(timer); clearTimeout(timeout); unsubs.forEach((u) => u()); setWriteHook(null); };
}
