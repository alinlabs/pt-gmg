import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Pencil, PlusCircle, Target, Trash2 } from 'lucide-react';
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
  Textarea,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { listMilestonesForAdmin } from '@/services/blueprint-portal-store';
import {
  computeMilestoneSummary,
  deleteLocalMilestone,
  loadOrSeedMilestones,
  saveLocalMilestone,
} from '@/services/local-portal-db';
import type {
  MilestoneChecklistItem,
  MilestoneFase,
  MilestoneStatus,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Target Pencapaian & Milestone Checklist');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'operations:read');
  const res = listMilestonesForAdmin(session);
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canWrite: canPerformAdminAction(session.user, 'operations:write'),
  };
}

const FASE_OPTIONS: { value: MilestoneFase; label: string }[] = [
  { value: 'Legalitas & Pajak', label: 'Legalitas & Pajak' },
  { value: 'Operasional & Infrastruktur', label: 'Operasional & Infrastruktur' },
  { value: 'Komersial & 90 Hari', label: 'Komersial & 90 Hari' },
  { value: 'Target Internal', label: 'Target Internal' },
];

export default function AdminMilestonePage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items: initialSeed, canWrite } = loaderData;

  const [items, setItems] = useState<MilestoneChecklistItem[]>(initialSeed);
  const [filterFase, setFilterFase] = useState<string>('semua');
  const [filterStatus, setFilterStatus] = useState<string>('semua');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form tambah milestone
  const [fase, setFase] = useState<MilestoneFase>('Target Internal');
  const [judul, setJudul] = useState('');
  const [pic, setPic] = useState('');
  const [targetWaktu, setTargetWaktu] = useState('');
  const [deskripsi, setDeskripsi] = useState('');

  // Modal edit detail milestone
  const [editTarget, setEditTarget] = useState<MilestoneChecklistItem | null>(
    null,
  );
  const [editFase, setEditFase] = useState<MilestoneFase>('Target Internal');
  const [editJudul, setEditJudul] = useState('');
  const [editPic, setEditPic] = useState('');
  const [editTargetWaktu, setEditTargetWaktu] = useState('');
  const [editDeskripsi, setEditDeskripsi] = useState('');

  // Modal hapus milestone
  const [deleteTarget, setDeleteTarget] =
    useState<MilestoneChecklistItem | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedMilestones(initialSeed).then((loaded) => {
      if (active) {
        setItems(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const summary = useMemo(() => computeMilestoneSummary(items), [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filterFase !== 'semua' && item.fase !== filterFase) return false;
      if (filterStatus !== 'semua' && item.status !== filterStatus) return false;
      return true;
    });
  }, [items, filterFase, filterStatus]);

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const cleanJudul = judul.trim();
    if (cleanJudul.length < 3) {
      setFeedback({
        ok: false,
        message: 'Judul milestone wajib diisi minimal 3 karakter.',
      });
      return;
    }

    const newItem: MilestoneChecklistItem = {
      id: `ms_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`,
      fase,
      judul: cleanJudul,
      deskripsi: deskripsi.trim() || 'Target internal tim.',
      pic: pic.trim() || user.nama,
      targetWaktu: targetWaktu.trim() || 'Target Berjalan',
      status: 'belum',
      progresPersen: 0,
      buktiPencapaian: '',
      updatedAtIso: new Date().toISOString(),
      updatedByNama: user.nama,
      custom: true,
    };

    setIsSaving(true);
    await saveLocalMilestone(newItem);
    setItems((prev) => [...prev, newItem]);
    setJudul('');
    setPic('');
    setTargetWaktu('');
    setDeskripsi('');
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Target milestone "${newItem.judul}" disimpan.`,
    });
  }

  async function handleQuickProgressSave(
    event: FormEvent<HTMLFormElement>,
    item: MilestoneChecklistItem,
  ) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const formData = new FormData(event.currentTarget);
    const nextStatus = String(
      formData.get('status') ?? item.status,
    ) as MilestoneStatus;
    let nextProgres = Math.max(
      0,
      Math.min(100, Math.round(Number(formData.get('progresPersen') ?? 0))),
    );
    if (nextStatus === 'tercapai') nextProgres = 100;
    if (nextStatus === 'belum') nextProgres = 0;
    const nextBukti = String(formData.get('buktiPencapaian') ?? '').trim();

    const updated: MilestoneChecklistItem = {
      ...item,
      status: nextStatus,
      progresPersen: nextProgres,
      buktiPencapaian: nextBukti,
      updatedAtIso: new Date().toISOString(),
      updatedByNama: user.nama,
    };

    setIsSaving(true);
    await saveLocalMilestone(updated);
    setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Milestone "${updated.judul}" diperbarui (${updated.progresPersen}%).`,
    });
  }

  function openEditModal(item: MilestoneChecklistItem) {
    setEditTarget(item);
    setEditFase(item.fase);
    setEditJudul(item.judul);
    setEditPic(item.pic);
    setEditTargetWaktu(item.targetWaktu);
    setEditDeskripsi(item.deskripsi);
  }

  async function handleEditDetailSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !editTarget || isSaving) return;

    const cleanJudul = editJudul.trim();
    if (cleanJudul.length < 3) {
      setFeedback({
        ok: false,
        message: 'Judul milestone minimal 3 karakter.',
      });
      return;
    }

    const updated: MilestoneChecklistItem = {
      ...editTarget,
      fase: editFase,
      judul: cleanJudul,
      pic: editPic.trim() || editTarget.pic,
      targetWaktu: editTargetWaktu.trim() || editTarget.targetWaktu,
      deskripsi: editDeskripsi.trim() || editTarget.deskripsi,
      updatedAtIso: new Date().toISOString(),
      updatedByNama: user.nama,
    };

    setIsSaving(true);
    await saveLocalMilestone(updated);
    setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    setEditTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Detail milestone "${updated.judul}" diperbarui.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    await deleteLocalMilestone(deleteTarget.id);
    const removedJudul = deleteTarget.judul;
    setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Milestone "${removedJudul}" dihapus.`,
    });
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Target & Milestone' },
      ]}
      title="Target Pencapaian & Milestone Checklist"
      subtitle="Pantau dan tandai setiap target penting perusahaan dari legalitas, kesiapan operasional, hingga pencapaian komersial tim internal."
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Ringkasan Progres Pencapaian */}
      <Card className="p-5 bg-[var(--warna-permukaan-sekunder)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Target
              className="h-5 w-5 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                Capaian Keseluruhan
              </p>
              <p className="tabular-nums text-lg font-semibold text-[var(--warna-teks-utama)]">
                {summary.tercapai} / {summary.total} Target Tercapai (
                {summary.rataRataPersen}%)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs tabular-nums">
            <span className="rounded border border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] px-2.5 py-1 font-semibold text-[var(--warna-sukses)]">
              Tercapai: {summary.tercapai}
            </span>
            <span className="rounded border border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] px-2.5 py-1 font-semibold text-[var(--warna-peringatan)]">
              Berjalan: {summary.proses}
            </span>
            <span className="rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2.5 py-1 font-semibold text-[var(--warna-teks-sekunder)]">
              Belum Mulai: {summary.belum}
            </span>
          </div>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--warna-latar)]">
          <div
            className="h-full rounded-full bg-[var(--warna-aksen-emas-bg)] transition-all duration-300"
            style={{ width: `${summary.rataRataPersen}%` }}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Tambah Milestone */}
        {canWrite && (
          <Card className="p-5 lg:col-span-4 space-y-4 self-start">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <PlusCircle
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">Tambah Target Milestone</h2>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <Select
                label="Fase / Kategori"
                name="fase"
                value={fase}
                onChange={(e) => setFase(e.target.value as MilestoneFase)}
                options={FASE_OPTIONS}
              />
              <Input
                label="Judul Target / Milestone"
                name="judul"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Aktivasi email domain perusahaan"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="PIC"
                  name="pic"
                  required
                  value={pic}
                  onChange={(e) => setPic(e.target.value)}
                  placeholder="Tim IT / Direktur"
                />
                <Input
                  label="Target Waktu"
                  name="targetWaktu"
                  required
                  value={targetWaktu}
                  onChange={(e) => setTargetWaktu(e.target.value)}
                  placeholder="Minggu 3 / Jan 2027"
                />
              </div>
              <Textarea
                label="Deskripsi Kriteria Selesai"
                name="deskripsi"
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Ukuran keberhasilan yang harus dipenuhi agar berstatus tercapai."
              />
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="w-full"
              >
                Tambah Milestone
              </Button>
            </form>
          </Card>
        )}

        {/* Daftar Checklist */}
        <div
          className={
            canWrite ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'
          }
        >
          <Card className="p-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <Select
                label="Filter Fase"
                value={filterFase}
                onChange={(e) => setFilterFase(e.target.value)}
                options={[
                  { value: 'semua', label: 'Semua Fase' },
                  ...FASE_OPTIONS,
                ]}
              />
            </div>
            <div className="w-full sm:w-48">
              <Select
                label="Filter Status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                options={[
                  { value: 'semua', label: 'Semua Status' },
                  { value: 'tercapai', label: 'Tercapai' },
                  { value: 'proses', label: 'Sedang Berjalan' },
                  { value: 'belum', label: 'Belum Mulai' },
                ]}
              />
            </div>
          </Card>

          <div className="space-y-4">
            {filtered.map((item) => (
              <Card key={item.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--warna-aksen-emas)]">
                        {item.fase}
                      </span>
                      <span className="text-[var(--warna-teks-muted)]">·</span>
                      <span className="text-[var(--warna-teks-muted)]">
                        Target: {item.targetWaktu}
                      </span>
                      <span className="text-[var(--warna-teks-muted)]">·</span>
                      <span className="text-[var(--warna-teks-muted)]">
                        PIC: {item.pic}
                      </span>
                    </div>
                    <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--warna-teks-utama)]">
                      {item.status === 'tercapai' && (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--warna-sukses)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{item.judul}</span>
                    </h3>
                    <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {item.deskripsi}
                    </p>
                  </div>

                  <Badge
                    variant={
                      item.status === 'tercapai'
                        ? 'success'
                        : item.status === 'proses'
                          ? 'warning'
                          : 'default'
                    }
                    size="md"
                    className="tabular-nums shrink-0"
                  >
                    {item.status === 'tercapai'
                      ? 'Tercapai · 100%'
                      : item.status === 'proses'
                        ? `Berjalan · ${item.progresPersen}%`
                        : 'Belum Mulai · 0%'}
                  </Badge>
                </div>

                {canWrite ? (
                  <form
                    key={`${item.id}-${item.updatedAtIso}`}
                    onSubmit={(e) => handleQuickProgressSave(e, item)}
                    className="grid grid-cols-1 gap-3 border-t border-[var(--warna-border)] pt-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                        Status
                      </label>
                      <select
                        name="status"
                        defaultValue={item.status}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 text-xs text-[var(--warna-teks-utama)]"
                      >
                        <option value="belum">Belum Mulai</option>
                        <option value="proses">Sedang Berjalan</option>
                        <option value="tercapai">Tercapai</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                        Progres (%)
                      </label>
                      <input
                        name="progresPersen"
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={item.progresPersen}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 text-xs tabular-nums text-[var(--warna-teks-utama)]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                        Bukti / Catatan Pencapaian
                      </label>
                      <input
                        name="buktiPencapaian"
                        type="text"
                        defaultValue={item.buktiPencapaian}
                        placeholder="No. dokumen / keterangan capaian"
                        className="mt-1 h-9 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 text-xs text-[var(--warna-teks-utama)]"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        isLoading={isSaving}
                      >
                        Simpan
                      </Button>
                    </div>
                  </form>
                ) : (
                  item.buktiPencapaian && (
                    <p className="border-t border-[var(--warna-border)] pt-2 text-xs text-[var(--warna-teks-sekunder)]">
                      Bukti: {item.buktiPencapaian}
                    </p>
                  )
                )}

                {canWrite && (
                  <div className="flex flex-wrap justify-end gap-4 border-t border-[var(--warna-border)]/60 pt-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah Detail</span>
                    </button>
                    {item.custom && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--warna-error)] hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus Milestone</span>
                      </button>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Modal Edit Detail Milestone */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Ubah Detail Milestone"
        size="md"
      >
        <form onSubmit={handleEditDetailSubmit} className="space-y-4">
          <Select
            label="Fase / Kategori"
            value={editFase}
            onChange={(e) => setEditFase(e.target.value as MilestoneFase)}
            options={FASE_OPTIONS}
          />
          <Input
            label="Judul Target / Milestone"
            required
            value={editJudul}
            onChange={(e) => setEditJudul(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="PIC"
              required
              value={editPic}
              onChange={(e) => setEditPic(e.target.value)}
            />
            <Input
              label="Target Waktu"
              required
              value={editTargetWaktu}
              onChange={(e) => setEditTargetWaktu(e.target.value)}
            />
          </div>
          <Textarea
            label="Deskripsi Kriteria Selesai"
            rows={3}
            value={editDeskripsi}
            onChange={(e) => setEditDeskripsi(e.target.value)}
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

      {/* Modal Hapus Milestone */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Milestone"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus milestone "${deleteTarget.judul}"?`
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
            Ya, Hapus Milestone
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
