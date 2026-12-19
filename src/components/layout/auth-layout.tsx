import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { cn } from '@/lib/utilitas/cn';

export interface AuthLayoutProps {
  brandTitle?: string;
  brandHref?: string;
  children: ReactNode;
  maxWidthClassName?: string;
  layoutMode?: 'centered' | 'split';
  showBackLink?: boolean;
}

export function AuthLayout({
  brandTitle = 'PT Galaksi Mitra Gemilang — Panel Admin',
  brandHref = '/',
  children,
  maxWidthClassName,
  layoutMode = 'centered',
  showBackLink = true,
}: AuthLayoutProps) {
  const isSplit = layoutMode === 'split';
  const resolvedMaxWidth =
    maxWidthClassName ?? (isSplit ? 'max-w-[1120px]' : 'max-w-md');

  if (isSplit) {
    return (
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_18%_22%,var(--warna-aksen-emas-halus),transparent_70%)] opacity-60"
        />

        {showBackLink && (
          <header className="relative z-20 mx-auto flex w-full max-w-[1120px] shrink-0 items-center justify-between px-5 pt-4 pb-2 sm:px-8 sm:pt-6">
            <Link
              to={brandHref}
              className="inline-flex min-h-9 items-center gap-2 text-xs font-medium text-[var(--warna-teks-sekunder)] transition-colors hover:text-[var(--warna-teks-utama)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </header>
        )}

        <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-6 sm:px-8 sm:py-10">
          <div className={cn('w-full', resolvedMaxWidth)}>{children}</div>
        </main>
      </div>
    );
  }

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
      </header>

      <main className="gmg-layout-scroll flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
        <div className={cn('w-full', resolvedMaxWidth)}>{children}</div>
      </main>
    </div>
  );
}
