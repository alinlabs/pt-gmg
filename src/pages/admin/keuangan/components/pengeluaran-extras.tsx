import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  buttonVariants,
  ImageUploadField,
  Modal,
  Select,
  useImageCompressionPrefs,
} from '@/components';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import { logDiagError } from '@/lib/utilitas/dev-logger';
import {
  compressImageToOptimalWebp,
  readStoredCompressionPrefs,
} from '@/lib/utilitas/image-compression';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import { sanitizeSafeImageUrl } from '@/services/local-portal-db';
import type { LeanFinanceEntry } from '@/types/blueprint';

export interface RencanaOptionItem {
  id: string;
  deskripsi: string;
  sisaRp: number;
  anggaranAwalRp: number;
}

export interface RealisasiRencanaSelectProps {
  rencanaOptions: readonly RencanaOptionItem[];
  rencanaId: string;
  onRencanaIdChange: (value: string) => void;
}

export function RealisasiRencanaSelect({
  rencanaOptions,
  rencanaId,
  onRencanaIdChange,
}: RealisasiRencanaSelectProps) {
  return (
    <Select
      label="Realisasi dari Rencana (Opsional)"
      name="rencanaId"
      value={rencanaId}
      onChange={(e) => onRencanaIdChange(e.target.value)}
      options={[
        { value: '', label: 'Tidak terkait rencana' },
        ...rencanaOptions.map((opt) => ({
          value: opt.id,
          label: `${opt.deskripsi} — Sisa Rp ${opt.sisaRp.toLocaleString('id-ID')}`,
        })),
      ]}
      hint={
        rencanaOptions.length === 0
          ? 'Belum ada data rencana keuangan yang tersedia.'
          : 'Jika dipilih, nominal pengeluaran ini akan otomatis memotong angka rencana tersebut.'
      }
    />
  );
}

export interface BuktiTransaksiUploadProps {
  buktiUrl: string;
  buktiFileName: string;
  onBuktiChange: (next: {
    url: string;
    fileName: string;
    fileId: string;
  }) => void;
}

export function BuktiTransaksiUpload({
  buktiUrl,
  buktiFileName,
  onBuktiChange,
}: BuktiTransaksiUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressionPrefs] = useImageCompressionPrefs();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const safePreviewUrl = sanitizeSafeImageUrl(buktiUrl);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = '';
    if (!rawFile) return;

    setUploadError(null);
    setUploadSuccess(null);
    setIsUploading(true);

    try {
      const activePrefs = readStoredCompressionPrefs() ?? compressionPrefs;
      const compressed = await compressImageToOptimalWebp(rawFile, activePrefs);
      const file = compressed.file;

      const formData = new FormData();
      formData.append('file', file);

      const response = await adminFetch('/api/admin/keuangan-bukti', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
        url?: string;
        fileName?: string;
        fileId?: string;
        message?: string;
        pesan?: string;
      } | null;

      if (!response.ok || !payload?.ok || !payload.url) {
        const msg =
          payload?.message ||
          payload?.pesan ||
          'Gagal mengunggah bukti transaksi.';
        logDiagError({
          scope: 'keuangan-bukti-upload',
          event: 'upload_failed',
          status: response.status,
          code: payload?.code,
          message: msg,
          meta: {
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
          },
        });
        setUploadError(msg);
        return;
      }

      const cleanUrl = sanitizeSafeImageUrl(payload.url);
      if (!cleanUrl) {
        logDiagError({
          scope: 'keuangan-bukti-upload',
          event: 'invalid_returned_url',
          meta: { fileName: file.name, rawUrl: payload.url },
        });
        setUploadError('URL gambar yang dikembalikan server tidak valid.');
        return;
      }

      setPreviewBroken(false);
      onBuktiChange({
        url: cleanUrl,
        fileName: payload.fileName || file.name,
        fileId: payload.fileId || '',
      });
      setUploadSuccess(
        `Bukti transaksi "${payload.fileName || file.name}" berhasil diunggah.`,
      );
    } catch (err) {
      logDiagError({
        scope: 'keuangan-bukti-upload',
        event: 'upload_network_error',
        message: err instanceof Error ? err.message : String(err),
        meta: { fileName: rawFile.name },
      });
      setUploadError('Koneksi gagal saat mengunggah bukti transaksi.');
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-3 pt-1">
      <input type="hidden" name="buktiUrl" value={buktiUrl} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileSelect}
        data-testid="input-upload-bukti-file"
      />

      {uploadError && (
        <Alert variant="error" onDismiss={() => setUploadError(null)}>
          {uploadError}
        </Alert>
      )}

      {uploadSuccess && (
        <Alert variant="sukses" onDismiss={() => setUploadSuccess(null)}>
          {uploadSuccess}
        </Alert>
      )}

      <ImageUploadField
        title="Bukti Transaksi"
        hasImages={Boolean(safePreviewUrl)}
        isUploading={isUploading}
        onTriggerUpload={() => fileInputRef.current?.click()}
        triggerTestId="btn-upload-bukti"
        emptyCardTestId="bukti-upload-empty-card"
      >
        <div className="space-y-2 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[11px] font-medium text-[var(--warna-teks-sekunder)]">
              {buktiFileName || 'Gambar bukti transaksi'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setUploadError(null);
                setUploadSuccess(null);
                onBuktiChange({ url: '', fileName: '', fileId: '' });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus Bukti</span>
            </Button>
          </div>
          {previewBroken ? (
            <div className="flex h-44 items-center justify-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-4 text-center text-xs text-[var(--warna-teks-muted)]">
              Pratinjau gambar gagal dimuat dari server media.
            </div>
          ) : (
            <img
              src={safePreviewUrl}
              alt="Pratinjau bukti transaksi"
              className="block max-h-72 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] object-contain"
              data-testid="preview-bukti-image"
              onError={() => {
                logDiagError({
                  scope: 'keuangan-bukti-upload',
                  event: 'preview_load_failed',
                  message: 'Gagal memuat pratinjau bukti transaksi.',
                  meta: { url: safePreviewUrl },
                });
                setPreviewBroken(true);
              }}
            />
          )}
        </div>
      </ImageUploadField>
    </div>
  );
}

export interface BuktiTransaksiPreviewModalProps {
  entry: LeanFinanceEntry | null;
  onClose: () => void;
}

export function BuktiTransaksiPreviewModal({
  entry,
  onClose,
}: BuktiTransaksiPreviewModalProps) {
  const [imageBroken, setImageBroken] = useState(false);
  const safeBuktiUrl = entry ? sanitizeSafeImageUrl(entry.buktiUrl) : '';

  useEffect(() => {
    setImageBroken(false);
  }, [entry?.id, entry?.buktiUrl]);

  return (
    <Modal
      open={Boolean(entry)}
      onClose={onClose}
      title={entry ? `Bukti Transaksi: ${entry.deskripsi}` : 'Bukti Transaksi'}
      description={
        entry
          ? `${formatTanggalSingkatWib(entry.tanggal)} · ${entry.kategoriPos || '-'} · Rp ${entry.nominalRp.toLocaleString('id-ID')}`
          : undefined
      }
      size="lg"
      footer={
        <>
          {safeBuktiUrl && (
            <a
              href={safeBuktiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Gambar Asli</span>
            </a>
          )}
          <Button type="button" variant="primary" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </>
      }
    >
      {safeBuktiUrl && !imageBroken ? (
        <div className="w-full overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)]">
          <img
            src={safeBuktiUrl}
            alt={entry ? `Bukti transaksi ${entry.deskripsi}` : 'Bukti transaksi'}
            className="block max-h-[65vh] w-full object-contain"
            data-testid="keuangan-bukti-preview-image"
            onError={() => {
              if (entry) {
                logDiagError({
                  scope: 'keuangan-bukti-preview',
                  event: 'bukti_image_load_failed',
                  message: `Gagal menampilkan bukti transaksi "${entry.deskripsi}".`,
                  meta: { entryId: entry.id, url: safeBuktiUrl },
                });
              }
              setImageBroken(true);
            }}
          />
        </div>
      ) : imageBroken ? (
        <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-8 text-center text-xs text-[var(--warna-teks-muted)]">
          Gambar bukti transaksi gagal dimuat dari server media. Periksa URL ImageKit pada konsol pengembang.
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-8 text-center text-xs text-[var(--warna-teks-muted)]">
          Belum ada gambar bukti transaksi untuk transaksi ini.
        </div>
      )}
    </Modal>
  );
}
