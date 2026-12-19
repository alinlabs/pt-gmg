import type { Route } from './+types/route';
import { revokeAdminSession } from '@/services/admin-auth';
import { verifySameOriginRequest } from '@/services/kontak-handler';

export async function action({ request }: Route.ActionArgs) {
  if (!verifySameOriginRequest(request)) {
    return new Response(
      JSON.stringify({ ok: false, message: 'Origin permintaan tidak valid.' }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store, private',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      },
    );
  }

  const clearCookie = revokeAdminSession(request);
  return new Response(
    JSON.stringify({ ok: true, redirectTo: '/admin?auth=login' }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
        'Set-Cookie': clearCookie,
      },
    },
  );
}
