import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Menu, UserCircle, X } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ThemeToggle } from '@/components/shared/theme-provider';
import { buttonVariants } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { cn } from '@/lib/utilitas/cn';

export interface NavItem {
  label: string;
  to: string;
}

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { label: 'Beranda', to: '/' },
  { label: 'Solusi', to: '/katalog-solusi' },
  { label: 'Layanan', to: '/layanan' },
  { label: 'Berita', to: '/berita' },
  { label: 'Tentang', to: '/tentang' },
];

export interface HeaderProps {
  brandShort?: string;
  brandName?: string;
  navItems?: NavItem[];
  ctaLabel?: string;
  ctaTo?: string;
}

export function Header({
  brandShort = 'GMG',
  brandName = 'PT Galaksi Mitra Gemilang',
  navItems = PUBLIC_NAV_ITEMS,
  ctaLabel = 'Konsultasi',
  ctaTo = '/hubungi-kami',
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const drawerId = useId();
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstDrawerLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    firstDrawerLinkRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuBtnRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  function isActivePath(target: string): boolean {
    if (target === '/') return pathname === '/';
    return pathname === target || pathname.startsWith(`${target}/`);
  }

  return (
    <header className="relative z-30 shrink-0 border-b border-[var(--warna-border)] bg-[var(--warna-latar)]">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[var(--warna-aksen-emas-bg)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--warna-aksen-emas-teks-atas)]"
      >
        Lewati ke konten utama
      </a>
      <Container>
        <div className="flex min-h-14 items-center justify-between gap-2 sm:min-h-16 sm:gap-4 lg:gap-8">
          <Link
            to="/"
            aria-label={brandName}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 sm:gap-2.5"
          >
            <BrandLogo size="sm" className="sm:h-8 sm:w-8" />
            <span className="text-sm font-bold tracking-widest text-[var(--warna-aksen-emas)] sm:hidden">
              {brandShort}
            </span>
            <span className="hidden text-sm font-semibold tracking-tight text-[var(--warna-teks-utama)] sm:inline">
              {brandName}
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-5 lg:flex xl:gap-7"
          >
            {navItems.map((item) => {
              const active = isActivePath(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'border-b py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors',
                    active
                      ? 'border-[var(--warna-aksen-emas)] text-[var(--warna-teks-utama)]'
                      : 'border-transparent text-[var(--warna-teks-sekunder)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-teks-utama)]',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <div className="flex items-center gap-0.5">
              <ThemeToggle />
              <Link
                to="/admin"
                aria-label="Portal Admin"
                title="Portal Admin"
                data-testid="header-admin-account-link"
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-md bg-transparent text-[var(--warna-aksen-emas)] shrink-0 transition-colors sm:h-9 sm:w-9',
                  'hover:bg-[var(--warna-permukaan-sekunder)]/50 hover:text-[var(--warna-aksen-emas-hover)]',
                )}
              >
                <UserCircle className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>
            </div>
            <span className="hidden sm:inline-flex">
              <Link
                to={ctaTo}
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                {ctaLabel}
              </Link>
            </span>
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls={drawerId}
              aria-label={
                mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'
              }
              data-testid="mobile-menu-toggle"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] text-[var(--warna-teks-utama)] sm:min-h-10 sm:min-w-10 lg:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </Container>

      {mobileOpen && (
        <div
          id={drawerId}
          data-testid="mobile-menu-drawer"
          className="gmg-layout-scroll absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] shadow-[var(--bayangan-elevated)] lg:hidden"
        >
          <Container className="py-4">
            <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
              {navItems.map((item, idx) => {
                const active = isActivePath(item.to);
                return (
                  <Link
                    key={item.to}
                    ref={idx === 0 ? firstDrawerLinkRef : undefined}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors',
                      active
                        ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-utama)]'
                        : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="pt-2">
                <Link
                  to={ctaTo}
                  onClick={() => setMobileOpen(false)}
                  className={buttonVariants({
                    variant: 'primary',
                    size: 'md',
                    className: 'w-full',
                  })}
                >
                  {ctaLabel}
                </Link>
              </div>
            </nav>
          </Container>
        </div>
      )}
    </header>
  );
}
