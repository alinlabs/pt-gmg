import { redirect } from 'react-router';
import { adminNoIndexHeaders } from '@/lib/keamanan/admin-route-guard';

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: { request: Request }) {
  const url = new URL(request.url);
  return redirect(`/admin/keuangan${url.search}`, {
    headers: adminNoIndexHeaders(),
  });
}

export default function AdminRencanaKeuanganUbahRedirect() {
  return null;
}
