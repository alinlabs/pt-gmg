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

export const ADMIN_LOGIN_URL = '/admin?auth=login';

const INTERNAL_ROUTER_QUERY_PARAMS = new Set([
  '_routes',
  '_data',
  'bypass',
  'auth',
  'target',
]);

export function stripInternalRouteArtifacts(
  pathname: string,
  searchParams: URLSearchParams,
): { pathname: string; search: string } {
  let cleanPath = pathname.trim();
  // Buang akhiran internal single-fetch React Router (.data)
  if (cleanPath.endsWith('/index.data')) {
    cleanPath = cleanPath.slice(0, -'/index.data'.length) || '/';
  } else if (cleanPath.endsWith('.data')) {
    cleanPath = cleanPath.slice(0, -'.data'.length) || '/';
  }
  // Hapus trailing slash pada sub-rute admin agar URL selalu rapi
  if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
    cleanPath = cleanPath.replace(/\/+$/, '');
  }

  const cleanParams = new URLSearchParams();
  for (const [key, value] of searchParams.entries()) {
    if (INTERNAL_ROUTER_QUERY_PARAMS.has(key)) continue;
    if (key === 'index' && value === '') continue;
    cleanParams.append(key, value);
  }
  const qs = cleanParams.toString();
  return {
    pathname: cleanPath,
    search: qs ? `?${qs}` : '',
  };
}

export function sanitizeAdminLoginTarget(rawTarget: string | null | undefined): string | null {
  const clean = (rawTarget ?? '').trim();
  if (!clean) return null;
  if (!clean.startsWith('/admin') || clean.startsWith('//')) return null;
  if (clean === '/admin/login' || clean.startsWith('/admin/login?') || clean.startsWith('/admin/login/')) {
    return null;
  }
  try {
    const parsed = new URL(clean, 'http://internal.local');
    if (
      parsed.pathname === '/admin' &&
      parsed.searchParams.get('auth') === 'login'
    ) {
      return null;
    }
    const normalized = stripInternalRouteArtifacts(
      parsed.pathname,
      parsed.searchParams,
    );
    if (
      normalized.pathname !== '/admin' &&
      !normalized.pathname.startsWith('/admin/')
    ) {
      return null;
    }
    if (
      normalized.pathname === '/admin/login' ||
      normalized.pathname.startsWith('/admin/login/')
    ) {
      return null;
    }
    // Tolak path dengan ekstensi berkas internal seperti .json/.xml/.js
    if (/\.[a-z0-9]{1,8}$/i.test(normalized.pathname)) {
      return null;
    }
    return `${normalized.pathname}${normalized.search}`;
  } catch {
    return null;
  }
}

export function buildAdminLoginRedirectUrl(_requestUrl: string): string {
  return ADMIN_LOGIN_URL;
}

export interface AdminBackTarget {
  href: string;
  label: string;
}

export function resolveAdminBackTarget(params: {
  state: unknown;
  fallbackHref: string;
  fallbackLabel: string;
  allowedPrefix: string;
}): AdminBackTarget {
  const fallback: AdminBackTarget = {
    href: params.fallbackHref,
    label: params.fallbackLabel,
  };
  if (!params.state || typeof params.state !== 'object') return fallback;
  const candidate = params.state as { backTo?: unknown; backLabel?: unknown };
  if (typeof candidate.backTo !== 'string') return fallback;
  const raw = candidate.backTo.trim();
  if (!raw.startsWith('/admin') || raw.startsWith('//')) return fallback;
  const safeHref = sanitizeAdminLoginTarget(raw);
  if (!safeHref) return fallback;
  if (
    safeHref !== params.allowedPrefix &&
    !safeHref.startsWith(`${params.allowedPrefix}/`) &&
    !safeHref.startsWith(`${params.allowedPrefix}?`)
  ) {
    return fallback;
  }
  const label =
    typeof candidate.backLabel === 'string' && candidate.backLabel.trim()
      ? candidate.backLabel.trim()
      : params.fallbackLabel;
  return { href: safeHref, label };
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
