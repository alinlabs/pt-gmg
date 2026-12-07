import { useEffect, useState } from 'react';
import { Form, Link, useFetcher } from 'react-router';
import { ExternalLink, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { loadTaksonomiBeritaJson } from '@/data/loader';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { canPerformAdminAction } from '@/services/admin-auth';
import {
  deleteBeritaFromAdmin,
  listBeritaForAdmin,
  upsertBeritaFromAdmin,
} from '@/services/cms-store';
import type { Berita, StatusPublikasi } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Kelola Berita');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'berita:read');
  const url = new URL(request.url);
  const search = url.searchParams.get('q') ?? '';
  const statusFilter = url.searchParams.get('status') ?? '';

  const result = await listBeritaForAdmin(session, {
    search,
    status: statusFilter,
  });
  const items = result.ok ? result.items : [];
  const taksonomi = loadTaksonomiBeritaJson();

  return {
    user: session.user,
    items,
    kategoriList: taksonomi.kategori,
    search,
    statusFilter,
    canWriteDraft: canPerformAdminAction(session.user, 'berita:write_draft'),
    canPublish: canPerformAdminAction(session.user, 'berita:publish'),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get('intent') ?? 'upsert');

  if (intent === 'delete') {
    const gate = requireAdminAction(request, 'berita:publish');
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
    const res = await deleteBeritaFromAdmin(gate.session, id);
    return {
      ok: res.ok,
      message: res.ok
        ? 'Artikel berita berhasil dihapus dari repositori.'
        : res.message,
    };
  }

  const gate = requireAdminAction(request, 'berita:write_draft');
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
  const tagsRaw = String(form.get('tags') ?? '');
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const res = await upsertBeritaFromAdmin(gate.session, {
    id: rawId || undefined,
    judul: String(form.get('judul') ?? ''),
    slug: String(form.get('slug') ?? ''),
    ringkasan: String(form.get('ringkasan') ?? ''),
    isi: String(form.get('isi') ?? ''),
    kategoriSlug: String(form.get('kategoriSlug') ?? ''),
    tags,
    penulis: String(form.get('penulis') ?? gate.session.user.nama),
    editor: String(form.get('editor') ?? '') || null,
    gambarUtamaUrl: String(form.get('gambarUtamaUrl') ?? '') || null,
    gambarAlt: String(form.get('gambarAlt') ?? '') || null,
    status: String(form.get('status') ?? 'draft') as StatusPublikasi,
    tanggalPublikasi: String(form.get('tanggalPublikasi') ?? '') || null,
    tanggalTerjadwal: String(form.get('tanggalTerjadwal') ?? '') || null,
    seoTitle: String(form.get('seoTitle') ?? ''),
    seoDescription: String(form.get('seoDescription') ?? ''),
  });

  return {
    ok: res.ok,
    intent,
    message: res.ok
      ? `Artikel "${res.artikel.judul}" tersimpan dengan status "${res.artikel.status}".`
      : res.message,
  };
}

interface BeritaFormState {
  id: string;
  judul: string;
  slug: string;
  kategoriSlug: string;
  tags: string;
  ringkasan: string;
  isi: string;
  penulis: string;
  gambarUtamaUrl: string;
  gambarAlt: string;
  status: StatusPublikasi;
  tanggalTerjadwal: string;
  seoTitle: string;
  seoDescription: string;
}

function createEmptyBeritaForm(
  defaultKategoriSlug: string,
  defaultPenulis: string,
): BeritaFormState {
  return {
    id: '',
    judul: '',
    slug: '',
    kategoriSlug: defaultKategoriSlug,
    tags: '',
    ringkasan: '',
    isi: '',
    penulis: defaultPenulis,
    gambarUtamaUrl: '',
    gambarAlt: '',
    status: 'draft',
    tanggalTerjadwal: '',
    seoTitle: '',
    seoDescription: '',
  };
}

function beritaToFormState(item: Berita): BeritaFormState {
  return {
    id: item.id,
    judul: item.judul,
    slug: item.slug,
    kategoriSlug: item.kategoriSlug,
    tags: item.tags.join(', '),
    ringkasan: item.ringkasan,
    isi: item.isi,
    penulis: item.penulis,
    gambarUtamaUrl: item.gambarUtamaUrl ?? '',
    gambarAlt: item.gambarAlt ?? '',
    status: item.status,
    tanggalTerjadwal: item.tanggalTerjadwal ?? '',
    seoTitle: item.seoTitle,
    seoDescription: item.seoDescription,
  };
}

export default function AdminBeritaPage({ loaderData }: Route.ComponentProps) {
  const {
    user,
    items,
    kategoriList,
    search,
    statusFilter,
    canWriteDraft,
    canPublish,
  } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; intent?: string; message: string }>();

  const defaultKat = kategoriList[0]?.slug ?? 'software-ai-automation';
  const [formState, setFormState] = useState<BeritaFormState>(() =>
    createEmptyBeritaForm(defaultKat, user.nama),
  );
  const [originStatus, setOriginStatus] = useState<StatusPublikasi>('draft');
  const [isDirty, setIsDirty] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Berita | null>(null);

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) {
      setIsDirty(false);
      if (fetcher.data.intent === 'upsert' && !formState.id) {
        setFormState(createEmptyBeritaForm(defaultKat, user.nama));
        setOriginStatus('draft');
      } else if (fetcher.data.intent === 'upsert' && formState.id) {
        setOriginStatus(formState.status);
      }
      setDeleteTarget(null);
    }
  }, [fetcher.state, fetcher.data, defaultKat, user.nama, formState.id, formState.status]);

  function updateField<K extends keyof BeritaFormState>(
    key: K,
    val: BeritaFormState[K],
  ) {
    setFormState((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
  }

  function startEdit(item: Berita) {
    setFormState(beritaToFormState(item));
    setOriginStatus(item.status);
    setIsDirty(false);
  }

  function resetToNew() {
    setFormState(createEmptyBeritaForm(defaultKat, user.nama));
    setOriginStatus('draft');
    setIsDirty(false);
  }

  const allStatusLabels: Record<StatusPublikasi, string> = {
    draft: 'Draft',
    in_review: 'Dalam Tinjauan (in_review)',
    approved: 'Disetujui (approved)',
    scheduled: 'Terjadwal (scheduled)',
    published: 'Tayang Publik (published)',
    archived: 'Diarsipkan (archived)',
  };

  const validTransitionsByOrigin: Record<StatusPublikasi, StatusPublikasi[]> = {
    draft: ['draft', 'in_review', 'archived'],
    in_review: canPublish
      ? ['in_review', 'approved', 'draft', 'archived']
      : ['in_review', 'draft'],
    approved: canPublish
      ? ['approved', 'published', 'scheduled', 'in_review', 'archived']
      : ['approved', 'in_review'],
    scheduled: canPublish
      ? ['scheduled', 'published', 'approved', 'draft', 'archived']
      : ['scheduled'],
    published: canPublish ? ['published', 'draft', 'archived'] : ['published'],
    archived: ['archived', 'draft'],
  };

  const allowedStatusOptions = validTransitionsByOrigin[originStatus].map(
    (st) => ({
      value: st,
      label: allStatusLabels[st],
    }),
  );

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Berita & Artikel' },
      ]}
      title="Manajemen Berita & Artikel"
      subtitle="Kelola draf editorial, ajukan review, jadwalkan, atau tayangkan artikel ke publik sesuai peran akun."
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

      {/* Filter Bar */}
      <Card className="p-4">
        <Form method="get" className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <Input
              label="Cari Berita"
              name="q"
              defaultValue={search}
              placeholder="Judul, slug, atau kategori..."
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
                { value: 'approved', label: 'Approved' },
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'published', label: 'Published' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" variant="secondary" className="flex-1">
              Terapkan Filter
            </Button>
          </div>
        </Form>
      </Card>

      {/* Tabel Artikel */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] px-5 py-3.5">
          <h2 className="text-base font-semibold">
            Daftar Artikel ({items.length})
          </h2>
          {canWriteDraft && (
            <Button type="button" variant="outline" size="sm" onClick={resetToNew}>
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buat Artikel Baru</span>
            </Button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="p-6 text-sm text-[var(--warna-teks-muted)]">
            Belum ada artikel yang cocok dengan pencarian Anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th className="px-4 py-3 font-semibold">Judul & Slug</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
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
                      <p className="mt-0.5 text-[var(--warna-teks-muted)]">
                        /berita/{item.slug} · {item.penulis}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[var(--warna-teks-sekunder)]">
                      {item.kategori}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-[var(--warna-teks-utama)]">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-muted)]">
                      {item.tanggalPublikasi ?? item.tanggalTerjadwal ?? 'Belum tayang'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {canWriteDraft && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Edit artikel ${item.judul}`}
                            onClick={() => startEdit(item)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                        )}
                        <Link
                          to={
                            item.status === 'published'
                              ? `/berita/${item.slug}`
                              : `/_dev/berita-preview/${item.slug}`
                          }
                          className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--warna-border)] px-2.5 text-xs font-medium text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-aksen-emas)]"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>Pratinjau</span>
                        </Link>
                        {canPublish && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Hapus artikel ${item.judul}`}
                            onClick={() => setDeleteTarget(item)}
                            className="text-[var(--warna-error)] hover:bg-[var(--warna-error-bg)]"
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
        )}
      </Card>

      {/* Form Tambah / Sunting Berita */}
      {canWriteDraft && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] pb-3">
            <div>
              <h2 className="text-base font-semibold">
                {formState.id
                  ? `Sunting Artikel: ${formState.judul}`
                  : 'Tambah Artikel Berita Baru'}
              </h2>
              {isDirty && (
                <p className="text-xs text-[var(--warna-peringatan)]">
                  Terdapat perubahan yang belum disimpan.
                </p>
              )}
            </div>
            {formState.id && (
              <Button type="button" variant="ghost" size="sm" onClick={resetToNew}>
                Batalkan Suntingan
              </Button>
            )}
          </div>

          <fetcher.Form method="post" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <input type="hidden" name="intent" value="upsert" />
            <input type="hidden" name="id" value={formState.id} />

            <Input
              label="Judul Artikel"
              name="judul"
              value={formState.judul}
              onChange={(e) => updateField('judul', e.target.value)}
              required
              placeholder="Judul berita resmi PT GMG"
            />

            <Input
              label="Slug URL (opsional, otomatis dari judul bila kosong)"
              name="slug"
              value={formState.slug}
              onChange={(e) => updateField('slug', e.target.value)}
              placeholder="judul-artikel-gmg"
            />

            <Select
              label="Kategori"
              name="kategoriSlug"
              value={formState.kategoriSlug}
              onChange={(e) => updateField('kategoriSlug', e.target.value)}
              options={kategoriList.map((k) => ({
                value: k.slug,
                label: k.nama,
              }))}
            />

            <Input
              label="Tag (pisahkan dengan koma)"
              name="tags"
              value={formState.tags}
              onChange={(e) => updateField('tags', e.target.value)}
              placeholder="enterprise, otomatisasi, tkdn"
            />

            <div className="md:col-span-2">
              <Textarea
                label="Ringkasan (Excerpt)"
                name="ringkasan"
                rows={2}
                required
                value={formState.ringkasan}
                onChange={(e) => updateField('ringkasan', e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <Textarea
                label="Isi Artikel Lengkap (min. 120 karakter untuk publikasi)"
                name="isi"
                rows={6}
                required
                value={formState.isi}
                onChange={(e) => updateField('isi', e.target.value)}
              />
            </div>

            <Input
              label="Nama Penulis"
              name="penulis"
              required
              value={formState.penulis}
              onChange={(e) => updateField('penulis', e.target.value)}
            />

            <Select
              label="Status Editorial"
              name="status"
              value={formState.status}
              onChange={(e) =>
                updateField('status', e.target.value as StatusPublikasi)
              }
              options={allowedStatusOptions}
              hint={
                canPublish
                  ? 'Admin / Super Admin dapat menyetujui dan mempublikasikan artikel.'
                  : 'Editor dapat menyusun draft dan mengajukan status in_review.'
              }
            />

            {formState.status === 'scheduled' && (
              <Input
                label="Tanggal Penjadwalan"
                name="tanggalTerjadwal"
                type="date"
                value={formState.tanggalTerjadwal}
                onChange={(e) => updateField('tanggalTerjadwal', e.target.value)}
              />
            )}

            <Input
              label="URL Gambar Utama (opsional)"
              name="gambarUtamaUrl"
              value={formState.gambarUtamaUrl}
              onChange={(e) => updateField('gambarUtamaUrl', e.target.value)}
              placeholder="/api/admin/media/... atau URL media publik R2"
            />

            <Input
              label="Alt Text Gambar Utama"
              name="gambarAlt"
              value={formState.gambarAlt}
              onChange={(e) => updateField('gambarAlt', e.target.value)}
              placeholder="Deskripsi visual gambar untuk aksesibilitas"
            />

            <Input
              label="SEO Title"
              name="seoTitle"
              value={formState.seoTitle}
              onChange={(e) => updateField('seoTitle', e.target.value)}
              placeholder="Otomatis mengikuti judul bila dikosongkan"
            />

            <Input
              label="SEO Description"
              name="seoDescription"
              value={formState.seoDescription}
              onChange={(e) => updateField('seoDescription', e.target.value)}
              placeholder="Otomatis mengikuti ringkasan bila dikosongkan"
            />

            <div className="flex flex-wrap items-center gap-3 md:col-span-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={fetcher.state !== 'idle'}
              >
                {formState.id ? 'Simpan Perubahan Artikel' : 'Simpan Artikel Baru'}
              </Button>
            </div>
          </fetcher.Form>
        </Card>
      )}

      {/* Dialog Konfirmasi Hapus */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus Artikel"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus artikel "${deleteTarget.judul}"? Tindakan ini tercatat pada audit log.`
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
              <Button
                type="submit"
                variant="primary"
                isLoading={fetcher.state !== 'idle'}
              >
                Ya, Hapus Artikel
              </Button>
            </fetcher.Form>
          )}
        </div>
      </Dialog>
    </AdminLayout>
  );
}
