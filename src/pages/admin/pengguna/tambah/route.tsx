import { Form, redirect, useActionData, useNavigation } from 'react-router';
import type { Route } from './+types/route';
import {
  AdminLayout,
  Alert,
  Button,
  Card,
  Input,
  Select,
} from '@/components';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminAction,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/lib/keamanan/admin-permissions';
import { createAdminUserBySuperAdmin } from '@/services/admin-auth';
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
  const res = createAdminUserBySuperAdmin({
    actor: gate.session.user,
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

export default function AdminPenggunaTambahPage({
  loaderData,
}: Route.ComponentProps) {
  const { user } = loaderData;
  const actionData = useActionData<{ ok: boolean; message: string }>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state !== 'idle';

  const formId = 'form-pengguna-tambah';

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
        >
          Buat Akun Admin
        </Button>
      }
    >
      <div className="w-full space-y-4">
        {actionData && !actionData.ok && (
          <Alert variant="error">{actionData.message}</Alert>
        )}

        <Card className="p-6">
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
            <Input
              label="Kata Sandi Awal"
              name="password"
              type="password"
              required
              hint={`Minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`}
            />
            <Select
              label="Peran Akses"
              name="role"
              defaultValue="editor"
              options={[
                { value: 'editor', label: 'Editor Konten (draf & review)' },
                { value: 'admin', label: 'Administrator (publish & privat R2)' },
                { value: 'viewer', label: 'Viewer (baca terbatas)' },
                { value: 'super_admin', label: 'Super Admin (penuh)' },
              ]}
            />
          </Form>
        </Card>
      </div>
    </AdminLayout>
  );
}
