import type { ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthProvider';
import './globals.css';
import SW from '@/components/SW';
import Translate from '@/components/Translate';
export const metadata = { title: 'VyapariMitra: Your Smart Business Partner' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" /></head><body><SW /><Translate /><AuthProvider>{children}</AuthProvider></body></html>;
}
