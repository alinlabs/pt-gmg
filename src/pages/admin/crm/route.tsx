import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useFetcher, useSearchParams } from 'react-router';
import {
  Building2,
  Compass,
  Crosshair,
  History,
  Inbox,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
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
import { BLUEPRINT_GEOMARKETING_SEED } from '@/data/geomarketing-seed';
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { GeoMarketingMap } from '@/pages/admin/crm/components/geomarketing-map';
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
import {
  listCrmForAdmin,
  upsertCrmRecordFromAdmin,
} from '@/services/blueprint-portal-store';
import {
  computeGeoMarketingMapStats,
  createGeoMarketingPin,
  filterGeoMarketingPins,
  formatCoordinateString,
  INDONESIA_CITY_PRESETS,
  mergeGeoMarketingPins,
  parseCoordinatePair,
  resolveCityDefaultCoords,
} from '@/services/geomarketing-logic';
import {
  deleteLocalGeoMarketingPin,
  loadOrSeedGeoMarketingPins,
  loadOrSeedPelanggan,
  saveLocalGeoMarketingPin,
} from '@/services/local-portal-db';
import {
  PELANGGAN_PROJECT_COLUMNS,
  computePelangganTotalHistoryCount,
  findMatchingPelangganRecord,
  getPelangganStatusShortLabel,
} from '@/services/pelanggan-logic';
import { getProspekRepository } from '@/services/prospek-repository';
import type {
  BlueprintDivisiId,
  CrmKategoriRecord,
  CrmRecord,
  GeoMarketingPin,
  PelangganRecord,
  SkemaKomersialId,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('CRM, Marketing & Peta GeoMarketing');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'crm:read_own');
  const url = new URL(request.url);
  const kategori = url.searchParams.get('kategori') ?? '';
  const q = url.searchParams.get('q') ?? '';
  const requestedTab = url.searchParams.get('tab') ?? '';

  const crmRes = listCrmForAdmin(session, { kategori, q });
  const canReadWebsiteLeads = canPerformAdminAction(session.user, 'kontak:read');
  const canWriteCrm = canPerformAdminAction(session.user, 'crm:write');
  const websiteLeads = canReadWebsiteLeads
    ? await getProspekRepository().listProspekForAdmin()
    : [];

  let initialTab = 'database';
  if (requestedTab === 'geomarketing') {
    initialTab = 'geomarketing';
  } else if (requestedTab === 'website_leads' && canReadWebsiteLeads) {
    initialTab = 'website_leads';
  }

  return {
    user: session.user,
    scope: crmRes.ok ? crmRes.scope : 'own',
    records: crmRes.ok ? crmRes.items : [],
    geoBuckets: crmRes.ok ? crmRes.geoBuckets : [],
    websiteLeads,
    canReadWebsiteLeads,
    canWriteCrm,
    initialTab,
    initialGeoPins: BLUEPRINT_GEOMARKETING_SEED,
    initialPelangganSeed: BLUEPRINT_PELANGGAN_SEED,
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
  const rawLat = String(form.get('latitude') ?? '').trim();
  const rawLng = String(form.get('longitude') ?? '').trim();

  let parsedCoords: { latitude: number; longitude: number } | undefined;
  if (rawLat || rawLng) {
    const coordCheck = parseCoordinatePair(rawLat, rawLng);
    if (!coordCheck.ok) {
      return {
        ok: false,
        message: coordCheck.message,
      };
    }
    parsedCoords = {
      latitude: coordCheck.latitude,
      longitude: coordCheck.longitude,
    };
  }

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
    ...(parsedCoords ?? {}),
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
  pelanggan: 'Pelanggan Aktif',
  mitra_strategis: 'Mitra Strategis',
};

const KATEGORI_BADGE_TONE: Record<CrmKategoriRecord, string> = {
  calon_pelanggan: 'text-[var(--warna-aksen-emas)]',
  pelanggan: 'text-[var(--warna-sukses)]',
  mitra_strategis: 'text-sky-600 dark:text-sky-400',
};

export default function AdminCrmPage({ loaderData }: Route.ComponentProps) {
  const {
    user,
    scope,
    records,
    geoBuckets,
    websiteLeads,
    canReadWebsiteLeads,
    canWriteCrm,
    initialTab,
    initialGeoPins,
    initialPelangganSeed,
  } = loaderData;

  const [searchParams, setSearchParams] = useSearchParams();
  const fetcher = useFetcher<{ ok: boolean; message: string }>();

  const tabFromUrl = searchParams.get('tab');
  const resolvedUrlTab =
    tabFromUrl === 'geomarketing'
      ? 'geomarketing'
      : tabFromUrl === 'website_leads' && canReadWebsiteLeads
        ? 'website_leads'
        : tabFromUrl === 'database'
          ? 'database'
          : initialTab;

  const [activeTab, setActiveTab] = useState<string>(resolvedUrlTab);

  useEffect(() => {
    setActiveTab(resolvedUrlTab);
  }, [resolvedUrlTab]);

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab);
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'database') {
      next.delete('tab');
    } else {
      next.set('tab', nextTab);
    }
    setSearchParams(next, { replace: true });
  }

  // ---- CRM Form state ----
  const [kategoriFilter, setKategoriFilter] = useState<string>('semua');
  const [kategoriInput, setKategoriInput] =
    useState<CrmKategoriRecord>('calon_pelanggan');
  const [namaEntitas, setNamaEntitas] = useState('');
  const [industri, setIndustri] = useState('');
  const [kotaProvinsi, setKotaProvinsi] = useState('');
  const [crmLatitude, setCrmLatitude] = useState('');
  const [crmLongitude, setCrmLongitude] = useState('');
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
      setCrmLatitude('');
      setCrmLongitude('');
      setKontakPic('');
      setEstimasiNilai('0');
      setHistoryKerjasama('');
      setIsPerusahaanBesar(false);
      setApnNote('');
      setDukunganMitra('');
    }
  }, [fetcher.state, fetcher.data]);

  function handleAutofillCrmCityCoords() {
    const resolved = resolveCityDefaultCoords(kotaProvinsi);
    if (resolved) {
      setCrmLatitude(String(resolved.latitude));
      setCrmLongitude(String(resolved.longitude));
    }
  }

  // ---- GeoMarketing Map state ----
  const [savedGeoPins, setSavedGeoPins] = useState<GeoMarketingPin[]>([
    ...initialGeoPins,
  ]);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [mapKategoriFilter, setMapKategoriFilter] = useState<
    CrmKategoriRecord | 'semua'
  >('semua');
  const [mapDivisiFilter, setMapDivisiFilter] = useState<
    BlueprintDivisiId | 'semua'
  >('semua');
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [showPinForm, setShowPinForm] = useState(false);
  const [pickCoordinateMode, setPickCoordinateMode] = useState(false);
  const [geoFeedback, setGeoFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Add Coordinate Pin form state
  const [pinCityPreset, setPinCityPreset] = useState('');
  const [pinNama, setPinNama] = useState('');
  const [pinKategori, setPinKategori] =
    useState<CrmKategoriRecord>('calon_pelanggan');
  const [pinIndustri, setPinIndustri] = useState('');
  const [pinKota, setPinKota] = useState('');
  const [pinAlamat, setPinAlamat] = useState('');
  const [pinKontak, setPinKontak] = useState('');
  const [pinDivisi, setPinDivisi] =
    useState<BlueprintDivisiId>('gmg_technology');
  const [pinNilai, setPinNilai] = useState('0');
  const [pinLat, setPinLat] = useState('');
  const [pinLng, setPinLng] = useState('');
  const [pinCatatan, setPinCatatan] = useState('');

  const [pelangganRecords, setPelangganRecords] = useState<PelangganRecord[]>([
    ...initialPelangganSeed,
  ]);

  useEffect(() => {
    let active = true;
    loadOrSeedGeoMarketingPins(initialGeoPins).then((loaded) => {
      if (!active) return;
      setSavedGeoPins(loaded);
    });
    loadOrSeedPelanggan(initialPelangganSeed).then((loadedCustomers) => {
      if (!active) return;
      setPelangganRecords(loadedCustomers);
    });
    return () => {
      active = false;
    };
  }, [initialGeoPins, initialPelangganSeed]);

  const unifiedMapPins = useMemo(
    () =>
      mergeGeoMarketingPins({
        savedPins: savedGeoPins,
        crmRecords: records,
      }),
    [savedGeoPins, records],
  );

  const filteredMapPins = useMemo(
    () =>
      filterGeoMarketingPins(unifiedMapPins, {
        kategori: mapKategoriFilter,
        divisi: mapDivisiFilter,
        q: mapSearchQuery,
      }),
    [unifiedMapPins, mapKategoriFilter, mapDivisiFilter, mapSearchQuery],
  );

  const mapStats = useMemo(
    () => computeGeoMarketingMapStats(unifiedMapPins),
    [unifiedMapPins],
  );

  const draftCoords = useMemo(() => {
    if (!pinLat.trim() || !pinLng.trim()) return null;
    const parsed = parseCoordinatePair(pinLat, pinLng);
    if (!parsed.ok) return null;
    return { latitude: parsed.latitude, longitude: parsed.longitude };
  }, [pinLat, pinLng]);

  function handleCityPresetChange(cityLabel: string) {
    setPinCityPreset(cityLabel);
    const preset = INDONESIA_CITY_PRESETS.find((c) => c.label === cityLabel);
    if (!preset) return;
    setPinKota(preset.label);
    setPinLat(String(preset.latitude));
    setPinLng(String(preset.longitude));
  }

  function handleMapPickCoordinates(latitude: number, longitude: number) {
    setPinLat(String(latitude));
    setPinLng(String(longitude));
    setShowPinForm(true);
    setPickCoordinateMode(false);
    setGeoFeedback({
      ok: true,
      message: `Koordinat ${formatCoordinateString(latitude, longitude)} berhasil disalin dari peta ke formulir.`,
    });
  }

  async function handleSaveGeoPin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canWriteCrm) return;

    const created = createGeoMarketingPin({
      namaLokasi: pinNama,
      kategori: pinKategori,
      industri: pinIndustri,
      kotaProvinsi: pinKota,
      alamatSingkat: pinAlamat,
      kontakPic: pinKontak,
      divisiMinat: pinDivisi,
      estimasiNilaiJutaRp: Number(pinNilai || 0),
      latitude: pinLat,
      longitude: pinLng,
      catatanLapangan: pinCatatan,
      createdByNama: user.nama,
    });

    if (!created.ok) {
      setGeoFeedback({ ok: false, message: created.message });
      return;
    }

    await saveLocalGeoMarketingPin(created.pin);
    setSavedGeoPins((prev) => [created.pin, ...prev]);
    setSelectedPinId(created.pin.id);
    setPickCoordinateMode(false);
    setShowPinForm(false);
    setPinCityPreset('');
    setPinNama('');
    setPinIndustri('');
    setPinKota('');
    setPinAlamat('');
    setPinKontak('');
    setPinNilai('0');
    setPinLat('');
    setPinLng('');
    setPinCatatan('');
    setGeoFeedback({
      ok: true,
      message: `Titik koordinat "${created.pin.namaLokasi}" (${formatCoordinateString(created.pin.latitude, created.pin.longitude)}) berhasil ditambahkan ke peta.`,
    });
  }

  async function handleDeleteGeoPin(pin: GeoMarketingPin) {
    if (!canWriteCrm) return;
    await deleteLocalGeoMarketingPin(pin.id);
    setSavedGeoPins((prev) => prev.filter((item) => item.id !== pin.id));
    if (selectedPinId === pin.id) {
      setSelectedPinId(null);
    }
    setGeoFeedback({
      ok: true,
      message: `Titik "${pin.namaLokasi}" dihapus dari peta GeoMarketing.`,
    });
  }

  const displayedRecords =
    kategoriFilter === 'semua'
      ? records
      : records.filter((r) => r.kategori === kategoriFilter);

  return (
    <AdminLayout
      user={user}
      fullWidth={activeTab === 'geomarketing'}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        {
          label:
            activeTab === 'geomarketing'
              ? 'Peta GeoMarketing'
              : 'CRM & GeoMarketing',
        },
      ]}
      title={
        activeTab === 'geomarketing'
          ? 'Peta GeoMarketing & Prospek'
          : 'CRM, Prospek & GeoMarketing'
      }
      subtitle="Pipeline prospek B2B, lead situs publik & peta sebaran wilayah"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/pelanggan"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 text-xs font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)]"
          >
            <History className="h-3.5 w-3.5 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
            <span>Riwayat Produk Klien</span>
          </Link>
          {activeTab !== 'geomarketing' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTabChange('geomarketing')}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Peta GeoMarketing</span>
            </Button>
          )}
        </div>
      }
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
                ? 'Manajemen / Direktur — Melihat & Mengelola Seluruh Data CRM & Peta GeoMarketing Tim'
                : 'Sales / Editor — Hanya Melihat & Mengisi Data CRM Milik Sendiri'}
            </strong>
          </span>
        </div>
        <span className="tabular-nums text-[var(--warna-teks-muted)]">
          Titik peta: {unifiedMapPins.length} koordinat · CRM aktif:{' '}
          {records.length} entitas · {geoBuckets.length} klaster wilayah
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
        onChange={handleTabChange}
        tabs={[
          {
            id: 'geomarketing',
            label: `Peta GeoMarketing (${unifiedMapPins.length})`,
          },
          { id: 'database', label: `Database CRM (${records.length})` },
          ...(canReadWebsiteLeads
            ? [
                {
                  id: 'website_leads',
                  label: `Prospek Web (${websiteLeads.length})`,
                },
              ]
            : []),
        ]}
      >
        {activeTab === 'geomarketing' && (
          <div className="space-y-6">
            {/* KPI Bar */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Total Titik Koordinat
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                  {mapStats.totalTitik}
                </p>
                <p className="tabular-nums mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Tersebar di {mapStats.kotaTerjangkau} kota/kawasan
                </p>
              </Card>

              <Card className="p-4">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Calon Pelanggan
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--warna-aksen-emas)]">
                  {mapStats.calonPelanggan}
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Target kunjungan &amp; penawaran aktif
                </p>
              </Card>

              <Card className="p-4">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Pelanggan Aktif
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--warna-sukses)]">
                  {mapStats.pelangganAktif}
                </p>
                <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Potensi ekspansi &amp; cross-selling
                </p>
              </Card>

              <Card className="p-4">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Mitra &amp; Nilai Terpetakan
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--warna-teks-utama)]">
                  Rp {mapStats.totalPipelineJutaRp.toLocaleString('id-ID')} Jt
                </p>
                <p className="tabular-nums mt-1 text-xs text-[var(--warna-teks-sekunder)]">
                  Termasuk {mapStats.mitraStrategis} mitra prinsipal regional
                </p>
              </Card>
            </div>

            {geoFeedback && (
              <div
                role={geoFeedback.ok ? 'status' : 'alert'}
                className={
                  geoFeedback.ok
                    ? 'rounded-md border border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] px-4 py-3 text-xs text-[var(--warna-sukses)]'
                    : 'rounded-md border border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] px-4 py-3 text-xs text-[var(--warna-error)]'
                }
              >
                {geoFeedback.message}
              </div>
            )}

            {/* Filter & Action Toolbar */}
            <Card className="p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="geomarketing-search-input"
                      className="block text-sm font-medium text-[var(--warna-teks-utama)]"
                    >
                      Cari Titik Peta
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--warna-teks-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        id="geomarketing-search-input"
                        type="search"
                        value={mapSearchQuery}
                        onChange={(e) => setMapSearchQuery(e.target.value)}
                        placeholder="Cari nama lokasi, kota, atau PIC..."
                        className="min-h-11 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] pl-9 pr-3 text-sm text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] outline-none focus:outline-none focus-visible:outline-none focus:border-[var(--warna-aksen-emas)]"
                      />
                    </div>
                  </div>

                  <Select
                    label="Segmen Titik"
                    value={mapKategoriFilter}
                    onChange={(e) =>
                      setMapKategoriFilter(
                        e.target.value as CrmKategoriRecord | 'semua',
                      )
                    }
                    options={[
                      { value: 'semua', label: 'Semua Segmen Titik' },
                      { value: 'calon_pelanggan', label: 'Calon Pelanggan' },
                      { value: 'pelanggan', label: 'Pelanggan Aktif' },
                      { value: 'mitra_strategis', label: 'Mitra Strategis' },
                    ]}
                  />

                  <Select
                    label="Divisi Solusi"
                    value={mapDivisiFilter}
                    onChange={(e) =>
                      setMapDivisiFilter(
                        e.target.value as BlueprintDivisiId | 'semua',
                      )
                    }
                    options={[
                      { value: 'semua', label: 'Semua Divisi Solusi' },
                      { value: 'gmg_technology', label: 'GMG Technology' },
                      { value: 'ruangkarya', label: 'RuangKarya by GMG' },
                    ]}
                  />
                </div>

                {canWriteCrm && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowPinForm((prev) => !prev)}
                    data-testid="toggle-add-geopin-form"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {showPinForm
                        ? 'Tutup Form Titik'
                        : 'Tambah Titik Koordinat'}
                    </span>
                  </Button>
                )}
              </div>
            </Card>

            {/* Main Split Layout: Interactive Map + Coordinate Form & List */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <Card className="p-4 sm:p-5 lg:sticky lg:top-6 lg:col-span-8">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
                  <div className="flex items-center gap-2">
                    <Compass
                      className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold">
                      Peta Sebaran Titik Koordinat ({filteredMapPins.length})
                    </h2>
                  </div>
                  <span className="text-xs text-[var(--warna-teks-muted)]">
                    Klik marker pada peta atau pilih daftar di samping kanan untuk fokus lokasi
                  </span>
                </div>

                <GeoMarketingMap
                  pins={filteredMapPins}
                  selectedPinId={selectedPinId}
                  onSelectPin={setSelectedPinId}
                  pickCoordinateMode={pickCoordinateMode}
                  onTogglePickMode={() =>
                    setPickCoordinateMode((prev) => !prev)
                  }
                  draftCoords={draftCoords}
                  onPickCoordinates={handleMapPickCoordinates}
                  canWrite={canWriteCrm}
                />
              </Card>

              <div className="space-y-4 lg:col-span-4">
                {showPinForm && canWriteCrm && (
                  <Card className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-2.5">
                      <h3 className="text-sm font-semibold">
                        Tambah Titik Koordinat Baru
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          setPickCoordinateMode((prev) => !prev)
                        }
                        className="inline-flex items-center gap-1 rounded border border-[var(--warna-aksen-emas)]/50 px-2 py-1 text-[11px] font-medium text-[var(--warna-aksen-emas)] hover:bg-[var(--warna-aksen-emas-bg)]/15 cursor-pointer"
                      >
                        <Crosshair className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {pickCoordinateMode
                            ? 'Klik Peta Sekarang...'
                            : 'Ambil dari Peta'}
                        </span>
                      </button>
                    </div>

                    <form onSubmit={handleSaveGeoPin} className="space-y-3">
                      <Select
                        label="Preset Koordinat Kota (Opsional)"
                        value={pinCityPreset}
                        onChange={(e) => handleCityPresetChange(e.target.value)}
                        options={[
                          {
                            value: '',
                            label: '-- Pilih kota untuk isi otomatis --',
                          },
                          ...INDONESIA_CITY_PRESETS.map((city) => ({
                            value: city.label,
                            label: `${city.label} (${city.latitude.toFixed(3)}, ${city.longitude.toFixed(3)})`,
                          })),
                        ]}
                      />

                      <Input
                        label="Nama Perusahaan / Titik Lokasi"
                        value={pinNama}
                        onChange={(e) => setPinNama(e.target.value)}
                        required
                        placeholder="Contoh: PT Delta Prima Karawang"
                      />

                      <div className="grid grid-cols-2 gap-2.5">
                        <Input
                          label="Latitude"
                          value={pinLat}
                          onChange={(e) => setPinLat(e.target.value)}
                          required
                          placeholder="-6.261493"
                        />
                        <Input
                          label="Longitude"
                          value={pinLng}
                          onChange={(e) => setPinLng(e.target.value)}
                          required
                          placeholder="106.810600"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Select
                          label="Segmen"
                          value={pinKategori}
                          onChange={(e) =>
                            setPinKategori(e.target.value as CrmKategoriRecord)
                          }
                          options={[
                            {
                              value: 'calon_pelanggan',
                              label: 'Calon Pelanggan',
                            },
                            { value: 'pelanggan', label: 'Pelanggan Aktif' },
                            {
                              value: 'mitra_strategis',
                              label: 'Mitra Strategis',
                            },
                          ]}
                        />
                        <Select
                          label="Divisi Minat"
                          value={pinDivisi}
                          onChange={(e) =>
                            setPinDivisi(e.target.value as BlueprintDivisiId)
                          }
                          options={[
                            {
                              value: 'gmg_technology',
                              label: 'GMG Technology',
                            },
                            { value: 'ruangkarya', label: 'RuangKarya' },
                          ]}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Input
                          label="Kota / Kawasan"
                          value={pinKota}
                          onChange={(e) => setPinKota(e.target.value)}
                          required
                          placeholder="Karawang / Cikarang"
                        />
                        <Input
                          label="Industri"
                          value={pinIndustri}
                          onChange={(e) => setPinIndustri(e.target.value)}
                          placeholder="Manufaktur / Ritel"
                        />
                      </div>

                      <Input
                        label="Alamat Singkat / Kawasan Industri"
                        value={pinAlamat}
                        onChange={(e) => setPinAlamat(e.target.value)}
                        placeholder="Kawasan Industri KIIC Lot B-12"
                      />

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Input
                          label="Kontak PIC"
                          value={pinKontak}
                          onChange={(e) => setPinKontak(e.target.value)}
                          placeholder="Nama / Jabatan"
                        />
                        <Input
                          label="Estimasi Nilai (Juta Rp)"
                          type="number"
                          min={0}
                          value={pinNilai}
                          onChange={(e) => setPinNilai(e.target.value)}
                        />
                      </div>

                      <Textarea
                        label="Catatan Lapangan"
                        rows={2}
                        value={pinCatatan}
                        onChange={(e) => setPinCatatan(e.target.value)}
                        placeholder="Hasil survei, peluang perangkat, atau jadwal follow-up..."
                      />

                      <Button
                        type="submit"
                        variant="primary"
                        className="w-full"
                        data-testid="submit-new-geopin"
                      >
                        Simpan Titik ke Peta
                      </Button>
                    </form>
                  </Card>
                )}

                <Card className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <MapPin
                        className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold">
                        Daftar Titik Koordinat ({filteredMapPins.length})
                      </h3>
                    </div>
                  </div>

                  {filteredMapPins.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--warna-teks-muted)]">
                      Tidak ada titik koordinat yang cocok dengan filter pencarian Anda.
                    </p>
                  ) : (
                    <div
                      className="space-y-2.5"
                      data-testid="geomarketing-pin-list"
                    >
                      {filteredMapPins.map((pin) => {
                        const isSelected = pin.id === selectedPinId;
                        const matchedCustomer = findMatchingPelangganRecord(
                          pelangganRecords,
                          pin.namaLokasi,
                        );
                        const matchedHistoryCount = matchedCustomer
                          ? computePelangganTotalHistoryCount(matchedCustomer)
                          : 0;

                        return (
                          <div
                            key={pin.id}
                            className={`rounded-md border p-3 transition-colors ${
                              isSelected
                                ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)]/10'
                                : 'border-[var(--warna-border)] bg-[var(--warna-latar)] hover:border-[var(--warna-aksen-emas)]/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedPinId(pin.id)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <p
                                  className={`text-[11px] font-semibold ${KATEGORI_BADGE_TONE[pin.kategori]}`}
                                >
                                  {KATEGORI_LABEL[pin.kategori]} ·{' '}
                                  {pin.kotaProvinsi}
                                </p>
                                <p className="mt-0.5 text-xs font-semibold text-[var(--warna-teks-utama)]">
                                  {pin.namaLokasi}
                                </p>
                                <p className="mt-1 flex items-center gap-1 tabular-nums text-[11px] text-[var(--warna-teks-sekunder)]">
                                  <MapPin
                                    className="h-3 w-3 shrink-0 text-[var(--warna-aksen-emas)]"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {formatCoordinateString(
                                      pin.latitude,
                                      pin.longitude,
                                    )}
                                  </span>
                                  {pin.derivedCoords && (
                                    <span className="text-[10px] text-[var(--warna-teks-muted)]">
                                      (estimasi kota)
                                    </span>
                                  )}
                                </p>
                                <p className="mt-1 text-[11px] text-[var(--warna-teks-muted)]">
                                  {pin.industri}
                                  {pin.estimasiNilaiJutaRp > 0 && (
                                    <span className="tabular-nums font-medium text-[var(--warna-teks-sekunder)]">
                                      {' '}
                                      · Est. Rp{' '}
                                      {pin.estimasiNilaiJutaRp.toLocaleString(
                                        'id-ID',
                                      )}{' '}
                                      Jt
                                    </span>
                                  )}
                                </p>
                              </button>

                              {canWriteCrm && pin.source === 'geomarketing' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGeoPin(pin)}
                                  aria-label={`Hapus titik ${pin.namaLokasi}`}
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--warna-border)] text-[var(--warna-teks-muted)] hover:border-[var(--warna-error-border)] hover:text-[var(--warna-error)] cursor-pointer"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>

                            {matchedCustomer && (
                              <div className="mt-2.5 border-t border-[var(--warna-border)] pt-2 text-[11px] space-y-1">
                                <p className="text-[var(--warna-teks-sekunder)] tabular-nums">
                                  Penawaran:{' '}
                                  {PELANGGAN_PROJECT_COLUMNS.filter(
                                    (c) =>
                                      matchedCustomer.projects[c.key]?.status !==
                                      'belum',
                                  )
                                    .map(
                                      (c) =>
                                        `${c.shortLabel} (${getPelangganStatusShortLabel(matchedCustomer.projects[c.key].status)})`,
                                    )
                                    .join(', ') || 'Belum ditawarkan'}
                                </p>
                                <Link
                                  to={`/admin/pelanggan?customer=${matchedCustomer.id}&project=riwayat`}
                                  className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline tabular-nums"
                                >
                                  <History className="h-3 w-3" aria-hidden="true" />
                                  <span>
                                    Record History Produk ({matchedHistoryCount}{' '}
                                    catatan) →
                                  </span>
                                </Link>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
            </div>

            {/* Regional Summary from Server CRM Buckets */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
                <div className="flex items-center gap-2">
                  <Building2
                    className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold">
                    Ringkasan Klaster Wilayah CRM ({geoBuckets.length})
                  </h2>
                </div>
                <span className="text-xs text-[var(--warna-teks-muted)]">
                  Rekap otomatis dari entitas Database CRM
                </span>
              </div>

              {geoBuckets.length === 0 ? (
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Tambahkan data pada tab Database CRM dengan nama kota atau koordinat untuk menampilkan ringkasan agregat wilayah CRM di sini.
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
                        Calon: {bucket.calonPelanggan} · Pelanggan:{' '}
                        {bucket.pelanggan} · Mitra: {bucket.mitraStrategis}
                      </p>
                      <p className="tabular-nums text-xs font-medium text-[var(--warna-teks-utama)]">
                        Potensi Pipeline: Rp{' '}
                        {bucket.estimasiNilaiJutaRp.toLocaleString('id-ID')} Juta
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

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
                    {
                      value: 'calon_pelanggan',
                      label: 'Calon Pelanggan (Prospek)',
                    },
                    {
                      value: 'pelanggan',
                      label: 'Pelanggan (History & APN)',
                    },
                    {
                      value: 'mitra_strategis',
                      label: 'Mitra Strategis / Prinsipal',
                    },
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

                <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--warna-teks-sekunder)]">
                      Koordinat Peta GeoMarketing (Opsional)
                    </span>
                    <button
                      type="button"
                      onClick={handleAutofillCrmCityCoords}
                      disabled={!resolveCityDefaultCoords(kotaProvinsi)}
                      className="text-[11px] font-semibold text-[var(--warna-aksen-emas)] hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      Isi dari Kota
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Input
                      label="Latitude"
                      name="latitude"
                      value={crmLatitude}
                      onChange={(e) => setCrmLatitude(e.target.value)}
                      placeholder="-6.261493"
                    />
                    <Input
                      label="Longitude"
                      name="longitude"
                      value={crmLongitude}
                      onChange={(e) => setCrmLongitude(e.target.value)}
                      placeholder="106.810600"
                    />
                  </div>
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
                      {
                        value: 'gmg_technology',
                        label: 'GMG Technology (IT & Software)',
                      },
                      {
                        value: 'ruangkarya',
                        label: 'RuangKarya by GMG (Interior/Signage)',
                      },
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
                      {
                        value: 'jual_putus_tender',
                        label: 'Pengadaan / Tender Jual Putus',
                      },
                      {
                        value: 'sewa_rental',
                        label: 'Sewa / Rental Perangkat',
                      },
                      {
                        value: 'software_custom',
                        label: 'Software / HRIS / Pendidikan',
                      },
                      {
                        value: 'kemitraan_subkon',
                        label: 'Main-Contractor / Subkon',
                      },
                    ]}
                  />
                </div>

                <Select
                  label="Status Pipeline"
                  name="statusPipeline"
                  value={statusPipeline}
                  onChange={(e) =>
                    setStatusPipeline(
                      e.target.value as CrmRecord['statusPipeline'],
                    )
                  }
                  options={[
                    {
                      value: 'prospek_baru',
                      label: 'Prospek Baru / Outreach',
                    },
                    {
                      value: 'presentasi_penawaran',
                      label: 'Presentasi & Quotation',
                    },
                    { value: 'negosiasi', label: 'Negosiasi / Tender' },
                    {
                      value: 'aktif_kerjasama',
                      label: 'Berjalan / Selesai (Pelanggan)',
                    },
                    {
                      value: 'mitra_siap',
                      label: 'Mitra Prinsipal Siap Dukungan',
                    },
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
                  {displayedRecords.map((item) => {
                    const matchedCustomer = findMatchingPelangganRecord(
                      pelangganRecords,
                      item.namaEntitas,
                    );
                    const matchedHistoryCount = matchedCustomer
                      ? computePelangganTotalHistoryCount(matchedCustomer)
                      : 0;

                    return (
                      <div
                        key={item.id}
                        className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                              {KATEGORI_LABEL[item.kategori]} ·{' '}
                              {item.kotaProvinsi}
                            </p>
                            <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                              {item.namaEntitas}
                              {item.isPerusahaanBesar
                                ? ' · Perusahaan Besar (APN)'
                                : ''}
                            </h3>
                          </div>
                          <span className="tabular-nums text-xs font-semibold text-[var(--warna-teks-utama)]">
                            Est. Rp{' '}
                            {item.estimasiNilaiJutaRp.toLocaleString('id-ID')}{' '}
                            Juta
                          </span>
                        </div>

                        <p className="text-xs text-[var(--warna-teks-sekunder)]">
                          Industri: {item.industri} · Divisi:{' '}
                          {item.divisiMinat === 'gmg_technology'
                            ? 'GMG Technology'
                            : 'RuangKarya by GMG'}{' '}
                          · Input oleh: {item.createdByNama}
                        </p>

                        {typeof item.latitude === 'number' &&
                          typeof item.longitude === 'number' && (
                            <p className="inline-flex items-center gap-1 tabular-nums text-xs text-[var(--warna-teks-muted)]">
                              <MapPin
                                className="h-3.5 w-3.5 text-[var(--warna-aksen-emas)]"
                                aria-hidden="true"
                              />
                              <span>
                                Koordinat:{' '}
                                {formatCoordinateString(
                                  item.latitude,
                                  item.longitude,
                                )}
                              </span>
                            </p>
                          )}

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

                        {matchedCustomer ? (
                          <div className="border-t border-[var(--warna-border)] pt-2 text-xs flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[var(--warna-teks-sekunder)] tabular-nums">
                              Record History Produk: {matchedHistoryCount}{' '}
                              catatan tersimpan
                            </span>
                            <Link
                              to={`/admin/pelanggan?customer=${matchedCustomer.id}&project=riwayat`}
                              className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline"
                            >
                              <History className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Lihat &amp; Update Riwayat Produk →</span>
                            </Link>
                          </div>
                        ) : (
                          <div className="border-t border-[var(--warna-border)] pt-2 text-xs">
                            <Link
                              to="/admin/pelanggan"
                              className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline"
                            >
                              <History className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Catat Penawaran Per Produk →</span>
                            </Link>
                          </div>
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
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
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
                        {lead.nama}{' '}
                        {lead.organisasi ? `· ${lead.organisasi}` : ''}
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
