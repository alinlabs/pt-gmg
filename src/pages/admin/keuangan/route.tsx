import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import { Calculator, Wallet } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  addLeanFinanceEntryFromAdmin,
  getFinanceSnapshotForAdmin,
  updateBudgetPlanRowFromAdmin,
} from '@/services/blueprint-portal-store';
import type { BlueprintDivisiId, LeanFinanceEntry } from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Keuangan & Anggaran 3 Bulan');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'finance:read');
  const snap = getFinanceSnapshotForAdmin(session);
  return {
    user: session.user,
    canWrite: canPerformAdminAction(session.user, 'finance:write'),
    entries: snap.ok ? snap.entries : [],
    budgetRows: snap.ok ? snap.budgetRows : [],
    summary: snap.ok
      ? snap.summary
      : {
          totalPemasukanRp: 0,
          totalPengeluaranRp: 0,
          saldoKasRp: 0,
          totalBiayaBulan1Rp: 0,
          totalBiayaBulan2Rp: 0,
          totalBiayaBulan3Rp: 0,
          targetOmzetBulan1Rp: 0,
          targetOmzetBulan2Rp: 0,
          targetOmzetBulan3Rp: 0,
        },
  };
}

export async function action({ request }: Route.ActionArgs) {
  const gate = requireAdminAction(request, 'finance:write');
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
  const intent = String(form.get('intent') ?? 'add_entry');

  if (intent === 'update_budget') {
    const res = updateBudgetPlanRowFromAdmin(gate.session, {
      id: String(form.get('id') ?? ''),
      bulan1Rp: Number(form.get('bulan1Rp') ?? 0),
      bulan2Rp: Number(form.get('bulan2Rp') ?? 0),
      bulan3Rp: Number(form.get('bulan3Rp') ?? 0),
    });
    return {
      ok: res.ok,
      intent,
      message: res.ok
        ? `Rencana anggaran "${res.row.pos}" diperbarui.`
        : res.message,
    };
  }

  const res = addLeanFinanceEntryFromAdmin(gate.session, {
    tanggal: String(form.get('tanggal') ?? ''),
    jenis: String(form.get('jenis') ?? 'pemasukan') as
      | 'pemasukan'
      | 'pengeluaran',
    kategoriPos: String(
      form.get('kategoriPos') ?? 'Biaya Kantor & Digital',
    ) as LeanFinanceEntry['kategoriPos'],
    divisi: String(form.get('divisi') ?? 'korporat') as
      | BlueprintDivisiId
      | 'korporat',
    deskripsi: String(form.get('deskripsi') ?? ''),
    nominalRp: Number(form.get('nominalRp') ?? 0),
    referensiDokumen: String(form.get('referensiDokumen') ?? ''),
  });

  return {
    ok: res.ok,
    intent,
    message: res.ok
      ? `Transaksi "${res.entry.deskripsi}" (Rp ${res.entry.nominalRp.toLocaleString('id-ID')}) dicatat.`
      : res.message,
  };
}

export default function AdminKeuanganPage({ loaderData }: Route.ComponentProps) {
  const { user, canWrite, entries, budgetRows, summary } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; intent?: string; message: string }>();

  const [activeTab, setActiveTab] = useState<string>('ledger');
  const [tanggal, setTanggal] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [jenis, setJenis] = useState<'pemasukan' | 'pengeluaran'>('pengeluaran');
  const [kategoriPos, setKategoriPos] = useState<LeanFinanceEntry['kategoriPos']>(
    'Biaya Kantor & Digital',
  );
  const [divisi, setDivisi] = useState<BlueprintDivisiId | 'korporat'>(
    'korporat',
  );
  const [deskripsi, setDeskripsi] = useState('');
  const [nominalRp, setNominalRp] = useState('0');
  const [referensiDokumen, setReferensiDokumen] = useState('');

  useEffect(() => {
    if (
      fetcher.state === 'idle' &&
      fetcher.data?.ok &&
      fetcher.data.intent === 'add_entry'
    ) {
      setDeskripsi('');
      setNominalRp('0');
      setReferensiDokumen('');
    }
  }, [fetcher.state, fetcher.data]);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Keuangan & Anggaran' },
      ]}
      title="Akuntansi Ramping (Lean Finance) & Anggaran 3 Bulan"
      subtitle="Pencatatan transaksi wajib sejak hari ke-1 sekaligus prototipe modul akuntansi internal & pemantauan modal kerja 90 hari pertama."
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 tabular-nums">
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Total Pemasukan</p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-sukses)]">
            Rp {summary.totalPemasukanRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Total Pengeluaran</p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-error)]">
            Rp {summary.totalPengeluaranRp.toLocaleString('id-ID')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Saldo Kas Bersih</p>
          <p className="mt-1 text-xl font-semibold text-[var(--warna-teks-utama)]">
            Rp {summary.saldoKasRp.toLocaleString('id-ID')}
          </p>
        </Card>
      </div>

      <SegmentedTabs
        ariaLabel="Pilih tampilan keuangan internal GMG"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'ledger', label: `Buku Kas Harian (${entries.length})` },
          { id: 'budget', label: 'Anggaran Awal & Target Omzet (3 Bulan)' },
        ]}
      >
        {activeTab === 'ledger' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {canWrite && (
              <Card className="p-5 lg:col-span-5">
                <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
                  <Wallet
                    className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold">
                    Catat Transaksi Keuangan (Hari ke-1)
                  </h2>
                </div>

                <fetcher.Form method="post" className="mt-4 space-y-3.5">
                  <input type="hidden" name="intent" value="add_entry" />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Tanggal"
                      name="tanggal"
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      required
                    />
                    <Select
                      label="Arus Kas"
                      name="jenis"
                      value={jenis}
                      onChange={(e) =>
                        setJenis(e.target.value as 'pemasukan' | 'pengeluaran')
                      }
                      options={[
                        { value: 'pemasukan', label: 'Pemasukan (Cash-In)' },
                        { value: 'pengeluaran', label: 'Pengeluaran (Cash-Out)' },
                      ]}
                    />
                  </div>

                  <Select
                    label="Pos Kategori"
                    name="kategoriPos"
                    value={kategoriPos}
                    onChange={(e) =>
                      setKategoriPos(
                        e.target.value as LeanFinanceEntry['kategoriPos'],
                      )
                    }
                    options={[
                      { value: 'Proyek / PO Klien', label: 'Proyek / PO Klien' },
                      { value: 'Sewa / Maintenance', label: 'Sewa / Maintenance' },
                      { value: 'Biaya Legal & Pajak', label: 'Biaya Legal & Pajak' },
                      {
                        value: 'Biaya Kantor & Digital',
                        label: 'Biaya Kantor & Digital',
                      },
                      {
                        value: 'Biaya Pemasaran & Transport',
                        label: 'Biaya Pemasaran & Transport',
                      },
                      { value: 'Gaji / Fee Tim Inti', label: 'Gaji / Fee Tim Inti' },
                      { value: 'HPP / Subkontraktor', label: 'HPP / Subkontraktor' },
                    ]}
                  />

                  <Select
                    label="Unit / Divisi"
                    name="divisi"
                    value={divisi}
                    onChange={(e) =>
                      setDivisi(
                        e.target.value as BlueprintDivisiId | 'korporat',
                      )
                    }
                    options={[
                      { value: 'korporat', label: 'Korporat PT GMG (Umum)' },
                      { value: 'gmg_technology', label: 'GMG Technology' },
                      { value: 'ruangkarya', label: 'RuangKarya by GMG' },
                    ]}
                  />

                  <Input
                    label="Keterangan Transaksi"
                    name="deskripsi"
                    required
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    placeholder="Contoh: Biaya pembaruan sertifikat elektronik e-Faktur"
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Nominal (Rp)"
                      name="nominalRp"
                      type="number"
                      min={1}
                      required
                      value={nominalRp}
                      onChange={(e) => setNominalRp(e.target.value)}
                    />
                    <Input
                      label="No. Referensi / Invoice"
                      name="referensiDokumen"
                      value={referensiDokumen}
                      onChange={(e) => setReferensiDokumen(e.target.value)}
                      placeholder="Opsional"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={fetcher.state !== 'idle'}
                    className="w-full"
                  >
                    Simpan Transaksi
                  </Button>
                </fetcher.Form>
              </Card>
            )}

            <Card className="p-5 lg:col-span-7 space-y-4">
              <h2 className="text-base font-semibold border-b border-[var(--warna-border)] pb-3">
                Riwayat Transaksi Tercatat ({entries.length})
              </h2>

              {entries.length === 0 ? (
                <p className="py-6 text-xs text-[var(--warna-teks-muted)]">
                  Belum ada transaksi dicatat pada sesi ini. Mulai catat pengeluaran reaktivasi atau pemasukan proyek dari hari pertama.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                        <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                        <th className="px-3 py-2.5 font-semibold">Pos &amp; Keterangan</th>
                        <th className="px-3 py-2.5 font-semibold text-right">
                          Nominal (Rp)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--warna-border)] last:border-b-0"
                        >
                          <td className="px-3 py-2.5 whitespace-nowrap text-[var(--warna-teks-muted)]">
                            {item.tanggal}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-[var(--warna-teks-utama)]">
                              {item.deskripsi}
                            </p>
                            <p className="text-[var(--warna-teks-muted)]">
                              {item.kategoriPos} · {item.divisi}
                              {item.referensiDokumen ? ` · ${item.referensiDokumen}` : ''}
                            </p>
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                              item.jenis === 'pemasukan'
                                ? 'text-[var(--warna-sukses)]'
                                : 'text-[var(--warna-error)]'
                            }`}
                          >
                            {item.jenis === 'pemasukan' ? '+' : '-'} Rp{' '}
                            {item.nominalRp.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'budget' && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
              <Calculator
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Anggaran Awal &amp; Target Keuangan 3 Bulan Pertama
              </h2>
            </div>

            <div className="space-y-3">
              {budgetRows.map((row) => (
                <fetcher.Form
                  key={row.id}
                  method="post"
                  className="grid grid-cols-1 gap-3 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3.5 lg:grid-cols-12 lg:items-end"
                >
                  <input type="hidden" name="intent" value="update_budget" />
                  <input type="hidden" name="id" value={row.id} />

                  <div className="lg:col-span-5">
                    <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                      {row.tipe === 'target_omzet'
                        ? 'Target Pendapatan Kotor'
                        : 'Pos Biaya Operasional'}
                    </p>
                    <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                      {row.pos}
                    </p>
                    <p className="text-xs text-[var(--warna-teks-sekunder)]">
                      {row.keterangan}
                    </p>
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Bulan 1 (Rp)
                    </label>
                    <input
                      name="bulan1Rp"
                      type="number"
                      min={0}
                      defaultValue={row.bulan1Rp}
                      disabled={!canWrite}
                      className="mt-1 w-full rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Bulan 2 (Rp)
                    </label>
                    <input
                      name="bulan2Rp"
                      type="number"
                      min={0}
                      defaultValue={row.bulan2Rp}
                      disabled={!canWrite}
                      className="mt-1 w-full rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Bulan 3 (Rp)
                    </label>
                    <input
                      name="bulan3Rp"
                      type="number"
                      min={0}
                      defaultValue={row.bulan3Rp}
                      disabled={!canWrite}
                      className="mt-1 w-full rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>

                  <div className="lg:col-span-1 flex justify-end">
                    {canWrite && (
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        isLoading={fetcher.state !== 'idle'}
                      >
                        Simpan
                      </Button>
                    )}
                  </div>
                </fetcher.Form>
              ))}
            </div>

            <div className="tabular-nums grid grid-cols-1 gap-4 rounded-md border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan-sekunder)] p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="font-semibold text-[var(--warna-teks-utama)]">
                  Bulan 1 · Ringkasan
                </p>
                <p className="mt-1">
                  Biaya: Rp {summary.totalBiayaBulan1Rp.toLocaleString('id-ID')}
                </p>
                <p className="font-semibold text-[var(--warna-aksen-emas)]">
                  Target Omzet: Rp{' '}
                  {summary.targetOmzetBulan1Rp.toLocaleString('id-ID')}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[var(--warna-teks-utama)]">
                  Bulan 2 · Ringkasan
                </p>
                <p className="mt-1">
                  Biaya: Rp {summary.totalBiayaBulan2Rp.toLocaleString('id-ID')}
                </p>
                <p className="font-semibold text-[var(--warna-aksen-emas)]">
                  Target Omzet: Rp{' '}
                  {summary.targetOmzetBulan2Rp.toLocaleString('id-ID')}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[var(--warna-teks-utama)]">
                  Bulan 3 · Ringkasan
                </p>
                <p className="mt-1">
                  Biaya: Rp {summary.totalBiayaBulan3Rp.toLocaleString('id-ID')}
                </p>
                <p className="font-semibold text-[var(--warna-aksen-emas)]">
                  Target Omzet: Rp{' '}
                  {summary.targetOmzetBulan3Rp.toLocaleString('id-ID')}
                </p>
              </div>
            </div>
          </Card>
        )}
      </SegmentedTabs>
    </AdminLayout>
  );
}
