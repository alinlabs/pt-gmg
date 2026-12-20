import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  FileJson,
  FilePlus2,
  FileSpreadsheet,
  Files,
  TableProperties,
  Upload,
} from 'lucide-react';
import { FLOATING_POPUP_OPEN_EVENT } from '@/components/layout/sidebar-notification-bell';

export interface HeaderIoButtonProps {
  mode: 'upload' | 'download';
  entityLabel: 'Klien' | 'Mitra';
  onSelectCsv: () => void;
  onSelectCsvSemicolon?: () => void;
  onSelectXlsx?: () => void;
  onSelectCombinedXlsx?: () => void;
  onSelectTemplateXlsx?: () => void;
  onSelectJson: () => void;
  testId?: string;
}

interface MenuCoords {
  top: number;
  right: number;
}

export function HeaderIoMenu({
  mode,
  entityLabel,
  onSelectCsv,
  onSelectCsvSemicolon,
  onSelectXlsx,
  onSelectCombinedXlsx,
  onSelectTemplateXlsx,
  onSelectJson,
  testId,
}: HeaderIoButtonProps) {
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

  const Icon = mode === 'upload' ? Upload : Download;
  const label =
    mode === 'upload'
      ? `Unggah Excel, CSV, atau JSON ${entityLabel}`
      : `Unduh Excel, CSV, atau JSON ${entityLabel}`;

  const menuItemClass =
    'flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer';

  const menuPortal =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            data-floating-popup="true"
            data-testid={testId ? `${testId}-menu` : undefined}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              right: `${coords.right}px`,
              zIndex: 1100,
            }}
            className="w-max max-w-[calc(100vw-16px)] overflow-hidden rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-1 shadow-[var(--bayangan-elevated)]"
          >
            {onSelectXlsx && (
              <button
                type="button"
                role="menuitem"
                data-testid={testId ? `${testId}-xlsx` : undefined}
                onClick={() => {
                  setOpen(false);
                  onSelectXlsx();
                }}
                className={menuItemClass}
              >
                <TableProperties className="h-3.5 w-3.5 shrink-0 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
                <span>
                  {mode === 'upload'
                    ? 'Unggah Excel (.xlsx)'
                    : `Unduh Excel ${entityLabel} (.xlsx)`}
                </span>
              </button>
            )}

            {mode === 'download' && onSelectCombinedXlsx && (
              <button
                type="button"
                role="menuitem"
                data-testid={testId ? `${testId}-xlsx-combined` : undefined}
                onClick={() => {
                  setOpen(false);
                  onSelectCombinedXlsx();
                }}
                className={menuItemClass}
              >
                <Files className="h-3.5 w-3.5 shrink-0 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
                <span>Unduh Gabungan Klien &amp; Mitra (.xlsx)</span>
              </button>
            )}

            {mode === 'download' && onSelectTemplateXlsx && (
              <button
                type="button"
                role="menuitem"
                data-testid={testId ? `${testId}-xlsx-template` : undefined}
                onClick={() => {
                  setOpen(false);
                  onSelectTemplateXlsx();
                }}
                className={menuItemClass}
              >
                <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Template Excel {entityLabel} (.xlsx)</span>
              </button>
            )}

            {(onSelectXlsx || onSelectCombinedXlsx || onSelectTemplateXlsx) && (
              <div className="my-1 border-t border-[var(--warna-border)]" role="separator" />
            )}

            <button
              type="button"
              role="menuitem"
              data-testid={testId ? `${testId}-csv` : undefined}
              onClick={() => {
                setOpen(false);
                onSelectCsv();
              }}
              className={menuItemClass}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {mode === 'upload' ? 'Unggah CSV (.csv)' : 'Unduh CSV (Koma ,)'}
              </span>
            </button>

            {mode === 'download' && onSelectCsvSemicolon && (
              <button
                type="button"
                role="menuitem"
                data-testid={testId ? `${testId}-csv-semi` : undefined}
                onClick={() => {
                  setOpen(false);
                  onSelectCsvSemicolon();
                }}
                className={menuItemClass}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Unduh CSV Excel ID (Titik koma ;)</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              data-testid={testId ? `${testId}-json` : undefined}
              onClick={() => {
                setOpen(false);
                onSelectJson();
              }}
              className={menuItemClass}
            >
              <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{mode === 'upload' ? 'Unggah JSON (.json)' : 'Unduh JSON (.json)'}</span>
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
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={testId}
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors sm:h-9 sm:w-9 cursor-pointer ${
          open
            ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
            : 'text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
      {menuPortal}
    </div>
  );
}
