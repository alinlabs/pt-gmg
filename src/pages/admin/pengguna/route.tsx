import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import { UserPlus } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import {
  createAdminUserBySuperAdmin,
  listAdminUsersForSuperAdmin,
  MIN_ADMIN_PASSWORD_LENGTH,
  updateAdminUserRoleOrStatus,
} from '@/services/admin-auth';
import type { PeranAdmin } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Pengguna & Peran');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'users:manage');
  return {
    user: session.user,
    users: listAdminUsersForSuperAdmin(),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const gate = requireAdminAction(request, 'users:manage');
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
  const intent = String(form.get('intent') ?? '');

  if (intent === 'create') {
    const res = createAdminUserBySuperAdmin({
      actor: gate.session.user,
      nama: String(form.get('nama') ?? ''),
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      role: String(form.get('role') ?? 'editor') as PeranAdmin,
    });
    return {
      ok: res.ok,
      message: res.ok
        ? `Akun ${res.user.email} berhasil dibuat dengan peran ${res.user.role}.`
        : res.message,
    };
  }

  if (intent === 'update') {
    const targetUserId = String(form.get('targetUserId') ?? '');
    const roleRaw = form.get('role');
    const aktifRaw = form.get('aktif');
    const res = updateAdminUserRoleOrStatus({
      actor: gate.session.user,
      targetUserId,
      role: roleRaw ? (String(roleRaw) as PeranAdmin) : undefined,
      aktif: aktifRaw !== null ? String(aktifRaw) === 'true' : undefined,
    });
    return {
      ok: res.ok,
      message: res.ok
        ? `Status/peran akun ${res.user.email} diperbarui.`
        : res.message,
    };
  }

  return { ok: false, message: 'Aksi manajemen pengguna tidak dikenali.' };
}

export default function AdminPenggunaPage({ loaderData }: Route.ComponentProps) {
  const { user, users } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; message: string }>();

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<PeranAdmin>('editor');

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) {
      setNama('');
      setEmail('');
      setPassword('');
      setRole('editor');
    }
  }, [fetcher.state, fetcher.data]);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Pengguna & Peran' },
      ]}
      title="Manajemen Pengguna & Peran"
      subtitle="Hanya Super Admin yang dapat menambah akun admin, mengubah peran, atau mencabut akses aktif."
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[var(--warna-border)] pb-3">
            <UserPlus
              className="h-4 w-4 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold">Tambah Akun Admin</h2>
          </div>

          <fetcher.Form method="post" className="mt-4 space-y-4">
            <input type="hidden" name="intent" value="create" />
            <Input
              label="Nama Lengkap"
              name="nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
              placeholder="Contoh: Rina Wijaya"
            />
            <Input
              label="Email Resmi"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="rina@pt-gmg.com"
            />
            <Input
              label="Kata Sandi Awal"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              hint={`Minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`}
            />
            <Select
              label="Peran Akses"
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value as PeranAdmin)}
              options={[
                { value: 'editor', label: 'Editor Konten (draf & review)' },
                { value: 'admin', label: 'Administrator (publish & privat R2)' },
                { value: 'viewer', label: 'Viewer (baca terbatas)' },
                { value: 'super_admin', label: 'Super Admin (penuh)' },
              ]}
            />
            <Button
              type="submit"
              variant="primary"
              isLoading={fetcher.state !== 'idle'}
              className="w-full"
            >
              Buat Akun Admin
            </Button>
          </fetcher.Form>
        </Card>

        <Card className="overflow-hidden lg:col-span-7">
          <div className="border-b border-[var(--warna-border)] px-5 py-4">
            <h2 className="text-base font-semibold">
              Daftar Akun Terotorisasi ({users.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th className="px-4 py-3 font-semibold">Nama & Email</th>
                  <th className="px-4 py-3 font-semibold">Peran</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--warna-border)] last:border-b-0"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--warna-teks-utama)]">
                        {item.nama}
                      </p>
                      <p className="text-[var(--warna-teks-muted)]">{item.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <fetcher.Form method="post" className="flex items-center gap-2">
                        <input type="hidden" name="intent" value="update" />
                        <input type="hidden" name="targetUserId" value={item.id} />
                        <select
                          name="role"
                          aria-label={`Ubah peran ${item.email}`}
                          defaultValue={item.role}
                          onChange={(e) => {
                            e.currentTarget.form?.requestSubmit();
                          }}
                          className="min-h-9 rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2 text-xs text-[var(--warna-teks-utama)]"
                        >
                          <option value="viewer">viewer</option>
                          <option value="editor">editor</option>
                          <option value="admin">admin</option>
                          <option value="super_admin">super_admin</option>
                        </select>
                      </fetcher.Form>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          item.aktif
                            ? 'font-medium text-[var(--warna-sukses)]'
                            : 'font-medium text-[var(--warna-error)]'
                        }
                      >
                        {item.aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {item.id !== user.id ? (
                        <fetcher.Form method="post">
                          <input type="hidden" name="intent" value="update" />
                          <input type="hidden" name="targetUserId" value={item.id} />
                          <input
                            type="hidden"
                            name="aktif"
                            value={item.aktif ? 'false' : 'true'}
                          />
                          <Button type="submit" variant="outline" size="sm">
                            {item.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                          </Button>
                        </fetcher.Form>
                      ) : (
                        <span className="text-[var(--warna-teks-muted)]">
                          Sesi aktif
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
