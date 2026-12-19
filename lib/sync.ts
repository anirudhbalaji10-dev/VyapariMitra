'use client';
import { useEffect, useState } from 'react';
import { collection, doc, DocumentReference, increment, onSnapshot, writeBatch } from 'firebase/firestore';
import { db as fdb } from './firebase';
import { applyMeta, applyRemote, Col, replaceAll, resetLocal, setWriteHook, Settings, snapshotDB } from './store';
type St = 'off' | 'loading' | 'ready' | 'error'; type Rec = Record<string, unknown>;
let state: St = 'off', stop: (() => void) | null = null; const ls = new Set<() => void>();
const setState = (s: St) => { state = s; ls.forEach((f) => f()); };
export function useSyncState(): St { const [s, set] = useState<St>(state); useEffect(() => { const f = () => set(state); ls.add(f); f(); return () => { ls.delete(f); }; }, []); return s; }
const COLS: Col[] = ['products', 'sales', 'moves', 'customers', 'ledger', 'expenses', 'purchases'];
const INC: Partial<Record<Col, string>> = { products: 'stock', customers: 'balancePaise' }; // numbers that two devices change at once are merged with increments
const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
export function stopSync() { if (stop) stop(); stop = null; setState('off'); }
export function startSync(shopId: string) {
  if (stop) return; setState('loading');
  const base = `shops/${shopId}`, synced: Record<string, string> = {}, unsubs: (() => void)[] = [], first: Promise<void>[] = [], inflight = new Set<string>();
  const remote = {} as Record<Col, Rec[]>; let deferred: Record<string, [Col, string, Rec]> = {}, rSettings: Settings | undefined, rN = 0, live = false, dead = false, flushing = false, again = false, timer: ReturnType<typeof setTimeout> | undefined;
  try { const own = localStorage.getItem('vm-local-shop'); if (own !== shopId) resetLocal(); localStorage.setItem('vm-local-shop', shopId); } catch {}
  const fail = () => { if (!dead && state !== 'ready') setState('error'); };
  const take = (c: Col, id: string, data: Rec) => {
    const key = c + '/' + id, prevJ = synced[key], f = INC[c]; synced[key] = canon(data);
    const cur = (snapshotDB()[c] as unknown as Rec[]).find((x) => x.id === id);
    if (cur && prevJ && canon(cur) !== prevJ) { const m: Rec = { ...data, ...cur }; if (f) m[f] = Number(cur[f]) + (Number(data[f]) - Number((JSON.parse(prevJ) as Rec)[f])); applyRemote(c, id, m); } // local change not sent yet: keep it, add the other device's change
    else applyRemote(c, id, data);
  };
  COLS.forEach((c) => { remote[c] = []; first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(collection(fdb, `${base}/${c}`), (snap) => {
    snap.docChanges().forEach((ch) => {
      const id = ch.doc.id, key = c + '/' + id; if (ch.doc.metadata.hasPendingWrites) return;
      if (ch.type === 'removed') { delete synced[key]; if (live) applyRemote(c, id, null); return; }
      const data = { ...ch.doc.data(), id } as Rec;
      if (!live) { synced[key] = canon(data); remote[c] = remote[c].filter((x) => x.id !== id).concat(data); } else if (inflight.has(key)) deferred[key] = [c, id, data]; else take(c, id, data);
    }); res();
  }, () => { fail(); res(); })); })); });
  first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(doc(fdb, `${base}/meta/settings`), (s) => {
    if (!s.metadata.hasPendingWrites) { const v = s.data() as Settings | undefined; if (v) { synced['meta/settings'] = canon(v); if (!live) rSettings = v; else if (!inflight.has('meta/settings')) applyMeta({ settings: v }); } } res();
  }, () => { fail(); res(); })); }));
  first.push(new Promise<void>((res) => { unsubs.push(onSnapshot(doc(fdb, `${base}/counters/main`), (s) => {
    if (!s.metadata.hasPendingWrites) { const n = Number(s.data()?.n) || 0; synced['counters/main'] = String(n); if (!live) rN = n; else if (!inflight.has('counters/main')) applyMeta({ n }); } res();
  }, () => { fail(); res(); })); }));
  const flush = async () => {
    if (dead || !live) return; if (flushing) { again = true; return; } flushing = true;
    try {
      const d = snapshotDB(), ops: { ref: DocumentReference; data?: Rec }[] = [], done: [string, string][] = [];
      COLS.forEach((c) => { const seen = new Set<string>();
        (d[c] as unknown as Rec[]).forEach((o) => { const id = String(o.id), key = c + '/' + id, j = canon(o); seen.add(key); if (synced[key] === j) return;
          const data = JSON.parse(j) as Rec, f = INC[c]; if (f && synced[key]) data[f] = increment(Number(o[f]) - Number((JSON.parse(synced[key]) as Rec)[f]));
          ops.push({ ref: doc(fdb, `${base}/${c}/${id}`), data }); done.push([key, j]); });
        if (c === 'expenses') Object.keys(synced).filter((k) => k.startsWith('expenses/') && !seen.has(k)).forEach((k) => { ops.push({ ref: doc(fdb, `${base}/${k}`) }); done.push([k, '']); }); });
      const sj = canon(d.settings); if (synced['meta/settings'] !== sj) { ops.push({ ref: doc(fdb, `${base}/meta/settings`), data: JSON.parse(sj) }); done.push(['meta/settings', sj]); }
      if (synced['counters/main'] !== String(d.n)) { ops.push({ ref: doc(fdb, `${base}/counters/main`), data: { n: d.n } }); done.push(['counters/main', String(d.n)]); }
      if (ops.length) {
        done.forEach(([k]) => inflight.add(k));
        try { for (let i = 0; i < ops.length; i += 400) { const b = writeBatch(fdb); ops.slice(i, i + 400).forEach((o) => (o.data ? b.set(o.ref, o.data, { merge: true }) : b.delete(o.ref))); await b.commit(); }
          done.forEach(([k, j]) => { if (j) synced[k] = j; else delete synced[k]; }); } catch { timer = setTimeout(flush, 5000); }
        inflight.clear(); const df = deferred; deferred = {}; Object.values(df).forEach(([c, id, data]) => take(c, id, data));
      }
    } finally { flushing = false; if (again) { again = false; flush(); } }
  };
  const timeout = setTimeout(fail, 12000);
  Promise.all(first).then(() => {
    if (dead || state === 'error') return; clearTimeout(timeout);
    const empty = COLS.every((c) => !remote[c].length) && !rSettings;
    if (!empty) replaceAll(remote, rSettings, rN); // the cloud is the source of truth. If it is empty (first device), this device's data is uploaded.
    live = true; setWriteHook(() => { clearTimeout(timer); timer = setTimeout(flush, 300); }); if (empty) flush(); setState('ready');
  });
  stop = () => { dead = true; clearTimeout(timer); clearTimeout(timeout); unsubs.forEach((u) => u()); setWriteHook(null); };
}
