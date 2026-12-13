import { redirect, type LoaderFunctionArgs } from 'react-router';
import { adminNoIndexHeaders } from '@/lib/keamanan/admin-route-guard';

export function headers() {
  return adminNoIndexHeaders();
}

export function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const query = url.searchParams.toString();
  throw redirect(`/admin/login${query ? `?${query}` : ''}`, {
    headers: adminNoIndexHeaders(),
  });
}
