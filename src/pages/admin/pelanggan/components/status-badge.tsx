import {
  CheckCircle2,
  Clock,
  Minus,
  Send,
  XCircle,
} from 'lucide-react';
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
    Icon: typeof CheckCircle2;
  }
> = {
  belum: {
    cellClass:
      'border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-muted)] hover:border-[var(--warna-border-kuat)] hover:text-[var(--warna-teks-utama)]',
    badgeClass:
      'border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]',
    Icon: Minus,
  },
  ditawarkan: {
    cellClass:
      'border-[var(--warna-aksen-emas)]/45 bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)] hover:border-[var(--warna-aksen-emas)]',
    badgeClass:
      'border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)]',
    Icon: Send,
  },
  proses: {
    cellClass:
      'border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] text-[var(--warna-peringatan)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] text-[var(--warna-peringatan)]',
    Icon: Clock,
  },
  disetujui: {
    cellClass:
      'border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] text-[var(--warna-sukses)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] text-[var(--warna-sukses)]',
    Icon: CheckCircle2,
  },
  ditolak: {
    cellClass:
      'border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] text-[var(--warna-error)] hover:brightness-105',
    badgeClass:
      'border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] text-[var(--warna-error)]',
    Icon: XCircle,
  },
};

export function PelangganProjectCellButton({
  projectLabel,
  customerName,
  status,
  detailProgress,
  isSelected,
  onClick,
}: {
  projectLabel: string;
  customerName: string;
  status: PelangganProjectStatus;
  detailProgress: string;
  isSelected?: boolean;
  onClick: () => void;
}) {
  const style = STATUS_STYLE[status];
  const Icon = style.Icon;
  const fullStatus = getPelangganStatusLabel(status);
  const shortStatus = getPelangganStatusShortLabel(status);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${customerName} — ${projectLabel}: ${fullStatus}`}
      title={
        detailProgress
          ? `${projectLabel} (${fullStatus}): ${detailProgress}`
          : `${projectLabel}: ${fullStatus}`
      }
      className={`inline-flex min-h-8 w-full items-center justify-center gap-1 rounded border px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${style.cellClass} ${
        isSelected ? 'ring-2 ring-[var(--warna-aksen-emas)] ring-offset-1 ring-offset-[var(--warna-permukaan)]' : ''
      }`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{shortStatus}</span>
    </button>
  );
}

export function PelangganProjectStatusTag({
  status,
}: {
  status: PelangganProjectStatus;
}) {
  const style = STATUS_STYLE[status];
  const Icon = style.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${style.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getPelangganStatusLabel(status)}</span>
    </span>
  );
}
