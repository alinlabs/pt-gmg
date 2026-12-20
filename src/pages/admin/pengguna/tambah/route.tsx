import { useState } from 'react';
import { Form, redirect, useActionData, useNavigation } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Button,
  Card,
  Input,
  Select,
} from '@/components';
import { createAdminUserWithWorkerSync } from '@/lib/cloudflare/admin-directory-client';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/lib/keamanan/admin-permissions';
import {
  ROLE_METADATA,
  getRoleMeta,
} from '@/lib/keamanan/audit-and-role-helpers';
import type { PeranAdmin } from '@/types/domain';

export function meta() {
  return adminNoIndexMeta('Tambah Akun Admin');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'users:manage');
  return {
    user: session.user,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const gate = requireAdminAction(request, 'users:manage');
  if (!gate.ok) {
    return { ok: false, message: gate.message };
  }

  const form = await request.formData();
  const res = await createAdminUserWithWorkerSync({
    request,
    session: gate.session,
    nama: String(form.get('nama') ?? ''),
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
    role: String(form.get('role') ?? 'editor') as PeranAdmin,
  });

  if (!res.ok) {
    return { ok: false, message: res.message };
  }

  return redirect(
    `/admin/pengguna?created=${encodeURIComponent(res.user.email)}`,
    { headers: adminNoIndexHeaders() },
  );
}

const ROLE_OPTIONS = ROLE_METADATA.map((item) => ({
  value: item.role,
  label: item.label,
}));

export default function AdminPenggunaTambahPage({
  loaderData,
}: Route.ComponentProps) {
  const { user } = loaderData;
  const actionData = useActionData<{ ok: boolean; message: string }>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state !== 'idle';

  const [selectedRole, setSelectedRole] = useState<PeranAdmin>('editor');
  const [showPassword, setShowPassword] = useState(false);

  const formId = 'form-pengguna-tambah';
  const roleMeta = getRoleMeta(selectedRole);

  return (
    <AdminLayout
      user={user}
      backHref="/admin/pengguna"
      backLabel="Kembali ke Pengguna & Peran"
      title="Tambah Akun Admin"
      subtitle="Buat akun tim internal baru dan tentukan peran aksesnya"
      fullWidth
      bottomBar={
        <Button
          type="submit"
          form={formId}
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
          className="w-full justify-center"
          data-testid="pengguna-tambah-submit"
        >
          Buat Akun Admin
        </Button>
      }
    >
      <div className="w-full space-y-4">
        {actionData && !actionData.ok && (
          <Alert variant="error">{actionData.message}</Alert>
        )}

        <Card className="p-5 sm:p-6">
          <Form id={formId} method="post" className="space-y-5">
            <Input
              label="Nama Lengkap"
              name="nama"
              required
              placeholder="Contoh: Rina Wijaya"
            />
            <Input
              label="Email Resmi"
              name="email"
              type="email"
              required
              placeholder="rina@pt-gmg.com"
            />
            <div className="relative">
              <Input
                label="Kata Sandi Awal"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={MIN_ADMIN_PASSWORD_LENGTH}
                hint={`Minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`}
              />
              <button
                type="button"
                aria-label={
                  showPassword
                    ? 'Sembunyikan kata sandi'
                    : 'Tampilkan kata sandi'
                }
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-[34px] cursor-pointer text-[var(--warna-teks-muted)] hover:text-[var(--warna-teks-utama)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <div className="space-y-2">
              <Select
                label="Peran Akses"
                name="role"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as PeranAdmin)}
                options={ROLE_OPTIONS}
              />
              <p className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 py-2 text-xs text-[var(--warna-teks-sekunder)]">
                {roleMeta.description}
              </p>
            </div>
          </Form>
        </Card>
      </div>
    </AdminLayout>
  );
}
