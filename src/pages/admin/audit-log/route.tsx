import { useMemo, useState } from 'react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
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
  const [filterRole, setFilterRole] = useState('semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filterRole !== 'semua' && entry.actorRole !== filterRole) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        (entry.actorEmail ?? '').toLowerCase().includes(q) ||
        (entry.actorRole ?? '').toLowerCase().includes(q) ||
        entry.resourceType.toLowerCase().includes(q) ||
        (entry.resourceId ?? '').toLowerCase().includes(q)
      );
    });
  }, [logs, search, filterRole]);

  return (
    <AdminLayout
      user={user}
      breadcrumbs={[
        { label: 'Panel Admin', href: '/admin' },
        { label: 'Audit Log' },
      ]}
      title="Audit Log Aktivitas"
      subtitle="Rekaman login, mutasi data & perubahan hak akses sistem"
      headerSearch={{
        value: search,
        onChange: setSearch,
        placeholder: 'Cari aksi, email aktor, atau resource...',
        filters: [
          {
            id: 'role',
            label: 'Peran Aktor',
            value: filterRole,
            defaultValue: 'semua',
            onChange: setFilterRole,
            options: [
              { value: 'semua', label: 'Semua Peran' },
              { value: 'viewer', label: 'viewer' },
              { value: 'editor', label: 'editor' },
              { value: 'admin', label: 'admin' },
              { value: 'super_admin', label: 'super_admin' },
            ],
          },
        ],
        onReset: () => {
          setSearch('');
          setFilterRole('semua');
        },
      }}
    >

      <div className="overflow-x-auto rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)]">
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
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-[var(--warna-teks-muted)]"
                >
                  Tidak ada catatan audit yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-[var(--warna-border)] last:border-b-0"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--warna-teks-muted)]">
                      {formatTanggalWaktuWib(entry.createdAtIso, {
                        includeSeconds: true,
                        shortMonth: true,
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
                ))
              )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
