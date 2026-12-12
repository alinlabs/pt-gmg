import { useState } from 'react';
import { useFetcher } from 'react-router';
import {
  BookOpen,
  Briefcase,
  Compass,
  Cpu,
  GraduationCap,
} from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import {
  BLUEPRINT_COMPRO_TRACKS,
  BLUEPRINT_DIVISIONS,
  BLUEPRINT_LND_MODULES,
  BLUEPRINT_SOP_KPI_LIST,
} from '@/data/blueprint-catalog';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  listGtmPlansForAdmin,
  updateGtmPlanFromAdmin,
} from '@/services/blueprint-portal-store';
import type { GtmMonthPlan } from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Operasional 90 Hari, SOP, KPI & L&D');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'operations:read');
  const gtmRes = listGtmPlansForAdmin(session);
  return {
    user: session.user,
    gtmPlans: gtmRes.ok ? gtmRes.plans : [],
    canWrite: canPerformAdminAction(session.user, 'operations:write'),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const gate = requireAdminAction(request, 'operations:write');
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
  const id = String(form.get('id') ?? '') as GtmMonthPlan['id'];
  const status = String(form.get('status') ?? 'belum_mulai') as GtmMonthPlan['status'];
  const progresPersen = Number(form.get('progresPersen') ?? 0);
  const catatanLapangan = String(form.get('catatanLapangan') ?? '');

  const res = updateGtmPlanFromAdmin(gate.session, {
    id,
    status,
    progresPersen,
    catatanLapangan,
  });

  return {
    ok: res.ok,
    message: res.ok
      ? `Progres ${res.plan.judul} disimpan (${res.plan.progresPersen}%).`
      : res.message,
  };
}

export default function AdminOperasionalPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, gtmPlans, canWrite } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; message: string }>();
  const [activeTab, setActiveTab] = useState<string>('gtm_90');

  const gmgTechInternalProducts =
    BLUEPRINT_DIVISIONS[0]?.kelompok
      .flatMap((k) => k.items)
      .filter((item) => item.unggulanProdukGmg) ?? [];

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: '90 Hari, SOP & L&D' },
      ]}
      title="Rencana Eksekusi 90 Hari, SOP/KPI & Learning Center"
      subtitle="Pusat operasional terpadu untuk eksekusi Go-To-Market Bulan 1–3, tata kelola SOP & KPI, produk internal GMG, Sales Kit Dual-Compro, serta modul L&D."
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
        ariaLabel="Navigasi modul operasional internal GMG"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'gtm_90', label: 'Eksekusi 90 Hari (GTM)' },
          { id: 'sop_kpi', label: 'SOP & KPI Departemen' },
          { id: 'produk_internal', label: 'Produk Internal (HRIS & Edu)' },
          { id: 'sales_kit', label: 'Sales Kit Dual-Compro' },
          { id: 'lnd', label: 'Learning & Development (L&D)' },
        ]}
      >
        {activeTab === 'gtm_90' && (
          <div className="space-y-4">
            {gtmPlans.map((plan) => (
              <Card key={plan.id} className="p-5">
                <fetcher.Form
                  method="post"
                  className="grid grid-cols-1 gap-4 lg:grid-cols-12"
                >
                  <input type="hidden" name="id" value={plan.id} />

                  <div className="space-y-2 lg:col-span-7">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Rencana Go-To-Market</span>
                    </div>
                    <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                      {plan.judul}
                    </h2>
                    <p className="text-xs text-[var(--warna-teks-sekunder)]">
                      <strong className="text-[var(--warna-teks-utama)]">Fokus:</strong>{' '}
                      {plan.fokus}
                    </p>
                    <p className="text-xs text-[var(--warna-teks-sekunder)]">
                      <strong className="text-[var(--warna-teks-utama)]">
                        Target Aktivitas:
                      </strong>{' '}
                      {plan.targetAktivitas}
                    </p>
                    <p className="text-xs text-[var(--warna-teks-sekunder)]">
                      <strong className="text-[var(--warna-teks-utama)]">
                        Target Output:
                      </strong>{' '}
                      {plan.targetOutput}
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-[var(--warna-border)] pt-3 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-5 lg:pt-0">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`gtm-status-${plan.id}`}
                          className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                        >
                          Status Fase
                        </label>
                        <select
                          id={`gtm-status-${plan.id}`}
                          name="status"
                          defaultValue={plan.status}
                          disabled={!canWrite}
                          className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 py-1.5 text-xs"
                        >
                          <option value="belum_mulai">Belum Mulai</option>
                          <option value="berjalan">Sedang Berjalan</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`gtm-prog-${plan.id}`}
                          className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                        >
                          Progres (%)
                        </label>
                        <input
                          id={`gtm-prog-${plan.id}`}
                          name="progresPersen"
                          type="number"
                          min={0}
                          max={100}
                          defaultValue={plan.progresPersen}
                          disabled={!canWrite}
                          className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 py-1.5 text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`gtm-note-${plan.id}`}
                        className="block text-[11px] font-medium text-[var(--warna-teks-muted)]"
                      >
                        Catatan Evaluasi / Realisasi
                      </label>
                      <textarea
                        id={`gtm-note-${plan.id}`}
                        name="catatanLapangan"
                        rows={2}
                        defaultValue={plan.catatanLapangan}
                        disabled={!canWrite}
                        className="mt-1 w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    {canWrite && (
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        isLoading={fetcher.state !== 'idle'}
                      >
                        Simpan Progres Fase
                      </Button>
                    )}
                  </div>
                </fetcher.Form>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'sop_kpi' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {BLUEPRINT_SOP_KPI_LIST.map((unit) => (
              <Card key={unit.id} className="p-5 space-y-3">
                <div className="border-b border-[var(--warna-border)] pb-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
                    <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{unit.picPeran}</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-[var(--warna-teks-utama)]">
                    {unit.departemen}
                  </h2>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                    Standar Operasional Prosedur (SOP):
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[var(--warna-teks-sekunder)]">
                    {unit.ringkasSop.map((step) => (
                      <li key={step}>• {step}</li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-[var(--warna-border)] pt-2.5">
                  <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                    KPI Utama Departemen:
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[var(--warna-teks-utama)]">
                    {unit.kpiUtama.map((kpi) => (
                      <li key={kpi}>✓ {kpi}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'produk_internal' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {gmgTechInternalProducts.map((prod) => (
              <Card key={prod.nama} className="p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  <Cpu className="h-4 w-4" aria-hidden="true" />
                  <span>Produk Komersial Internal GMG</span>
                </div>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  {prod.nama}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {prod.detail}
                </p>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'sales_kit' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {BLUEPRINT_COMPRO_TRACKS.map((track) => (
              <Card key={track.id} className="p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{track.sasaran}</span>
                </div>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  {track.judul}
                </h2>
                <ul className="space-y-1.5 border-t border-[var(--warna-border)] pt-3 text-xs text-[var(--warna-teks-sekunder)]">
                  {track.isiDeck.map((slide) => (
                    <li key={slide}>• {slide}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'lnd' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {BLUEPRINT_LND_MODULES.map((mod) => (
              <Card key={mod.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    <span>{mod.durasi}</span>
                  </span>
                </div>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  {mod.judul}
                </h2>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  {mod.ringkas}
                </p>
                <ul className="space-y-1 border-t border-[var(--warna-border)] pt-2.5 text-xs text-[var(--warna-teks-utama)]">
                  {mod.materiInti.map((materi) => (
                    <li key={materi}>• {materi}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </SegmentedTabs>
    </AdminLayout>
  );
}
