import type { Route } from './+types/route';
import {
  authenticateWithCloudflareWorker,
  getCloudflareWorkerUrl,
} from '@/lib/cloudflare/worker-client';
import { sanitizeAdminLoginTarget } from '@/lib/keamanan/admin-route-guard';
import { logDiagError, logDiagInfo, logDiagWarn } from '@/lib/utilitas/dev-logger';
import {
  authenticateAdminCredentials,
  bootstrapFirstSuperAdmin,
  createSessionForUser,
  isValidAdminRole,
  needsBootstrapAdmin,
  upsertAdminUserFromWorker,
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
  const startedAt = Date.now();
  if (!verifySameOriginRequest(request)) {
    logDiagWarn({
      scope: 'api/admin/login',
      event: 'origin_rejected',
      status: 403,
      method: request.method,
      url: request.url,
    });
    return jsonResponse(403, {
      ok: false,
      code: 'INVALID_ORIGIN',
      message: 'Permintaan ditolak karena asal permintaan tidak sah.',
    });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse(400, {
      ok: false,
      code: 'INVALID_JSON',
      message: 'Format payload autentikasi tidak valid.',
    });
  }

  const intent = String(body.intent ?? 'login');
  const email = String(body.email ?? '');
  const password = String(body.password ?? '');
  const cleanEmail = email.trim().toLowerCase();
  const redirectTo =
    sanitizeAdminLoginTarget(
      typeof body.target === 'string' ? body.target : undefined,
    ) ?? '/admin';

  if (intent !== 'login' && intent !== 'bootstrap') {
    return jsonResponse(400, {
      ok: false,
      code: 'UNSUPPORTED_INTENT',
      message: 'Metode autentikasi tidak didukung.',
    });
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
      logDiagWarn({
        scope: 'api/admin/login',
        event: 'bootstrap_failed',
        status: boot.status,
        message: boot.message,
      });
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
        workerLinked: false,
        redirectTo,
      },
      { 'Set-Cookie': signedCookieHeader },
    );
  }

  if (needsBootstrapAdmin()) {
    return jsonResponse(409, {
      ok: false,
      code: 'BOOTSTRAP_REQUIRED',
      message:
        'Belum ada akun admin. Selesaikan aktivasi Super Admin pertama terlebih dahulu.',
    });
  }

  const clientIp = extractClientIp(request);
  const auth = authenticateAdminCredentials({
    email,
    password,
    clientKey: `${clientIp}:${cleanEmail}`,
  });

  if (!auth.ok && auth.status === 429) {
    logDiagWarn({
      scope: 'api/admin/login',
      event: 'rate_limited',
      status: 429,
      meta: { email: cleanEmail, retryAfterSeconds: auth.retryAfterSeconds },
    });
    return jsonResponse(
      auth.status,
      { ok: false, code: 'RATE_LIMITED', message: auth.message },
      auth.retryAfterSeconds
        ? { 'Retry-After': String(auth.retryAfterSeconds) }
        : undefined,
    );
  }

  // Authenticate against Cloudflare Worker D1 so G-Drive, ImageKit, and D1 sync carry a real D1 session token.
  const workerBase = getCloudflareWorkerUrl();
  let workerToken: string | undefined;
  let workerAuthInfo:
    | { ok: true; status: number }
    | { ok: false; status: number; reason: string; message: string }
    | null = null;

  if (workerBase && cleanEmail && password) {
    const workerRes = await authenticateWithCloudflareWorker(email, password);
    if (workerRes.ok) {
      if (
        Number(workerRes.user.aktif) === 1 &&
        isValidAdminRole(workerRes.user.peran)
      ) {
        workerToken = workerRes.token;
        workerAuthInfo = { ok: true, status: workerRes.status };
      } else {
        logDiagWarn({
          scope: 'api/admin/login',
          event: 'worker_user_inactive_or_invalid_role',
          status: 403,
          meta: {
            email: cleanEmail,
            role: workerRes.user.peran,
            aktif: workerRes.user.aktif,
          },
        });
        workerAuthInfo = {
          ok: false,
          status: 403,
          reason: 'inactive_or_invalid_role',
          message: 'Akun pada Cloudflare D1 tidak aktif atau perannya tidak valid.',
        };
      }
    } else {
      workerAuthInfo = {
        ok: false,
        status: workerRes.status,
        reason: workerRes.reason,
        message: workerRes.message,
      };
      logDiagWarn({
        scope: 'api/admin/login',
        event: 'worker_login_failed',
        status: workerRes.status,
        code: workerRes.reason,
        message: workerRes.message,
        durationMs: Date.now() - startedAt,
        meta: { email: cleanEmail, localAuthOk: auth.ok },
      });
    }

    // If local auth failed but Cloudflare Worker D1 verified the credentials cleanly, sync local record.
    if (
      !auth.ok &&
      workerRes.ok &&
      workerToken &&
      isValidAdminRole(workerRes.user.peran)
    ) {
      const syncedUser = upsertAdminUserFromWorker({
        id: workerRes.user.id,
        email: workerRes.user.email,
        nama: workerRes.user.nama_lengkap,
        role: workerRes.user.peran,
        aktif: Number(workerRes.user.aktif) === 1,
        passwordForLocalCache: password,
      });
      const { signedCookieHeader, clientToken, session } = createSessionForUser(
        syncedUser,
        request,
        { workerToken },
      );
      logDiagInfo({
        scope: 'api/admin/login',
        event: 'login_success_via_worker_sync',
        status: 200,
        durationMs: Date.now() - startedAt,
        meta: {
          email: session.user.email,
          role: session.user.role,
          workerLinked: true,
        },
      });
      return jsonResponse(
        200,
        {
          ok: true,
          user: session.user,
          sessionToken: clientToken,
          workerLinked: true,
          workerAuth: workerAuthInfo,
          redirectTo,
        },
        { 'Set-Cookie': signedCookieHeader },
      );
    }
  }

  if (!auth.ok) {
    logDiagError({
      scope: 'api/admin/login',
      event: 'login_rejected',
      status: auth.status,
      message: auth.message,
      durationMs: Date.now() - startedAt,
      meta: {
        email: cleanEmail,
        workerConfigured: Boolean(workerBase),
        workerAuthReason:
          workerAuthInfo && !workerAuthInfo.ok ? workerAuthInfo.reason : null,
      },
    });
    return jsonResponse(auth.status, {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: auth.message,
      ...(workerAuthInfo ? { workerAuth: workerAuthInfo } : {}),
    });
  }

  const { signedCookieHeader, clientToken, session } = createSessionForUser(
    auth.user,
    request,
    { workerToken },
  );
  logDiagInfo({
    scope: 'api/admin/login',
    event: 'login_success',
    status: 200,
    durationMs: Date.now() - startedAt,
    meta: {
      email: session.user.email,
      role: session.user.role,
      workerConfigured: Boolean(workerBase),
      workerLinked: Boolean(workerToken),
    },
  });
  return jsonResponse(
    200,
    {
      ok: true,
      user: session.user,
      sessionToken: clientToken,
      workerLinked: Boolean(workerToken),
      ...(workerAuthInfo ? { workerAuth: workerAuthInfo } : {}),
      redirectTo,
    },
    { 'Set-Cookie': signedCookieHeader },
  );
}
