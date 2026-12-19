import { useEffect, useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Route } from './+types/route';
import {
  ActionMenu,
  AdminLayout,
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  Modal,
} from '@/components';
import {
  d1RealtimeCache,
  useSqlRealtimeSubscription,
} from '@/lib/cloudflare/d1-realtime-cache';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import { getFinanceSnapshotForAdmin } from '@/services/blueprint-portal-store';
import {
  computeFinanceSummary,
  computeRencanaRealisasiMap,
  deleteLocalFinanceEntry,
  extractUniqueFinanceCategories,
  filterFinanceEntries,
  loadOrSeedFinanceEntries,
  loadSavedFinanceCategories,
  sanitizeSafeImageUrl,
  sortFinanceLatestFirst,
} from '@/services/local-portal-db';
import type { LeanFinanceEntry } from '@/types/blueprint';
import { BuktiTransaksiPreviewModal } from './components/pengeluaran-extras';

export function meta() {
  return adminNoIndexMeta('Keuangan Umum & Transaksi');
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

export default function AdminKeuanganPage({ loaderData }: Route.ComponentProps) {
  const { user, canWrite, entries: initialSeed } = loaderData;
  const location = useLocation();

  const [entries, setEntries] = useState<LeanFinanceEntry[]>(() =>
    sortFinanceLatestFirst(initialSeed),
  );
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [filterJenis, setFilterJenis] = useState<string>('semua');
  const [filterKategori, setFilterKategori] = useState<string>('semua');
  const [searchText, setSearchText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LeanFinanceEntry | null>(null);
  const [buktiPreviewTarget, setBuktiPreviewTarget] =
    useState<LeanFinanceEntry | null>(null);

  useEffect(() => {
    const state = location.state as {
      feedback?: { ok: boolean; message: string };
    } | null;
    if (state?.feedback) {
      setFeedback(state.feedback);
      if (window.history.state) {
        window.history.replaceState(
          { ...window.history.state, usr: null },
          '',
        );
      }
    }
  }, [location.state]);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadOrSeedFinanceEntries(),
      loadSavedFinanceCategories(),
    ]).then(([loaded, categories]) => {
      if (active) {
        setEntries(loaded);
        setSavedCategories(categories);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useSqlRealtimeSubscription(['keuangan'], () => {
    const snap = d1RealtimeCache.getCachedSnapshot('keuangan');
    if (snap) {
      const sorted = sortFinanceLatestFirst(snap);
      setEntries(sorted);
      setSavedCategories(extractUniqueFinanceCategories(sorted));
    }
  });

  const categoryOptions = useMemo(
    () => extractUniqueFinanceCategories(entries, savedCategories),
    [entries, savedCategories],
  );

  const summary = useMemo(() => computeFinanceSummary(entries), [entries]);
  const rencanaMap = useMemo(
    () => computeRencanaRealisasiMap(entries),
    [entries],
  );

  const filteredEntries = useMemo(
    () =>
      filterFinanceEntries(entries, {
        jenis: filterJenis,
        kategori: filterKategori,
        search: searchText,
      }),
    [entries, filterJenis, filterKategori, searchText],
  );

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    if (deleteTarget.buktiFileId) {
      try {
        await adminFetch('/api/admin/keuangan-bukti', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: deleteTarget.buktiFileId }),
        });
      } catch {
        // Penghapusan jarak jauh bersifat best-effort agar transaksi lokal tetap terhapus
      }
    }
    try {
      await deleteLocalFinanceEntry(deleteTarget.id);
      const removedTitle = deleteTarget.deskripsi;
      setEntries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setFeedback({
        ok: true,
        message: `Transaksi "${removedTitle}" dihapus dari SQL D1.`,
      });
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menghapus transaksi dari SQL D1.',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Keuangan Umum' },
      ]}
      title="Keuangan Umum"
      subtitle="Catatan rencana (belum realisasi), pengeluaran & pemasukan perusahaan"
      headerSearch={{
        value: searchText,
        onChange: setSearchText,
        placeholder: 'Cari keterangan, kategori, tanggal, atau pencatat...',
        filters: [
          {
            id: 'keuangan-jenis',
            label: 'Filter Jenis',
            value: filterJenis,
            defaultValue: 'semua',
            onChange: setFilterJenis,
            options: [
              { value: 'semua', label: 'Semua Jenis' },
              { value: 'rencana', label: 'Rencana (Belum Realisasi)' },
              { value: 'pengeluaran', label: 'Pengeluaran' },
              { value: 'pemasukan', label: 'Pemasukan' },
            ],
          },
          {
            id: 'keuangan-kategori',
            label: 'Filter Kategori',
            value: filterKategori,
            defaultValue: 'semua',
            onChange: setFilterKategori,
            options: [
              { value: 'semua', label: 'Semua Kategori' },
              ...categoryOptions.map((kategori) => ({
                value: kategori,
                label: kategori,
              })),
            ],
          },
        ],
        onReset: () => {
          setSearchText('');
          setFilterJenis('semua');
          setFilterKategori('semua');
        },
      }}
      actions={
        canWrite ? (
          <Link
            to="/admin/keuangan/tambah"
            data-testid="btn-tambah-transaksi"
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah</span>
          </Link>
        ) : undefined
      }
    >
      {feedback && !feedback.ok && (
        <Alert variant="error" onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4 tabular-nums">
        <Card className="flex items-center justify-between px-3.5 py-2.5 sm:block sm:p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Rencana</p>
          <p className="text-sm font-semibold text-[var(--warna-aksen-emas)] sm:mt-1 sm:text-xl">
            Rp {summary.totalRencanaRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="flex items-center justify-between px-3.5 py-2.5 sm:block sm:p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Pengeluaran</p>
          <p className="text-sm font-semibold text-[var(--warna-error)] sm:mt-1 sm:text-xl">
            Rp {summary.totalPengeluaranRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="flex items-center justify-between px-3.5 py-2.5 sm:block sm:p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Pemasukan</p>
          <p className="text-sm font-semibold text-[var(--warna-sukses)] sm:mt-1 sm:text-xl">
            Rp {summary.totalPemasukanRp.toLocaleString('id-ID')}
          </p>
        </Card>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
        <table
          className="w-full min-w-[680px] border-collapse text-left text-xs tabular-nums"
          data-testid="keuangan-table"
        >
          <thead>
            <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
              <th className="px-2.5 py-2 font-semibold whitespace-nowrap sm:px-4 sm:py-3">
                Tanggal
              </th>
              <th className="px-2.5 py-2 font-semibold whitespace-nowrap sm:px-4 sm:py-3">
                Jenis
              </th>
              <th className="px-2.5 py-2 font-semibold whitespace-nowrap sm:px-4 sm:py-3">
                Kategori
              </th>
              <th className="px-2.5 py-2 font-semibold sm:px-4 sm:py-3">Keterangan</th>
              <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap sm:px-4 sm:py-3">
                Nominal
              </th>
              <th className="w-12 px-2 py-2 font-semibold text-right whitespace-nowrap sm:w-16 sm:px-4 sm:py-3">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-xs text-[var(--warna-teks-muted)]"
                >
                  Belum ada catatan keuangan yang cocok. Klik tombol Tambah untuk mencatat rencana, pengeluaran, atau pemasukan baru.
                </td>
              </tr>
            ) : (
              filteredEntries.map((item) => {
                const isPemasukan = item.jenis === 'pemasukan';
                const isRencana = item.jenis === 'rencana';
                const hasBukti =
                  (item.jenis === 'pengeluaran' ||
                    item.jenis === 'pemasukan') &&
                  Boolean(sanitizeSafeImageUrl(item.buktiUrl));
                const rencanaInfo = isRencana ? rencanaMap[item.id] : undefined;
                const displayNominal = isRencana
                  ? (rencanaInfo?.sisaRp ?? item.nominalRp)
                  : item.nominalRp;
                const actionItems = [
                  ...(isRencana
                    ? [
                        {
                          label: 'Lihat Detail',
                          href: `/admin/keuangan/${item.id}`,
                          icon: Eye,
                        },
                      ]
                    : []),
                  ...(canWrite
                    ? [
                        {
                          label: 'Ubah',
                          href: `/admin/keuangan/ubah/${item.id}`,
                          icon: Pencil,
                        },
                        {
                          label: 'Hapus',
                          icon: Trash2,
                          variant: 'danger' as const,
                          onClick: () => setDeleteTarget(item),
                        },
                      ]
                    : []),
                ];
                return (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--warna-border)] last:border-b-0 hover:bg-[var(--warna-permukaan-sekunder)]/40 transition-colors"
                  >
                    <td className="px-2.5 py-2 whitespace-nowrap text-[var(--warna-teks-sekunder)] sm:px-4 sm:py-3">
                      {formatTanggalSingkatWib(item.tanggal)}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap sm:px-4 sm:py-3">
                      <Badge
                        variant={
                          isRencana
                            ? 'accent'
                            : isPemasukan
                              ? 'success'
                              : 'danger'
                        }
                      >
                        {isRencana
                          ? 'Rencana'
                          : isPemasukan
                            ? 'Pemasukan'
                            : 'Pengeluaran'}
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-[var(--warna-teks-sekunder)] sm:px-4 sm:py-3">
                      {item.kategoriPos || '-'}
                    </td>
                    <td className="px-2.5 py-2 sm:px-4 sm:py-3">
                      <p className="font-semibold text-[var(--warna-teks-utama)]">
                        {isRencana ? (
                          <Link
                            to={`/admin/keuangan/${item.id}`}
                            className="hover:text-[var(--warna-aksen-emas)] transition-colors"
                          >
                            {item.deskripsi}
                          </Link>
                        ) : (
                          item.deskripsi
                        )}
                      </p>
                      {hasBukti && (
                        <button
                          type="button"
                          onClick={() => setBuktiPreviewTarget(item)}
                          className="mt-0.5 inline-block cursor-pointer text-[11px] font-medium text-[var(--warna-teks-sekunder)] transition-colors hover:text-[var(--warna-teks-utama)] hover:underline"
                        >
                          Lihat Bukti Transaksi
                        </button>
                      )}
                    </td>
                    <td
                      className={`px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-4 sm:py-3 ${
                        isRencana
                          ? 'text-[var(--warna-aksen-emas)]'
                          : isPemasukan
                            ? 'text-[var(--warna-sukses)]'
                            : 'text-[var(--warna-error)]'
                      }`}
                    >
                      {isRencana ? '' : isPemasukan ? '+ ' : '- '}Rp{' '}
                      {displayNominal.toLocaleString('id-ID')}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap sm:px-4 sm:py-3">
                      {actionItems.length > 0 && (
                        <ActionMenu
                          ariaLabel={`Aksi untuk ${item.deskripsi}`}
                          items={actionItems}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Transaksi"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus transaksi "${deleteTarget.deskripsi}"?`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteTarget(null)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={isSaving}
            onClick={handleConfirmDelete}
          >
            Ya, Hapus Transaksi
          </Button>
        </div>
      </Modal>

      <BuktiTransaksiPreviewModal
        entry={buktiPreviewTarget}
        onClose={() => setBuktiPreviewTarget(null)}
      />
    </AdminLayout>
  );
}
