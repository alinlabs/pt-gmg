import { useEffect, type ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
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
  ThemeInitScript,
  ThemeProvider,
  ToastProvider,
  type ResolvedTheme,
} from '@/components';
import { installAdminFetchAuthBridge } from '@/lib/keamanan/admin-session-client';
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
    return installSilentSelectOnFocus(document);
  }, []);

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <ToastProvider>
        <Outlet />
        <AppUpdateGuard />
      </ToastProvider>
    </ThemeProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const rootData = useRouteLoaderData<typeof loader>('root');
  const initialTheme: ResolvedTheme = rootData?.initialTheme ?? 'dark';

  let title = 'Terjadi gangguan sistem';
  let detail =
    'Halaman tidak dapat dimuat saat ini. Silakan muat ulang atau kembali ke beranda.';

  if (isRouteErrorResponse(error)) {
    const dataText =
      typeof error.data === 'string'
        ? error.data
        : typeof error.data === 'object' &&
            error.data !== null &&
            'message' in error.data &&
            typeof (error.data as { message?: unknown }).message === 'string'
          ? (error.data as { message: string }).message
          : '';
    title =
      error.status === 404
        ? 'Halaman tidak ditemukan'
        : error.status === 403
          ? 'Akses Ditolak (403)'
          : `Kesalahan ${error.status}`;
    detail =
      error.status === 404
        ? 'Alamat yang Anda tuju tidak tersedia atau telah dipindahkan.'
        : dataText || error.statusText || detail;
  }

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <title>{`${title} — PT Galaksi Mitra Gemilang (GMG)`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <main className="flex min-h-screen items-center bg-[var(--warna-latar)] py-16 text-[var(--warna-teks-utama)]">
        <Container narrow>
          <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-8">
            <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
              PT Galaksi Mitra Gemilang (GMG)
            </p>
            <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
              {detail}
            </p>
            <div className="mt-6">
              <a href="/" className={buttonVariants({ variant: 'primary' })}>
                Kembali ke Beranda
              </a>
            </div>
          </div>
        </Container>
      </main>
    </ThemeProvider>
  );
}
