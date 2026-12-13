import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ThemeToggle } from '@/components/shared/theme-provider';
import { cn } from '@/lib/utilitas/cn';

export interface AuthLayoutProps {
  brandTitle?: string;
  brandHref?: string;
  children: ReactNode;
  maxWidthClassName?: string;
}

export function AuthLayout({
  brandTitle = 'PT Galaksi Mitra Gemilang — Panel Admin',
  brandHref = '/',
  children,
  maxWidthClassName = 'max-w-md',
}: AuthLayoutProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      <header className="z-30 flex shrink-0 items-center justify-between border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-4 py-3 sm:px-8">
        <Link
          to={brandHref}
          className="inline-flex items-center gap-2.5 text-sm font-semibold text-[var(--warna-teks-utama)] transition-colors hover:text-[var(--warna-aksen-emas)]"
        >
          <BrandLogo size="sm" />
          <span>{brandTitle}</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="gmg-layout-scroll flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
        <div className={cn('w-full', maxWidthClassName)}>{children}</div>
      </main>
    </div>
  );
}
