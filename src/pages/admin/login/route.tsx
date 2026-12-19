import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, redirect, useNavigate } from 'react-router';
import type { Route } from './+types/route';
import { Alert, AuthLayout, BrandLogo, Input } from '@/components';
import { getPublicSiteUrl } from '@/config/env.server';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
} from '@/lib/keamanan/admin-route-guard';
import {
  installAdminFetchAuthBridge,
  storeClientAdminToken,
} from '@/lib/keamanan/admin-session-client';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/lib/keamanan/admin-permissions';
import {
  needsBootstrapAdmin,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';

export function meta({ loaderData }: Route.MetaArgs) {
  return adminNoIndexMeta('Masuk', {
    description:
      'Portal autentikasi aman untuk ruang kerja internal, CRM, keuangan, dan pengelolaan konten PT Galaksi Mitra Gemilang (GMG).',
    siteUrl: loaderData?.siteUrl,
    pathname: '/admin/login',
  });
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const siteUrl = getPublicSiteUrl(request.url);
  const rawTarget = url.searchParams.get('target')?.trim() || '';
  const safeTarget =
    rawTarget.startsWith('/admin') && !rawTarget.startsWith('//')
      ? rawTarget
      : null;

  const session = verifyAdminSessionFromRequest(request);
  if (session) {
    throw redirect(safeTarget ?? '/admin', { headers: adminNoIndexHeaders() });
  }

  return {
    siteUrl,
    needsBootstrap: needsBootstrapAdmin(),
  };
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function AdminLoginPage({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isBootstrap = loaderData.needsBootstrap;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    if (isBootstrap && password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      setErrorMsg(
        `Kata sandi minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const derivedNama =
        email
          .split('@')[0]
          ?.replace(/[._-]+/g, ' ')
          .trim() || 'Super Admin';

      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GMG-Admin-Client',
        },
        body: JSON.stringify(
          isBootstrap
            ? {
                intent: 'bootstrap',
                nama: derivedNama,
                email,
                password,
              }
            : {
                intent: 'login',
                email,
                password,
              },
        ),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        sessionToken?: string;
        redirectTo?: string;
      };

      if (!response.ok || !payload.ok) {
        setErrorMsg(
          payload.message ?? 'Autentikasi gagal. Periksa kembali data Anda.',
        );
        return;
      }

      installAdminFetchAuthBridge();
      storeClientAdminToken(payload.sessionToken);
      navigate(payload.redirectTo ?? '/admin', { replace: true });
    } catch {
      setErrorMsg('Koneksi ke server autentikasi gagal. Coba beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout layoutMode="split" showBackLink={false}>
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
        <section
          aria-label="Informasi Portal Internal PT Galaksi Mitra Gemilang"
          className="lg:col-span-7"
        >
          <div className="flex items-center gap-3.5">
            <BrandLogo size="xl" decorative />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-[var(--warna-teks-utama)] sm:text-xl">
                PT Galaksi Mitra Gemilang
              </p>
              <p className="text-xs text-[var(--warna-teks-muted)]">
                Portal Internal & Manajemen Operasional
              </p>
            </div>
          </div>

          <h1 className="mt-6 max-w-[19ch] text-2xl leading-[1.18] font-semibold tracking-[-0.025em] text-[var(--warna-teks-utama)] text-balance sm:text-3xl lg:mt-8 lg:text-[2.45rem]">
            Satu ruang kerja terpadu untuk tim & operasional GMG.
          </h1>

          <p className="mt-3.5 max-w-[50ch] text-sm leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-[15px]">
            Kelola database klien dan mitra prinsipal, riwayat penawaran proyek,
            hingga laporan arus kas perusahaan dalam satu sistem internal yang
            terstruktur.
          </p>
        </section>

        <section
          aria-labelledby="judul-login-admin"
          className="mx-auto w-full max-w-[440px] rounded-xl border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-elevated)] sm:p-8 lg:col-span-5 lg:ml-auto lg:mr-0"
        >
          <h2
            id="judul-login-admin"
            className="text-center text-xl font-semibold tracking-tight text-[var(--warna-teks-utama)]"
          >
            Masuk
          </h2>

          {errorMsg && (
            <Alert
              variant="error"
              className="mt-5"
              onDismiss={() => setErrorMsg(null)}
            >
              {errorMsg}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />

            <Input
              label="Kata Sandi"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  aria-pressed={showPassword}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-[var(--warna-teks-muted)] transition-colors hover:text-[var(--warna-teks-utama)] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-md border border-[#d6dce2] bg-white px-5 py-2.5 text-sm font-semibold text-[#181c20] transition-colors hover:bg-[#f3f5f7] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#37404c] dark:bg-[#131518] dark:text-[#f1f3f5] dark:hover:bg-[#21262d] cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleIcon className="h-4 w-4 shrink-0" />
              )}
              <span>Masuk</span>
            </button>

            <div className="pt-1 text-center">
              <Link
                to="/"
                className="inline-flex min-h-9 items-center justify-center text-sm font-medium text-[var(--warna-teks-sekunder)] transition-colors hover:text-[var(--warna-teks-utama)]"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </form>
        </section>
      </div>
    </AuthLayout>
  );
}
