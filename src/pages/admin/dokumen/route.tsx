import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Route } from './+types/route';
import {
  ActionMenu,
  AdminLayout,
  Alert,
  Badge,
  Button,
  Card,
  LazyLoaderContainer,
  Modal,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/lib/keamanan/admin-permissions';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import {
  fetchWorkerHealthStatus,
  getCloudflareWorkerUrl,
} from '@/lib/cloudflare/worker-client';
import {
  getDokumenTipeLabel,
  validateGoogleAppsScriptUrl,
} from '@/lib/utilitas/google-workspace';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import { sanitizeDocumentUrl } from '@/lib/validasi/safe-url';
import { listDokumenFilingForAdmin } from '@/services/blueprint-portal-store';
import {
  deleteLocalFilingDoc,
  getLocalFilingBinaryRecord,
  loadOrSeedFilingDocs,
  sortDocsLatestFirst,
} from '@/services/local-portal-db';
import type { DokumenFilingRecord } from '@/types/blueprint';
import { DokumenTambahMenu } from './components/dokumen-tambah-menu';
import { clearPendingGdriveFiles } from './lib/pending-upload-files';
import { useGdriveRakOptions } from './lib/use-gdrive-rak-options';

export function meta() {
  return adminNoIndexMeta('G-Drive — Berkas & Dokumen Internal');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'filing:read');
  const res = listDokumenFilingForAdmin(session);
  const health = getCloudflareWorkerUrl()
    ? await fetchWorkerHealthStatus()
    : null;
  const appsScriptConfigured = health
    ? health.gdriveSiap
    : Boolean(validateGoogleAppsScriptUrl(process.env['GOOGLE-APPS-SCRIPT-URL']));
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canWrite: canPerformAdminAction(session.user, 'filing:write'),
    appsScriptConfigured,
  };
}

export default function AdminDokumenFilingPage({
  loaderData,
}: Route.ComponentProps) {
  const {
    user,
    items: initialSeed,
    canWrite,
    appsScriptConfigured,
  } = loaderData;
  const location = useLocation();

  const [items, setItems] = useState<DokumenFilingRecord[]>(() =>
    sortDocsLatestFirst(initialSeed),
  );
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [filterRak, setFilterRak] = useState('semua');
  const [searchText, setSearchText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DokumenFilingRecord | null>(
    null,
  );

  const { rakOptions } = useGdriveRakOptions({
    appsScriptConfigured,
    seedDocs: initialSeed,
    liveDocs: items,
  });

  useEffect(() => {
    clearPendingGdriveFiles();
  }, []);

  useEffect(() => {
    const state = location.state as {
      feedback?: { ok: boolean; message: string };
    } | null;
    if (state?.feedback) {
      setFeedback(state.feedback);
      if (window.history.state) {
        window.history.replaceState(
          { ...window.history.state, usr: null },
          '',
        );
      }
    }
  }, [location.state]);

  useEffect(() => {
    let active = true;
    loadOrSeedFilingDocs(initialSeed)
      .then((loaded) => {
        if (active) {
          setItems(loaded);
        }
      })
      .finally(() => {
        if (active) setIsLoadingDocs(false);
      });
    return () => {
      active = false;
    };
  }, [initialSeed]);

  async function handleDownloadOrOpenFile(doc: DokumenFilingRecord) {
    if (doc.mediaId) {
      const bin = await getLocalFilingBinaryRecord(doc.mediaId);
      if (bin) {
        const blob = new Blob([bin.buffer], { type: bin.mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = bin.fileName || doc.namaFile || 'berkas';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
    }
    const safeUrl = sanitizeDocumentUrl(doc.urlBerkas);
    if (safeUrl) {
      const anchor = document.createElement('a');
      anchor.href = safeUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return;
    }
    setFeedback({
      ok: false,
      message: `Lampiran berkas "${doc.judul}" belum tersedia.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);

    if (
      appsScriptConfigured &&
      deleteTarget.sumber === 'google_apps_script' &&
      deleteTarget.googleFileId
    ) {
      try {
        await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete',
            fileId: deleteTarget.googleFileId,
          }),
        });
      } catch {
        // Lanjutkan penghapusan lokal meski Google Apps Script tidak merespons
      }
    }

    await deleteLocalFilingDoc(deleteTarget);
    const removedTitle = deleteTarget.judul;
    setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    setDeleteTarget(null);
    setIsSaving(false);
    setFeedback({
      ok: true,
      message: `"${removedTitle}" dihapus dari G-Drive.`,
    });
  }

  const filtered = items.filter((doc) => {
    if (filterRak !== 'semua' && doc.kategoriRak !== filterRak) return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      return (
        doc.judul.toLowerCase().includes(q) ||
        doc.kategoriRak.toLowerCase().includes(q) ||
        (doc.namaFile ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Portal Internal', href: '/admin' },
        { label: 'G-Drive' },
      ]}
      title="G-Drive"
      subtitle="Arsip berkas, Google Docs & Google Sheets perusahaan"
      headerSearch={{
        value: searchText,
        onChange: setSearchText,
        placeholder: 'Cari judul dokumen, rak, atau nama file...',
        filters: [
          {
            id: 'dokumen-rak',
            label: 'Filter Rak / Folder',
            value: filterRak,
            defaultValue: 'semua',
            onChange: setFilterRak,
            options: [
              { value: 'semua', label: 'Semua Rak Dokumen' },
              ...rakOptions,
            ],
          },
        ],
      }}
      actions={canWrite ? <DokumenTambahMenu /> : undefined}
    >
      {feedback && !feedback.ok && (
        <Alert variant="error" onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <LazyLoaderContainer
        loading={isLoadingDocs || isSaving}
        label={isSaving ? 'Memperbarui arsip...' : 'Memuat arsip G-Drive...'}
        minHeightClassName="min-h-[160px]"
      >
      {filtered.length === 0 ? (
        <Card className="p-8 text-center text-xs text-[var(--warna-teks-muted)]">
          Belum ada berkas di rak ini. Klik tombol Tambah untuk mengunggah file, membuat Spreadsheet, atau membuat Docs.
        </Card>
      ) : (
        <div className="space-y-2.5 sm:space-y-3">
          {filtered.map((doc) => {
            const tipe = doc.tipe ?? 'file';
            const isWorkspace = tipe === 'docs' || tipe === 'sheets';
            const Icon =
              tipe === 'sheets'
                ? FileSpreadsheet
                : tipe === 'docs'
                  ? FileText
                  : Paperclip;
            const iconColor =
              tipe === 'sheets'
                ? 'text-emerald-400'
                : tipe === 'docs'
                  ? 'text-sky-400'
                  : 'text-[var(--warna-aksen-emas)]';

            return (
              <Card key={doc.id} className="p-3 sm:p-5">
                <div className="flex items-start justify-between gap-2 sm:gap-3">
                  <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
                      <span className="font-semibold text-[var(--warna-aksen-emas)]">
                        {doc.kategoriRak}
                      </span>
                      <span className="text-[var(--warna-teks-muted)]">·</span>
                      <Badge
                        variant={
                          tipe === 'sheets'
                            ? 'success'
                            : tipe === 'docs'
                              ? 'default'
                              : 'warning'
                        }
                      >
                        <Icon
                          className="mr-1 h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        {getDokumenTipeLabel(tipe)}
                      </Badge>
                      <span className="text-[var(--warna-teks-muted)]">·</span>
                      <span className="tabular-nums text-[var(--warna-teks-muted)]">
                        {formatTanggalSingkatWib(
                          doc.createdAtIso || doc.tanggalDokumen,
                        )}
                      </span>
                    </div>

                    {isWorkspace ? (
                      <Link
                        to={`/admin/dokumen/${doc.id}`}
                        className="block truncate text-sm font-semibold text-[var(--warna-teks-utama)] transition-colors hover:text-[var(--warna-aksen-emas)] sm:text-base"
                      >
                        {doc.judul}
                      </Link>
                    ) : (
                      <h3 className="truncate text-sm font-semibold text-[var(--warna-teks-utama)] sm:text-base">
                        {doc.judul}
                      </h3>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-[var(--warna-teks-muted)]">
                      <span>{doc.diarsipOlehNama}</span>
                      {isWorkspace ? (
                        <Link
                          to={`/admin/dokumen/${doc.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline"
                        >
                          <Icon
                            className={`h-3.5 w-3.5 ${iconColor}`}
                            aria-hidden="true"
                          />
                          Buka {tipe === 'sheets' ? 'Spreadsheet' : 'Docs'}
                        </Link>
                      ) : (
                        (doc.mediaId || doc.urlBerkas) && (
                          <button
                            type="button"
                            onClick={() => handleDownloadOrOpenFile(doc)}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Unduh ({doc.namaFile ?? 'Lampiran'})
                          </button>
                        )
                      )}
                      {doc.googleFileId && doc.urlBerkas && (
                        <a
                          href={doc.urlBerkas}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-aksen-emas)] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          Tab Baru
                        </a>
                      )}
                    </div>
                  </div>

                  {canWrite && (
                    <ActionMenu
                      ariaLabel={`Aksi untuk ${doc.judul}`}
                      items={[
                        ...(isWorkspace
                          ? [
                              {
                                label:
                                  tipe === 'sheets'
                                    ? 'Buka Spreadsheet'
                                    : 'Buka Docs',
                                href: `/admin/dokumen/${doc.id}`,
                                icon: Icon,
                              },
                            ]
                          : []),
                        {
                          label: 'Ubah',
                          href: `/admin/dokumen/ubah/${doc.id}`,
                          icon: Pencil,
                        },
                        {
                          label: 'Hapus',
                          icon: Trash2,
                          variant: 'danger' as const,
                          onClick: () => setDeleteTarget(doc),
                        },
                      ]}
                    />
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      </LazyLoaderContainer>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Berkas"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.judul}" dari G-Drive?`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteTarget(null)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={isSaving}
            onClick={handleConfirmDelete}
          >
            Ya, Hapus
          </Button>
        </div>
      </Modal>
    </AdminLayout>
  );
}
