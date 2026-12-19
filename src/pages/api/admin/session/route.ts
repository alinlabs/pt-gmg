import type { Route } from './+types/route';
import { adminNoIndexHeaders } from '@/lib/keamanan/admin-route-guard';
import {
  buildRefreshedSessionCredentials,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';

export async function loader({ request }: Route.LoaderArgs) {
  const session = verifyAdminSessionFromRequest(request);
  if (!session) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 401,
      headers: adminNoIndexHeaders({
        'Content-Type': 'application/json; charset=utf-8',
      }),
    });
  }

  const { signedCookieHeader, clientToken } =
    buildRefreshedSessionCredentials(session, request);

  return new Response(
    JSON.stringify({
      ok: true,
      expires: false,
      token: clientToken,
      user: session.user,
    }),
    {
      status: 200,
      headers: adminNoIndexHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': signedCookieHeader,
      }),
    },
  );
}
