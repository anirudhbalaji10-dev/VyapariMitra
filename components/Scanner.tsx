'use client';
import { useEffect, useRef, useState } from 'react';
type BD = new (o: object) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
export default function Scanner({ onCode }: { onCode: (c: string) => void }) {
  const [on, setOn] = useState(false); const [msg, setMsg] = useState(''); const v = useRef<HTMLVideoElement>(null); const cb = useRef(onCode); cb.current = onCode;
  useEffect(() => {
    if (!on) return; let stop = false, stream: MediaStream | null = null, last = '', lastT = 0;
    const B = (window as unknown as { BarcodeDetector?: BD }).BarcodeDetector;
    if (!B) { setMsg('This browser cannot scan barcodes. Use Chrome on Android or desktop.'); return; }
    const det = new B({ formats: ['ean_13', 'ean_8', 'upc_a', 'code_128', 'qr_code'] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
      stream = s; if (v.current) { v.current.srcObject = s; v.current.play(); }
      const tick = async () => { if (stop) return; try { const c = (await det.detect(v.current!))[0]?.rawValue; if (c && (c !== last || Date.now() - lastT > 2500)) { last = c; lastT = Date.now(); cb.current(c); } } catch {} setTimeout(tick, 300); };
      tick();
    }).catch(() => setMsg('Camera permission was blocked, or the site is not on HTTPS.'));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [on]);
  return <div className="noprint"><button className="btn sec sm" onClick={() => { setMsg(''); setOn(!on); }}>{on ? 'Stop camera' : 'Scan with camera'}</button>{msg && <p className="err">{msg}</p>}
    {on && !msg && <video ref={v} muted playsInline style={{ width: '100%', maxWidth: 320, borderRadius: 12, marginTop: '.5rem', display: 'block' }} />}</div>;
}
