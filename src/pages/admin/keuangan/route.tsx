import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Calculator, Pencil, Search, Trash2, Wallet } from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { getFinanceSnapshotForAdmin } from '@/services/blueprint-portal-store';
import {
  computeFinanceSummary,
  createSimpleFinanceEntry,
  deleteLocalFinanceEntry,
  loadOrSeedFinanceEntries,
  saveLocalFinanceEntry,
  sortFinanceLatestFirst,
} from '@/services/local-portal-db';
import type { LeanFinanceEntry } from '@/types/blueprint';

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

  const [entries, setEntries] = useState<LeanFinanceEntry[]>(() =>
    sortFinanceLatestFirst(initialSeed),
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Form tambah transaksi (sederhana: jenis, keterangan, nominal)
  const [jenis, setJenis] = useState<'pengeluaran' | 'pemasukan'>('pengeluaran');
  const [deskripsi, setDeskripsi] = useState('');
  const [nominalRp, setNominalRp] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Filter
  const [filterJenis, setFilterJenis] = useState<string>('semua');
  const [searchText, setSearchText] = useState('');

  // Modal edit & hapus
  const [editTarget, setEditTarget] = useState<LeanFinanceEntry | null>(null);
  const [editJenis, setEditJenis] = useState<'pengeluaran' | 'pemasukan'>(
    'pengeluaran',
  );
  const [editDeskripsi, setEditDeskripsi] = useState('');
  const [editNominalRp, setEditNominalRp] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LeanFinanceEntry | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedFinanceEntries(initialSeed).then((loaded) => {
      if (active) {
        setEntries(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const summary = useMemo(() => computeFinanceSummary(entries), [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => {
      if (filterJenis !== 'semua' && item.jenis !== filterJenis) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return item.deskripsi.toLowerCase().includes(q);
      }
      return true;
    });
  }, [entries, filterJenis, searchText]);

  async function handleAddSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const created = createSimpleFinanceEntry({
      jenis,
      deskripsi,
      nominalRp: Number(nominalRp || 0),
      recordedByNama: user.nama,
    });

    if (!created.ok) {
      setFeedback({ ok: false, message: created.message });
      return;
    }

    setIsSaving(true);
    await saveLocalFinanceEntry(created.entry);
    setEntries((prev) => sortFinanceLatestFirst([created.entry, ...prev]));
    setDeskripsi('');
    setNominalRp('');
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Transaksi "${created.entry.deskripsi}" (Rp ${created.entry.nominalRp.toLocaleString('id-ID')}) disimpan.`,
    });
  }

  function openEditModal(entry: LeanFinanceEntry) {
    setEditTarget(entry);
    setEditJenis(entry.jenis);
    setEditDeskripsi(entry.deskripsi);
    setEditNominalRp(String(entry.nominalRp));
  }

  async function handleEditSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !editTarget || isSaving) return;

    const updated = createSimpleFinanceEntry({
      id: editTarget.id,
      jenis: editJenis,
      deskripsi: editDeskripsi,
      nominalRp: Number(editNominalRp || 0),
      recordedByNama: editTarget.recordedByNama || user.nama,
      tanggal: editTarget.tanggal,
      createdAtIso: editTarget.createdAtIso,
    });

    if (!updated.ok) {
      setFeedback({ ok: false, message: updated.message });
      return;
    }

    setIsSaving(true);
    await saveLocalFinanceEntry(updated.entry);
    setEntries((prev) =>
      sortFinanceLatestFirst(
        prev.map((item) =>
          item.id === updated.entry.id ? updated.entry : item,
        ),
      ),
    );
    setEditTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Transaksi "${updated.entry.deskripsi}" diperbarui.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    await deleteLocalFinanceEntry(deleteTarget.id);
    const removedTitle = deleteTarget.deskripsi;
    setEntries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Transaksi "${removedTitle}" dihapus.`,
    });
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Keuangan Umum' },
      ]}
      title="Keuangan Umum — Transaksi"
      subtitle="Catat pemasukan atau pengeluaran, keterangan transaksi, dan nominalnya secara ringkas."
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-4">
        <p className="text-xs text-[var(--warna-teks-sekunder)]">
          Ingin menyusun daftar target pemasukan dan anggaran pengeluaran?
        </p>
        <Link
          to="/admin/rencana-keuangan"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--warna-aksen-emas)] px-3 text-xs font-semibold text-[var(--warna-aksen-emas)] hover:bg-[var(--warna-aksen-emas-bg)] hover:text-[var(--warna-aksen-emas-teks-atas)] transition-colors"
        >
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buka Rencana Keuangan</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 tabular-nums">
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Pemasukan
          </p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-sukses)]">
            Rp {summary.totalPemasukanRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Pengeluaran
          </p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-error)]">
            Rp {summary.totalPengeluaranRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Saldo Kas</p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-teks-utama)]">
            Rp {summary.saldoKasRp.toLocaleString('id-ID')}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {canWrite && (
          <Card className="p-5 lg:col-span-4 self-start space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <Wallet
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">Catat Transaksi</h2>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <Select
                label="Jenis Transaksi"
                name="jenis"
                value={jenis}
                onChange={(e) =>
                  setJenis(e.target.value as 'pengeluaran' | 'pemasukan')
                }
                options={[
                  { value: 'pengeluaran', label: 'Pengeluaran' },
                  { value: 'pemasukan', label: 'Pemasukan' },
                ]}
              />

              <Input
                label="Keterangan"
                name="deskripsi"
                required
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Contoh: Beli perlengkapan kantor / DP klien"
              />

              <Input
                label="Nominal (Rp)"
                name="nominalRp"
                type="number"
                min={1}
                required
                value={nominalRp}
                onChange={(e) => setNominalRp(e.target.value)}
                placeholder="0"
              />

              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="w-full"
              >
                Simpan Transaksi
              </Button>
            </form>
          </Card>
        )}

        <div
          className={
            canWrite ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'
          }
        >
          <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Cari Keterangan"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari keterangan transaksi..."
            />
            <Select
              label="Filter Jenis"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value)}
              options={[
                { value: 'semua', label: 'Semua Transaksi' },
                { value: 'pengeluaran', label: 'Pengeluaran' },
                { value: 'pemasukan', label: 'Pemasukan' },
              ]}
            />
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-3">
              <h2 className="text-base font-semibold">
                Daftar Transaksi ({filteredEntries.length})
              </h2>
              <Search
                className="h-4 w-4 text-[var(--warna-teks-muted)]"
                aria-hidden="true"
              />
            </div>

            {filteredEntries.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--warna-teks-muted)]">
                Belum ada transaksi tercatat. Tambahkan pengeluaran atau pemasukan pada panel formulir.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                      <th className="px-3 py-2.5 font-semibold">Jenis</th>
                      <th className="px-3 py-2.5 font-semibold">Keterangan</th>
                      <th className="px-3 py-2.5 font-semibold text-right">
                        Nominal (Rp)
                      </th>
                      {canWrite && (
                        <th className="px-3 py-2.5 font-semibold text-right">
                          Aksi
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.map((item) => {
                      const isPemasukan = item.jenis === 'pemasukan';
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--warna-border)] last:border-b-0"
                        >
                          <td className="px-3 py-3 whitespace-nowrap">
                            <Badge variant={isPemasukan ? 'success' : 'danger'}>
                              {isPemasukan ? 'Pemasukan' : 'Pengeluaran'}
                            </Badge>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-semibold text-[var(--warna-teks-utama)]">
                              {item.deskripsi}
                            </p>
                            <p className="text-[11px] text-[var(--warna-teks-muted)]">
                              {item.tanggal} · {item.recordedByNama}
                            </p>
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-semibold whitespace-nowrap ${
                              isPemasukan
                                ? 'text-[var(--warna-sukses)]'
                                : 'text-[var(--warna-error)]'
                            }`}
                          >
                            {isPemasukan ? '+' : '-'} Rp{' '}
                            {item.nominalRp.toLocaleString('id-ID')}
                          </td>
                          {canWrite && (
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  aria-label={`Ubah ${item.deskripsi}`}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--warna-border)] px-2.5 py-1 text-xs font-medium text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                  <span>Ubah</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  aria-label={`Hapus ${item.deskripsi}`}
                                  className="inline-flex items-center justify-center rounded border border-[var(--warna-error-border)] p-1.5 text-[var(--warna-error)] hover:bg-[var(--warna-error-bg)] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Modal Edit Transaksi */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Ubah Transaksi"
        description="Perbarui jenis transaksi, keterangan, atau nominal."
        size="sm"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Select
            label="Jenis Transaksi"
            value={editJenis}
            onChange={(e) =>
              setEditJenis(e.target.value as 'pengeluaran' | 'pemasukan')
            }
            options={[
              { value: 'pengeluaran', label: 'Pengeluaran' },
              { value: 'pemasukan', label: 'Pemasukan' },
            ]}
          />
          <Input
            label="Keterangan"
            required
            value={editDeskripsi}
            onChange={(e) => setEditDeskripsi(e.target.value)}
          />
          <Input
            label="Nominal (Rp)"
            type="number"
            min={1}
            required
            value={editNominalRp}
            onChange={(e) => setEditNominalRp(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTarget(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={isSaving}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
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
    </AdminLayout>
  );
}
