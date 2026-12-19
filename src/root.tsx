import { useEffect, type ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteError,
  useRouteLoaderData,
  type LoaderFunctionArgs,
} from 'react-router';
import {
  AppUpdateGuard,
  BRAND_LOGO_ASSETS,
  buttonVariants,
  Container,
  readThemeCookie,
  RouteSessionGuard,
  RouteTransitionLoader,
  ThemeInitScript,
  ThemeProvider,
  ToastProvider,
  type ResolvedTheme,
} from '@/components';
import { installAdminFetchAuthBridge } from '@/lib/keamanan/admin-session-client';
import { logDiagError } from '@/lib/utilitas/dev-logger';
import {
  formatRouteErrorDisplay,
  resolveErrorRecoveryTarget,
} from '@/lib/utilitas/error-boundary';
import { installSilentSelectOnFocus } from '@/lib/utilitas/silent-select';
import '@/styles/global.css';

export function links() {
  return [
    { rel: 'icon', type: 'image/x-icon', href: BRAND_LOGO_ASSETS.favicon },
    { rel: 'shortcut icon', href: BRAND_LOGO_ASSETS.favicon },
  ];
}

export async function loader({ request }: LoaderFunctionArgs) {
  const initialTheme: ResolvedTheme =
    readThemeCookie(request.headers.get('cookie')) ?? 'dark';
  return { initialTheme };
}

export function shouldRevalidate() {
  return false;
}

export function Layout({ children }: { children: ReactNode }) {
  const rootData = useRouteLoaderData<typeof loader>('root');
  const initialTheme: ResolvedTheme = rootData?.initialTheme ?? 'dark';

  return (
    <html
      lang="id"
      className={initialTheme}
      style={{ colorScheme: initialTheme }}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ThemeInitScript />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const rootData = useRouteLoaderData<typeof loader>('root');
  const initialTheme: ResolvedTheme = rootData?.initialTheme ?? 'dark';

  useEffect(() => {
    installAdminFetchAuthBridge();
    const onWindowError = (event: ErrorEvent) => {
      logDiagError({
        scope: 'runtime',
        event: 'uncaught_error',
        message: event.message || 'Uncaught window error',
        meta: {
          filename: event.filename || undefined,
          lineno: event.lineno || undefined,
          colno: event.colno || undefined,
          error: event.error instanceof Error ? event.error : undefined,
        },
      });
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      logDiagError({
        scope: 'runtime',
        event: 'unhandled_rejection',
        message:
          reason instanceof Error
            ? reason.message
            : typeof reason === 'string'
              ? reason
              : 'Unhandled promise rejection',
        meta: {
          reason: reason instanceof Error ? reason : String(reason),
        },
      });
    };
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    const cleanupSilentSelect = installSilentSelectOnFocus(document);
    return () => {
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      cleanupSilentSelect();
    };
  }, []);

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <ToastProvider>
        <RouteSessionGuard />
        <Outlet />
        <RouteTransitionLoader scope="fullscreen" />
        <AppUpdateGuard />
      </ToastProvider>
    </ThemeProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const location = useLocation();
  const rootData = useRouteLoaderData<typeof loader>('root');
  const initialTheme: ResolvedTheme = rootData?.initialTheme ?? 'dark';

  const isRouteErr = isRouteErrorResponse(error);
  const formatted = formatRouteErrorDisplay({
    isRouteError: isRouteErr,
    status: isRouteErr ? error.status : undefined,
    statusText: isRouteErr ? error.statusText : undefined,
    data: isRouteErr ? error.data : undefined,
  });
  const recovery = resolveErrorRecoveryTarget(location.pathname);

  useEffect(() => {
    logDiagError({
      scope: 'route-error-boundary',
      event: isRouteErr ? `route_http_${error.status}` : 'route_render_crash',
      url: `${location.pathname}${location.search}`,
      status: formatted.status ?? undefined,
      message: formatted.title,
      meta: {
        detail: formatted.detail,
        rawError: error instanceof Error ? error : undefined,
      },
    });
  }, [error, formatted.detail, formatted.status, formatted.title, isRouteErr, location.pathname, location.search]);

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <title>{`${formatted.title} — PT Galaksi Mitra Gemilang (GMG)`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <main className="flex min-h-screen items-center bg-[var(--warna-latar)] py-16 text-[var(--warna-teks-utama)]">
        <Container narrow>
          <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-8">
            <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
              PT Galaksi Mitra Gemilang (GMG)
            </p>
            <h1 className="mt-2 text-2xl font-semibold">{formatted.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
              {formatted.detail}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {formatted.status === 401 && (
                <a
                  href="/admin?auth=login"
                  className={buttonVariants({ variant: 'primary' })}
                >
                  Masuk ke Panel Admin
                </a>
              )}
              {formatted.status !== 401 && recovery && (
                <a
                  href={recovery.href}
                  className={buttonVariants({ variant: 'primary' })}
                >
                  {recovery.label}
                </a>
              )}
              {formatted.isGatewayError && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className={buttonVariants({
                    variant: recovery ? 'outline' : 'primary',
                  })}
                >
                  Muat Ulang Halaman
                </button>
              )}
              {(!recovery || formatted.status === 401) && (
                <a
                  href="/"
                  className={buttonVariants({
                    variant:
                      formatted.status === 401 || formatted.isGatewayError
                        ? 'outline'
                        : 'primary',
                  })}
                >
                  Kembali ke Beranda
                </a>
              )}
            </div>
          </div>
        </Container>
      </main>
    </ThemeProvider>
  );
}
