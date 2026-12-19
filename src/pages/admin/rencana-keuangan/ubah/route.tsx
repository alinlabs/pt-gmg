import { redirect } from 'react-router';

export async function loader({ request }: { request: Request }) {
  const url = new URL(request.url);
  return redirect(`/admin/keuangan${url.search}`);
}

export default function AdminRencanaKeuanganUbahRedirect() {
  return null;
}
