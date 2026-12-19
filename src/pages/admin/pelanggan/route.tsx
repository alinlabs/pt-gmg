import { redirect } from 'react-router';
import type { Route } from './+types/route';
import { BLUEPRINT_GEOMARKETING_SEED } from '@/data/geomarketing-seed';
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';

export function meta() {
  return adminNoIndexMeta('Mengalihkan ke Database...');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  requireAdminLoader(request, 'operations:read');
  const url = new URL(request.url);
  const customerId = url.searchParams.get('customer')?.trim();

  if (customerId) {
    const seedCustomer = BLUEPRINT_PELANGGAN_SEED.find(
      (c) => c.id === customerId,
    );
    if (seedCustomer) {
      const needle = seedCustomer.namaPelanggan.trim().toLowerCase();
      const matchedPin = BLUEPRINT_GEOMARKETING_SEED.find((pin) => {
        if (pin.kategori === 'mitra_strategis') return false;
        const target = pin.namaLokasi.trim().toLowerCase();
        return (
          target === needle ||
          (needle.length >= 5 && target.includes(needle)) ||
          (target.length >= 5 && needle.includes(target))
        );
      });
      if (matchedPin) {
        return redirect(
          `/admin/database/klien/${encodeURIComponent(matchedPin.id)}`,
          { headers: adminNoIndexHeaders() },
        );
      }
    }
  }

  return redirect('/admin/database?tab=klien', {
    headers: adminNoIndexHeaders(),
  });
}

export default function AdminPelangganRedirectPage() {
  return null;
}
