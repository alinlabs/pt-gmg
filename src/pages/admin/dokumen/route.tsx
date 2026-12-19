import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  RefreshCw,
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
  d1RealtimeCache,
  useSqlRealtimeSubscription,
} from '@/lib/cloudflare/d1-realtime-cache';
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
  saveLocalFilingDoc,
  sortDocsLatestFirst,
} from '@/services/local-portal-db';
import type { DokumenFilingRecord, DokumenFilingTipe } from '@/types/blueprint';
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
    : Boolean(validateGoogleAppsScriptUrl(process.env.GOOGLE_APPS_SCRIPT_URL));
  return {
    user: session.user,
    items: res.ok ? res.items : [],
    canWrite: canPerformAdminAction(session.user, 'filing:write'),
    appsScriptConfigured,
  };
}

interface RemoteDriveFileItem {
  fileId: string;
  name: string;
  mimeType: string | null;
  kind: DokumenFilingTipe;
  category: string;
  sizeBytes: number | null;
  url: string | null;
  embedUrl: string | null;
  createdAtIso?: string;
  updatedAtIso?: string;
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
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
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

  const { rakOptions, rememberRak } = useGdriveRakOptions({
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

  const syncRemoteGoogleDrive = useCallback(
    async (currentDocs: DokumenFilingRecord[], announceResult = false) => {
      setIsSyncingDrive(true);
      try {
        const res = await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'list' }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          pesan?: string;
          files?: RemoteDriveFileItem[];
        } | null;

        if (!res.ok || !data?.ok || !Array.isArray(data.files)) {
          const msg =
            data?.message ||
            data?.pesan ||
            `Gagal menyinkronkan folder Google Drive (HTTP ${res.status}).`;
          if (announceResult || res.status >= 400) {
            setFeedback({ ok: false, message: msg });
          }
          return;
        }

        const nextList = [...currentDocs];
        let changed = false;

        // Bersihkan entri arsip lokal palsu (tanpa googleFileId) agar hanya data Google Drive asli yang tampil
        if (canWrite) {
          for (const ghost of currentDocs) {
            if (!ghost.googleFileId && ghost.sumber === 'lokal') {
              try {
                await deleteLocalFilingDoc(ghost);
                const idx = nextList.findIndex((x) => x.id === ghost.id);
                if (idx >= 0) nextList.splice(idx, 1);
                changed = true;
              } catch {
                // Abaikan jika gagal membersihkan ghost lokal lama
              }
            }
          }
        }

        // Impor file Google Drive asli yang belum tercatat di SQL D1
        const knownDriveIds = new Set(
          nextList
            .map((d) => d.googleFileId)
            .filter((v): v is string => typeof v === 'string' && v.length > 0),
        );

        let importedCount = 0;
        for (const remote of data.files) {
          if (!remote.fileId || knownDriveIds.has(remote.fileId)) continue;
          const nowIso = new Date().toISOString();
          const newDoc: DokumenFilingRecord = {
            id: `doc_${remote.fileId.slice(0, 24)}`,
            judul: remote.name || 'Dokumen Google Drive',
            kategoriRak: remote.category || 'Umum',
            nomorDokumen: '-',
            tanggalDokumen: (remote.createdAtIso || nowIso).slice(0, 10),
            divisi: 'korporat',
            ringkasan: '',
            statusFiling: 'aktif',
            mediaId: null,
            namaFile: remote.kind === 'file' ? remote.name : null,
            ukuranByte: remote.sizeBytes ?? null,
            mimeType: remote.mimeType ?? null,
            urlBerkas: remote.url,
            tipe: remote.kind,
            googleFileId: remote.fileId,
            googleEmbedUrl: remote.embedUrl,
            sumber: 'google_apps_script',
            diarsipOlehNama: user.nama,
            createdAtIso: remote.createdAtIso || nowIso,
            updatedAtIso: remote.updatedAtIso || remote.createdAtIso || nowIso,
          };
          if (canWrite) {
            try {
              await saveLocalFilingDoc(newDoc);
              await rememberRak(newDoc.kategoriRak);
            } catch {
              // Tetap tampilkan di daftar sementara meski D1 upsert ditolak
            }
          }
          nextList.push(newDoc);
          knownDriveIds.add(remote.fileId);
          importedCount += 1;
          changed = true;
        }

        if (changed) {
          setItems(sortDocsLatestFirst(nextList));
        }

        if (announceResult) {
          setFeedback({
            ok: true,
            message:
              importedCount > 0
                ? `Sinkronisasi selesai: ${importedCount} berkas dari Google Drive ditambahkan.`
                : `Google Drive tersinkron (${data.files.length} berkas aktif).`,
          });
        }
      } catch {
        if (announceResult) {
          setFeedback({
            ok: false,
            message: 'Gagal menghubungi server untuk menyinkronkan Google Drive.',
          });
        }
      } finally {
        setIsSyncingDrive(false);
      }
    },
    [canWrite, rememberRak, user.nama],
  );

  useEffect(() => {
    let active = true;
    loadOrSeedFilingDocs()
      .then(async (loaded) => {
        if (!active) return;
        setItems(loaded);
        setIsLoadingDocs(false);
        await syncRemoteGoogleDrive(loaded, false);
      })
      .catch((err) => {
        if (!active) return;
        setIsLoadingDocs(false);
        setFeedback({
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : 'Gagal memuat arsip dokumen dari SQL D1.',
        });
      });
    return () => {
      active = false;
    };
  }, [syncRemoteGoogleDrive]);

  useSqlRealtimeSubscription(['dokumen_gdrive'], () => {
    const snap = d1RealtimeCache.getCachedSnapshot('dokumen_gdrive');
    if (snap) {
      setItems(sortDocsLatestFirst(snap));
    }
  });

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
      message: `Tautan berkas Google Drive untuk "${doc.judul}" tidak tersedia.`,
    });
  }

  async function handleConfirmDelete() {
    if (!canWrite || !deleteTarget || isSaving) return;
    setIsSaving(true);

    if (deleteTarget.googleFileId) {
      try {
        const res = await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete',
            fileId: deleteTarget.googleFileId,
          }),
        });
        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          pesan?: string;
        } | null;
        if (!res.ok || !payload?.ok) {
          const msg =
            payload?.message ||
            payload?.pesan ||
            'Gagal menghapus berkas di Google Drive asli.';
          setDeleteTarget(null);
          setFeedback({ ok: false, message: msg });
          setIsSaving(false);
          return;
        }
      } catch {
        setDeleteTarget(null);
        setFeedback({
          ok: false,
          message: 'Koneksi ke Google Apps Script gagal saat menghapus berkas.',
        });
        setIsSaving(false);
        return;
      }
    }

    try {
      await deleteLocalFilingDoc(deleteTarget);
      const removedTitle = deleteTarget.judul;
      setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      setDeleteTarget(null);
      setFeedback({
        ok: true,
        message: `"${removedTitle}" dihapus dari Google Drive & SQL D1.`,
      });
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menghapus metadata dokumen dari SQL D1.',
      });
    } finally {
      setIsSaving(false);
    }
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
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSyncingDrive || isLoadingDocs}
            onClick={() => syncRemoteGoogleDrive(items, true)}
            data-testid="btn-sinkron-gdrive"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncingDrive ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Sinkronkan</span>
          </Button>
          {canWrite && <DokumenTambahMenu />}
        </div>
      }
    >
      {feedback && (
        <Alert
          variant={feedback.ok ? 'sukses' : 'error'}
          onDismiss={() => setFeedback(null)}
        >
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
