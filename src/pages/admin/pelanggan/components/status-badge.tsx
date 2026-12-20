import {
  getPelangganStatusLabel,
  getPelangganStatusShortLabel,
} from '@/services/pelanggan-logic';
import type { PelangganProjectStatus } from '@/types/blueprint';

const STATUS_STYLE: Record<
  PelangganProjectStatus,
  {
    cellClass: string;
    badgeClass: string;
  }
> = {
  belum: {
    cellClass:
      'border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-muted)] hover:border-[var(--warna-border-kuat)] hover:text-[var(--warna-teks-utama)]',
    badgeClass:
      'border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]',
  },
  ditawarkan: {
    cellClass:
      'border-[var(--warna-aksen-emas)]/45 bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)] hover:border-[var(--warna-aksen-emas)]',
    badgeClass:
      'border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)]',
  },
  proses: {
    cellClass:
      'border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] text-[var(--warna-peringatan)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] text-[var(--warna-peringatan)]',
  },
  disetujui: {
    cellClass:
      'border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] text-[var(--warna-sukses)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] text-[var(--warna-sukses)]',
  },
  ditolak: {
    cellClass:
      'border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] text-[var(--warna-error)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] text-[var(--warna-error)]',
  },
};

export function PelangganProjectCellButton({
  projectLabel,
  customerName,
  status,
  detailProgress,
  historyCount = 0,
  isSelected,
  onClick,
}: {
  projectLabel: string;
  customerName: string;
  status: PelangganProjectStatus;
  detailProgress: string;
  historyCount?: number;
  isSelected?: boolean;
  onClick: () => void;
}) {
  const style = STATUS_STYLE[status];
  const fullStatus = getPelangganStatusLabel(status);
  const shortStatus = getPelangganStatusShortLabel(status);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${customerName} — ${projectLabel}: ${fullStatus}${historyCount > 0 ? `, ${historyCount} catatan riwayat` : ''}`}
      title={
        detailProgress
          ? `${projectLabel} (${fullStatus}${historyCount > 0 ? ` · ${historyCount} riwayat` : ''}): ${detailProgress}`
          : `${projectLabel}: ${fullStatus}`
      }
      className={`inline-flex min-h-8 w-full items-center justify-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${style.cellClass} ${
        isSelected ? 'ring-2 ring-[var(--warna-aksen-emas)] ring-offset-1 ring-offset-[var(--warna-permukaan)]' : ''
      }`}
    >
      <span>{shortStatus}</span>
      {historyCount > 0 && (
        <span className="tabular-nums opacity-80">· {historyCount}</span>
      )}
    </button>
  );
}

export function PelangganProjectStatusTag({
  status,
}: {
  status: PelangganProjectStatus;
}) {
  const style = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${style.badgeClass}`}
    >
      {getPelangganStatusLabel(status)}
    </span>
  );
}
