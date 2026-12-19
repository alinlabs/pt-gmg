import { useEffect, useRef, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Upload } from 'lucide-react';

export interface HeaderIoButtonProps {
  mode: 'upload' | 'download';
  entityLabel: 'Klien' | 'Mitra';
  onSelectCsv: () => void;
  onSelectJson: () => void;
  testId?: string;
}

export function HeaderIoMenu({
  mode,
  entityLabel,
  onSelectCsv,
  onSelectJson,
  testId,
}: HeaderIoButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const Icon = mode === 'upload' ? Upload : Download;
  const label =
    mode === 'upload'
      ? `Unggah CSV atau JSON ${entityLabel}`
      : `Unduh CSV atau JSON ${entityLabel}`;

  return (
    <div ref={ref} className="relative shrink-0">
      <button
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

      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-50 mt-2 w-max max-w-[calc(100vw-16px)] overflow-hidden rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-1 shadow-[var(--bayangan-elevated)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSelectCsv();
            }}
            className="flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{mode === 'upload' ? 'Unggah CSV' : 'Unduh CSV'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSelectJson();
            }}
            className="flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{mode === 'upload' ? 'Unggah JSON' : 'Unduh JSON'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
