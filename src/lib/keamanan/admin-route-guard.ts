import { redirect } from 'react-router';
import {
  buildDefaultOgImageUrl,
  buildPageMeta,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_PATH,
} from '@/lib/seo/metadata';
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

export interface AdminNoIndexMetaOptions {
  description?: string;
  siteUrl?: string;
  pathname?: string;
}

export function adminNoIndexMeta(
  pageTitle: string,
  options?: AdminNoIndexMetaOptions,
) {

  const description =
    options?.description ??
    `Ruang kerja internal ${pageTitle} pada sistem manajemen terpadu PT Galaksi Mitra Gemilang (GMG).`;
  const cleanSiteUrl = options?.siteUrl?.trim().replace(/\/+$/, '');
  const ogUrl =
    cleanSiteUrl && options?.pathname
      ? `${cleanSiteUrl}${options.pathname}`
      : undefined;
  const ogImageUrl =
    buildDefaultOgImageUrl(cleanSiteUrl) ?? DEFAULT_OG_IMAGE_PATH;

  return buildPageMeta({
    title: `${pageTitle} — Panel Admin GMG`,
    description,
    ogUrl,
    ogImageUrl,
    ogImageAlt: DEFAULT_OG_IMAGE_ALT,
    siteName: 'Portal Internal GMG',
    noindex: true,
  });
}

export function sanitizeAdminLoginTarget(rawTarget: string | null | undefined): string | null {
  const clean = (rawTarget ?? '').trim();
  if (!clean) return null;
  if (!clean.startsWith('/admin') || clean.startsWith('//')) return null;
  if (clean === '/admin/login' || clean.startsWith('/admin/login?') || clean.startsWith('/admin/login/')) {
    return null;
  }
  return clean;
}

export function buildAdminLoginRedirectUrl(requestUrl: string): string {
  try {
    const parsed = new URL(requestUrl);
    if (parsed.searchParams.has('bypass')) {
      return '/admin/login';
    }
    const candidate = `${parsed.pathname}${parsed.search}`;
    const safeTarget = sanitizeAdminLoginTarget(candidate);
    if (safeTarget && safeTarget !== '/admin') {
      return `/admin/login?target=${encodeURIComponent(safeTarget)}`;
    }
  } catch {
    // Fallback to bare login route
  }
  return '/admin/login';
}

export function requireAdminLoader(
  request: Request,
  action: AdminPermissionAction,
): VerifiedAdminSession {
  const session = verifyAdminSessionFromRequest(request);
  if (!session) {
    throw redirect(buildAdminLoginRedirectUrl(request.url), {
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
