import { useState, type FormEvent } from 'react';
import { redirect, useNavigate } from 'react-router';
import type { Route } from './+types/route';
import { Alert, AuthLayout, Button, Input } from '@/components';
import { getPublicSiteUrl } from '@/config/env.server';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  isBypassLinkPreviewBot,
  tryIssueBypassSessionRedirect,
} from '@/lib/keamanan/admin-route-guard';
import { buildBypassMeta } from '@/lib/seo/metadata';
import {
  installAdminFetchAuthBridge,
  storeClientAdminToken,
} from '@/lib/keamanan/admin-session-client';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/lib/keamanan/admin-permissions';
import {
  isAdminBypassAllowed,
  needsBootstrapAdmin,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';

export function meta({ loaderData, location }: Route.MetaArgs) {
  const params =
    typeof location?.search === 'string'
      ? new URLSearchParams(location.search)
      : null;
  const searchBypass = params?.get('bypass') === 'true';
  const searchTarget = params?.get('target');
  const isBypass = loaderData !== undefined ? loaderData.isBypass : searchBypass;

  if (isBypass) {
    return buildBypassMeta({
      siteUrl: loaderData?.siteUrl,
      targetPath: loaderData?.bypassTarget ?? searchTarget,
    });
  }

  return adminNoIndexMeta('Masuk Portal', {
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
  const requestedBypass = url.searchParams.get('bypass') === 'true';
  const rawTarget = url.searchParams.get('target')?.trim() || '';
  const safeTarget =
    rawTarget.startsWith('/admin') && !rawTarget.startsWith('//')
      ? rawTarget
      : null;
  const isBot = isBypassLinkPreviewBot(request);

  if (!isBot) {
    const session = verifyAdminSessionFromRequest(request);
    if (session) {
      throw redirect(safeTarget ?? '/admin', { headers: adminNoIndexHeaders() });
    }

    const bypassRes = tryIssueBypassSessionRedirect(request);
    if (bypassRes) {
      throw redirect(safeTarget ?? '/admin', {
        headers: bypassRes.headers,
      });
    }
  }

  const requiresBootstrapToken = Boolean(
    typeof process !== 'undefined' && process.env?.ADMIN_BOOTSTRAP_TOKEN?.trim(),
  );

  const isDevMode =
    typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production';

  const bypassAllowed = requestedBypass && isAdminBypassAllowed();

  return {
    siteUrl,
    isBypass: bypassAllowed,
    bypassTarget: safeTarget,
    needsBootstrap: needsBootstrapAdmin(),
    requiresBootstrapToken,
    isDevMode,
  };
}

export default function AdminLoginPage({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [devSubmitting, setDevSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isBootstrap = loaderData.needsBootstrap;

  async function handleDevQuickEnter() {
    setErrorMsg(null);
    setDevSubmitting(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GMG-Admin-Client',
        },
        body: JSON.stringify({ intent: 'dev_enter' }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        sessionToken?: string;
        redirectTo?: string;
      };
      if (!response.ok || !payload.ok) {
        setErrorMsg(payload.message ?? 'Gagal masuk melalui mode development.');
        return;
      }
      installAdminFetchAuthBridge();
      storeClientAdminToken(payload.sessionToken);
      navigate(payload.redirectTo ?? '/admin', { replace: true });
    } catch {
      setErrorMsg('Koneksi ke server gagal. Coba beberapa saat lagi.');
    } finally {
      setDevSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    if (isBootstrap) {
      if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
        setErrorMsg(
          `Kata sandi minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
        );
        return;
      }
      if (password !== konfirmasiPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak sama.');
        return;
      }
    }

    setSubmitting(true);
    try {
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
                nama,
                email,
                password,
                bootstrapToken: bootstrapToken || undefined,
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
    <AuthLayout>
      <section
        aria-labelledby="judul-login-admin"
        className="w-full rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-elevated)] sm:p-8"
      >
          <div className="space-y-1">
            <h1
              id="judul-login-admin"
              className="text-xl font-semibold text-[var(--warna-teks-utama)]"
            >
              {isBootstrap
                ? 'Aktivasi Super Admin Pertama'
                : 'Masuk Panel Admin GMG'}
            </h1>
            <p className="text-xs text-[var(--warna-teks-muted)]">
              {isBootstrap
                ? 'Pengaturan kredensial pertama kali — otomatis terkunci setelah selesai.'
                : 'Area operasional internal khusus akun yang diotorisasi.'}
            </p>
          </div>

          {loaderData.isDevMode && (
            <div className="mt-5 rounded-md border border-[var(--warna-aksen-emas)]/50 bg-[var(--warna-permukaan-sekunder)] p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--warna-aksen-emas)]">
                  Akses Cepat Mode Development
                </p>
                <p className="text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  Lingkungan pengembangan aktif. Anda dapat langsung masuk ke portal tim internal tanpa mengisi formulir login di bawah.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                isLoading={devSubmitting}
                onClick={handleDevQuickEnter}
                data-testid="dev-quick-login"
                className="w-full"
              >
                Masuk Langsung ke Portal Admin (Mode Dev)
              </Button>
            </div>
          )}

          {isBootstrap && (
            <div className="mt-4 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
              Atau buat akun Super Admin manual di bawah ini (otomatis terkunci pada mode produksi).
            </div>
          )}

          {errorMsg && (
            <Alert variant="error" className="mt-4">
              {errorMsg}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isBootstrap && (
              <Input
                label="Nama Lengkap Super Admin"
                name="nama"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                required
                autoComplete="name"
                placeholder="Nama lengkap pengelola utama"
              />
            )}

            <Input
              label="Email Perusahaan"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              placeholder="admin@pt-gmg.com"
            />

            <Input
              label="Kata Sandi"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={isBootstrap ? 'new-password' : 'current-password'}
              hint={
                isBootstrap
                  ? `Minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter kombinasi huruf & angka.`
                  : undefined
              }
            />

            {isBootstrap && (
              <Input
                label="Konfirmasi Kata Sandi"
                name="konfirmasiPassword"
                type="password"
                value={konfirmasiPassword}
                onChange={(e) => setKonfirmasiPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
            )}

            {isBootstrap && loaderData.requiresBootstrapToken && (
              <Input
                label="Token Aktivasi Awal"
                name="bootstrapToken"
                type="password"
                value={bootstrapToken}
                onChange={(e) => setBootstrapToken(e.target.value)}
                required
                hint="Sesuai nilai ADMIN_BOOTSTRAP_TOKEN pada environment server."
              />
            )}

            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              className="w-full"
            >
              {isBootstrap ? 'Aktifkan Super Admin' : 'Masuk ke Panel Admin'}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--warna-teks-muted)]">
            Penambahan akun pengelola baru hanya dilakukan oleh Super Admin setelah
            autentikasi.
          </p>
        </section>
    </AuthLayout>
  );
}
