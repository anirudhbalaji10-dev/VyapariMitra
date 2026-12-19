'use client';
import { useEffect } from 'react';
import { PH } from '@/lib/phrases';
export default function Translate() {
  useEffect(() => {
    const m = new WeakMap<Text, { o: string; tr: string }>(); let raf = 0;
    const run = () => {
      const l = localStorage.getItem('vm-lang') || 'en', w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n: Node | null;
      while ((n = w.nextNode())) {
        const t = n as Text, cur = t.nodeValue || '', rec = m.get(t), o = rec && cur === rec.tr ? rec.o : cur, key = o.trim(), p = PH[key];
        const next = p && l !== 'en' ? o.replace(key, p[l === 'kn' ? 0 : 1]) : o;
        if (next !== cur) t.nodeValue = next; m.set(t, { o, tr: next });
      }
    };
    const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
    const ob = new MutationObserver(go); ob.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('vm-lang', go); go();
    return () => { ob.disconnect(); window.removeEventListener('vm-lang', go); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
