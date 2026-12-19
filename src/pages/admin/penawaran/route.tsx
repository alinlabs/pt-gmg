import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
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
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import {
  buildBusinessDocumentPreview,
  createPricingRequestFromAdmin,
  listPricingRequestsForAdmin,
  reviewPricingRequestFromAdmin,
} from '@/services/blueprint-portal-store';
import type {
  BlueprintDivisiId,
  JenisDokumenBisnis,
  PricingRequestRecord,
  SkemaKomersialId,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Pengajuan Harga & Template Dokumen Bisnis');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'pricing:submit');
  const res = listPricingRequestsForAdmin(session);
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canApprove: res.ok ? res.canApprove : false,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get('intent') ?? 'submit');

  if (intent === 'review') {
    const gate = requireAdminAction(request, 'pricing:approve');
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

    const res = reviewPricingRequestFromAdmin(gate.session, {
      id: String(form.get('id') ?? ''),
      keputusan: String(form.get('keputusan') ?? 'rejected') as
        | 'approved'
        | 'rejected',
      catatanApproval: String(form.get('catatanApproval') ?? ''),
    });

    return {
      ok: res.ok,
      intent,
      message: res.ok
        ? `Pengajuan ${res.requestRecord.nomorReferensi} berstatus "${res.requestRecord.status}".`
        : res.message,
    };
  }

  const gate = requireAdminAction(request, 'pricing:submit');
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

  const res = createPricingRequestFromAdmin(gate.session, {
    judulProyek: String(form.get('judulProyek') ?? ''),
    namaKlien: String(form.get('namaKlien') ?? ''),
    divisi: String(form.get('divisi') ?? 'gmg_technology') as BlueprintDivisiId,
    skema: String(form.get('skema') ?? 'jual_putus_tender') as SkemaKomersialId,
    rincianItem: String(form.get('rincianItem') ?? ''),
    estimasiHppRp: Number(form.get('estimasiHppRp') ?? 0),
    hargaPenawaranRp: Number(form.get('hargaPenawaranRp') ?? 0),
    catatanSales: String(form.get('catatanSales') ?? ''),
  });

  return {
    ok: res.ok,
    intent,
    message: res.ok
      ? `Pengajuan harga ${res.requestRecord.nomorReferensi} berhasil diajukan untuk persetujuan Manajer/Direktur.`
      : res.message,
  };
}

export default function AdminPenawaranPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items, canApprove } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; intent?: string; message: string }>();

  const [activeTab, setActiveTab] = useState<string>('pricing');
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('semua');
  const [filterDivisi, setFilterDivisi] = useState<string>('semua');

  // Form Pengajuan Harga
  const [judulProyek, setJudulProyek] = useState('');
  const [namaKlien, setNamaKlien] = useState('');
  const [divisi, setDivisi] = useState<BlueprintDivisiId>('gmg_technology');
  const [skema, setSkema] = useState<SkemaKomersialId>('jual_putus_tender');
  const [rincianItem, setRincianItem] = useState('');
  const [estimasiHppRp, setEstimasiHppRp] = useState('0');
  const [hargaPenawaranRp, setHargaPenawaranRp] = useState('0');
  const [catatanSales, setCatatanSales] = useState('');

  // Studio Template Dokumen Bisnis
  const [docJenis, setDocJenis] = useState<JenisDokumenBisnis>('quotation');
  const [docDivisi, setDocDivisi] = useState<BlueprintDivisiId>('gmg_technology');
  const [docKlien, setDocKlien] = useState('');
  const [docProyek, setDocProyek] = useState('');
  const [docRincian, setDocRincian] = useState('');
  const [docSubtotal, setDocSubtotal] = useState('0');
  const [docNomor, setDocNomor] = useState('');

  useEffect(() => {
    if (
      fetcher.state === 'idle' &&
      fetcher.data?.ok &&
      fetcher.data.intent !== 'review'
    ) {
      setJudulProyek('');
      setNamaKlien('');
      setRincianItem('');
      setEstimasiHppRp('0');
      setHargaPenawaranRp('0');
      setCatatanSales('');
    }
  }, [fetcher.state, fetcher.data]);

  const hppNum = Math.max(0, Number(estimasiHppRp) || 0);
  const jualNum = Math.max(0, Number(hargaPenawaranRp) || 0);
  const liveMarginPct =
    jualNum > 0 ? (((jualNum - hppNum) / jualNum) * 100).toFixed(1) : '0.0';

  const docPreview = buildBusinessDocumentPreview({
    jenis: docJenis,
    divisi: docDivisi,
    klienTujuan: docKlien,
    judulProyek: docProyek,
    rincianItem: docRincian,
    subtotalRp: Number(docSubtotal) || 0,
    nomorReferensi: docNomor,
  });

  function loadIntoTemplate(item: PricingRequestRecord) {
    setDocJenis('quotation');
    setDocDivisi(item.divisi);
    setDocKlien(item.namaKlien);
    setDocProyek(item.judulProyek);
    setDocRincian(item.rincianItem);
    setDocSubtotal(String(item.hargaPenawaranRp));
    setDocNomor(item.nomorReferensi);
    setActiveTab('dokumen');
  }

  const filteredItems = items.filter((item) => {
    if (filterStatus !== 'semua' && item.status !== filterStatus) return false;
    if (filterDivisi !== 'semua' && item.divisi !== filterDivisi) return false;
    const q = searchText.trim().toLowerCase();
    if (q) {
      return (
        item.nomorReferensi.toLowerCase().includes(q) ||
        item.judulProyek.toLowerCase().includes(q) ||
        item.namaKlien.toLowerCase().includes(q) ||
        item.rincianItem.toLowerCase().includes(q) ||
        item.submittedByNama.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Penawaran & Dokumen' },
      ]}
      title="Penawaran & Dokumen Bisnis"
      subtitle="Persetujuan harga & generator Quotation, PO, Invoice, Surat Jalan"
      headerSearch={{
        value: searchText,
        onChange: setSearchText,
        placeholder: 'Cari nomor referensi, proyek, klien, atau sales...',
        filters: [
          {
            id: 'penawaran-status',
            label: 'Filter Status',
            value: filterStatus,
            defaultValue: 'semua',
            onChange: setFilterStatus,
            options: [
              { value: 'semua', label: 'Semua Status' },
              { value: 'pending_approval', label: 'Pending Approval' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
            ],
          },
          {
            id: 'penawaran-divisi',
            label: 'Filter Divisi',
            value: filterDivisi,
            defaultValue: 'semua',
            onChange: setFilterDivisi,
            options: [
              { value: 'semua', label: 'Semua Divisi' },
              { value: 'gmg_technology', label: 'GMG Technology' },
              { value: 'ruangkarya', label: 'RuangKarya by GMG' },
            ],
          },
        ],
      }}
    >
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
        ariaLabel="Pilih mode pengajuan harga atau dokumen bisnis"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'pricing', label: `Pengajuan Harga (${items.length})` },
          { id: 'dokumen', label: 'Template Dokumen (QT / PO / INV / DO)' },
        ]}
      >
        {activeTab === 'pricing' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-5">
              <div className="pb-1">
                <h2 className="text-base font-semibold">
                  Ajukan Persetujuan Harga Penawaran
                </h2>
              </div>

              <fetcher.Form method="post" className="mt-4 space-y-3.5">
                <input type="hidden" name="intent" value="submit" />

                <Input
                  label="Judul Proyek / Paket Pengadaan"
                  name="judulProyek"
                  required
                  value={judulProyek}
                  onChange={(e) => setJudulProyek(e.target.value)}
                  placeholder="Pengadaan IFP & Jaringan Kantor Cabang"
                />

                <Input
                  label="Nama Perusahaan / Instansi Klien"
                  name="namaKlien"
                  required
                  value={namaKlien}
                  onChange={(e) => setNamaKlien(e.target.value)}
                  placeholder="PT Klien Sejahtera"
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Divisi Pelaksana"
                    name="divisi"
                    value={divisi}
                    onChange={(e) =>
                      setDivisi(e.target.value as BlueprintDivisiId)
                    }
                    options={[
                      { value: 'gmg_technology', label: 'GMG Technology (IT)' },
                      { value: 'ruangkarya', label: 'RuangKarya by GMG' },
                    ]}
                  />
                  <Select
                    label="Skema Komersial"
                    name="skema"
                    value={skema}
                    onChange={(e) =>
                      setSkema(e.target.value as SkemaKomersialId)
                    }
                    options={[
                      { value: 'jual_putus_tender', label: 'Jual Putus / Tender' },
                      { value: 'sewa_rental', label: 'Sewa / Rental' },
                      { value: 'software_custom', label: 'Software / HRIS / Edu' },
                      { value: 'kemitraan_subkon', label: 'Main-Contractor / Subkon' },
                    ]}
                  />
                </div>

                <Textarea
                  label="Rincian Item & Kuantitas"
                  name="rincianItem"
                  rows={3}
                  required
                  value={rincianItem}
                  onChange={(e) => setRincianItem(e.target.value)}
                  placeholder="Contoh: 2 unit Server Rackmount, 4 Switch Cisco, Instalasi Kabel Cat6A..."
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <CurrencyInput
                    label="Estimasi HPP / Modal (Rp)"
                    name="estimasiHppRp"
                    min={0}
                    required
                    value={estimasiHppRp}
                    onValueChange={(raw) => setEstimasiHppRp(raw)}
                  />
                  <CurrencyInput
                    label="Harga Penawaran (Rp)"
                    name="hargaPenawaranRp"
                    min={1}
                    required
                    value={hargaPenawaranRp}
                    onValueChange={(raw) => setHargaPenawaranRp(raw)}
                  />
                </div>

                <p className="tabular-nums rounded border border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 py-2 text-xs">
                  Estimasi Margin Kotor:{' '}
                  <strong className="text-[var(--warna-aksen-emas)]">
                    {liveMarginPct}%
                  </strong>{' '}
                  (Rp {(jualNum - hppNum).toLocaleString('id-ID')})
                </p>

                <Textarea
                  label="Catatan Sales (Syarat TOP / Keterangan)"
                  name="catatanSales"
                  rows={2}
                  value={catatanSales}
                  onChange={(e) => setCatatanSales(e.target.value)}
                />

                <Button
                  type="submit"
                  variant="primary"
                  isLoading={fetcher.state !== 'idle'}
                  className="w-full"
                >
                  Kirim Pengajuan Harga
                </Button>
              </fetcher.Form>
            </Card>

            <Card className="p-5 lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <h2 className="text-base font-semibold">
                  Daftar Pengajuan &amp; Persetujuan ({filteredItems.length})
                </h2>
                <span className="text-xs text-[var(--warna-teks-muted)]">
                  {canApprove
                    ? 'Anda memiliki wewenang Approve/Reject'
                    : 'Menunggu persetujuan Manajer / Direktur'}
                </span>
              </div>

              {filteredItems.length === 0 ? (
                <p className="py-6 text-xs text-[var(--warna-teks-muted)]">
                  Belum ada pengajuan harga yang cocok dengan pencarian atau filter.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="tabular-nums text-xs font-semibold text-[var(--warna-aksen-emas)]">
                            {item.nomorReferensi} ·{' '}
                            {item.divisi === 'gmg_technology'
                              ? 'GMG Technology'
                              : 'RuangKarya by GMG'}
                          </p>
                          <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                            {item.judulProyek} — {item.namaKlien}
                          </h3>
                        </div>
                        <span className="text-xs font-semibold uppercase text-[var(--warna-teks-utama)]">
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--warna-teks-sekunder)]">
                        {item.rincianItem}
                      </p>

                      <div className="tabular-nums flex flex-wrap gap-4 text-xs text-[var(--warna-teks-utama)]">
                        <span>HPP: Rp {item.estimasiHppRp.toLocaleString('id-ID')}</span>
                        <span>
                          Penawaran: Rp {item.hargaPenawaranRp.toLocaleString('id-ID')}
                        </span>
                        <span className="font-semibold text-[var(--warna-aksen-emas)]">
                          Margin: {item.marginPersen}%
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--warna-teks-muted)]">
                        Diajukan oleh: {item.submittedByNama}
                        {item.approvedByNama
                          ? ` · Diputuskan oleh: ${item.approvedByNama}`
                          : ''}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => loadIntoTemplate(item)}
                        >
                          Muat ke Template Dokumen
                        </Button>

                        {canApprove && item.status === 'pending_approval' && (
                          <>
                            <fetcher.Form method="post">
                              <input type="hidden" name="intent" value="review" />
                              <input type="hidden" name="id" value={item.id} />
                              <input
                                type="hidden"
                                name="keputusan"
                                value="approved"
                              />
                              <Button
                                type="submit"
                                variant="primary"
                                size="sm"
                                isLoading={fetcher.state !== 'idle'}
                              >
                                Setujui Harga
                              </Button>
                            </fetcher.Form>

                            <fetcher.Form method="post">
                              <input type="hidden" name="intent" value="review" />
                              <input type="hidden" name="id" value={item.id} />
                              <input
                                type="hidden"
                                name="keputusan"
                                value="rejected"
                              />
                              <Button
                                type="submit"
                                variant="outline"
                                size="sm"
                                isLoading={fetcher.state !== 'idle'}
                              >
                                Tolak
                              </Button>
                            </fetcher.Form>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'dokumen' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="p-5 space-y-3.5 lg:col-span-5">
              <h2 className="text-base font-semibold pb-1">
                Konfigurasi Template Dokumen Resmi PT GMG
              </h2>
              <Select
                label="Jenis Dokumen"
                name="docJenis"
                value={docJenis}
                onChange={(e) =>
                  setDocJenis(e.target.value as JenisDokumenBisnis)
                }
                options={[
                  { value: 'quotation', label: 'Quotation (Penawaran Harga)' },
                  { value: 'purchase_order', label: 'Purchase Order (PO)' },
                  { value: 'invoice', label: 'Invoice Resmi (Status PKP)' },
                  { value: 'delivery_order', label: 'Delivery Order (Surat Jalan)' },
                ]}
              />
              <Select
                label="Identitas Divisi pada Kop Dokumen"
                name="docDivisi"
                value={docDivisi}
                onChange={(e) =>
                  setDocDivisi(e.target.value as BlueprintDivisiId)
                }
                options={[
                  { value: 'gmg_technology', label: 'GMG Technology (IT System Integrator)' },
                  { value: 'ruangkarya', label: 'RuangKarya by GMG (Interior & Signage)' },
                ]}
              />
              <Input
                label="Nomor Referensi"
                name="docNomor"
                value={docNomor}
                onChange={(e) => setDocNomor(e.target.value)}
                placeholder="Otomatis jika dikosongkan"
              />
              <Input
                label="Nama Klien / Tujuan"
                name="docKlien"
                value={docKlien}
                onChange={(e) => setDocKlien(e.target.value)}
                placeholder="PT Contoh Tujuan"
              />
              <Input
                label="Judul Proyek / Pengadaan"
                name="docProyek"
                value={docProyek}
                onChange={(e) => setDocProyek(e.target.value)}
                placeholder="Pengadaan Perangkat Kantor Pintar"
              />
              <Textarea
                label="Rincian Barang / Jasa"
                name="docRincian"
                rows={3}
                value={docRincian}
                onChange={(e) => setDocRincian(e.target.value)}
              />
              <CurrencyInput
                label="Subtotal Sebelum PPN (Rp)"
                name="docSubtotal"
                min={0}
                value={docSubtotal}
                onValueChange={(raw) => setDocSubtotal(raw)}
              />
            </Card>

            <Card className="p-6 lg:col-span-7 space-y-4">
              <div className="border-b-2 border-[var(--warna-aksen-emas)] pb-4">
                <p className="text-sm font-bold tracking-wide text-[var(--warna-teks-utama)]">
                  {docPreview.kopEntitas}
                </p>
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  {docPreview.kopSubDivisi}
                </p>
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold text-[var(--warna-teks-utama)]">
                    {docPreview.judulDokumen}
                  </h2>
                  <div className="tabular-nums text-right text-xs text-[var(--warna-teks-sekunder)]">
                    <p>No: {docPreview.nomorDokumen}</p>
                    <p>Tanggal: {formatTanggalSingkatWib(docPreview.tanggalIso)}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[var(--warna-teks-muted)]">Kepada Yth:</p>
                  <p className="mt-0.5 font-semibold text-[var(--warna-teks-utama)]">
                    {docPreview.klienTujuan}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--warna-teks-muted)]">Perihal / Proyek:</p>
                  <p className="mt-0.5 font-semibold text-[var(--warna-teks-utama)]">
                    {docPreview.judulProyek}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 text-xs space-y-2">
                <p className="font-semibold text-[var(--warna-teks-utama)]">
                  Uraian Pekerjaan / Spesifikasi Item:
                </p>
                <p className="whitespace-pre-line text-[var(--warna-teks-sekunder)]">
                  {docPreview.rincianItem}
                </p>
              </div>

              <div className="tabular-nums flex flex-col items-end space-y-1 pt-1 text-xs">
                <p>
                  Subtotal: <strong>Rp {docPreview.subtotalRp.toLocaleString('id-ID')}</strong>
                </p>
                {docPreview.jenis !== 'delivery_order' && (
                  <p>
                    PPN 11% (PKP):{' '}
                    <strong>Rp {docPreview.ppn11Rp.toLocaleString('id-ID')}</strong>
                  </p>
                )}
                <p className="text-sm font-bold text-[var(--warna-aksen-emas)]">
                  Total Dokumen: Rp {docPreview.totalRp.toLocaleString('id-ID')}
                </p>
              </div>

              <p className="rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] p-3 text-[11px] leading-relaxed text-[var(--warna-teks-muted)]">
                {docPreview.catatanLegal}
              </p>
            </Card>
          </div>
        )}
      </SegmentedTabs>
    </AdminLayout>
  );
}
