import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ExternalLink, Pencil } from 'lucide-react';
import type { Route } from './+types/route';
import {
  ActionMenu,
  AdminLayout,
  Badge,
  BrandLazyLoader,
  buttonVariants,
  Card,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
  resolveAdminBackTarget,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
import { logDiagError } from '@/lib/utilitas/dev-logger';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import { getFinanceSnapshotForAdmin } from '@/services/blueprint-portal-store';
import {
  computeRencanaRealisasiMap,
  loadOrSeedFinanceEntries,
  sanitizeSafeImageUrl,
} from '@/services/local-portal-db';
import type { LeanFinanceEntry } from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Detail Transaksi Keuangan');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'finance:read');
  const snap = getFinanceSnapshotForAdmin(session);
  return {
    user: session.user,
    canWrite: canPerformAdminAction(session.user, 'finance:write'),
    entries: snap.ok ? snap.entries : [],
  };
}

export default function AdminKeuanganDetailPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, canWrite, entries: initialSeed } = loaderData;
  const { id } = useParams();
  const location = useLocation();
  const backTarget = resolveAdminBackTarget({
    state: location.state,
    fallbackHref: '/admin/keuangan',
    fallbackLabel: 'Kembali ke Keuangan Umum',
    allowedPrefix: '/admin/keuangan',
  });

  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<LeanFinanceEntry[]>(initialSeed);
  const [buktiBroken, setBuktiBroken] = useState(false);

  useEffect(() => {
    let active = true;
    loadOrSeedFinanceEntries(initialSeed).then((loaded) => {
      if (!active) return;
      setEntries(loaded);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const entry = useMemo(
    () => entries.find((item) => item.id === id) ?? null,
    [entries, id],
  );
  const rencanaMap = useMemo(
    () => computeRencanaRealisasiMap(entries),
    [entries],
  );
  const parentRencana = useMemo(() => {
    if (!entry || entry.jenis !== 'pengeluaran' || !entry.rencanaId) {
      return null;
    }
    return (
      entries.find(
        (item) => item.id === entry.rencanaId && item.jenis === 'rencana',
      ) ?? null
    );
  }, [entries, entry]);

  const safeBuktiUrl = entry ? sanitizeSafeImageUrl(entry.buktiUrl) : '';
  const rencanaInfo =
    entry && entry.jenis === 'rencana' ? rencanaMap[entry.id] : undefined;

  const isRencana = entry?.jenis === 'rencana';
  const isPemasukan = entry?.jenis === 'pemasukan';

  return (
    <AdminLayout
      user={user}
      backHref={backTarget.href}
      backLabel={backTarget.label}
      title={entry ? entry.deskripsi : 'Detail Transaksi'}
      subtitle={
        entry
          ? `${formatTanggalSingkatWib(entry.tanggal)} · ${entry.kategoriPos}`
          : 'Rincian transaksi, realisasi rencana & bukti gambar'
      }
      fullWidth
      actions={
        !loading && entry && canWrite ? (
          <Link
            to={`/admin/keuangan/ubah/${entry.id}`}
            state={{
              backTo: `/admin/keuangan/${entry.id}`,
              backLabel: 'Kembali ke Detail Transaksi',
            }}
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ubah</span>
          </Link>
        ) : undefined
      }
    >
      {loading ? (
        <div className="flex min-h-[240px] flex-1 items-center justify-center">
          <BrandLazyLoader mode="block" size="md" label="Memuat detail transaksi..." />
        </div>
      ) : !entry ? (
        <Card className="space-y-4 p-8 text-center">
          <p className="text-sm text-[var(--warna-teks-sekunder)]">
            Transaksi keuangan tidak ditemukan atau sudah dihapus.
          </p>
          <div>
            <Link
              to="/admin/keuangan"
              className={buttonVariants({ variant: 'outline' })}
            >
              Kembali ke Keuangan Umum
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-1">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  {entry.kategoriPos}
                </p>
                <h2 className="text-lg font-semibold text-[var(--warna-teks-utama)]">
                  {entry.deskripsi}
                </h2>
              </div>
              <Badge
                variant={
                  isRencana
                    ? 'warning'
                    : isPemasukan
                      ? 'success'
                      : 'danger'
                }
                size="md"
              >
                {isRencana
                  ? 'Rencana'
                  : isPemasukan
                    ? 'Pemasukan'
                    : 'Pengeluaran'}
              </Badge>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                <dt className="text-[11px] text-[var(--warna-teks-muted)]">
                  Tanggal
                </dt>
                <dd className="mt-1 font-semibold tabular-nums text-[var(--warna-teks-utama)]">
                  {formatTanggalSingkatWib(entry.tanggal)}
                </dd>
              </div>
              <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                <dt className="text-[11px] text-[var(--warna-teks-muted)]">
                  Kategori
                </dt>
                <dd className="mt-1 font-semibold text-[var(--warna-teks-utama)]">
                  {entry.kategoriPos}
                </dd>
              </div>
              <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                <dt className="text-[11px] text-[var(--warna-teks-muted)]">
                  {isRencana ? 'Anggaran Awal' : 'Nominal'}
                </dt>
                <dd
                  className={`mt-1 font-semibold tabular-nums ${
                    isRencana
                      ? 'text-[var(--warna-teks-utama)]'
                      : isPemasukan
                        ? 'text-[var(--warna-sukses)]'
                        : 'text-[var(--warna-error)]'
                  }`}
                >
                  {isRencana
                    ? `Rp ${(rencanaInfo?.anggaranAwalRp ?? entry.nominalRp).toLocaleString('id-ID')}`
                    : `${isPemasukan ? '+ ' : '- '}Rp ${entry.nominalRp.toLocaleString('id-ID')}`}
                </dd>
              </div>
            </dl>

            {isRencana && rencanaInfo && (
              <dl className="grid grid-cols-1 gap-3 pt-1 text-xs sm:grid-cols-2 tabular-nums">
                <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                  <dt className="text-[11px] text-[var(--warna-teks-muted)]">
                    Total Realisasi
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--warna-error)]">
                    Rp {rencanaInfo.totalRealisasiRp.toLocaleString('id-ID')}
                  </dd>
                </div>
                <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                  <dt className="text-[11px] text-[var(--warna-teks-muted)]">
                    Sisa Rencana
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--warna-aksen-emas)]">
                    Rp {rencanaInfo.sisaRp.toLocaleString('id-ID')}
                  </dd>
                </div>
              </dl>
            )}

            {parentRencana && (
              <div className="pt-1 text-xs">
                <p className="text-[11px] text-[var(--warna-teks-muted)]">
                  Realisasi dari Rencana
                </p>
                <Link
                  to={`/admin/keuangan/${parentRencana.id}`}
                  className="mt-1 inline-block font-semibold text-[var(--warna-aksen-emas)] hover:underline"
                >
                  {parentRencana.deskripsi} (Anggaran Rp{' '}
                  {parentRencana.nominalRp.toLocaleString('id-ID')})
                </Link>
              </div>
            )}
          </Card>

          {isRencana && rencanaInfo && (
            <section
              aria-labelledby="judul-riwayat-realisasi"
              className="space-y-3"
            >
              <h2
                id="judul-riwayat-realisasi"
                className="text-sm font-semibold text-[var(--warna-teks-utama)]"
              >
                Riwayat Realisasi ({rencanaInfo.items.length})
              </h2>

              <div className="overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
                <table
                  className="w-full min-w-[600px] border-collapse text-left text-xs tabular-nums"
                  data-testid="rencana-realisasi-table"
                >
                  <thead>
                    <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">
                        Tanggal
                      </th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">
                        Kategori
                      </th>
                      <th className="px-4 py-3 font-semibold">Keterangan</th>
                      <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                        Nominal
                      </th>
                      <th className="w-16 px-4 py-3 font-semibold text-right whitespace-nowrap">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rencanaInfo.items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-xs text-[var(--warna-teks-muted)]"
                        >
                          Belum ada pengeluaran yang direalisasikan dari rencana ini.
                        </td>
                      </tr>
                    ) : (
                      rencanaInfo.items.map((realisasi) => {
                        const hasProof = Boolean(
                          sanitizeSafeImageUrl(realisasi.buktiUrl),
                        );
                        return (
                          <tr
                            key={realisasi.id}
                            className="border-b border-[var(--warna-border)] last:border-b-0"
                          >
                            <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-sekunder)]">
                              {formatTanggalSingkatWib(realisasi.tanggal)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-sekunder)]">
                              {realisasi.kategoriPos}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[var(--warna-teks-utama)]">
                                {realisasi.deskripsi}
                              </p>
                              {hasProof && (
                                <Link
                                  to={`/admin/keuangan/${realisasi.id}`}
                                  state={{
                                    backTo: `/admin/keuangan/${entry.id}`,
                                    backLabel: 'Kembali ke Detail Rencana',
                                  }}
                                  className="mt-0.5 inline-block text-[11px] font-medium text-[var(--warna-aksen-emas)] hover:underline"
                                >
                                  Lihat Bukti Transaksi
                                </Link>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-[var(--warna-error)]">
                              - Rp {realisasi.nominalRp.toLocaleString('id-ID')}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <ActionMenu
                                ariaLabel={`Aksi untuk ${realisasi.deskripsi}`}
                                items={[
                                  {
                                    label: 'Lihat Detail',
                                    href: `/admin/keuangan/${realisasi.id}`,
                                    state: {
                                      backTo: `/admin/keuangan/${entry.id}`,
                                      backLabel: 'Kembali ke Detail Rencana',
                                    },
                                    icon: ExternalLink,
                                  },
                                  ...(canWrite
                                    ? [
                                        {
                                          label: 'Ubah',
                                          href: `/admin/keuangan/ubah/${realisasi.id}`,
                                          state: {
                                            backTo: `/admin/keuangan/${entry.id}`,
                                            backLabel: 'Kembali ke Detail Rencana',
                                          },
                                          icon: Pencil,
                                        },
                                      ]
                                    : []),
                                ]}
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(entry.jenis === 'pengeluaran' || entry.jenis === 'pemasukan') && (
            <section
              aria-labelledby="judul-bukti-transaksi"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="judul-bukti-transaksi"
                  className="text-sm font-semibold text-[var(--warna-teks-utama)]"
                >
                  Bukti Transaksi
                </h2>
                {safeBuktiUrl && (
                  <a
                    href={safeBuktiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                    })}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Gambar Asli</span>
                  </a>
                )}
              </div>

              {safeBuktiUrl && !buktiBroken ? (
                <div className="w-full overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
                  <img
                    src={safeBuktiUrl}
                    alt={`Bukti transaksi ${entry.deskripsi}`}
                    className="block h-auto w-full object-contain"
                    data-testid="keuangan-bukti-full-image"
                    onError={() => {
                      logDiagError({
                        scope: 'keuangan-detail',
                        event: 'bukti_image_load_failed',
                        message: `Gagal menampilkan bukti transaksi "${entry.deskripsi}".`,
                        meta: { entryId: entry.id, url: safeBuktiUrl },
                      });
                      setBuktiBroken(true);
                    }}
                  />
                </div>
              ) : buktiBroken ? (
                <Card className="p-8 text-center text-xs text-[var(--warna-teks-muted)]">
                  Gambar bukti transaksi gagal dimuat dari server media. Periksa URL ImageKit pada konsol pengembang.
                </Card>
              ) : (
                <Card className="p-8 text-center text-xs text-[var(--warna-teks-muted)]">
                  Belum ada gambar bukti transaksi untuk transaksi ini.
                </Card>
              )}
            </section>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
