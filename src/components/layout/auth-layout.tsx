import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ShieldCheck } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      <header className="flex items-center justify-between border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-4 py-3 sm:px-8">
        <Link
          to={brandHref}
          className="flex items-center gap-2.5 text-sm font-semibold text-[var(--warna-teks-utama)] hover:text-[var(--warna-aksen-emas)] transition-colors"
        >
          <ShieldCheck
            className="h-5 w-5 shrink-0 text-[var(--warna-aksen-emas)]"
            aria-hidden="true"
          />
          <span>{brandTitle}</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className={cn('w-full', maxWidthClassName)}>{children}</div>
      </main>
    </div>
  );
}
