import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ThemeToggle } from '@/components/shared/theme-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utilitas/cn';
import type { PeranAdmin } from '@/types/domain';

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
  children: ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  group: 'Tata Kelola' | 'Komersial & Keuangan' | 'CMS & Keamanan';
  allowedRoles: readonly PeranAdmin[];
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard Eksekutif',
    href: '/admin',
    icon: LayoutDashboard,
    group: 'Tata Kelola',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'Legalitas & Bank PT',
    href: '/admin/legalitas',
    icon: ClipboardCheck,
    group: 'Tata Kelola',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: '90 Hari, SOP & L&D',
    href: '/admin/operasional',
    icon: Compass,
    group: 'Tata Kelola',
    allowedRoles: ['viewer', 'editor', 'admin', 'super_admin'],
  },
  {
    label: 'CRM & GeoMarketing',
    href: '/admin/crm',
    icon: Building2,
    group: 'Komersial & Keuangan',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Penawaran & Dokumen',
    href: '/admin/penawaran',
    icon: FileSpreadsheet,
    group: 'Komersial & Keuangan',
    allowedRoles: ['editor', 'admin', 'super_admin'],
  },
  {
    label: 'Keuangan & Anggaran',
    href: '/admin/keuangan',
    icon: Wallet,
    group: 'Komersial & Keuangan',
    allowedRoles: ['admin', 'super_admin'],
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
  'Tata Kelola',
  'Komersial & Keuangan',
  'CMS & Keamanan',
];

export function AdminLayout({
  user,
  breadcrumbs,
  title,
  subtitle,
  children,
}: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) =>
    item.allowedRoles.includes(user.role),
  );

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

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

  const renderNavLinks = () => (
    <nav aria-label="Navigasi Portal Internal" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const items = visibleNavItems.filter((item) => item.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--warna-teks-muted)]">
              {group}
            </p>
            {items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/admin'
                  ? location.pathname === '/admin'
                  : location.pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-10 items-center gap-3 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'border border-[var(--warna-aksen-emas-bg)]/40 bg-[var(--warna-aksen-emas-bg)]/10 text-[var(--warna-aksen-emas)]'
                      : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--warna-border)] bg-[var(--warna-permukaan)] lg:flex">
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

        {renderNavLinks()}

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
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi admin"
        >
          <div
            className="fixed inset-0 bg-[var(--backdrop-overlay)]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
            <div className="flex items-center justify-between border-b border-[var(--warna-border)] px-4 py-3.5">
              <span className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                GMG Admin CMS
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu admin"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavLinks()}
            <div className="border-t border-[var(--warna-border)] p-4 text-xs text-[var(--warna-teks-sekunder)]">
              <p className="font-semibold text-[var(--warna-teks-utama)]">
                {user.nama}
              </p>
              <p className="mt-0.5 text-[var(--warna-aksen-emas)]">
                Peran: {ROLE_LABEL[user.role]}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)]/95 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu admin"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-utama)] lg:hidden"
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
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="border-b border-[var(--warna-border)] pb-4">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--warna-teks-utama)]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-[var(--warna-teks-sekunder)]">
                  {subtitle}
                </p>
              )}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
