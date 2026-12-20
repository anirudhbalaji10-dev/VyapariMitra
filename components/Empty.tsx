import Link from 'next/link';
export default function Empty({ title, text, href, label }: { title: string; text?: string; href?: string; label?: string }) {
  return <div className="empty"><svg viewBox="0 0 120 90" width="140" height="105" aria-hidden="true"><rect x="14" y="38" width="92" height="44" rx="6" fill="var(--line)" /><path d="M10 38 L20 14 H100 L110 38 Z" fill="var(--green)" opacity=".85" /><rect x="26" y="50" width="24" height="32" rx="3" fill="var(--surface)" /><rect x="60" y="50" width="34" height="20" rx="3" fill="var(--surface)" /><circle cx="96" cy="16" r="6" fill="#F2B230" /></svg>
    <h2>{title}</h2>{text && <p className="mut">{text}</p>}{href && <Link className="btn" href={href}>{label}</Link>}</div>;
}
