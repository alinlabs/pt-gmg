import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminLoginRedirectUrl,
  sanitizeAdminLoginTarget,
} from '@/lib/keamanan/admin-route-guard';
import {
  buildAuthenticatedRequestArgs,
  storeClientAdminToken,
} from '@/lib/keamanan/admin-session-client';
import { getServerAppVersion } from '@/pages/api/app-version/route';
import {
  buildForwardedWorkerAuthHeaders,
} from '@/lib/cloudflare/worker-client';
import {
  ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS,
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_SESSION_EXPIRES,
  ADMIN_SESSION_TTL_SECONDS,
  bootstrapFirstSuperAdmin,
  createSessionForUser,
  isHttpsRequest,
  resetAdminAuthStoreForTest,
  revokeAdminSession,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';
import { verifySameOriginRequest } from '@/services/kontak-handler';

test('sesi admin tidak memiliki masa aktif kedaluwarsa sisi server dan menggunakan cookie 400 hari', () => {
  assert.equal(ADMIN_SESSION_EXPIRES, false);
  assert.equal(ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS, 400 * 24 * 60 * 60);
  assert.equal(ADMIN_SESSION_TTL_SECONDS, ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS);
});

test('sesi admin tetap sah melewati waktu jauh di masa depan (10+ tahun) sampai logout eksplisit', async () => {
  resetAdminAuthStoreForTest();
  const boot = await bootstrapFirstSuperAdmin({
    nama: 'Direktur Non-Expire',
    email: 'forever@pt-gmg.com',
    password: 'SandiPanjangAman!2026',
  });
  assert.equal(boot.ok, true);
  if (!boot.ok) return;

  const created = createSessionForUser(
    boot.user,
    new Request('https://pt-gmg.com/api/admin/login', { method: 'POST' }),
  );
  assert.match(created.signedCookieHeader, /Max-Age=34560000/);

  const cookiePair = created.signedCookieHeader.split(';')[0] ?? '';
  const origDateNow = Date.now;
  try {
    // Lompat 10 tahun ke depan — sesi tetap harus diterima
    Date.now = () => origDateNow() + 10 * 365 * 24 * 60 * 60 * 1000;
    const reqFuture = new Request('https://pt-gmg.com/admin/keuangan', {
      headers: { cookie: cookiePair },
    });
    const verified = verifyAdminSessionFromRequest(reqFuture);
    assert.equal(verified?.user.email, 'forever@pt-gmg.com');

    // Logout eksplisit tetap mencabut sesi seketika
    revokeAdminSession(reqFuture);
    assert.equal(verifyAdminSessionFromRequest(reqFuture), null);
  } finally {
    Date.now = origDateNow;
  }
});

test('isHttpsRequest tidak salah memaksa cookie Secure pada loopback HTTP walau ada referer HTTPS', () => {
  const localReq = new Request('http://localhost:3000/api/admin/login', {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      referer: 'https://external.example/',
    },
  });
  assert.equal(isHttpsRequest(localReq), false);
});

test('buildForwardedWorkerAuthHeaders meneruskan token dari cookie gmg_admin_session bila header kosong', () => {
  const cookieOnlyReq = new Request('https://pt-gmg.com/api/admin/d1-sync', {
    headers: {
      cookie: `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent('v2.abc.def')}`,
    },
  });
  const headers = buildForwardedWorkerAuthHeaders(cookieOnlyReq);
  assert.equal(headers.get('authorization'), 'Bearer v2.abc.def');
  assert.equal(headers.get('x-gmg-admin-token'), 'v2.abc.def');
});

test('sanitizeAdminLoginTarget dan buildAdminLoginRedirectUrl mempertahankan tujuan /admin yang aman saja', () => {
  assert.equal(sanitizeAdminLoginTarget('/admin/keuangan?jenis=rencana'), '/admin/keuangan?jenis=rencana');
  assert.equal(sanitizeAdminLoginTarget('/admin/login'), null);
  assert.equal(sanitizeAdminLoginTarget('/admin/login?target=/admin'), null);
  assert.equal(sanitizeAdminLoginTarget('//evil.example/admin'), null);
  assert.equal(sanitizeAdminLoginTarget('https://evil.example/admin'), null);
  assert.equal(sanitizeAdminLoginTarget('/layanan'), null);

  assert.equal(
    buildAdminLoginRedirectUrl('https://pt-gmg.com/admin/catatan?kategori=Umum'),
    '/admin/login?target=%2Fadmin%2Fcatatan%3Fkategori%3DUmum',
  );
  assert.equal(buildAdminLoginRedirectUrl('https://pt-gmg.com/admin'), '/admin/login');
  assert.equal(buildAdminLoginRedirectUrl('https://pt-gmg.com/admin/login'), '/admin/login');
});

test('verifySameOriginRequest menormalisasi port default :443 dan :80 di belakang reverse proxy', () => {
  const httpsProxyReq = new Request('http://0.0.0.0:3000/api/admin/login', {
    method: 'POST',
    headers: {
      'x-forwarded-host': 'pt-gmg.com:443',
      origin: 'https://pt-gmg.com',
    },
  });
  assert.equal(verifySameOriginRequest(httpsProxyReq), true);

  const httpProxyReq = new Request('http://0.0.0.0:3000/api/kontak', {
    method: 'POST',
    headers: {
      host: 'pt-gmg.com:80',
      origin: 'http://pt-gmg.com',
    },
  });
  assert.equal(verifySameOriginRequest(httpProxyReq), true);

  const crossOriginReq = new Request('http://0.0.0.0:3000/api/admin/login', {
    method: 'POST',
    headers: {
      'x-forwarded-host': 'pt-gmg.com:443',
      origin: 'https://attacker.example',
    },
  });
  assert.equal(verifySameOriginRequest(crossOriginReq), false);
});

test('verifyAdminSessionFromRequest aman terhadap cookie yang terpotong/URI-encoding rusak', () => {
  const badCookieReq = new Request('http://localhost:3000/admin', {
    headers: {
      cookie: `${ADMIN_SESSION_COOKIE_NAME}=%E0%A4%A; other=%zz`,
    },
  });
  assert.doesNotThrow(() => {
    assert.equal(verifyAdminSessionFromRequest(badCookieReq), null);
  });
});

test('buildAuthenticatedRequestArgs tidak menimpa header x-gmg-admin-token ketika Request dan init.headers keduanya diberikan', () => {
  const origWindow = (globalThis as { window?: unknown }).window;
  const storageMap = new Map<string, string>();

  try {
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://app.pt-gmg.com' },
      sessionStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storageMap.set(k, v);
        },
        removeItem: (k: string) => {
          storageMap.delete(k);
        },
      },
    };

    storeClientAdminToken('v2.test-token.sig');
    const req = new Request('https://app.pt-gmg.com/admin/keuangan.data', {
      headers: { Accept: 'application/json' },
    });
    const [nextInput, nextInit] = buildAuthenticatedRequestArgs(req, {
      method: 'GET',
      headers: { 'X-Custom-Header': 'ok' },
    });

    assert.ok(nextInput instanceof Request);
    assert.equal(nextInput.headers.get('x-gmg-admin-token'), 'v2.test-token.sig');
    assert.equal(nextInput.headers.get('x-custom-header'), 'ok');
    assert.equal(nextInput.headers.get('accept'), 'application/json');
    assert.equal(nextInit?.headers, undefined);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }
});

test('getServerAppVersion mengembalikan buildId yang stabil saat proses yang sama dipanggil ulang', () => {
  const first = getServerAppVersion();
  const second = getServerAppVersion();
  assert.equal(first.ok, true);
  assert.equal(first.buildId, second.buildId);
  assert.ok(!first.buildId.startsWith('dev-1'));
});
