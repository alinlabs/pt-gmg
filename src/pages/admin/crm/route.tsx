import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import { Building2, Inbox, MapPin, ShieldCheck } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DisclosurePanel } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  listCrmForAdmin,
  upsertCrmRecordFromAdmin,
} from '@/services/blueprint-portal-store';
import { getProspekRepository } from '@/services/prospek-repository';
import type {
  BlueprintDivisiId,
  CrmKategoriRecord,
  CrmRecord,
  SkemaKomersialId,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('CRM, Mitra & GeoMarketing');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'crm:read_own');
  const url = new URL(request.url);
  const kategori = url.searchParams.get('kategori') ?? '';
  const q = url.searchParams.get('q') ?? '';

  const crmRes = listCrmForAdmin(session, { kategori, q });
  const canReadWebsiteLeads = canPerformAdminAction(session.user, 'kontak:read');
  const websiteLeads = canReadWebsiteLeads
    ? await getProspekRepository().listProspekForAdmin()
    : [];

  return {
    user: session.user,
    scope: crmRes.ok ? crmRes.scope : 'own',
    records: crmRes.ok ? crmRes.items : [],
    geoBuckets: crmRes.ok ? crmRes.geoBuckets : [],
    websiteLeads,
    canReadWebsiteLeads,
    kategoriFilter: kategori,
    searchQuery: q,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const gate = requireAdminAction(request, 'crm:write');
  if (!gate.ok) {
    return new Response(
      JSON.stringify({ ok: false, message: gate.message }),
      {
        status: gate.status,
        headers: adminNoIndexHeaders({
          'Content-Type': 'application/json; charset=utf-8',
        }),
      },
    );
  }

  const form = await request.formData();
  const res = upsertCrmRecordFromAdmin(gate.session, {
    id: String(form.get('id') ?? '').trim() || undefined,
    kategori: String(form.get('kategori') ?? 'calon_pelanggan') as CrmKategoriRecord,
    namaEntitas: String(form.get('namaEntitas') ?? ''),
    industri: String(form.get('industri') ?? ''),
    kotaProvinsi: String(form.get('kotaProvinsi') ?? ''),
    kontakPic: String(form.get('kontakPic') ?? ''),
    divisiMinat: String(form.get('divisiMinat') ?? 'gmg_technology') as BlueprintDivisiId,
    skemaMinat: String(form.get('skemaMinat') ?? 'jual_putus_tender') as SkemaKomersialId,
    statusPipeline: String(form.get('statusPipeline') ?? 'prospek_baru') as CrmRecord['statusPipeline'],
    estimasiNilaiJutaRp: Number(form.get('estimasiNilaiJutaRp') ?? 0),
    historyKerjasama: String(form.get('historyKerjasama') ?? ''),
    isPerusahaanBesar: form.get('isPerusahaanBesar') === 'on',
    apnNote: String(form.get('apnNote') ?? ''),
    dukunganMitra: String(form.get('dukunganMitra') ?? ''),
  });

  return {
    ok: res.ok,
    message: res.ok
      ? `Data CRM "${res.record.namaEntitas}" berhasil disimpan.`
      : res.message,
  };
}

const KATEGORI_LABEL: Record<CrmKategoriRecord, string> = {
  calon_pelanggan: 'Calon Pelanggan',
  pelanggan: 'Pelanggan Aktif/Selesai',
  mitra_strategis: 'Mitra Strategis / Prinsipal',
};

export default function AdminCrmPage({ loaderData }: Route.ComponentProps) {
  const {
    user,
    scope,
    records,
    geoBuckets,
    websiteLeads,
    canReadWebsiteLeads,
  } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; message: string }>();

  const [activeTab, setActiveTab] = useState<string>('database');
  const [kategoriFilter, setKategoriFilter] = useState<string>('semua');
  const [kategoriInput, setKategoriInput] =
    useState<CrmKategoriRecord>('calon_pelanggan');
  const [namaEntitas, setNamaEntitas] = useState('');
  const [industri, setIndustri] = useState('');
  const [kotaProvinsi, setKotaProvinsi] = useState('');
  const [kontakPic, setKontakPic] = useState('');
  const [divisiMinat, setDivisiMinat] =
    useState<BlueprintDivisiId>('gmg_technology');
  const [skemaMinat, setSkemaMinat] =
    useState<SkemaKomersialId>('jual_putus_tender');
  const [statusPipeline, setStatusPipeline] =
    useState<CrmRecord['statusPipeline']>('prospek_baru');
  const [estimasiNilai, setEstimasiNilai] = useState('0');
  const [historyKerjasama, setHistoryKerjasama] = useState('');
  const [isPerusahaanBesar, setIsPerusahaanBesar] = useState(false);
  const [apnNote, setApnNote] = useState('');
  const [dukunganMitra, setDukunganMitra] = useState('');

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) {
      setNamaEntitas('');
      setIndustri('');
      setKotaProvinsi('');
      setKontakPic('');
      setEstimasiNilai('0');
      setHistoryKerjasama('');
      setIsPerusahaanBesar(false);
      setApnNote('');
      setDukunganMitra('');
    }
  }, [fetcher.state, fetcher.data]);

  const displayedRecords =
    kategoriFilter === 'semua'
      ? records
      : records.filter((r) => r.kategori === kategoriFilter);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'CRM & GeoMarketing' },
      ]}
      title="Database CRM, Pelanggan + APN & GeoMarketing"
      subtitle="Manajemen Calon Pelanggan, Pelanggan (dengan Account Planning Note untuk Perusahaan Besar), Mitra Prinsipal/Supplier, dan pemetaan sebaran geografis."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-4 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className="h-4 w-4 text-[var(--warna-aksen-emas)] shrink-0"
            aria-hidden="true"
          />
          <span>
            Mode Visibilitas Peran:{' '}
            <strong className="text-[var(--warna-teks-utama)]">
              {scope === 'all'
                ? 'Manajemen / Direktur — Melihat & Mengelola Seluruh Data CRM & GeoMarketing Tim'
                : 'Sales / Editor — Hanya Melihat & Mengisi Data Milik Sendiri'}
            </strong>
          </span>
        </div>
        <span className="tabular-nums text-[var(--warna-teks-muted)]">
          Total terlihat: {records.length} entitas · {geoBuckets.length} wilayah
        </span>
      </div>

      {fetcher.data?.message && (
        <div
          role={fetcher.data.ok ? 'status' : 'alert'}
          className={
            fetcher.data.ok
              ? 'rounded-md border border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] p-3.5 text-sm text-[var(--warna-sukses)]'
              : 'rounded-md border border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] p-3.5 text-sm text-[var(--warna-error)]'
          }
        >
          {fetcher.data.message}
        </div>
      )}

      <SegmentedTabs
        ariaLabel="Tampilan CRM dan GeoMarketing"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'database', label: `Database CRM (${records.length})` },
          { id: 'geomarketing', label: `GeoMarketing (${geoBuckets.length})` },
          ...(canReadWebsiteLeads
            ? [{ id: 'website_leads', label: `Prospek Web (${websiteLeads.length})` }]
            : []),
        ]}
      >
        {activeTab === 'database' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-5">
              <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
                <Building2
                  className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold">
                  Tambah Calon Pelanggan / Pelanggan / Mitra
                </h2>
              </div>

              <fetcher.Form method="post" className="mt-4 space-y-3.5">
                <Select
                  label="Kategori Segmen"
                  name="kategori"
                  value={kategoriInput}
                  onChange={(e) =>
                    setKategoriInput(e.target.value as CrmKategoriRecord)
                  }
                  options={[
                    { value: 'calon_pelanggan', label: 'Calon Pelanggan (Prospek)' },
                    { value: 'pelanggan', label: 'Pelanggan (History & APN)' },
                    { value: 'mitra_strategis', label: 'Mitra Strategis / Prinsipal' },
                  ]}
                />

                <Input
                  label="Nama Perusahaan / Instansi"
                  name="namaEntitas"
                  value={namaEntitas}
                  onChange={(e) => setNamaEntitas(e.target.value)}
                  required
                  placeholder="Contoh: PT Nusantara Distribusi"
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Industri"
                    name="industri"
                    value={industri}
                    onChange={(e) => setIndustri(e.target.value)}
                    required
                    placeholder="Manufaktur / Edukasi / Ritel"
                  />
                  <Input
                    label="Kota / Provinsi (GeoMarketing)"
                    name="kotaProvinsi"
                    value={kotaProvinsi}
                    onChange={(e) => setKotaProvinsi(e.target.value)}
                    required
                    placeholder="Jakarta Selatan / Surabaya"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Kontak PIC"
                    name="kontakPic"
                    value={kontakPic}
                    onChange={(e) => setKontakPic(e.target.value)}
                    placeholder="Nama / Jabatan PIC"
                  />
                  <Input
                    label="Estimasi Nilai (Juta Rp)"
                    name="estimasiNilaiJutaRp"
                    type="number"
                    min={0}
                    value={estimasiNilai}
                    onChange={(e) => setEstimasiNilai(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Divisi Minat"
                    name="divisiMinat"
                    value={divisiMinat}
                    onChange={(e) =>
                      setDivisiMinat(e.target.value as BlueprintDivisiId)
                    }
                    options={[
                      { value: 'gmg_technology', label: 'GMG Technology (IT & Software)' },
                      { value: 'ruangkarya', label: 'RuangKarya by GMG (Interior/Signage)' },
                    ]}
                  />
                  <Select
                    label="Skema Penawaran"
                    name="skemaMinat"
                    value={skemaMinat}
                    onChange={(e) =>
                      setSkemaMinat(e.target.value as SkemaKomersialId)
                    }
                    options={[
                      { value: 'jual_putus_tender', label: 'Pengadaan / Tender Jual Putus' },
                      { value: 'sewa_rental', label: 'Sewa / Rental Perangkat' },
                      { value: 'software_custom', label: 'Software / HRIS / Pendidikan' },
                      { value: 'kemitraan_subkon', label: 'Main-Contractor / Subkon' },
                    ]}
                  />
                </div>

                <Select
                  label="Status Pipeline"
                  name="statusPipeline"
                  value={statusPipeline}
                  onChange={(e) =>
                    setStatusPipeline(e.target.value as CrmRecord['statusPipeline'])
                  }
                  options={[
                    { value: 'prospek_baru', label: 'Prospek Baru / Outreach' },
                    { value: 'presentasi_penawaran', label: 'Presentasi & Quotation' },
                    { value: 'negosiasi', label: 'Negosiasi / Tender' },
                    { value: 'aktif_kerjasama', label: 'Berjalan / Selesai (Pelanggan)' },
                    { value: 'mitra_siap', label: 'Mitra Prinsipal Siap Dukungan' },
                  ]}
                />

                {kategoriInput === 'pelanggan' && (
                  <Textarea
                    label="Riwayat Pembelian / Kerja Sama"
                    name="historyKerjasama"
                    rows={2}
                    value={historyKerjasama}
                    onChange={(e) => setHistoryKerjasama(e.target.value)}
                    placeholder="Proyek yang sedang berjalan atau sudah selesai dijalankan..."
                  />
                )}

                {kategoriInput === 'mitra_strategis' && (
                  <Textarea
                    label="Dukungan Harga / Termin Kredit Prinsipal"
                    name="dukunganMitra"
                    rows={2}
                    value={dukunganMitra}
                    onChange={(e) => setDukunganMitra(e.target.value)}
                    placeholder="Contoh: Dukungan surat prinsipal tender & TOP 30 hari..."
                  />
                )}

                <Checkbox
                  label="Kategori Perusahaan Besar (Aktifkan Account Planning Note / APN)"
                  name="isPerusahaanBesar"
                  checked={isPerusahaanBesar}
                  onChange={(e) => setIsPerusahaanBesar(e.target.checked)}
                />

                {isPerusahaanBesar && (
                  <Textarea
                    label="APN (Account Planning Note)"
                    name="apnNote"
                    rows={3}
                    value={apnNote}
                    onChange={(e) => setApnNote(e.target.value)}
                    placeholder="Peta pengambil keputusan, peluang cross-selling IT/Interior, jadwal anggaran tahunan klien..."
                  />
                )}

                <Button
                  type="submit"
                  variant="primary"
                  isLoading={fetcher.state !== 'idle'}
                  className="w-full"
                >
                  Simpan ke Database CRM
                </Button>
              </fetcher.Form>
            </Card>

            <Card className="p-5 lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
                <h2 className="text-base font-semibold">
                  Daftar CRM ({displayedRecords.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['semua', 'Semua'],
                      ['calon_pelanggan', 'Calon Pelanggan'],
                      ['pelanggan', 'Pelanggan'],
                      ['mitra_strategis', 'Mitra Strategis'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setKategoriFilter(val)}
                      className={
                        kategoriFilter === val
                          ? 'min-h-8 rounded border border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] px-2.5 text-xs font-semibold text-[var(--warna-aksen-emas-teks-atas)] cursor-pointer'
                          : 'min-h-8 rounded border border-[var(--warna-border)] px-2.5 text-xs text-[var(--warna-teks-sekunder)] cursor-pointer'
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {displayedRecords.length === 0 ? (
                <p className="py-6 text-xs text-[var(--warna-teks-muted)]">
                  Belum ada catatan CRM yang tercatat pada cakupan akun Anda. Gunakan formulir di samping untuk memasukkan calon pelanggan, pelanggan, atau mitra strategis.
                </p>
              ) : (
                <div className="space-y-3">
                  {displayedRecords.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                            {KATEGORI_LABEL[item.kategori]} · {item.kotaProvinsi}
                          </p>
                          <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                            {item.namaEntitas}
                            {item.isPerusahaanBesar ? ' · Perusahaan Besar (APN)' : ''}
                          </h3>
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-[var(--warna-teks-utama)]">
                          Est. Rp {item.estimasiNilaiJutaRp.toLocaleString('id-ID')} Juta
                        </span>
                      </div>

                      <p className="text-xs text-[var(--warna-teks-sekunder)]">
                        Industri: {item.industri} · Divisi:{' '}
                        {item.divisiMinat === 'gmg_technology'
                          ? 'GMG Technology'
                          : 'RuangKarya by GMG'}{' '}
                        · Input oleh: {item.createdByNama}
                      </p>

                      {item.historyKerjasama && (
                        <p className="text-xs text-[var(--warna-teks-sekunder)]">
                          Riwayat: {item.historyKerjasama}
                        </p>
                      )}

                      {item.dukunganMitra && (
                        <p className="text-xs text-[var(--warna-teks-sekunder)]">
                          Dukungan Mitra: {item.dukunganMitra}
                        </p>
                      )}

                      {item.isPerusahaanBesar && (
                        <DisclosurePanel
                          className="border-t border-[var(--warna-border)] pt-2"
                          expandLabel="Buka APN (Account Planning Note)"
                          collapseLabel="Tutup APN"
                        >
                          <p className="text-xs leading-relaxed text-[var(--warna-teks-utama)]">
                            {item.apnNote || 'Belum ada catatan APN terisi.'}
                          </p>
                        </DisclosurePanel>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'geomarketing' && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <MapPin
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Distribusi GeoMarketing ({scope === 'all' ? 'Seluruh Wilayah Tim' : 'Wilayah Data Pribadi'})
              </h2>
            </div>

            {geoBuckets.length === 0 ? (
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Data GeoMarketing otomatis terbentuk saat entitas CRM dimasukkan beserta nama kota/provinsi.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {geoBuckets.map((bucket) => (
                  <div
                    key={bucket.kotaProvinsi}
                    className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                        {bucket.kotaProvinsi}
                      </h3>
                      <span className="tabular-nums text-xs font-semibold text-[var(--warna-aksen-emas)]">
                        {bucket.totalEntitas} Entitas
                      </span>
                    </div>
                    <p className="tabular-nums text-xs text-[var(--warna-teks-sekunder)]">
                      Calon: {bucket.calonPelanggan} · Pelanggan: {bucket.pelanggan} · Mitra:{' '}
                      {bucket.mitraStrategis}
                    </p>
                    <p className="tabular-nums text-xs font-medium text-[var(--warna-teks-utama)]">
                      Potensi Pipeline: Rp {bucket.estimasiNilaiJutaRp.toLocaleString('id-ID')} Juta
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'website_leads' && canReadWebsiteLeads && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <Inbox
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Permintaan Konsultasi Masuk dari Website Eksternal
              </h2>
            </div>

            {websiteLeads.length === 0 ? (
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Belum ada prospek baru masuk dari formulir publik pada sesi server ini.
              </p>
            ) : (
              <div className="space-y-3">
                {websiteLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[var(--warna-teks-utama)]">
                        {lead.nama} {lead.organisasi ? `· ${lead.organisasi}` : ''}
                      </p>
                      <span className="text-[var(--warna-aksen-emas)] font-semibold">
                        {lead.layananNama}
                      </span>
                    </div>
                    <p className="text-[var(--warna-teks-sekunder)]">
                      {lead.email ?? '-'} · {lead.telepon ?? '-'}
                    </p>
                    <p className="text-[var(--warna-teks-utama)] pt-1">
                      {lead.ringkasanKebutuhan}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </SegmentedTabs>
    </AdminLayout>
  );
}
