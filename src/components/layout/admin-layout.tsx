import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  BriefcaseBusiness,
  Building2,
  Calculator,
  ClipboardCheck,
  Compass,
  Database,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  StickyNote,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { ThemeToggle } from '@/components/shared/theme-provider';
import { Button } from '@/components/ui/button';
import type { PeranAdmin } from '@/types/domain';
import { PageHeader } from './page-header';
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
  breadcrumbs: AdminBreadcrumbItem[];
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  group: 'Ruang Kerja Internal' | 'Operasional & Komersial' | 'CMS & Keamanan';
  allowedRoles: readonly PeranAdmin[];
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard Pencapaian',
    href: '/admin',
    icon: LayoutDashboard,
    exact: true,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Target & Milestone',
    href: '/admin/milestone',
    icon: Target,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Keuangan Umum',
    href: '/admin/keuangan',
    icon: Wallet,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Rencana Keuangan',
    href: '/admin/rencana-keuangan',
    icon: Calculator,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['admin', 'super_admin'],
  },
  {
    label: 'Catatan Umum',
    href: '/admin/catatan',
    icon: StickyNote,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Berkas & Dokumen',
    href: '/admin/dokumen',
    icon: FolderArchive,
    group: 'Ruang Kerja Internal',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Legalitas & Bank PT',
    href: '/admin/legalitas',
    icon: ClipboardCheck,
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: '90 Hari, SOP & L&D',
    href: '/admin/operasional',
    icon: Compass,
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Database Pelanggan',
    href: '/admin/pelanggan',
    icon: Database,
    group: 'Operasional & Komersial',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'CRM & GeoMarketing',
    href: '/admin/crm',
    icon: Building2,
    group: 'Operasional & Komersial',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Penawaran & Dokumen',
    href: '/admin/penawaran',
    icon: FileSpreadsheet,
    group: 'Operasional & Komersial',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Berita & Artikel',
    href: '/admin/berita',
    icon: FileText,
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Portofolio',
    href: '/admin/portofolio',
    icon: BriefcaseBusiness,
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Media & Dokumen R2',
    href: '/admin/media',
    icon: ImageIcon,
    group: 'CMS & Keamanan',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Pengguna & Peran',
    href: '/admin/pengguna',
    icon: Users,
    group: 'CMS & Keamanan',
    allowedRoles: ['super_admin'],
  },
  {
    label: 'Audit Log',
    href: '/admin/audit-log',
    icon: History,
    group: 'CMS & Keamanan',
    allowedRoles: ['admin', 'super_admin'],
  },
];

const ROLE_LABEL: Record<PeranAdmin, string> = {
  viewer: 'Viewer',
  editor: 'Sales & Editor',
  admin: 'Manajer / Admin',
  super_admin: 'Direktur / Super Admin',
};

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

  const sidebarGroups: SidebarNavGroup[] = NAV_GROUPS.map((group) => ({
    title: group,
    items: visibleNavItems
      .filter((item) => item.group === group)
      .map((item) => ({
        label: item.label,
        href: item.href,
        icon: item.icon,
        exact: item.exact,
      })),
  })).filter((g) => g.items.length > 0);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: {
          'X-Requested-With': 'GMG-Admin-Client',
        },
      });
    } finally {
      setLoggingOut(false);
      navigate('/admin/login');
    }
  }

  const sidebarHeader = (
    <div className="flex items-center gap-3 border-b border-[var(--warna-border)] px-5 py-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-permukaan-sekunder)]">
        <ShieldCheck
          className="h-5 w-5 text-[var(--warna-aksen-emas)]"
          aria-hidden="true"
        />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--warna-teks-utama)]">
          Portal Internal GMG
        </p>
        <p className="truncate text-xs text-[var(--warna-teks-muted)]">
          admin.pt-gmg.com
        </p>
      </div>
    </div>
  );

  const sidebarFooter = (
    <div className="border-t border-[var(--warna-border)] p-4 text-xs text-[var(--warna-teks-sekunder)]">
      <p className="truncate font-semibold text-[var(--warna-teks-utama)]">
        {user.nama}
      </p>
      <p className="mt-0.5 truncate">{user.email}</p>
      <p className="mt-1 font-medium text-[var(--warna-aksen-emas)]">
        Peran: {ROLE_LABEL[user.role]}
      </p>
      <div className="mt-3 pt-3 border-t border-[var(--warna-border)]">
        <Link
          to="/"
          className="inline-flex min-h-9 items-center text-xs font-medium text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-aksen-emas)]"
        >
          Lihat Situs Publik
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      <Sidebar
        groups={sidebarGroups}
        header={sidebarHeader}
        footer={sidebarFooter}
        mobileOpen={drawerOpen}
        onMobileClose={() => setDrawerOpen(false)}
        mobileTitle="Portal Internal GMG"
        ariaLabel="Navigasi Portal Internal"
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)]/95 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu admin"
                data-testid="admin-mobile-menu-toggle"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-utama)] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <nav aria-label="Breadcrumb admin" className="min-w-0">
                <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--warna-teks-muted)]">
                  {breadcrumbs.map((crumb, idx) => (
                    <li key={`${crumb.label}-${idx}`} className="flex items-center gap-1.5">
                      {idx > 0 && <span aria-hidden="true">/</span>}
                      {crumb.href ? (
                        <Link
                          to={crumb.href}
                          className="hover:text-[var(--warna-teks-utama)]"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-[var(--warna-teks-sekunder)]">
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-[var(--warna-teks-sekunder)] md:inline">
                {user.nama} ({ROLE_LABEL[user.role]})
              </span>
              <ThemeToggle />
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={loggingOut}
                onClick={handleLogout}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div
            className={
              fullWidth
                ? 'mx-auto w-full max-w-[1600px] space-y-6'
                : 'mx-auto max-w-6xl space-y-6'
            }
          >
            <PageHeader title={title} subtitle={subtitle} actions={actions} />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
