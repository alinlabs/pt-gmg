import { useMemo, useState } from 'react';
import { Link, useFetcher, useSearchParams } from 'react-router';
import { Plus, UserCheck, UserX } from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { ActionMenu } from '@/components/ui/action-menu';
import { buttonVariants } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import {
  listAdminUsersForSuperAdmin,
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
  const [searchParams] = useSearchParams();
  const createdEmail = searchParams.get('created');

  const [searchText, setSearchText] = useState('');
  const [filterRole, setFilterRole] = useState('semua');
  const [filterAktif, setFilterAktif] = useState('semua');

  const filteredUsers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return users.filter((item) => {
      if (filterRole !== 'semua' && item.role !== filterRole) return false;
      if (filterAktif === 'aktif' && !item.aktif) return false;
      if (filterAktif === 'nonaktif' && item.aktif) return false;
      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q)
      );
    });
  }, [users, searchText, filterRole, filterAktif]);

  const bannerMessage =
    fetcher.data?.message ??
    (createdEmail ? `Akun ${createdEmail} berhasil dibuat.` : null);
  const bannerOk = fetcher.data ? fetcher.data.ok : Boolean(createdEmail);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Pengguna & Peran' },
      ]}
      title="Manajemen Pengguna & Peran"
      subtitle="Daftar akun tim internal, pembagian peran & hak akses portal"
      headerSearch={{
        value: searchText,
        onChange: setSearchText,
        placeholder: 'Cari nama, email, atau peran...',
        filters: [
          {
            id: 'role',
            label: 'Peran',
            value: filterRole,
            defaultValue: 'semua',
            onChange: setFilterRole,
            options: [
              { value: 'semua', label: 'Semua Peran' },
              { value: 'viewer', label: 'viewer' },
              { value: 'editor', label: 'editor' },
              { value: 'admin', label: 'admin' },
              { value: 'super_admin', label: 'super_admin' },
            ],
          },
          {
            id: 'aktif',
            label: 'Status Akun',
            value: filterAktif,
            defaultValue: 'semua',
            onChange: setFilterAktif,
            options: [
              { value: 'semua', label: 'Semua Status' },
              { value: 'aktif', label: 'Aktif' },
              { value: 'nonaktif', label: 'Nonaktif' },
            ],
          },
        ],
        onReset: () => {
          setSearchText('');
          setFilterRole('semua');
          setFilterAktif('semua');
        },
      }}
      actions={
        <Link
          to="/admin/pengguna/tambah"
          data-testid="btn-tambah-pengguna"
          className={buttonVariants({ variant: 'primary', size: 'sm' })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah</span>
        </Link>
      }
    >
      {bannerMessage && (
        <div
          role={bannerOk ? 'status' : 'alert'}
          className={
            bannerOk
              ? 'rounded-md border border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] p-3.5 text-sm text-[var(--warna-sukses)]'
              : 'rounded-md border border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] p-3.5 text-sm text-[var(--warna-error)]'
          }
        >
          {bannerMessage}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
              <th className="px-4 py-3 font-semibold">Nama &amp; Email</th>
              <th className="px-4 py-3 font-semibold">Peran</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="w-20 px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-xs text-[var(--warna-teks-muted)]"
                >
                  Tidak ada akun pengguna yang cocok dengan pencarian atau filter Anda.
                </td>
              </tr>
            ) : (
              filteredUsers.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-[var(--warna-border)] last:border-b-0 hover:bg-[var(--warna-permukaan-sekunder)]/40 transition-colors"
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
                      <div className="w-36">
                        <Select
                          size="sm"
                          name="role"
                          aria-label={`Ubah peran ${item.email}`}
                          defaultValue={item.role}
                          onChange={(e) => {
                            e.currentTarget.form?.requestSubmit();
                          }}
                          options={[
                            { value: 'viewer', label: 'viewer' },
                            { value: 'editor', label: 'editor' },
                            { value: 'admin', label: 'admin' },
                            { value: 'super_admin', label: 'super_admin' },
                          ]}
                        />
                      </div>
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
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {item.id !== user.id ? (
                      <ActionMenu
                        ariaLabel={`Aksi untuk ${item.email}`}
                        items={[
                          {
                            label: item.aktif ? 'Nonaktifkan' : 'Aktifkan',
                            icon: item.aktif ? UserX : UserCheck,
                            variant: item.aktif ? 'danger' : 'default',
                            onClick: () =>
                              fetcher.submit(
                                {
                                  intent: 'update',
                                  targetUserId: item.id,
                                  aktif: item.aktif ? 'false' : 'true',
                                },
                                { method: 'post' },
                              ),
                          },
                        ]}
                      />
                    ) : (
                      <span className="text-[var(--warna-teks-muted)]">
                        Sesi aktif
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
