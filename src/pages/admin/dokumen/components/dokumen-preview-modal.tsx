import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import {
  ChevronLeft,
  Download,
  ExternalLink,
  Eye,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BrandLazyLoader, Button, buttonVariants } from '@/components';
import {
  clampFabPosition,
  getDefaultFabPosition,
  getDocumentDisplayName,
  getFabMenuPlacement,
  getSafePreviewSpec,
  hasExceededDragThreshold,
  isImageDocument,
  readFabPosition,
  saveFabPosition,
  type DokumenInteractionMode,
  type FloatingFabPosition,
} from '@/lib/utilitas/dokumen-view';
import { getLocalFilingBinaryRecord } from '@/services/local-portal-db';
import type { DokumenFilingRecord } from '@/types/blueprint';

export interface DokumenPreviewFabExtraItem {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: 'default' | 'danger';
}

export interface DokumenPreviewFabProps {
  doc: DokumenFilingRecord;
  activeFolder?: string | null;
  backLabel?: string;
  interactionMode?: DokumenInteractionMode;
  onModeChange?: (mode: DokumenInteractionMode) => void;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;
  showWorkspaceLink?: boolean;
  extraItems?: DokumenPreviewFabExtraItem[];
  onBack: () => void;
  onDownload?: (doc: DokumenFilingRecord) => void;
}

export function DokumenPreviewFab({
  doc,
  activeFolder,
  backLabel = 'Kembali',
  interactionMode = 'preview',
  onModeChange,
  sidebarHidden = false,
  onToggleSidebar,
  showWorkspaceLink = true,
  extraItems,
  onBack,
  onDownload,
}: DokumenPreviewFabProps) {
  const [open, setOpen] = useState(false);
  const [fabPos, setFabPos] = useState<FloatingFabPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    currentX: number;
    currentY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const saved = readFabPosition();
    if (saved) {
      setFabPos(clampFabPosition(saved, window.innerWidth, window.innerHeight));
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (fabPos) {
      el.style.left = `${fabPos.x}px`;
      el.style.top = `${fabPos.y}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    } else {
      el.style.left = '';
      el.style.top = '';
      el.style.right = '';
      el.style.bottom = '';
    }
  }, [fabPos]);

  useEffect(() => {
    const handleResize = () => {
      setFabPos((prev) => {
        if (!prev) return null;
        return clampFabPosition(prev, window.innerWidth, window.innerHeight);
      });
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (open) {
          setOpen(false);
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBack, open]);

  const applyLivePosition = (pos: FloatingFabPosition) => {
    const el = containerRef.current;
    if (!el) return;
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const origin =
      fabPos ??
      (rect
        ? { x: rect.left, y: rect.top }
        : getDefaultFabPosition(window.innerWidth, window.innerHeight));

    dragStateRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: origin.x,
      originY: origin.y,
      currentX: origin.x,
      currentY: origin.y,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Abaikan jika pointer capture tidak didukung
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;

    if (!state.moved) {
      if (
        !hasExceededDragThreshold(
          state.startClientX,
          state.startClientY,
          event.clientX,
          event.clientY,
        )
      ) {
        return;
      }
      state.moved = true;
      setIsDragging(true);
      setOpen(false);
    }

    const next = clampFabPosition(
      {
        x: state.originX + (event.clientX - state.startClientX),
        y: state.originY + (event.clientY - state.startClientY),
      },
      window.innerWidth,
      window.innerHeight,
    );
    state.currentX = next.x;
    state.currentY = next.y;
    applyLivePosition(next);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Abaikan jika capture sudah dilepas
    }
    if (state.moved) {
      const finalPos = clampFabPosition(
        { x: state.currentX, y: state.currentY },
        window.innerWidth,
        window.innerHeight,
      );
      suppressClickRef.current = true;
      setIsDragging(false);
      setFabPos(finalPos);
      saveFabPosition(finalPos);
    }
  };

  const tipe = doc.tipe ?? 'file';
  const isWorkspace = tipe === 'docs' || tipe === 'sheets';
  const isEditMode = isWorkspace && interactionMode === 'edit';
  const canToggleMode =
    isWorkspace && Boolean(onModeChange) && Boolean(doc.googleFileId || doc.googleEmbedUrl || doc.urlBerkas);
  const linkState = activeFolder ? { backToFolder: activeFolder } : undefined;
  const displayName = getDocumentDisplayName(doc);

  const placement =
    fabPos && typeof window !== 'undefined'
      ? getFabMenuPlacement(fabPos, window.innerWidth, window.innerHeight)
      : { vertical: 'top' as const, horizontal: 'right' as const };
  const menuPositionClass = `${
    placement.vertical === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'
  } ${placement.horizontal === 'left' ? 'left-0' : 'right-0'}`;

  const itemClass =
    'flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] cursor-pointer';

  const FabIcon = open ? X : isEditMode ? Pencil : Eye;

  return (
    <>
      {isDragging && (
        <div
          aria-hidden="true"
          data-testid="gdrive-preview-fab-drag-shield"
          className="fixed inset-0 z-40 cursor-grabbing bg-transparent"
        />
      )}
      <div
        ref={containerRef}
        data-testid="gdrive-preview-fab-wrapper"
        data-mode={isEditMode ? 'edit' : 'preview'}
        data-dragging={isDragging ? 'true' : 'false'}
        className="fixed right-4 bottom-4 z-50 h-11 w-11"
      >
        {open && (
          <div
            role="menu"
            aria-label={`Menu pratinjau ${displayName}`}
            data-testid="gdrive-preview-fab-menu"
            className={`absolute ${menuPositionClass} w-max max-w-[calc(100vw-24px)] min-w-[192px] space-y-0.5 rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-1.5 shadow-[var(--bayangan-elevated)]`}
          >
          <div
            data-testid="gdrive-preview-mode-label"
            className="mb-1 flex items-center gap-2 border-b border-[var(--warna-border)] px-3 pt-1 pb-2 text-[11px] font-semibold text-[var(--warna-teks-sekunder)]"
          >
            {isEditMode ? (
              <>
                <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
                <span className="whitespace-nowrap">Mode Edit</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
                <span className="whitespace-nowrap">Mode Pratinjau</span>
              </>
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            data-testid="gdrive-preview-fab-back"
            onClick={() => {
              setOpen(false);
              onBack();
            }}
            className={itemClass}
          >
            <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              role="menuitem"
              data-testid="gdrive-preview-fab-toggle-sidebar"
              onClick={() => {
                setOpen(false);
                onToggleSidebar();
              }}
              className="hidden w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] lg:flex cursor-pointer"
            >
              {sidebarHidden ? (
                <>
                  <PanelLeftOpen className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
                  <span>Tampilkan Sidebar</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
                  <span>Sembunyikan Sidebar</span>
                </>
              )}
            </button>
          )}

          {canToggleMode && onModeChange && (
            <button
              type="button"
              role="menuitem"
              data-testid="gdrive-preview-fab-toggle-mode"
              onClick={() => {
                setOpen(false);
                onModeChange(isEditMode ? 'preview' : 'edit');
              }}
              className={itemClass}
            >
              {isEditMode ? (
                <>
                  <Eye className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
                  <span>Pindah ke Pratinjau</span>
                </>
              ) : (
                <>
                  <Pencil className="h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
                  <span>Pindah ke Mode Edit</span>
                </>
              )}
            </button>
          )}

          {showWorkspaceLink && isWorkspace && (
            <Link
              to={`/admin/dokumen/${doc.id}`}
              state={linkState}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <FileText className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
              <span>Ruang Kerja</span>
            </Link>
          )}

          {onDownload && (doc.mediaId || doc.urlBerkas) && !isWorkspace && (
            <button
              type="button"
              role="menuitem"
              data-testid="gdrive-preview-fab-download"
              onClick={() => {
                setOpen(false);
                onDownload(doc);
              }}
              className={itemClass}
            >
              <Download className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
              <span>Unduh</span>
            </button>
          )}

          {doc.urlBerkas && (
            <a
              href={doc.urlBerkas}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              data-testid="gdrive-preview-fab-newtab"
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]" aria-hidden="true" />
              <span>Buka Tab Baru</span>
            </a>
          )}

          {extraItems && extraItems.length > 0 && (
            <div className="my-1 border-t border-[var(--warna-border)] pt-1">
              {extraItems.map((item) => {
                const Icon = item.icon;
                const isDanger = item.variant === 'danger';
                return (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick();
                    }}
                    className={
                      isDanger
                        ? 'flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-error)] transition-colors hover:bg-[var(--warna-error-bg)] cursor-pointer'
                        : itemClass
                    }
                  >
                    <Icon
                      className={
                        isDanger
                          ? 'h-4 w-4 shrink-0 text-[var(--warna-error)]'
                          : 'h-4 w-4 shrink-0 text-[var(--warna-teks-sekunder)]'
                      }
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <button
        ref={buttonRef}
        type="button"
        aria-label={
          isEditMode
            ? 'Opsi berkas (Mode Edit) — geser untuk memindahkan'
            : 'Opsi berkas (Mode Pratinjau) — geser untuk memindahkan'
        }
        aria-expanded={open}
        aria-haspopup="menu"
        title={
          isEditMode
            ? 'Mode Edit — Klik untuk opsi, geser untuk memindahkan'
            : 'Mode Pratinjau — Klik untuk opsi, geser untuk memindahkan'
        }
        data-testid="gdrive-preview-fab"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          setOpen((prev) => !prev);
        }}
        className={`inline-flex h-11 w-11 touch-none select-none items-center justify-center rounded-full border bg-[var(--warna-permukaan-elevated)] shadow-[var(--bayangan-elevated)] transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--warna-aksen-emas)] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        } ${
          isEditMode
            ? 'border-[var(--warna-aksen-emas)] text-[var(--warna-aksen-emas)]'
            : 'border-[var(--warna-border-kuat)] text-[var(--warna-teks-utama)]'
        } ${
          open || isDragging
            ? 'opacity-100'
            : 'opacity-35 hover:opacity-100 focus-visible:opacity-100'
        }`}
      >
        <FabIcon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
    </>
  );
}

export interface DokumenPreviewFullViewProps {
  doc: DokumenFilingRecord;
  interactionMode: DokumenInteractionMode;
  onModeChange: (mode: DokumenInteractionMode) => void;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;
  activeFolder?: string | null;
  backLabel?: string;
  onClose: () => void;
  onDownload: (doc: DokumenFilingRecord) => void;
}

export function DokumenPreviewFullView({
  doc,
  interactionMode,
  onModeChange,
  sidebarHidden = false,
  onToggleSidebar,
  activeFolder,
  backLabel,
  onClose,
  onDownload,
}: DokumenPreviewFullViewProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [localMime, setLocalMime] = useState<string | null>(null);
  const [localLoading, setLocalLoading] = useState(false);

  const previewSpec = getSafePreviewSpec(doc, interactionMode);

  useEffect(() => {
    setImageFailed(false);
  }, [doc.id]);

  useEffect(() => {
    if (previewSpec.mode !== 'local_binary' || !doc.mediaId) {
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
  }, [doc.mediaId, previewSpec.mode]);

  const displayName = getDocumentDisplayName(doc);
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
  const linkState = activeFolder ? { backToFolder: activeFolder } : undefined;

  return (
    <div
      data-testid="gdrive-preview-fullview"
      data-mode={interactionMode}
      aria-label={`${interactionMode === 'edit' ? 'Edit' : 'Pratinjau'} ${displayName}`}
      className="relative flex h-full min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-[var(--warna-latar)]"
    >
      {showImage && previewSpec.src ? (
        <img
          src={previewSpec.src}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          data-testid="gdrive-preview-image"
          className="h-full w-full object-contain p-2 sm:p-4"
        />
      ) : iframeSrc ? (
        <iframe
          key={`${doc.id}-${interactionMode}`}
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
              className="h-full w-full object-contain p-2 sm:p-4"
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
            state={linkState}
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

      <DokumenPreviewFab
        doc={doc}
        activeFolder={activeFolder}
        backLabel={backLabel}
        interactionMode={interactionMode}
        onModeChange={onModeChange}
        sidebarHidden={sidebarHidden}
        onToggleSidebar={onToggleSidebar}
        onBack={onClose}
        onDownload={onDownload}
      />
    </div>
  );
}
