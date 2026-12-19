import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Button,
  buttonVariants,
  Card,
  Input,
  Select,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import {
  fetchWorkerHealthStatus,
  getCloudflareWorkerUrl,
} from '@/lib/cloudflare/worker-client';
import { validateGoogleAppsScriptUrl } from '@/lib/utilitas/google-workspace';
import { listDokumenFilingForAdmin } from '@/services/blueprint-portal-store';
import {
  loadOrSeedFilingDocs,
  saveLocalFilingDoc,
} from '@/services/local-portal-db';
import type {
  DokumenFilingKategori,
  DokumenFilingRecord,
} from '@/types/blueprint';

export function meta() {
  return adminNoIndexMeta('Ubah Berkas — G-Drive');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'filing:write');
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
    appsScriptConfigured,
  };
}

const RAK_OPTIONS: { value: DokumenFilingKategori; label: string }[] = [
  { value: 'Legalitas & Akta', label: 'Legalitas & Akta' },
  { value: 'Pajak & PKP', label: 'Pajak & PKP' },
  { value: 'Keuangan & Bank', label: 'Keuangan & Bank' },
  { value: 'Kontrak, PO & Invoice', label: 'Kontrak, PO & Invoice' },
  { value: 'Operasional & SOP', label: 'Operasional & SOP' },
  { value: 'Umum', label: 'Umum' },
];

export default function AdminDokumenUbahPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items: initialSeed, appsScriptConfigured } = loaderData;
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<DokumenFilingRecord | null>(null);
  const [judul, setJudul] = useState('');
  const [kategoriRak, setKategoriRak] =
    useState<DokumenFilingKategori>('Legalitas & Akta');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadOrSeedFilingDocs(initialSeed).then((loaded) => {
      if (!active) return;
      const found = loaded.find((item) => item.id === id) ?? null;
      setTarget(found);
      if (found) {
        setJudul(found.judul);
        setKategoriRak(found.kategoriRak);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [initialSeed, id]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!target || isSaving) return;

    const cleanJudul = judul.trim();
    if (cleanJudul.length < 3) {
      setErrorMsg('Nama / judul dokumen wajib diisi minimal 3 karakter.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    if (
      appsScriptConfigured &&
      target.sumber === 'google_apps_script' &&
      target.googleFileId
    ) {
      try {
        await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'rename',
            fileId: target.googleFileId,
            title: cleanJudul,
            category: kategoriRak,
          }),
        });
      } catch {
        // Tetap simpan pembaruan lokal
      }
    }

    const updated: DokumenFilingRecord = {
      ...target,
      judul: cleanJudul,
      kategoriRak,
      updatedAtIso: new Date().toISOString(),
    };

    await saveLocalFilingDoc(updated);
    navigate('/admin/dokumen', {
      state: {
        feedback: {
          ok: true,
          message: `Berkas "${updated.judul}" diperbarui.`,
        },
      },
    });
  }

  const formId = 'form-dokumen-ubah';

  return (
    <AdminLayout
      user={user}
      backHref="/admin/dokumen"
      backLabel="Kembali ke G-Drive"
      title="Ubah Berkas"
      subtitle="Perbarui nama atau rak folder dokumen"
      fullWidth
      bottomBar={
        !loading && target ? (
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            isLoading={isSaving}
            className="w-full justify-center"
          >
            Simpan Perubahan
          </Button>
        ) : undefined
      }
    >
      <div className="w-full space-y-4">
        {errorMsg && (
          <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        )}

        {loading ? (
          <Card className="p-8 text-center text-sm text-[var(--warna-teks-muted)]">
            Memuat informasi berkas...
          </Card>
        ) : !target ? (
          <Card className="space-y-4 p-8 text-center">
            <p className="text-sm text-[var(--warna-teks-sekunder)]">
              Berkas tidak ditemukan atau sudah dihapus.
            </p>
            <div>
              <Link
                to="/admin/dokumen"
                className={buttonVariants({ variant: 'outline' })}
              >
                Kembali ke G-Drive
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="p-6">
            <form id={formId} onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Nama / Judul Dokumen"
                name="judul"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
              />

              <Select
                label="Rak / Folder"
                name="kategoriRak"
                value={kategoriRak}
                onChange={(e) =>
                  setKategoriRak(e.target.value as DokumenFilingKategori)
                }
                options={RAK_OPTIONS}
              />
            </form>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}
