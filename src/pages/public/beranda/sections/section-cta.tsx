import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Container } from '@/components/ui/container';

export function SectionCta() {
  return (
    <section aria-labelledby="cta-judul" className="bg-[var(--warna-latar)] py-16 sm:py-20">
      <Container>
        <div className="flex flex-col justify-between gap-8 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-8 shadow-[var(--bayangan-halus)] sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
              Mulai Diskusi Bisnis
            </p>
            <h2
              id="cta-judul"
              className="text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-snug text-[var(--warna-teks-utama)]"
            >
              Siap Mendiskusikan Kebutuhan Pengadaan atau Pengembangan Bisnis
              Perusahaan Anda?
            </h2>
            <p className="text-sm leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-base">
              Sampaikan kebutuhan Anda melalui formulir konsultasi agar tim GMG
              dapat meninjau ruang lingkup yang sesuai secara terarah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/hubungi-kami"
              className={buttonVariants({
                variant: 'primary',
                size: 'lg',
                className: 'group',
              })}
            >
              Konsultasikan Kebutuhan
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              to="/layanan"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              Lihat Layanan
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
