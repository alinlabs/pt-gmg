import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useFetcher,
  useRevalidator,
  useSearchParams,
} from 'react-router';
import {
  Check,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import type { Route } from './+types/route';
import {
  ActionMenu,
  AdminLayout,
  Alert,
  Badge,
  Button,
  buttonVariants,
  Input,
  Modal,
  Select,
  useToast,
} from '@/components';
import {
  deleteAdminUserWithWorkerSync,
  fetchAdminUsersDirectory,
  updateAdminUserWithWorkerSync,
} from '@/lib/cloudflare/admin-directory-client';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/lib/keamanan/admin-permissions';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import {
  ROLE_METADATA,
  buildRolePermissionMatrix,
  canMutateTargetUser,
  getRoleMeta,
  type AdminUserDirectoryEntry,
} from '@/lib/keamanan/audit-and-role-helpers';
import { formatTanggalWaktuWib } from '@/lib/utilitas/tanggal';
import { cn } from '@/lib/utilitas/cn';
import type { PeranAdmin } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Pengguna & Peran', {
    description:
      'Pengelolaan akun tim internal, pembagian peran akses, status aktif, serta matriks izin portal admin GMG.',
  });
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'users:manage');
  const dir = await fetchAdminUsersDirectory({ request, session });
  return {
    user: session.user,
    users: dir.users,
    source: dir.source,
    workerError: dir.workerError,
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
  const intent = String(form.get('intent') ?? '').trim();

  if (intent === 'update' || intent === 'edit') {
    const targetUserId = String(form.get('targetUserId') ?? '').trim();
    const namaRaw = form.get('nama');
    const roleRaw = form.get('role');
    const aktifRaw = form.get('aktif');
    const passwordRaw = form.get('newPassword');

    const res = await updateAdminUserWithWorkerSync({
      request,
      session: gate.session,
      targetUserId,
      nama: namaRaw !== null ? String(namaRaw) : undefined,
      role: roleRaw ? (String(roleRaw) as PeranAdmin) : undefined,
      aktif: aktifRaw !== null ? String(aktifRaw) === 'true' : undefined,
      newPassword:
        passwordRaw !== null && String(passwordRaw).length > 0
          ? String(passwordRaw)
          : undefined,
    });
    return {
      ok: res.ok,
      intent,
      message: res.message,
    };
  }

  if (intent === 'delete') {
    const targetUserId = String(form.get('targetUserId') ?? '').trim();
    const res = await deleteAdminUserWithWorkerSync({
      request,
      session: gate.session,
      targetUserId,
    });
    return {
      ok: res.ok,
      intent,
      message: res.message,
    };
  }

  return {
    ok: false,
    intent,
    message: 'Aksi manajemen pengguna tidak dikenali.',
  };
}

type PenggunaTabId = 'pengguna' | 'matriks';

const ROLE_SELECT_OPTIONS = ROLE_METADATA.map((item) => ({
  value: item.role,
  label: item.label,
}));

export default function AdminPenggunaPage({ loaderData }: Route.ComponentProps) {
  const { user, users, source, workerError } = loaderData;
  const fetcher = useFetcher<{ ok: boolean; intent?: string; message: string }>();
  const revalidator = useRevalidator();
  const { pushFeedback } = useToast();
  const lastFeedbackRef = useRef<typeof fetcher.data>(undefined);
  const emittedCreatedRef = useRef<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const createdEmail = searchParams.get('created');

  const rawTab = searchParams.get('tab');
  const activeTab: PenggunaTabId = rawTab === 'matriks' ? 'matriks' : 'pengguna';

  const [searchText, setSearchText] = useState('');
  const [filterRole, setFilterRole] = useState('semua');
  const [filterAktif, setFilterAktif] = useState('semua');

  const [editingUser, setEditingUser] = useState<AdminUserDirectoryEntry | null>(
    null,
  );
  const [editNama, setEditNama] = useState('');
  const [editRole, setEditRole] = useState<PeranAdmin>('editor');
  const [editPassword, setEditPassword] = useState('');

  const [deletingUser, setDeletingUser] =
    useState<AdminUserDirectoryEntry | null>(null);

  const isBusy = fetcher.state !== 'idle' || revalidator.state !== 'idle';

  const permissionMatrix = useMemo(() => buildRolePermissionMatrix(), []);

  useEffect(() => {
    if (fetcher.data?.message && fetcher.data !== lastFeedbackRef.current) {
      lastFeedbackRef.current = fetcher.data;
      pushFeedback({
        ok: Boolean(fetcher.data.ok),
        mediaKind: fetcher.data.ok
          ? fetcher.data.intent === 'delete'
            ? 'delete'
            : 'update'
          : undefined,
        message: fetcher.data.message,
      });
      if (fetcher.data.ok) {
        if (fetcher.data.intent === 'edit') {
          setEditingUser(null);
          setEditPassword('');
        }
        if (fetcher.data.intent === 'delete') {
          setDeletingUser(null);
        }
      }
    }
  }, [fetcher.data, pushFeedback]);

  useEffect(() => {
    if (createdEmail && emittedCreatedRef.current !== createdEmail) {
      emittedCreatedRef.current = createdEmail;
      pushFeedback({
        ok: true,
        mediaKind: 'create',
        title: 'Pengguna Dibuat',
        message: `Akun ${createdEmail} berhasil dibuat.`,
      });
      const next = new URLSearchParams(searchParams);
      next.delete('created');
      setSearchParams(next, { replace: true });
    }
  }, [createdEmail, pushFeedback, searchParams, setSearchParams]);

  const stats = useMemo(() => {
    const byRole: Record<PeranAdmin, number> = {
      super_admin: 0,
      admin: 0,
      editor: 0,
      viewer: 0,
    };
    let activeCount = 0;
    for (const item of users) {
      byRole[item.role] += 1;
      if (item.aktif) activeCount += 1;
    }
    return {
      total: users.length,
      active: activeCount,
      inactive: users.length - activeCount,
      byRole,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return users.filter((item) => {
      if (filterRole !== 'semua' && item.role !== filterRole) return false;
      if (filterAktif === 'aktif' && !item.aktif) return false;
      if (filterAktif === 'nonaktif' && item.aktif) return false;
      if (!q) return true;
      const roleLabel = getRoleMeta(item.role).label.toLowerCase();
      return (
        item.nama.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        roleLabel.includes(q)
      );
    });
  }, [users, searchText, filterRole, filterAktif]);

  function handleSwitchTab(tab: PenggunaTabId) {
    const next = new URLSearchParams(searchParams);
    if (tab === 'pengguna') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  }

  function openEditModal(target: AdminUserDirectoryEntry) {
    setEditingUser(target);
    setEditNama(target.nama);
    setEditRole(target.role);
    setEditPassword('');
  }

  function handleRoleChange(target: AdminUserDirectoryEntry, nextRoleRaw: string) {
    const nextRole = nextRoleRaw as PeranAdmin;
    if (nextRole === target.role) return;
    fetcher.submit(
      {
        intent: 'update',
        targetUserId: target.id,
        role: nextRole,
      },
      { method: 'post' },
    );
  }

  function handleToggleActive(target: AdminUserDirectoryEntry) {
    fetcher.submit(
      {
        intent: 'update',
        targetUserId: target.id,
        aktif: target.aktif ? 'false' : 'true',
      },
      { method: 'post' },
    );
  }

  function handleSubmitEdit() {
    if (!editingUser) return;
    const payload: Record<string, string> = {
      intent: 'edit',
      targetUserId: editingUser.id,
      nama: editNama.trim(),
      role: editRole,
    };
    if (editPassword.trim().length > 0) {
      payload.newPassword = editPassword;
    }
    fetcher.submit(payload, { method: 'post' });
  }

  function handleConfirmDelete() {
    if (!deletingUser) return;
    fetcher.submit(
      {
        intent: 'delete',
        targetUserId: deletingUser.id,
      },
      { method: 'post' },
    );
  }

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Pengguna & Peran' },
      ]}
      title="Pengguna & Peran"
      subtitle="Daftar akun tim internal, pembagian peran & hak akses portal"
      flushContent
      headerSearch={
        activeTab === 'pengguna'
          ? {
              value: searchText,
              onChange: setSearchText,
              placeholder: 'Cari nama, email, atau peran...',
              ariaLabel: 'Cari pengguna admin',
              filters: [
                {
                  id: 'role',
                  label: 'Peran',
                  value: filterRole,
                  defaultValue: 'semua',
                  onChange: setFilterRole,
                  options: [
                    { value: 'semua', label: 'Semua Peran' },
                    ...ROLE_SELECT_OPTIONS,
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
            }
          : undefined
      }
      actions={
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => revalidator.revalidate()}
            disabled={isBusy}
            aria-label="Muat ulang daftar pengguna"
            title="Segarkan"
            data-testid="pengguna-refresh-btn"
          >
            <RefreshCw
              className={cn(
                'h-3.5 w-3.5',
                revalidator.state !== 'idle' && 'animate-spin',
              )}
              aria-hidden="true"
            />
            <span className="hidden md:inline">Segarkan</span>
          </Button>
          <Link
            to="/admin/pengguna/tambah"
            data-testid="btn-tambah-pengguna"
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah</span>
          </Link>
        </div>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Bar Tab Teks Garis Bawah */}
        <nav
          aria-label="Navigasi pengguna dan peran"
          className="shrink-0 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)]"
        >
          <div
            role="tablist"
            aria-orientation="horizontal"
            className="no-scrollbar flex items-center gap-5 overflow-x-auto px-3 sm:gap-7 sm:px-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pengguna'}
              onClick={() => handleSwitchTab('pengguna')}
              data-testid="pengguna-tab-daftar"
              className={cn(
                'relative shrink-0 cursor-pointer whitespace-nowrap py-3 text-[13px] font-medium transition-colors sm:text-sm',
                activeTab === 'pengguna'
                  ? 'border-b-2 border-[var(--warna-aksen-emas)] text-[var(--warna-aksen-emas)]'
                  : 'border-b-2 border-transparent text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]',
              )}
            >
              Daftar Pengguna
              <span className="ml-1.5 text-xs tabular-nums opacity-75">
                ({users.length})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matriks'}
              onClick={() => handleSwitchTab('matriks')}
              data-testid="pengguna-tab-matriks"
              className={cn(
                'relative shrink-0 cursor-pointer whitespace-nowrap py-3 text-[13px] font-medium transition-colors sm:text-sm',
                activeTab === 'matriks'
                  ? 'border-b-2 border-[var(--warna-aksen-emas)] text-[var(--warna-aksen-emas)]'
                  : 'border-b-2 border-transparent text-[var(--warna-teks-sekunder)] hover:text-[var(--warna-teks-utama)]',
              )}
            >
              Matriks Peran &amp; Izin
            </button>
          </div>
        </nav>

        <div className="gmg-layout-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
            {workerError && (
              <Alert variant="peringatan">
                {workerError} Menampilkan daftar akun sesi lokal yang tersedia.
              </Alert>
            )}

            {activeTab === 'pengguna' ? (
              <>
                {/* Ringkasan Akun */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                  <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3 sm:p-4">
                    <p className="text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Total Akun
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--warna-teks-utama)] tabular-nums">
                      {stats.total}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3 sm:p-4">
                    <p className="text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Aktif
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--warna-sukses)] tabular-nums">
                      {stats.active}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3 sm:p-4">
                    <p className="text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Nonaktif
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--warna-teks-sekunder)] tabular-nums">
                      {stats.inactive}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3 sm:p-4">
                    <p className="text-[11px] font-medium text-[var(--warna-teks-muted)]">
                      Super Admin
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--warna-aksen-emas)] tabular-nums">
                      {stats.byRole.super_admin}
                    </p>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] px-6 py-12 text-center">
                    <ShieldCheck
                      className="mx-auto h-8 w-8 text-[var(--warna-teks-muted)]/70"
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm font-semibold text-[var(--warna-teks-utama)]">
                      Tidak ada akun pengguna yang cocok
                    </p>
                    <p className="mt-1 text-xs text-[var(--warna-teks-muted)]">
                      Ubah kata kunci pencarian atau filter status/peran Anda.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Tabel Desktop */}
                    <div className="hidden overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] md:block">
                      <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                            <th className="px-4 py-3 font-semibold">Nama &amp; Email</th>
                            <th className="px-4 py-3 font-semibold">Peran</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 font-semibold">Terdaftar</th>
                            <th className="w-24 px-4 py-3 text-right font-semibold">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--warna-border)]">
                          {filteredUsers.map((item) => {
                            const isSelf = item.id === user.id;
                            const canDemoteGuard = canMutateTargetUser({
                              actor: user,
                              target: item,
                              allUsers: users,
                              action: 'update',
                              nextRole: 'editor',
                            });
                            const canDeleteGuard = canMutateTargetUser({
                              actor: user,
                              target: item,
                              allUsers: users,
                              action: 'delete',
                            });
                            const canToggleGuard = canMutateTargetUser({
                              actor: user,
                              target: item,
                              allUsers: users,
                              action: 'update',
                              nextAktif: !item.aktif,
                            });

                            return (
                              <tr
                                key={item.id}
                                data-testid="pengguna-row"
                                className="transition-colors hover:bg-[var(--warna-permukaan-sekunder)]/40"
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <p className="font-semibold text-[var(--warna-teks-utama)]">
                                      {item.nama}
                                    </p>
                                    {isSelf && (
                                      <Badge variant="accent">Anda</Badge>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-[var(--warna-teks-muted)]">
                                    {item.email}
                                  </p>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="w-40">
                                    <Select
                                      size="sm"
                                      name={`role-${item.id}`}
                                      aria-label={`Ubah peran ${item.email}`}
                                      value={item.role}
                                      disabled={!canDemoteGuard.allowed || isBusy}
                                      onChange={(e) =>
                                        handleRoleChange(item, e.target.value)
                                      }
                                      options={ROLE_SELECT_OPTIONS}
                                    />
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <Badge
                                    variant={item.aktif ? 'success' : 'danger'}
                                  >
                                    {item.aktif ? 'Aktif' : 'Nonaktif'}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-muted)] tabular-nums">
                                  {formatTanggalWaktuWib(item.createdAtIso, {
                                    includeSeconds: false,
                                    shortMonth: true,
                                  })}
                                </td>
                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                  <ActionMenu
                                    ariaLabel={`Aksi untuk ${item.email}`}
                                    items={[
                                      {
                                        label: 'Edit Profil & Peran',
                                        icon: Pencil,
                                        onClick: () => openEditModal(item),
                                      },
                                      ...(canToggleGuard.allowed
                                        ? [
                                            {
                                              label: item.aktif
                                                ? 'Nonaktifkan'
                                                : 'Aktifkan',
                                              icon: item.aktif
                                                ? UserX
                                                : UserCheck,
                                              variant: item.aktif
                                                ? ('danger' as const)
                                                : ('default' as const),
                                              onClick: () =>
                                                handleToggleActive(item),
                                            },
                                          ]
                                        : []),
                                      ...(canDeleteGuard.allowed
                                        ? [
                                            {
                                              label: 'Hapus Akun',
                                              icon: Trash2,
                                              variant: 'danger' as const,
                                              onClick: () =>
                                                setDeletingUser(item),
                                            },
                                          ]
                                        : []),
                                    ]}
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Kartu Mobile */}
                    <ul className="space-y-2.5 md:hidden">
                      {filteredUsers.map((item) => {
                        const isSelf = item.id === user.id;
                        const canDemoteGuard = canMutateTargetUser({
                          actor: user,
                          target: item,
                          allUsers: users,
                          action: 'update',
                          nextRole: 'editor',
                        });
                        const canDeleteGuard = canMutateTargetUser({
                          actor: user,
                          target: item,
                          allUsers: users,
                          action: 'delete',
                        });
                        const canToggleGuard = canMutateTargetUser({
                          actor: user,
                          target: item,
                          allUsers: users,
                          action: 'update',
                          nextAktif: !item.aktif,
                        });

                        return (
                          <li
                            key={item.id}
                            className="space-y-3 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate text-sm font-semibold text-[var(--warna-teks-utama)]">
                                    {item.nama}
                                  </p>
                                  {isSelf && <Badge variant="accent">Anda</Badge>}
                                </div>
                                <p className="truncate text-xs text-[var(--warna-teks-muted)]">
                                  {item.email}
                                </p>
                              </div>
                              <ActionMenu
                                ariaLabel={`Aksi untuk ${item.email}`}
                                items={[
                                  {
                                    label: 'Edit Profil & Peran',
                                    icon: Pencil,
                                    onClick: () => openEditModal(item),
                                  },
                                  ...(canToggleGuard.allowed
                                    ? [
                                        {
                                          label: item.aktif
                                            ? 'Nonaktifkan'
                                            : 'Aktifkan',
                                          icon: item.aktif ? UserX : UserCheck,
                                          variant: item.aktif
                                            ? ('danger' as const)
                                            : ('default' as const),
                                          onClick: () =>
                                            handleToggleActive(item),
                                        },
                                      ]
                                    : []),
                                  ...(canDeleteGuard.allowed
                                    ? [
                                        {
                                          label: 'Hapus Akun',
                                          icon: Trash2,
                                          variant: 'danger' as const,
                                          onClick: () => setDeletingUser(item),
                                        },
                                      ]
                                    : []),
                                ]}
                              />
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <Select
                                  size="sm"
                                  aria-label={`Ubah peran ${item.email}`}
                                  value={item.role}
                                  disabled={!canDemoteGuard.allowed || isBusy}
                                  onChange={(e) =>
                                    handleRoleChange(item, e.target.value)
                                  }
                                  options={ROLE_SELECT_OPTIONS}
                                />
                              </div>
                              <Badge variant={item.aktif ? 'success' : 'danger'}>
                                {item.aktif ? 'Aktif' : 'Nonaktif'}
                              </Badge>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}

                <p className="text-center text-[11px] text-[var(--warna-teks-muted)]">
                  Sumber direktori:{' '}
                  {source === 'gabungan'
                    ? 'Database cloud (D1) & penyimpanan sesi lokal'
                    : source === 'worker_d1'
                      ? 'Database cloud (D1)'
                      : 'Penyimpanan sesi server lokal'}
                  . Super Admin aktif terakhir dilindungi agar tidak terkunci.
                </p>
              </>
            ) : (
              /* Tab Matriks Peran & Izin */
              <div className="space-y-5" data-testid="pengguna-role-matrix">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {ROLE_METADATA.map((meta) => (
                    <div
                      key={meta.role}
                      className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                        <span className="text-xs font-semibold text-[var(--warna-teks-sekunder)] tabular-nums">
                          {stats.byRole[meta.role]} akun
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[var(--warna-teks-muted)]">
                        {meta.description}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                        <th className="px-4 py-3 font-semibold">Kemampuan / Hak Akses</th>
                        <th className="w-24 px-3 py-3 text-center font-semibold">Viewer</th>
                        <th className="w-24 px-3 py-3 text-center font-semibold">Editor</th>
                        <th className="w-24 px-3 py-3 text-center font-semibold">Admin</th>
                        <th className="w-28 px-3 py-3 text-center font-semibold">Super Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--warna-border)]">
                      {permissionMatrix.map((section) => (
                        <Fragment key={section.group}>
                          <tr className="bg-[var(--warna-latar)]/60">
                            <td
                              colSpan={5}
                              className="px-4 py-2 text-[11px] font-semibold tracking-wide text-[var(--warna-aksen-emas)] uppercase"
                            >
                              {section.group}
                            </td>
                          </tr>
                          {section.rows.map((row) => (
                            <tr key={row.action}>
                              <td className="px-4 py-2.5 text-[var(--warna-teks-utama)]">
                                {row.label}
                              </td>
                              {(['viewer', 'editor', 'admin', 'super_admin'] as const).map(
                                (roleKey) => (
                                  <td
                                    key={roleKey}
                                    className="px-3 py-2.5 text-center"
                                  >
                                    {row.permissions[roleKey] ? (
                                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                        <Check className="h-3.5 w-3.5" aria-label="Diizinkan" />
                                      </span>
                                    ) : (
                                      <span className="inline-flex h-5 w-5 items-center justify-center text-[var(--warna-teks-muted)]/50">
                                        <Minus className="h-3.5 w-3.5" aria-label="Tidak diizinkan" />
                                      </span>
                                    )}
                                  </td>
                                ),
                              )}
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Edit Profil & Peran */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => !isBusy && setEditingUser(null)}
        title="Edit Akun & Peran"
        description={editingUser ? editingUser.email : undefined}
        size="sm"
        showCloseButton
        closeOnBackdrop={!isBusy}
        footer={
          <Button
            type="button"
            variant="primary"
            className="w-full"
            isLoading={fetcher.state !== 'idle'}
            onClick={handleSubmitEdit}
            data-testid="pengguna-edit-submit"
          >
            Simpan Perubahan
          </Button>
        }
      >
        {editingUser && (
          <div className="space-y-4">
            <Input
              label="Nama Lengkap"
              value={editNama}
              onChange={(e) => setEditNama(e.target.value)}
              placeholder="Nama lengkap anggota tim"
            />
            <Select
              label="Peran Akses"
              value={editRole}
              disabled={
                !canMutateTargetUser({
                  actor: user,
                  target: editingUser,
                  allUsers: users,
                  action: 'update',
                  nextRole: 'editor',
                }).allowed
              }
              onChange={(e) => setEditRole(e.target.value as PeranAdmin)}
              options={ROLE_SELECT_OPTIONS}
              hint={getRoleMeta(editRole).description}
            />
            <Input
              label="Reset Kata Sandi (Opsional)"
              type="password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="Kosongkan jika tidak diubah"
              hint={`Jika diisi, minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`}
            />
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi Hapus Akun */}
      <Modal
        open={Boolean(deletingUser)}
        onClose={() => !isBusy && setDeletingUser(null)}
        title="Hapus Akun Pengguna?"
        description={
          deletingUser
            ? `Akun ${deletingUser.email} akan dihapus dan seluruh sesinya dicabut.`
            : undefined
        }
        size="sm"
        showCloseButton
        closeOnBackdrop={!isBusy}
        footer={
          <Button
            type="button"
            variant="danger"
            className="w-full"
            isLoading={fetcher.state !== 'idle'}
            onClick={handleConfirmDelete}
            data-testid="pengguna-delete-confirm"
          >
            Ya, Hapus Akun
          </Button>
        }
      >
        <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
          Pastikan tidak ada kebutuhan akses aktif untuk akun ini. Tindakan penghapusan akan dicatat pada Audit Log.
        </p>
      </Modal>
    </AdminLayout>
  );
}
