import { useState } from 'react';
import { useFetcher } from 'react-router';
import { ExternalLink, UploadCloud } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  canRoleAccessR2Scope,
  readR2ConfigFromEnv,
  type BucketScope,
} from '@/lib/cloudflare/r2';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import {
  listMediaForAdmin,
  uploadMediaFromAdmin,
} from '@/services/cms-store';

export function meta() {
  return adminNoIndexMeta('Media & Dokumen R2');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'media:read_public');
  const res = await listMediaForAdmin(session);
  const r2Cfg = readR2ConfigFromEnv();

  return {
    user: session.user,
    items: res.ok ? res.items : [],
    storageBackend: r2Cfg ? 'cloudflare_r2' : 'development_memory',
    canUploadPublic: canRoleAccessR2Scope(session.user.role, 'public', 'write'),
    canAccessPrivate: canRoleAccessR2Scope(session.user.role, 'private', 'read'),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const scopeRaw = String(form.get('bucketScope') ?? 'public');
  const scope: BucketScope = scopeRaw === 'private' ? 'private' : 'public';

  const gate = requireAdminAction(
    request,
    scope === 'private' ? 'media:access_private' : 'media:upload_public',
  );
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

  const uploadedFile = form.get('file');
  if (!(uploadedFile instanceof File)) {
    return {
      ok: false,
      message: 'Pilih berkas gambar atau PDF yang valid terlebih dahulu.',
    };
  }

  const arrayBuffer = await uploadedFile.arrayBuffer();
  const res = await uploadMediaFromAdmin({
    session: gate.session,
    scope,
    originalName: uploadedFile.name,
    declaredMime: uploadedFile.type,
    altText: String(form.get('altText') ?? ''),
    bytes: new Uint8Array(arrayBuffer),
  });

  return {
    ok: res.ok,
    message: res.ok
      ? `Berkas berhasil diunggah ke bucket ${res.media.bucketScope} dengan key acak ${res.media.objectKey}.`
      : res.message,
  };
}

export default function AdminMediaPage({ loaderData }: Route.ComponentProps) {
  const { user, items, storageBackend, canUploadPublic, canAccessPrivate } =
    loaderData;
  const fetcher = useFetcher<{ ok: boolean; message: string }>();
  const [bucketScope, setBucketScope] = useState<BucketScope>('public');
  const [altText, setAltText] = useState('');

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Media & Dokumen R2' },
      ]}
      title="Pustaka Media & Dokumen Cloudflare R2"
      subtitle={`Pemisahan bucket publik & privat dengan validasi magic-byte binary, penamaan UUID acak, dan penolakan SVG/HTML aktif (mode: ${storageBackend === 'cloudflare_r2' ? 'Cloudflare R2 S3' : 'Memori Preview Terbatas'}).`}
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

      {canUploadPublic && (
        <Card className="p-5">
          <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
            <UploadCloud
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold">Unggah Berkas Baru</h2>
          </div>

          <fetcher.Form
            method="post"
            encType="multipart/form-data"
            className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <Select
              label="Target Bucket Cloudflare R2"
              name="bucketScope"
              value={bucketScope}
              onChange={(e) => setBucketScope(e.target.value as BucketScope)}
              options={
                canAccessPrivate
                  ? [
                      {
                        value: 'public',
                        label: 'Bucket Publik (JPEG, PNG, WebP · maks. 5 MB)',
                      },
                      {
                        value: 'private',
                        label:
                          'Bucket Privat (PDF, JPEG, PNG, WebP · maks. 10 MB)',
                      },
                    ]
                  : [
                      {
                        value: 'public',
                        label: 'Bucket Publik (JPEG, PNG, WebP · maks. 5 MB)',
                      },
                    ]
              }
              hint={
                canAccessPrivate
                  ? 'Objek bucket privat hanya dapat dibuka oleh admin/super_admin melalui signed URL berumur pendek.'
                  : 'Peran Anda hanya diizinkan mengunggah ke bucket media publik.'
              }
            />

            <Input
              label="Teks Alternatif / Keterangan"
              name="altText"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Deskripsi singkat aset atau dokumen"
            />

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="upload-file-r2"
                className="block text-sm font-medium text-[var(--warna-teks-utama)]"
              >
                Pilih Berkas (JPEG / PNG / WebP / PDF)
              </label>
              <input
                id="upload-file-r2"
                name="file"
                type="file"
                required
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="block w-full rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-2.5 text-sm text-[var(--warna-teks-utama)]"
              />
            </div>

            <div className="md:col-span-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={fetcher.state !== 'idle'}
              >
                Unggah ke R2
              </Button>
            </div>
          </fetcher.Form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--warna-border)] px-5 py-3.5">
          <h2 className="text-base font-semibold">
            Daftar Objek Media ({items.length})
          </h2>
        </div>

        {items.length === 0 ? (
          <p className="p-6 text-sm text-[var(--warna-teks-muted)]">
            Belum ada berkas yang diunggah pada sesi server ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th className="px-4 py-3 font-semibold">Berkas & Key R2</th>
                  <th className="px-4 py-3 font-semibold">Scope Bucket</th>
                  <th className="px-4 py-3 font-semibold">MIME & Ukuran</th>
                  <th className="px-4 py-3 font-semibold">Akses</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--warna-border)] last:border-b-0"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--warna-teks-utama)]">
                        {item.originalName}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--warna-teks-muted)]">
                        {item.objectKey}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {item.bucketScope === 'private' ? 'Privat (RBAC)' : 'Publik'}
                    </td>
                    <td className="px-4 py-3 text-[var(--warna-teks-sekunder)]">
                      {item.mimeType} · {Math.max(1, Math.round(item.byteSize / 1024))} KB
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`/api/admin/media/${item.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--warna-border)] px-3 text-xs font-medium text-[var(--warna-aksen-emas)] hover:border-[var(--warna-aksen-emas)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka via Proxy Terotorisasi</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
