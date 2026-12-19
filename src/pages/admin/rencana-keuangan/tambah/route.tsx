import { redirect } from 'react-router';

export async function loader({ request }: { request: Request }) {
  const url = new URL(request.url);
  return redirect(`/admin/keuangan/tambah${url.search}`);
}

export default function AdminRencanaKeuanganTambahRedirect() {
  return null;
}
