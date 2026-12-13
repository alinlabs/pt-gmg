import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Menu } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Button } from '@/components/ui/button';
import {
  adminFetch,
  clearClientAdminToken,
  installAdminFetchAuthBridge,
  syncClientAdminSession,
} from '@/lib/keamanan/admin-session-client';
import type { PeranAdmin } from '@/types/domain';
import { Sidebar, type SidebarNavGroup } from './sidebar';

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

export interface AdminLayoutProps {
  user: AdminLayoutUser;
  breadcrumbs?: AdminBreadcrumbItem[];
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  exact?: boolean;
  group: 'Ruang Kerja Internal' | 'Operasional & Komersial' | 'CMS & Keamanan';
  allowedRoles: readonly PeranAdmin[];
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard Pencapaian',
    href: '/admin',
    exact: true,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Target & Milestone',
    href: '/admin/milestone',
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Keuangan Umum',
    href: '/admin/keuangan',
    group: 'Ruang Kerja Internal',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Rencana Keuangan',
    href: '/admin/rencana-keuangan',
    group: 'Ruang Kerja Internal',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Catatan Umum',
    href: '/admin/catatan',
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Berkas & Dokumen',
    href: '/admin/dokumen',
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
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
    label: 'Database Pelanggan',
    href: '/admin/pelanggan',
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Principal & Produk',
    href: '/admin/principal',
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'CRM & Prospek',
    href: '/admin/crm',
    group: 'Operasional & Komersial',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Peta GeoMarketing',
    href: '/admin/crm?tab=geomarketing',
    group: 'Operasional & Komersial',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Penawaran & Dokumen',
    href: '/admin/penawaran',
    group: 'Operasional & Komersial',
    allowedRoles: ['editor', 'admin', 'super_admin'],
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
  'Ruang Kerja Internal',
  'Operasional & Komersial',
  'CMS & Keamanan',
];

export function AdminLayout({
  user,
  breadcrumbs,
  title,
  subtitle,
  actions,
  fullWidth = false,
  children,
}: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) =>
    item.allowedRoles.includes(user.role),
  );

  const searchParams = new URLSearchParams(location.search);
  const activeTabParam = searchParams.get('tab');

  const sidebarGroups: SidebarNavGroup[] = NAV_GROUPS.map((group) => ({
    title: group,
    items: visibleNavItems
      .filter((item) => item.group === group)
      .map((item) => {
        let active: boolean | undefined;
        if (item.href === '/admin/crm?tab=geomarketing') {
          active =
            location.pathname === '/admin/crm' &&
            activeTabParam === 'geomarketing';
        } else if (item.href === '/admin/crm') {
          active =
            location.pathname === '/admin/crm' &&
            activeTabParam !== 'geomarketing';
        }
        return {
          label: item.label,
          href: item.href,
          exact: item.exact,
          active,
        };
      }),
  })).filter((g) => g.items.length > 0);

  useEffect(() => {
    installAdminFetchAuthBridge();
    void syncClientAdminSession();
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await adminFetch('/api/admin/logout', {
        method: 'POST',
        headers: {
          'X-Requested-With': 'GMG-Admin-Client',
        },
      });
    } finally {
      clearClientAdminToken();
      setLoggingOut(false);
      navigate('/admin/login');
    }
  }

  const sidebarHeader = (
    <div className="flex h-16 shrink-0 items-center border-b border-[var(--warna-border)] px-5">
      <div className="flex min-w-0 items-center gap-3">
        <BrandLogo size="md" />
        <div className="min-w-0">
          <p className="text-[11px] font-bold leading-[1.15] tracking-widest text-[var(--warna-aksen-emas)]">
            GMG PORTAL
          </p>
          <p className="truncate text-sm font-semibold leading-[1.15] text-[var(--warna-teks-utama)]">
            Ruang Kerja Internal
          </p>
        </div>
      </div>
    </div>
  );

  const sidebarFooter = (
    <div className="shrink-0 border-t border-[var(--warna-border)] p-4">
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
      <Sidebar
        groups={sidebarGroups}
        header={sidebarHeader}
        footer={sidebarFooter}
        mobileOpen={drawerOpen}
        onMobileClose={() => setDrawerOpen(false)}
        mobileTitle="Portal Internal GMG"
        mobileHeader={
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="truncate text-sm font-semibold text-[var(--warna-teks-utama)]">
              Portal Internal GMG
            </span>
          </div>
        }
        ariaLabel="Navigasi Portal Internal"
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex min-h-16 shrink-0 items-center border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] lg:h-16">
          <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu admin"
                data-testid="admin-mobile-menu-toggle"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-utama)] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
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
            </div>

            {actions && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {actions}
              </div>
            )}
          </div>
        </header>

        <div className="gmg-layout-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <main className="flex min-h-full min-w-0 flex-col px-4 py-6 sm:px-6 lg:px-8">
            <div
              className={
                fullWidth
                  ? 'mx-auto flex w-full max-w-[1600px] flex-1 flex-col space-y-6'
                  : 'mx-auto flex w-full max-w-6xl flex-1 flex-col space-y-6'
              }
            >
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
