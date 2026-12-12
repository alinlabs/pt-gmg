import { redirect } from 'react-router';
import { adminNoIndexHeaders } from '@/lib/keamanan/admin-route-guard';

export function headers() {
  return adminNoIndexHeaders();
}

export function loader() {
  throw redirect('/admin/login', { headers: adminNoIndexHeaders() });
}
