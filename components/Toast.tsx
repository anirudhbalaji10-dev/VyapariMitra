'use client';
import { useEffect, useState } from 'react';
export default function Toast() {
  const [m, setM] = useState('');
  useEffect(() => { let t: ReturnType<typeof setTimeout>; const f = (e: Event) => { setM((e as CustomEvent<string>).detail); clearTimeout(t); t = setTimeout(() => setM(''), 2800); }; window.addEventListener('vm-toast', f); return () => { window.removeEventListener('vm-toast', f); clearTimeout(t); }; }, []);
  return m ? <div className="toast noprint" role="status">{m}</div> : null;
}
