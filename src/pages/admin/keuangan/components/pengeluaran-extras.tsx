import { useRef, useState, type ChangeEvent } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ImageCompressionControl,
  ImageUploadField,
  Select,
  useImageCompressionPrefs,
} from '@/components';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import {
  compressImageToOptimalWebp,
  formatCompressionSummary,
} from '@/lib/utilitas/image-compression';
import { sanitizeSafeImageUrl } from '@/services/local-portal-db';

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
  const [lastCompressionSummary, setLastCompressionSummary] = useState<string | null>(null);

  const safePreviewUrl = sanitizeSafeImageUrl(buktiUrl);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = '';
    if (!rawFile) return;

    setUploadError(null);
    setUploadSuccess(null);
    setIsUploading(true);

    try {
      const compressed = await compressImageToOptimalWebp(rawFile, compressionPrefs);
      const file = compressed.file;
      setLastCompressionSummary(formatCompressionSummary(compressed.meta));

      const formData = new FormData();
      formData.append('file', file);

      const response = await adminFetch('/api/admin/keuangan-bukti', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        fileName?: string;
        fileId?: string;
        message?: string;
      } | null;

      if (!response.ok || !payload?.ok || !payload.url) {
        setUploadError(
          payload?.message || 'Gagal mengunggah bukti transaksi.',
        );
        return;
      }

      const cleanUrl = sanitizeSafeImageUrl(payload.url);
      if (!cleanUrl) {
        setUploadError('URL gambar yang dikembalikan server tidak valid.');
        return;
      }

      onBuktiChange({
        url: cleanUrl,
        fileName: payload.fileName || file.name,
        fileId: payload.fileId || '',
      });
      setUploadSuccess(
        `Bukti transaksi "${payload.fileName || file.name}" berhasil diunggah.`,
      );
    } catch {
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

      <ImageCompressionControl
        compact
        testIdPrefix="keuangan-compression"
        lastSummary={lastCompressionSummary}
      />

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
          <img
            src={safePreviewUrl}
            alt="Pratinjau bukti transaksi"
            className="block max-h-72 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] object-contain"
            data-testid="preview-bukti-image"
          />
        </div>
      </ImageUploadField>
    </div>
  );
}
