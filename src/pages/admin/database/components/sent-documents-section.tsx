import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from '@/components';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import { normalizeUploadMimeType } from '@/lib/utilitas/upload-mime';
import {
  deleteLocalNoteImageBinary,
  getLocalNoteImageBinary,
} from '@/services/local-portal-db';
import type {
  SentDocumentKategori,
  SentDocumentRecord,
} from '@/types/blueprint';
import {
  MAX_SENT_FILE_BYTES,
  SENT_DOCUMENT_CATEGORIES,
  createSentDocumentRecord,
  formatDocumentByteSize,
  sortSentDocumentsLatestFirst,
} from '../lib/database-detail-helpers';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface SentDocumentsSectionProps {
  title?: string;
  subtitle?: string;
  documents: readonly SentDocumentRecord[];
  canWrite: boolean;
  currentUserName: string;
  onAddDocument: (record: SentDocumentRecord) => Promise<void>;
  onDeleteDocument: (record: SentDocumentRecord) => Promise<void>;
}

export function SentDocumentsSection({
  title = 'Berkas yang Pernah Dikirim',
  subtitle = 'Arsip dokumen seperti penawaran, kontrak, PO, invoice, atau katalog yang dikirimkan.',
  documents,
  canWrite,
  currentUserName,
  onAddDocument,
  onDeleteDocument,
}: SentDocumentsSectionProps) {
  const sortedDocs = sortSentDocumentsLatestFirst(documents);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [namaBerkas, setNamaBerkas] = useState('');
  const [kategoriDokumen, setKategoriDokumen] =
    useState<SentDocumentKategori>('Penawaran');
  const [tanggalKirim, setTanggalKirim] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [tautanEksternal, setTautanEksternal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setNamaBerkas('');
    setKategoriDokumen('Penawaran');
    setTanggalKirim(new Date().toISOString().slice(0, 10));
    setTautanEksternal('');
    setCatatan('');
    setPickedFile(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setPickedFile(null);
      return;
    }
    if (file.size > MAX_SENT_FILE_BYTES) {
      setErrorMsg('Ukuran berkas maksimal 15 MB.');
      event.target.value = '';
      setPickedFile(null);
      return;
    }
    setErrorMsg(null);
    setPickedFile(file);
    if (!namaBerkas.trim()) {
      setNamaBerkas(file.name.replace(/\.[^/.]+$/, ''));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || saving) return;

    if (!pickedFile && !tautanEksternal.trim()) {
      setErrorMsg(
        'Pilih berkas untuk diunggah ke Google Drive atau cantumkan tautan dokumen (URL).',
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    let resolvedUrl = tautanEksternal.trim();
    let fileName: string | undefined;
    let mimeType: string | undefined;
    let sizeBytes: number | undefined;

    if (pickedFile) {
      try {
        const buffer = await pickedFile.arrayBuffer();
        const normalizedMime = normalizeUploadMimeType(
          pickedFile.type,
          pickedFile.name,
        );
        const uploadRes = await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'upload',
            title: namaBerkas.trim() || pickedFile.name,
            fileName: pickedFile.name,
            mimeType: normalizedMime,
            category: 'Dokumen Klien & Mitra',
            contentBase64: arrayBufferToBase64(buffer),
          }),
        });
        const uploadData = (await uploadRes.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          pesan?: string;
          file?: { fileId?: string; url?: string | null };
        } | null;

        if (!uploadRes.ok || !uploadData?.ok || !uploadData.file?.fileId) {
          setSaving(false);
          setErrorMsg(
            uploadData?.message ||
              uploadData?.pesan ||
              `Gagal mengunggah "${pickedFile.name}" ke Google Drive (HTTP ${uploadRes.status}).`,
          );
          return;
        }
        resolvedUrl =
          uploadData.file.url ||
          `https://drive.google.com/file/d/${uploadData.file.fileId}/view`;
        fileName = pickedFile.name;
        mimeType = normalizedMime;
        sizeBytes = pickedFile.size;
      } catch {
        setSaving(false);
        setErrorMsg(
          'Gagal menghubungi server saat mengunggah berkas ke Google Drive.',
        );
        return;
      }
    }

    const res = createSentDocumentRecord({
      namaBerkas,
      kategoriDokumen,
      tanggalKirim,
      catatan,
      tautanEksternal: resolvedUrl,
      fileName,
      mimeType,
      sizeBytes,
      dikirimOlehNama: currentUserName,
    });

    if (!res.ok) {
      setSaving(false);
      setErrorMsg(res.message);
      return;
    }

    try {
      await onAddDocument(res.record);
      setSaving(false);
      resetForm();
      setFormOpen(false);
    } catch (err) {
      setSaving(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan catatan berkas terkirim ke SQL D1.',
      );
    }
  }

  async function handleDownload(doc: SentDocumentRecord) {
    if (!doc.mediaId) return;
    const record = await getLocalNoteImageBinary(doc.mediaId);
    if (!record) return;
    const blob = new Blob([record.buffer], {
      type: record.mimeType || 'application/octet-stream',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = record.fileName || doc.fileName || `${doc.namaBerkas}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleRemove(doc: SentDocumentRecord) {
    if (!canWrite) return;
    if (doc.mediaId) {
      await deleteLocalNoteImageBinary(doc.mediaId);
    }
    await onDeleteDocument(doc);
  }

  return (
    <Card className="p-5 space-y-4" data-testid="sent-documents-section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
            {title} ({sortedDocs.length})
          </h2>
          <p className="text-xs text-[var(--warna-teks-sekunder)]">{subtitle}</p>
        </div>

        {canWrite && !formOpen && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFormOpen(true)}
            data-testid="btn-tambah-berkas-terkirim"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Berkas</span>
          </Button>
        )}
      </div>

      {formOpen && canWrite && (
        <form
          onSubmit={handleSubmit}
          data-testid="form-berkas-terkirim"
          className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
              Catat Berkas Terkirim
            </h3>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setFormOpen(false);
              }}
              aria-label="Tutup form berkas"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--warna-teks-muted)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Tanggal Kirim"
              name="tanggalKirim"
              type="date"
              required
              value={tanggalKirim}
              onChange={(e) => setTanggalKirim(e.target.value)}
            />
            <Select
              label="Kategori Berkas"
              name="kategoriDokumen"
              value={kategoriDokumen}
              onChange={(e) =>
                setKategoriDokumen(e.target.value as SentDocumentKategori)
              }
              options={SENT_DOCUMENT_CATEGORIES.map((kat) => ({
                value: kat,
                label: kat,
              }))}
            />
            <Input
              label="Nama Berkas"
              name="namaBerkas"
              required
              value={namaBerkas}
              onChange={(e) => setNamaBerkas(e.target.value)}
              placeholder="Contoh: Surat Penawaran Q1 2027"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--warna-teks-utama)]">
                Unggah File (Opsional, Maks. 15 MB)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.zip,.csv"
                className="block w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-3 py-2 text-xs text-[var(--warna-teks-utama)] file:mr-3 file:rounded file:border-0 file:bg-[var(--warna-permukaan-sekunder)] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[var(--warna-teks-utama)] cursor-pointer"
              />
              {pickedFile && (
                <p className="text-[11px] text-[var(--warna-sukses)]">
                  Dipilih: {pickedFile.name} ({formatDocumentByteSize(pickedFile.size)})
                </p>
              )}
            </div>

            <Input
              label="Atau Tautan Berkas / G-Drive (Opsional)"
              name="tautanEksternal"
              type="url"
              value={tautanEksternal}
              onChange={(e) => setTautanEksternal(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
          </div>

          <Textarea
            label="Catatan Pengiriman (Opsional)"
            name="catatanBerkas"
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Contoh: Dikirim via email & WhatsApp ke PIC terkait..."
          />

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                resetForm();
                setFormOpen(false);
              }}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              data-testid="btn-simpan-berkas-terkirim"
            >
              Simpan Berkas
            </Button>
          </div>
        </form>
      )}

      {sortedDocs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--warna-border)] px-4 py-7 text-center text-xs text-[var(--warna-teks-muted)]">
          <Paperclip className="mx-auto mb-2 h-5 w-5 opacity-60" aria-hidden="true" />
          Belum ada berkas yang tercatat pernah dikirim.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--warna-border)] rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)]">
          {sortedDocs.map((doc) => {
            const sizeLabel = formatDocumentByteSize(doc.sizeBytes);
            return (
              <li
                key={doc.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4 text-xs"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] text-[var(--warna-aksen-emas)]">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--warna-teks-muted)]">
                      <span className="font-semibold text-[var(--warna-aksen-emas)]">
                        {doc.kategoriDokumen}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalSingkatWib(doc.tanggalKirim)}
                      </span>
                      {sizeLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{sizeLabel}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                      {doc.namaBerkas}
                    </p>
                    {doc.catatan && (
                      <p className="text-[var(--warna-teks-sekunder)] leading-relaxed">
                        {doc.catatan}
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--warna-teks-muted)]">
                      Dicatat oleh {doc.dikirimOlehNama}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {doc.mediaId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(doc)}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unduh</span>
                    </Button>
                  )}
                  {doc.tautanEksternal && (
                    <a
                      href={doc.tautanEksternal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--warna-border-kuat)] bg-transparent px-2.5 text-xs font-medium text-[var(--warna-teks-utama)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buka Tautan</span>
                    </a>
                  )}
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => handleRemove(doc)}
                      aria-label={`Hapus berkas ${doc.namaBerkas}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--warna-border-kuat)] bg-transparent text-[var(--warna-teks-utama)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
