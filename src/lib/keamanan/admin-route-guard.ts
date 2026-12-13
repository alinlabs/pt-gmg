import { isbot } from 'isbot';
import { redirect } from 'react-router';
import {
  buildBypassMeta,
  buildDefaultOgImageUrl,
  buildPageMeta,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_PATH,
} from '@/lib/seo/metadata';
import {
  assertAdminPermission,
  createSessionForUser,
  ensureBypassAdminSessionUser,
  isAdminBypassAllowed,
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
  isBypass?: boolean;
}

export function adminNoIndexMeta(
  pageTitle: string,
  options?: AdminNoIndexMetaOptions,
) {
  if (options?.isBypass) {
    return buildBypassMeta({
      siteUrl: options.siteUrl,
      targetPath: options.pathname,
    });
  }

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

export function isBypassLinkPreviewBot(request: Request): boolean {
  const userAgent = request.headers.get('user-agent')?.trim();
  if (!userAgent) {
    return false;
  }
  if (/HeadlessChrome|Playwright|Puppeteer/i.test(userAgent)) {
    return false;
  }
  return isbot(userAgent);
}

function buildCleanBypassTarget(request: Request): string {
  const url = new URL(request.url);
  url.searchParams.delete('bypass');
  const query = url.searchParams.toString();
  return `${url.pathname}${query ? `?${query}` : ''}`;
}

export function tryIssueBypassSessionRedirect(
  request: Request,
): Response | null {
  try {
    if (isBypassLinkPreviewBot(request)) {
      return null;
    }
    const url = new URL(request.url);
    if (url.searchParams.get('bypass') !== 'true') {
      return null;
    }
    const bypassRes = ensureBypassAdminSessionUser();
    if (!bypassRes.ok) {
      return null;
    }
    const { signedCookieHeader } = createSessionForUser(bypassRes.user, request);
    return redirect(buildCleanBypassTarget(request), {
      headers: adminNoIndexHeaders({
        'Set-Cookie': signedCookieHeader,
      }),
    });
  } catch {
    return null;
  }
}

export function requireAdminLoader(
  request: Request,
  action: AdminPermissionAction,
): VerifiedAdminSession {
  const url = new URL(request.url);

  if (
    url.searchParams.get('bypass') === 'true' &&
    isBypassLinkPreviewBot(request) &&
    isAdminBypassAllowed()
  ) {
    const encodedTarget = encodeURIComponent(url.pathname);
    throw redirect(`/admin/login?bypass=true&target=${encodedTarget}`, {
      headers: adminNoIndexHeaders(),
    });
  }

  const session = verifyAdminSessionFromRequest(request);
  if (!session) {
    const bypassRedirect = tryIssueBypassSessionRedirect(request);
    if (bypassRedirect) {
      throw bypassRedirect;
    }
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
