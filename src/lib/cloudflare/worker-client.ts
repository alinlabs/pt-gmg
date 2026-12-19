export interface WorkerHealthStatus {
  ok: boolean;
  databaseSiap: boolean;
  imagekitSiap: boolean;
  gdriveSiap: boolean;
}

const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

let cachedHealth: { url: string; expiresAt: number; status: WorkerHealthStatus } | null =
  null;

export function validateCloudflareWorkerUrl(
  rawUrl: string | undefined | null,
): string | null {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();
    const isLocalDev = LOCAL_DEV_HOSTS.has(hostname);
    if (parsed.protocol !== 'https:' && !(isLocalDev && parsed.protocol === 'http:')) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export const DEFAULT_CLOUDFLARE_WORKER_URL =
  'https://web.pt-gmg-id.workers.dev';

export function getCloudflareWorkerUrl(): string | null {
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_CLOUDFLARE_WORKER_URL as string | undefined)
      : undefined;
  const serverEnv =
    typeof process !== 'undefined' && process.env
      ? process.env.CLOUDFLARE_WORKER_URL || process.env.VITE_CLOUDFLARE_WORKER_URL
      : undefined;

  return validateCloudflareWorkerUrl(
    serverEnv || viteEnv || DEFAULT_CLOUDFLARE_WORKER_URL,
  );
}

export function isCloudflareWorkerConfigured(): boolean {
  return Boolean(getCloudflareWorkerUrl());
}

export function buildWorkerEndpointUrl(
  endpointPath: string,
  baseUrl?: string | null,
): string | null {
  const resolvedBase = validateCloudflareWorkerUrl(
    baseUrl ?? getCloudflareWorkerUrl(),
  );
  if (!resolvedBase) return null;
  const cleanPath = endpointPath.startsWith('/')
    ? endpointPath
    : `/${endpointPath}`;
  return `${resolvedBase}${cleanPath}`;
}

function extractCookieSessionToken(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    if (key !== 'gmg_admin_session') continue;
    const val = part.slice(eq + 1).trim();
    if (!val) return null;
    try {
      return decodeURIComponent(val);
    } catch {
      return val;
    }
  }
  return null;
}

export function buildForwardedWorkerAuthHeaders(
  request: Request,
  extra?: Record<string, string>,
): Headers {
  const headers = new Headers(extra);
  const authHeader = request.headers.get('Authorization');
  const adminToken =
    request.headers.get('x-gmg-admin-token')?.trim() ||
    extractCookieSessionToken(request.headers.get('cookie'));
  if (authHeader) {
    headers.set('Authorization', authHeader);
  } else if (adminToken) {
    headers.set('Authorization', `Bearer ${adminToken}`);
    headers.set('X-GMG-Admin-Token', adminToken);
  }
  return headers;
}

export async function fetchWorkerHealthStatus(
  options?: { forceRefresh?: boolean; timeoutMs?: number },
): Promise<WorkerHealthStatus | null> {
  const baseUrl = getCloudflareWorkerUrl();
  if (!baseUrl) return null;

  const now = Date.now();
  if (
    !options?.forceRefresh &&
    cachedHealth &&
    cachedHealth.url === baseUrl &&
    cachedHealth.expiresAt > now
  ) {
    return cachedHealth.status;
  }

  const endpoint = buildWorkerEndpointUrl('/api/kesehatan', baseUrl);
  if (!endpoint) return null;

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? 2500,
  );

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return cachedHealth?.url === baseUrl ? cachedHealth.status : null;
    }
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      database_siap?: boolean;
      imagekit_siap?: boolean;
      gdrive_siap?: boolean;
    } | null;
    if (!data?.ok) {
      return cachedHealth?.url === baseUrl ? cachedHealth.status : null;
    }

    const status: WorkerHealthStatus = {
      ok: true,
      databaseSiap: Boolean(data.database_siap),
      imagekitSiap: Boolean(data.imagekit_siap),
      gdriveSiap: Boolean(data.gdrive_siap),
    };
    cachedHealth = {
      url: baseUrl,
      expiresAt: now + 30_000,
      status,
    };
    return status;
  } catch {
    return cachedHealth?.url === baseUrl ? cachedHealth.status : null;
  } finally {
    clearTimeout(timeout);
  }
}
