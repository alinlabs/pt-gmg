import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import type { PengaturanSitus } from '@/types/domain';

export interface SectionHeroProps {
  situs: PengaturanSitus;
}

export function SectionHero({ situs }: SectionHeroProps) {
  return (
    <section
      aria-labelledby="hero-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="tabular-nums text-xs font-semibold tracking-wide text-[var(--warna-aksen-emas)]">
              {situs.namaResmi} · Berdiri {situs.tahunBerdiri} ·{' '}
              {situs.kotaBerdiri}
            </p>
            <h1
              id="hero-judul"
              className="mt-4 max-w-[24ch] text-[clamp(2rem,3.9vw,3.125rem)] font-semibold leading-[1.14] text-[var(--warna-teks-utama)]"
            >
              Menghubungkan Kebutuhan Bisnis dengan Sumber Daya, Teknologi, dan
              Solusi Produk
            </h1>
            <p className="mt-5 max-w-[62ch] text-base leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-lg">
              PT Galaksi Mitra Gemilang (GMG) adalah mitra pengadaan dan solusi
              bisnis di Indonesia yang menyediakan layanan Sales &amp; Marketing
              terpadu (Direct Sales, pengelolaan media sosial, dan iklan
              digital), pengembangan perangkat lunak serta otomasi AI, hingga
              fasilitasi kerja sama OEM, White Label, dan pendampingan proses
              TKDN.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/hubungi-kami"
                className={buttonVariants({
                  variant: 'primary',
                  size: 'md',
                  className: 'group',
                })}
              >
                Konsultasikan Kebutuhan
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <a
                href="#layanan"
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                Jelajahi Layanan
              </a>
            </div>
          </div>

          <aside
            aria-label="Ringkasan posisi perusahaan"
            className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-halus)] lg:col-span-5"
          >
            <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
              Profil Singkat {situs.namaSingkat}
            </p>
            <dl className="mt-4 divide-y divide-[var(--warna-border)]">
              <div className="py-3 first:pt-0">
                <dt className="text-xs text-[var(--warna-teks-muted)]">
                  Entitas &amp; Tahun Berdiri
                </dt>
                <dd className="tabular-nums mt-1 text-sm font-semibold text-[var(--warna-teks-utama)]">
                  {situs.namaResmi} · Sejak {situs.tahunBerdiri}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[var(--warna-teks-muted)]">
                  Basis Awal &amp; Jangkauan
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[var(--warna-teks-utama)]">
                  {situs.kotaBerdiri} · Kemitraan Nasional &amp; Internasional
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[var(--warna-teks-muted)]">
                  Fokus Solusi
                </dt>
                <dd className="mt-1 text-sm font-medium text-[var(--warna-teks-sekunder)]">
                  Sales &amp; Marketing, Software &amp; AI Automation, serta
                  Fasilitasi OEM, White Label &amp; TKDN
                </dd>
              </div>
              <div className="pt-3">
                <dt className="text-xs text-[var(--warna-teks-muted)]">
                  Segmen Organisasi
                </dt>
                <dd className="mt-1 text-sm font-medium text-[var(--warna-teks-sekunder)]">
                  UMKM, startup, perusahaan swasta, dan kebutuhan sektor
                  pemerintahan
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </Container>
    </section>
  );
}
