import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Plus,
  Search,
  Send,
  Users,
  XCircle,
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
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  deleteLocalPelanggan,
  loadOrSeedPelanggan,
  saveLocalPelanggan,
} from '@/services/local-portal-db';
import {
  PELANGGAN_PROJECT_COLUMNS,
  PELANGGAN_STATUS_OPTIONS,
  buildPelangganCsv,
  computePelangganSummary,
  createPelangganRecord,
  filterPelangganRecords,
  sortPelangganLatestFirst,
} from '@/services/pelanggan-logic';
import type {
  PelangganProjectKey,
  PelangganProjectStatus,
  PelangganRecord,
} from '@/types/blueprint';
import { PelangganDetailPanel } from './components/pelanggan-detail-panel';
import { PelangganProjectCellButton } from './components/status-badge';

export function meta() {
  return adminNoIndexMeta('Database Pelanggan & Checklist Project');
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
    initialSeed: BLUEPRINT_PELANGGAN_SEED,
    canWrite,
  };
}

export default function AdminPelangganPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, initialSeed, canWrite } = loaderData;

  const [records, setRecords] = useState<PelangganRecord[]>([...initialSeed]);
  const [loadedLocal, setLoadedLocal] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterProjectKey, setFilterProjectKey] = useState<
    PelangganProjectKey | 'semua'
  >('semua');
  const [filterProjectStatus, setFilterProjectStatus] = useState<
    PelangganProjectStatus | 'semua'
  >('semua');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  );
  const [focusedProject, setFocusedProject] = useState<
    PelangganProjectKey | 'semua'
  >('semua');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newNama, setNewNama] = useState('');
  const [newIndustri, setNewIndustri] = useState('');
  const [newKontak, setNewKontak] = useState('');
  const [newPic, setNewPic] = useState('');
  const [newJabatan, setNewJabatan] = useState('');
  const [newCatatan, setNewCatatan] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PelangganRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedPelanggan(initialSeed).then((items) => {
      if (!active) return;
      setRecords(sortPelangganLatestFirst(items));
      setLoadedLocal(true);
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const summary = useMemo(() => computePelangganSummary(records), [records]);

  const filteredRecords = useMemo(
    () =>
      filterPelangganRecords(records, {
        q: searchQuery,
        projectKey: filterProjectKey,
        projectStatus: filterProjectStatus,
      }),
    [records, searchQuery, filterProjectKey, filterProjectStatus],
  );

  const selectedCustomer = useMemo(
    () => records.find((r) => r.id === selectedCustomerId) ?? null,
    [records, selectedCustomerId],
  );

  function openCustomerDetail(
    customerId: string,
    projectKey: PelangganProjectKey | 'semua' = 'semua',
  ) {
    setSelectedCustomerId(customerId);
    setFocusedProject(projectKey);
  }

  async function handleSaveCustomer(
    updated: PelangganRecord,
    message: string,
  ) {
    await saveLocalPelanggan(updated);
    setRecords((prev) =>
      sortPelangganLatestFirst(
        prev.map((item) => (item.id === updated.id ? updated : item)),
      ),
    );
    setFeedback({ ok: true, message });
  }

  async function handleCreateCustomer(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || isCreating) return;

    const result = createPelangganRecord({
      namaPelanggan: newNama,
      industriPerusahaan: newIndustri,
      kontak: newKontak,
      namaPic: newPic,
      jabatanPic: newJabatan,
      catatanUmum: newCatatan,
      createdByNama: user.nama,
    });

    if (!result.ok) {
      setAddError(result.message);
      return;
    }

    setIsCreating(true);
    setAddError(null);
    await saveLocalPelanggan(result.record);
    setRecords((prev) => sortPelangganLatestFirst([result.record, ...prev]));
    setNewNama('');
    setNewIndustri('');
    setNewKontak('');
    setNewPic('');
    setNewJabatan('');
    setNewCatatan('');
    setIsCreating(false);
    setAddModalOpen(false);
    setSelectedCustomerId(result.record.id);
    setFocusedProject('semua');
    setFeedback({
      ok: true,
      message: `Pelanggan baru "${result.record.namaPelanggan}" berhasil ditambahkan ke database. Silakan isi progres penawaran pada panel kanan.`,
    });
  }

  async function confirmDeleteCustomer() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    await deleteLocalPelanggan(deleteTarget.id);
    setRecords((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    if (selectedCustomerId === deleteTarget.id) {
      setSelectedCustomerId(null);
    }
    setFeedback({
      ok: true,
      message: `Data pelanggan "${deleteTarget.namaPelanggan}" telah dihapus.`,
    });
    setDeleteTarget(null);
    setIsDeleting(false);
  }

  function handleExportCsv() {
    const csv = buildPelangganCsv(filteredRecords);
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `database-pelanggan-gmg-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({
      ok: true,
      message: `Berhasil mengekspor ${filteredRecords.length} baris database pelanggan ke CSV.`,
    });
  }

  return (
    <AdminLayout
      fullWidth
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Database Pelanggan' },
      ]}
      title="Database Pelanggan & Checklist Project"
      subtitle="Pantau profil perusahaan klien, kontak PIC, status penawaran 6 lini produk (CRM, HRIS, Finance, IT Produk, Cetakan, Printing Mesin), dan rincian progres."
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
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Pelanggan</span>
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

      {/* Ringkasan KPI Pipeline Pelanggan */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Total Pelanggan
            </p>
            <Users
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.totalPelanggan}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            {loadedLocal ? 'Tersimpan di browser' : 'Memuat data...'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Sudah Ditawarkan
            </p>
            <Send
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.ditawarkan}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            Project menunggu respon
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Dalam Proses
            </p>
            <Clock
              className="h-4 w-4 text-[var(--warna-peringatan)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.proses}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            Demo / survei / negosiasi
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Deal / Disetujui
            </p>
            <CheckCircle2
              className="h-4 w-4 text-[var(--warna-sukses)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-sukses)]">
            {summary.disetujui}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)] tabular-nums">
            Nilai Rp {summary.totalEstimasiDealRp.toLocaleString('id-ID')}
          </p>
        </Card>

        <Card className="p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">Ditolak</p>
            <XCircle
              className="h-4 w-4 text-[var(--warna-error)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
            {summary.ditolak}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--warna-teks-sekunder)]">
            Tercatat alasan &amp; tindak lanjut
          </p>
        </Card>
      </div>

      {/* Bar Filter & Pencarian */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="cari-pelanggan"
              className="mb-1.5 block text-sm font-medium text-[var(--warna-teks-utama)]"
            >
              Cari Pelanggan, PIC, atau Progres
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--warna-teks-muted)]"
                aria-hidden="true"
              />
              <input
                id="cari-pelanggan"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama PT, industri, PIC, kontak, atau progres..."
                className="min-h-11 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] pl-9 pr-3 text-sm text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] focus:border-[var(--warna-aksen-emas)] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <Select
              label="Filter Kolom Project"
              name="filter-project-key"
              value={filterProjectKey}
              onChange={(e) =>
                setFilterProjectKey(
                  e.target.value as PelangganProjectKey | 'semua',
                )
              }
              options={[
                { value: 'semua', label: 'Semua Lini Project' },
                ...PELANGGAN_PROJECT_COLUMNS.map((c) => ({
                  value: c.key,
                  label: c.label,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Filter Status Opsi"
              name="filter-project-status"
              value={filterProjectStatus}
              onChange={(e) =>
                setFilterProjectStatus(
                  e.target.value as PelangganProjectStatus | 'semua',
                )
              }
              options={[
                { value: 'semua', label: 'Semua Status Penawaran' },
                ...PELANGGAN_STATUS_OPTIONS.map((s) => ({
                  value: s.value,
                  label: s.label,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-1 flex justify-end">
            {(searchQuery ||
              filterProjectKey !== 'semua' ||
              filterProjectStatus !== 'semua') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFilterProjectKey('semua');
                  setFilterProjectStatus('semua');
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Tabel Database Pelanggan */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--warna-teks-utama)]">
            <Building2
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
            <span className="tabular-nums">
              Menampilkan {filteredRecords.length} dari {records.length}{' '}
              Pelanggan
            </span>
          </div>
          <p className="text-[var(--warna-teks-sekunder)]">
            Klik baris atau kotak status project untuk membuka panel detail penuh di sisi kanan.
          </p>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
              Tidak ada data pelanggan yang sesuai dengan filter saat ini.
            </p>
            <p className="text-xs text-[var(--warna-teks-sekunder)]">
              Ubah kata kunci pencarian atau tambahkan pelanggan baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[820px] border-collapse text-left text-xs"
              data-testid="pelanggan-table"
            >
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th
                    rowSpan={2}
                    className="border-r border-[var(--warna-border)] px-2.5 py-2.5 font-semibold align-bottom"
                  >
                    Nama Pelanggan
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-[var(--warna-border)] px-2 py-2.5 font-semibold align-bottom"
                  >
                    Industri
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-[var(--warna-border)] px-2 py-2.5 font-semibold align-bottom"
                  >
                    Kontak
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-[var(--warna-border)] px-2 py-2.5 font-semibold align-bottom"
                  >
                    Nama PIC
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-[var(--warna-border)] px-2 py-2.5 font-semibold align-bottom"
                  >
                    Jabatan PIC
                  </th>
                  <th
                    colSpan={6}
                    className="border-b border-r border-[var(--warna-border)] px-2 py-2 text-center font-semibold text-[var(--warna-aksen-emas)]"
                  >
                    Checklist Project (Klik untuk Opsi &amp; Detail Progress)
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2.5 text-center font-semibold align-bottom"
                  >
                    Detail
                  </th>
                </tr>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  {PELANGGAN_PROJECT_COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      className="border-r border-[var(--warna-border)] px-1 py-1.5 text-center text-[11px] font-semibold leading-tight"
                    >
                      {col.shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((item) => {
                  const isRowSelected = selectedCustomerId === item.id;
                  return (
                    <tr
                      key={item.id}
                      data-testid={`pelanggan-row-${item.id}`}
                      className={`border-b border-[var(--warna-border)] last:border-b-0 transition-colors ${
                        isRowSelected
                          ? 'bg-[var(--warna-aksen-emas-halus)]/60'
                          : 'hover:bg-[var(--warna-permukaan-sekunder)]/60'
                      }`}
                    >
                      <td className="border-r border-[var(--warna-border)] px-2.5 py-2.5 align-middle max-w-[130px]">
                        <button
                          type="button"
                          onClick={() => openCustomerDetail(item.id, 'semua')}
                          className="text-left font-semibold text-[var(--warna-teks-utama)] hover:text-[var(--warna-aksen-emas)] cursor-pointer leading-snug"
                        >
                          {item.namaPelanggan}
                        </button>
                      </td>
                      <td className="border-r border-[var(--warna-border)] px-2 py-2.5 text-[var(--warna-teks-sekunder)] align-middle max-w-[96px] leading-snug">
                        {item.industriPerusahaan}
                      </td>
                      <td className="border-r border-[var(--warna-border)] px-2 py-2.5 text-[var(--warna-teks-sekunder)] tabular-nums max-w-[96px] truncate align-middle" title={item.kontak}>
                        {item.kontak}
                      </td>
                      <td className="border-r border-[var(--warna-border)] px-2 py-2.5 font-medium text-[var(--warna-teks-utama)] max-w-[95px] leading-snug align-middle">
                        {item.namaPic}
                      </td>
                      <td className="border-r border-[var(--warna-border)] px-2 py-2.5 text-[var(--warna-teks-sekunder)] align-middle max-w-[95px] leading-snug">
                        {item.jabatanPic}
                      </td>
                      {PELANGGAN_PROJECT_COLUMNS.map((col) => {
                        const proj = item.projects[col.key];
                        return (
                          <td
                            key={col.key}
                            className="border-r border-[var(--warna-border)] px-1 py-2 align-middle min-w-[66px]"
                          >
                            <PelangganProjectCellButton
                              projectLabel={col.label}
                              customerName={item.namaPelanggan}
                              status={proj?.status ?? 'belum'}
                              detailProgress={proj?.detailProgress ?? ''}
                              isSelected={
                                isRowSelected && focusedProject === col.key
                              }
                              onClick={() =>
                                openCustomerDetail(item.id, col.key)
                              }
                            />
                          </td>
                        );
                      })}
                      <td className="px-1.5 py-2 text-center align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCustomerDetail(item.id, 'semua')}
                          aria-label={`Buka detail lengkap ${item.namaPelanggan}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--warna-border)] px-1.5 text-[11px] font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only sm:not-sr-only">Info</span>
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

      {/* Panel Full Detail Area Kanan */}
      {selectedCustomer && (
        <>
          <div
            className="fixed inset-0 z-30 bg-[var(--backdrop-overlay)]/40"
            onClick={() => setSelectedCustomerId(null)}
            aria-hidden="true"
          />
          <PelangganDetailPanel
            customer={selectedCustomer}
            focusedProject={focusedProject}
            onFocusProject={setFocusedProject}
            canWrite={canWrite}
            currentUserName={user.nama}
            onSaveCustomer={handleSaveCustomer}
            onRequestDelete={(target) => setDeleteTarget(target)}
            onClose={() => setSelectedCustomerId(null)}
          />
        </>
      )}

      {/* Modal Tambah Pelanggan Baru */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Tambah Pelanggan Baru"
        description="Daftarkan akun perusahaan atau instansi baru. Ke-6 checklist project (CRM, HRIS, Finance, IT Produk, Cetakan, Printing Mesin) otomatis disiapkan untuk diisi progresnya."
        size="lg"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          {addError && <Alert variant="error">{addError}</Alert>}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Nama Pelanggan / Perusahaan"
              name="namaPelanggan"
              required
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Contoh: PT Maju Sentosa Logistik"
            />
            <Input
              label="Industri Perusahaan"
              name="industriPerusahaan"
              required
              value={newIndustri}
              onChange={(e) => setNewIndustri(e.target.value)}
              placeholder="Contoh: Logistik / Manufaktur / F&B"
            />
          </div>
          <Input
            label="Kontak (No. Telepon / WhatsApp / Email)"
            name="kontak"
            required
            value={newKontak}
            onChange={(e) => setNewKontak(e.target.value)}
            placeholder="Contoh: 0812-3456-7890 / it@perusahaan.co.id"
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Nama PIC"
              name="namaPic"
              required
              value={newPic}
              onChange={(e) => setNewPic(e.target.value)}
              placeholder="Contoh: Andi Wijaya"
            />
            <Input
              label="Jabatan PIC"
              name="jabatanPic"
              required
              value={newJabatan}
              onChange={(e) => setNewJabatan(e.target.value)}
              placeholder="Contoh: IT & Procurement Manager"
            />
          </div>
          <Textarea
            label="Catatan Umum Pelanggan (Opsional)"
            name="catatanUmum"
            rows={2}
            value={newCatatan}
            onChange={(e) => setNewCatatan(e.target.value)}
            placeholder="Catatan jumlah cabang, jadwal pengadaan, atau sumber referensi..."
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
              Simpan Pelanggan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Data Pelanggan?"
        description={
          deleteTarget
            ? `Anda akan menghapus "${deleteTarget.namaPelanggan}" beserta seluruh riwayat progres ke-6 project-nya dari database.`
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
            onClick={confirmDeleteCustomer}
          >
            Ya, Hapus Permanen
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
