import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import { ChevronLeft, Filter, Menu, Search, X } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { RouteTransitionLoader } from '@/components/feedback/brand-lazy-loader';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  adminFetch,
  clearClientAdminToken,
  installAdminFetchAuthBridge,
  syncClientAdminSession,
} from '@/lib/keamanan/admin-session-client';
import { d1RealtimeCache } from '@/lib/cloudflare/d1-realtime-cache';
import { logDiagWarn } from '@/lib/utilitas/dev-logger';
import { clearSavedAppRoute } from '@/lib/utilitas/route-persistence';
import type { PeranAdmin } from '@/types/domain';
import { Sidebar, type SidebarNavGroup } from './sidebar';
import {
  FLOATING_POPUP_OPEN_EVENT,
  SidebarNotificationBell,
} from './sidebar-notification-bell';

export interface AdminLayoutUser {
  id: string;
  email: string;
  nama: string;
  role: PeranAdmin;
  aktif: boolean;
}

export interface AdminBreadcrumbItem {
  label: string;
  href?: string;
}

export interface AdminHeaderFilterOption {
  value: string;
  label: string;
}

export interface AdminHeaderFilterField {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultValue?: string;
  options: AdminHeaderFilterOption[];
}

export interface AdminHeaderSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  filters?: AdminHeaderFilterField[];
  onReset?: () => void;
}

export interface AdminLayoutProps {
  user: AdminLayoutUser;
  breadcrumbs?: AdminBreadcrumbItem[];
  title: string;
  subtitle?: string;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  actions?: ReactNode;
  headerTabs?: ReactNode;
  hideHeaderTitle?: boolean;
  hideHeader?: boolean;
  hideSidebar?: boolean;
  headerBeforeSearch?: ReactNode;
  headerSearch?: AdminHeaderSearchConfig;
  bottomBar?: ReactNode;
  fullWidth?: boolean;
  flushContent?: boolean;
  children: ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  exact?: boolean;
  group?: 'Ruang Internal' | 'Operasional & Komersial' | 'CMS & Keamanan';
  allowedRoles: readonly PeranAdmin[];
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard',
    href: '/admin',
    exact: true,
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Milestone',
    href: '/admin/milestone',
    group: 'Ruang Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Keuangan',
    href: '/admin/keuangan',
    group: 'Ruang Internal',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Catatan',
    href: '/admin/catatan',
    group: 'Ruang Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'G-Drive',
    href: '/admin/dokumen',
    group: 'Ruang Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Database',
    href: '/admin/database',
    group: 'Ruang Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Dokumen',
    href: '/admin/penawaran',
    group: 'Ruang Internal',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Legalitas & Bank PT',
    href: '/admin/legalitas',
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: '90 Hari, SOP & L&D',
    href: '/admin/operasional',
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Berita & Artikel',
    href: '/admin/berita',
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Portofolio',
    href: '/admin/portofolio',
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Media & Dokumen R2',
    href: '/admin/media',
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Pengguna & Peran',
    href: '/admin/pengguna',
    group: 'CMS & Keamanan',
    allowedRoles: ['super_admin'],
  },
  {
    label: 'Audit Log',
    href: '/admin/audit-log',
    group: 'CMS & Keamanan',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Pengaturan',
    href: '/admin/pengaturan',
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
];


const NAV_GROUPS: readonly NavItem['group'][] = [
  'Ruang Internal',
  'Operasional & Komersial',
  'CMS & Keamanan',
];

const RUANG_INTERNAL_PREFIXES = [
  '/admin/milestone',
  '/admin/keuangan',
  '/admin/catatan',
  '/admin/dokumen',
  '/admin/database',
  '/admin/penawaran',
  '/admin/principal',
  '/admin/crm',
  '/admin/pelanggan',
] as const;

export function isRuangInternalAdminPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin') return true;
  return RUANG_INTERNAL_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

export function AdminLayout({
  user,
  breadcrumbs,
  title,
  subtitle,
  backHref,
  onBack,
  backLabel,
  actions,
  headerTabs,
  hideHeaderTitle = false,
  hideHeader = false,
  hideSidebar = false,
  headerBeforeSearch,
  headerSearch,
  bottomBar,
  fullWidth = false,
  flushContent = false,
  children,
}: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const filterPopupId = useId();
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterCoords, setFilterCoords] = useState<{ top: number; right: number } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterContainerRef = useRef<HTMLDivElement>(null);
  const filterToggleRef = useRef<HTMLButtonElement>(null);
  const filterPanelRef = useRef<HTMLDivElement>(null);

  const normalizedAdminPath = location.pathname.replace(/\/+$/, '') || '/';
  const isUnderDevelopment =
    !isRuangInternalAdminPath(location.pathname) &&
    normalizedAdminPath !== '/admin/pengaturan' &&
    normalizedAdminPath !== '/admin/notifikasi' &&
    normalizedAdminPath !== '/admin/audit-log' &&
    normalizedAdminPath !== '/admin/pengguna' &&
    !normalizedAdminPath.startsWith('/admin/pengguna/');
  const activeHeaderBeforeSearch = isUnderDevelopment
    ? undefined
    : headerBeforeSearch;
  const activeHeaderSearch = isUnderDevelopment ? undefined : headerSearch;
  const activeHeaderTabs = isUnderDevelopment ? undefined : headerTabs;
  const activeActions = isUnderDevelopment ? undefined : actions;
  const activeBottomBar = isUnderDevelopment ? undefined : bottomBar;

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) =>
    item.allowedRoles.includes(user.role),
  );

  const ungroupedNavItems = visibleNavItems.filter((item) => !item.group);

  const sidebarGroups: SidebarNavGroup[] = [
    ...(ungroupedNavItems.length > 0
      ? [
          {
            items: ungroupedNavItems.map((item) => ({
              label: item.label,
              href: item.href,
              exact: item.exact,
            })),
          },
        ]
      : []),
    ...NAV_GROUPS.map((group) => ({
      title: group,
      items: visibleNavItems
        .filter((item) => item.group === group)
        .map((item) => ({
          label: item.label,
          href: item.href,
          exact: item.exact,
          active:
            item.href === '/admin/database'
              ? location.pathname.startsWith('/admin/database') ||
                location.pathname.startsWith('/admin/principal') ||
                location.pathname.startsWith('/admin/crm') ||
                location.pathname.startsWith('/admin/pelanggan')
              : undefined,
        })),
    })).filter((g) => g.items.length > 0),
  ];

  useEffect(() => {
    installAdminFetchAuthBridge();
    let lastRefreshMs = Date.now();
    const MIN_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
    const PERIODIC_REFRESH_MS = 15 * 60 * 1000;

    const runSessionSync = () => {
      void syncClientAdminSession().then((res) => {
        if (res.ok && res.workerConfigured && res.workerLinked === false) {
          logDiagWarn({
            scope: 'admin-session',
            event: 'worker_link_missing',
            status: res.status,
            code: 'WORKER_SESSION_REQUIRED',
            message:
              'Sesi admin belum terhubung ke Cloudflare Worker D1. Silakan keluar lalu masuk kembali agar unggah Google Drive dan ImageKit berjalan normal.',
          });
        }
      });
    };

    runSessionSync();

    const refreshIfStale = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastRefreshMs < MIN_REFRESH_INTERVAL_MS) return;
      lastRefreshMs = Date.now();
      runSessionSync();
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastRefreshMs = Date.now();
        runSessionSync();
      }
    }, PERIODIC_REFRESH_MS);

    const refreshOnOnline = () => {
      lastRefreshMs = Date.now();
      runSessionSync();
    };

    document.addEventListener('visibilitychange', refreshIfStale);
    window.addEventListener('focus', refreshIfStale);
    window.addEventListener('online', refreshOnOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', refreshIfStale);
      window.removeEventListener('focus', refreshIfStale);
      window.removeEventListener('online', refreshOnOnline);
    };
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    setSearchOpen(false);
    setFilterOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else {
      setFilterOpen(false);
    }
  }, [searchOpen]);

  const updateFilterCoords = useCallback(() => {
    const el = filterToggleRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    setFilterCoords({
      top: Math.round(rect.bottom + 10),
      right: Math.max(8, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  useLayoutEffect(() => {
    if (!filterOpen) return;
    updateFilterCoords();
  }, [filterOpen, updateFilterCoords]);

  useEffect(() => {
    if (!filterOpen) return;
    window.dispatchEvent(
      new CustomEvent(FLOATING_POPUP_OPEN_EVENT, {
        detail: { sourceId: filterPopupId },
      }),
    );

    const handleOtherPopup = (event: Event) => {
      const detail = (event as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId !== filterPopupId) {
        setFilterOpen(false);
      }
    };

    const handleOutsideClick = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (filterContainerRef.current?.contains(target)) return;
      if (filterPanelRef.current?.contains(target)) return;
      // Select renders its listbox menu inside a portal on document.body
      if (target.closest('[role="listbox"]')) return;
      setFilterOpen(false);
    };

    const handleScrollOrResize = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target && filterPanelRef.current?.contains(target)) return;
      if (target?.closest?.('[role="listbox"]')) return;
      setFilterOpen(false);
    };

    document.addEventListener('pointerdown', handleOutsideClick, true);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);
    };
  }, [filterOpen, filterPopupId]);

  const hasFiltersConfig = Boolean(activeHeaderSearch?.filters?.length);
  const hasActiveFilterValue = Boolean(
    activeHeaderSearch?.filters?.some(
      (f) => f.value !== (f.defaultValue ?? f.options[0]?.value ?? ''),
    ),
  );
  const hasActiveSearchOrFilter = Boolean(
    activeHeaderSearch &&
      (activeHeaderSearch.value.trim().length > 0 || hasActiveFilterValue),
  );

  function handleResetHeaderSearch() {
    if (!activeHeaderSearch) return;
    if (activeHeaderSearch.onReset) {
      activeHeaderSearch.onReset();
      return;
    }
    activeHeaderSearch.onChange('');
    activeHeaderSearch.filters?.forEach((f) => {
      f.onChange(f.defaultValue ?? f.options[0]?.value ?? '');
    });
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await adminFetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'GMG-Admin-Client',
        },
      });
    } finally {
      d1RealtimeCache.clearAll();
      clearClientAdminToken();
      clearSavedAppRoute();
      setLoggingOut(false);
      navigate('/admin?auth=login');
    }
  }

  const sidebarHeader = (
    <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--warna-border)] px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <BrandLogo size="md" />
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold leading-[1.15] tracking-widest text-[var(--warna-aksen-emas)]">
            GMG PORTAL
          </p>
          <p className="truncate text-xs font-semibold leading-[1.2] tracking-wider text-[var(--warna-teks-utama)]">
            INTERNAL TEAM
          </p>
        </div>
      </div>
      <SidebarNotificationBell />
    </div>
  );

  const sidebarFooter = (
    <div className="shrink-0 border-t border-[var(--warna-border)] p-3 sm:p-4">
      <Button
        type="button"
        variant="outline"
        size="sm"
        isLoading={loggingOut}
        onClick={handleLogout}
        data-testid="sidebar-logout-btn"
        className="w-full justify-center"
      >
        Keluar
      </Button>
    </div>
  );

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      {!hideSidebar && (
        <Sidebar
          groups={sidebarGroups}
          header={sidebarHeader}
          footer={sidebarFooter}
          mobileOpen={drawerOpen}
          onMobileClose={() => setDrawerOpen(false)}
          mobileTitle="GMG PORTAL — INTERNAL TEAM"
          mobileHeader={
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 pr-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandLogo size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-bold leading-[1.15] tracking-widest text-[var(--warna-aksen-emas)]">
                    GMG PORTAL
                  </p>
                  <p className="truncate text-[11px] font-semibold leading-[1.15] tracking-wider text-[var(--warna-teks-utama)]">
                    INTERNAL TEAM
                  </p>
                </div>
              </div>
              <SidebarNotificationBell onNavigate={() => setDrawerOpen(false)} />
            </div>
          }
          ariaLabel="Navigasi Portal Internal"
        />
      )}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {!(hideHeader && !isUnderDevelopment) && (
        <header className="relative z-30 flex min-h-13 shrink-0 items-center border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] sm:min-h-16 lg:h-16">
          {activeHeaderSearch && searchOpen ? (
            <div
              data-testid="admin-header-search-bar"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  if (filterOpen) {
                    setFilterOpen(false);
                  } else {
                    setSearchOpen(false);
                  }
                }
              }}
              className="flex h-13 w-full items-center gap-1.5 px-3 sm:h-16 sm:gap-2 sm:px-6"
            >
              <button
                type="button"
                onClick={() => {
                  setFilterOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Tutup pencarian"
                title="Tutup pencarian"
                data-testid="admin-header-search-close"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <input
                ref={searchInputRef}
                type="search"
                value={activeHeaderSearch.value}
                onChange={(e) => activeHeaderSearch.onChange(e.target.value)}
                placeholder={activeHeaderSearch.placeholder ?? 'Cari data...'}
                aria-label={activeHeaderSearch.ariaLabel ?? activeHeaderSearch.placeholder ?? 'Cari data'}
                data-testid="admin-header-search-input"
                className="h-full min-w-0 flex-1 border-0 bg-transparent px-1 text-sm text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] outline-none focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden"
              />

              {hasFiltersConfig && (
                <div ref={filterContainerRef} className="relative shrink-0">
                  <button
                    ref={filterToggleRef}
                    type="button"
                    onClick={() => setFilterOpen((prev) => !prev)}
                    aria-label="Buka opsi filter"
                    aria-expanded={filterOpen}
                    title="Filter"
                    data-testid="admin-header-filter-toggle"
                    className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors cursor-pointer ${
                      filterOpen || hasActiveFilterValue
                        ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
                        : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    <Filter className="h-4 w-4" aria-hidden="true" />
                    {hasActiveFilterValue && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warna-aksen-emas)]"
                      />
                    )}
                  </button>

                  {filterOpen &&
                    filterCoords &&
                    typeof document !== 'undefined' &&
                    createPortal(
                      <div
                        ref={filterPanelRef}
                        data-testid="admin-header-filter-panel"
                        data-floating-popup="true"
                        role="dialog"
                        aria-label="Opsi filter"
                        style={{
                          position: 'fixed',
                          top: `${filterCoords.top}px`,
                          right: `${filterCoords.right}px`,
                          zIndex: 1100,
                        }}
                        className="w-72 max-w-[calc(100vw-16px)] rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-4 shadow-[var(--bayangan-elevated)] sm:w-80 space-y-3"
                      >
                        <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-2">
                          <span className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                            Filter Data
                          </span>
                          {hasActiveSearchOrFilter && (
                            <button
                              type="button"
                              onClick={handleResetHeaderSearch}
                              data-testid="admin-header-filter-reset"
                              className="text-xs font-medium text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>

                        <div className="space-y-3">
                          {activeHeaderSearch.filters?.map((field) => (
                            <Select
                              key={field.id}
                              id={`hdr-filter-${field.id}`}
                              label={field.label}
                              size="sm"
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                              options={field.options}
                            />
                          ))}
                        </div>
                      </div>,
                      document.body,
                    )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex w-full items-center justify-between gap-1.5 px-3 py-1.5 sm:gap-3 sm:px-6 sm:py-2">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Buka menu admin"
                  data-testid="admin-mobile-menu-toggle"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-utama)] sm:h-10 sm:w-10 lg:hidden cursor-pointer"
                >
                  <Menu className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </button>
                {onBack ? (
                  <button
                    type="button"
                    onClick={onBack}
                    aria-label={backLabel ?? 'Kembali'}
                    title={backLabel ?? 'Kembali'}
                    data-testid="admin-header-back"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] transition-colors hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] sm:h-9 sm:w-9 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  backHref && (
                    <Link
                      to={backHref}
                      aria-label={backLabel ?? 'Kembali'}
                      title={backLabel ?? 'Kembali'}
                      data-testid="admin-header-back"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] transition-colors hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] sm:h-9 sm:w-9"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )
                )}

                {hideHeaderTitle ? (
                  <>
                    <h1 data-testid="admin-header-title" className="sr-only">
                      {title}
                    </h1>
                    {activeHeaderTabs && (
                      <div
                        data-testid="admin-header-tabs"
                        className="flex min-w-0 items-center"
                      >
                        {activeHeaderTabs}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="min-w-0 flex-1">
                    <h1
                      data-testid="admin-header-title"
                      className="truncate text-sm font-semibold leading-[1.2] text-[var(--warna-teks-utama)] sm:text-base"
                    >
                      {title}
                    </h1>
                    {subtitle && (
                      <p
                        data-testid="admin-header-subtitle"
                        className="truncate text-xs leading-[1.2] text-[var(--warna-teks-muted)]"
                      >
                        {subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!hideHeaderTitle && activeHeaderTabs && (
                <div
                  data-testid="admin-header-tabs"
                  className="order-3 flex w-full shrink-0 items-center lg:order-none lg:w-auto"
                >
                  {activeHeaderTabs}
                </div>
              )}

              <div className="flex shrink-0 flex-wrap items-center gap-0.5 sm:gap-2">
                {activeHeaderBeforeSearch}
                {activeHeaderSearch && (
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Cari"
                    title="Cari"
                    data-testid="admin-header-search-toggle"
                    className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)] sm:h-9 sm:w-9 cursor-pointer"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    {hasActiveSearchOrFilter && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warna-aksen-emas)]"
                      />
                    )}
                  </button>
                )}
                {activeActions}
              </div>
            </div>
          )}
        </header>
        )}

        <div
          className={
            flushContent
              ? 'relative flex min-h-0 flex-1 flex-col overflow-hidden'
              : 'gmg-layout-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden'
          }
        >
          <main
            className={
              flushContent
                ? 'flex h-full min-h-0 min-w-0 flex-1 flex-col p-0'
                : 'flex min-h-full min-w-0 flex-col px-3 py-3.5 sm:px-6 sm:py-6'
            }
          >
            <div
              className={
                flushContent
                  ? 'flex h-full min-h-0 w-full flex-1 flex-col'
                  : 'flex w-full flex-1 flex-col space-y-3.5 sm:space-y-6'
              }
            >
              {isUnderDevelopment ? (
                <div
                  data-testid="admin-under-development"
                  className="flex h-full min-h-[320px] w-full flex-1 items-center justify-center px-4 text-center"
                >
                  <p className="text-sm font-medium text-[var(--warna-teks-sekunder)]">
                    Masih dalam tahap pengembangan
                  </p>
                </div>
              ) : (
                children
              )}
            </div>
          </main>
        </div>

        {activeBottomBar && (
          <div
            data-testid="admin-bottom-action-bar"
            className="shrink-0 border-t border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-3 py-2.5 sm:px-6 sm:py-4"
          >
            <div className="flex w-full items-center gap-2 sm:gap-3">
              {activeBottomBar}
            </div>
          </div>
        )}
        <RouteTransitionLoader scope="panel" />
      </div>
    </div>
  );
}
