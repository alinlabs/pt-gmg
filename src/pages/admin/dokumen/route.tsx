import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Download,
  FileText,
  FolderArchive,
  Pencil,
  Trash2,
  UploadCloud,
} from 'lucide-react';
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
import { listDokumenFilingForAdmin } from '@/services/blueprint-portal-store';
import {
  deleteLocalFilingDoc,
  getLocalFilingBinaryRecord,
  loadOrSeedFilingDocs,
  saveLocalFilingDoc,
  sortDocsLatestFirst,
} from '@/services/local-portal-db';
import type {
  BlueprintDivisiId,
  DokumenFilingKategori,
  DokumenFilingRecord,
  DokumenFilingStatus,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Berkas & Dokumen Filing Internal');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'filing:read');
  const res = listDokumenFilingForAdmin(session);
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canWrite: canPerformAdminAction(session.user, 'filing:write'),
  };
}

const RAK_OPTIONS: { value: DokumenFilingKategori; label: string }[] = [
  { value: 'Legalitas & Akta', label: 'Legalitas & Akta' },
  { value: 'Pajak & PKP', label: 'Pajak & PKP' },
  { value: 'Keuangan & Bank', label: 'Keuangan & Bank' },
  { value: 'Kontrak, PO & Invoice', label: 'Kontrak, PO & Invoice' },
  { value: 'Operasional & SOP', label: 'Operasional & SOP' },
  { value: 'Umum', label: 'Umum' },
];

export default function AdminDokumenFilingPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items: initialSeed, canWrite } = loaderData;

  const [items, setItems] = useState<DokumenFilingRecord[]>(() =>
    sortDocsLatestFirst(initialSeed),
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [judul, setJudul] = useState('');
  const [kategoriRak, setKategoriRak] =
    useState<DokumenFilingKategori>('Legalitas & Akta');
  const [nomorDokumen, setNomorDokumen] = useState('');
  const [tanggalDokumen, setTanggalDokumen] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [divisi, setDivisi] = useState<BlueprintDivisiId | 'korporat'>(
    'korporat',
  );
  const [statusFiling, setStatusFiling] =
    useState<DokumenFilingStatus>('aktif');
  const [ringkasan, setRingkasan] = useState('');

  const [filterRak, setFilterRak] = useState('semua');
  const [searchText, setSearchText] = useState('');

  // Modal edit metadata berkas
  const [editTarget, setEditTarget] = useState<DokumenFilingRecord | null>(
    null,
  );
  const [editJudul, setEditJudul] = useState('');
  const [editRak, setEditRak] =
    useState<DokumenFilingKategori>('Legalitas & Akta');
  const [editNomor, setEditNomor] = useState('');
  const [editTanggal, setEditTanggal] = useState('');
  const [editStatus, setEditStatus] = useState<DokumenFilingStatus>('aktif');
  const [editRingkasan, setEditRingkasan] = useState('');

  // Modal hapus berkas
  const [deleteTarget, setDeleteTarget] = useState<DokumenFilingRecord | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    loadOrSeedFilingDocs(initialSeed).then((loaded) => {
      if (active) {
        setItems(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const cleanJudul = judul.trim();
    if (cleanJudul.length < 3) {
      setFeedback({
        ok: false,
        message: 'Judul berkas wajib diisi minimal 3 karakter.',
      });
      return;
    }

    const file = fileInputRef.current?.files?.[0];
    let binaryPayload:
      | { fileName: string; mimeType: string; buffer: ArrayBuffer }
      | undefined;
    let mediaId: string | undefined;

    if (file && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        setFeedback({
          ok: false,
          message: 'Ukuran berkas maksimal 10 MB untuk penyimpanan lokal.',
        });
        return;
      }
      const buffer = await file.arrayBuffer();
      mediaId = `doc_bin_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;
      binaryPayload = {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        buffer,
      };
    }

    const nowIso = new Date().toISOString();
    const doc: DokumenFilingRecord = {
      id: `doc_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`,
      judul: cleanJudul,
      kategoriRak,
      nomorDokumen: nomorDokumen.trim() || '-',
      tanggalDokumen: tanggalDokumen.trim() || nowIso.slice(0, 10),
      divisi,
      ringkasan: ringkasan.trim(),
      statusFiling,
      mediaId: mediaId ?? null,
      namaFile: file?.name ?? null,
      ukuranByte: file ? file.size : null,
      mimeType: file ? file.type || 'application/octet-stream' : null,
      urlBerkas: null,
      diarsipOlehNama: user.nama,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    setIsSaving(true);
    await saveLocalFilingDoc(doc, binaryPayload);
    setItems((prev) => sortDocsLatestFirst([doc, ...prev]));
    setJudul('');
    setNomorDokumen('');
    setRingkasan('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Berkas "${doc.judul}" diarsipkan di rak ${doc.kategoriRak}.`,
    });
  }

  function openEditModal(doc: DokumenFilingRecord) {
    setEditTarget(doc);
    setEditJudul(doc.judul);
    setEditRak(doc.kategoriRak);
    setEditNomor(doc.nomorDokumen);
    setEditTanggal(doc.tanggalDokumen);
    setEditStatus(doc.statusFiling);
    setEditRingkasan(doc.ringkasan);
  }

  async function handleEditSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !editTarget || isSaving) return;

    const cleanJudul = editJudul.trim();
    if (cleanJudul.length < 3) {
      setFeedback({
        ok: false,
        message: 'Judul berkas wajib diisi minimal 3 karakter.',
      });
      return;
    }

    const updated: DokumenFilingRecord = {
      ...editTarget,
      judul: cleanJudul,
      kategoriRak: editRak,
      nomorDokumen: editNomor.trim() || '-',
      tanggalDokumen: editTanggal.trim() || editTarget.tanggalDokumen,
      statusFiling: editStatus,
      ringkasan: editRingkasan.trim(),
      updatedAtIso: new Date().toISOString(),
    };

    setIsSaving(true);
    await saveLocalFilingDoc(updated);
    setItems((prev) =>
      sortDocsLatestFirst(prev.map((x) => (x.id === updated.id ? updated : x))),
    );
    setEditTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Berkas "${updated.judul}" diperbarui.`,
    });
  }

  async function handleDownloadOrOpenFile(doc: DokumenFilingRecord) {
    if (doc.mediaId) {
      const bin = await getLocalFilingBinaryRecord(doc.mediaId);
      if (bin) {
        const blob = new Blob([bin.buffer], { type: bin.mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = bin.fileName || doc.namaFile || 'berkas';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
    }
    if (doc.urlBerkas) {
      const anchor = document.createElement('a');
      anchor.href = doc.urlBerkas;
      anchor.download = doc.namaFile || 'berkas';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return;
    }
    setFeedback({
      ok: false,
      message: `Lampiran berkas "${doc.judul}" belum tersedia.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);
    await deleteLocalFilingDoc(deleteTarget);
    const removedTitle = deleteTarget.judul;
    setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Berkas "${removedTitle}" dihapus dari daftar filing.`,
    });
  }

  const filtered = items.filter((doc) => {
    if (filterRak !== 'semua' && doc.kategoriRak !== filterRak) return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      return (
        doc.judul.toLowerCase().includes(q) ||
        doc.nomorDokumen.toLowerCase().includes(q) ||
        doc.ringkasan.toLowerCase().includes(q) ||
        (doc.namaFile ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Berkas & Dokumen' },
      ]}
      title="Berkas & Dokumen Filing Internal"
      subtitle="Arsipkan dokumen legalitas, pajak, perbankan, kontrak, PO, dan SOP perusahaan dengan pengelompokan rak yang rapi."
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
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <UploadCloud
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Arsipkan Berkas / Dokumen Baru
              </h2>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <Input
                label="Nama / Judul Dokumen"
                name="judul"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: SK Kemenkumham & Akta Perubahan"
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Rak / Folder"
                  name="kategoriRak"
                  value={kategoriRak}
                  onChange={(e) =>
                    setKategoriRak(e.target.value as DokumenFilingKategori)
                  }
                  options={RAK_OPTIONS}
                />
                <Select
                  label="Unit / Divisi"
                  name="divisi"
                  value={divisi}
                  onChange={(e) =>
                    setDivisi(e.target.value as BlueprintDivisiId | 'korporat')
                  }
                  options={[
                    { value: 'korporat', label: 'Korporat PT GMG' },
                    { value: 'gmg_technology', label: 'GMG Technology' },
                    { value: 'ruangkarya', label: 'RuangKarya by GMG' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Nomor Dokumen"
                  name="nomorDokumen"
                  value={nomorDokumen}
                  onChange={(e) => setNomorDokumen(e.target.value)}
                  placeholder="AHU / No. PO / INV"
                />
                <Input
                  label="Tanggal Dokumen"
                  name="tanggalDokumen"
                  type="date"
                  value={tanggalDokumen}
                  onChange={(e) => setTanggalDokumen(e.target.value)}
                />
              </div>

              <Select
                label="Status Filing"
                name="statusFiling"
                value={statusFiling}
                onChange={(e) =>
                  setStatusFiling(e.target.value as DokumenFilingStatus)
                }
                options={[
                  { value: 'aktif', label: 'Aktif Digunakan' },
                  { value: 'verifikasi', label: 'Perlu Verifikasi' },
                  { value: 'arsip', label: 'Arsip Lama' },
                ]}
              />

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--warna-teks-sekunder)]">
                  Unggah Berkas (Opsional · Maks 10 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.csv,.txt"
                  className="block w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-2 text-xs text-[var(--warna-teks-sekunder)] file:mr-3 file:rounded file:border-0 file:bg-[var(--warna-permukaan-sekunder)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--warna-teks-utama)]"
                />
              </div>

              <Textarea
                label="Keterangan / Lokasi Penyimpanan"
                name="ringkasan"
                rows={3}
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                placeholder="Ringkasan isi berkas atau lokasi fisik map/binder..."
              />

              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="w-full"
              >
                Simpan ke Filing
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
              label="Cari Berkas"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Judul, nomor dokumen, atau nama file..."
            />
            <Select
              label="Filter Rak / Folder"
              value={filterRak}
              onChange={(e) => setFilterRak(e.target.value)}
              options={[
                { value: 'semua', label: 'Semua Rak Dokumen' },
                ...RAK_OPTIONS,
              ]}
            />
          </Card>

          {filtered.length === 0 ? (
            <Card className="p-8 text-center text-xs text-[var(--warna-teks-muted)]">
              Belum ada berkas yang diarsipkan di rak ini. Unggah atau daftarkan dokumen penting di sebelah kiri.
            </Card>
          ) : (
            <div className="space-y-3">
              {filtered.map((doc) => (
                <Card key={doc.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)]">
                          <FolderArchive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{doc.kategoriRak}</span>
                        </span>
                        <span className="text-[var(--warna-teks-muted)]">·</span>
                        <span className="tabular-nums text-[var(--warna-teks-muted)]">
                          No. {doc.nomorDokumen}
                        </span>
                        <span className="text-[var(--warna-teks-muted)]">·</span>
                        <span className="tabular-nums text-[var(--warna-teks-muted)]">
                          {doc.tanggalDokumen}
                        </span>
                      </div>
                      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--warna-teks-utama)]">
                        <FileText
                          className="h-4 w-4 text-[var(--warna-aksen-emas)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{doc.judul}</span>
                      </h3>
                    </div>

                    <Badge
                      variant={
                        doc.statusFiling === 'aktif'
                          ? 'success'
                          : doc.statusFiling === 'verifikasi'
                            ? 'warning'
                            : 'default'
                      }
                    >
                      {doc.statusFiling === 'aktif'
                        ? 'Aktif'
                        : doc.statusFiling === 'verifikasi'
                          ? 'Perlu Verifikasi'
                          : 'Arsip'}
                    </Badge>
                  </div>

                  {doc.ringkasan && (
                    <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {doc.ringkasan}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--warna-border)] pt-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-[var(--warna-teks-muted)]">
                      <span>Diarsipkan: {doc.diarsipOlehNama}</span>
                      {(doc.mediaId || doc.urlBerkas) && (
                        <button
                          type="button"
                          onClick={() => handleDownloadOrOpenFile(doc)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unduh ({doc.namaFile ?? 'Lampiran'})</span>
                        </button>
                      )}
                    </div>

                    {canWrite && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(doc)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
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

      {/* Modal Edit Berkas */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Ubah Informasi Berkas"
        size="md"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Input
            label="Nama / Judul Dokumen"
            required
            value={editJudul}
            onChange={(e) => setEditJudul(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Rak / Folder"
              value={editRak}
              onChange={(e) =>
                setEditRak(e.target.value as DokumenFilingKategori)
              }
              options={RAK_OPTIONS}
            />
            <Select
              label="Status Filing"
              value={editStatus}
              onChange={(e) =>
                setEditStatus(e.target.value as DokumenFilingStatus)
              }
              options={[
                { value: 'aktif', label: 'Aktif Digunakan' },
                { value: 'verifikasi', label: 'Perlu Verifikasi' },
                { value: 'arsip', label: 'Arsip Lama' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Nomor Dokumen"
              value={editNomor}
              onChange={(e) => setEditNomor(e.target.value)}
            />
            <Input
              label="Tanggal Dokumen"
              type="date"
              value={editTanggal}
              onChange={(e) => setEditTanggal(e.target.value)}
            />
          </div>
          <Textarea
            label="Keterangan / Lokasi Penyimpanan"
            rows={3}
            value={editRingkasan}
            onChange={(e) => setEditRingkasan(e.target.value)}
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
        title="Konfirmasi Hapus Berkas"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus berkas "${deleteTarget.judul}" dari daftar filing?`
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
            Ya, Hapus Berkas
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
