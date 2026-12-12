import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Pin, StickyNote, Trash2 } from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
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
import { listCatatanUmumForAdmin } from '@/services/blueprint-portal-store';
import {
  deleteLocalNote,
  loadOrSeedNotes,
  saveLocalNote,
  sortNotesPinnedFirst,
} from '@/services/local-portal-db';
import type {
  CatatanUmumKategori,
  CatatanUmumRecord,
  CatatanUmumStatus,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Catatan Umum Tim Internal');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'notes:read');
  const url = new URL(request.url);
  const kategori = url.searchParams.get('kategori') ?? 'semua';
  const q = url.searchParams.get('q') ?? '';
  const res = listCatatanUmumForAdmin(session, { kategori, q });
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canWrite: canPerformAdminAction(session.user, 'notes:write'),
  };
}

const KATEGORI_OPTIONS: { value: CatatanUmumKategori; label: string }[] = [
  { value: 'Rapat & Koordinasi', label: 'Rapat & Koordinasi' },
  { value: 'Keputusan Manajemen', label: 'Keputusan Manajemen' },
  { value: 'Operasional Lapangan', label: 'Operasional Lapangan' },
  { value: 'Tindak Lanjut Klien', label: 'Tindak Lanjut Klien' },
  { value: 'Umum', label: 'Umum' },
];

export default function AdminCatatanUmumPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items: initialSeed, canWrite } = loaderData;

  const [items, setItems] = useState<CatatanUmumRecord[]>(() =>
    sortNotesPinnedFirst(initialSeed),
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [editId, setEditId] = useState('');
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] =
    useState<CatatanUmumKategori>('Rapat & Koordinasi');
  const [isi, setIsi] = useState('');
  const [prioritas, setPrioritas] = useState<'normal' | 'penting'>('normal');
  const [disematkan, setDisematkan] = useState(false);
  const [status, setStatus] = useState<CatatanUmumStatus>('terbuka');

  const [filterKategori, setFilterKategori] = useState('semua');
  const [searchText, setSearchText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CatatanUmumRecord | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    loadOrSeedNotes(initialSeed).then((loaded) => {
      if (active) {
        setItems(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  function resetForm() {
    setEditId('');
    setJudul('');
    setKategori('Rapat & Koordinasi');
    setIsi('');
    setPrioritas('normal');
    setDisematkan(false);
    setStatus('terbuka');
  }

  function loadToEdit(note: CatatanUmumRecord) {
    setEditId(note.id);
    setJudul(note.judul);
    setKategori(note.kategori);
    setIsi(note.isi);
    setPrioritas(note.prioritas);
    setDisematkan(note.disematkan);
    setStatus(note.status);
  }

  async function handleSaveSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const cleanJudul = judul.trim();
    const cleanIsi = isi.trim();
    if (cleanJudul.length < 3 || cleanIsi.length < 3) {
      setFeedback({
        ok: false,
        message: 'Judul dan isi catatan wajib diisi minimal 3 karakter.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = editId ? items.find((n) => n.id === editId) : undefined;
    const record: CatatanUmumRecord = {
      id:
        existing?.id ||
        `note_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`,
      judul: cleanJudul,
      kategori,
      isi: cleanIsi,
      prioritas,
      disematkan,
      status,
      ditulisOlehUserId: existing?.ditulisOlehUserId ?? user.id,
      ditulisOlehNama: existing?.ditulisOlehNama ?? user.nama,
      createdAtIso: existing?.createdAtIso ?? nowIso,
      updatedAtIso: nowIso,
    };

    setIsSaving(true);
    await saveLocalNote(record);
    setItems((prev) => {
      const next = existing
        ? prev.map((x) => (x.id === record.id ? record : x))
        : [record, ...prev];
      return sortNotesPinnedFirst(next);
    });
    resetForm();
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Catatan "${record.judul}" disimpan.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    await deleteLocalNote(deleteTarget.id);
    const removedTitle = deleteTarget.judul;
    setItems((prev) => prev.filter((n) => n.id !== deleteTarget.id));
    if (editId === deleteTarget.id) {
      resetForm();
    }
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Catatan "${removedTitle}" dihapus.`,
    });
  }

  const visibleItems = items.filter((item) => {
    if (filterKategori !== 'semua' && item.kategori !== filterKategori)
      return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      return (
        item.judul.toLowerCase().includes(q) ||
        item.isi.toLowerCase().includes(q) ||
        item.ditulisOlehNama.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Catatan Umum' },
      ]}
      title="Catatan Umum & Notulensi Tim Internal"
      subtitle="Simpan ringkasan rapat, keputusan manajemen, catatan operasional lapangan, dan pengingat tindak lanjut tim."
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {canWrite && (
          <Card className="p-5 lg:col-span-5 self-start space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-3">
              <div className="flex items-center gap-2">
                <StickyNote
                  className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold">
                  {editId ? 'Ubah Catatan Umum' : 'Tulis Catatan Baru'}
                </h2>
              </div>
              {editId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-[var(--warna-teks-muted)] hover:underline cursor-pointer"
                >
                  Batal Ubah
                </button>
              )}
            </div>

            <form onSubmit={handleSaveSubmit} className="space-y-3.5">
              <Input
                label="Judul Catatan"
                name="judul"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Hasil Koordinasi Reaktivasi Rekening & e-Faktur"
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Kategori"
                  name="kategori"
                  value={kategori}
                  onChange={(e) =>
                    setKategori(e.target.value as CatatanUmumKategori)
                  }
                  options={KATEGORI_OPTIONS}
                />
                <Select
                  label="Prioritas"
                  name="prioritas"
                  value={prioritas}
                  onChange={(e) =>
                    setPrioritas(e.target.value as 'normal' | 'penting')
                  }
                  options={[
                    { value: 'normal', label: 'Normal' },
                    { value: 'penting', label: 'Penting / Mendesak' },
                  ]}
                />
              </div>

              <Textarea
                label="Isi Catatan"
                name="isi"
                required
                rows={5}
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                placeholder="Tuliskan poin pembahasan, keputusan, atau hal yang perlu diingat bersama..."
              />

              <Select
                label="Status Tindak Lanjut"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CatatanUmumStatus)}
                options={[
                  { value: 'terbuka', label: 'Terbuka / Aktif' },
                  { value: 'selesai', label: 'Selesai Ditindaklanjuti' },
                  { value: 'arsip', label: 'Diarsipkan' },
                ]}
              />

              <Checkbox
                name="disematkan"
                checked={disematkan}
                onChange={(e) => setDisematkan(e.target.checked)}
                label="Sematkan di bagian atas daftar & ringkasan Dashboard"
              />

              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="w-full"
              >
                {editId ? 'Simpan Perubahan' : 'Simpan Catatan'}
              </Button>
            </form>
          </Card>
        )}

        <div
          className={
            canWrite ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'
          }
        >
          <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Cari Catatan"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Judul, isi, atau penulis..."
            />
            <Select
              label="Filter Kategori"
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              options={[
                { value: 'semua', label: 'Semua Kategori' },
                ...KATEGORI_OPTIONS,
              ]}
            />
          </Card>

          {visibleItems.length === 0 ? (
            <Card className="p-8 text-center text-xs text-[var(--warna-teks-muted)]">
              Belum ada catatan umum yang tersimpan. Gunakan formulir di samping untuk mencatat poin rapat atau keputusan operasional tim.
            </Card>
          ) : (
            <div className="space-y-3">
              {visibleItems.map((note) => (
                <Card key={note.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {note.disematkan && (
                          <Badge variant="accent">
                            <Pin className="h-3 w-3" aria-hidden="true" />
                            <span>Disematkan</span>
                          </Badge>
                        )}
                        <span className="font-semibold text-[var(--warna-aksen-emas)]">
                          {note.kategori}
                        </span>
                        {note.prioritas === 'penting' && (
                          <Badge variant="warning">Penting</Badge>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                        {note.judul}
                      </h3>
                    </div>

                    <Badge
                      variant={
                        note.status === 'selesai'
                          ? 'success'
                          : note.status === 'arsip'
                            ? 'default'
                            : 'accent'
                      }
                    >
                      {note.status === 'terbuka'
                        ? 'Aktif'
                        : note.status === 'selesai'
                          ? 'Selesai'
                          : 'Arsip'}
                    </Badge>
                  </div>

                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                    {note.isi}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--warna-border)] pt-2.5 text-xs text-[var(--warna-teks-muted)]">
                    <span>
                      Ditulis oleh{' '}
                      <strong className="text-[var(--warna-teks-utama)]">
                        {note.ditulisOlehNama}
                      </strong>{' '}
                      · {new Date(note.updatedAtIso).toLocaleString('id-ID')}
                    </span>

                    {canWrite && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => loadToEdit(note)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(note)}
                          className="inline-flex items-center gap-1 font-medium text-[var(--warna-error)] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Catatan"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus catatan "${deleteTarget.judul}"?`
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
            Ya, Hapus Catatan
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
