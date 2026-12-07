import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Berita } from '@/types/domain';

export interface SectionBeritaProps {
  items: Berita[];
}

export function SectionBerita({ items }: SectionBeritaProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="berita-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-16 sm:py-20"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="berita-judul"
            as="h2"
            eyebrow="Wawasan & Publikasi"
            title="Berita & Informasi Terbaru"
            description="Catatan seputar pengadaan, pemasaran digital, otomasi teknologi, dan pengembangan produk OEM/TKDN."
          />
          <Link
            to="/berita"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] whitespace-nowrap shrink-0 hover:underline"
          >
            Semua Berita
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {items.slice(0, 3).map((artikel) => (
            <Card key={artikel.id}>
              <CardHeader>
                <p className="tabular-nums text-xs text-[var(--warna-teks-muted)]">
                  {artikel.kategori}
                  {artikel.tanggalPublikasi
                    ? ` · ${artikel.tanggalPublikasi}`
                    : ''}
                </p>
                <CardTitle>
                  <Link
                    to={`/berita/${artikel.slug}`}
                    className="hover:text-[var(--warna-aksen-emas)]"
                  >
                    {artikel.judul}
                  </Link>
                </CardTitle>
                <CardDescription>{artikel.ringkasan}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  to={`/berita/${artikel.slug}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] hover:underline"
                >
                  Baca Selengkapnya
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
