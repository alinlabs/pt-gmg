import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  Copy,
  History,
  Maximize2,
  Minimize2,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { Alert, Button, Input, Select, Textarea } from '@/components';
import {
  formatTanggalAngkaWib,
  formatTanggalWaktuWib,
} from '@/lib/utilitas/tanggal';
import {
  PELANGGAN_PROJECT_COLUMNS,
  PELANGGAN_STATUS_OPTIONS,
  buildPelangganAllProductHistory,
  computePelangganTotalHistoryCount,
  getPelangganStatusLabel,
  getPelangganStatusShortLabel,
  updatePelangganProfile,
  updatePelangganProjectProgress,
} from '@/services/pelanggan-logic';
import type {
  PelangganProjectKey,
  PelangganProjectProgressLog,
  PelangganProjectStatus,
  PelangganRecord,
} from '@/types/blueprint';
import { PelangganProjectStatusTag } from './status-badge';

export type PelangganPanelTab = PelangganProjectKey | 'semua' | 'riwayat';

export interface PelangganDetailPanelProps {
  customer: PelangganRecord;
  focusedProject: PelangganPanelTab;
  onFocusProject: (key: PelangganPanelTab) => void;
  canWrite: boolean;
  currentUserName: string;
  onSaveCustomer: (updated: PelangganRecord, message: string) => Promise<void>;
  onRequestDelete: (customer: PelangganRecord) => void;
  onClose: () => void;
}

function formatTransitionLabel(log: PelangganProjectProgressLog): string {
  const nextLabel = getPelangganStatusLabel(log.status);
  if (!log.previousStatus) {
    return `Status tercatat: ${nextLabel}`;
  }
  if (log.previousStatus === log.status) {
    return `Pembaruan progres (${nextLabel})`;
  }
  return `${getPelangganStatusLabel(log.previousStatus)} → ${nextLabel}`;
}

export function PelangganDetailPanel({
  customer,
  focusedProject,
  onFocusProject,
  canWrite,
  currentUserName,
  onSaveCustomer,
  onRequestDelete,
  onClose,
}: PelangganDetailPanelProps) {
  const [expandedFull, setExpandedFull] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileNama, setProfileNama] = useState(customer.namaPelanggan);
  const [profileIndustri, setProfileIndustri] = useState(
    customer.industriPerusahaan,
  );
  const [profileKontak, setProfileKontak] = useState(customer.kontak);
  const [profilePic, setProfilePic] = useState(customer.namaPic);
  const [profileJabatan, setProfileJabatan] = useState(customer.jabatanPic);
  const [profileCatatan, setProfileCatatan] = useState(customer.catatanUmum);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [timelineFilter, setTimelineFilter] = useState<
    PelangganProjectKey | 'semua'
  >('semua');

  const [projectFeedback, setProjectFeedback] = useState<{
    key: PelangganProjectKey;
    ok: boolean;
    message: string;
  } | null>(null);
  const [savingProjectKey, setSavingProjectKey] =
    useState<PelangganProjectKey | null>(null);

  useEffect(() => {
    setEditingProfile(false);
    setProfileNama(customer.namaPelanggan);
    setProfileIndustri(customer.industriPerusahaan);
    setProfileKontak(customer.kontak);
    setProfilePic(customer.namaPic);
    setProfileJabatan(customer.jabatanPic);
    setProfileCatatan(customer.catatanUmum);
    setProfileError(null);
    setProjectFeedback(null);
    setTimelineFilter('semua');
  }, [customer]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalHistoryCount = useMemo(
    () => computePelangganTotalHistoryCount(customer),
    [customer],
  );

  const unifiedTimeline = useMemo(
    () => buildPelangganAllProductHistory(customer, timelineFilter),
    [customer, timelineFilter],
  );

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || savingProfile) return;

    const updated = updatePelangganProfile(customer, {
      namaPelanggan: profileNama,
      industriPerusahaan: profileIndustri,
      kontak: profileKontak,
      namaPic: profilePic,
      jabatanPic: profileJabatan,
      catatanUmum: profileCatatan,
    });

    if (!updated.ok) {
      setProfileError(updated.message);
      return;
    }

    setSavingProfile(true);
    setProfileError(null);
    await onSaveCustomer(
      updated.record,
      `Profil pelanggan "${updated.record.namaPelanggan}" diperbarui.`,
    );
    setSavingProfile(false);
    setEditingProfile(false);
  }

  async function handleProjectUpdate(
    projectKey: PelangganProjectKey,
    payload: {
      status: PelangganProjectStatus;
      detailProgress: string;
      estimasiNilaiRp?: number;
    },
  ) {
    if (!canWrite || savingProjectKey) return;

    const result = updatePelangganProjectProgress(customer, {
      projectKey,
      status: payload.status,
      detailProgress: payload.detailProgress,
      estimasiNilaiRp: payload.estimasiNilaiRp,
      updatedByNama: currentUserName,
    });

    if (!result.ok) {
      setProjectFeedback({
        key: projectKey,
        ok: false,
        message: result.message,
      });
      return;
    }

    setSavingProjectKey(projectKey);
    const colLabel =
      PELANGGAN_PROJECT_COLUMNS.find((c) => c.key === projectKey)?.label ??
      projectKey;
    const totalLogs = result.record.projects[projectKey].riwayat.length;
    await onSaveCustomer(
      result.record,
      `Riwayat ${colLabel} untuk "${result.record.namaPelanggan}" bertambah (total ${totalLogs} catatan · status ${getPelangganStatusLabel(payload.status)}).`,
    );
    setSavingProjectKey(null);
    setProjectFeedback({
      key: projectKey,
      ok: true,
      message: `Catatan baru berhasil ditambahkan ke Record History ${colLabel} (total ${totalLogs} riwayat tersimpan).`,
    });
  }

  const visibleProjects =
    focusedProject === 'semua'
      ? PELANGGAN_PROJECT_COLUMNS
      : focusedProject === 'riwayat'
        ? []
        : PELANGGAN_PROJECT_COLUMNS.filter((c) => c.key === focusedProject);

  return (
    <aside
      aria-label={`Detail Pelanggan ${customer.namaPelanggan}`}
      data-testid="pelanggan-detail-panel"
      className={`fixed inset-y-0 right-0 z-40 flex flex-col border-l border-[var(--warna-border)] bg-[var(--warna-permukaan)] shadow-[var(--bayangan-elevated)] transition-transform duration-200 ${
        expandedFull
          ? 'w-full lg:w-[calc(100vw-260px)]'
          : 'w-full sm:w-[620px] lg:w-[700px] xl:w-[780px]'
      }`}
    >
      {/* Sticky Top Header */}
      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-5 py-4 shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--warna-aksen-emas)] font-semibold">
            <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{customer.industriPerusahaan}</span>
            <span className="text-[var(--warna-teks-muted)]">·</span>
            <span className="tabular-nums text-[var(--warna-teks-sekunder)] font-normal">
              Diperbarui {formatTanggalAngkaWib(customer.updatedAtIso)}
            </span>
            <span className="text-[var(--warna-teks-muted)]">·</span>
            <span className="tabular-nums text-[var(--warna-teks-sekunder)] font-normal">
              {totalHistoryCount} catatan riwayat
            </span>
          </div>
          <h2 className="text-lg font-semibold text-[var(--warna-teks-utama)] truncate">
            {customer.namaPelanggan}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--warna-teks-sekunder)]">
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[var(--warna-teks-muted)]" aria-hidden="true" />
              <strong className="text-[var(--warna-teks-utama)]">{customer.namaPic}</strong>
              <span>— {customer.jabatanPic}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="h-3.5 w-3.5 text-[var(--warna-teks-muted)]" aria-hidden="true" />
              <span>{customer.kontak}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingProfile((prev) => !prev)}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{editingProfile ? 'Batal Ubah' : 'Ubah Profil'}</span>
              </Button>
              <button
                type="button"
                onClick={() => onRequestDelete(customer)}
                aria-label={`Hapus pelanggan ${customer.namaPelanggan}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--warna-error-border)] text-[var(--warna-error)] hover:bg-[var(--warna-error-bg)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpandedFull((prev) => !prev)}
            aria-label={expandedFull ? 'Perkecil panel detail' : 'Perluas panel detail'}
            className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-teks-utama)] cursor-pointer"
          >
            {expandedFull ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail pelanggan"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--warna-border)] px-3 text-xs font-semibold text-[var(--warna-teks-utama)] hover:border-[var(--warna-aksen-emas)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* Form Edit Profil Pelanggan */}
        {editingProfile && canWrite && (
          <form
            onSubmit={handleProfileSubmit}
            className="rounded-lg border border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-latar)] p-4 space-y-3.5"
          >
            <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
              Perbarui Informasi Pelanggan &amp; PIC
            </h3>
            {profileError && <Alert variant="error">{profileError}</Alert>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nama Pelanggan / Perusahaan"
                required
                value={profileNama}
                onChange={(e) => setProfileNama(e.target.value)}
              />
              <Input
                label="Industri Perusahaan"
                required
                value={profileIndustri}
                onChange={(e) => setProfileIndustri(e.target.value)}
              />
            </div>
            <Input
              label="Kontak (No. HP / WhatsApp / Email)"
              required
              value={profileKontak}
              onChange={(e) => setProfileKontak(e.target.value)}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nama PIC"
                required
                value={profilePic}
                onChange={(e) => setProfilePic(e.target.value)}
              />
              <Input
                label="Jabatan PIC"
                required
                value={profileJabatan}
                onChange={(e) => setProfileJabatan(e.target.value)}
              />
            </div>
            <Textarea
              label="Catatan Umum Pelanggan"
              rows={2}
              value={profileCatatan}
              onChange={(e) => setProfileCatatan(e.target.value)}
              placeholder="Konteks perusahaan, cabang, atau jadwal anggaran..."
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingProfile(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={savingProfile}
              >
                Simpan Profil
              </Button>
            </div>
          </form>
        )}

        {/* Ringkasan Catatan Profil */}
        {!editingProfile && (
          <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warna-teks-sekunder)]">
              <Briefcase className="h-3.5 w-3.5 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
              <span>Ringkasan Akun Pelanggan</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
              {customer.catatanUmum ||
                'Belum ada catatan umum. Klik "Ubah Profil" untuk menambahkan informasi tambahan mengenai pelanggan ini.'}
            </p>
            <p className="text-[11px] text-[var(--warna-teks-muted)]">
              Dicatat oleh {customer.createdByNama} · Dibuat{' '}
              {formatTanggalAngkaWib(customer.createdAtIso)}
            </p>
          </div>
        )}

        {/* Filter Fokus Produk & Record History */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--warna-teks-sekunder)]">
            Penawaran Produk &amp; Record History (6 Lini Layanan)
          </p>
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Filter Produk dan Riwayat Pelanggan"
          >
            <button
              type="button"
              role="tab"
              aria-selected={focusedProject === 'semua'}
              onClick={() => onFocusProject('semua')}
              className={`min-h-8 rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                focusedProject === 'semua'
                  ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                  : 'border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]'
              }`}
            >
              Semua Produk (6)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={focusedProject === 'riwayat'}
              onClick={() => onFocusProject('riwayat')}
              data-testid="tab-riwayat-semua-produk"
              className={`min-h-8 inline-flex items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                focusedProject === 'riwayat'
                  ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                  : 'border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                Riwayat Lengkap ({totalHistoryCount})
              </span>
            </button>
            {PELANGGAN_PROJECT_COLUMNS.map((col) => {
              const proj = customer.projects[col.key];
              const active = focusedProject === col.key;
              const historyLen = proj?.riwayat?.length ?? 0;
              return (
                <button
                  key={col.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFocusProject(col.key)}
                  className={`min-h-8 rounded-md border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-bg)] text-[var(--warna-aksen-emas-teks-atas)]'
                      : 'border-[var(--warna-border)] bg-[var(--warna-latar)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]'
                  }`}
                >
                  {col.label}
                  {proj && proj.status !== 'belum'
                    ? ` (${getPelangganStatusShortLabel(proj.status)}${historyLen > 0 ? ` · ${historyLen}` : ''})`
                    : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tampilan Tab Gabungan Riwayat Lengkap Semua Produk */}
        {focusedProject === 'riwayat' && (
          <section
            aria-label="Timeline Gabungan Riwayat Semua Produk"
            data-testid="unified-product-history-view"
            className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  Rekam Jejak Seluruh Produk Ditawarkan ({unifiedTimeline.length})
                </h3>
                <p className="text-xs text-[var(--warna-teks-sekunder)]">
                  Setiap pembaruan status dan keterangan tersimpan kronologis dari seluruh lini layanan untuk {customer.namaPelanggan}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setTimelineFilter('semua')}
                className={`min-h-7 rounded border px-2.5 text-[11px] font-semibold cursor-pointer ${
                  timelineFilter === 'semua'
                    ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)]'
                    : 'border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]'
                }`}
              >
                Semua ({totalHistoryCount})
              </button>
              {PELANGGAN_PROJECT_COLUMNS.map((col) => {
                const count = customer.projects[col.key]?.riwayat?.length ?? 0;
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => setTimelineFilter(col.key)}
                    className={`min-h-7 rounded border px-2.5 text-[11px] font-semibold cursor-pointer tabular-nums ${
                      timelineFilter === col.key
                        ? 'border-[var(--warna-aksen-emas)] bg-[var(--warna-aksen-emas-halus)] text-[var(--warna-aksen-emas)]'
                        : 'border-[var(--warna-border)] text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]'
                    }`}
                  >
                    {col.label} ({count})
                  </button>
                );
              })}
            </div>

            {unifiedTimeline.length === 0 ? (
              <p className="py-4 text-xs text-[var(--warna-teks-muted)]">
                Belum ada catatan riwayat pada filter produk ini. Pilih tab produk untuk menambahkan pembaruan penawaran.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--warna-border)] rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
                {unifiedTimeline.map((entry) => (
                  <li key={entry.id} className="p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--warna-aksen-emas)]">
                          {entry.projectLabel}
                        </span>
                        <span className="text-[var(--warna-teks-muted)]">·</span>
                        <span className="font-semibold text-[var(--warna-teks-utama)]">
                          {formatTransitionLabel(entry)}
                        </span>
                        {entry.estimasiNilaiRp ? (
                          <>
                            <span className="text-[var(--warna-teks-muted)]">·</span>
                            <span className="tabular-nums font-medium text-[var(--warna-teks-utama)]">
                              Rp {entry.estimasiNilaiRp.toLocaleString('id-ID')}
                            </span>
                          </>
                        ) : null}
                      </div>
                      <span className="tabular-nums text-[11px] text-[var(--warna-teks-muted)]">
                        {formatTanggalWaktuWib(entry.createdAtIso)} · {entry.olehNama}
                      </span>
                    </div>
                    <p className="leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {entry.detail}
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => onFocusProject(entry.projectKey)}
                        className="text-[11px] font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                      >
                        Tambah / Kelola Riwayat {entry.projectLabel} →
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Kartu Detail & Record History per Produk */}
        {focusedProject !== 'riwayat' && (
          <div className="space-y-4">
            {visibleProjects.map((col) => {
              const projectItem = customer.projects[col.key];
              return (
                <ProjectProgressCard
                  key={`${customer.id}-${col.key}-${projectItem.updatedAtIso}`}
                  col={col}
                  item={projectItem}
                  canWrite={canWrite}
                  isSaving={savingProjectKey === col.key}
                  feedback={
                    projectFeedback?.key === col.key ? projectFeedback : null
                  }
                  onDismissFeedback={() => setProjectFeedback(null)}
                  onSubmit={(payload) => handleProjectUpdate(col.key, payload)}
                />
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

function ProjectProgressCard({
  col,
  item,
  canWrite,
  isSaving,
  feedback,
  onDismissFeedback,
  onSubmit,
}: {
  col: (typeof PELANGGAN_PROJECT_COLUMNS)[number];
  item: PelangganRecord['projects'][PelangganProjectKey];
  canWrite: boolean;
  isSaving: boolean;
  feedback: { ok: boolean; message: string } | null;
  onDismissFeedback: () => void;
  onSubmit: (payload: {
    status: PelangganProjectStatus;
    detailProgress: string;
    estimasiNilaiRp?: number;
  }) => Promise<void>;
}) {
  const [status, setStatus] = useState<PelangganProjectStatus>(item.status);
  // Kosong secara default agar setiap submit mencatat pembaruan baru ke riwayat, bukan mengedit/menimpa keterangan lama
  const [newDetailNote, setNewDetailNote] = useState('');
  const [estimasiNilai, setEstimasiNilai] = useState(
    item.estimasiNilaiRp ? String(item.estimasiNilaiRp) : '',
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(true);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);
    if (status !== 'belum' && newDetailNote.trim().length < 5) {
      setLocalError(
        'Keterangan pembaruan wajib diisi (minimal 5 karakter) agar tersimpan lengkap ke riwayat produk.',
      );
      return;
    }

    const parsedNilai = estimasiNilai.trim()
      ? Number(estimasiNilai)
      : undefined;

    await onSubmit({
      status,
      detailProgress: newDetailNote,
      estimasiNilaiRp:
        parsedNilai && Number.isFinite(parsedNilai) && parsedNilai > 0
          ? parsedNilai
          : undefined,
    });
  }

  const totalHistory = item.riwayat.length;

  return (
    <section
      aria-labelledby={`project-heading-${col.key}`}
      data-testid={`project-card-${col.key}`}
      className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
        <div className="space-y-0.5">
          <p className="text-[11px] font-medium text-[var(--warna-teks-muted)]">
            {col.kategori}
          </p>
          <h3
            id={`project-heading-${col.key}`}
            className="text-base font-semibold text-[var(--warna-teks-utama)]"
          >
            {col.label}
          </h3>
          <p className="text-xs text-[var(--warna-teks-sekunder)]">
            {col.deskripsi}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <PelangganProjectStatusTag status={item.status} />
          <div className="flex items-center gap-2 text-xs tabular-nums">
            {item.estimasiNilaiRp ? (
              <span className="font-semibold text-[var(--warna-teks-utama)]">
                Rp {item.estimasiNilaiRp.toLocaleString('id-ID')}
              </span>
            ) : null}
            <span className="text-[11px] text-[var(--warna-teks-muted)]">
              {totalHistory} riwayat
            </span>
          </div>
        </div>
      </div>

      {/* Ringkasan Kondisi Terkini */}
      <div className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)]/60 p-3 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[var(--warna-teks-utama)]">
            Keterangan &amp; Status Terkini
          </span>
          <span className="tabular-nums text-[var(--warna-teks-muted)]">
            {item.updatedByNama
              ? `${item.updatedByNama} · ${formatTanggalWaktuWib(item.updatedAtIso)}`
              : 'Belum pernah diperbarui'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
          {item.detailProgress ||
            `Belum ada catatan penawaran untuk ${col.label}. Gunakan form di bawah untuk mencatat penawaran atau progres pertama.`}
        </p>
      </div>

      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={onDismissFeedback}
        >
          {feedback.message}
        </Alert>
      )}

      {localError && <Alert variant="error">{localError}</Alert>}

      {canWrite && (
        <form
          onSubmit={handleFormSubmit}
          className="space-y-3 border-t border-[var(--warna-border)] pt-3"
        >
          <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
            Catat Update Status &amp; Keterangan Baru (Tersimpan ke Riwayat)
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Status Penawaran Terbaru"
              name={`status-${col.key}`}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as PelangganProjectStatus);
                setLocalError(null);
              }}
              options={PELANGGAN_STATUS_OPTIONS.map((o) => ({
                value: o.value,
                label: o.label,
              }))}
            />
            <Input
              label="Estimasi / Nilai Deal (Rp, Opsional)"
              name={`nilai-${col.key}`}
              type="number"
              min={0}
              value={estimasiNilai}
              onChange={(e) => setEstimasiNilai(e.target.value)}
              placeholder="Contoh: 50000000"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={`detail-${col.key}`}
                className="block text-sm font-medium text-[var(--warna-teks-utama)]"
              >
                Keterangan Update Baru {status !== 'belum' ? '(Wajib diisi)' : '(Opsional)'}
              </label>
              {item.detailProgress && !newDetailNote && (
                <button
                  type="button"
                  onClick={() => {
                    setNewDetailNote(item.detailProgress);
                    setLocalError(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Salin keterangan terakhir</span>
                </button>
              )}
            </div>
            <textarea
              id={`detail-${col.key}`}
              name={`detail-${col.key}`}
              rows={3}
              value={newDetailNote}
              onChange={(e) => {
                setNewDetailNote(e.target.value);
                setLocalError(null);
              }}
              placeholder={`Tuliskan hasil follow-up terbaru untuk ${col.label}, revisi penawaran, feedback klien, alasan ditolak, atau tindak lanjut berikutnya...`}
              className="w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-3 py-2 text-sm text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] outline-none focus:outline-none focus-visible:outline-none focus:border-[var(--warna-aksen-emas)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--warna-teks-muted)]">
              Catatan lama tidak akan terhapus — setiap simpan otomatis menambah entri baru di riwayat.
            </p>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSaving}
              data-testid={`save-history-${col.key}`}
            >
              Simpan ke Riwayat {col.label}
            </Button>
          </div>
        </form>
      )}

      {/* Riwayat Record History Produk */}
      <div className="border-t border-[var(--warna-border)] pt-3">
        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="tabular-nums">
            {showHistory
              ? `Sembunyikan Record History ${col.label} (${totalHistory})`
              : `Lihat Record History ${col.label} (${totalHistory})`}
          </span>
        </button>

        {showHistory && (
          <div className="mt-2.5" data-testid={`history-list-${col.key}`}>
            {totalHistory === 0 ? (
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Belum ada riwayat pembaruan untuk {col.label}.
              </p>
            ) : (
              <ol className="divide-y divide-[var(--warna-border)] rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
                {item.riwayat.map((log, index) => {
                  const orderNumber = totalHistory - index;
                  return (
                    <li
                      key={log.id}
                      data-testid={`history-item-${col.key}`}
                      className="p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular-nums text-[11px] font-semibold text-[var(--warna-aksen-emas)]">
                            #{orderNumber}
                            {index === 0 ? ' (Terkini)' : ''}
                          </span>
                          <span className="font-semibold text-[var(--warna-teks-utama)]">
                            {formatTransitionLabel(log)}
                          </span>
                          {log.estimasiNilaiRp ? (
                            <span className="tabular-nums text-[var(--warna-teks-sekunder)] font-medium">
                              · Rp {log.estimasiNilaiRp.toLocaleString('id-ID')}
                            </span>
                          ) : null}
                        </div>
                        <span className="tabular-nums text-[11px] text-[var(--warna-teks-muted)]">
                          {formatTanggalWaktuWib(log.createdAtIso)} ·{' '}
                          {log.olehNama}
                        </span>
                      </div>
                      <p className="leading-relaxed text-[var(--warna-teks-sekunder)]">
                        {log.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
