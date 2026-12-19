import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  Globe,
  History,
  MapPin,
  Maximize2,
  Minimize2,
  Package,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { Alert, Button, CurrencyInput, Input, Select, Textarea } from '@/components';
import {
  formatTanggalSingkatWib,
  formatTanggalWaktuWib,
} from '@/lib/utilitas/tanggal';
import {
  MITRA_SPESIALISASI_OPTIONS,
  PRINCIPAL_HISTORY_KATEGORI_OPTIONS,
  PRINCIPAL_STATUS_OPTIONS,
  PRINCIPAL_TIER_OPTIONS,
  appendPrincipalHistory,
  computeProductMarginPersen,
  getMitraSpesialisasiLabel,
  getPrincipalHistoryKategoriLabel,
  getPrincipalStatusLabel,
  getPrincipalTierLabel,
  removePrincipalProduct,
  resolvePrincipalSpesialisasi,
  resolveProductSpesialisasi,
  updatePrincipalProfile,
  upsertPrincipalProduct,
} from '@/services/principal-logic';
import type {
  MitraSpesialisasi,
  PrincipalHistoryEntry,
  PrincipalHistoryKategori,
  PrincipalProductItem,
  PrincipalRecord,
  PrincipalStatus,
  PrincipalTier,
} from '@/types/blueprint';

export type PrincipalPanelTab = 'info' | 'produk' | 'riwayat';

export interface PrincipalDetailPanelProps {
  principal: PrincipalRecord;
  activeTab: PrincipalPanelTab;
  onChangeTab: (tab: PrincipalPanelTab) => void;
  canWrite: boolean;
  currentUserName: string;
  onSavePrincipal: (updated: PrincipalRecord, message: string) => Promise<void>;
  onRequestDelete: (principal: PrincipalRecord) => void;
  onClose: () => void;
}

function formatDateTimeId(iso: string): string {
  return formatTanggalWaktuWib(iso, { shortMonth: true });
}

function getStatusTextClass(status: PrincipalStatus): string {
  if (status === 'prioritas') {
    return 'text-[var(--warna-sukses)]';
  }
  if (status === 'aktif') {
    return 'text-sky-600 dark:text-sky-400';
  }
  return 'text-[var(--warna-teks-muted)]';
}

function formatHistoryTransition(entry: PrincipalHistoryEntry): string | null {
  if (
    typeof entry.hargaLamaRp === 'number' &&
    typeof entry.hargaBaruRp === 'number' &&
    entry.hargaLamaRp !== entry.hargaBaruRp
  ) {
    return `Rp ${entry.hargaLamaRp.toLocaleString('id-ID')} → Rp ${entry.hargaBaruRp.toLocaleString('id-ID')}`;
  }
  if (entry.statusLama && entry.statusBaru && entry.statusLama !== entry.statusBaru) {
    return `${getPrincipalStatusLabel(entry.statusLama)} → ${getPrincipalStatusLabel(entry.statusBaru)}`;
  }
  if (typeof entry.hargaBaruRp === 'number' && entry.hargaBaruRp > 0) {
    return `Harga Principal: Rp ${entry.hargaBaruRp.toLocaleString('id-ID')}`;
  }
  if (entry.statusBaru) {
    return `Status: ${getPrincipalStatusLabel(entry.statusBaru)}`;
  }
  return null;
}

export function PrincipalDetailPanel({
  principal,
  activeTab,
  onChangeTab,
  canWrite,
  currentUserName,
  onSavePrincipal,
  onRequestDelete,
  onClose,
}: PrincipalDetailPanelProps) {
  const [expandedFull, setExpandedFull] = useState(false);

  // State edit profil principal
  const [editingProfile, setEditingProfile] = useState(false);
  const [pNama, setPNama] = useState(principal.namaPrincipal);
  const [pKategori, setPKategori] = useState(principal.kategoriUtama);
  const [pTier, setPTier] = useState<PrincipalTier>(principal.tierKemitraan);
  const [pStatus, setPStatus] = useState<PrincipalStatus>(
    principal.statusKerjasama,
  );
  const [pKota, setPKota] = useState(principal.kotaNegara);
  const [pWebsite, setPWebsite] = useState(principal.website);
  const [pPic, setPPic] = useState(principal.namaPic);
  const [pJabatan, setPJabatan] = useState(principal.jabatanPic);
  const [pKontak, setPKontak] = useState(principal.kontak);
  const [pCatatan, setPCatatan] = useState(principal.catatanUmum);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // State form produk & harga
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prdNama, setPrdNama] = useState('');
  const [prdSku, setPrdSku] = useState('');
  const [prdSpesialisasi, setPrdSpesialisasi] =
    useState<MitraSpesialisasi>('it_produk');
  const [prdKategori, setPrdKategori] = useState('');
  const [prdSatuan, setPrdSatuan] = useState('Unit');
  const [prdHargaPrincipal, setPrdHargaPrincipal] = useState('');
  const [prdHargaJual, setPrdHargaJual] = useState('');
  const [prdGaransi, setPrdGaransi] = useState('');
  const [prdSpek, setPrdSpek] = useState('');
  const [prdCatatanHarga, setPrdCatatanHarga] = useState('');
  const [prdError, setPrdError] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // State riwayat manual
  const [historyFilter, setHistoryFilter] = useState<
    PrincipalHistoryKategori | 'semua'
  >('semua');
  const [hisKategori, setHisKategori] =
    useState<PrincipalHistoryKategori>('negosiasi');
  const [hisJudul, setHisJudul] = useState('');
  const [hisProdukNama, setHisProdukNama] = useState('');
  const [hisDetail, setHisDetail] = useState('');
  const [hisError, setHisError] = useState<string | null>(null);
  const [savingHistory, setSavingHistory] = useState(false);

  useEffect(() => {
    setEditingProfile(false);
    setPNama(principal.namaPrincipal);
    setPKategori(principal.kategoriUtama);
    setPTier(principal.tierKemitraan);
    setPStatus(principal.statusKerjasama);
    setPKota(principal.kotaNegara);
    setPWebsite(principal.website);
    setPPic(principal.namaPic);
    setPJabatan(principal.jabatanPic);
    setPKontak(principal.kontak);
    setPCatatan(principal.catatanUmum);
    setProfileError(null);

    setProductFormOpen(false);
    setEditingProductId(null);
    setPrdError(null);
    setHisError(null);
    setHistoryFilter('semua');
  }, [principal]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'semua') return principal.riwayat;
    return principal.riwayat.filter((h) => h.kategori === historyFilter);
  }, [principal.riwayat, historyFilter]);

  function openAddProductForm() {
    setEditingProductId(null);
    setPrdNama('');
    setPrdSku('');
    setPrdSpesialisasi(
      resolvePrincipalSpesialisasi(principal.produk)?.key ?? 'it_produk',
    );
    setPrdKategori('');
    setPrdSatuan('Unit');
    setPrdHargaPrincipal('');
    setPrdHargaJual('');
    setPrdGaransi('');
    setPrdSpek('');
    setPrdCatatanHarga('');
    setPrdError(null);
    setProductFormOpen(true);
  }

  function openEditProductForm(item: PrincipalProductItem) {
    setEditingProductId(item.id);
    setPrdNama(item.namaProduk);
    setPrdSku(item.sku);
    setPrdSpesialisasi(resolveProductSpesialisasi(item));
    setPrdKategori(item.kategoriProduk);
    setPrdSatuan(item.satuan);
    setPrdHargaPrincipal(String(item.hargaPrincipalRp));
    setPrdHargaJual(String(item.hargaJualRp));
    setPrdGaransi(item.garansiSla);
    setPrdSpek(item.spesifikasi);
    setPrdCatatanHarga('');
    setPrdError(null);
    setProductFormOpen(true);
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || savingProfile) return;

    const result = updatePrincipalProfile(principal, {
      namaPrincipal: pNama,
      kategoriUtama: pKategori,
      tierKemitraan: pTier,
      statusKerjasama: pStatus,
      kotaNegara: pKota,
      website: pWebsite,
      namaPic: pPic,
      jabatanPic: pJabatan,
      kontak: pKontak,
      catatanUmum: pCatatan,
      updatedByNama: currentUserName,
    });

    if (!result.ok) {
      setProfileError(result.message);
      return;
    }

    setSavingProfile(true);
    setProfileError(null);
    await onSavePrincipal(
      result.record,
      `Informasi principal "${result.record.namaPrincipal}" berhasil diperbarui.`,
    );
    setSavingProfile(false);
    setEditingProfile(false);
  }

  async function handleSaveProduct(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || savingProduct) return;

    const result = upsertPrincipalProduct(principal, {
      id: editingProductId ?? undefined,
      namaProduk: prdNama,
      sku: prdSku,
      spesialisasi: prdSpesialisasi,
      kategoriProduk: prdKategori,
      satuan: prdSatuan,
      hargaPrincipalRp: Number(prdHargaPrincipal),
      hargaJualRp: Number(prdHargaJual || prdHargaPrincipal),
      garansiSla: prdGaransi,
      spesifikasi: prdSpek,
      catatanPerubahan: prdCatatanHarga,
      updatedByNama: currentUserName,
    });

    if (!result.ok) {
      setPrdError(result.message);
      return;
    }

    setSavingProduct(true);
    setPrdError(null);
    await onSavePrincipal(
      result.record,
      editingProductId
        ? `Produk & harga "${prdNama.trim()}" diperbarui dan dicatat ke riwayat.`
        : `Produk baru "${prdNama.trim()}" ditambahkan ke katalog principal & dicatat ke riwayat.`,
    );
    setSavingProduct(false);
    setProductFormOpen(false);
    setEditingProductId(null);
  }

  async function handleDeleteProduct(productId: string, namaProduk: string) {
    if (!canWrite) return;
    const updated = removePrincipalProduct(
      principal,
      productId,
      currentUserName,
    );
    await onSavePrincipal(
      updated,
      `Produk "${namaProduk}" dihapus dari katalog aktif dan dicatat ke riwayat.`,
    );
  }

  async function handleAppendHistory(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || savingHistory) return;

    const result = appendPrincipalHistory(principal, {
      kategori: hisKategori,
      judul: hisJudul,
      produkNama: hisProdukNama || undefined,
      detail: hisDetail,
      olehNama: currentUserName,
    });

    if (!result.ok) {
      setHisError(result.message);
      return;
    }

    setSavingHistory(true);
    setHisError(null);
    await onSavePrincipal(
      result.record,
      `Riwayat "${hisJudul.trim()}" tersimpan ke histori principal.`,
    );
    setSavingHistory(false);
    setHisJudul('');
    setHisProdukNama('');
    setHisDetail('');
  }

  const previewMargin = useMemo(() => {
    const p = Number(prdHargaPrincipal);
    const j = Number(prdHargaJual);
    if (!Number.isFinite(p) || !Number.isFinite(j) || p <= 0 || j <= 0) {
      return null;
    }
    return computeProductMarginPersen(p, j);
  }, [prdHargaPrincipal, prdHargaJual]);

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Principal ${principal.namaPrincipal}`}
      data-testid="principal-detail-panel"
      className={`fixed inset-y-0 right-0 z-40 flex flex-col border-l border-[var(--warna-border)] bg-[var(--warna-permukaan)] shadow-[var(--bayangan-elevated)] transition-[width] duration-150 ${
        expandedFull ? 'w-full' : 'w-full max-w-3xl'
      }`}
    >
      {/* Header Panel */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--warna-teks-muted)]">
            <span className="font-semibold text-[var(--warna-aksen-emas)]">
              {getPrincipalTierLabel(principal.tierKemitraan)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{principal.kotaNegara}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${getStatusTextClass(principal.statusKerjasama)}`}>
              {getPrincipalStatusLabel(principal.statusKerjasama)}
            </span>
          </div>
          <h2 className="mt-1 truncate text-lg font-semibold text-[var(--warna-teks-utama)]">
            {principal.namaPrincipal}
          </h2>
          <p className="mt-0.5 truncate text-xs text-[var(--warna-teks-sekunder)]">
            {principal.kategoriUtama}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {canWrite && activeTab === 'info' && (
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 text-xs font-medium text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editingProfile ? 'Batal Edit' : 'Edit Info'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpandedFull((v) => !v)}
            aria-label={
              expandedFull ? 'Perkecil panel detail' : 'Perbesar panel penuh'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
          >
            {expandedFull ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => onRequestDelete(principal)}
              aria-label={`Hapus principal ${principal.namaPrincipal}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--warna-border-kuat)] bg-transparent text-[var(--warna-teks-utama)] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail principal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--warna-border-kuat)] bg-transparent text-[var(--warna-teks-utama)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tab Navigasi Panel */}
      <div
        role="tablist"
        aria-label="Bagian informasi principal"
        className="flex flex-wrap items-center gap-1.5 border-b border-[var(--warna-border)] bg-[var(--warna-latar)] px-5 py-2.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'info'}
          onClick={() => onChangeTab('info')}
          className={`whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'info'
              ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
              : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
          }`}
        >
          Informasi Principal
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'produk'}
          onClick={() => onChangeTab('produk')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
            activeTab === 'produk'
              ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
              : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
          }`}
        >
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Produk &amp; Harga ({principal.produk.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'riwayat'}
          onClick={() => onChangeTab('riwayat')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
            activeTab === 'riwayat'
              ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
              : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Riwayat / History ({principal.riwayat.length})</span>
        </button>
      </div>

      {/* Isi Panel */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {activeTab === 'info' && (
          <div className="space-y-6">
            {editingProfile ? (
              <form
                onSubmit={handleSaveProfile}
                className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-4"
              >
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Perbarui Informasi &amp; Status Principal
                </h3>
                {profileError && <Alert variant="error">{profileError}</Alert>}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Input
                    label="Nama Perusahaan / Principal"
                    name="editNamaPrincipal"
                    required
                    value={pNama}
                    onChange={(e) => setPNama(e.target.value)}
                  />
                  <Input
                    label="Kategori / Lini Produk Utama"
                    name="editKategoriUtama"
                    required
                    value={pKategori}
                    onChange={(e) => setPKategori(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Select
                    label="Tier Kemitraan"
                    name="editTierKemitraan"
                    value={pTier}
                    onChange={(e) => setPTier(e.target.value as PrincipalTier)}
                    options={PRINCIPAL_TIER_OPTIONS.map((t) => ({
                      value: t.value,
                      label: t.label,
                    }))}
                  />
                  <Select
                    label="Status Kerjasama"
                    name="editStatusKerjasama"
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as PrincipalStatus)}
                    options={PRINCIPAL_STATUS_OPTIONS.map((s) => ({
                      value: s.value,
                      label: s.label,
                    }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Input
                    label="Kota / Negara"
                    name="editKotaNegara"
                    required
                    value={pKota}
                    onChange={(e) => setPKota(e.target.value)}
                  />
                  <Input
                    label="Website / Portal (Opsional)"
                    name="editWebsite"
                    value={pWebsite}
                    onChange={(e) => setPWebsite(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <Input
                    label="Nama PIC"
                    name="editNamaPic"
                    required
                    value={pPic}
                    onChange={(e) => setPPic(e.target.value)}
                  />
                  <Input
                    label="Jabatan PIC"
                    name="editJabatanPic"
                    value={pJabatan}
                    onChange={(e) => setPJabatan(e.target.value)}
                  />
                  <Input
                    label="Kontak Resmi"
                    name="editKontak"
                    required
                    value={pKontak}
                    onChange={(e) => setPKontak(e.target.value)}
                  />
                </div>
                <Textarea
                  label="Catatan Umum Kemitraan"
                  name="editCatatanUmum"
                  rows={3}
                  value={pCatatan}
                  onChange={(e) => setPCatatan(e.target.value)}
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingProfile(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={savingProfile}
                  >
                    Simpan Perubahan
                  </Button>
                </div>
              </form>
            ) : (
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-4">
                <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <Building2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        Fokus Kategori &amp; Produk
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)]">
                        {principal.kategoriUtama}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        Lokasi / Asal Principal
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)]">
                        {principal.kotaNegara}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <UserCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        PIC Utama
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)]">
                        {principal.namaPic} · {principal.jabatanPic}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Phone
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        Kontak Resmi
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)] tabular-nums">
                        {principal.kontak}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Briefcase
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        Tier &amp; Status Kerjasama
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)]">
                        {getPrincipalTierLabel(principal.tierKemitraan)} ·{' '}
                        <span className={getStatusTextClass(principal.statusKerjasama)}>
                          {getPrincipalStatusLabel(principal.statusKerjasama)}
                        </span>
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Globe
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-[var(--warna-teks-muted)]">
                        Portal / Website Partner
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--warna-teks-utama)] truncate max-w-[260px]">
                        {principal.website || 'Belum dicantumkan'}
                      </dd>
                    </div>
                  </div>
                </dl>

                <div className="pt-1 text-xs">
                  <p className="text-[var(--warna-teks-muted)]">
                    Catatan &amp; Ketentuan Kemitraan
                  </p>
                  <p className="mt-1 leading-relaxed text-[var(--warna-teks-sekunder)]">
                    {principal.catatanUmum || 'Belum ada catatan khusus.'}
                  </p>
                  <p className="mt-2 text-[11px] text-[var(--warna-teks-muted)] tabular-nums">
                    Didaftarkan oleh {principal.createdByNama} · Terakhir diperbarui{' '}
                    {formatDateTimeId(principal.updatedAtIso)}
                  </p>
                </div>
              </div>
            )}

            {/* Pratinjau Produk & Harga */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Ringkasan Produk &amp; Harga ({principal.produk.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeTab('produk')}
                  className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                >
                  Kelola Produk &amp; Harga →
                </button>
              </div>
              {principal.produk.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--warna-border)] p-4 text-xs text-[var(--warna-teks-sekunder)]">
                  Belum ada produk terdaftar untuk principal ini. Klik{' '}
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTab('produk');
                      openAddProductForm();
                    }}
                    className="font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                  >
                    Tambah Produk &amp; Harga
                  </button>{' '}
                  untuk mulai mencatat harga beli &amp; rekomendasi jual.
                </div>
              ) : (
                <div className="space-y-1 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-1.5">
                  {principal.produk.slice(0, 4).map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--warna-teks-utama)]">
                          {prod.namaProduk}
                        </p>
                        <p className="text-[11px] text-[var(--warna-teks-muted)]">
                          {prod.sku} · {prod.kategoriProduk} · per {prod.satuan}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold text-[var(--warna-aksen-emas)]">
                          Modal Rp {prod.hargaPrincipalRp.toLocaleString('id-ID')}
                        </p>
                        <p className="text-[11px] text-[var(--warna-teks-sekunder)]">
                          Jual Rp {prod.hargaJualRp.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pratinjau Riwayat Terbaru */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Aktivitas History Terbaru ({principal.riwayat.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeTab('riwayat')}
                  className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                >
                  Buka Semua History →
                </button>
              </div>
              <ol className="space-y-1 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-1.5">
                {principal.riwayat.slice(0, 3).map((item) => {
                  const transition = formatHistoryTransition(item);
                  return (
                    <li key={item.id} className="px-4 py-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--warna-teks-utama)]">
                          {item.judul}
                        </span>
                        <span className="text-[11px] text-[var(--warna-teks-muted)] tabular-nums">
                          {formatDateTimeId(item.createdAtIso)}
                        </span>
                      </div>
                      {transition && (
                        <p className="text-[11px] font-semibold text-[var(--warna-aksen-emas)] tabular-nums">
                          {transition}
                        </p>
                      )}
                      <p className="text-[var(--warna-teks-sekunder)] leading-relaxed">
                        {item.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}

        {activeTab === 'produk' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Daftar Produk &amp; Harga Principal
                </h3>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  Setiap penambahan produk atau perubahan harga otomatis tersimpan ke riwayat history principal.
                </p>
              </div>
              {canWrite && !productFormOpen && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openAddProductForm}
                  data-testid="btn-tambah-produk-principal"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah Produk &amp; Harga</span>
                </Button>
              )}
            </div>

            {productFormOpen && canWrite && (
              <form
                onSubmit={handleSaveProduct}
                data-testid="form-produk-principal"
                className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                    {editingProductId
                      ? 'Perbarui Produk & Harga'
                      : 'Tambah Produk Baru dari Principal'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setProductFormOpen(false);
                      setEditingProductId(null);
                    }}
                    className="text-xs text-[var(--warna-teks-muted)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>

                {prdError && <Alert variant="error">{prdError}</Alert>}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Nama Produk"
                    name="prdNama"
                    required
                    value={prdNama}
                    onChange={(e) => setPrdNama(e.target.value)}
                    placeholder="Contoh: IFP Smart Board 86 Inch 4K"
                  />
                  <Input
                    label="SKU / Kode Model (Opsional)"
                    name="prdSku"
                    value={prdSku}
                    onChange={(e) => setPrdSku(e.target.value)}
                    placeholder="Contoh: IC-IFP86-PRO"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select
                    label="Spesialisasi"
                    name="prdSpesialisasi"
                    value={prdSpesialisasi}
                    onChange={(e) =>
                      setPrdSpesialisasi(e.target.value as MitraSpesialisasi)
                    }
                    options={MITRA_SPESIALISASI_OPTIONS.map((s) => ({
                      value: s.value,
                      label: s.label,
                    }))}
                  />
                  <Input
                    label="Sub-lini / Tipe (Opsional)"
                    name="prdKategori"
                    value={prdKategori}
                    onChange={(e) => setPrdKategori(e.target.value)}
                    placeholder="Contoh: Hardware Pendidikan / Server / Mesin Cetak"
                  />
                  <Input
                    label="Satuan Harga"
                    name="prdSatuan"
                    required
                    value={prdSatuan}
                    onChange={(e) => setPrdSatuan(e.target.value)}
                    placeholder="Unit / Paket / Lisensi / Bulan"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <CurrencyInput
                    label="Harga Principal / Beli (Rp)"
                    name="prdHargaPrincipal"
                    min={1}
                    required
                    value={prdHargaPrincipal}
                    onValueChange={(raw) => setPrdHargaPrincipal(raw)}
                    placeholder="24.500.000"
                  />
                  <CurrencyInput
                    label="Harga Jual Rekomendasi GMG (Rp)"
                    name="prdHargaJual"
                    min={0}
                    required
                    value={prdHargaJual}
                    onValueChange={(raw) => setPrdHargaJual(raw)}
                    placeholder="32.500.000"
                    hint={
                      previewMargin !== null
                        ? `Estimasi gross margin: ${previewMargin}%`
                        : undefined
                    }
                  />
                </div>

                <Input
                  label="Garansi / SLA / Lead Time (Opsional)"
                  name="prdGaransi"
                  value={prdGaransi}
                  onChange={(e) => setPrdGaransi(e.target.value)}
                  placeholder="Contoh: Garansi 3 Tahun On-Site / Lead time 7 hari kerja"
                />

                <Textarea
                  label="Spesifikasi Ringkas (Opsional)"
                  name="prdSpek"
                  rows={2}
                  value={prdSpek}
                  onChange={(e) => setPrdSpek(e.target.value)}
                  placeholder="Ringkasan spesifikasi teknis, MOQ, atau kelengkapan..."
                />

                <Input
                  label={
                    editingProductId
                      ? 'Catatan Alasan Perubahan Harga / Spesifikasi (Opsional)'
                      : 'Catatan Penambahan Produk (Opsional)'
                  }
                  name="prdCatatanHarga"
                  value={prdCatatanHarga}
                  onChange={(e) => setPrdCatatanHarga(e.target.value)}
                  placeholder="Contoh: Penyesuaian kurs / promo komitmen pembelian 10 unit..."
                />

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setProductFormOpen(false);
                      setEditingProductId(null);
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={savingProduct}
                    data-testid="btn-simpan-produk-principal"
                  >
                    {editingProductId
                      ? 'Simpan Perubahan & Catat Riwayat'
                      : 'Simpan Produk'}
                  </Button>
                </div>
              </form>
            )}

            {principal.produk.length === 0 ? (
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-6 text-center text-xs text-[var(--warna-teks-sekunder)]">
                Belum ada produk yang didaftarkan pada principal ini.
              </div>
            ) : (
              <div
                className="space-y-2 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-2"
                data-testid="principal-product-list"
              >
                {principal.produk.map((prod) => {
                  const margin = computeProductMarginPersen(
                    prod.hargaPrincipalRp,
                    prod.hargaJualRp,
                  );
                  return (
                    <div
                      key={prod.id}
                      data-testid={`principal-product-item-${prod.id}`}
                      className="p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--warna-teks-muted)]">
                            <span className="font-mono font-semibold text-[var(--warna-aksen-emas)]">
                              {prod.sku}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[var(--warna-teks-utama)]">
                              {getMitraSpesialisasiLabel(
                                resolveProductSpesialisasi(prod),
                              )}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Satuan: {prod.satuan}</span>
                          </div>
                          <h4 className="mt-1 text-sm font-semibold text-[var(--warna-teks-utama)]">
                            {prod.namaProduk}
                          </h4>
                          {prod.spesifikasi && (
                            <p className="mt-1 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                              {prod.spesifikasi}
                            </p>
                          )}
                          {prod.garansiSla && (
                            <p className="mt-1 text-[11px] text-[var(--warna-teks-muted)]">
                              SLA / Garansi: {prod.garansiSla}
                            </p>
                          )}
                        </div>

                        {canWrite && (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProductForm(prod)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--warna-border-kuat)] bg-transparent px-2 text-[11px] font-semibold text-[var(--warna-teks-utama)] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit Harga</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteProduct(prod.id, prod.namaProduk)
                              }
                              aria-label={`Hapus produk ${prod.namaProduk}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--warna-border-kuat)] bg-transparent text-[var(--warna-teks-utama)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1 text-xs sm:grid-cols-3">
                        <div>
                          <p className="text-[11px] text-[var(--warna-teks-muted)]">
                            Harga Principal (Modal)
                          </p>
                          <p className="mt-0.5 font-semibold text-[var(--warna-aksen-emas)] tabular-nums">
                            Rp {prod.hargaPrincipalRp.toLocaleString('id-ID')}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--warna-teks-muted)]">
                            Harga Jual Rekomendasi
                          </p>
                          <p className="mt-0.5 font-semibold text-[var(--warna-teks-utama)] tabular-nums">
                            Rp {prod.hargaJualRp.toLocaleString('id-ID')}
                          </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <p className="text-[11px] text-[var(--warna-teks-muted)]">
                            Estimasi Margin &amp; Update
                          </p>
                          <p className="mt-0.5 font-medium text-[var(--warna-sukses)] tabular-nums">
                            {margin !== null ? `${margin}%` : '—'}{' '}
                            <span className="text-[11px] font-normal text-[var(--warna-teks-muted)]">
                              · {formatTanggalSingkatWib(prod.updatedAtIso)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'riwayat' && (
          <div className="space-y-5">
            {canWrite && (
              <form
                onSubmit={handleAppendHistory}
                data-testid="form-history-principal"
                className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-3.5"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                    Catat Aktivitas / History Principal Baru
                  </h3>
                  <p className="text-xs text-[var(--warna-teks-sekunder)]">
                    Catatan baru akan tersimpan berurutan tanpa menimpa riwayat harga atau negosiasi sebelumnya.
                  </p>
                </div>

                {hisError && <Alert variant="error">{hisError}</Alert>}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Jenis Aktivitas"
                    name="hisKategori"
                    value={hisKategori}
                    onChange={(e) =>
                      setHisKategori(e.target.value as PrincipalHistoryKategori)
                    }
                    options={PRINCIPAL_HISTORY_KATEGORI_OPTIONS.map((k) => ({
                      value: k.value,
                      label: k.label,
                    }))}
                  />
                  <Input
                    label="Produk Terkait (Opsional)"
                    name="hisProdukNama"
                    value={hisProdukNama}
                    onChange={(e) => setHisProdukNama(e.target.value)}
                    placeholder="Contoh: IFP Smart Board 75"
                  />
                </div>

                <Input
                  label="Judul Ringkas Aktivitas"
                  name="hisJudul"
                  required
                  value={hisJudul}
                  onChange={(e) => setHisJudul(e.target.value)}
                  placeholder="Contoh: Negosiasi TOP 30 hari & diskon pembelian Q2"
                />

                <Textarea
                  label="Keterangan / Hasil Pembahasan"
                  name="hisDetail"
                  rows={2}
                  required
                  value={hisDetail}
                  onChange={(e) => setHisDetail(e.target.value)}
                  placeholder="Catat hasil rapat, kesepakatan harga baru, nomor PO, atau kendala pengiriman..."
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={savingHistory}
                    data-testid="btn-simpan-history-principal"
                  >
                    Simpan ke History
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Record History Principal ({filteredHistory.length})
                </h3>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('semua')}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      historyFilter === 'semua'
                        ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                        : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('pembaruan_harga')}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      historyFilter === 'pembaruan_harga'
                        ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                        : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    Harga
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('negosiasi')}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      historyFilter === 'negosiasi'
                        ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                        : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    Negosiasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('pembelian_po')}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      historyFilter === 'pembelian_po'
                        ? 'border-[var(--warna-aksen-emas-bg)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                        : 'border-transparent text-[var(--warna-teks-sekunder)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    PO
                  </button>
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <p className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-5 text-center text-xs text-[var(--warna-teks-sekunder)]">
                  Belum ada catatan pada kategori ini.
                </p>
              ) : (
                <ol
                  data-testid="principal-history-list"
                  className="space-y-2 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-2"
                >
                  {filteredHistory.map((entry, idx) => {
                    const orderNumber = filteredHistory.length - idx;
                    const transition = formatHistoryTransition(entry);
                    return (
                      <li
                        key={entry.id}
                        data-testid={`principal-history-item-${idx}`}
                        className="p-4 space-y-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--warna-teks-muted)]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold text-[var(--warna-teks-utama)] tabular-nums">
                              #{orderNumber}
                              {idx === 0 ? ' (Terkini)' : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[var(--warna-aksen-emas)]">
                              {getPrincipalHistoryKategoriLabel(entry.kategori)}
                            </span>
                            {entry.produkNama && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[var(--warna-teks-utama)]">
                                  {entry.produkNama}
                                </span>
                              </>
                            )}
                          </div>
                          <span className="tabular-nums">
                            {formatDateTimeId(entry.createdAtIso)}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                          {entry.judul}
                        </p>

                        {transition && (
                          <p className="text-xs font-semibold text-[var(--warna-aksen-emas)] tabular-nums">
                            {transition}
                          </p>
                        )}

                        <p className="leading-relaxed text-[var(--warna-teks-sekunder)]">
                          {entry.detail}
                        </p>

                        <p className="text-[11px] text-[var(--warna-teks-muted)]">
                          Dicatat oleh: {entry.olehNama}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
