import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Download,
  ExternalLink,
  FileText,
  X,
} from 'lucide-react';
import { BrandLazyLoader, Button, buttonVariants } from '@/components';
import {
  getDocumentDisplayName,
  getSafePreviewSpec,
  isImageDocument,
} from '@/lib/utilitas/dokumen-view';
import { getLocalFilingBinaryRecord } from '@/services/local-portal-db';
import type { DokumenFilingRecord } from '@/types/blueprint';
import { DokumenFilename } from './dokumen-filename';

export interface DokumenPreviewModalProps {
  doc: DokumenFilingRecord | null;
  onClose: () => void;
  onDownload: (doc: DokumenFilingRecord) => void;
}

export function DokumenPreviewModal({
  doc,
  onClose,
  onDownload,
}: DokumenPreviewModalProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [localMime, setLocalMime] = useState<string | null>(null);
  const [localLoading, setLocalLoading] = useState(false);

  const previewSpec = doc ? getSafePreviewSpec(doc) : null;

  useEffect(() => {
    setImageFailed(false);
  }, [doc?.id]);

  useEffect(() => {
    if (!doc) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [doc, onClose]);

  useEffect(() => {
    if (!doc || !previewSpec || previewSpec.mode !== 'local_binary' || !doc.mediaId) {
      setLocalUrl(null);
      setLocalMime(null);
      setLocalLoading(false);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setLocalLoading(true);
    getLocalFilingBinaryRecord(doc.mediaId)
      .then((bin) => {
        if (!active) return;
        if (!bin) {
          setLocalLoading(false);
          return;
        }
        const blob = new Blob([bin.buffer], { type: bin.mimeType });
        objectUrl = URL.createObjectURL(blob);
        setLocalUrl(objectUrl);
        setLocalMime(bin.mimeType);
        setLocalLoading(false);
      })
      .catch(() => {
        if (active) {
          setLocalLoading(false);
          setLocalUrl(null);
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, previewSpec?.mode]);

  if (!doc || !previewSpec) return null;

  const displayName = getDocumentDisplayName(doc);
  const tipe = doc.tipe ?? 'file';
  const isWorkspace = tipe === 'docs' || tipe === 'sheets';
  const showImage =
    previewSpec.mode === 'image' && Boolean(previewSpec.src) && !imageFailed;
  const iframeSrc =
    previewSpec.mode === 'iframe'
      ? previewSpec.src
      : previewSpec.mode === 'image' && imageFailed
        ? previewSpec.iframeFallbackSrc
        : null;
  const localIsImage =
    Boolean(localMime?.startsWith('image/')) || isImageDocument(doc);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
      role="presentation"
      data-testid="gdrive-preview-modal"
    >
      <div
        className="fixed inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pratinjau ${displayName}`}
        className="relative z-10 flex h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] shadow-[var(--bayangan-elevated)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--warna-border)] px-3 py-2.5 sm:px-4">
          <DokumenFilename
            name={displayName}
            className="text-sm font-semibold text-[var(--warna-teks-utama)]"
          />

          <div className="flex shrink-0 items-center gap-1.5">
            {isWorkspace && (
              <Link
                to={`/admin/dokumen/${doc.id}`}
                onClick={onClose}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Ruang Kerja</span>
              </Link>
            )}
            {(doc.mediaId || doc.urlBerkas) && !isWorkspace && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDownload(doc)}
                aria-label="Unduh berkas"
                title="Unduh"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Unduh</span>
              </Button>
            )}
            {doc.urlBerkas && (
              <a
                href={doc.urlBerkas}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                aria-label="Buka di tab baru"
                title="Tab Baru"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Tab Baru</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              title="Tutup"
              data-testid="gdrive-preview-close"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] transition-colors hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[var(--warna-latar)]">
          {showImage && previewSpec.src ? (
            <img
              src={previewSpec.src}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              data-testid="gdrive-preview-image"
              className="max-h-full max-w-full object-contain p-2 sm:p-4"
            />
          ) : iframeSrc ? (
            <iframe
              src={iframeSrc}
              title={displayName}
              data-testid="gdrive-preview-iframe"
              className="h-full w-full border-0 bg-white"
              allow="clipboard-read; clipboard-write; fullscreen"
            />
          ) : previewSpec.mode === 'local_binary' ? (
            localLoading ? (
              <BrandLazyLoader
                mode="block"
                size="sm"
                label="Memuat pratinjau berkas..."
              />
            ) : localUrl ? (
              localIsImage ? (
                <img
                  src={localUrl}
                  alt={displayName}
                  data-testid="gdrive-preview-image"
                  className="max-h-full max-w-full object-contain p-2 sm:p-4"
                />
              ) : (
                <iframe
                  src={localUrl}
                  title={displayName}
                  data-testid="gdrive-preview-iframe"
                  className="h-full w-full border-0 bg-white"
                />
              )
            ) : (
              <div className="space-y-3 p-6 text-center">
                <p className="text-sm text-[var(--warna-teks-sekunder)]">
                  Pratinjau berkas lokal tidak tersedia.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onDownload(doc)}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Unduh Berkas
                </Button>
              </div>
            )
          ) : previewSpec.mode === 'workspace' ? (
            <div className="space-y-3 p-6 text-center">
              <p className="text-sm text-[var(--warna-teks-sekunder)]">
                Dokumen ini menggunakan editor ruang kerja internal.
              </p>
              <Link
                to={`/admin/dokumen/${doc.id}`}
                onClick={onClose}
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                Buka Ruang Kerja
              </Link>
            </div>
          ) : (
            <div className="space-y-3 p-6 text-center">
              <p className="text-sm text-[var(--warna-teks-sekunder)]">
                Pratinjau langsung tidak tersedia untuk berkas ini.
              </p>
              {doc.urlBerkas && (
                <a
                  href={doc.urlBerkas}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'primary', size: 'sm' })}
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Buka di Tab Baru
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
