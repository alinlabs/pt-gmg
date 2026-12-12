import { useEffect, useState } from 'react';
import { Form, useFetcher } from 'react-router';
import { BriefcaseBusiness, Pencil, Trash2 } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { loadLayananJson } from '@/data/loader';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  deletePortofolioFromAdmin,
  listPortofolioForAdmin,
  upsertPortofolioFromAdmin,
} from '@/services/cms-store';
import type { Portofolio, StatusPublikasi } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Kelola Portofolio');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'portofolio:read');
  const url = new URL(request.url);
  const search = url.searchParams.get('q') ?? '';
  const statusFilter = url.searchParams.get('status') ?? '';

  const res = await listPortofolioForAdmin(session, {
    search,
    status: statusFilter,
  });

  return {
    user: session.user,
    items: res.ok ? res.items : [],
    layananList: loadLayananJson(),
    search,
    statusFilter,
    canWrite: canPerformAdminAction(session.user, 'portofolio:write'),
    canPublish: canPerformAdminAction(session.user, 'portofolio:publish'),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get('intent') ?? 'upsert');

  if (intent === 'delete') {
    const gate = requireAdminAction(request, 'portofolio:publish');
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
    const id = String(form.get('id') ?? '');
    const res = await deletePortofolioFromAdmin(gate.session, id);
    return {
      ok: res.ok,
      message: res.ok ? 'Entri portofolio berhasil dihapus.' : res.message,
    };
  }

  const gate = requireAdminAction(request, 'portofolio:write');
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

  const rawId = String(form.get('id') ?? '').trim();
  const res = await upsertPortofolioFromAdmin(gate.session, {
    id: rawId || undefined,
    judul: String(form.get('judul') ?? ''),
    slug: String(form.get('slug') ?? ''),
    layananSlug: String(form.get('layananSlug') ?? ''),
    kategoriIndustri: String(form.get('kategoriIndustri') ?? ''),
    ringkasanKebutuhan: String(form.get('ringkasanKebutuhan') ?? ''),
    lingkupPekerjaan: String(form.get('lingkupPekerjaan') ?? ''),
    hasilTerverifikasi: String(form.get('hasilTerverifikasi') ?? ''),
    periode: String(form.get('periode') ?? '') || null,
    namaKlien: String(form.get('namaKlien') ?? '') || null,
    izinPublikasi: form.get('izinPublikasi') === 'on',
    gambarUtamaUrl: String(form.get('gambarUtamaUrl') ?? '') || null,
    gambarAlt: String(form.get('gambarAlt') ?? '') || null,
    status: String(form.get('status') ?? 'draft') as StatusPublikasi,
    seoTitle: String(form.get('seoTitle') ?? ''),
    seoDescription: String(form.get('seoDescription') ?? ''),
  });

  return {
    ok: res.ok,
    intent,
    message: res.ok
      ? `Portofolio "${res.portofolio.judul}" tersimpan (status: ${res.portofolio.status}).`
      : res.message,
  };
}

interface PortofolioFormState {
  id: string;
  judul: string;
  slug: string;
  layananSlug: string;
  kategoriIndustri: string;
  periode: string;
  namaKlien: string;
  ringkasanKebutuhan: string;
  lingkupPekerjaan: string;
  hasilTerverifikasi: string;
  gambarUtamaUrl: string;
  gambarAlt: string;
  izinPublikasi: boolean;
  status: StatusPublikasi;
  seoTitle: string;
  seoDescription: string;
}

function emptyPortofolioForm(defaultLayananSlug: string): PortofolioFormState {
  return {
    id: '',
    judul: '',
    slug: '',
    layananSlug: defaultLayananSlug,
    kategoriIndustri: '',
    periode: '',
    namaKlien: '',
    ringkasanKebutuhan: '',
    lingkupPekerjaan: '',
    hasilTerverifikasi: '',
    gambarUtamaUrl: '',
    gambarAlt: '',
    izinPublikasi: false,
    status: 'draft',
    seoTitle: '',
    seoDescription: '',
  };
}

export default function AdminPortofolioPage({
  loaderData,
}: Route.ComponentProps) {
  const { user, items, layananList, search, statusFilter, canWrite, canPublish } =
    loaderData;
  const fetcher = useFetcher<{ ok: boolean; intent?: string; message: string }>();
  const defaultLayananSlug = layananList[0]?.slug ?? 'sales-marketing';

  const [formState, setFormState] = useState<PortofolioFormState>(() =>
    emptyPortofolioForm(defaultLayananSlug),
  );
  const [deleteTarget, setDeleteTarget] = useState<Portofolio | null>(null);

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) {
      if (fetcher.data.intent === 'upsert' && !formState.id) {
        setFormState(emptyPortofolioForm(defaultLayananSlug));
      }
      setDeleteTarget(null);
    }
  }, [fetcher.state, fetcher.data, defaultLayananSlug, formState.id]);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Portofolio' },
      ]}
      title="Manajemen Portofolio"
      subtitle="Kelola studi kasus per pilar layanan dengan kontrol ketat atas izin publikasi klien dan validasi media."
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

      <Card className="p-4">
        <Form method="get" className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <Input
              label="Cari Portofolio"
              name="q"
              defaultValue={search}
              placeholder="Judul atau sektor industri..."
            />
          </div>
          <div className="sm:col-span-4">
            <Select
              label="Filter Status"
              name="status"
              defaultValue={statusFilter}
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'draft', label: 'Draft' },
                { value: 'in_review', label: 'In Review' },
                { value: 'published', label: 'Published' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" variant="secondary" className="w-full">
              Terapkan Filter
            </Button>
          </div>
        </Form>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] px-5 py-3.5">
          <h2 className="text-base font-semibold">
            Daftar Portofolio ({items.length})
          </h2>
          {canWrite && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormState(emptyPortofolioForm(defaultLayananSlug))}
            >
              <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Entri Portofolio Baru</span>
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                <th className="px-4 py-3 font-semibold">Judul Proyek</th>
                <th className="px-4 py-3 font-semibold">Pilar Layanan</th>
                <th className="px-4 py-3 font-semibold">Izin Publikasi</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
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
                      {item.judul}
                    </p>
                    <p className="text-[var(--warna-teks-muted)]">
                      {item.kategoriIndustri} · /portofolio/{item.slug}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[var(--warna-teks-sekunder)]">
                    {item.layananSlug}
                  </td>
                  <td className="px-4 py-3">
                    {item.izinPublikasi ? 'Diizinkan' : 'Belum diizinkan'}
                  </td>
                  <td className="px-4 py-3 font-semibold">{item.status}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {canWrite && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit portofolio ${item.judul}`}
                          onClick={() =>
                            setFormState({
                              id: item.id,
                              judul: item.judul,
                              slug: item.slug,
                              layananSlug: item.layananSlug,
                              kategoriIndustri: item.kategoriIndustri,
                              periode: item.periode ?? '',
                              namaKlien: item.namaKlien ?? '',
                              ringkasanKebutuhan: item.ringkasanKebutuhan,
                              lingkupPekerjaan: item.lingkupPekerjaan,
                              hasilTerverifikasi: item.hasilTerverifikasi,
                              gambarUtamaUrl: item.gambarUtamaUrl ?? '',
                              gambarAlt: item.gambarAlt ?? '',
                              izinPublikasi: item.izinPublikasi,
                              status: item.status,
                              seoTitle: item.seoTitle,
                              seoDescription: item.seoDescription,
                            })
                          }
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                      )}
                      {canPublish && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus portofolio ${item.judul}`}
                          onClick={() => setDeleteTarget(item)}
                          className="text-[var(--warna-error)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {canWrite && (
        <Card className="p-5 sm:p-6">
          <h2 className="border-b border-[var(--warna-border)] pb-3 text-base font-semibold">
            {formState.id
              ? `Sunting Portofolio: ${formState.judul}`
              : 'Tambah Entri Portofolio Baru'}
          </h2>

          <fetcher.Form method="post" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <input type="hidden" name="intent" value="upsert" />
            <input type="hidden" name="id" value={formState.id} />

            <Input
              label="Judul Studi Kasus / Portofolio"
              name="judul"
              required
              value={formState.judul}
              onChange={(e) =>
                setFormState((p) => ({ ...p, judul: e.target.value }))
              }
            />

            <Input
              label="Slug URL (opsional)"
              name="slug"
              value={formState.slug}
              onChange={(e) =>
                setFormState((p) => ({ ...p, slug: e.target.value }))
              }
            />

            <Select
              label="Pilar Layanan Terkait"
              name="layananSlug"
              value={formState.layananSlug}
              onChange={(e) =>
                setFormState((p) => ({ ...p, layananSlug: e.target.value }))
              }
              options={layananList.map((l) => ({ value: l.slug, label: l.nama }))}
            />

            <Input
              label="Kategori Industri"
              name="kategoriIndustri"
              required
              value={formState.kategoriIndustri}
              onChange={(e) =>
                setFormState((p) => ({ ...p, kategoriIndustri: e.target.value }))
              }
              placeholder="Contoh: Manufaktur / BUMN / Distribusi"
            />

            <Input
              label="Periode Pelaksanaan (opsional)"
              name="periode"
              value={formState.periode}
              onChange={(e) =>
                setFormState((p) => ({ ...p, periode: e.target.value }))
              }
              placeholder="Contoh: 2024"
            />

            <Input
              label="Nama Klien (isi hanya bila diizinkan tampil)"
              name="namaKlien"
              value={formState.namaKlien}
              onChange={(e) =>
                setFormState((p) => ({ ...p, namaKlien: e.target.value }))
              }
            />

            <div className="md:col-span-2">
              <Textarea
                label="Ringkasan Kebutuhan"
                name="ringkasanKebutuhan"
                rows={2}
                required
                value={formState.ringkasanKebutuhan}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, ringkasanKebutuhan: e.target.value }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <Textarea
                label="Lingkup Pekerjaan"
                name="lingkupPekerjaan"
                rows={3}
                required
                value={formState.lingkupPekerjaan}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, lingkupPekerjaan: e.target.value }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <Textarea
                label="Hasil Terverifikasi"
                name="hasilTerverifikasi"
                rows={2}
                required
                value={formState.hasilTerverifikasi}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, hasilTerverifikasi: e.target.value }))
                }
              />
            </div>

            <Input
              label="URL Gambar Utama (opsional)"
              name="gambarUtamaUrl"
              value={formState.gambarUtamaUrl}
              onChange={(e) =>
                setFormState((p) => ({ ...p, gambarUtamaUrl: e.target.value }))
              }
            />

            <Input
              label="Alt Text Gambar Utama"
              name="gambarAlt"
              value={formState.gambarAlt}
              onChange={(e) =>
                setFormState((p) => ({ ...p, gambarAlt: e.target.value }))
              }
            />

            <Select
              label="Status Publikasi"
              name="status"
              value={formState.status}
              onChange={(e) =>
                setFormState((p) => ({
                  ...p,
                  status: e.target.value as StatusPublikasi,
                }))
              }
              options={
                canPublish
                  ? [
                      { value: 'draft', label: 'Draft' },
                      { value: 'in_review', label: 'In Review' },
                      { value: 'published', label: 'Published' },
                      { value: 'archived', label: 'Archived' },
                    ]
                  : [
                      { value: 'draft', label: 'Draft' },
                      { value: 'in_review', label: 'In Review' },
                    ]
              }
            />

            <div className="flex items-end pb-1">
              <Checkbox
                name="izinPublikasi"
                label="Izin publikasi klien sudah diverifikasi"
                checked={formState.izinPublikasi}
                disabled={!canPublish}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    izinPublikasi: e.target.checked,
                  }))
                }
                hint={
                  !canPublish
                    ? 'Hanya admin/super_admin yang dapat mengaktifkan izin publikasi.'
                    : undefined
                }
              />
            </div>

            <Input
              label="SEO Title (opsional)"
              name="seoTitle"
              value={formState.seoTitle}
              onChange={(e) =>
                setFormState((p) => ({ ...p, seoTitle: e.target.value }))
              }
            />

            <Input
              label="SEO Description (opsional)"
              name="seoDescription"
              value={formState.seoDescription}
              onChange={(e) =>
                setFormState((p) => ({ ...p, seoDescription: e.target.value }))
              }
            />

            <div className="md:col-span-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={fetcher.state !== 'idle'}
              >
                {formState.id ? 'Simpan Perubahan Portofolio' : 'Simpan Portofolio'}
              </Button>
            </div>
          </fetcher.Form>
        </Card>
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Portofolio"
        description={
          deleteTarget
            ? `Hapus entri portofolio "${deleteTarget.judul}" dari daftar?`
            : undefined
        }
      >
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteTarget(null)}
          >
            Batal
          </Button>
          {deleteTarget && (
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="delete" />
              <input type="hidden" name="id" value={deleteTarget.id} />
              <Button type="submit" variant="primary">
                Ya, Hapus Portofolio
              </Button>
            </fetcher.Form>
          )}
        </div>
      </Dialog>
    </AdminLayout>
  );
}
