import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  FileDown,
  FileText,
  Printer,
  Settings,
} from 'lucide-react';
import { FLOATING_POPUP_OPEN_EVENT } from '@/components/layout/sidebar-notification-bell';
import { cn } from '@/lib/utilitas/cn';

interface MenuCoords {
  top: number;
  right: number;
}

function useFloatingHeaderMenu() {
  const popupId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: Math.round(rect.bottom + 8),
      right: Math.max(8, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;

    window.dispatchEvent(
      new CustomEvent(FLOATING_POPUP_OPEN_EVENT, {
        detail: { sourceId: popupId },
      }),
    );

    function handleOtherPopup(event: Event) {
      const detail = (event as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId !== popupId) {
        setOpen(false);
      }
    }

    function handleOutside(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleScrollOrResize() {
      setOpen(false);
    }

    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);

    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);
    };
  }, [open, popupId]);

  return { open, setOpen, coords, triggerRef, menuRef };
}

export interface DokumenPrintMenuProps {
  onPrint: () => void;
  onDownloadPdf: () => void;
  onDownloadMarkdown: () => void;
}

export function DokumenPrintMenu({
  onPrint,
  onDownloadPdf,
  onDownloadMarkdown,
}: DokumenPrintMenuProps) {
  const { open, setOpen, coords, triggerRef, menuRef } = useFloatingHeaderMenu();

  const menuPortal =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Opsi cetak dan unduhan dokumen"
            data-floating-popup="true"
            data-testid="dokumen-header-print-menu"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              right: `${coords.right}px`,
              zIndex: 1100,
            }}
            className="w-max min-w-[188px] max-w-[calc(100vw-16px)] overflow-hidden rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-1 shadow-[var(--bayangan-elevated)]"
          >
            <button
              type="button"
              role="menuitem"
              data-testid="dokumen-menu-item-print"
              onClick={() => {
                setOpen(false);
                onPrint();
              }}
              className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cetak (Print)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="dokumen-menu-item-pdf"
              onClick={() => {
                setOpen(false);
                onDownloadPdf();
              }}
              className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="dokumen-menu-item-markdown"
              onClick={() => {
                setOpen(false);
                onDownloadMarkdown();
              }}
              className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Markdown (.md)</span>
            </button>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Cetak atau unduh dokumen"
        title="Cetak & Unduh"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="dokumen-header-print-btn"
        className={cn(
          'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors sm:h-9 sm:w-9 cursor-pointer',
          open
            ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
            : 'border-[var(--warna-border-kuat)] bg-transparent text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)]',
        )}
      >
        <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {menuPortal}
    </div>
  );
}

export interface DokumenSettingsButtonProps {
  active?: boolean;
  onClick: () => void;
}

export function DokumenSettingsButton({
  active = false,
  onClick,
}: DokumenSettingsButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Pengaturan dokumen"
      title="Pengaturan dokumen"
      data-testid="dokumen-header-settings-btn"
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors sm:h-9 sm:w-9 cursor-pointer',
        active
          ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
          : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]',
      )}
    >
      <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
    </button>
  );
}
