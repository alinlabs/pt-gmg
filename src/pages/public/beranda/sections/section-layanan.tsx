import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Layanan } from '@/types/domain';

export interface SectionLayananProps {
  layanan: Layanan[];
}

export function SectionLayanan({ layanan }: SectionLayananProps) {
  return (
    <section
      id="layanan"
      aria-labelledby="layanan-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-16 sm:py-20"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="layanan-judul"
            as="h2"
            eyebrow="Tiga Pilar Layanan"
            title="Solusi Terintegrasi Sesuai Kebutuhan Organisasi"
            description="Setiap pilar layanan memiliki kapabilitas spesifik yang dapat digunakan secara terpisah maupun terpadu sesuai sasaran bisnis perusahaan Anda."
          />
          <Link
            to="/layanan"
            className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] whitespace-nowrap shrink-0 hover:underline"
          >
            Semua Detail Layanan
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {layanan.map((item) => (
            <Card
              key={item.id}
              className="flex flex-col justify-between transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--warna-border-kuat)]"
            >
              <div>
                <CardHeader>
                  <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                    {String(item.urutan).padStart(2, '0')}
                  </p>
                  <CardTitle className="mt-1">{item.nama}</CardTitle>
                  <CardDescription>{item.ringkasan}</CardDescription>
                </CardHeader>

                <CardContent>
                  {item.fiturSpesifik && item.fiturSpesifik.length > 0 ? (
                    <ul className="space-y-3 border-t border-[var(--warna-border)] pt-4">
                      {item.fiturSpesifik.map((fitur) => (
                        <li key={fitur.judul} className="space-y-0.5">
                          <p className="flex items-start gap-2 text-sm font-medium text-[var(--warna-teks-utama)]">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                              aria-hidden="true"
                            />
                            <span>{fitur.judul}</span>
                          </p>
                          <p className="pl-3.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                            {fitur.deskripsi}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <ul className="space-y-2 border-t border-[var(--warna-border)] pt-4 text-sm text-[var(--warna-teks-sekunder)]">
                      {item.cakupan.map((poin) => (
                        <li key={poin} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                            aria-hidden="true"
                          />
                          <span>{poin}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.catatanLingkup && (
                    <p className="mt-4 rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {item.catatanLingkup}
                    </p>
                  )}
                </CardContent>
              </div>

              <CardFooter className="border-t border-[var(--warna-border)] pt-4">
                <Link
                  to={`/layanan/${item.slug}`}
                  className="group inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] hover:underline"
                >
                  Pelajari {item.nama}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
