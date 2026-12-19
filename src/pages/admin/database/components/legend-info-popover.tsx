import { useEffect, useRef, useState } from 'react';
import { HelpCircle, MapPin, X } from 'lucide-react';
import {
  PRINCIPAL_STATUS_OPTIONS,
  getPrincipalStatusMeta,
} from '@/services/principal-logic';
import type { DatabaseTabId } from '../lib/database-tabs';
import { KLIEN_KATEGORI_LIST } from '../lib/klien-kategori';

export interface LegendInfoPopoverProps {
  activeTab: DatabaseTabId;
  counts: {
    lead: number;
    prospek: number;
    qualified: number;
    klien: number;
    dormant: number;
    mitra: number;
    mitraLead: number;
    mitraAktif: number;
    mitraPrioritas: number;
  };
}

export function LegendInfoPopover({
  activeTab,
  counts,
}: LegendInfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const title =
    activeTab === 'mitra' ? 'Klasifikasi Titik Mitra' : 'Klasifikasi Titik Klien';

  return (
    <div ref={containerRef} className="inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Informasi jenis ikon dan klasifikasi ${activeTab === 'mitra' ? 'mitra' : 'klien'}`}
        title="Info jenis ikon & klasifikasi"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-testid="database-legend-info-trigger"
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
          open
            ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
            : 'text-[var(--warna-teks-muted)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
        }`}
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={title}
          data-testid="database-legend-floating-card"
          className="absolute left-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] p-3.5 shadow-[var(--bayangan-elevated)]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-2">
            <span className="text-xs font-semibold text-[var(--warna-teks-utama)]">
              {title}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup informasi klasifikasi"
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--warna-teks-muted)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {activeTab === 'klien' ? (
            <ul className="space-y-2.5 text-xs">
              {KLIEN_KATEGORI_LIST.map((item) => (
                <li key={item.value} className="flex items-start gap-2.5">
                  <MapPin
                    className={`mt-0.5 h-4 w-4 shrink-0 ${item.textClass}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--warna-teks-utama)]">
                        {item.label}
                      </span>
                      <span
                        className={`tabular-nums font-semibold ${item.textClass}`}
                      >
                        {counts[item.value]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {item.deskripsi}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {PRINCIPAL_STATUS_OPTIONS.map((opt) => {
                const meta = getPrincipalStatusMeta(opt.value);
                const count =
                  opt.value === 'prioritas'
                    ? counts.mitraPrioritas
                    : opt.value === 'aktif'
                      ? counts.mitraAktif
                      : counts.mitraLead;
                return (
                  <li key={opt.value} className="flex items-start gap-2.5">
                    <MapPin
                      className={`mt-0.5 h-4 w-4 shrink-0 ${meta.textClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--warna-teks-utama)]">
                          {meta.label}
                        </span>
                        <span
                          className={`tabular-nums font-semibold ${meta.textClass}`}
                        >
                          {count}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--warna-teks-sekunder)]">
                        {meta.deskripsi}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
