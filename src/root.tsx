import type { ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
} from 'react-router';
import { ToastProvider } from '@/components/feedback/toast';
import {
  ThemeInitScript,
  ThemeProvider,
} from '@/components/shared/theme-provider';
import { buttonVariants } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import '@/styles/global.css';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className="dark"
      style={{ colorScheme: 'dark' }}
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
  return (
    <ThemeProvider>
      <ToastProvider>
        <Outlet />
      </ToastProvider>
    </ThemeProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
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
    <ThemeProvider>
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
