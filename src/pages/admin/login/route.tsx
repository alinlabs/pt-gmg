import { useState, type FormEvent } from 'react';
import { redirect, useNavigate } from 'react-router';
import { Lock, ShieldCheck } from 'lucide-react';
import type { Route } from './+types/route';
import { ThemeToggle } from '@/components/shared/theme-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
} from '@/lib/keamanan/admin-route-guard';
import {
  MIN_ADMIN_PASSWORD_LENGTH,
  needsBootstrapAdmin,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';

export function meta() {
  return adminNoIndexMeta('Masuk Panel Admin');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = verifyAdminSessionFromRequest(request);
  if (session) {
    throw redirect('/admin', { headers: adminNoIndexHeaders() });
  }

  const requiresBootstrapToken = Boolean(
    typeof process !== 'undefined' && process.env?.ADMIN_BOOTSTRAP_TOKEN?.trim(),
  );

  return {
    needsBootstrap: needsBootstrapAdmin(),
    requiresBootstrapToken,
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isBootstrap = loaderData.needsBootstrap;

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
        redirectTo?: string;
      };

      if (!response.ok || !payload.ok) {
        setErrorMsg(
          payload.message ?? 'Autentikasi gagal. Periksa kembali data Anda.',
        );
        return;
      }

      navigate(payload.redirectTo ?? '/admin', { replace: true });
    } catch {
      setErrorMsg('Koneksi ke server autentikasi gagal. Coba beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--warna-latar)] text-[var(--warna-teks-utama)]">
      <header className="flex items-center justify-between border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-4 py-3 sm:px-8">
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className="h-5 w-5 text-[var(--warna-aksen-emas)]"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold">
            PT Galaksi Mitra Gemilang — Panel Admin
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <section
          aria-labelledby="judul-login-admin"
          className="w-full max-w-md rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-elevated)] sm:p-8"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-permukaan-sekunder)]">
              <Lock
                className="h-5 w-5 text-[var(--warna-aksen-emas)]"
                aria-hidden="true"
              />
            </div>
            <div>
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
          </div>

          {isBootstrap && (
            <div className="mt-4 rounded-md border border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-permukaan-sekunder)] p-3 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
              Belum ada akun Super Admin aktif. Buat akun Super Admin pertama
              Anda di bawah ini. Tidak ada pendaftaran publik yang dibuka setelah
              langkah ini selesai.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] p-3 text-sm text-[var(--warna-error)]"
            >
              {errorMsg}
            </div>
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
      </main>
    </div>
  );
}
