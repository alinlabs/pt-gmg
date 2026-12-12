import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Calculator, Pencil, PlusCircle, Trash2, Wallet } from 'lucide-react';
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
  computeBudgetSummary,
  createSimpleBudgetPlanItem,
  deleteLocalBudgetPlan,
  loadOrSeedBudgetPlans,
  resolveBudgetAmountRp,
  saveLocalBudgetPlan,
} from '@/services/local-portal-db';
import type { BudgetPlanRow } from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Rencana Keuangan');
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
    budgetRows: snap.ok ? snap.budgetRows : [],
  };
}

export default function AdminRencanaKeuanganPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, canWrite, budgetRows: initialSeed } = loaderData;

  const [rows, setRows] = useState<BudgetPlanRow[]>(() =>
    initialSeed.map((r) => ({ ...r, anggaranRp: resolveBudgetAmountRp(r) })),
  );
  const [filterTipe, setFilterTipe] = useState<string>('semua');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Form tambah rencana baru
  const [newTipe, setNewTipe] = useState<'biaya' | 'target_omzet'>('biaya');
  const [newPos, setNewPos] = useState('');
  const [newAnggaran, setNewAnggaran] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Modal edit rencana
  const [editTarget, setEditTarget] = useState<BudgetPlanRow | null>(null);
  const [editTipe, setEditTipe] = useState<'biaya' | 'target_omzet'>('biaya');
  const [editPos, setEditPos] = useState('');
  const [editAnggaran, setEditAnggaran] = useState('');

  // Modal hapus rencana
  const [deleteTarget, setDeleteTarget] = useState<BudgetPlanRow | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedBudgetPlans(initialSeed).then((loaded) => {
      if (active) {
        setRows(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const summary = computeBudgetSummary(rows);

  const visibleRows = rows.filter((row) => {
    if (filterTipe !== 'semua' && row.tipe !== filterTipe) return false;
    return true;
  });

  async function handleAddSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const created = createSimpleBudgetPlanItem({
      tipe: newTipe,
      pos: newPos,
      anggaranRp: Number(newAnggaran || 0),
    });

    if (!created.ok) {
      setFeedback({ ok: false, message: created.message });
      return;
    }

    setIsSaving(true);
    await saveLocalBudgetPlan(created.row);
    setRows((prev) => [created.row, ...prev]);
    setNewPos('');
    setNewAnggaran('');
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Rencana "${created.row.pos}" disimpan.`,
    });
  }

  function openEditModal(row: BudgetPlanRow) {
    setEditTarget(row);
    setEditTipe(row.tipe);
    setEditPos(row.pos);
    setEditAnggaran(String(resolveBudgetAmountRp(row)));
  }

  async function handleEditSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !editTarget || isSaving) return;

    const updated = createSimpleBudgetPlanItem({
      id: editTarget.id,
      tipe: editTipe,
      pos: editPos,
      anggaranRp: Number(editAnggaran || 0),
      keterangan: editTarget.keterangan,
      custom: true,
    });

    if (!updated.ok) {
      setFeedback({ ok: false, message: updated.message });
      return;
    }

    setIsSaving(true);
    await saveLocalBudgetPlan(updated.row);
    setRows((prev) =>
      prev.map((item) => (item.id === updated.row.id ? updated.row : item)),
    );
    setEditTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Rencana "${updated.row.pos}" diperbarui.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    await deleteLocalBudgetPlan(deleteTarget.id);
    const removedName = deleteTarget.pos;
    setRows((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Rencana "${removedName}" dihapus.`,
    });
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Rencana Keuangan' },
      ]}
      title="Rencana Keuangan"
      subtitle="Catat jenis rencana, nama rencana, dan nominal anggarannya secara ringkas."
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Ringkasan Rencana */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 tabular-nums">
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Anggaran Pengeluaran
          </p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-error)]">
            Rp {summary.totalAnggaranPengeluaranRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Target Pemasukan
          </p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-sukses)]">
            Rp {summary.totalTargetPemasukanRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Selisih Rencana
            </p>
            <p className="mt-1 text-xl font-semibold text-[var(--warna-aksen-emas)]">
              Rp {summary.selisihRencanaRp.toLocaleString('id-ID')}
            </p>
          </div>
          <Link
            to="/admin/keuangan"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
          >
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lihat Transaksi Keuangan</span>
          </Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {canWrite && (
          <Card className="p-5 lg:col-span-4 self-start space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <PlusCircle
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">Tambah Rencana</h2>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <Select
                label="Jenis"
                name="tipe"
                value={newTipe}
                onChange={(e) =>
                  setNewTipe(e.target.value as 'biaya' | 'target_omzet')
                }
                options={[
                  { value: 'biaya', label: 'Anggaran Pengeluaran' },
                  { value: 'target_omzet', label: 'Target Pemasukan' },
                ]}
              />

              <Input
                label="Nama Rencana"
                name="pos"
                required
                value={newPos}
                onChange={(e) => setNewPos(e.target.value)}
                placeholder="Contoh: Biaya Operasional & Legal"
              />

              <Input
                label="Anggaran (Rp)"
                name="anggaranRp"
                type="number"
                min={0}
                required
                value={newAnggaran}
                onChange={(e) => setNewAnggaran(e.target.value)}
                placeholder="0"
              />

              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="w-full"
              >
                Simpan Rencana
              </Button>
            </form>
          </Card>
        )}

        <Card
          className={
            canWrite
              ? 'p-5 lg:col-span-8 space-y-4'
              : 'p-5 lg:col-span-12 space-y-4'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--warna-border)] pb-3">
            <div className="flex items-center gap-2">
              <Calculator
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Daftar Rencana Keuangan ({visibleRows.length})
              </h2>
            </div>
            <div className="w-full sm:w-52">
              <Select
                label="Filter Jenis"
                value={filterTipe}
                onChange={(e) => setFilterTipe(e.target.value)}
                options={[
                  { value: 'semua', label: 'Semua Jenis' },
                  { value: 'biaya', label: 'Anggaran Pengeluaran' },
                  { value: 'target_omzet', label: 'Target Pemasukan' },
                ]}
              />
            </div>
          </div>

          {visibleRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--warna-teks-muted)]">
              Belum ada daftar rencana keuangan. Tambahkan rencana baru di panel formulir.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                    <th className="px-3 py-2.5 font-semibold">Jenis</th>
                    <th className="px-3 py-2.5 font-semibold">Nama Rencana</th>
                    <th className="px-3 py-2.5 font-semibold text-right">
                      Anggaran (Rp)
                    </th>
                    {canWrite && (
                      <th className="px-3 py-2.5 font-semibold text-right">
                        Aksi
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => {
                    const amount = resolveBudgetAmountRp(row);
                    const isPemasukan = row.tipe === 'target_omzet';
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-[var(--warna-border)] last:border-b-0"
                      >
                        <td className="px-3 py-3 whitespace-nowrap">
                          <Badge variant={isPemasukan ? 'success' : 'warning'}>
                            {isPemasukan
                              ? 'Target Pemasukan'
                              : 'Anggaran Pengeluaran'}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 font-semibold text-[var(--warna-teks-utama)]">
                          {row.pos}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-semibold whitespace-nowrap ${
                            isPemasukan
                              ? 'text-[var(--warna-sukses)]'
                              : 'text-[var(--warna-teks-utama)]'
                          }`}
                        >
                          Rp {amount.toLocaleString('id-ID')}
                        </td>
                        {canWrite && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(row)}
                                aria-label={`Ubah ${row.pos}`}
                                className="inline-flex items-center gap-1 rounded border border-[var(--warna-border)] px-2.5 py-1 text-xs font-medium text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Ubah</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                aria-label={`Hapus ${row.pos}`}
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

      {/* Modal Edit Rencana */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Ubah Rencana Keuangan"
        description="Perbarui jenis, nama rencana, atau nominal anggaran."
        size="sm"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Select
            label="Jenis"
            value={editTipe}
            onChange={(e) =>
              setEditTipe(e.target.value as 'biaya' | 'target_omzet')
            }
            options={[
              { value: 'biaya', label: 'Anggaran Pengeluaran' },
              { value: 'target_omzet', label: 'Target Pemasukan' },
            ]}
          />
          <Input
            label="Nama Rencana"
            required
            value={editPos}
            onChange={(e) => setEditPos(e.target.value)}
          />
          <Input
            label="Anggaran (Rp)"
            type="number"
            min={0}
            required
            value={editAnggaran}
            onChange={(e) => setEditAnggaran(e.target.value)}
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
        title="Konfirmasi Hapus Rencana"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus rencana "${deleteTarget.pos}"?`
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
            Ya, Hapus Rencana
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
