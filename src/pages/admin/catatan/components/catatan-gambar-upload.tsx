import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ImageCompressionControl,
  ImageUploadField,
  useImageCompressionPrefs,
} from '@/components';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import {
  CATATAN_IMAGE_MAX_COUNT,
  formatFileSizeCompact,
  hasValidImageMagicBytes,
  validateNoteImageFileMeta,
} from '@/lib/utilitas/catatan-gambar';
import {
  compressImageToOptimalWebp,
  formatCompressionSummary,
} from '@/lib/utilitas/image-compression';
import {
  getLocalNoteImageBinary,
  sanitizeSafeImageUrl,
  saveLocalNoteImageBinary,
} from '@/services/local-portal-db';
import type { CatatanUmumGambar } from '@/types/blueprint';

export interface CatatanGambarUploadProps {
  images: CatatanUmumGambar[];
  remoteUploadEnabled: boolean;
  onImagesChange: (next: CatatanUmumGambar[]) => void;
  onBinaryRemoved?: (mediaId: string) => void;
  onBinaryAdded?: (mediaId: string) => void;
}

export function CatatanGambarUpload({
  images,
  remoteUploadEnabled,
  onImagesChange,
  onBinaryRemoved,
  onBinaryAdded,
}: CatatanGambarUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressionPrefs] = useImageCompressionPrefs();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [lastCompressionSummary, setLastCompressionSummary] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const currentMediaIds = new Set(
      images.map((img) => img.mediaId).filter((id): id is string => Boolean(id)),
    );

    // Revoke blob URLs for removed items
    for (const [mediaId, url] of Object.entries(objectUrlsRef.current)) {
      if (!currentMediaIds.has(mediaId)) {
        URL.revokeObjectURL(url);
        delete objectUrlsRef.current[mediaId];
      }
    }

    const missingIds = [...currentMediaIds].filter(
      (id) => !objectUrlsRef.current[id],
    );

    if (missingIds.length === 0) {
      setPreviewUrls({ ...objectUrlsRef.current });
      return () => {
        active = false;
      };
    }

    Promise.all(
      missingIds.map(async (mediaId) => {
        const record = await getLocalNoteImageBinary(mediaId);
        if (!record) return null;
        const blob = new Blob([record.buffer], {
          type: record.mimeType || 'image/png',
        });
        return { mediaId, url: URL.createObjectURL(blob) };
      }),
    ).then((loaded) => {
      if (!active) {
        for (const item of loaded) {
          if (item) URL.revokeObjectURL(item.url);
        }
        return;
      }
      for (const item of loaded) {
        if (item) {
          objectUrlsRef.current[item.mediaId] = item.url;
        }
      }
      setPreviewUrls({ ...objectUrlsRef.current });
    });

    return () => {
      active = false;
    };
  }, [images]);

  useEffect(() => {
    const urlsMap = objectUrlsRef.current;
    return () => {
      for (const url of Object.values(urlsMap)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  async function uploadSingleFile(rawFile: File): Promise<
    | { ok: true; item: CatatanUmumGambar; summary: string }
    | { ok: false; message: string }
  > {
    const compressed = await compressImageToOptimalWebp(rawFile, compressionPrefs);
    const file = compressed.file;
    const summary = formatCompressionSummary(compressed.meta);

    const metaCheck = validateNoteImageFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!metaCheck.ok) {
      return metaCheck;
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!hasValidImageMagicBytes(bytes, metaCheck.mimeType)) {
      return {
        ok: false,
        message: `"${file.name}": isi berkas tidak cocok dengan format gambar yang valid.`,
      };
    }

    const imageId = `nimg_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;
    const nowIso = new Date().toISOString();

    if (remoteUploadEnabled) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const response = await adminFetch('/api/admin/catatan-gambar', {
          method: 'POST',
          body: formData,
        });
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          url?: string;
          fileId?: string;
          fileName?: string;
          mimeType?: string;
          sizeBytes?: number;
          message?: string;
        } | null;

        if (!response.ok || !payload?.ok || !payload.url) {
          return {
            ok: false,
            message:
              payload?.message || `Gagal mengunggah "${file.name}" ke server.`,
          };
        }

        const safeUrl = sanitizeSafeImageUrl(payload.url);
        if (!safeUrl) {
          return {
            ok: false,
            message: `URL gambar "${file.name}" dari server tidak valid.`,
          };
        }

        return {
          ok: true,
          summary,
          item: {
            id: imageId,
            fileName: payload.fileName || metaCheck.safeName,
            mimeType: payload.mimeType || metaCheck.mimeType,
            sizeBytes: payload.sizeBytes || file.size,
            url: safeUrl,
            ...(payload.fileId ? { fileId: payload.fileId } : {}),
            uploadedAtIso: nowIso,
          },
        };
      } catch {
        return {
          ok: false,
          message: `Koneksi gagal saat mengunggah "${file.name}".`,
        };
      }
    }

    const mediaId = `note_img_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;
    const saved = await saveLocalNoteImageBinary(mediaId, {
      fileName: metaCheck.safeName,
      mimeType: metaCheck.mimeType,
      buffer,
    });
    if (!saved) {
      return {
        ok: false,
        message: `Gagal menyimpan gambar "${file.name}" di penyimpanan lokal browser.`,
      };
    }

    onBinaryAdded?.(mediaId);
    return {
      ok: true,
      summary,
      item: {
        id: imageId,
        fileName: metaCheck.safeName,
        mimeType: metaCheck.mimeType,
        sizeBytes: file.size,
        mediaId,
        uploadedAtIso: nowIso,
      },
    };
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selectedFiles.length === 0) return;

    const remainingSlots = CATATAN_IMAGE_MAX_COUNT - images.length;
    if (remainingSlots <= 0) {
      setUploadError(
        `Maksimal ${CATATAN_IMAGE_MAX_COUNT} gambar per catatan.`,
      );
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    const truncated = selectedFiles.length > remainingSlots;

    setUploadError(null);
    setUploadSuccess(null);
    setIsUploading(true);

    const added: CatatanUmumGambar[] = [];
    const errors: string[] = [];
    const summaries: string[] = [];

    for (const file of filesToProcess) {
      const result = await uploadSingleFile(file);
      if (result.ok) {
        added.push(result.item);
        summaries.push(result.summary);
      } else {
        errors.push(result.message);
      }
    }

    if (added.length > 0) {
      onImagesChange([...images, ...added]);
      setLastCompressionSummary(summaries[summaries.length - 1] ?? null);
      setUploadSuccess(
        added.length === 1
          ? `Gambar "${added[0]?.fileName ?? 'lampiran'}" ditambahkan.`
          : `${added.length} gambar berhasil ditambahkan.`,
      );
    }

    if (errors.length > 0 || truncated) {
      const extraNote = truncated
        ? ` Hanya ${remainingSlots} gambar pertama yang diproses (maks. ${CATATAN_IMAGE_MAX_COUNT} gambar).`
        : '';
      setUploadError(`${errors.join(' ')}${extraNote}`.trim());
    }

    setIsUploading(false);
  }

  function handleRemoveImage(target: CatatanUmumGambar) {
    setUploadError(null);
    setUploadSuccess(null);
    if (target.mediaId) {
      onBinaryRemoved?.(target.mediaId);
    }
    onImagesChange(images.filter((item) => item.id !== target.id));
  }

  return (
    <div className="space-y-3 pt-1">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileSelect}
        data-testid="input-upload-catatan-gambar"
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
        testIdPrefix="catatan-compression"
        lastSummary={lastCompressionSummary}
      />

      <ImageUploadField
        title={`Lampiran Gambar (${images.length})`}
        hasImages={images.length > 0}
        isUploading={isUploading}
        disabled={images.length >= CATATAN_IMAGE_MAX_COUNT}
        onTriggerUpload={() => fileInputRef.current?.click()}
        triggerTestId="btn-upload-catatan-gambar"
        emptyCardTestId="catatan-upload-empty-card"
      >
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          data-testid="catatan-upload-preview-grid"
        >
          {images.map((img) => {
            const safeRemote = img.url ? sanitizeSafeImageUrl(img.url) : '';
            const src = safeRemote || (img.mediaId ? previewUrls[img.mediaId] : '');
            return (
              <div
                key={img.id}
                className="overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)]"
              >
                <div className="flex h-40 items-center justify-center bg-[var(--warna-permukaan)]">
                  {src ? (
                    <img
                      src={src}
                      alt={img.fileName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] text-[var(--warna-teks-muted)]">
                      Memuat pratinjau...
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--warna-teks-utama)]">
                      {img.fileName}
                    </p>
                    <p className="text-[11px] text-[var(--warna-teks-muted)] tabular-nums">
                      {formatFileSizeCompact(img.sizeBytes)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Hapus gambar ${img.fileName}`}
                    onClick={() => handleRemoveImage(img)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </ImageUploadField>
    </div>
  );
}
