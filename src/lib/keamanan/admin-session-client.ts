const CLIENT_SESSION_STORAGE_KEY = 'gmg_admin_session_token';
const CLIENT_SESSION_TOKEN_HEADER = 'x-gmg-admin-token';

declare global {
  interface Window {
    __gmgAdminFetchPatched?: boolean;
  }
}

export function storeClientAdminToken(token: string | undefined | null): void {
  if (typeof window === 'undefined' || !token) return;
  try {
    window.sessionStorage.setItem(CLIENT_SESSION_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / restricted iframe storage errors cleanly
  }
}

export function getClientAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(CLIENT_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearClientAdminToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CLIENT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function isSameOriginAdminRequestUrl(input: RequestInfo | URL): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin !== window.location.origin) return false;
    return (
      parsed.pathname === '/admin' ||
      parsed.pathname.startsWith('/admin/') ||
      parsed.pathname.startsWith('/admin.') ||
      parsed.pathname.startsWith('/api/admin/')
    );
  } catch {
    return false;
  }
}

function buildAuthenticatedRequestArgs(
  input: RequestInfo | URL,
  init?: RequestInit,
): [RequestInfo | URL, RequestInit | undefined] {
  const token = getClientAdminToken();
  if (!token || !isSameOriginAdminRequestUrl(input)) {
    return [input, init];
  }

  const mergedHeaders = new Headers(
    input instanceof Request ? input.headers : undefined,
  );
  if (init?.headers) {
    new Headers(init.headers).forEach((value, key) => {
      mergedHeaders.set(key, value);
    });
  }
  if (!mergedHeaders.has(CLIENT_SESSION_TOKEN_HEADER)) {
    mergedHeaders.set(CLIENT_SESSION_TOKEN_HEADER, token);
  }

  if (input instanceof Request) {
    const nextRequest = new Request(input, { headers: mergedHeaders });
    if (init && 'headers' in init) {
      const { headers: _omitted, ...restInit } = init;
      return [nextRequest, Object.keys(restInit).length > 0 ? restInit : undefined];
    }
    return [nextRequest, init];
  }
  return [
    input,
    {
      ...init,
      headers: mergedHeaders,
    },
  ];
}

export function adminFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const [nextInput, nextInit] = buildAuthenticatedRequestArgs(input, init);
  return window.fetch(nextInput, nextInit);
}

export function installAdminFetchAuthBridge(): void {
  if (typeof window === 'undefined') return;
  if (window.__gmgAdminFetchPatched) return;

  try {
    if (typeof window.fetch !== 'function') {
      window.__gmgAdminFetchPatched = true;
      return;
    }

    const originalFetch = window.fetch.bind(window);
    const wrappedFetch = function gmgAdminAuthFetch(
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      const [nextInput, nextInit] = buildAuthenticatedRequestArgs(input, init);
      return originalFetch(nextInput, nextInit);
    };

    const ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (ownDesc && !ownDesc.configurable) {
      if (ownDesc.writable) {
        window.fetch = wrappedFetch;
      }
      window.__gmgAdminFetchPatched = true;
      return;
    }

    Object.defineProperty(window, 'fetch', {
      value: wrappedFetch,
      configurable: true,
      writable: true,
      enumerable: ownDesc ? ownDesc.enumerable : true,
    });
    window.__gmgAdminFetchPatched = true;
  } catch {
    // Environments with locked getter-only window.fetch still retain session cookies
    window.__gmgAdminFetchPatched = true;
  }
}

export interface SyncAdminSessionResult {
  ok: boolean;
  status: number;
}

export async function syncClientAdminSession(): Promise<SyncAdminSessionResult> {
  if (typeof window === 'undefined') return { ok: false, status: 0 };
  try {
    const res = await adminFetch('/api/admin/session', {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'GMG-Admin-Client',
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const data = (await res.json()) as { ok?: boolean; token?: string };
    if (data.ok && typeof data.token === 'string' && data.token) {
      storeClientAdminToken(data.token);
      return { ok: true, status: res.status };
    }
    return { ok: false, status: res.status };
  } catch {
    // Network error / offline: never clear active token or force logout
    return { ok: false, status: 0 };
  }
}

if (typeof window !== 'undefined') {
  installAdminFetchAuthBridge();
}

export { buildAuthenticatedRequestArgs };
