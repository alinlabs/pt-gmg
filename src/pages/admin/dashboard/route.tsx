import { Link } from 'react-router';
import {
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  FileText,
  History,
  Image as ImageIcon,
  Users,
  Wallet,
} from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Card } from '@/components/ui/card';
import { BLUEPRINT_COMPANY_PROFILE } from '@/data/blueprint-catalog';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { listAuditLogs } from '@/services/audit-log';
import {
  getFinanceSnapshotForAdmin,
  listCrmForAdmin,
  listGtmPlansForAdmin,
  listLegalChecklistForAdmin,
  listPricingRequestsForAdmin,
} from '@/services/blueprint-portal-store';
import {
  listBeritaForAdmin,
  listMediaForAdmin,
  listPortofolioForAdmin,
} from '@/services/cms-store';
import { getDataSourceMode } from '@/services/repository';

export function meta() {
  return adminNoIndexMeta('Dashboard Eksekutif');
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

  const legalRes = listLegalChecklistForAdmin(session);
  const crmRes = listCrmForAdmin(session);
  const pricingRes = listPricingRequestsForAdmin(session);
  const financeRes = getFinanceSnapshotForAdmin(session);
  const gtmRes = listGtmPlansForAdmin(session);

  const canReadAudit = canPerformAdminAction(session.user, 'audit:read');
  const canManageUsers = canPerformAdminAction(session.user, 'users:manage');

  const legalItems = legalRes.ok ? legalRes.items : [];
  const legalDone = legalItems.filter((i) => i.status === 'selesai').length;
  const gtmPlans = gtmRes.ok ? gtmRes.plans : [];
  const gtmAvgProgress =
    gtmPlans.length > 0
      ? Math.round(
          gtmPlans.reduce((sum, p) => sum + p.progresPersen, 0) / gtmPlans.length,
        )
      : 0;

  return {
    user: session.user,
    dataMode: getDataSourceMode(),
    blueprintStats: {
      legalDone,
      legalTotal: legalItems.length,
      crmVisibleCount: crmRes.ok ? crmRes.items.length : null,
      crmScope: crmRes.ok ? crmRes.scope : null,
      pricingPendingCount: pricingRes.ok
        ? pricingRes.items.filter((p) => p.status === 'pending_approval').length
        : null,
      pricingTotalCount: pricingRes.ok ? pricingRes.items.length : null,
      saldoKasRp: financeRes.ok ? financeRes.summary.saldoKasRp : null,
      gtmAvgProgress,
    },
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
  const {
    user,
    stats,
    blueprintStats,
    canReadAudit,
    canManageUsers,
    recentAudit,
    dataMode,
  } = loaderData;

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[{ label: 'Portal Internal' }, { label: 'Dashboard Eksekutif' }]}
      title="Dashboard Eksekutif & Operasional GMG"
      subtitle={`Target Re-Launching ${BLUEPRINT_COMPANY_PROFILE.targetReLaunching} · PIC Utama: ${BLUEPRINT_COMPANY_PROFILE.penanggungJawabUtama} · Mode sumber data: ${dataMode === 'd1' ? 'Cloudflare D1' : 'JSON + Memori Server'}.`}
    >
      <Card className="p-5 bg-[var(--warna-permukaan-sekunder)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
              {BLUEPRINT_COMPANY_PROFILE.modelOrganisasi}
            </p>
            <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
              GMG Technology (IT System Integrator) &amp; RuangKarya by GMG (Interior &amp; Signage)
            </h2>
            <p className="text-xs text-[var(--warna-teks-sekunder)]">
              Rencana Kanal Resmi: {BLUEPRINT_COMPANY_PROFILE.rencanaKanalEmail.join(' · ')}
            </p>
          </div>
          <Link
            to="/admin/operasional"
            className="inline-flex min-h-10 items-center rounded-md border border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] px-4 text-xs font-semibold text-[var(--warna-aksen-emas-teks-atas)] whitespace-nowrap shrink-0"
          >
            Eksekusi 90 Hari &amp; SOP
          </Link>
        </div>
      </Card>

      {/* Baris KPI Portal Bisnis Internal */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Kesiapan Legal &amp; Bank
              </p>
              <p className="tabular-nums mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                {blueprintStats.legalDone} / {blueprintStats.legalTotal}
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                Komponen selesai (Minggu 1–2)
              </p>
            </div>
            <ClipboardCheck
              className="h-5 w-5 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 border-t border-[var(--warna-border)] pt-2.5">
            <Link
              to="/admin/legalitas"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Audit Legalitas →
            </Link>
          </div>
        </Card>

        {blueprintStats.crmVisibleCount !== null && (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  CRM &amp; GeoMarketing
                </p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                  {blueprintStats.crmVisibleCount} Entitas
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Visibilitas:{' '}
                  {blueprintStats.crmScope === 'all' ? 'Semua Tim' : 'Data Sendiri'}
                </p>
              </div>
              <Building2
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <div className="mt-3 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/crm"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Buka Database CRM →
              </Link>
            </div>
          </Card>
        )}

        {blueprintStats.pricingTotalCount !== null && (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Pengajuan Harga &amp; Dokumen
                </p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                  {blueprintStats.pricingPendingCount} Pending
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Total {blueprintStats.pricingTotalCount} pengajuan + template QT/PO/INV
                </p>
              </div>
              <FileSpreadsheet
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <div className="mt-3 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/penawaran"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Kelola Penawaran →
              </Link>
            </div>
          </Card>
        )}

        {blueprintStats.saldoKasRp !== null ? (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Kas Akuntansi Ramping
                </p>
                <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
                  Rp {blueprintStats.saldoKasRp.toLocaleString('id-ID')}
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Buku kas harian &amp; anggaran 3 bulan
                </p>
              </div>
              <Wallet
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <div className="mt-3 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/keuangan"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Buka Keuangan →
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Progres Eksekusi 90 Hari
                </p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                  {blueprintStats.gtmAvgProgress}%
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Rata-rata kesiapan Bulan 1–3
                </p>
              </div>
              <Compass
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <div className="mt-3 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/operasional"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Lihat Rencana 90 Hari →
              </Link>
            </div>
          </Card>
        )}
      </div>

      {/* Baris KPI CMS Website Publik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--warna-teks-muted)]">
                Berita &amp; Artikel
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
                Bucket publik &amp; privat terpisah dengan verifikasi tipe file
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
                  Manajemen Pengguna &amp; Peran (Super Admin)
                </h2>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  Undang operator admin/sales, atur peran viewer/editor/admin/super_admin,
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
