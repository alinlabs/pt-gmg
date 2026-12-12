import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import {
  BriefcaseBusiness,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  History,
  Pin,
  StickyNote,
  Target,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout, Alert, Button, Card } from '@/components';
import { BLUEPRINT_COMPANY_PROFILE } from '@/data/blueprint-catalog';
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import { listAuditLogs } from '@/services/audit-log';
import {
  getFinanceSnapshotForAdmin,
  listCatatanUmumForAdmin,
  listCrmForAdmin,
  listDokumenFilingForAdmin,
  listLegalChecklistForAdmin,
  listMilestonesForAdmin,
  listPricingRequestsForAdmin,
} from '@/services/blueprint-portal-store';
import {
  listBeritaForAdmin,
  listMediaForAdmin,
  listPortofolioForAdmin,
} from '@/services/cms-store';
import {
  computeBudgetSummary,
  computeFinanceSummary,
  computeMilestoneSummary,
  exportAllLocalPortalDataForMigration,
  importLocalPortalDataSnapshot,
  loadOrSeedBudgetPlans,
  loadOrSeedFilingDocs,
  loadOrSeedFinanceEntries,
  loadOrSeedLegalChecklist,
  loadOrSeedMilestones,
  loadOrSeedNotes,
  loadOrSeedPelanggan,
  sortDocsLatestFirst,
  sortFinanceLatestFirst,
  sortNotesPinnedFirst,
  type CloudflareMigrationSnapshot,
} from '@/services/local-portal-db';
import type {
  BlueprintLegalChecklistItem,
  BudgetPlanRow,
  CatatanUmumRecord,
  DokumenFilingRecord,
  LeanFinanceEntry,
  MilestoneChecklistItem,
  PelangganRecord,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Dashboard Pencapaian Tim Internal');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'dashboard:view');

  const [beritaRes, portofolioRes, mediaRes] = await Promise.all([
    listBeritaForAdmin(session),
    listPortofolioForAdmin(session),
    listMediaForAdmin(session),
  ]);

  const berita = beritaRes.ok ? beritaRes.items : [];
  const portofolio = portofolioRes.ok ? portofolioRes.items : [];
  const media = mediaRes.ok ? mediaRes.items : [];

  const milestoneRes = listMilestonesForAdmin(session);
  const legalRes = listLegalChecklistForAdmin(session);
  const crmRes = listCrmForAdmin(session);
  const pricingRes = listPricingRequestsForAdmin(session);
  const financeRes = getFinanceSnapshotForAdmin(session);
  const notesRes = listCatatanUmumForAdmin(session);
  const filingRes = listDokumenFilingForAdmin(session);

  const canReadAudit = canPerformAdminAction(session.user, 'audit:read');
  const canManageUsers = canPerformAdminAction(session.user, 'users:manage');

  return {
    user: session.user,
    seeds: {
      milestones: milestoneRes.ok ? milestoneRes.items : [],
      legalChecklist: legalRes.ok ? legalRes.items : [],
      financeCanView: financeRes.ok,
      financeEntries: financeRes.ok ? financeRes.entries : [],
      budgetRows: financeRes.ok ? financeRes.budgetRows : [],
      notes: notesRes.ok ? notesRes.items : [],
      filingDocs: filingRes.ok ? filingRes.items : [],
    },
    blueprintStats: {
      crmVisibleCount: crmRes.ok ? crmRes.items.length : null,
      crmScope: crmRes.ok ? crmRes.scope : null,
      pricingPendingCount: pricingRes.ok
        ? pricingRes.items.filter((p) => p.status === 'pending_approval').length
        : null,
      pricingTotalCount: pricingRes.ok ? pricingRes.items.length : null,
    },
    stats: {
      beritaPublished: berita.filter((b) => b.status === 'published').length,
      beritaDraftReview: berita.filter((b) => b.status !== 'published').length,
      portofolioPublished: portofolio.filter(
        (p) => p.status === 'published' && p.izinPublikasi,
      ).length,
      portofolioDraft: portofolio.filter(
        (p) => p.status !== 'published' || !p.izinPublikasi,
      ).length,
      mediaTotal: media.length,
    },
    canReadAudit,
    canManageUsers,
    recentAudit: canReadAudit ? listAuditLogs(6) : [],
  };
}

export default function AdminDashboardPage({
  loaderData,
}: Route.ComponentProps) {
  const {
    user,
    seeds,
    blueprintStats,
    stats,
    canReadAudit,
    canManageUsers,
    recentAudit,
  } = loaderData;

  const [milestones, setMilestones] = useState<MilestoneChecklistItem[]>(
    seeds.milestones,
  );
  const [legalChecklist, setLegalChecklist] = useState<
    BlueprintLegalChecklistItem[]
  >(seeds.legalChecklist);
  const [financeEntries, setFinanceEntries] = useState<LeanFinanceEntry[]>(
    seeds.financeEntries,
  );
  const [budgetRows, setBudgetRows] = useState<BudgetPlanRow[]>(
    seeds.budgetRows,
  );
  const [notesList, setNotesList] = useState<CatatanUmumRecord[]>(seeds.notes);
  const [filingList, setFilingList] = useState<DokumenFilingRecord[]>(
    seeds.filingDocs,
  );
  const [pelangganList, setPelangganList] = useState<PelangganRecord[]>([
    ...BLUEPRINT_PELANGGAN_SEED,
  ]);

  const [migrationFeedback, setMigrationFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadOrSeedMilestones(seeds.milestones),
      loadOrSeedLegalChecklist(seeds.legalChecklist),
      seeds.financeCanView
        ? loadOrSeedFinanceEntries(seeds.financeEntries)
        : Promise.resolve([]),
      seeds.financeCanView
        ? loadOrSeedBudgetPlans(seeds.budgetRows)
        : Promise.resolve([]),
      loadOrSeedNotes(seeds.notes),
      loadOrSeedFilingDocs(seeds.filingDocs),
      loadOrSeedPelanggan(BLUEPRINT_PELANGGAN_SEED),
    ]).then(([ms, lg, fin, bud, nt, fl, plg]) => {
      if (!active) return;
      setMilestones(ms);
      setLegalChecklist(lg);
      if (seeds.financeCanView) {
        setFinanceEntries(fin);
        setBudgetRows(bud);
      }
      setNotesList(nt);
      setFilingList(fl);
      setPelangganList(plg);
    });
    return () => {
      active = false;
    };
  }, [seeds]);

  const milestoneSummary = useMemo(
    () => computeMilestoneSummary(milestones),
    [milestones],
  );
  const achievedMilestones = useMemo(
    () => milestones.filter((m) => m.status === 'tercapai'),
    [milestones],
  );
  const activeMilestones = useMemo(
    () => milestones.filter((m) => m.status === 'proses'),
    [milestones],
  );
  const legalDone = useMemo(
    () => legalChecklist.filter((i) => i.status === 'selesai').length,
    [legalChecklist],
  );
  const financeSummary = useMemo(
    () => computeFinanceSummary(financeEntries),
    [financeEntries],
  );
  const recentFinanceEntries = useMemo(
    () => sortFinanceLatestFirst(financeEntries).slice(0, 4),
    [financeEntries],
  );
  const budgetSummary = useMemo(
    () => computeBudgetSummary(budgetRows),
    [budgetRows],
  );
  const sortedNotes = useMemo(
    () => sortNotesPinnedFirst(notesList),
    [notesList],
  );
  const sortedFiles = useMemo(
    () => sortDocsLatestFirst(filingList),
    [filingList],
  );

  async function handleExportJson() {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const payload = await exportAllLocalPortalDataForMigration();
      const jsonString = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `gmg-portal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMigrationFeedback({
        ok: true,
        message:
          'Cadangan data JSON siap diunduh untuk penyimpanan atau migrasi Cloudflare.',
      });
    } catch {
      setMigrationFeedback({
        ok: false,
        message: 'Gagal mengekspor cadangan data lokal.',
      });
    } finally {
      setIsExporting(false);
    }
  }

  async function handleImportJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CloudflareMigrationSnapshot;
      const ok = await importLocalPortalDataSnapshot(parsed);
      if (!ok) {
        setMigrationFeedback({
          ok: false,
          message: 'Format berkas JSON cadangan tidak valid.',
        });
        return;
      }
      setMilestones(parsed.data.milestones ?? []);
      setFinanceEntries(parsed.data.financeEntries ?? []);
      setBudgetRows(parsed.data.budgetPlans ?? []);
      setNotesList(parsed.data.catatanUmum ?? []);
      setFilingList(parsed.data.dokumenFiling ?? []);
      setLegalChecklist(parsed.data.legalChecklist ?? []);
      if (parsed.data.pelanggan) {
        setPelangganList(parsed.data.pelanggan);
      }
      setMigrationFeedback({
        ok: true,
        message: 'Data lokal berhasil dipulihkan dari berkas JSON cadangan.',
      });
    } catch {
      setMigrationFeedback({
        ok: false,
        message: 'Berkas JSON gagal dibaca atau format tidak sesuai.',
      });
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = '';
      }
    }
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal' },
        { label: 'Dashboard Pencapaian' },
      ]}
      title="Dashboard Eksekutif & Apa yang Sudah Dicapai"
      subtitle={`Ringkasan target pencapaian, transaksi keuangan, rencana anggaran, catatan tim, dan arsip dokumen · Target Re-Launching ${BLUEPRINT_COMPANY_PROFILE.targetReLaunching}.`}
    >
      {migrationFeedback && (
        <Alert
          variant={migrationFeedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setMigrationFeedback(null)}
        >
          {migrationFeedback.message}
        </Alert>
      )}

      {/* Kartu Utama Progres Pencapaian Keseluruhan */}
      <Card className="p-5 bg-[var(--warna-permukaan-sekunder)] space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
              Ringkasan Pencapaian Tim Internal · PIC:{' '}
              {BLUEPRINT_COMPANY_PROFILE.penanggungJawabUtama}
            </p>
            <h2 className="text-lg font-semibold text-[var(--warna-teks-utama)] tabular-nums">
              {milestoneSummary.tercapai} dari {milestoneSummary.total} Target
              Tercapai ({milestoneSummary.rataRataPersen}% Rata-rata Progres)
            </h2>
            <p className="text-xs text-[var(--warna-teks-sekunder)]">
              {milestoneSummary.proses} target sedang berjalan ·{' '}
              {milestoneSummary.belum} target menunggu dimulai · Legal &amp;
              Bank PT: {legalDone}/{legalChecklist.length} selesai.
            </p>
          </div>
          <Link
            to="/admin/milestone"
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] px-4 text-xs font-semibold text-[var(--warna-aksen-emas-teks-atas)] whitespace-nowrap shrink-0"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
            <span>Buka Milestone Checklist</span>
          </Link>
        </div>

        {/* Progress Bar Pencapaian */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--warna-latar)]">
          <div
            className="h-full rounded-full bg-[var(--warna-aksen-emas-bg)] transition-all duration-300"
            style={{ width: `${milestoneSummary.rataRataPersen}%` }}
          />
        </div>
      </Card>

      {/* Daftar Apa yang Sudah Dicapai & Sedang Berjalan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-[var(--warna-sukses)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Sudah Dicapai ({achievedMilestones.length})
              </h2>
            </div>
            <Link
              to="/admin/milestone"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Kelola Target →
            </Link>
          </div>

          {achievedMilestones.length === 0 ? (
            <p className="py-4 text-xs text-[var(--warna-teks-muted)]">
              Belum ada milestone berstatus tercapai. Tandai target selesai pada
              menu Target &amp; Milestone.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {achievedMilestones.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                      {item.judul}
                    </p>
                    <span className="shrink-0 rounded bg-[var(--warna-sukses-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warna-sukses)]">
                      Tercapai
                    </span>
                  </div>
                  {item.buktiPencapaian && (
                    <p className="mt-1 text-[var(--warna-teks-sekunder)]">
                      {item.buktiPencapaian}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[var(--warna-teks-muted)]">
                    {item.fase} · PIC: {item.pic}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-3">
            <div className="flex items-center gap-2">
              <Clock
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold">
                Sedang Dikerjakan ({activeMilestones.length})
              </h2>
            </div>
            <Link
              to="/admin/legalitas"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Audit Legalitas →
            </Link>
          </div>

          {activeMilestones.length === 0 ? (
            <p className="py-4 text-xs text-[var(--warna-teks-muted)]">
              Saat ini belum ada target yang sedang ditandai berjalan. Buka Target
              &amp; Milestone untuk memperbarui progres tim.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {activeMilestones.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                      {item.judul}
                    </p>
                    <span className="tabular-nums shrink-0 rounded bg-[var(--warna-peringatan-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warna-peringatan)]">
                      {item.progresPersen}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--warna-teks-muted)]">
                    {item.fase} · Target: {item.targetWaktu} · PIC: {item.pic}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Ringkasan Modul Inti: Keuangan Umum, Rencana Keuangan, Catatan Umum, Berkas Filing */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {seeds.financeCanView && (
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Keuangan Umum (Saldo Kas)
                </p>
                <Wallet
                  className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                  aria-hidden="true"
                />
              </div>
              <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
                Rp {financeSummary.saldoKasRp.toLocaleString('id-ID')}
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)] tabular-nums">
                {financeEntries.length} transaksi · Keluar Rp{' '}
                {financeSummary.totalPengeluaranRp.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="mt-4 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/keuangan"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Lihat Transaksi →
              </Link>
            </div>
          </Card>
        )}

        {seeds.financeCanView && (
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[var(--warna-teks-muted)]">
                  Rencana Keuangan
                </p>
                <Calculator
                  className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                  aria-hidden="true"
                />
              </div>
              <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
                Rp{' '}
                {budgetSummary.totalAnggaranPengeluaranRp.toLocaleString(
                  'id-ID',
                )}
              </p>
              <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)] tabular-nums">
                Target Pemasukan: Rp{' '}
                {budgetSummary.totalTargetPemasukanRp.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="mt-4 border-t border-[var(--warna-border)] pt-2.5">
              <Link
                to="/admin/rencana-keuangan"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Atur Rencana Keuangan →
              </Link>
            </div>
          </Card>
        )}

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Catatan Umum Tim
              </p>
              <StickyNote
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
              {sortedNotes.length} Catatan
            </p>
            <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
              {sortedNotes.filter((n) => n.disematkan).length} catatan disematkan
              prioritas
            </p>
          </div>
          <div className="mt-4 border-t border-[var(--warna-border)] pt-2.5">
            <Link
              to="/admin/catatan"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Buka Catatan Umum →
            </Link>
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Berkas &amp; Dokumen Filing
              </p>
              <FolderArchive
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-nums mt-2 text-xl font-semibold text-[var(--warna-teks-utama)]">
              {sortedFiles.length} Berkas
            </p>
            <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
              Arsip legal, pajak, bank, PO &amp; SOP
            </p>
          </div>
          <div className="mt-4 border-t border-[var(--warna-border)] pt-2.5">
            <Link
              to="/admin/dokumen"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Kelola Berkas Filing →
            </Link>
          </div>
        </Card>
      </div>

      {/* Ringkasan Transaksi Terbaru, Catatan Terkini & Berkas Filing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {seeds.financeCanView && (
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-2.5">
              <h2 className="text-sm font-semibold">Transaksi Keuangan Terbaru</h2>
              <Link
                to="/admin/keuangan"
                className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
              >
                Semua →
              </Link>
            </div>
            {recentFinanceEntries.length === 0 ? (
              <p className="py-3 text-xs text-[var(--warna-teks-muted)]">
                Belum ada transaksi dicatat. Tambahkan pengeluaran atau pemasukan
                di Keuangan Umum.
              </p>
            ) : (
              <ul className="space-y-2 text-xs tabular-nums">
                {recentFinanceEntries.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-start justify-between gap-2 border-b border-[var(--warna-border)] pb-2 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--warna-teks-utama)]">
                        {tx.deskripsi}
                      </p>
                      <p className="text-[11px] text-[var(--warna-teks-muted)]">
                        {tx.tanggal} ·{' '}
                        {tx.jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-semibold ${
                        tx.jenis === 'pemasukan'
                          ? 'text-[var(--warna-sukses)]'
                          : 'text-[var(--warna-error)]'
                      }`}
                    >
                      {tx.jenis === 'pemasukan' ? '+' : '-'}Rp{' '}
                      {tx.nominalRp.toLocaleString('id-ID')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-2.5">
            <h2 className="text-sm font-semibold">Catatan Umum Terbaru</h2>
            <Link
              to="/admin/catatan"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Semua →
            </Link>
          </div>
          {sortedNotes.length === 0 ? (
            <p className="py-3 text-xs text-[var(--warna-teks-muted)]">
              Belum ada catatan rapat atau catatan operasional. Buat catatan
              pertama di menu Catatan Umum.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {sortedNotes.slice(0, 3).map((note) => (
                <li
                  key={note.id}
                  className="border-b border-[var(--warna-border)] pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center gap-1.5">
                    {note.disematkan && (
                      <Pin
                        className="h-3 w-3 text-[var(--warna-aksen-emas)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <p className="truncate font-semibold text-[var(--warna-teks-utama)]">
                      {note.judul}
                    </p>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[var(--warna-teks-sekunder)]">
                    {note.isi}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--warna-teks-muted)]">
                    {note.kategori} · {note.ditulisOlehNama}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--warna-border)] pb-2.5">
            <h2 className="text-sm font-semibold">Arsip Berkas Terbaru</h2>
            <Link
              to="/admin/dokumen"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Semua →
            </Link>
          </div>
          {sortedFiles.length === 0 ? (
            <p className="py-3 text-xs text-[var(--warna-teks-muted)]">
              Belum ada berkas filing diarsipkan. Unggah atau daftarkan arsip di
              Berkas &amp; Dokumen.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {sortedFiles.slice(0, 3).map((doc) => (
                <li
                  key={doc.id}
                  className="border-b border-[var(--warna-border)] pb-2 last:border-b-0 last:pb-0"
                >
                  <p className="truncate font-semibold text-[var(--warna-teks-utama)]">
                    {doc.judul}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--warna-teks-muted)]">
                    {doc.kategoriRak} · No. {doc.nomorDokumen} ({doc.tanggalDokumen})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Operasional Komersial & CMS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Legalitas &amp; Bank
            </p>
            <ClipboardCheck
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-lg font-semibold">
            {legalDone}/{legalChecklist.length} Selesai
          </p>
          <Link
            to="/admin/legalitas"
            className="mt-2 inline-block text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
          >
            Audit Legalitas →
          </Link>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Database Pelanggan
            </p>
            <Database
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-lg font-semibold">
            {pelangganList.length} Akun
          </p>
          <Link
            to="/admin/pelanggan"
            className="mt-2 inline-block text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
          >
            Buka Database →
          </Link>
        </Card>

        {blueprintStats.crmVisibleCount !== null && (
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--warna-teks-muted)]">
                CRM &amp; Prospek
              </p>
              <Building2
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-nums mt-2 text-lg font-semibold">
              {blueprintStats.crmVisibleCount} Entitas
            </p>
            <Link
              to="/admin/crm"
              className="mt-2 inline-block text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Buka CRM →
            </Link>
          </Card>
        )}

        {blueprintStats.pricingTotalCount !== null && (
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Penawaran
              </p>
              <FileSpreadsheet
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-nums mt-2 text-lg font-semibold">
              {blueprintStats.pricingPendingCount} Pending
            </p>
            <Link
              to="/admin/penawaran"
              className="mt-2 inline-block text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Approval Harga →
            </Link>
          </Card>
        )}

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Berita Publik
            </p>
            <FileText
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-lg font-semibold">
            {stats.beritaPublished} Tayang
          </p>
          <Link
            to="/admin/berita"
            className="mt-2 inline-block text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
          >
            Kelola Berita →
          </Link>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--warna-teks-muted)]">
              Portofolio &amp; Media
            </p>
            <BriefcaseBusiness
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-nums mt-2 text-lg font-semibold">
            {stats.portofolioPublished} Proyek · {stats.mediaTotal} File
          </p>
          <div className="mt-2 flex gap-3 text-xs font-semibold text-[var(--warna-aksen-emas)]">
            <Link to="/admin/portofolio" className="hover:underline">
              Portofolio
            </Link>
            <Link to="/admin/media" className="hover:underline">
              Media
            </Link>
          </div>
        </Card>
      </div>

      {/* Cadangan & Persiapan Migrasi Cloudflare */}
      <Card className="p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
              Cadangan Data &amp; Persiapan Migrasi Cloudflare
            </h2>
            <p className="mt-1 text-xs text-[var(--warna-teks-sekunder)]">
              Seluruh perubahan pada portal disimpan otomatis di browser ini. Unduh cadangan JSON kapan saja untuk arsip atau pemindahan ke Cloudflare D1.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isExporting}
              onClick={handleExportJson}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              <span>Ekspor Data (.json)</span>
            </Button>
            <label className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--warna-border-kuat)] px-3 text-xs font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)] cursor-pointer">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pulihkan JSON</span>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </Card>

      {canManageUsers && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Users
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  Manajemen Pengguna &amp; Peran Tim Internal
                </h2>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  Tambahkan akun tim internal, atur peran
                  viewer/editor/admin/super_admin, dan nonaktifkan sesi secara
                  langsung.
                </p>
              </div>
            </div>
            <Link
              to="/admin/pengguna"
              className="inline-flex min-h-10 items-center rounded-md border border-[var(--warna-border-kuat)] px-4 text-xs font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)]"
            >
              Kelola Pengguna
            </Link>
          </div>
        </Card>
      )}

      {canReadAudit && (
        <section aria-labelledby="judul-aktivitas-audit" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History
                className="h-4 w-4 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
              <h2
                id="judul-aktivitas-audit"
                className="text-base font-semibold text-[var(--warna-teks-utama)]"
              >
                Aktivitas Audit Terbaru
              </h2>
            </div>
            <Link
              to="/admin/audit-log"
              className="text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>

          <Card className="overflow-hidden">
            {recentAudit.length === 0 ? (
              <p className="p-5 text-sm text-[var(--warna-teks-muted)]">
                Belum ada catatan aktivitas pada sesi server ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                      <th className="px-4 py-3 font-semibold">Waktu</th>
                      <th className="px-4 py-3 font-semibold">Aktor</th>
                      <th className="px-4 py-3 font-semibold">Aksi</th>
                      <th className="px-4 py-3 font-semibold">Sumber Daya</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAudit.map((entry) => (
                      <tr
                        key={entry.id}
                        className="border-b border-[var(--warna-border)] last:border-b-0"
                      >
                        <td className="px-4 py-2.5 text-[var(--warna-teks-muted)] whitespace-nowrap">
                          {new Date(entry.createdAtIso).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-2.5">
                          {entry.actorEmail ?? 'Anonim'}
                          {entry.actorRole ? ` (${entry.actorRole})` : ''}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[var(--warna-teks-utama)]">
                          {entry.action}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--warna-teks-sekunder)]">
                          {entry.resourceType}
                          {entry.resourceId ? ` · ${entry.resourceId}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      )}
    </AdminLayout>
  );
}
