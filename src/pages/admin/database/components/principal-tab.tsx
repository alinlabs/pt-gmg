import { ExternalLink, MapPin } from 'lucide-react';
import { Button, Card, Modal } from '@/components';
import {
  computePrincipalPriceRange,
  computePrincipalSummary,
  getPrincipalStatusLabel,
  getPrincipalTierLabel,
} from '@/services/principal-logic';
import type { PrincipalRecord, PrincipalStatus } from '@/types/blueprint';
import {
  PrincipalDetailPanel,
  type PrincipalPanelTab,
} from '@/pages/admin/principal/components/principal-detail-panel';
import { resolveNamaKota } from '../lib/address-helpers';

function getStatusClass(status: PrincipalStatus): string {
  if (status === 'prioritas') {
    return 'text-[var(--warna-sukses)]';
  }
  if (status === 'aktif') {
    return 'text-sky-600 dark:text-sky-400';
  }
  return 'text-[var(--warna-teks-muted)]';
}

export interface PrincipalTabContentProps {
  records: PrincipalRecord[];
  filteredRecords: PrincipalRecord[];
  loadedLocal: boolean;
  canWrite: boolean;
  currentUserName: string;
  selectedPrincipal: PrincipalRecord | null;
  selectedPrincipalId: string | null;
  detailTab: PrincipalPanelTab;
  onChangeDetailTab: (tab: PrincipalPanelTab) => void;
  onOpenDetail: (principalId: string, tab?: PrincipalPanelTab) => void;
  onCloseDetail: () => void;
  onSavePrincipal: (updated: PrincipalRecord, message: string) => Promise<void>;
  deleteTarget: PrincipalRecord | null;
  isDeleting: boolean;
  onRequestDelete: (target: PrincipalRecord | null) => void;
  onConfirmDelete: () => Promise<void>;
  onFocusPin?: (principalId: string) => void;
}

export function PrincipalTabContent({
  records,
  filteredRecords,
  loadedLocal,
  canWrite,
  currentUserName,
  selectedPrincipal,
  selectedPrincipalId,
  detailTab,
  onChangeDetailTab,
  onOpenDetail,
  onCloseDetail,
  onSavePrincipal,
  deleteTarget,
  isDeleting,
  onRequestDelete,
  onConfirmDelete,
  onFocusPin,
}: PrincipalTabContentProps) {
  const summary = computePrincipalSummary(records);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Principal
          </p>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.totalPrincipal}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            {loadedLocal ? 'Tersimpan di browser' : 'Memuat data...'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Aktif &amp; MOU Kontrak
          </p>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-sukses)]">
            {summary.aktifDanMou}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            Siap digunakan untuk penawaran
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Total Produk &amp; SKU
          </p>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.totalProduk}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)] tabular-nums">
            Rata-rata margin {summary.rataRataMarginPersen}%
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">
            Catatan History
          </p>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.totalRiwayat}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            Log harga, PO &amp; negosiasi
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--warna-permukaan-sekunder)] px-4 py-3 text-xs">
          <p className="tabular-nums font-semibold text-[var(--warna-teks-utama)]">
            Menampilkan {filteredRecords.length} dari {records.length}{' '}
            Principal
          </p>
          <p className="text-[var(--warna-teks-sekunder)]">
            Klik nama principal, daftar produk, atau jumlah riwayat untuk membuka panel detail di sisi kanan.
          </p>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
              Tidak ada data principal yang sesuai dengan pencarian atau filter.
            </p>
            <p className="text-xs text-[var(--warna-teks-sekunder)]">
              Ubah kata kunci pencarian atau tambahkan principal baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[920px] border-collapse text-left text-xs"
              data-testid="principal-table"
            >
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    Nama Principal &amp; Lokasi
                  </th>
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    Tier &amp; Kategori
                  </th>
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    PIC &amp; Kontak
                  </th>
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    Produk &amp; Kisaran Harga Principal
                  </th>
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    Status
                  </th>
                  <th className="border-r border-[var(--warna-border)] px-3 py-2.5 font-semibold">
                    History
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((item) => {
                  const isSelected = selectedPrincipalId === item.id;
                  const priceRange = computePrincipalPriceRange(item.produk);
                  const latestHistory = item.riwayat[0];
                  return (
                    <tr
                      key={item.id}
                      data-testid={`principal-row-${item.id}`}
                      className={`border-b border-[var(--warna-border)] last:border-b-0 transition-colors ${
                        isSelected
                          ? 'bg-[var(--warna-aksen-emas-halus)]/60'
                          : 'hover:bg-[var(--warna-permukaan-sekunder)]/60'
                      }`}
                    >
                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[220px]">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id, 'info')}
                          className="text-left font-semibold text-[var(--warna-teks-utama)] hover:text-[var(--warna-aksen-emas)] cursor-pointer leading-snug"
                        >
                          {item.namaPrincipal}
                        </button>
                        {onFocusPin ? (
                          <button
                            type="button"
                            onClick={() => onFocusPin(item.id)}
                            className="mt-0.5 inline-flex items-center gap-1 text-left text-[11px] text-[var(--warna-teks-muted)] transition-colors hover:text-[var(--warna-aksen-emas)] cursor-pointer"
                          >
                            <MapPin
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{resolveNamaKota(item.alamatLengkap, item.kotaNegara)}</span>
                          </button>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-muted)]">
                            {resolveNamaKota(item.alamatLengkap, item.kotaNegara)}
                          </p>
                        )}
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[200px]">
                        <p className="font-medium text-[var(--warna-aksen-emas)]">
                          {getPrincipalTierLabel(item.tierKemitraan)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)] leading-snug">
                          {item.kategoriUtama}
                        </p>
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[190px]">
                        <p className="font-medium text-[var(--warna-teks-utama)]">
                          {item.namaPic}
                        </p>
                        <p className="text-[11px] text-[var(--warna-teks-muted)]">
                          {item.jabatanPic}
                        </p>
                        <p
                          className="mt-0.5 truncate text-[11px] text-[var(--warna-teks-sekunder)] tabular-nums"
                          title={item.kontak}
                        >
                          {item.kontak}
                        </p>
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id, 'produk')}
                          className="w-full text-left group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--warna-teks-utama)] group-hover:text-[var(--warna-aksen-emas)] tabular-nums">
                              {item.produk.length} Produk
                            </span>
                            {priceRange && (
                              <span className="text-[11px] font-semibold text-[var(--warna-aksen-emas)] tabular-nums">
                                {priceRange.minRp === priceRange.maxRp
                                  ? `Rp ${priceRange.minRp.toLocaleString('id-ID')}`
                                  : `Rp ${priceRange.minRp.toLocaleString('id-ID')} – ${priceRange.maxRp.toLocaleString('id-ID')}`}
                              </span>
                            )}
                          </div>
                          {item.produk.length > 0 ? (
                            <p className="mt-1 truncate text-[11px] text-[var(--warna-teks-sekunder)]">
                              {item.produk.map((p) => p.namaProduk).join(' · ')}
                            </p>
                          ) : (
                            <p className="mt-1 text-[11px] text-[var(--warna-teks-muted)]">
                              Klik untuk isi produk &amp; harga
                            </p>
                          )}
                        </button>
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top whitespace-nowrap">
                        <span
                          className={`font-semibold ${getStatusClass(item.statusKerjasama)}`}
                        >
                          {getPrincipalStatusLabel(item.statusKerjasama)}
                        </span>
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[180px]">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id, 'riwayat')}
                          className="w-full text-left group cursor-pointer"
                        >
                          <p className="font-semibold text-[var(--warna-teks-utama)] group-hover:text-[var(--warna-aksen-emas)] tabular-nums">
                            {item.riwayat.length} catatan
                          </p>
                          {latestHistory && (
                            <p className="mt-0.5 truncate text-[11px] text-[var(--warna-teks-sekunder)]">
                              {latestHistory.judul}
                            </p>
                          )}
                        </button>
                      </td>

                      <td className="px-3 py-3 text-center align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id, 'info')}
                          aria-label={`Buka detail principal ${item.namaPrincipal}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--warna-border)] px-2 text-[11px] font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Info</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selectedPrincipal && (
        <>
          <div
            className="fixed inset-0 z-30 bg-[var(--backdrop-overlay)]/40"
            onClick={onCloseDetail}
            aria-hidden="true"
          />
          <PrincipalDetailPanel
            principal={selectedPrincipal}
            activeTab={detailTab}
            onChangeTab={onChangeDetailTab}
            canWrite={canWrite}
            currentUserName={currentUserName}
            onSavePrincipal={onSavePrincipal}
            onRequestDelete={(target) => onRequestDelete(target)}
            onClose={onCloseDetail}
          />
        </>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => onRequestDelete(null)}
        title="Hapus Data Principal?"
        description={
          deleteTarget
            ? `Anda akan menghapus "${deleteTarget.namaPrincipal}" beserta daftar produk, harga, dan riwayat aktivitasnya.`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onRequestDelete(null)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={isDeleting}
            onClick={onConfirmDelete}
          >
            Ya, Hapus Permanen
          </Button>
        </div>
      </Modal>
    </div>
  );
}
