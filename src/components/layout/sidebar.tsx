import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentType,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link, useLocation } from 'react-router';
import { X } from 'lucide-react';
import { cn } from '@/lib/utilitas/cn';

const sidebarScrollPositions = new Map<string, number>();

export interface SidebarIconProps {
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

export interface SidebarNavItem {
  label: string;
  href: string;
  icon?: ComponentType<SidebarIconProps>;
  exact?: boolean;
  active?: boolean;
  badge?: string | number;
}

export interface SidebarNavGroup {
  title?: string;
  items: SidebarNavItem[];
}

export interface SidebarProps {
  groups: SidebarNavGroup[];
  header?: ReactNode;
  footer?: ReactNode;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  mobileTitle?: string;
  mobileHeader?: ReactNode;
  ariaLabel?: string;
  widthClassName?: string;
  activeHref?: string;
  className?: string;
}

export function Sidebar({
  groups,
  header,
  footer,
  mobileOpen = false,
  onMobileClose,
  mobileTitle = 'Menu Navigasi',
  mobileHeader,
  ariaLabel = 'Navigasi Sidebar',
  widthClassName = 'w-64',
  activeHref,
  className,
}: SidebarProps) {
  const location = useLocation();
  const currentPath = activeHref ?? location.pathname;
  const desktopNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const desktopScrollKey = `desktop:${ariaLabel}`;
  const mobileScrollKey = `mobile:${ariaLabel}`;

  // Pertahankan posisi scroll sidebar persis di tempatnya setiap kali navigasi diklik / rute berubah
  useLayoutEffect(() => {
    const saved = sidebarScrollPositions.get(desktopScrollKey);
    if (desktopNavRef.current && typeof saved === 'number') {
      desktopNavRef.current.scrollTop = saved;
    }
  }, [currentPath, desktopScrollKey]);

  useLayoutEffect(() => {
    if (!mobileOpen) return;
    const saved = sidebarScrollPositions.get(mobileScrollKey);
    if (mobileNavRef.current && typeof saved === 'number') {
      mobileNavRef.current.scrollTop = saved;
    }
  }, [mobileOpen, mobileScrollKey]);

  useEffect(() => {
    if (!mobileOpen || !onMobileClose) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onMobileClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, onMobileClose]);

  const isItemActive = (item: SidebarNavItem) => {
    if (typeof item.active === 'boolean') return item.active;
    if (item.exact) return currentPath === item.href;
    return currentPath === item.href || currentPath.startsWith(`${item.href}/`);
  };

  const renderNavContent = (
    navRef: RefObject<HTMLElement | null>,
    scrollKey: string,
    isMobile: boolean,
  ) => (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      data-testid={isMobile ? 'sidebar-nav-mobile' : 'sidebar-nav-desktop'}
      onScroll={(event) => {
        sidebarScrollPositions.set(scrollKey, event.currentTarget.scrollTop);
      }}
      className="gmg-layout-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4 [overflow-anchor:none]"
    >
      {groups.map((group, groupIdx) => {
        if (group.items.length === 0) return null;
        return (
          <div key={group.title || `ungrouped-${groupIdx}`} className="space-y-0.5">
            {group.title ? (
              <p className="px-3 pb-1 text-[10px] font-light uppercase tracking-[0.09em] text-[var(--warna-teks-muted)]">
                {group.title}
              </p>
            ) : null}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    if (navRef.current) {
                      sidebarScrollPositions.set(scrollKey, navRef.current.scrollTop);
                    }
                    onMobileClose?.();
                  }}
                  className={cn(
                    'flex min-h-9 items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'border border-[var(--warna-aksen-emas-bg)]/40 bg-[var(--warna-aksen-emas-bg)]/10 text-[var(--warna-aksen-emas)]'
                      : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="shrink-0 rounded bg-[var(--warna-permukaan-sekunder)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--warna-teks-sekunder)]">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden h-full shrink-0 flex-col border-r border-[var(--warna-border)] bg-[var(--warna-permukaan)] lg:flex',
          widthClassName,
          className,
        )}
      >
        {header}
        {renderNavContent(desktopNavRef, desktopScrollKey, false)}
        {footer}
      </aside>

      {mobileOpen && onMobileClose && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={mobileTitle}
        >
          <div
            className="fixed inset-0 bg-[var(--backdrop-overlay)]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-64 max-w-[82vw] flex-col border-r border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--warna-border)] px-3.5 sm:h-16 sm:px-4">
              {mobileHeader ?? (
                <span className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  {mobileTitle}
                </span>
              )}
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Tutup menu sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] sm:h-10 sm:w-10 cursor-pointer"
              >
                <X className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavContent(mobileNavRef, mobileScrollKey, true)}
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
