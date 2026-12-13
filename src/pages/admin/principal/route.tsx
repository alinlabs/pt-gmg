import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  Download,
  ExternalLink,
  Search,
} from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components';
import { BLUEPRINT_PRINCIPAL_SEED } from '@/data/principal-seed';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
import {
  deleteLocalPrincipal,
  loadOrSeedPrincipals,
  saveLocalPrincipal,
} from '@/services/local-portal-db';
import {
  PRINCIPAL_STATUS_OPTIONS,
  PRINCIPAL_TIER_OPTIONS,
  buildPrincipalCsv,
  computePrincipalPriceRange,
  computePrincipalSummary,
  createPrincipalRecord,
  filterPrincipalRecords,
  getPrincipalStatusLabel,
  getPrincipalTierLabel,
  sortPrincipalLatestFirst,
} from '@/services/principal-logic';
import type {
  PrincipalRecord,
  PrincipalStatus,
  PrincipalTier,
} from '@/types/blueprint';
import {
  PrincipalDetailPanel,
  type PrincipalPanelTab,
} from './components/principal-detail-panel';

export function meta() {
  return adminNoIndexMeta('Database Principal, Produk & Harga');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'operations:read');
  const canWrite =
    canPerformAdminAction(session.user, 'crm:write') ||
    canPerformAdminAction(session.user, 'operations:write');

  return {
    user: session.user,
    initialSeed: BLUEPRINT_PRINCIPAL_SEED,
    canWrite,
  };
}

function getStatusClass(status: PrincipalStatus): string {
  if (status === 'mou_kontrak' || status === 'aktif') {
    return 'text-[var(--warna-sukses)]';
  }
  if (status === 'evaluasi') {
    return 'text-[var(--warna-peringatan)]';
  }
  return 'text-[var(--warna-teks-muted)]';
}

export default function AdminPrincipalPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, initialSeed, canWrite } = loaderData;

  const [records, setRecords] = useState<PrincipalRecord[]>([...initialSeed]);
  const [loadedLocal, setLoadedLocal] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTier, setFilterTier] = useState<PrincipalTier | 'semua'>(
    'semua',
  );
  const [filterStatus, setFilterStatus] = useState<PrincipalStatus | 'semua'>(
    'semua',
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPrincipalId, setSelectedPrincipalId] = useState<string | null>(
    () => searchParams.get('principal'),
  );
  const [activeTab, setActiveTab] = useState<PrincipalPanelTab>(() => {
    const t = searchParams.get('tab');
    if (t === 'produk' || t === 'riwayat' || t === 'info') {
      return t;
    }
    return 'info';
  });

  // Modal Tambah Principal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newNama, setNewNama] = useState('');
  const [newKategori, setNewKategori] = useState('');
  const [newTier, setNewTier] = useState<PrincipalTier>('distributor_resmi');
  const [newStatus, setNewStatus] = useState<PrincipalStatus>('aktif');
  const [newKota, setNewKota] = useState('');
  const [newWebsite, setNewWebsite] = useState('');
  const [newPic, setNewPic] = useState('');
  const [newJabatan, setNewJabatan] = useState('');
  const [newKontak, setNewKontak] = useState('');
  const [newCatatan, setNewCatatan] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PrincipalRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedPrincipals(initialSeed).then((items) => {
      if (!active) return;
      setRecords(sortPrincipalLatestFirst(items));
      setLoadedLocal(true);
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  useEffect(() => {
    const paramId = searchParams.get('principal');
    if (paramId) {
      setSelectedPrincipalId(paramId);
    }
  }, [searchParams]);

  const summary = useMemo(() => computePrincipalSummary(records), [records]);

  const filteredRecords = useMemo(
    () =>
      filterPrincipalRecords(records, {
        q: searchQuery,
        tier: filterTier,
        status: filterStatus,
      }),
    [records, searchQuery, filterTier, filterStatus],
  );

  const selectedPrincipal = useMemo(
    () => records.find((r) => r.id === selectedPrincipalId) ?? null,
    [records, selectedPrincipalId],
  );

  function openPrincipalDetail(
    principalId: string,
    tab: PrincipalPanelTab = 'info',
  ) {
    setSelectedPrincipalId(principalId);
    setActiveTab(tab);
  }

  function closePrincipalDetail() {
    setSelectedPrincipalId(null);
    if (searchParams.has('principal') || searchParams.has('tab')) {
      const next = new URLSearchParams(searchParams);
      next.delete('principal');
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  }

  async function handleSavePrincipal(
    updated: PrincipalRecord,
    message: string,
  ) {
    await saveLocalPrincipal(updated);
    setRecords((prev) =>
      sortPrincipalLatestFirst(
        prev.map((item) => (item.id === updated.id ? updated : item)),
      ),
    );
    setFeedback({ ok: true, message });
  }

  async function handleCreatePrincipal(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isCreating) return;

    const result = createPrincipalRecord({
      namaPrincipal: newNama,
      kategoriUtama: newKategori,
      tierKemitraan: newTier,
      statusKerjasama: newStatus,
      kotaNegara: newKota,
      website: newWebsite,
      namaPic: newPic,
      jabatanPic: newJabatan,
      kontak: newKontak,
      catatanUmum: newCatatan,
      createdByNama: user.nama,
    });

    if (!result.ok) {
      setAddError(result.message);
      return;
    }

    setIsCreating(true);
    setAddError(null);
    await saveLocalPrincipal(result.record);
    setRecords((prev) => sortPrincipalLatestFirst([result.record, ...prev]));
    setNewNama('');
    setNewKategori('');
    setNewKota('');
    setNewWebsite('');
    setNewPic('');
    setNewJabatan('');
    setNewKontak('');
    setNewCatatan('');
    setIsCreating(false);
    setAddModalOpen(false);
    setSelectedPrincipalId(result.record.id);
    setActiveTab('produk');
    setFeedback({
      ok: true,
      message: `Principal "${result.record.namaPrincipal}" ditambahkan. Silakan input daftar produk & harga di panel kanan.`,
    });
  }

  async function confirmDeletePrincipal() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    await deleteLocalPrincipal(deleteTarget.id);
    setRecords((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    if (selectedPrincipalId === deleteTarget.id) {
      closePrincipalDetail();
    }
    setFeedback({
      ok: true,
      message: `Data principal "${deleteTarget.namaPrincipal}" telah dihapus.`,
    });
    setDeleteTarget(null);
    setIsDeleting(false);
  }

  function handleExportCsv() {
    const csv = buildPrincipalCsv(filteredRecords);
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `database-principal-gmg-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({
      ok: true,
      message: `Berhasil mengekspor ${filteredRecords.length} principal ke CSV.`,
    });
  }

  return (
    <AdminLayout
      fullWidth
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Principal & Produk' },
      ]}
      title="Database Principal & Produk"
      subtitle="Mitra pabrik, katalog harga beli/jual & histori negosiasi"
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </Button>
          {canWrite && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setAddError(null);
                setAddModalOpen(true);
              }}
              data-testid="btn-tambah-principal"
            >
              Tambah Principal
            </Button>
          )}
        </div>
      }
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Ringkasan KPI Principal */}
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

      {/* Bar Pencarian & Filter */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="cari-principal"
              className="mb-1.5 block text-sm font-medium text-[var(--warna-teks-utama)]"
            >
              Cari Principal, Produk, SKU, atau History
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--warna-teks-muted)]"
                aria-hidden="true"
              />
              <input
                id="cari-principal"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama principal, merek produk, SKU, PIC, atau catatan harga..."
                className="min-h-11 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] pl-9 pr-3 text-sm text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] outline-none focus:outline-none focus-visible:outline-none focus:border-[var(--warna-aksen-emas)]"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <Select
              label="Filter Tier Kemitraan"
              name="filter-tier"
              value={filterTier}
              onChange={(e) =>
                setFilterTier(e.target.value as PrincipalTier | 'semua')
              }
              options={[
                { value: 'semua', label: 'Semua Tier Kemitraan' },
                ...PRINCIPAL_TIER_OPTIONS.map((t) => ({
                  value: t.value,
                  label: t.label,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Filter Status Kerjasama"
              name="filter-status"
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as PrincipalStatus | 'semua')
              }
              options={[
                { value: 'semua', label: 'Semua Status' },
                ...PRINCIPAL_STATUS_OPTIONS.map((s) => ({
                  value: s.value,
                  label: s.label,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-1 flex justify-end">
            {(searchQuery ||
              filterTier !== 'semua' ||
              filterStatus !== 'semua') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFilterTier('semua');
                  setFilterStatus('semua');
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Tabel Principal */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-4 py-3 text-xs">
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
                          onClick={() => openPrincipalDetail(item.id, 'info')}
                          className="text-left font-semibold text-[var(--warna-teks-utama)] hover:text-[var(--warna-aksen-emas)] cursor-pointer leading-snug"
                        >
                          {item.namaPrincipal}
                        </button>
                        <p className="mt-0.5 text-[11px] text-[var(--warna-teks-muted)]">
                          {item.kotaNegara}
                        </p>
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
                        <p className="mt-0.5 truncate text-[11px] text-[var(--warna-teks-sekunder)] tabular-nums" title={item.kontak}>
                          {item.kontak}
                        </p>
                      </td>

                      <td className="border-r border-[var(--warna-border)] px-3 py-3 align-top max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => openPrincipalDetail(item.id, 'produk')}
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
                          onClick={() => openPrincipalDetail(item.id, 'riwayat')}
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
                          onClick={() => openPrincipalDetail(item.id, 'info')}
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

      {/* Panel Detail Principal di Sisi Kanan */}
      {selectedPrincipal && (
        <>
          <div
            className="fixed inset-0 z-30 bg-[var(--backdrop-overlay)]/40"
            onClick={closePrincipalDetail}
            aria-hidden="true"
          />
          <PrincipalDetailPanel
            principal={selectedPrincipal}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            canWrite={canWrite}
            currentUserName={user.nama}
            onSavePrincipal={handleSavePrincipal}
            onRequestDelete={(target) => setDeleteTarget(target)}
            onClose={closePrincipalDetail}
          />
        </>
      )}

      {/* Modal Tambah Principal Baru */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Tambah Principal / Mitra Produk Baru"
        description="Catat profil distributor, pabrik OEM, atau supplier beserta kontak PIC-nya. Setelah disimpan, Anda dapat langsung menambahkan katalog produk, harga, dan catatan riwayat."
        size="lg"
      >
        <form onSubmit={handleCreatePrincipal} className="space-y-4">
          {addError && <Alert variant="error">{addError}</Alert>}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Nama Principal / Pabrik"
              name="namaPrincipal"
              required
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Contoh: PT Sinar Teknologi Nusantara"
            />
            <Input
              label="Kategori / Lini Produk Utama"
              name="kategoriUtama"
              required
              value={newKategori}
              onChange={(e) => setNewKategori(e.target.value)}
              placeholder="Contoh: Server, Networking & CCTV Enterprise"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Select
              label="Tier Kemitraan"
              name="tierKemitraan"
              value={newTier}
              onChange={(e) => setNewTier(e.target.value as PrincipalTier)}
              options={PRINCIPAL_TIER_OPTIONS.map((t) => ({
                value: t.value,
                label: t.label,
              }))}
            />
            <Select
              label="Status Kerjasama"
              name="statusKerjasama"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as PrincipalStatus)}
              options={PRINCIPAL_STATUS_OPTIONS.map((s) => ({
                value: s.value,
                label: s.label,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Kota / Negara"
              name="kotaNegara"
              required
              value={newKota}
              onChange={(e) => setNewKota(e.target.value)}
              placeholder="Contoh: Jakarta Selatan, Indonesia"
            />
            <Input
              label="Website / Portal Partner (Opsional)"
              name="website"
              value={newWebsite}
              onChange={(e) => setNewWebsite(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Input
              label="Nama PIC"
              name="namaPic"
              required
              value={newPic}
              onChange={(e) => setNewPic(e.target.value)}
              placeholder="Contoh: Aditya Pratama"
            />
            <Input
              label="Jabatan PIC"
              name="jabatanPic"
              value={newJabatan}
              onChange={(e) => setNewJabatan(e.target.value)}
              placeholder="Account Manager"
            />
            <Input
              label="Kontak Resmi"
              name="kontak"
              required
              value={newKontak}
              onChange={(e) => setNewKontak(e.target.value)}
              placeholder="0812-xxxx / email"
            />
          </div>

          <Textarea
            label="Catatan Awal Kemitraan (Opsional)"
            name="catatanUmum"
            rows={2}
            value={newCatatan}
            onChange={(e) => setNewCatatan(e.target.value)}
            placeholder="Syarat TOP, minimum order, dukungan TKDN/OEM, atau syarat registrasi proyek..."
          />

          <div className="flex justify-end gap-2.5 border-t border-[var(--warna-border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={isCreating}>
              Simpan Principal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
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
            onClick={() => setDeleteTarget(null)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={isDeleting}
            onClick={confirmDeletePrincipal}
          >
            Ya, Hapus Permanen
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
