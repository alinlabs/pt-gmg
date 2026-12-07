import type { ReactNode } from 'react';
import { Footer } from './footer';
import { Header } from './header';
import type { PengaturanSitus } from '@/types/domain';

export interface PublicLayoutProps {
  situs: PengaturanSitus;
  children: ReactNode;
}

export function PublicLayout({ situs, children }: PublicLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      <Header brandShort={situs.namaSingkat} brandName={situs.namaResmi} />
      <main id="konten-utama" className="flex-1">
        {children}
      </main>
      <Footer situs={situs} />
    </div>
  );
}
