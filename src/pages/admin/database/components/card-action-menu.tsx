import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Eye, MoreVertical, Trash2 } from 'lucide-react';
import { FLOATING_POPUP_OPEN_EVENT } from '@/components/layout/sidebar-notification-bell';

export interface CardActionMenuProps {
  entityName: string;
  detailHref: string;
  canDelete: boolean;
  onDelete: () => void;
  testId?: string;
}

export function CardActionMenu({
  entityName,
  detailHref,
  canDelete,
  onDelete,
  testId,
}: CardActionMenuProps) {
  const popupId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: Math.round(rect.bottom + 4),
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

    function handleClickOutside(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleScrollOrResize() {
      setOpen(false);
    }

    document.addEventListener('pointerdown', handleClickOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener(FLOATING_POPUP_OPEN_EVENT, handleOtherPopup);
    };
  }, [open, popupId]);

  const menuPortal =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Aksi untuk ${entityName}`}
            data-floating-popup="true"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              right: `${coords.right}px`,
              zIndex: 1100,
            }}
            className="w-max max-w-[calc(100vw-16px)] overflow-hidden rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-1 shadow-[var(--bayangan-elevated)]"
          >
            <Link
              to={detailHref}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)]"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Lihat Detail</span>
            </Link>

            {canDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-error)] transition-colors hover:bg-[var(--warna-error-bg)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Opsi untuk ${entityName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={testId}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--warna-teks-muted)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {menuPortal}
    </div>
  );
}
