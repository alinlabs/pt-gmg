import { useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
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
  PELANGGAN_PROJECT_COLUMNS,
  PELANGGAN_STATUS_OPTIONS,
  getPelangganStatusLabel,
  getPelangganStatusShortLabel,
  updatePelangganProfile,
  updatePelangganProjectProgress,
} from '@/services/pelanggan-logic';
import type {
  PelangganProjectKey,
  PelangganProjectStatus,
  PelangganRecord,
} from '@/types/blueprint';
import { PelangganProjectStatusTag } from './status-badge';

export interface PelangganDetailPanelProps {
  customer: PelangganRecord;
  focusedProject: PelangganProjectKey | 'semua';
  onFocusProject: (key: PelangganProjectKey | 'semua') => void;
  canWrite: boolean;
  currentUserName: string;
  onSaveCustomer: (updated: PelangganRecord, message: string) => Promise<void>;
  onRequestDelete: (customer: PelangganRecord) => void;
  onClose: () => void;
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
    await onSaveCustomer(
      result.record,
      `Progres ${colLabel} untuk "${result.record.namaPelanggan}" diperbarui ke ${getPelangganStatusLabel(payload.status)}.`,
    );
    setSavingProjectKey(null);
    setProjectFeedback({
      key: projectKey,
      ok: true,
      message: `Progress ${colLabel} berhasil disimpan ke riwayat.`,
    });
  }

  const visibleProjects =
    focusedProject === 'semua'
      ? PELANGGAN_PROJECT_COLUMNS
      : PELANGGAN_PROJECT_COLUMNS.filter((c) => c.key === focusedProject);

  return (
    <aside
      aria-label={`Detail Pelanggan ${customer.namaPelanggan}`}
      data-testid="pelanggan-detail-panel"
      className={`fixed inset-y-0 right-0 z-40 flex flex-col border-l border-[var(--warna-border)] bg-[var(--warna-permukaan)] shadow-[var(--bayangan-elevated)] transition-transform duration-200 ${
        expandedFull
          ? 'w-full lg:w-[calc(100vw-260px)]'
          : 'w-full sm:w-[600px] lg:w-[680px] xl:w-[760px]'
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
              Diperbarui {new Date(customer.updatedAtIso).toLocaleDateString('id-ID')}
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
              {new Date(customer.createdAtIso).toLocaleDateString('id-ID')}
            </p>
          </div>
        )}

        {/* Filter Fokus Project */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--warna-teks-sekunder)]">
            Checklist Project &amp; Progres Penawaran (6 Lini Layanan)
          </p>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter Project Pelanggan">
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
              Semua Project (6)
            </button>
            {PELANGGAN_PROJECT_COLUMNS.map((col) => {
              const proj = customer.projects[col.key];
              const active = focusedProject === col.key;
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
                    ? ` (${getPelangganStatusShortLabel(proj.status)})`
                    : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Kartu Detail per Project */}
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
  const [detailProgress, setDetailProgress] = useState(item.detailProgress);
  const [estimasiNilai, setEstimasiNilai] = useState(
    item.estimasiNilaiRp ? String(item.estimasiNilaiRp) : '',
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(item.riwayat.length > 0);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);
    if (status !== 'belum' && detailProgress.trim().length < 5) {
      setLocalError(
        'Detail progress wajib diisi (minimal 5 karakter) saat memilih status selain Belum Ditawarkan.',
      );
      return;
    }

    const parsedNilai = estimasiNilai.trim()
      ? Number(estimasiNilai)
      : undefined;

    await onSubmit({
      status,
      detailProgress,
      estimasiNilaiRp:
        parsedNilai && Number.isFinite(parsedNilai) && parsedNilai > 0
          ? parsedNilai
          : undefined,
    });
  }

  return (
    <section
      aria-labelledby={`project-heading-${col.key}`}
      data-testid={`project-card-${col.key}`}
      className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 space-y-3.5"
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
          {item.estimasiNilaiRp ? (
            <span className="tabular-nums text-xs font-semibold text-[var(--warna-teks-utama)]">
              Rp {item.estimasiNilaiRp.toLocaleString('id-ID')}
            </span>
          ) : null}
        </div>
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

      {canWrite ? (
        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Status Opsi Project"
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

          <Textarea
            label={`Detail Progress ${col.label} ${status !== 'belum' ? '(Wajib diisi)' : '(Opsional)'}`}
            name={`detail-${col.key}`}
            rows={3}
            value={detailProgress}
            onChange={(e) => {
              setDetailProgress(e.target.value);
              setLocalError(null);
            }}
            placeholder="Catat hasil penawaran, tanggal presentasi, feedback klien, alasan ditolak, atau tindak lanjut berikutnya..."
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--warna-teks-muted)]">
              {item.updatedByNama
                ? `Terakhir diperbarui oleh ${item.updatedByNama} · ${new Date(item.updatedAtIso).toLocaleString('id-ID')}`
                : 'Belum pernah diperbarui'}
            </p>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSaving}
            >
              Simpan Progress {col.label}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-1 text-xs">
          <p className="font-medium text-[var(--warna-teks-utama)]">
            Detail Progress Terkini:
          </p>
          <p className="text-[var(--warna-teks-sekunder)]">
            {item.detailProgress || 'Belum ada catatan progress.'}
          </p>
        </div>
      )}

      {/* Riwayat Perubahan Progress */}
      <div className="border-t border-[var(--warna-border)] pt-3">
        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {showHistory
              ? `Sembunyikan Riwayat Progress (${item.riwayat.length})`
              : `Lihat Riwayat Progress (${item.riwayat.length})`}
          </span>
        </button>

        {showHistory && (
          <div className="mt-2.5 space-y-2">
            {item.riwayat.length === 0 ? (
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Belum ada riwayat pembaruan progress untuk {col.label}.
              </p>
            ) : (
              <ul className="space-y-2">
                {item.riwayat.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--warna-teks-utama)]">
                        {getPelangganStatusLabel(log.status)}
                        {log.estimasiNilaiRp
                          ? ` · Rp ${log.estimasiNilaiRp.toLocaleString('id-ID')}`
                          : ''}
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--warna-teks-muted)]">
                        {new Date(log.createdAtIso).toLocaleString('id-ID')} ·{' '}
                        {log.olehNama}
                      </span>
                    </div>
                    <p className="leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {log.detail}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
