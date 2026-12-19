import { useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import { Check, Database, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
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
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { getRepository } from '@/services/repository';
import { cn } from '@/lib/utilitas/cn';
import type { PeranAdmin } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Pengaturan Portal & Tema', {
    description:
      'Atur preferensi tema tampilan, informasi akun aktif, dan konfigurasi portal internal GMG.',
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

export default function AdminPengaturanRoute() {
  const { user, situs, canManageUsers, canReadAudit } =
    useLoaderData<typeof loader>();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [updateCheckMessage, setUpdateCheckMessage] = useState<string | null>(null);
  const [checkingUi, setCheckingUi] = useState(false);

  const handleManualUiCheck = async () => {
    setCheckingUi(true);
    setUpdateCheckMessage(null);
    try {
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
            ? `Tampilan diperiksa (build ${data.buildId.slice(0, 12)}). Jika ada versi baru, banner pembaruan otomatis muncul.`
            : 'Pemeriksaan pembaruan tampilan selesai.',
        );
      } else {
        setUpdateCheckMessage('Tidak dapat memeriksa versi tampilan saat ini.');
      }
    } catch {
      setUpdateCheckMessage('Koneksi gagal saat memeriksa versi tampilan.');
    } finally {
      setCheckingUi(false);
    }
  };

  return (
    <AdminLayout
      user={user}
      title="Pengaturan Portal & Tema"
      subtitle="Atur tampilan tema, informasi akun aktif & identitas situs GMG"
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
                Tersimpan otomatis
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Profil Akun &amp; Sesi</CardTitle>
            <CardDescription>
              Informasi akun internal yang sedang masuk dan akses cepat keamanan.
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
                <dt className="text-[var(--warna-teks-muted)]">Status Sesi</dt>
                <dd className="font-medium text-[var(--warna-teks-utama)]">
                  {user.aktif ? 'Aktif & Terverifikasi' : 'Nonaktif'}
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
              <span>Sinkronisasi &amp; Pembaruan Otomatis</span>
            </CardTitle>
            <CardDescription>
              Koneksi D1 menggunakan ETag/304, sinkronisasi delta, serta batch push agar hemat kuota namun tetap realtime.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3.5 text-xs text-[var(--warna-teks-sekunder)]">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                <span>Cek versi ringan &amp; ETag/304 mencegah unduh ulang data yang belum berubah.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                <span>Perubahan digabung otomatis (batch push) dan disiarkan lintas tab.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warna-sukses)]" aria-hidden="true" />
                <span>Deteksi pembaruan UI otomatis tanpa perlu hard refresh manual.</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleManualUiCheck}
                disabled={checkingUi}
                data-testid="btn-check-ui-update"
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5', checkingUi && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>{checkingUi ? 'Memeriksa...' : 'Cek Pembaruan Tampilan'}</span>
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
