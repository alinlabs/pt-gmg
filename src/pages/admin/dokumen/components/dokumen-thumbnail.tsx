import { useEffect, useState } from 'react';
import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utilitas/cn';
import {
  isImageDocument,
  isPdfDocument,
  resolveGdriveThumbnailUrl,
  splitFilenameExtension,
} from '@/lib/utilitas/dokumen-view';
import { getLocalFilingBinaryRecord } from '@/services/local-portal-db';
import type { DokumenFilingRecord } from '@/types/blueprint';

export interface DokumenThumbnailProps {
  doc: DokumenFilingRecord;
  variant: 'grid' | 'list';
  className?: string;
}

export function DokumenThumbnail({
  doc,
  variant,
  className,
}: DokumenThumbnailProps) {
  const remoteThumb = resolveGdriveThumbnailUrl(doc, variant === 'grid' ? 600 : 180);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [remoteThumb, doc.mediaId]);

  useEffect(() => {
    if (remoteThumb || !doc.mediaId || !isImageDocument(doc)) {
      setLocalBlobUrl(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    getLocalFilingBinaryRecord(doc.mediaId)
      .then((bin) => {
        if (!active || !bin) return;
        const blob = new Blob([bin.buffer], { type: bin.mimeType });
        objectUrl = URL.createObjectURL(blob);
        setLocalBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setLocalBlobUrl(null);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, remoteThumb]);

  const activeSrc = !imgFailed ? remoteThumb || localBlobUrl : null;
  const tipe = doc.tipe ?? 'file';
  const isImage = isImageDocument(doc);
  const isPdf = isPdfDocument(doc);
  const rawExt = splitFilenameExtension(doc.namaFile || doc.judul).ext
    .replace('.', '')
    .toUpperCase();
  const badgeExt =
    tipe === 'sheets'
      ? 'SHEET'
      : tipe === 'docs'
        ? 'DOC'
        : rawExt || (isPdf ? 'PDF' : '');

  const Icon =
    tipe === 'sheets'
      ? FileSpreadsheet
      : tipe === 'docs'
        ? FileText
        : isImage
          ? FileImage
          : isPdf
            ? FileText
            : File;

  const iconTint =
    tipe === 'sheets'
      ? 'text-emerald-400'
      : tipe === 'docs'
        ? 'text-sky-400'
        : isPdf
          ? 'text-rose-400'
          : isImage
            ? 'text-amber-300'
            : 'text-[var(--warna-aksen-emas)]';

  const containerClass =
    variant === 'grid'
      ? 'relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[var(--warna-permukaan-sekunder)]'
      : 'relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)]';

  return (
    <div className={cn(containerClass, className)}>
      <div
        className={cn(
          'flex flex-col items-center justify-center gap-1.5 transition-opacity duration-200',
          activeSrc && imgLoaded ? 'opacity-0' : 'opacity-100',
        )}
      >
        <Icon
          className={cn(
            variant === 'grid' ? 'h-9 w-9' : 'h-5 w-5',
            iconTint,
          )}
          aria-hidden="true"
        />
        {variant === 'grid' && badgeExt && (
          <span className="text-[10px] font-bold tracking-wider text-[var(--warna-teks-muted)]">
            {badgeExt}
          </span>
        )}
      </div>
      {activeSrc && (
        <img
          src={activeSrc}
          alt={doc.judul}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            setImgFailed(true);
            setImgLoaded(false);
          }}
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-200',
            imgLoaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </div>
  );
}
