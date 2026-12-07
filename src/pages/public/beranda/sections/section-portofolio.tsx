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
import type { Portofolio } from '@/types/domain';

export interface SectionPortofolioProps {
  items: Portofolio[];
}

export function SectionPortofolio({ items }: SectionPortofolioProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="portofolio-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-16 sm:py-20"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="portofolio-judul"
            as="h2"
            eyebrow="Portofolio Terverifikasi"
            title="Pengalaman Pekerjaan Pilihan"
            description="Ringkasan proyek yang telah memperoleh izin publikasi resmi."
          />
          <Link
            to="/layanan#portofolio"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] whitespace-nowrap shrink-0 hover:underline"
          >
            Lihat Semua Portofolio
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.slice(0, 3).map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <p className="text-xs font-medium text-[var(--warna-aksen-emas)]">
                  {item.kategoriIndustri}
                </p>
                <CardTitle>
                  <Link
                    to={`/portofolio/${item.slug}`}
                    className="hover:text-[var(--warna-aksen-emas)]"
                  >
                    {item.judul}
                  </Link>
                </CardTitle>
                <CardDescription>{item.ringkasanKebutuhan}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-[var(--warna-teks-muted)]">
                  {item.hasilTerverifikasi}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
