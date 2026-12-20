import { useEffect, useRef, useState } from 'react';
import { useFetcher } from 'react-router';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { Select } from '@/components/ui/select';
import { StepperInput } from '@/components/ui/stepper-input';
import { Textarea } from '@/components/ui/textarea';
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
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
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
  const { pushFeedback } = useToast();
  const lastFeedbackRef = useRef<typeof fetcher.data>(undefined);
  const [activeTab, setActiveTab] = useState<string>('gtm_90');
  const [searchText, setSearchText] = useState('');
  const [gtmStatusFilter, setGtmStatusFilter] = useState<string>('semua');
  const q = searchText.trim().toLowerCase();

  useEffect(() => {
    if (
      fetcher.data?.message &&
      fetcher.data !== lastFeedbackRef.current
    ) {
      lastFeedbackRef.current = fetcher.data;
      pushFeedback({
        ok: Boolean(fetcher.data.ok),
        mediaKind: fetcher.data.ok ? 'update' : undefined,
        message: fetcher.data.message,
      });
    }
  }, [fetcher.data, pushFeedback]);

  const filteredGtmPlans = gtmPlans.filter((plan) => {
    if (gtmStatusFilter !== 'semua' && plan.status !== gtmStatusFilter) return false;
    if (!q) return true;
    return (
      plan.judul.toLowerCase().includes(q) ||
      plan.fokus.toLowerCase().includes(q) ||
      plan.targetAktivitas.toLowerCase().includes(q) ||
      plan.targetOutput.toLowerCase().includes(q) ||
      plan.catatanLapangan.toLowerCase().includes(q)
    );
  });

  const filteredSopKpi = q
    ? BLUEPRINT_SOP_KPI_LIST.filter(
        (u) =>
          u.departemen.toLowerCase().includes(q) ||
          u.picPeran.toLowerCase().includes(q) ||
          u.ringkasSop.some((s) => s.toLowerCase().includes(q)) ||
          u.kpiUtama.some((k) => k.toLowerCase().includes(q)),
      )
    : BLUEPRINT_SOP_KPI_LIST;

  const gmgTechInternalProducts = (
    BLUEPRINT_DIVISIONS[0]?.kelompok
      .flatMap((k) => k.items)
      .filter((item) => item.unggulanProdukGmg) ?? []
  ).filter((prod) =>
    !q
      ? true
      : prod.nama.toLowerCase().includes(q) ||
        prod.detail.toLowerCase().includes(q),
  );

  const filteredComproTracks = q
    ? BLUEPRINT_COMPRO_TRACKS.filter(
        (t) =>
          t.judul.toLowerCase().includes(q) ||
          t.sasaran.toLowerCase().includes(q) ||
          t.isiDeck.some((s) => s.toLowerCase().includes(q)),
      )
    : BLUEPRINT_COMPRO_TRACKS;

  const filteredLndModules = q
    ? BLUEPRINT_LND_MODULES.filter(
        (m) =>
          m.judul.toLowerCase().includes(q) ||
          m.ringkas.toLowerCase().includes(q) ||
          m.materiInti.some((x) => x.toLowerCase().includes(q)),
      )
    : BLUEPRINT_LND_MODULES;

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: '90 Hari, SOP & L&D' },
      ]}
      title="Operasional 90 Hari, SOP & L&D"
      subtitle="Eksekusi Go-To-Market, SOP & KPI divisi, Sales Kit serta L&D"
      headerSearch={{
        value: searchText,
        onChange: setSearchText,
        placeholder: 'Cari fase GTM, SOP, KPI, produk, atau materi L&D...',
        filters: [
          {
            id: 'operasional-gtm-status',
            label: 'Status Fase (GTM 90 Hari)',
            value: gtmStatusFilter,
            defaultValue: 'semua',
            onChange: setGtmStatusFilter,
            options: [
              { value: 'semua', label: 'Semua Status' },
              { value: 'belum_mulai', label: 'Belum Mulai' },
              { value: 'berjalan', label: 'Sedang Berjalan' },
              { value: 'selesai', label: 'Selesai' },
            ],
          },
        ],
      }}
    >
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
            {filteredGtmPlans.map((plan) => (
              <Card key={plan.id} className="p-5">
                <fetcher.Form
                  method="post"
                  className="grid grid-cols-1 gap-4 lg:grid-cols-12"
                >
                  <input type="hidden" name="id" value={plan.id} />

                  <div className="space-y-2 lg:col-span-7">
                    <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                      Rencana Go-To-Market
                    </p>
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

                  <div className="space-y-3 pt-2 lg:col-span-5 lg:pl-5 lg:pt-0">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`gtm-status-${plan.id}`}
                          className="block text-[11px] font-normal text-[var(--warna-teks-muted)]"
                        >
                          Status Fase
                        </label>
                        <div className="mt-1">
                          <Select
                            id={`gtm-status-${plan.id}`}
                            name="status"
                            size="sm"
                            defaultValue={plan.status}
                            disabled={!canWrite}
                            options={[
                              { value: 'belum_mulai', label: 'Belum Mulai' },
                              { value: 'berjalan', label: 'Sedang Berjalan' },
                              { value: 'selesai', label: 'Selesai' },
                            ]}
                          />
                        </div>
                      </div>
                      <StepperInput
                        id={`gtm-prog-${plan.id}`}
                        label="Progres (%)"
                        name="progresPersen"
                        min={0}
                        max={100}
                        step={1}
                        suffix="%"
                        size="sm"
                        defaultValue={plan.progresPersen}
                        disabled={!canWrite}
                      />
                    </div>

                    <Textarea
                      id={`gtm-note-${plan.id}`}
                      label="Catatan Evaluasi / Realisasi"
                      name="catatanLapangan"
                      size="sm"
                      defaultValue={plan.catatanLapangan}
                      disabled={!canWrite}
                    />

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
            {filteredSopKpi.map((unit) => (
              <Card key={unit.id} className="p-5 space-y-3">
                <div className="pb-1">
                  <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                    {unit.picPeran}
                  </p>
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

                <div className="pt-1">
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
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  Produk Komersial Internal GMG
                </p>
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
            {filteredComproTracks.map((track) => (
              <Card key={track.id} className="p-5 space-y-3">
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  {track.sasaran}
                </p>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  {track.judul}
                </h2>
                <ul className="space-y-1.5 pt-1 text-xs text-[var(--warna-teks-sekunder)]">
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
            {filteredLndModules.map((mod) => (
              <Card key={mod.id} className="p-5 space-y-3">
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  {mod.durasi}
                </p>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  {mod.judul}
                </h2>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  {mod.ringkas}
                </p>
                <ul className="space-y-1 pt-1 text-xs text-[var(--warna-teks-utama)]">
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
