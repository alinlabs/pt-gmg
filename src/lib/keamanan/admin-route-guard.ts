import { redirect } from 'react-router';
import {
  assertAdminPermission,
  verifyAdminSessionFromRequest,
  type AdminPermissionAction,
  type VerifiedAdminSession,
} from '@/services/admin-auth';
import { verifySameOriginRequest } from '@/services/kontak-handler';

export function adminNoIndexHeaders(
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'no-store, private',
    ...extra,
  };
}

export function adminNoIndexMeta(pageTitle: string) {
  return [
    { title: `${pageTitle} — Panel Admin GMG` },
    { name: 'robots', content: 'noindex, nofollow' },
  ];
}

export function requireAdminLoader(
  request: Request,
  action: AdminPermissionAction,
): VerifiedAdminSession {
  const session = verifyAdminSessionFromRequest(request);
  if (!session) {
    throw redirect('/admin/login', {
      headers: adminNoIndexHeaders(),
    });
  }

  const perm = assertAdminPermission(session, action);
  if (!perm.ok) {
    throw new Response(perm.message, {
      status: perm.status,
      statusText: perm.status === 401 ? 'Unauthorized' : 'Forbidden',
      headers: adminNoIndexHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
      }),
    });
  }

  return perm.session;
}

export function requireAdminAction(
  request: Request,
  action: AdminPermissionAction,
):
  | { ok: true; session: VerifiedAdminSession }
  | { ok: false; status: 401 | 403; message: string } {
  if (!verifySameOriginRequest(request)) {
    return {
      ok: false,
      status: 403,
      message: 'Permintaan ditolak karena asal permintaan (Origin) tidak sah.',
    };
  }

  const session = verifyAdminSessionFromRequest(request);
  const perm = assertAdminPermission(session, action);
  if (!perm.ok) {
    return {
      ok: false,
      status: perm.status,
      message: perm.message,
    };
  }

  return { ok: true, session: perm.session };
}
