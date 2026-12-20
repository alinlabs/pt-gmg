export interface AdminHostEvaluation {
  isAdminHost: boolean;
  rewrittenUrl?: string;
  blockReasonStatus?: 404;
}

export function getConfiguredAdminHostname(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env?.ADMIN_SITE_URL?.trim()
      : undefined;
  if (!raw) return 'admin.pt-gmg.com';
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

export function isStrictAdminHostMode(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.env?.NODE_ENV === 'production' &&
    process.env?.REQUIRE_ADMIN_HOST_IN_PROD === 'true'
  );
}

/**
 * Mengatur host-aware routing untuk subdomain admin.pt-gmg.com dan proteksi jalur /admin.
 */
export function evaluateAdminHostRequest(params: {
  hostname: string;
  pathname: string;
  search?: string;
  adminHostname?: string;
  strictHostEnforced?: boolean;
}): AdminHostEvaluation {
  const hostname = params.hostname.split(':')[0]?.toLowerCase() ?? '';
  const adminHost = (
    params.adminHostname ?? getConfiguredAdminHostname()
  ).toLowerCase();
  const isAdminHost = Boolean(adminHost && hostname === adminHost);
  const strict = params.strictHostEnforced ?? isStrictAdminHostMode();
  const search = params.search ?? '';

  if (isAdminHost) {
    if (params.pathname === '/' || params.pathname === '') {
      return { isAdminHost: true, rewrittenUrl: `/admin${search}` };
    }
    if (
      !params.pathname.startsWith('/admin') &&
      !params.pathname.startsWith('/api/') &&
      !params.pathname.startsWith('/assets/') &&
      !params.pathname.startsWith('/build/') &&
      !params.pathname.startsWith('/gambar/') &&
      !params.pathname.startsWith('/_root') &&
      !params.pathname.startsWith('/__manifest') &&
      params.pathname !== '/favicon.ico'
    ) {
      return {
        isAdminHost: true,
        rewrittenUrl: `/admin${params.pathname}${search}`,
      };
    }
    return { isAdminHost: true };
  }

  if (strict && params.pathname.startsWith('/admin')) {
    return { isAdminHost: false, blockReasonStatus: 404 };
  }

  return { isAdminHost: false };
}
