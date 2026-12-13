import type { Route } from './+types/route';
import {
  authenticateAdminCredentials,
  bootstrapFirstSuperAdmin,
  createSessionForUser,
  ensureDevAdminSessionUser,
  needsBootstrapAdmin,
} from '@/services/admin-auth';
import {
  extractClientIp,
  verifySameOriginRequest,
} from '@/services/kontak-handler';

function jsonResponse(
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Robots-Tag': 'noindex, nofollow',
      ...extraHeaders,
    },
  });
}

export async function loader() {
  return jsonResponse(
    405,
    { ok: false, message: 'Gunakan metode POST untuk autentikasi admin.' },
    { Allow: 'POST' },
  );
}

export async function action({ request }: Route.ActionArgs) {
  if (!verifySameOriginRequest(request)) {
    return jsonResponse(403, {
      ok: false,
      message: 'Permintaan ditolak karena asal permintaan tidak sah.',
    });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse(400, {
      ok: false,
      message: 'Format payload autentikasi tidak valid.',
    });
  }

  const intent = String(body.intent ?? 'login');
  const email = String(body.email ?? '');
  const password = String(body.password ?? '');

  if (intent === 'dev_enter') {
    const devRes = ensureDevAdminSessionUser();
    if (!devRes.ok) {
      return jsonResponse(devRes.status, {
        ok: false,
        message: devRes.message,
      });
    }
    const { signedCookieHeader, clientToken, session } = createSessionForUser(
      devRes.user,
      request,
    );
    return jsonResponse(
      200,
      {
        ok: true,
        user: session.user,
        sessionToken: clientToken,
        redirectTo: '/admin',
      },
      { 'Set-Cookie': signedCookieHeader },
    );
  }

  if (intent === 'bootstrap') {
    const nama = String(body.nama ?? '');
    const bootstrapToken =
      typeof body.bootstrapToken === 'string' ? body.bootstrapToken : undefined;

    const boot = await bootstrapFirstSuperAdmin({
      nama,
      email,
      password,
      bootstrapToken,
    });
    if (!boot.ok) {
      return jsonResponse(boot.status, { ok: false, message: boot.message });
    }

    const { signedCookieHeader, clientToken, session } = createSessionForUser(
      boot.user,
      request,
    );
    return jsonResponse(
      201,
      {
        ok: true,
        user: session.user,
        sessionToken: clientToken,
        redirectTo: '/admin',
      },
      { 'Set-Cookie': signedCookieHeader },
    );
  }

  if (needsBootstrapAdmin()) {
    return jsonResponse(409, {
      ok: false,
      message:
        'Belum ada akun admin. Selesaikan aktivasi Super Admin pertama terlebih dahulu.',
    });
  }

  const clientIp = extractClientIp(request);
  const auth = authenticateAdminCredentials({
    email,
    password,
    clientKey: `${clientIp}:${email.trim().toLowerCase()}`,
  });

  if (!auth.ok) {
    return jsonResponse(
      auth.status,
      { ok: false, message: auth.message },
      auth.retryAfterSeconds
        ? { 'Retry-After': String(auth.retryAfterSeconds) }
        : undefined,
    );
  }

  const { signedCookieHeader, clientToken, session } = createSessionForUser(
    auth.user,
    request,
  );
  return jsonResponse(
    200,
    {
      ok: true,
      user: session.user,
      sessionToken: clientToken,
      redirectTo: '/admin',
    },
    { 'Set-Cookie': signedCookieHeader },
  );
}
