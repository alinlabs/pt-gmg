import { useMemo, useState } from 'react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { formatTanggalWaktuWib } from '@/lib/utilitas/tanggal';
import { listAuditLogs } from '@/services/audit-log';

export function meta() {
  return adminNoIndexMeta('Audit Log');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'audit:read');
  return {
    user: session.user,
    logs: listAuditLogs(200),
  };
}

export default function AdminAuditLogPage({ loaderData }: Route.ComponentProps) {
  const { user, logs } = loaderData;
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (entry) =>
        entry.action.toLowerCase().includes(q) ||
        (entry.actorEmail ?? '').toLowerCase().includes(q) ||
        entry.resourceType.toLowerCase().includes(q),
    );
  }, [logs, search]);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Audit Log' },
      ]}
      title="Audit Log Aktivitas"
      subtitle="Rekaman login, mutasi data & perubahan hak akses sistem"
    >
      <div className="max-w-sm">
        <Input
          label="Cari Aktivitas Audit"
          name="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter aksi, email aktor, atau resource..."
        />
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-sm text-[var(--warna-teks-muted)]">
            Tidak ada catatan audit yang cocok dengan filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-sekunder)]">
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Aktor</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                  <th className="px-4 py-3 font-semibold">Resource</th>
                  <th className="px-4 py-3 font-semibold">Ringkasan Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-[var(--warna-border)] last:border-b-0"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-muted)]">
                      {formatTanggalWaktuWib(entry.createdAtIso, {
                        includeSeconds: true,
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-[var(--warna-teks-utama)]">
                        {entry.actorEmail ?? 'Anonim'}
                      </span>
                      {entry.actorRole && (
                        <span className="ml-1 text-[var(--warna-teks-muted)]">
                          ({entry.actorRole})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--warna-aksen-emas)]">
                      {entry.action}
                    </td>
                    <td className="px-4 py-3 text-[var(--warna-teks-sekunder)]">
                      {entry.resourceType}
                      {entry.resourceId ? ` · ${entry.resourceId}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--warna-teks-muted)]">
                      {Object.keys(entry.detail).length > 0
                        ? JSON.stringify(entry.detail)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
