import { Link } from 'react-router';
import {
  BriefcaseBusiness,
  FileText,
  History,
  Image as ImageIcon,
  Users,
} from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Card } from '@/components/ui/card';
import { getDataSourceMode } from '@/services/repository';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { listAuditLogs } from '@/services/audit-log';
import {
  listBeritaForAdmin,
  listMediaForAdmin,
  listPortofolioForAdmin,
} from '@/services/cms-store';

export function meta() {
  return adminNoIndexMeta('Dashboard');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'dashboard:view');

  const [beritaRes, portofolioRes, mediaRes] = await Promise.all([
    listBeritaForAdmin(session),
    listPortofolioForAdmin(session),
    listMediaForAdmin(session),
  ]);

  const berita = beritaRes.ok ? beritaRes.items : [];
  const portofolio = portofolioRes.ok ? portofolioRes.items : [];
  const media = mediaRes.ok ? mediaRes.items : [];

  const canReadAudit = canPerformAdminAction(session.user, 'audit:read');
  const canManageUsers = canPerformAdminAction(session.user, 'users:manage');

  return {
    user: session.user,
    dataMode: getDataSourceMode(),
    stats: {
      beritaPublished: berita.filter((b) => b.status === 'published').length,
      beritaDraftReview: berita.filter((b) => b.status !== 'published').length,
      portofolioPublished: portofolio.filter(
        (p) => p.status === 'published' && p.izinPublikasi,
      ).length,
      portofolioDraft: portofolio.filter(
        (p) => p.status !== 'published' || !p.izinPublikasi,
      ).length,
      mediaTotal: media.length,
    },
    canReadAudit,
    canManageUsers,
    recentAudit: canReadAudit ? listAuditLogs(6) : [],
  };
}

export default function AdminDashboardPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, stats, canReadAudit, canManageUsers, recentAudit, dataMode } =
    loaderData;

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[{ label: 'Panel Admin' }, { label: 'Dashboard' }]}
      title="Dashboard Operasional CMS"
      subtitle={`Ringkasan konten dan kontrol akses PT Galaksi Mitra Gemilang (mode sumber data: ${dataMode === 'd1' ? 'Cloudflare D1' : 'JSON + Memori Server'}).`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--warna-teks-muted)]">
                Berita & Artikel
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                {stats.beritaPublished} Tayang
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                {stats.beritaDraftReview} dalam draf / tinjauan / arsip
              </p>
            </div>
            <FileText
              className="h-5 w-5 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4 pt-3 border-t border-[var(--warna-border)]">
            <Link
              to="/admin/berita"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Kelola Berita →
            </Link>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--warna-teks-muted)]">
                Portofolio Terverifikasi
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                {stats.portofolioPublished} Tayang
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                {stats.portofolioDraft} draf / menunggu izin publikasi
              </p>
            </div>
            <BriefcaseBusiness
              className="h-5 w-5 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4 pt-3 border-t border-[var(--warna-border)]">
            <Link
              to="/admin/portofolio"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Kelola Portofolio →
            </Link>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--warna-teks-muted)]">
                Pustaka Media R2
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                {stats.mediaTotal} Berkas
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                Bucket publik & privat terpisah dengan verifikasi tipe file
              </p>
            </div>
            <ImageIcon
              className="h-5 w-5 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4 pt-3 border-t border-[var(--warna-border)]">
            <Link
              to="/admin/media"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Buka Pustaka Media →
            </Link>
          </div>
        </Card>
      </div>

      {canManageUsers && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Users
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  Manajemen Pengguna & Peran (Super Admin)
                </h2>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  Undang operator admin, atur peran viewer/editor/admin/super_admin,
                  dan nonaktifkan sesi secara langsung.
                </p>
              </div>
            </div>
            <Link
              to="/admin/pengguna"
              className="inline-flex min-h-10 items-center rounded-md border border-[var(--warna-border-kuat)] px-4 text-xs font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)]"
            >
              Kelola Pengguna
            </Link>
          </div>
        </Card>
      )}

      {canReadAudit && (
        <section aria-labelledby="judul-aktivitas-audit" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2
                id="judul-aktivitas-audit"
                className="text-base font-semibold text-[var(--warna-teks-utama)]"
              >
                Aktivitas Audit Terbaru
              </h2>
            </div>
            <Link
              to="/admin/audit-log"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>

          <Card className="overflow-hidden">
            {recentAudit.length === 0 ? (
              <p className="p-5 text-sm text-[var(--warna-teks-muted)]">
                Belum ada catatan aktivitas pada sesi server ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                      <th className="px-4 py-3 font-semibold">Waktu</th>
                      <th className="px-4 py-3 font-semibold">Aktor</th>
                      <th className="px-4 py-3 font-semibold">Aksi</th>
                      <th className="px-4 py-3 font-semibold">Sumber Daya</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAudit.map((entry) => (
                      <tr
                        key={entry.id}
                        className="border-b border-[var(--warna-border)] last:border-b-0"
                      >
                        <td className="px-4 py-2.5 text-[var(--warna-teks-muted)] whitespace-nowrap">
                          {new Date(entry.createdAtIso).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-2.5">
                          {entry.actorEmail ?? 'Anonim'}
                          {entry.actorRole ? ` (${entry.actorRole})` : ''}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[var(--warna-teks-utama)]">
                          {entry.action}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--warna-teks-sekunder)]">
                          {entry.resourceType}
                          {entry.resourceId ? ` · ${entry.resourceId}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      )}
    </AdminLayout>
  );
}
