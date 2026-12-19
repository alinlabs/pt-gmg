import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Button,
  Card,
  CurrencyInput,
  DateInput,
  Input,
  Select,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { getFinanceSnapshotForAdmin } from '@/services/blueprint-portal-store';
import {
  computeRencanaRealisasiMap,
  createSimpleFinanceEntry,
  FINANCE_CATEGORY_OPTIONS,
  getDefaultFinanceCategory,
  loadOrSeedFinanceEntries,
  saveLocalFinanceEntry,
} from '@/services/local-portal-db';
import type { LeanFinanceEntry } from '@/types/blueprint';
import {
  BuktiTransaksiUpload,
  RealisasiRencanaSelect,
} from '../components/pengeluaran-extras';

export function meta() {
  return adminNoIndexMeta('Tambah Transaksi Keuangan');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'finance:write');
  const snap = getFinanceSnapshotForAdmin(session);
  return {
    user: session.user,
    entries: snap.ok ? snap.entries : [],
  };
}

export default function AdminKeuanganTambahPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, entries: initialSeed } = loaderData;
  const navigate = useNavigate();

  const [entries, setEntries] = useState<LeanFinanceEntry[]>(initialSeed);
  const [tanggal, setTanggal] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [jenis, setJenis] = useState<'rencana' | 'pengeluaran' | 'pemasukan'>(
    'rencana',
  );
  const [kategoriPos, setKategoriPos] = useState<LeanFinanceEntry['kategoriPos']>(
    () => getDefaultFinanceCategory('rencana'),
  );
  const [deskripsi, setDeskripsi] = useState('');
  const [nominalRp, setNominalRp] = useState('');
  const [rencanaId, setRencanaId] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [buktiFileName, setBuktiFileName] = useState('');
  const [buktiFileId, setBuktiFileId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedFinanceEntries(initialSeed).then((loaded) => {
      if (active) setEntries(loaded);
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  const rencanaOptions = useMemo(() => {
    const map = computeRencanaRealisasiMap(entries);
    return entries
      .filter((item) => item.jenis === 'rencana')
      .map((item) => ({
        id: item.id,
        deskripsi: item.deskripsi,
        anggaranAwalRp: map[item.id]?.anggaranAwalRp ?? item.nominalRp,
        sisaRp: map[item.id]?.sisaRp ?? item.nominalRp,
      }));
  }, [entries]);

  function handleJenisChange(nextJenis: 'rencana' | 'pengeluaran' | 'pemasukan') {
    const prevDefault = getDefaultFinanceCategory(jenis);
    setJenis(nextJenis);
    if (kategoriPos === prevDefault) {
      setKategoriPos(getDefaultFinanceCategory(nextJenis));
    }
    if (nextJenis !== 'pengeluaran') {
      setRencanaId('');
    }
    if (nextJenis === 'rencana') {
      setBuktiUrl('');
      setBuktiFileName('');
      setBuktiFileId('');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;

    const created = createSimpleFinanceEntry({
      tanggal,
      jenis,
      kategoriPos,
      deskripsi,
      nominalRp: Number(nominalRp || 0),
      recordedByNama: user.nama,
      rencanaId: jenis === 'pengeluaran' ? rencanaId : '',
      buktiUrl: jenis !== 'rencana' ? buktiUrl : '',
      buktiFileName: jenis !== 'rencana' ? buktiFileName : '',
      buktiFileId: jenis !== 'rencana' ? buktiFileId : '',
    });

    if (!created.ok) {
      setErrorMsg(created.message);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    await saveLocalFinanceEntry(created.entry);
    navigate('/admin/keuangan', {
      state: {
        feedback: {
          ok: true,
          message: `Transaksi "${created.entry.deskripsi}" (Rp ${created.entry.nominalRp.toLocaleString('id-ID')}) berhasil disimpan.`,
        },
      },
    });
  }

  const formId = 'form-keuangan-tambah';

  return (
    <AdminLayout
      user={user}
      backHref="/admin/keuangan"
      backLabel="Kembali ke Keuangan Umum"
      title="Tambah Catatan Keuangan"
      subtitle="Catat rencana, pengeluaran, atau pemasukan beserta bukti gambar transaksi"
      fullWidth
      bottomBar={
        <Button
          type="submit"
          form={formId}
          variant="primary"
          size="sm"
          isLoading={isSaving}
          className="w-full justify-center"
        >
          Simpan Catatan
        </Button>
      }
    >
      <div className="w-full space-y-4">
        {errorMsg && (
          <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        )}

        <Card className="p-6">
          <form id={formId} onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <DateInput
                label="Tanggal"
                name="tanggal"
                required
                value={tanggal}
                onValueChange={setTanggal}
              />
              <Select
                label="Jenis"
                name="jenis"
                value={jenis}
                onChange={(e) =>
                  handleJenisChange(
                    e.target.value as 'rencana' | 'pengeluaran' | 'pemasukan',
                  )
                }
                options={[
                  { value: 'rencana', label: 'Rencana' },
                  { value: 'pengeluaran', label: 'Pengeluaran' },
                  { value: 'pemasukan', label: 'Pemasukan' },
                ]}
              />
              <Select
                label="Kategori"
                name="kategoriPos"
                value={kategoriPos}
                onChange={(e) =>
                  setKategoriPos(
                    e.target.value as LeanFinanceEntry['kategoriPos'],
                  )
                }
                options={FINANCE_CATEGORY_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                }))}
              />
            </div>

            {jenis === 'pengeluaran' && (
              <RealisasiRencanaSelect
                rencanaOptions={rencanaOptions}
                rencanaId={rencanaId}
                onRencanaIdChange={setRencanaId}
              />
            )}

            <Input
              label="Keterangan"
              name="deskripsi"
              required
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Contoh: Beli perlengkapan kantor / DP klien"
            />

            <CurrencyInput
              label="Nominal (Rp)"
              name="nominalRp"
              min={1}
              required
              value={nominalRp}
              onValueChange={(raw) => setNominalRp(raw)}
              placeholder="0"
            />

            {(jenis === 'pengeluaran' || jenis === 'pemasukan') && (
              <BuktiTransaksiUpload
                buktiUrl={buktiUrl}
                buktiFileName={buktiFileName}
                onBuktiChange={(next) => {
                  setBuktiUrl(next.url);
                  setBuktiFileName(next.fileName);
                  setBuktiFileId(next.fileId);
                }}
              />
            )}
          </form>
        </Card>
      </div>
    </AdminLayout>
  );
}
