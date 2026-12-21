'use client';
import { KeyboardEvent, RefObject } from 'react';
import { Search, X } from 'lucide-react';
export default function SearchBar({ value, onChange, placeholder, inputRef, autoFocus, onKeyDown }: { value: string; onChange: (v: string) => void; placeholder: string; inputRef?: RefObject<HTMLInputElement>; autoFocus?: boolean; onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void }) {
  return <div className="search"><Search size={18} aria-hidden="true" /><input ref={inputRef} autoFocus={autoFocus} type="search" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder} aria-label={placeholder} />
    {value && <button type="button" className="sx" aria-label="Clear search" onClick={() => onChange('')}><X size={15} /></button>}</div>;
}
