import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardCheck, FileCheck2, ShieldAlert } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout, Alert, Button, Card } from '@/components';
import {
  BLUEPRINT_CATATAN_RISIKO_TENDER,
  BLUEPRINT_COMPANY_PROFILE,
  BLUEPRINT_KBLI_LIST,
} from '@/data/blueprint-catalog';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { listLegalChecklistForAdmin } from '@/services/blueprint-portal-store';
import {
  loadOrSeedLegalChecklist,
  saveLocalLegalChecklistItem,
} from '@/services/local-portal-db';
import type { BlueprintLegalChecklistItem } from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Kesiapan Legalitas & Bank PT');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'operations:read');
  const res = listLegalChecklistForAdmin(session);
  const items = res.ok ? res.items : [];
  return {
    user: session.user,
    items,
    canWrite: canPerformAdminAction(session.user, 'operations:write'),
  };
}

export default function AdminLegalitasPage({ loaderData }: Route.ComponentProps) {
  const { user, items: initialSeed, canWrite } = loaderData;

  const [items, setItems] = useState<BlueprintLegalChecklistItem[]>(initialSeed);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    loadOrSeedLegalChecklist(initialSeed).then((loaded) => {
      if (active) {
        setItems(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  async function handleSaveItem(
    event: FormEvent<HTMLFormElement>,
    item: BlueprintLegalChecklistItem,
  ) {
    event.preventDefault();
    if (!canWrite || isSaving) return;

    const formData = new FormData(event.currentTarget);
    const updated: BlueprintLegalChecklistItem = {
      ...item,
      kondisiSaatIni: String(formData.get('kondisiSaatIni') ?? '').trim(),
      status: String(formData.get('status') ?? item.status) as
        | 'belum'
        | 'proses'
        | 'selesai',
      catatan: String(formData.get('catatan') ?? '').trim(),
      updatedAtIso: new Date().toISOString(),
      updatedByEmail: user.email,
    };

    setIsSaving(true);
    await saveLocalLegalChecklistItem(updated);
    setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `Status "${updated.komponen}" diperbarui menjadi "${updated.status}".`,
    });
  }

  const selesaiCount = items.filter((item) => item.status === 'selesai').length;

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'Legalitas & Bank PT' },
      ]}
      title="Audit Legalitas, Pajak & Rekening Bank PT"
      subtitle={`Checklist wajib Minggu 1–2 sebelum menerbitkan penawaran atau faktur resmi · Target Re-Launching ${BLUEPRINT_COMPANY_PROFILE.targetReLaunching}.`}
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Progres Audit Legal</p>
          <p className="tabular-nums mt-1 text-2xl font-semibold text-[var(--warna-teks-utama)]">
            {selesaiCount} / {items.length} Selesai
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">Alamat Operasional</p>
          <p className="mt-1 text-xs font-medium text-[var(--warna-teks-utama)]">
            {BLUEPRINT_COMPANY_PROFILE.catatanAlamatOperasional}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--warna-teks-muted)]">PIC Utama</p>
          <p className="mt-1 text-sm font-semibold text-[var(--warna-aksen-emas)]">
            {BLUEPRINT_COMPANY_PROFILE.penanggungJawabUtama}
          </p>
          <p className="mt-0.5 text-xs text-[var(--warna-teks-sekunder)]">
            Berdiri {BLUEPRINT_COMPANY_PROFILE.tahunBerdiri} · Re-Launch{' '}
            {BLUEPRINT_COMPANY_PROFILE.targetReLaunching}
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[var(--warna-border)] px-5 py-3.5">
          <ClipboardCheck
            className="h-4 w-4 text-[var(--warna-aksen-emas)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold">
            Daftar Periksa Legalitas, Pajak &amp; Perbankan (Minggu 1–2)
          </h2>
        </div>

        <div className="divide-y divide-[var(--warna-border)]">
          {items.map((item) => (
            <form
              key={`${item.id}-${item.updatedAtIso}`}
              onSubmit={(e) => handleSaveItem(e, item)}
              className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:items-center"
            >
              <div className="space-y-1 lg:col-span-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                    {item.tenggatWaktu}
                  </span>
                  <span className="text-xs text-[var(--warna-teks-muted)]">
                    · PIC: {item.pic}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  {item.komponen}
                </h3>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  {item.targetTindakan}
                </p>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor={`kondisi-${item.id}`}
                  className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                >
                  Kondisi Saat Ini
                </label>
                <input
                  id={`kondisi-${item.id}`}
                  name="kondisiSaatIni"
                  defaultValue={item.kondisiSaatIni}
                  disabled={!canWrite}
                  className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 py-1.5 text-xs text-[var(--warna-teks-utama)]"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`status-${item.id}`}
                  className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                >
                  Status
                </label>
                <select
                  id={`status-${item.id}`}
                  name="status"
                  defaultValue={item.status}
                  disabled={!canWrite}
                  className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 py-1.5 text-xs font-medium text-[var(--warna-teks-utama)]"
                >
                  <option value="belum">Belum</option>
                  <option value="proses">Proses</option>
                  <option value="selesai">Selesai</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`catatan-${item.id}`}
                  className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                >
                  Catatan Progres
                </label>
                <input
                  id={`catatan-${item.id}`}
                  name="catatan"
                  defaultValue={item.catatan}
                  disabled={!canWrite}
                  placeholder="No. resi / catatan..."
                  className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 py-1.5 text-xs text-[var(--warna-teks-utama)]"
                />
              </div>

              <div className="lg:col-span-1 flex justify-end">
                {canWrite ? (
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    isLoading={isSaving}
                  >
                    Simpan
                  </Button>
                ) : (
                  <span className="text-[11px] text-[var(--warna-teks-muted)]">
                    Baca saja
                  </span>
                )}
              </div>
            </form>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            <span>Referensi KBLI OSS RBA (1 PT, 2 Divisi)</span>
          </div>
          <ul className="space-y-2 text-xs">
            {BLUEPRINT_KBLI_LIST.map((kbli) => (
              <li
                key={kbli.kode}
                className="rounded border border-[var(--warna-border)] bg-[var(--warna-latar)] p-2.5"
              >
                <p className="font-semibold text-[var(--warna-teks-utama)]">
                  KBLI {kbli.kode} · {kbli.nama}
                </p>
                <p className="mt-0.5 text-[var(--warna-teks-sekunder)]">
                  {kbli.catatan}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Evaluasi Risiko Tender Swasta vs Pemerintah</span>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
            <div className="rounded border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
              <p className="font-semibold text-[var(--warna-teks-utama)]">
                Swasta / Korporasi B2B (Status PKP)
              </p>
              <p className="mt-1">{BLUEPRINT_CATATAN_RISIKO_TENDER.swastaB2B}</p>
            </div>
            <div className="rounded border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
              <p className="font-semibold text-[var(--warna-teks-utama)]">
                Proyek Pemerintah / BUMN (Syarat SBU Konstruksi)
              </p>
              <p className="mt-1">
                {BLUEPRINT_CATATAN_RISIKO_TENDER.pemerintahBumn}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
