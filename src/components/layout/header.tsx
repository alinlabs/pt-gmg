import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Headset, Menu, X } from 'lucide-react';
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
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
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  function isActivePath(target: string): boolean {
    if (target === '/') return pathname === '/';
    return pathname === target || pathname.startsWith(`${target}/`);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--warna-border)] bg-[var(--warna-latar)]/95 backdrop-blur-sm">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[var(--warna-aksen-emas-bg)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--warna-aksen-emas-teks-atas)]"
      >
        Lewati ke konten utama
      </a>
      <Container>
        <div className="flex min-h-16 items-center justify-between gap-4 lg:gap-8">
          <Link
            to="/"
            aria-label={brandName}
            className="inline-flex items-baseline gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="text-sm font-bold tracking-widest text-[var(--warna-aksen-emas)]">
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

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <Link
              to={ctaTo}
              className={cn(
                buttonVariants({ variant: 'primary', size: 'sm' }),
                'hidden sm:inline-flex gap-1.5',
              )}
            >
              <Headset className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{ctaLabel}</span>
            </Link>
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
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] text-[var(--warna-teks-utama)] lg:hidden cursor-pointer"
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
          className="border-t border-[var(--warna-border)] bg-[var(--warna-permukaan)] lg:hidden"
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
                    className: 'w-full gap-2',
                  })}
                >
                  <Headset className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ctaLabel}</span>
                </Link>
              </div>
            </nav>
          </Container>
        </div>
      )}
    </header>
  );
}
