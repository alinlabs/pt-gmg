import { useCallback, useEffect, useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import {
  AlertTriangle,
  Check,
  Database,
  ExternalLink,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Badge,
  BrandLogo,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ImageCompressionControl,
  triggerAppVersionCheck,
  useTheme,
  type ThemePreference,
} from '@/components';
import { d1RealtimeCache } from '@/lib/cloudflare/d1-realtime-cache';
import { fetchWorkerHealthStatus } from '@/lib/cloudflare/worker-client';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import { canPerformAdminAction } from '@/services/admin-auth';
import { getRepository } from '@/services/repository';
import { cn } from '@/lib/utilitas/cn';
import type { PeranAdmin } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Pengaturan Portal & Tema', {
    description:
      'Atur preferensi tema tampilan, informasi akun aktif, dan diagnostik koneksi online portal internal GMG.',
  });
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'dashboard:view');
  const situs = await getRepository().getPengaturanSitus();
  const canManageUsers = canPerformAdminAction(session.user, 'users:manage');
  const canReadAudit = canPerformAdminAction(session.user, 'audit:read');

  return {
    user: session.user,
    situs,
    canManageUsers,
    canReadAudit,
  };
}

const ROLE_LABEL: Record<PeranAdmin, string> = {
  viewer: 'Viewer',
  editor: 'Sales & Editor',
  admin: 'Manajer / Admin',
  super_admin: 'Direktur / Super Admin',
};

const THEME_OPTIONS: ReadonlyArray<{
  id: ThemePreference;
  label: string;
  ringkas: string;
  icon: typeof Moon;
}> = [
  {
    id: 'dark',
    label: 'Mode Gelap',
    ringkas: 'Kontras tinggi dengan aksen emas untuk kerja malam.',
    icon: Moon,
  },
  {
    id: 'light',
    label: 'Mode Terang',
    ringkas: 'Tampilan cerah dan bersih untuk kondisi ruangan terang.',
    icon: Sun,
  },
  {
    id: 'system',
    label: 'Ikuti Sistem',
    ringkas: 'Menyesuaikan otomatis dengan preferensi perangkat Anda.',
    icon: Monitor,
  },
];

interface LiveInfraState {
  loading: boolean;
  checkedAtIso: string | null;
  workerLinked: boolean | null;
  workerHealthOk: boolean;
  d1Connected: boolean;
  d1Error: string | null;
  d1Modules: Record<string, { versi?: number; total_baris?: number }>;
  imagekitReady: boolean;
  gdriveOk: boolean;
  gdriveMessage: string | null;
  gdriveFolderName: string | null;
  gdriveFolderId: string | null;
  gdriveFolderUrl: string | null;
}

export default function AdminPengaturanRoute() {
  const { user, situs, canManageUsers, canReadAudit } =
    useLoaderData<typeof loader>();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [updateCheckMessage, setUpdateCheckMessage] = useState<string | null>(null);
  const [checkingUi, setCheckingUi] = useState(false);

  const [infra, setInfra] = useState<LiveInfraState>({
    loading: true,
    checkedAtIso: null,
    workerLinked: null,
    workerHealthOk: false,
    d1Connected: false,
    d1Error: null,
    d1Modules: {},
    imagekitReady: false,
    gdriveOk: false,
    gdriveMessage: null,
    gdriveFolderName: null,
    gdriveFolderId: null,
    gdriveFolderUrl: null,
  });

  const runLiveInfraCheck = useCallback(async (clearCacheFirst = false) => {
    setInfra((prev) => ({ ...prev, loading: true }));
    if (clearCacheFirst) {
      d1RealtimeCache.clearAll();
    }

    const [healthRes, sessionRes, d1Res, gdriveRes] = await Promise.all([
      fetchWorkerHealthStatus({ forceRefresh: true }).catch(() => null),
      adminFetch('/api/admin/session', { method: 'GET', cache: 'no-store' })
        .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => null) }))
        .catch(() => ({ ok: false, data: null })),
      adminFetch('/api/admin/d1-sync?versi=1', {
        method: 'GET',
        cache: 'no-store',
      })
        .then(async (r) => ({
          ok: r.ok,
          status: r.status,
          data: await r.json().catch(() => null),
        }))
        .catch(() => ({ ok: false, status: 0, data: null })),
      adminFetch('/api/admin/gdrive-apps-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping' }),
      })
        .then(async (r) => ({
          ok: r.ok,
          status: r.status,
          data: await r.json().catch(() => null),
        }))
        .catch(() => ({ ok: false, status: 0, data: null })),
    ]);

    const sData = sessionRes.data as { workerLinked?: boolean } | null;
    const d1Data = d1Res.data as {
      ok?: boolean;
      pesan?: string;
      message?: string;
      modul?: Record<string, { versi?: number; total_baris?: number }>;
    } | null;
    const gdData = gdriveRes.data as {
      ok?: boolean;
      message?: string;
      pesan?: string;
      rootFolderName?: string;
      rootFolderId?: string;
      rootFolderUrl?: string;
    } | null;

    setInfra({
      loading: false,
      checkedAtIso: new Date().toISOString(),
      workerLinked: sessionRes.ok ? Boolean(sData?.workerLinked) : false,
      workerHealthOk: Boolean(healthRes?.ok),
      d1Connected: Boolean(d1Res.ok && d1Data?.ok),
      d1Error:
        d1Res.ok && d1Data?.ok
          ? null
          : d1Data?.message ||
            d1Data?.pesan ||
            `SQL D1 gagal merespons (HTTP ${d1Res.status || 0}).`,
      d1Modules:
        d1Data?.modul && typeof d1Data.modul === 'object' ? d1Data.modul : {},
      imagekitReady: Boolean(healthRes?.imagekitSiap),
      gdriveOk: Boolean(gdriveRes.ok && gdData?.ok),
      gdriveMessage:
        gdriveRes.ok && gdData?.ok
          ? null
          : gdData?.message ||
            gdData?.pesan ||
            `Google Drive Apps Script gagal merespons (HTTP ${gdriveRes.status || 0}).`,
      gdriveFolderName: gdData?.rootFolderName ?? null,
      gdriveFolderId: gdData?.rootFolderId ?? null,
      gdriveFolderUrl: gdData?.rootFolderUrl ?? null,
    });
  }, []);

  useEffect(() => {
    void runLiveInfraCheck(false);
  }, [runLiveInfraCheck]);

  const handleManualUiCheck = async () => {
    setCheckingUi(true);
    setUpdateCheckMessage(null);
    try {
      await runLiveInfraCheck(true);
      const resp = await fetch('/api/app-version', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => null)) as { buildId?: string } | null;
        triggerAppVersionCheck();
        setUpdateCheckMessage(
          data?.buildId
            ? `Koneksi & tampilan diperiksa (build ${data.buildId.slice(0, 12)}). Cache SQL D1 disegarkan.`
            : 'Pemeriksaan koneksi & pembaruan tampilan selesai.',
        );
      } else {
        setUpdateCheckMessage('Uji koneksi online selesai, versi tampilan tidak terbaca.');
      }
    } catch {
      setUpdateCheckMessage('Koneksi gagal saat memeriksa status online.');
    } finally {
      setCheckingUi(false);
    }
  };

  const d1TotalRows = Object.values(infra.d1Modules).reduce(
    (sum, item) => sum + (Number(item?.total_baris ?? 0) || 0),
    0,
  );

  return (
    <AdminLayout
      user={user}
      title="Pengaturan Portal & Tema"
      subtitle="Atur preferensi tema, status akun aktif & diagnostik koneksi online nyata"
    >
      <div className="grid grid-cols-1 gap-3.5 sm:gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Tema &amp; Tampilan Portal</CardTitle>
            <CardDescription>
              Pilihan tema diterapkan ke seluruh portal admin dan situs publik pada browser ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 sm:space-y-4">
            <div
              role="radiogroup"
              aria-label="Pilih mode tema tampilan"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3"
            >
              {THEME_OPTIONS.map((item) => {
                const Icon = item.icon;
                const active = preference === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPreference(item.id)}
                    data-testid={`theme-option-${item.id}`}
                    className={cn(
                      'flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors sm:gap-2 sm:p-4 cursor-pointer',
                      active
                        ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)]/10'
                        : 'border-[var(--warna-border)] bg-[var(--warna-latar)] hover:border-[var(--warna-aksen-emas)]/60',
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          active
                            ? 'text-[var(--warna-aksen-emas)]'
                            : 'text-[var(--warna-teks-sekunder)]',
                        )}
                        aria-hidden="true"
                      />
                      {active && (
                        <Check
                          className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--warna-teks-muted)]">
                        {item.ringkas}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4">
              <div className="flex items-center gap-3">
                <BrandLogo size="md" />
                <div>
                  <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                    Pratinjau Identitas &amp; Logo Aktif
                  </p>
                  <p className="text-xs text-[var(--warna-teks-muted)]">
                    Tema aktif saat ini:{' '}
                    <span className="font-semibold text-[var(--warna-aksen-emas)]">
                      {resolvedTheme === 'dark' ? 'Gelap (Logo Gold)' : 'Terang (Logo Gold)'}
                    </span>
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-[var(--warna-teks-sekunder)]">
                Preferensi tampilan lokal
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Profil Akun &amp; Sesi Online</CardTitle>
            <CardDescription>
              Informasi akun internal yang sedang masuk dan status verifikasi Cloudflare Worker.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-1 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 text-xs">
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[var(--warna-teks-muted)]">Nama Akun</dt>
                <dd className="font-semibold text-[var(--warna-teks-utama)]">
                  {user.nama}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[var(--warna-teks-muted)]">Email</dt>
                <dd className="font-medium text-[var(--warna-teks-sekunder)]">
                  {user.email}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[var(--warna-teks-muted)]">Peran Akses</dt>
                <dd className="font-semibold text-[var(--warna-aksen-emas)]">
                  {ROLE_LABEL[user.role]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[var(--warna-teks-muted)]">Sesi Cloud Worker</dt>
                <dd className="font-medium text-[var(--warna-teks-utama)]">
                  {infra.loading ? (
                    'Memeriksa...'
                  ) : infra.workerLinked ? (
                    <Badge variant="success">Terhubung Online</Badge>
                  ) : (
                    <Badge variant="warning">Belum Terhubung</Badge>
                  )}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2">
              {canManageUsers && (
                <Link
                  to="/admin/pengguna"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  Kelola Pengguna &amp; Peran
                </Link>
              )}
              {canReadAudit && (
                <Link
                  to="/admin/audit-log"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  Lihat Audit Log
                </Link>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Optimasi Unggahan Gambar ImageKit</CardTitle>
            <CardDescription>
              Aturan terpusat untuk semua tombol unggah gambar di panel admin (catatan, bukti keuangan, dan lampiran lainnya). Saat aktif, setiap gambar otomatis dikompresi di belakang layar tanpa seekbar tambahan di halaman unggah.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ImageCompressionControl testIdPrefix="settings-compression" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
              <span>Diagnostik Online SQL D1 &amp; G-Drive</span>
            </CardTitle>
            <CardDescription>
              Hasil pengujian langsung dari Cloudflare D1 SQL, Google Drive Apps Script, dan ImageKit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2.5 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3.5 text-xs text-[var(--warna-teks-sekunder)]">
              <li className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {infra.d1Connected ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-error)]" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                      Cloudflare D1 SQL
                    </p>
                    <p className="text-[11px] text-[var(--warna-teks-muted)]">
                      {infra.loading
                        ? 'Menguji koneksi database...'
                        : infra.d1Connected
                          ? `Terhubung · ${Object.keys(infra.d1Modules).length} modul (${d1TotalRows} baris tersinkron)`
                          : infra.d1Error || 'Gagal terhubung ke D1 SQL'}
                    </p>
                  </div>
                </div>
              </li>

              <li className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {infra.gdriveOk ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-error)]" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                      Google Drive Apps Script
                    </p>
                    <p className="text-[11px] text-[var(--warna-teks-muted)] break-all">
                      {infra.loading
                        ? 'Memeriksa folder Google Drive...'
                        : infra.gdriveOk
                          ? `Folder: ${infra.gdriveFolderName || 'Aktif'} (${infra.gdriveFolderId || '-'})`
                          : infra.gdriveMessage || 'Google Drive belum merespons.'}
                    </p>
                    {infra.gdriveOk && infra.gdriveFolderUrl && (
                      <a
                        href={infra.gdriveFolderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--warna-aksen-emas)] hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Buka Folder Drive</span>
                      </a>
                    )}
                  </div>
                </div>
              </li>

              <li className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {infra.imagekitReady ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                      ImageKit CDN
                    </p>
                    <p className="text-[11px] text-[var(--warna-teks-muted)]">
                      {infra.loading
                        ? 'Memeriksa konfigurasi ImageKit...'
                        : infra.imagekitReady
                          ? 'Kunci privat & endpoint siap mengunggah gambar'
                          : 'Belum terkonfigurasi di Worker'}
                    </p>
                  </div>
                </div>
              </li>
            </ul>

            {!infra.loading && (!infra.d1Connected || !infra.gdriveOk) && (
              <Alert variant="error">
                {infra.gdriveMessage || infra.d1Error || 'Sebagian layanan online belum terhubung.'}
              </Alert>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleManualUiCheck}
                disabled={checkingUi || infra.loading}
                data-testid="btn-check-ui-update"
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5', (checkingUi || infra.loading) && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>
                  {checkingUi || infra.loading
                    ? 'Menguji...'
                    : 'Uji Koneksi & Sinkronkan'}
                </span>
              </Button>
            </div>
            {updateCheckMessage && (
              <p
                className="text-[11px] leading-relaxed text-[var(--warna-teks-muted)]"
                data-testid="ui-update-check-message"
              >
                {updateCheckMessage}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-12">
          <CardHeader>
            <CardTitle>Identitas &amp; Status Situs Publik</CardTitle>
            <CardDescription>
              Ringkasan identitas perusahaan yang digunakan pada situs publik dan metatag tautan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 sm:p-4">
                <p className="text-[11px] text-[var(--warna-teks-muted)] sm:text-xs">Nama Perusahaan</p>
                <p className="mt-1 text-xs font-semibold text-[var(--warna-teks-utama)] sm:text-sm">
                  {situs.namaResmi}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 sm:p-4">
                <p className="text-[11px] text-[var(--warna-teks-muted)] sm:text-xs">Domain Resmi</p>
                <p className="mt-1 text-xs font-semibold text-[var(--warna-teks-utama)] sm:text-sm">
                  {situs.domainUtama}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 sm:p-4">
                <p className="text-[11px] text-[var(--warna-teks-muted)] sm:text-xs">Berdiri</p>
                <p className="mt-1 text-xs font-semibold text-[var(--warna-teks-utama)] sm:text-sm">
                  {situs.tahunBerdiri} · {situs.kotaBerdiri}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 sm:p-4">
                <p className="text-[11px] text-[var(--warna-teks-muted)] sm:text-xs">Kontak Publik</p>
                <p className="mt-1 text-xs font-semibold text-[var(--warna-teks-utama)] sm:text-sm">
                  {situs.kontakPublikTersedia ? 'Dipublikasikan' : 'Formulir Konsultasi Saja'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
